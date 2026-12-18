import { Component, OnInit, computed, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { StoreOnlineOrdersStore } from '../../../application/store-online-orders.store';
import { DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import { TRACKING_STEPS } from '../../../domain/order-tracking';
import { StoreOnlineOrder, cannotTakeReason } from '../../../domain/store-online-order.model';

/**
 * Pedidos web pagados. "Por tomar" llegan a todas las tiendas: la primera que
 * pulsa "Tomar pedido" se lo queda y al cliente le llega un correo. "Tomados
 * por mi tienda" son los que esta tienda prepara; la administradora avanza el despacho.
 */
@Component({
  selector: 'app-online-orders-page',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './online-orders-page.html',
  styleUrl: './online-orders-page.scss',
})
export class OnlineOrdersPage implements OnInit {
  readonly store = inject(StoreOnlineOrdersStore);
  readonly methodLabels = DELIVERY_METHOD_LABELS;
  readonly cannotTakeReason = cannotTakeReason;

  readonly groups = computed(() => [
    { title: 'Por tomar', orders: this.store.toTake(), empty: 'No hay pedidos nuevos por tomar.', mine: false },
    { title: 'Tomados por mi tienda', orders: this.store.mine(), empty: 'Tu tienda aún no tomó pedidos.', mine: true },
  ]);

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
