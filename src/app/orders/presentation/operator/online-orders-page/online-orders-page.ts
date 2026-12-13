import { Component } from '@angular/core';

/** Online orders are not assigned to a tienda yet (no API for it): the admin
 *  handles them from /admin/pedidos. This page says so instead of showing demo data. */
@Component({
  selector: 'app-online-orders-page',
  templateUrl: './online-orders-page.html',
  styleUrl: './online-orders-page.scss',
})
export class OnlineOrdersPage {}
