import { Injectable, inject, signal, computed, effect, untracked } from '@angular/core';
import { CartItem } from '../domain/cart-item.model';
import {
  Order,
  DeliveryMethod,
  PaymentMethod,
  ShippingDetails,
  PaymentInstructions,
  PaymentReview,
} from '../domain/order.model';
import { nextTrackingStep, FINAL_TRACKING_STEP } from '../domain/order-tracking';
import { AuthStore } from '../../identity/application/auth.store';
import { AgentsStore } from '../../identity/application/agents.store';
import { OrdersRepository } from '../infrastructure/orders.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

type Done<T> = (error: string | null, result?: T) => void;

/** The customer's web orders live in the API (GET /orders): they follow the
 *  session like favorites do. In-store sales are still kept in sessionStorage
 *  until part 5 moves the caja to the API. */
@Injectable({ providedIn: 'root' })
export class OrdersStore {
  private readonly STORAGE_KEY = 'redsport_orders';
  private authStore = inject(AuthStore);
  private agentsStore = inject(AgentsStore);
  private repository = inject(OrdersRepository);

  /** Web orders of the signed-in customer, from the API */
  private _webOrders = signal<Order[]>([]);
  /** In-store sales registered in this browser (until part 5) */
  private _localOrders = signal<Order[]>(this.loadFromSession());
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

  /** Every order this browser knows — the admin side (part 4 reads them all from the API) */
  readonly allOrders = computed(() => [...this._webOrders(), ...this._localOrders()]);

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
    method: DeliveryMethod,
    shipping: ShippingDetails,
    idempotencyKey: string,
    done: Done<Order>
  ): void {
    if (!this.authStore.currentUser() || items.length === 0) {
      done('Inicia sesión y agrega productos para comprar.');
      return;
    }
    this.repository
      .checkout(
        { method, shipping, items: items.map(i => ({ sku: i.sku, quantity: i.quantity })) },
        idempotencyKey
      )
      .subscribe({
        next: order => {
          this.upsert(order);
          done(null, order);
        },
        error: err => done(messageFrom(err, 'No se pudo crear el pedido.')),
      });
  }

  /** Command: expired QR → today's prices, stock held again, 8 more hours */
  renewQr(orderId: string, done?: Done<Order>): void {
    this.repository.renewQr(orderId).subscribe({
      next: order => {
        this.upsert(order);
        done?.(null, order);
      },
      error: err => done?.(messageFrom(err, 'No se pudo generar un QR nuevo.')),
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
        if (review.status === 'PAID' && !this.orderById(orderId)?.paidAt) {
          this.refreshOrder(orderId);
          this.authStore.reloadProfile();
        }
        done(null, review);
      },
      error: err => done(messageFrom(err, 'No se pudo consultar tu pago.')),
    });
  }

  /** Command: the customer reports the operation number of their Yape/Plin.
   *  The order is NOT paid yet: the store confirms it after seeing the money. */
  submitPayment(orderId: string, operationReference: string, done: Done<Order>): void {
    const reference = operationReference.trim();
    if (!reference) {
      done('Escribe el número de operación de tu Yape o Plin.');
      return;
    }
    this.repository.submitPayment(orderId, reference).subscribe({
      next: order => {
        this.upsert(order);
        done(null, order);
      },
      error: err => done(messageFrom(err, 'No se pudo enviar tu número de operación.')),
    });
  }

  /** Command (operator only): in-store sale. Born PAID and DELIVERED — the
   *  customer pays at the counter (cash or instant QR) and leaves with the bag.
   *  Still local: part 5 sends it to POST /operator/sales. */
  registerPosSale(
    items: CartItem[],
    total: number,
    customerName: string,
    payment: { method: PaymentMethod; cashReceived?: number; qrAmount?: number },
    discount?: { subtotal: number; reason: string },
    customerDoc?: string
  ): Order | undefined {
    const user = this.authStore.currentUser();
    if (!user || user.role !== 'operator' || items.length === 0) return undefined;

    // Boleta number: the operator's tienda gives the serie; the correlativo is
    // SIMULATED until part 5 (the API assigns the real one).
    const storeCode = user.storeCode ?? 'T1';
    const serie = this.agentsStore.byCode(storeCode)?.boletaSerie ?? 'B001';
    const correlativo =
      this._localOrders().filter(o => o.boletaNumber?.startsWith(serie)).length + 1;
    const boletaNumber = `${serie}-${String(correlativo).padStart(8, '0')}`;

    const now = new Date();
    const order: Order = {
      id: `order-${now.getTime()}`,
      code: `RS-${String(now.getTime()).slice(-4)}`,
      userId: user.id,
      items,
      total,
      method: 'tienda',
      shipping: { fullName: customerName || 'Clientes Varios', phone: '—' },
      createdAt: now.toISOString(),
      qrExpiresAt: now.toISOString(),   // never pending: paid on the spot
      paidAt: now.toISOString(),
      deliveryDate: now.toISOString(),
      trackingStep: FINAL_TRACKING_STEP,
      paymentMethod: payment.method,
      cashReceived: payment.cashReceived,
      qrAmount: payment.qrAmount,
      sellerName: user.name,
      storeCode,
      boletaNumber,
      customerDoc: customerDoc?.trim() || '00000001',   // Clientes Varios
      subtotal: discount?.subtotal,
      discountReason: discount?.reason,
    };
    this.updateLocal([order, ...this._localOrders()]);
    return order;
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

  /** Admin demo only (part 4 moves it to POST /admin/orders/:id/advance) */
  advanceTracking(orderId: string): void {
    this.updateLocal(
      this._localOrders().map(order =>
        order.id === orderId && order.paidAt
          ? { ...order, trackingStep: nextTrackingStep(order.trackingStep) }
          : order
      )
    );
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

  private upsert(order: Order): void {
    const others = this._webOrders().filter(o => o.id !== order.id);
    this._webOrders.set([order, ...others]);
  }

  private updateLocal(orders: Order[]): void {
    this._localOrders.set(orders);
    try {
      sessionStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // storage unavailable — sales live in memory only
    }
  }

  private loadFromSession(): Order[] {
    try {
      const raw = sessionStorage.getItem(this.STORAGE_KEY);
      const orders: Order[] = raw ? JSON.parse(raw) : [];
      // Web orders now live in the API: keep only the in-store sales
      return orders.filter(o => o.method === 'tienda');
    } catch {
      return [];
    }
  }
}
