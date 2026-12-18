import { Routes } from '@angular/router';
import { ONLINE_SALES_OPEN } from './domain/online-sales';

/** Mounted at /carrito while online sales are open */
const OPEN_ORDERS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./presentation/pages/cart-page/cart-page').then(m => m.CartPage),
  },
  // Dirección antigua del checkout: ahora vive en /checkout, por pasos
  { path: 'checkout', pathMatch: 'full', redirectTo: '/checkout' },
  {
    path: 'pago/:id',
    loadComponent: () =>
      import('./presentation/pages/payment-page/payment-page').then(m => m.PaymentPage),
  },
];

/** Online sales closed: every /carrito address (cart, checkout, payment) shows the notice */
const CLOSED_ORDERS_ROUTES: Routes = [
  {
    path: '**',
    loadComponent: () =>
      import('./presentation/pages/under-construction-page/under-construction-page').then(m => m.UnderConstructionPage),
  },
];

/** Mounted at /carrito */
export const ORDERS_ROUTES: Routes = ONLINE_SALES_OPEN ? OPEN_ORDERS_ROUTES : CLOSED_ORDERS_ROUTES;

/** Checkout por pasos: /checkout/datos → /direccion → /envio → /pago */
const OPEN_CHECKOUT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'datos' },
  {
    path: ':step',
    loadComponent: () =>
      import('./presentation/pages/checkout-steps-page/checkout-steps-page').then(m => m.CheckoutStepsPage),
  },
];

/** Mounted at /checkout (closed sales: the same notice as /carrito) */
export const CHECKOUT_ROUTES: Routes = ONLINE_SALES_OPEN ? OPEN_CHECKOUT_ROUTES : CLOSED_ORDERS_ROUTES;

/** Mounted at /pedidos */
export const MY_ORDERS_ROUTES: Routes = [
  {
    // En curso: pagados y aún no entregados, con su estado
    path: '',
    loadComponent: () =>
      import('./presentation/pages/my-orders-page/my-orders-page').then(m => m.MyOrdersPage),
  },
  {
    // Historial: lo que ya se entregó, con su detalle
    path: 'historial',
    data: { history: true },
    loadComponent: () =>
      import('./presentation/pages/my-orders-page/my-orders-page').then(m => m.MyOrdersPage),
  },
];
