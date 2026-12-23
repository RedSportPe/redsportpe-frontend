import { Component, inject, computed, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { OrdersStore } from '../../../application/orders.store';
import { isQrExpired } from '../../../domain/delivery-rules';
import { PaymentInstructions, PaymentReview } from '../../../domain/order.model';
import { pointsForPurchase } from '../../../../identity/domain/redsport-points';
import { cleanSecurityCode, isSecurityCode } from '../../../domain/order-stage';
import { OrderRenewal } from '../../../domain/order-renewal';
import { RenewalSummaryDialog } from '../../components/renewal-summary-dialog/renewal-summary-dialog';

/** Pay with the store's Yape QR, then type the 3-digit security code of the
 *  Yape receipt (required) and, optionally, the operation number. The order
 *  stays "Pendiente de confirmar" until the admin sees the money in her Yape. */
@Component({
  selector: 'app-payment-page',
  imports: [RouterLink, CurrencyPipe, DatePipe, RenewalSummaryDialog],
  templateUrl: './payment-page.html',
  styleUrl: './payment-page.scss',
})
export class PaymentPage {
  private route = inject(ActivatedRoute);
  readonly ordersStore = inject(OrdersStore);

  readonly pointsForPurchase = pointsForPurchase;

  private orderId = this.route.snapshot.paramMap.get('id') ?? '';

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly instructions = signal<PaymentInstructions | null>(null);
  readonly instructionsError = signal<string | null>(null);
  readonly review = signal<PaymentReview | null>(null);
  readonly operationReference = signal('');
  readonly securityCode = signal('');
  /** Sin los 3 dígitos no se puede continuar */
  readonly codeComplete = computed(() => isSecurityCode(this.securityCode()));
  readonly busy = signal(false);
  readonly actionError = signal<string | null>(null);
  /** Summary of the last "Renovar pedido" (dialog open while set) */
  readonly renewal = signal<OrderRenewal | null>(null);

  readonly order = computed(() => this.ordersStore.orderById(this.orderId));

  readonly qrExpired = computed(() => {
    const order = this.order();
    if (!order || order.paidAt) return false;
    if (order.status === 'EXPIRED') return true;
    // Con el pago en revisión el pedido no vence: la tienda aún lo confirma
    return !this.inReview() && isQrExpired(order.qrExpiresAt);
  });

  /** The customer already sent an operation number and the store is checking it */
  readonly inReview = computed(() => this.review()?.status === 'REVIEW');
  readonly rejected = computed(() => this.review()?.status === 'REJECTED');

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.ordersStore.fetchOrder(this.orderId, (error, order) => {
      this.loading.set(false);
      if (error || !order) {
        this.loadError.set(error ?? 'Pedido no encontrado.');
        return;
      }
      if (order.paidAt || order.status === 'CANCELLED') return;
      this.loadReview();
      if (!this.qrExpired()) this.loadInstructions();
    });
  }

  onReferenceInput(event: Event): void {
    this.operationReference.set((event.target as HTMLInputElement).value);
  }

  /** Solo números, máximo 3 (se limpia también lo que se pega). */
  onCodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = cleanSecurityCode(input.value);
    input.value = clean;
    this.securityCode.set(clean);
  }

  /** "Corregir mi código": vuelve al formulario mientras sigue en revisión. */
  readonly correcting = signal(false);

  submitPayment(): void {
    if (this.busy() || !this.codeComplete()) return;
    this.busy.set(true);
    this.actionError.set(null);
    this.ordersStore.submitPayment(
      this.orderId,
      this.securityCode(),
      this.operationReference(),
      error => {
        this.busy.set(false);
        if (error) {
          this.actionError.set(error);
          return;
        }
        this.operationReference.set('');
        this.securityCode.set('');
        this.correcting.set(false);
        this.loadReview();
      },
    );
  }

  /** Copiar el número Yape (si el cliente paga desde otro celular). */
  readonly copied = signal(false);

  copyPhone(phone: string): void {
    const done = () => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    };
    navigator.clipboard?.writeText(phone).then(done, () => {});
  }

  /** 987654321 → 987 654 321 */
  formatPhone(phone: string): string {
    return phone.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
  }

  /** "Ya me confirmaron?" — asks the store's review again */
  checkReview(): void {
    this.loadReview();
  }

  renewQr(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);
    this.ordersStore.renewQr(this.orderId, (error, outcome) => {
      this.busy.set(false);
      if (error || !outcome) {
        this.actionError.set(error);
        return;
      }
      this.renewal.set(outcome.renewal);
      if (outcome.renewal.renewed.length === 0) return; // still expired: nothing to pay
      this.review.set(null);
      this.loadInstructions();
      this.loadReview();
    });
  }

  /** "Aceptar y continuar": closes the summary; the renewed order's QR is below */
  closeRenewal(): void {
    this.renewal.set(null);
  }

  private loadInstructions(): void {
    this.instructionsError.set(null);
    this.ordersStore.paymentInstructions(this.orderId, (error, instructions) => {
      if (error) this.instructionsError.set(error);
      else this.instructions.set(instructions ?? null);
    });
  }

  private loadReview(): void {
    this.ordersStore.paymentReview(this.orderId, (error, review) => {
      if (!error) this.review.set(review ?? null);
    });
  }
}
