import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CartStore } from '../../../application/cart.store';
import { CheckoutStore } from '../../../application/checkout.store';
import { OrdersStore } from '../../../application/orders.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { DeliveryMethod } from '../../../../identity/domain/delivery-info.model';
import { NO_COVERAGE } from '../../../../identity/domain/delivery-form-rules';
import { selectionOf } from '../../../../identity/domain/peru-location.model';
import { AgencyMap } from '../../../../identity/presentation/components/agency-map/agency-map';
import {
  CHECKOUT_STEPS,
  CheckoutDraft,
  CheckoutStepId,
  MAX_NAME,
  isCheckoutStep,
  nextStep,
  previousStep,
} from '../../../domain/checkout-steps';
import { PAYMENT_CUTOFF_HOUR, isBeforeCutoff } from '../../../domain/delivery-rules';
import { newIdempotencyKey } from '../../../domain/idempotency-key';
import { FREE_SHIPPING, ShippingFees, shippingFeeFor, totalWithShipping } from '../../../domain/shipping-fees';
import { ShippingFeesRepository } from '../../../infrastructure/shipping-fees.repository';

/**
 * Checkout por pasos, en su propia ruta: /checkout/datos → /direccion → /envio → /pago.
 * Cada paso tiene su dirección, así el botón Atrás vuelve al paso anterior.
 * Lo que el cliente llena se agrega a Mi cuenta al crear el pedido (el API decide:
 * si no tenía datos completos se guardan; si ya tenía, solo con la casilla).
 */
@Component({
  selector: 'app-checkout-steps-page',
  imports: [RouterLink, CurrencyPipe, AgencyMap],
  templateUrl: './checkout-steps-page.html',
  styleUrl: './checkout-steps-page.scss',
})
export class CheckoutStepsPage {
  readonly cartStore = inject(CartStore);
  readonly authStore = inject(AuthStore);
  readonly checkout = inject(CheckoutStore);
  private ordersStore = inject(OrdersStore);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private shippingFees = inject(ShippingFeesRepository);
  private destroyRef = inject(DestroyRef);

  readonly steps = CHECKOUT_STEPS;
  readonly maxName = MAX_NAME;
  readonly cutoffHour = PAYMENT_CUTOFF_HOUR;
  readonly noCoverage = NO_COVERAGE;

  /** Paso pedido en la dirección (/checkout/:step) */
  private readonly requested = toSignal(
    this.route.paramMap.pipe(map(p => p.get('step'))),
    { initialValue: this.route.snapshot.paramMap.get('step') },
  );
  readonly step = computed<CheckoutStepId>(() => {
    const s = this.requested();
    return isCheckoutStep(s) ? s : 'datos';
  });
  readonly stepIndex = computed(() => this.steps.findIndex(s => s.id === this.step()));

  readonly draft = this.checkout.draft;
  readonly askAutofill = computed(() => this.checkout.autofill() === 'ask');

  // ── Selectores de lugar (parten del distrito del borrador) ──
  private readonly picked = signal({ department: '', province: '' });
  readonly department = computed(() => this.picked().department || selectionOf(this.draft().ubigeo).department);
  readonly province = computed(() => this.picked().province || selectionOf(this.draft().ubigeo).province);
  readonly provinces = computed(
    () => this.checkout.departments().find(d => d.code === this.department())?.provinces ?? [],
  );
  readonly districts = computed(
    () => this.provinces().find(p => p.code === this.province())?.districts ?? [],
  );

  // ── Agencias del distrito ──
  readonly agencies = computed(() => this.checkout.lookup()?.agencies ?? []);
  readonly selectedAgency = computed(
    () => this.agencies().find(a => a.id === this.draft().agencyId) ?? null,
  );
  readonly onlyExamples = computed(
    () => this.agencies().length > 0 && this.agencies().every(a => a.example),
  );
  readonly motorizadoBlocked = computed(() => this.checkout.lookup()?.motorizadoCovers === false);

  /** Nombre del distrito elegido, para el resumen */
  readonly placeName = computed(() => {
    const ubigeo = this.draft().ubigeo;
    for (const d of this.checkout.departments())
      for (const p of d.provinces)
        for (const x of p.districts) if (x.code === ubigeo) return `${x.name}, ${p.name}, ${d.name}`;
    return '';
  });

  // ── Dinero ──
  readonly fees = signal<ShippingFees>(FREE_SHIPPING);
  readonly shippingFee = computed(() => {
    const method = this.draft().method;
    return method ? shippingFeeFor(method, this.fees()) : 0;
  });
  readonly totalToPay = computed(() =>
    totalWithShipping(this.cartStore.totalAmount(), this.shippingFee()),
  );

  /** Lo que falta en el paso actual (se muestra al intentar seguir) */
  readonly problems = computed(() => this.checkout.problemsOf(this.step()));
  readonly triedNext = signal(false);

  readonly deliveryEstimate = computed(() => {
    const now = new Date();
    const fmt = (daysAhead: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() + daysAhead);
      return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };
    const early = isBeforeCutoff(now);
    if (this.draft().method === 'motorizado') {
      return early
        ? `Si pagas antes de las 3:00 pm, tu pedido llega mañana ${fmt(1)}. Después de las 3:00 pm llegaría el ${fmt(2)}.`
        : `Ya pasaron las 3:00 pm: pagando ahora, tu pedido llega el ${fmt(2)}.`;
    }
    return early
      ? 'Si pagas antes de las 3:00 pm, hoy mismo dejamos tu pedido en Shalom. Luego sigues su viaje desde "Mis pedidos".'
      : `Ya pasaron las 3:00 pm: pagando ahora, dejamos tu pedido en Shalom mañana ${fmt(1)}. Luego sigues su viaje desde "Mis pedidos".`;
  });

  readonly placing = signal(false);
  /** El pedido ya se creó y vamos a la página del QR: ya no se corrige el paso. */
  private readonly leaving = signal(false);
  readonly error = signal<string | null>(null);
  private idempotencyKey = newIdempotencyKey();
  private keyFor = '';

  constructor() {
    this.shippingFees.fees().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: fees => this.fees.set({ ...FREE_SHIPPING, ...fees }),
      error: () => this.fees.set(FREE_SHIPPING),
    });

    // Con sesión: prepara el borrador de esta cuenta
    effect(() => {
      if (this.authStore.isAuthenticated()) untracked(() => this.checkout.start());
    });

    // Nadie entra a un paso con los anteriores a medias: vuelve al primero que falta.
    // Se espera a las agencias del distrito para no devolver a alguien por error.
    effect(() => {
      const wanted = this.step();
      if (this.leaving() || this.checkout.lookupLoading() || this.askAutofill()) return;
      const allowed = this.checkout.allowedStep(wanted);
      const raw = this.requested();
      untracked(() => {
        if (allowed !== wanted || raw !== wanted) this.go(allowed, true);
      });
    });
  }

  // ── Autorrellenar ──
  autofill(yes: boolean): void {
    this.picked.set({ department: '', province: '' });
    this.checkout.answerAutofill(yes);
  }

  // ── Campos ──
  text(field: 'fullName' | 'phone' | 'dni' | 'address' | 'reference', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    const onlyDigits = field === 'phone' || field === 'dni';
    this.checkout.update({ [field]: onlyDigits ? value.replace(/\D+/g, '') : value } as Partial<CheckoutDraft>);
  }

  pickDepartment(event: Event): void {
    this.picked.set({ department: (event.target as HTMLSelectElement).value, province: '' });
    this.checkout.update({ ubigeo: '' });
  }

  pickProvince(event: Event): void {
    this.picked.set({ department: this.department(), province: (event.target as HTMLSelectElement).value });
    this.checkout.update({ ubigeo: '' });
  }

  pickDistrict(event: Event): void {
    this.picked.set({ department: this.department(), province: this.province() });
    this.checkout.update({ ubigeo: (event.target as HTMLSelectElement).value });
  }

  pickMethod(method: DeliveryMethod): void {
    if (method === 'motorizado' && this.motorizadoBlocked()) return;
    this.checkout.update({ method });
  }

  pickAgency(id: string): void {
    this.checkout.update({ agencyId: id });
  }

  saveToProfile(event: Event): void {
    this.checkout.setSaveToProfile((event.target as HTMLInputElement).checked);
  }

  // ── Navegación ──
  next(event?: Event): void {
    event?.preventDefault();
    this.triedNext.set(true);
    if (this.problems().length > 0 || this.checkout.lookupLoading()) return;
    const to = nextStep(this.step());
    if (to) this.go(to);
  }

  back(): void {
    const to = previousStep(this.step());
    if (to) this.go(to);
    else void this.router.navigate(['/carrito']);
  }

  /** Solo se puede saltar a un paso ya alcanzado (los de atrás o el actual). */
  canJumpTo(index: number): boolean {
    return index <= this.stepIndex() || this.checkout.allowedStep(this.steps[index].id) === this.steps[index].id;
  }

  go(step: CheckoutStepId, replaceUrl = false): void {
    this.triedNext.set(false);
    void this.router.navigate(['/checkout', step], { replaceUrl });
  }

  placeOrder(): void {
    if (this.placing() || this.cartStore.isEmpty()) return;
    if (this.checkout.allowedStep('pago') !== 'pago') {
      this.go(this.checkout.allowedStep('pago'));
      return;
    }
    const delivery = this.checkout.deliveryRequest();
    if (!delivery) return;
    const items = this.cartStore.items();
    // Misma clave mientras el carrito y los datos son los mismos: doble clic = un pedido
    const fingerprint = JSON.stringify([items.map(i => [i.sku, i.quantity]), delivery]);
    if (fingerprint !== this.keyFor) {
      this.idempotencyKey = newIdempotencyKey();
      this.keyFor = fingerprint;
    }
    this.placing.set(true);
    this.error.set(null);
    this.ordersStore.placeOrder(
      items,
      this.idempotencyKey,
      (error, order) => {
        this.placing.set(false);
        if (error || !order) {
          this.error.set(error ?? 'No se pudo crear el pedido.');
          return;
        }
        // Primero se va al QR y recién ahí se vacía el carrito y el borrador:
        // si se vacían antes, este paso se cree incompleto y devuelve al paso 1
        // en vez de mostrar el QR.
        this.leaving.set(true);
        const clear = () => {
          this.cartStore.clearCart();
          this.checkout.clear();
        };
        void this.router.navigate(['/carrito/pago', order.id]).then(clear, clear);
      },
      delivery,
    );
  }
}
