import { Component, computed, input, output } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { isFullRenewal, notRenewedText, OrderRenewal, renewalHeadline } from '../../../domain/order-renewal';

/** Shown after "Renovar pedido": the garments that came back (cards) and, only when
 *  something stayed out, the ones that couldn't (with the reason). Aceptar continues
 *  to the payment of the renewed order; nothing renewed → back to the catalog. */
@Component({
  selector: 'app-renewal-summary-dialog',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './renewal-summary-dialog.html',
  styleUrl: './renewal-summary-dialog.scss',
})
export class RenewalSummaryDialog {
  readonly renewal = input.required<OrderRenewal>();
  readonly orderCode = input<string>('');
  /** New order total after renewing (today's prices + shipping) */
  readonly total = input<number | null>(null);
  readonly accepted = output<void>();

  readonly headline = computed(() => renewalHeadline(this.renewal()));
  readonly full = computed(() => isFullRenewal(this.renewal()));
  readonly nothing = computed(() => this.renewal().renewed.length === 0);
  readonly notRenewedText = notRenewedText;

  accept(): void {
    this.accepted.emit();
  }
}
