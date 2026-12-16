import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { CartStore } from '../../../application/cart.store';
import { OrdersStore } from '../../../application/orders.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { DeliveryMethod, DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import { PAYMENT_CUTOFF_HOUR, isBeforeCutoff } from '../../../domain/delivery-rules';
import { newIdempotencyKey } from '../../../domain/idempotency-key';
import { FREE_SHIPPING, ShippingFees, shippingFeeFor, totalWithShipping } from '../../../domain/shipping-fees';
import { ShippingFeesRepository } from '../../../infrastructure/shipping-fees.repository';

@Component({
  selector: 'app-checkout-page',
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage implements OnInit {
  readonly cartStore = inject(CartStore);
  readonly authStore = inject(AuthStore);
  private ordersStore = inject(OrdersStore);
  private router = inject(Router);
  private shippingFees = inject(ShippingFeesRepository);

  readonly methodLabels = DELIVERY_METHOD_LABELS;
  readonly cutoffHour = PAYMENT_CUTOFF_HOUR;

  readonly method = signal<DeliveryMethod>('motorizado');

  /** Shipping cost per method, as configured in the API (free until it loads) */
  readonly fees = signal<ShippingFees>(FREE_SHIPPING);
  readonly shippingFee = computed(() => shippingFeeFor(this.method(), this.fees()));
  /** What the QR will charge: items + shipping (the API recomputes it) */
  readonly totalToPay = computed(() =>
    totalWithShipping(this.cartStore.totalAmount(), this.shippingFee()),
  );

  ngOnInit(): void {
    this.shippingFees.fees().subscribe({
      next: fees => this.fees.set({ ...FREE_SHIPPING, ...fees }),
      // If it fails, the order still shows the real total on the payment screen.
      error: () => this.fees.set(FREE_SHIPPING),
    });
  }
  // Prefilled from the profile — saved data from a previous checkout (or its edit in Mi cuenta)
  readonly fullName = signal(this.authStore.currentUser()?.name ?? '');
  readonly phone = signal(this.authStore.currentUser()?.deliveryInfo?.phone ?? '');
  readonly address = signal(this.authStore.currentUser()?.deliveryInfo?.address ?? '');
  readonly district = signal(this.authStore.currentUser()?.deliveryInfo?.district ?? '');
  readonly agency = signal(this.authStore.currentUser()?.deliveryInfo?.agency ?? '');

  /** Delivery estimate shown BEFORE paying, driven by the 3pm cutoff rule */
  readonly deliveryEstimate = computed(() => {
    const now = new Date();
    const fmt = (daysAhead: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() + daysAhead);
      return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };
    const stillBeforeCutoff = isBeforeCutoff(now);

    if (this.method() === 'motorizado') {
      return stillBeforeCutoff
        ? `Si pagas antes de las 3:00 pm, tu pedido llega mañana ${fmt(1)}. Después de las 3:00 pm llegaría el ${fmt(2)}.`
        : `Ya pasaron las 3:00 pm: pagando ahora, tu pedido llega el ${fmt(2)}.`;
    }
    return stillBeforeCutoff
      ? `Si pagas antes de las 3:00 pm, hoy mismo dejamos tu pedido en Shalom. Luego sigues su viaje desde "Mis pedidos".`
      : `Ya pasaron las 3:00 pm: pagando ahora, dejamos tu pedido en Shalom mañana ${fmt(1)}. Luego sigues su viaje desde "Mis pedidos".`;
  });

  readonly canPlaceOrder = computed(() => {
    if (this.cartStore.isEmpty() || !this.authStore.isAuthenticated()) return false;
    if (!this.fullName().trim() || this.phone().trim().length < 9) return false;
    if (this.method() === 'motorizado') {
      return !!this.address().trim() && !!this.district().trim();
    }
    return !!this.agency().trim();
  });

  onInput(field: 'fullName' | 'phone' | 'address' | 'district' | 'agency', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
  }

  selectMethod(method: DeliveryMethod): void {
    this.method.set(method);
  }

  /** True while the API creates the order (the button can't be pressed twice) */
  readonly placing = signal(false);
  readonly error = signal<string | null>(null);
  /** One key per attempt: a retry after a network failure returns the same order
   *  instead of creating a second one. A new cart or new data gets a new key. */
  private idempotencyKey = newIdempotencyKey();
  private keyFor = '';

  placeOrder(): void {
    if (!this.canPlaceOrder() || this.placing()) return;
    const shipping = {
      fullName: this.fullName().trim(),
      phone: this.phone().trim(),
      address: this.method() === 'motorizado' ? this.address().trim() : undefined,
      district: this.method() === 'motorizado' ? this.district().trim() : undefined,
      agency: this.method() === 'shalom' ? this.agency().trim() : undefined,
    };
    const items = this.cartStore.items();
    const fingerprint = JSON.stringify([
      this.method(),
      shipping,
      items.map(i => [i.sku, i.quantity]),
    ]);
    if (fingerprint !== this.keyFor) {
      this.idempotencyKey = newIdempotencyKey();
      this.keyFor = fingerprint;
    }

    this.placing.set(true);
    this.error.set(null);
    this.ordersStore.placeOrder(items, this.method(), shipping, this.idempotencyKey, (error, order) => {
      this.placing.set(false);
      if (error || !order) {
        this.error.set(error ?? 'No se pudo crear el pedido.');
        return;
      }
      // First checkout: the delivery data sticks to the profile (visible in Mi cuenta)
      if (!this.authStore.currentUser()?.deliveryInfo) {
        this.authStore.saveDeliveryInfo({
          phone: shipping.phone,
          address: shipping.address,
          district: shipping.district,
          agency: shipping.agency,
        });
      }
      this.cartStore.clearCart();
      this.router.navigate(['/carrito/pago', order.id]);
    });
  }
}

