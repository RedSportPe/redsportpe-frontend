import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { OrdersStore } from '../../../application/orders.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { Order, DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import {
  TRACKING_STEPS,
  dispatchStatus,
  isDelivered,
  splitByProgress,
} from '../../../domain/order-tracking';
import { colorLabel } from '../../../../catalog/domain/product-filtering';

@Component({
  selector: 'app-my-orders-page',
  imports: [RouterLink, CurrencyPipe, DatePipe],
  templateUrl: './my-orders-page.html',
  styleUrl: './my-orders-page.scss',
})
export class MyOrdersPage {
  readonly ordersStore = inject(OrdersStore);
  readonly authStore = inject(AuthStore);

  readonly methodLabels = DELIVERY_METHOD_LABELS;
  readonly isDelivered = isDelivered;
  readonly colorLabel = colorLabel;
  readonly dispatchStatus = dispatchStatus;

  /** /pedidos = en curso; /pedidos/historial = ya entregados */
  readonly history = inject(ActivatedRoute).snapshot.data['history'] === true;
  private readonly split = computed(() => splitByProgress(this.ordersStore.paidOrders()));
  readonly orders = computed(() =>
    this.history ? this.split().history : this.split().inProgress,
  );
  readonly otherCount = computed(() =>
    this.history ? this.split().inProgress.length : this.split().history.length,
  );

  constructor() {
    // Payments the store confirmed since the last visit show up here
    this.ordersStore.reload();
  }

  /** Orders with their detail panel expanded */
  private _expanded = signal<Set<string>>(new Set());

  isExpanded(orderId: string): boolean {
    return this._expanded().has(orderId);
  }

  toggleDetail(orderId: string): void {
    const expanded = new Set(this._expanded());
    expanded.has(orderId) ? expanded.delete(orderId) : expanded.add(orderId);
    this._expanded.set(expanded);
  }

  steps(order: Order): string[] {
    return TRACKING_STEPS[order.method];
  }

  itemsCount(order: Order): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  /** "Consultar" the first time this session; "Actualizar pedido" afterwards */
  buttonLabel(order: Order): string {
    return this.ordersStore.hasConsulted(order.id) ? 'Actualizar pedido' : 'Consultar';
  }
}
