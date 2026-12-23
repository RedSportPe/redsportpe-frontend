import { Injectable, inject, signal, computed } from '@angular/core';
import { Order } from '../domain/order.model';
import { AdminOrdersRepository, AdminPaymentReview } from '../infrastructure/admin-orders.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';
import { isVoided } from '../domain/counter-sale-void';

type Done<T> = (error: string | null, result?: T) => void;

/** The admin's view of every order (web and counter), read from the API */
@Injectable({ providedIn: 'root' })
export class AdminOrdersStore {
  private repository = inject(AdminOrdersRepository);

  private _orders = signal<Order[]>([]);
  private _loading = signal(false);
  private _loaded = signal(false);
  private _error = signal<string | null>(null);

  readonly orders = this._orders.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();

  /** Orders that are paid (or delivered): the business's sales. A counter
   *  sale voided at the caja keeps its paidAt but is no longer a sale. */
  readonly paidOrders = computed(() => this._orders().filter(o => !!o.paidAt && !isVoided(o)));

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.repository.all().subscribe({
      next: orders => {
        this._orders.set(orders);
        this._loaded.set(true);
        this._loading.set(false);
      },
      error: err => {
        this._error.set(messageFrom(err, 'No se pudieron cargar los pedidos.'));
        this._loading.set(false);
      },
    });
  }

  advance(id: string, done?: Done<Order>): void {
    this.repository.advance(id).subscribe({
      next: order => {
        this.replace(order);
        done?.(null, order);
      },
      error: err => done?.(messageFrom(err, 'No se pudo avanzar el pedido.')),
    });
  }

  payment(id: string, done: Done<AdminPaymentReview>): void {
    this.repository.payment(id).subscribe({
      next: review => done(null, review),
      error: err => done(messageFrom(err, 'No se pudo leer el pago.')),
    });
  }

  confirmPayment(
    id: string,
    securityCode: string,
    operationReference: string | null,
    amount: number,
    done: Done<Order>,
  ): void {
    this.repository.confirmPayment(id, securityCode, operationReference, amount).subscribe({
      next: order => {
        this.replace(order);
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudo confirmar el pago.')),
    });
  }

  rejectPayment(id: string, reason: string, done: Done<void>): void {
    this.repository.rejectPayment(id, reason).subscribe({
      next: () => done(null),
      error: err => done(messageFrom(err, 'No se pudo rechazar el pago.')),
    });
  }

  cancel(id: string, done?: Done<Order>): void {
    this.repository.cancel(id).subscribe({
      next: order => {
        this.replace(order);
        done?.(null, order);
      },
      error: err => done?.(messageFrom(err, 'No se pudo cancelar el pedido.')),
    });
  }

  /** Gives an in-store sale its Puntos RedSport */
  givePoints(id: string, customerId: string, done: Done<Order>): void {
    this.repository.givePoints(id, customerId).subscribe({
      next: order => {
        this.replace(order);
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudieron dar los puntos.')),
    });
  }

  private replace(order: Order): void {
    this._orders.set(this._orders().map(o => (o.id === order.id ? order : o)));
  }
}
