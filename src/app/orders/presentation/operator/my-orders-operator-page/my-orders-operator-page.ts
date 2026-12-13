import { Component } from '@angular/core';

/** Online orders are not assigned to a tienda yet (no API for it): the admin
 *  handles them from /admin/pedidos. This page says so instead of showing demo data. */
@Component({
  selector: 'app-my-orders-operator-page',
  templateUrl: './my-orders-operator-page.html',
  styleUrl: './my-orders-operator-page.scss',
})
export class MyOrdersOperatorPage {}
