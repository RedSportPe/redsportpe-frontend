import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { AdminOrdersStore } from '../../../application/admin-orders.store';
import { AdminPaymentReview } from '../../../infrastructure/admin-orders.repository';
import { Order, OrderStatus, DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import { trackingLabel, isDelivered } from '../../../domain/order-tracking';
import { storesOfOrder } from '../../../domain/store-share';
import { canGivePoints } from '../../../domain/counter-sale-points';
import { PointsCustomerPicker } from '../../../../loyalty/presentation/components/points-customer-picker/points-customer-picker';
import { CustomerCard } from '../../../../loyalty/domain/loyalty.model';
import { ORDER_STAGE_LABELS, cleanSecurityCode, isSecurityCode, orderStage } from '../../../domain/order-stage';
import {
  EMPTY_ORDER_FILTER, OrderChannelFilter, OrderFilter, OrderStatusFilter,
  STATUS_FILTER_LABELS, filterOrders, isFilterActive,
} from '../../../domain/order-filter';

const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Por pagar',
  EXPIRED: 'QR vencido',
  PAID: 'Pagado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

const REVIEW_LABELS: Record<AdminPaymentReview['status'], string> = {
  PENDING: 'El cliente aún no informa su pago',
  REVIEW: 'Pendiente de confirmar: el cliente informó su pago. Búscalo en tu Yape',
  REJECTED: 'Rechazaste la operación; el cliente puede informar otra',
  PAID: 'Pago confirmado',
};

/** Every order of the business (web and counter): review QR payments,
 *  move the dispatch forward and cancel what was not delivered. */
@Component({
  selector: 'app-admin-orders-page',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, PointsCustomerPicker],
  templateUrl: './admin-orders-page.html',
  styleUrl: './admin-orders-page.scss',
})
export class AdminOrdersPage implements OnInit {
  readonly store = inject(AdminOrdersStore);

  readonly methodLabels = DELIVERY_METHOD_LABELS;
  readonly reviewLabels = REVIEW_LABELS;
  readonly trackingLabel = trackingLabel;
  readonly isDelivered = isDelivered;

  readonly orders = this.store.orders;
  readonly paidCount = computed(() => this.orders().filter(o => !!o.paidAt && !o.voidedAt).length);
  readonly pendingCount = computed(
    () => this.orders().filter(o => o.status === 'PENDING' || o.status === 'EXPIRED').length
  );

  /** Who prepares it: the selling tienda for POS sales; for web orders, the
   *  tiendas in its SKUs (each one sees its own lines in Pedidos Online). */
  storesLabel(order: Order): string {
    if (order.method === 'tienda') return order.storeCode ?? '—';
    // Pedido web: la tienda que lo tomó; si nadie lo tomó aún, se dice.
    if (order.dispatchStore) return `${order.dispatchStore} (despacha)`;
    if (order.status === 'PAID') return 'Por tomar';
    return storesOfOrder(order).join(', ') || '—';
  }

  // ===== Filters (run in the browser over the loaded list) =====
  readonly statusFilters = Object.keys(STATUS_FILTER_LABELS) as OrderStatusFilter[];
  readonly statusFilterLabels = STATUS_FILTER_LABELS;
  readonly filter = signal<OrderFilter>(EMPTY_ORDER_FILTER);
  readonly visibleOrders = computed(() => filterOrders(this.orders(), this.filter()));
  readonly filtering = computed(() => isFilterActive(this.filter()));

  setStatus(status: OrderStatusFilter): void {
    this.filter.update(f => ({ ...f, status }));
  }

  onFilter(field: 'from' | 'to' | 'query' | 'channel', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.filter.update(f =>
      field === 'channel' ? { ...f, channel: value as OrderChannelFilter } : { ...f, [field]: value }
    );
  }

  clearFilters(): void {
    this.filter.set(EMPTY_ORDER_FILTER);
  }

  readonly busyId = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  /** The order whose payment is open in the review panel */
  readonly reviewing = signal<Order | null>(null);
  readonly review = signal<AdminPaymentReview | null>(null);
  readonly reviewError = signal<string | null>(null);
  readonly operationReference = signal('');
  readonly securityCode = signal('');
  readonly amount = signal(0);

  onCode(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = cleanSecurityCode(input.value);
    this.securityCode.set(input.value);
  }
  readonly rejectReason = signal('');
  readonly reviewBusy = signal(false);

  ngOnInit(): void {
    this.store.load();
  }

  statusLabel(order: Order): string {
    if (order.voidedAt) return 'Anulada en caja';
    if (order.method !== 'tienda' && order.status) return ORDER_STAGE_LABELS[orderStage(order)];
    return order.status ? STATUS_LABELS[order.status] : 'Pagado';
  }

  /** Pedido web con el pago informado, esperando la confirmación */
  awaitingConfirmation(order: Order): boolean {
    return order.status === 'PENDING' && order.paymentStatus === 'REVIEW';
  }

  readonly toConfirmCount = computed(() => this.orders().filter(o => this.awaitingConfirmation(o)).length);

  itemsCount(order: Order): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  canAdvance(order: Order): boolean {
    return order.status === 'PAID' && !isDelivered(order);
  }

  canReview(order: Order): boolean {
    return order.method !== 'tienda' && (order.status === 'PENDING' || order.status === 'PAID');
  }

  canCancel(order: Order): boolean {
    return order.status === 'PENDING' || order.status === 'EXPIRED' || order.status === 'PAID';
  }

  advance(order: Order): void {
    this.runOn(order, done => this.store.advance(order.id, done));
  }

  cancel(order: Order): void {
    const warning = order.paidAt
      ? `¿Cancelar el pedido ${order.code}? Ya está pagado: no vuelve el stock ni se descuentan los puntos.`
      : `¿Cancelar el pedido ${order.code}? El stock vuelve a la tienda.`;
    if (!confirm(warning)) return;
    this.runOn(order, done => this.store.cancel(order.id, done));
  }

  openReview(order: Order): void {
    this.reviewing.set(order);
    this.review.set(null);
    this.reviewError.set(null);
    this.rejectReason.set('');
    this.store.payment(order.id, (error, review) => {
      if (error || !review) {
        this.reviewError.set(error);
        return;
      }
      this.review.set(review);
      // Nada prellenado: la administradora escribe lo que ve en su Yape.
      this.operationReference.set('');
      this.securityCode.set('');
      this.amount.set(0);
    });
  }

  closeReview(): void {
    this.reviewing.set(null);
    this.review.set(null);
  }

  readonly canConfirm = computed(
    () =>
      this.review()?.status === 'REVIEW' &&
      isSecurityCode(this.securityCode()) &&
      this.amount() >= 0.01 &&
      !this.reviewBusy()
  );

  confirmPayment(): void {
    const order = this.reviewing();
    if (!order || !this.canConfirm()) return;
    this.reviewBusy.set(true);
    this.reviewError.set(null);
    const amount = Math.round(this.amount() * 100) / 100;
    this.store.confirmPayment(order.id, this.securityCode(), this.operationReference().trim() || null, amount, error => {
      this.reviewBusy.set(false);
      if (error) {
        this.reviewError.set(error);
        return;
      }
      this.closeReview();
    });
  }

  rejectPayment(): void {
    const order = this.reviewing();
    const reason = this.rejectReason().trim();
    if (!order || !reason || this.reviewBusy()) return;
    this.reviewBusy.set(true);
    this.reviewError.set(null);
    this.store.rejectPayment(order.id, reason, error => {
      this.reviewBusy.set(false);
      if (error) {
        this.reviewError.set(error);
        return;
      }
      this.openReview(order);
    });
  }

  // Dar puntos: an in-store sale (any day) that didn't give its Puntos RedSport
  readonly pointsId = signal<string | null>(null);
  readonly pointsCustomer = signal<CustomerCard | null>(null);
  readonly pointsError = signal<string | null>(null);
  readonly pointsBusy = signal(false);

  canGivePoints(order: Order): boolean {
    return canGivePoints(order, true);
  }

  startPoints(order: Order): void {
    this.pointsId.set(order.id);
    this.pointsCustomer.set(null);
    this.pointsError.set(null);
  }

  cancelPoints(): void {
    this.pointsId.set(null);
    this.pointsError.set(null);
  }

  confirmPoints(order: Order): void {
    const customer = this.pointsCustomer();
    if (!customer) {
      this.pointsError.set('Busca y elige al cliente primero.');
      return;
    }
    this.pointsBusy.set(true);
    this.store.givePoints(order.id, customer.id, error => {
      this.pointsBusy.set(false);
      if (error) {
        this.pointsError.set(error);
        return;
      }
      this.pointsId.set(null);
    });
  }

  private runOn(order: Order, action: (done: (error: string | null) => void) => void): void {
    this.busyId.set(order.id);
    this.actionError.set(null);
    action(error => {
      this.busyId.set(null);
      if (error) this.actionError.set(`${order.code}: ${error}`);
    });
  }
}
