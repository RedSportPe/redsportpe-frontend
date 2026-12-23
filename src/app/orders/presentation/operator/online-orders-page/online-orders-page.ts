import { Component, OnInit, computed, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { StoreOnlineOrdersStore } from '../../../application/store-online-orders.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import { TRACKING_STEPS } from '../../../domain/order-tracking';
import { StoreOnlineOrder, cannotTakeReason } from '../../../domain/store-online-order.model';

/**
 * Pedidos web con el pago confirmado por la administradora. Cada uno llega a
 * la tienda que tiene sus prendas: "Pendientes de despachar" los prepara esta
 * tienda y los marca despachados. "Prendas para otra tienda" son pedidos que
 * despacha otra tienda y llevan prendas de aquí. "Por tomar" son los pocos que
 * no se pudieron asignar solos: la primera tienda que los toma se los queda.
 */
@Component({
  selector: 'app-online-orders-page',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './online-orders-page.html',
  styleUrl: './online-orders-page.scss',
})
export class OnlineOrdersPage implements OnInit {
  readonly store = inject(StoreOnlineOrdersStore);
  /** Tienda de la caja (T1, T2…) */
  private readonly auth = inject(AuthStore);
  readonly myStore = computed(() => this.auth.currentUser()?.storeCode ?? null);
  readonly methodLabels = DELIVERY_METHOD_LABELS;
  readonly cannotTakeReason = cannotTakeReason;

  readonly groups = computed(() =>
    [
      { key: 'despachar', title: 'Pendientes de despachar', orders: this.store.toDispatch(), empty: 'No tienes pedidos por despachar.', show: true },
      { key: 'otra', title: 'Prendas para otra tienda', orders: this.store.helping(), empty: '', show: this.store.helping().length > 0 },
      { key: 'tomar', title: 'Por tomar', orders: this.store.toTake(), empty: '', show: this.store.toTake().length > 0 },
      { key: 'despachados', title: 'Despachados', orders: this.store.dispatched(), empty: 'Aún no despachaste pedidos.', show: true },
    ].filter(g => g.show),
  );

  /** Prendas de este pedido que son de otra tienda (las pasa esa tienda). */
  fromOtherStores(order: StoreOnlineOrder): string[] {
    return [...new Set(order.items.map(i => i.store).filter((s): s is string => !!s && s !== order.dispatchStore))];
  }

  dispatch(order: StoreOnlineOrder): void {
    if (!confirm(`¿Marcar el pedido ${order.code} como despachado? El cliente lo verá como "Despachado".`)) return;
    this.store.dispatch(order.id);
  }

  ngOnInit(): void {
    this.store.load();
  }

  stepLabel(order: StoreOnlineOrder): string {
    return TRACKING_STEPS[order.method][order.trackingStep];
  }

  destination(order: StoreOnlineOrder): string {
    const s = order.shipping;
    const place = [s.district, s.province, s.department].filter(Boolean).join(', ');
    return order.method === 'shalom'
      ? `Agencia Shalom: ${s.agency ?? ''}${place ? ' (' + place + ')' : ''}`
      : [s.address, place].filter(Boolean).join(', ') + (s.reference ? ` · Ref.: ${s.reference}` : '');
  }
}
