import { RenewalOutcome } from '../domain/order-renewal';
import { Injectable, inject, signal, computed, effect, untracked } from '@angular/core';
import { CartItem } from '../domain/cart-item.model';
import {
  Order,
  PaymentInstructions,
  PaymentReview,
} from '../domain/order.model';
import { AuthStore } from '../../identity/application/auth.store';
import { CheckoutDeliveryRequest, OrdersRepository } from '../infrastructure/orders.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';
import { isSecurityCode } from '../domain/order-stage';

type Done<T> = (error: string | null, result?: T) => void;

/** The customer's web orders live in the API (GET /orders): they follow the
 *  session like favorites do. Counter sales live in CounterSalesStore. */
@Injectable({ providedIn: 'root' })
export class OrdersStore {
  private authStore = inject(AuthStore);
  private repository = inject(OrdersRepository);

  /** Web orders of the signed-in customer, from the API */
  private _webOrders = signal<Order[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);
  private webOrdersOwner: string | null = null;

  /** Orders whose tracking was already queried THIS login session.
   *  Drives the button label: first query says "Consultar", then "Actualizar pedido". */
  private _consulted = signal<Set<string>>(new Set());

  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  constructor() {
    effect(() => {
      const user = this.authStore.currentUser();
      untracked(() => {
        this._consulted.set(new Set());
        this.syncWebOrders(user?.role === 'customer' ? user.id : null);
      });
    });
  }

  /** The signed-in customer's web orders */
  readonly allOrders = this._webOrders.asReadonly();

  /** Orders of the logged-in user, newest first (cancelled ones are gone) */
  readonly myOrders = computed(() => {
    const user = this.authStore.currentUser();
    if (!user) return [];
    return this.allOrders()
      .filter(order => order.userId === user.id && order.status !== 'CANCELLED')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  /** Paid orders — what "Mis pedidos" lists with tracking */
  readonly paidOrders = computed(() => this.myOrders().filter(o => !!o.paidAt));

  /** Pago informado, esperando que la administradora lo confirme ("Pendiente de confirmar") */
  readonly awaitingConfirmation = computed(() =>
    this.myOrders().filter(o => !o.paidAt && o.status === 'PENDING' && o.paymentStatus === 'REVIEW'),
  );

  /** Unpaid orders — shown at the bottom of the cart page (pay, renew or cancel) */
  readonly unpaidOrders = computed(() => this.myOrders().filter(o => !o.paidAt));

  orderById(id: string): Order | undefined {
    return this.allOrders().find(o => o.id === id);
  }

  /** Reads the customer's orders again (e.g. on entering "Mis pedidos") */
  reload(): void {
    const owner = this.webOrdersOwner;
    if (!owner) return;
    this._loading.set(true);
    this.repository.myOrders().subscribe({
      next: orders => {
        if (this.webOrdersOwner === owner) this.setWebOrders(orders);
        this._loading.set(false);
      },
      error: err => {
        this._error.set(messageFrom(err, 'No se pudieron cargar tus pedidos.'));
        this._loading.set(false);
      },
    });
  }

  /** Reads one order from the API (e.g. the payment page opened from a link) */
  fetchOrder(orderId: string, done: Done<Order>): void {
    this.repository.get(orderId).subscribe({
      next: order => {
        if (!order) {
          done('Pedido no encontrado.');
          return;
        }
        this.upsert(order);
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudo cargar el pedido.')),
    });
  }

  /** Command: checkout → the API prices the lines, holds the stock and opens an 8h QR.
   *  The same idempotency key on a retry returns the same order. */
  placeOrder(
    items: CartItem[],
    idempotencyKey: string,
    done: Done<Order>,
    delivery?: { data: CheckoutDeliveryRequest; saveToProfile: boolean }
  ): void {
    if (!this.authStore.currentUser() || items.length === 0) {
      done('Inicia sesión y agrega productos para comprar.');
      return;
    }
    this.repository
      .checkout(
        {
          items: items.map(i => ({ sku: i.sku, quantity: i.quantity })),
          ...(delivery ? { delivery: delivery.data, saveToProfile: delivery.saveToProfile } : {}),
        },
        idempotencyKey
      )
      .subscribe({
        next: order => {
          this.upsert(order);
          // The API may have added these delivery data to Mi cuenta: read them again
          if (delivery) this.authStore.reloadProfile();
          done(null, order);
        },
        error: err => done(messageFrom(err, 'No se pudo crear el pedido.')),
      });
  }

  /** Command: expired order → asks again every garment that is still for sale and
   *  in stock (today's prices, 8 more hours); the outcome lists what stayed out */
  renewQr(orderId: string, done?: Done<RenewalOutcome>): void {
    this.repository.renewQr(orderId).subscribe({
      next: outcome => {
        this.upsert(outcome.order);
        done?.(null, outcome);
      },
      error: err => done?.(messageFrom(err, 'No se pudo renovar el pedido.')),
    });
  }

  /** Command: the customer gives up on an unpaid order (stock goes back) */
  deleteUnpaidOrder(orderId: string, done?: Done<Order>): void {
    this.repository.cancel(orderId).subscribe({
      next: order => {
        this.upsert(order);
        done?.(null, order);
      },
      error: err => done?.(messageFrom(err, 'No se pudo eliminar el pedido.')),
    });
  }

  /** The store's Yape/Plin QR for this order */
  paymentInstructions(orderId: string, done: Done<PaymentInstructions>): void {
    this.repository.paymentInstructions(orderId).subscribe({
      next: instructions => done(null, instructions),
      error: err =>
        done(
          err?.status === 503
            ? 'La tienda todavía no configuró su QR de pago. Inténtalo más tarde.'
            : messageFrom(err, 'No se pudo cargar el QR de pago.')
        ),
    });
  }

  /** Where the review of the payment stands; refreshes the order when it got paid */
  paymentReview(orderId: string, done: Done<PaymentReview>): void {
    this.repository.payment(orderId).subscribe({
      next: review => {
        this.markPayment(orderId, review.status);
        if (review.status === 'PAID' && !this.orderById(orderId)?.paidAt) {
          this.refreshOrder(orderId);
          this.authStore.reloadProfile();
        }
        done(null, review);
      },
      error: err => done(messageFrom(err, 'No se pudo consultar tu pago.')),
    });
  }

  /** Command: the customer reports the 3-digit security code of their Yape
   *  receipt (and, optionally, the operation number). The order is NOT paid
   *  yet: it stays "Pendiente de confirmar" until the admin sees the money. */
  submitPayment(
    orderId: string,
    securityCode: string,
    operationReference: string,
    done: Done<Order>,
  ): void {
    const code = securityCode.trim();
    if (!isSecurityCode(code)) {
      done('Escribe los 3 dígitos del código de seguridad de tu Yape.');
      return;
    }
    const reference = operationReference.trim() || null;
    this.repository.submitPayment(orderId, code, reference).subscribe({
      next: order => {
        this.upsert({ ...order, paymentStatus: 'REVIEW' });
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudo enviar tu código de seguridad.')),
    });
  }

  /** True once this order's tracking was queried in the current login session */
  hasConsulted(orderId: string): boolean {
    return this._consulted().has(orderId);
  }

  /** Command: "Consultar" / "Actualizar pedido" — reads the order's real state */
  refreshTracking(orderId: string): void {
    this.refreshOrder(orderId);
    const consulted = new Set(this._consulted());
    consulted.add(orderId);
    this._consulted.set(consulted);
  }

  private refreshOrder(orderId: string): void {
    if (!this._webOrders().some(o => o.id === orderId)) return;
    this.repository.get(orderId).subscribe({
      next: order => this.upsert(order),
      error: () => {},
    });
  }

  private syncWebOrders(customerId: string | null): void {
    if (customerId === this.webOrdersOwner) return;
    this.webOrdersOwner = customerId;
    this._webOrders.set([]);
    this._error.set(null);
    if (customerId) this.reload();
  }

  private setWebOrders(orders: Order[]): void {
    this._webOrders.set(orders);
  }

  /** GET /orders/:id has no paymentStatus: the one already known is kept. */
  private upsert(order: Order): void {
    const previous = this._webOrders().find(o => o.id === order.id);
    const others = this._webOrders().filter(o => o.id !== order.id);
    const paymentStatus = order.paidAt ? 'PAID' : order.paymentStatus ?? previous?.paymentStatus;
    this._webOrders.set([{ ...order, paymentStatus }, ...others]);
  }

  /** Remembers the payment review status read from GET /orders/:id/payment. */
  private markPayment(orderId: string, status: Order['paymentStatus']): void {
    this._webOrders.update(list =>
      list.map(o => (o.id === orderId && o.paymentStatus !== status ? { ...o, paymentStatus: status } : o)),
    );
  }
}
