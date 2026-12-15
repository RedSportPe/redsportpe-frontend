import { Component, OnInit, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { StoreOnlineOrdersStore } from '../../../application/store-online-orders.store';
import { DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import { TRACKING_STEPS } from '../../../domain/order-tracking';
import { StoreOnlineOrder } from '../../../domain/store-online-order.model';

/** Paid web orders this tienda must prepare: only its own garments (the SKU says
 *  which tienda holds the stock). Read-only: the admin advances the dispatch. */
@Component({
  selector: 'app-online-orders-page',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './online-orders-page.html',
  styleUrl: './online-orders-page.scss',
})
export class OnlineOrdersPage implements OnInit {
  readonly store = inject(StoreOnlineOrdersStore);
  readonly methodLabels = DELIVERY_METHOD_LABELS;

  ngOnInit(): void {
    this.store.load();
  }

  stepLabel(order: StoreOnlineOrder): string {
    return TRACKING_STEPS[order.method][order.trackingStep];
  }

  destination(order: StoreOnlineOrder): string {
    const s = order.shipping;
    return order.method === 'shalom'
      ? `Agencia Shalom: ${s.agency ?? ''}`
      : [s.address, s.district].filter(Boolean).join(', ');
  }
}
