import { Injectable, inject, signal } from '@angular/core';
import { CartItem } from '../domain/cart-item.model';
import { Order, PaymentMethod } from '../domain/order.model';
import { CounterSalesRepository, CounterSaleRequest, StorePaymentQr } from '../infrastructure/counter-sales.repository';
import { newIdempotencyKey } from '../domain/idempotency-key';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

type Done<T> = (error: string | null, result?: T) => void;

export interface CounterSaleInput {
  ticket: CartItem[];
  /** What is charged in the end (line edits + any whole-ticket override) */
  finalTotal: number;
  /** Sum of the ticket's lines after line edits, before the whole-ticket override */
  ticketTotal: number;
  customerName: string;
  customerDoc: string;
  payment: { method: PaymentMethod; cashReceived?: number; qrAmount?: number };
  discountReason: string;
  /** Customer account picked to get the Puntos RedSport */
  pointsCustomerId?: string | null;
}

/** Builds the API request: unitPrice only where the line was negotiated,
 *  total only where the whole ticket was, cash/QR split per method. */
export function toCounterSaleRequest(input: CounterSaleInput): CounterSaleRequest {
  const cents = (n: number) => Math.round(n * 100);
  const method = input.payment.method;
  const reason = input.discountReason.trim();
  return {
    customerName: input.customerName.trim() || null,
    customerDoc: input.customerDoc.trim() || null,
    paymentMethod: method,
    cashReceived: method === 'qr' ? null : input.payment.cashReceived ?? null,
    qrAmount: method === 'mixto' ? input.payment.qrAmount ?? null : null,
    total: cents(input.finalTotal) !== cents(input.ticketTotal) ? cents(input.finalTotal) / 100 : null,
    discountReason: reason || null,
    items: input.ticket.map(line =>
      cents(line.unitPrice) < cents(line.catalogPrice)
        ? { sku: line.sku, quantity: line.quantity, unitPrice: cents(line.unitPrice) / 100 }
        : { sku: line.sku, quantity: line.quantity }
    ),
    pointsCustomerId: input.pointsCustomerId ?? null,
  };
}

/** The tienda's sales at the counter, read from and written to the API */
@Injectable({ providedIn: 'root' })
export class CounterSalesStore {
  private repository = inject(CounterSalesRepository);

  private _sales = signal<Order[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);
  /** Same key while the same ticket is retried, so a retry never sells twice */
  private pending: { fingerprint: string; key: string } | null = null;

  readonly sales = this._sales.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.repository.list().subscribe({
      next: sales => {
        this._sales.set(sales);
        this._loading.set(false);
      },
      error: err => {
        this._error.set(messageFrom(err, 'No se pudieron cargar las ventas.'));
        this._loading.set(false);
      },
    });
  }

  sell(input: CounterSaleInput, done: Done<{ order: Order; storeAddress: string | null }>): void {
    const request = toCounterSaleRequest(input);
    const fingerprint = JSON.stringify(request);
    if (this.pending?.fingerprint !== fingerprint) {
      this.pending = { fingerprint, key: newIdempotencyKey() };
    }
    this.repository.sell(request, this.pending.key).subscribe({
      next: order => {
        this.pending = null;
        this._sales.set([order, ...this._sales().filter(o => o.id !== order.id)]);
        // The boleta's header needs the tienda's address, which the receipt carries
        this.repository.receipt(order.id).subscribe({
          next: receipt => done(null, { order, storeAddress: receipt.storeAddress }),
          error: () => done(null, { order, storeAddress: null }),
        });
      },
      error: err => done(messageFrom(err, 'No se pudo registrar la venta.')),
    });
  }

  /** Voids a sale of today (the API checks the day, the tienda and the reason) */
  voidSale(id: string, reason: string, done: Done<Order>): void {
    this.repository.void(id, reason.trim()).subscribe({
      next: order => {
        this._sales.set(this._sales().map(o => (o.id === order.id ? order : o)));
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudo anular la venta.')),
    });
  }

  /** Gives a sale of today its Puntos RedSport (cashier forgot at checkout) */
  givePoints(id: string, customerId: string, done: Done<Order>): void {
    this.repository.givePoints(id, customerId).subscribe({
      next: order => {
        this._sales.set(this._sales().map(o => (o.id === order.id ? order : o)));
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudieron dar los puntos.')),
    });
  }

  /** The address printed on a sale's boleta */
  storeAddress(orderId: string, done: Done<string | null>): void {
    this.repository.receipt(orderId).subscribe({
      next: receipt => done(null, receipt.storeAddress),
      error: err => done(messageFrom(err, 'No se pudo leer la boleta.')),
    });
  }

  /** The tienda's QR for customers paying with Yape/Plin at the counter */
  paymentQr(done: Done<StorePaymentQr>): void {
    this.repository.paymentQr().subscribe({
      next: qr => done(null, qr),
      error: err => done(messageFrom(err, 'No se pudo cargar el QR de la tienda.')),
    });
  }
}
