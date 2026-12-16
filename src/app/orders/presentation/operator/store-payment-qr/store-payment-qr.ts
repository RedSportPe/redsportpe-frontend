import { Component, HostListener, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { StorePaymentQr } from '../../../infrastructure/counter-sales.repository';

/** The tienda's Yape/Plin QR at the register: the customer scans it, the
 *  cashier checks the payment arrived and confirms the sale. */
@Component({
  selector: 'app-store-payment-qr',
  imports: [CurrencyPipe],
  templateUrl: './store-payment-qr.html',
  styleUrl: './store-payment-qr.scss',
})
export class StorePaymentQrPanel {
  readonly qr = input<StorePaymentQr | null>(null);
  readonly error = input<string | null>(null);
  /** What the customer pays by QR (the whole total, or the QR part of mixto) */
  readonly amount = input(0);

  readonly enlarged = signal(false);

  @HostListener('document:keydown.escape')
  close(): void {
    this.enlarged.set(false);
  }
}
