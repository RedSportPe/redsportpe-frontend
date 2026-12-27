import { Routes } from '@angular/router';
import { adminGuard } from './identity/application/admin.guard';
import { operatorGuard } from './identity/application/operator.guard';
import { unsavedChangesGuard } from './layout/unsaved-changes.guard';

export const routes: Routes = [
  {
    // Staff panel: left sidebar. Business rule: admins only.
    // MUST be declared before the store: the store mounts at '' (prefix match)
    // and its '**' fallback would otherwise swallow every /admin URL.
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./layout/admin-layout/admin-layout').then(m => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'productos' },
      {
        path: 'productos',
        loadChildren: () => import('./catalog/catalog.routes').then(m => m.CATALOG_ADMIN_ROUTES),
      },
      {
        path: 'inventario',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./catalog/presentation/admin/admin-inventory-page/admin-inventory-page').then(m => m.AdminInventoryPage),
      },
      {
        path: 'pedidos',
        loadComponent: () =>
          import('./orders/presentation/admin/admin-orders-page/admin-orders-page').then(m => m.AdminOrdersPage),
      },
      {
        path: 'reclamaciones',
        loadComponent: () =>
          import('./complaints/presentation/admin/admin-complaints-page/admin-complaints-page').then(m => m.AdminComplaintsPage),
      },
      {
        path: 'incidentes',
        loadComponent: () =>
          import('./orders/presentation/admin/admin-incidents-page/admin-incidents-page').then(m => m.AdminIncidentsPage),
      },
      {
        path: 'descuentos',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./promotions/presentation/admin/admin-promos-page/admin-promos-page').then(m => m.AdminPromosPage),
      },
      {
        path: 'agentes',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./identity/presentation/admin/admin-agents-page/admin-agents-page').then(m => m.AdminAgentsPage),
      },
      {
        path: 'equipo',
        loadComponent: () =>
          import('./identity/presentation/admin/admin-team-page/admin-team-page').then(m => m.AdminTeamPage),
      },
      {
        path: 'agentes/:storeCode',
        loadComponent: () =>
          import('./identity/presentation/admin/admin-agent-dashboard-page/admin-agent-dashboard-page').then(m => m.AdminAgentDashboardPage),
      },
      {
        // 404 inside the panel: unknown /admin URLs keep the sidebar
        path: '**',
        loadComponent: () =>
          import('./layout/not-found-page/not-found-page').then(m => m.NotFoundPage),
      },
    ],
  },
  {
    // In-store POS panel: operator only. Declared before the store ('' prefix
    // match) for the same route-order reason as /admin.
    path: 'operador',
    canActivate: [operatorGuard],
    loadComponent: () =>
      import('./layout/operator-layout/operator-layout').then(m => m.OperatorLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'caja' },
      {
        path: 'caja',
        loadComponent: () =>
          import('./orders/presentation/operator/pos-page/pos-page').then(m => m.PosPage),
      },
      {
        path: 'consultar',
        loadComponent: () =>
          import('./orders/presentation/operator/price-check-page/price-check-page').then(m => m.PriceCheckPage),
      },
      {
        path: 'ventas',
        loadComponent: () =>
          import('./orders/presentation/operator/operator-sales-page/operator-sales-page').then(m => m.OperatorSalesPage),
      },
      {
        path: 'stickers',
        loadComponent: () =>
          import('./orders/presentation/operator/label-print-page/label-print-page').then(m => m.LabelPrintPage),
      },
      {
        path: 'online',
        loadComponent: () =>
          import('./orders/presentation/operator/online-orders-page/online-orders-page').then(m => m.OnlineOrdersPage),
      },
      {
        path: 'mis-pedidos',
        loadComponent: () =>
          import('./orders/presentation/operator/my-orders-operator-page/my-orders-operator-page').then(m => m.MyOrdersOperatorPage),
      },
      {
        // 404 inside the panel: MUST stay last — it's a catch-all
        path: '**',
        loadComponent: () =>
          import('./layout/not-found-page/not-found-page').then(m => m.NotFoundPage),
      },
    ],
  },
  {
    // Landing (link in bio): full screen, without the store's header.
    // Declared before the store ('' prefix match) so its '**' doesn't catch it.
    path: 'lp',
    loadComponent: () =>
      import('./marketing/presentation/pages/landing-page/landing-page').then(m => m.LandingPage),
  },
  // Old address of the landing, kept so links already shared keep working
  { path: 'landing-page', pathMatch: 'full', redirectTo: 'lp' },
  {
    // Public store: top navbar
    path: '',
    loadComponent: () =>
      import('./layout/store-layout/store-layout').then(m => m.StoreLayout),
    children: [
      {
        path: '',
        loadChildren: () => import('./catalog/catalog.routes').then(m => m.CATALOG_ROUTES),
      },
      {
        path: 'promos',
        loadChildren: () => import('./promotions/promotions.routes').then(m => m.PROMOTIONS_ROUTES),
      },
      {
        path: 'carrito',
        loadChildren: () => import('./orders/orders.routes').then(m => m.ORDERS_ROUTES),
      },
      {
        path: 'checkout',
        loadChildren: () => import('./orders/orders.routes').then(m => m.CHECKOUT_ROUTES),
      },
      {
        path: 'pedidos',
        loadChildren: () => import('./orders/orders.routes').then(m => m.MY_ORDERS_ROUTES),
      },
      {
        path: 'cuenta',
        loadChildren: () => import('./identity/identity.routes').then(m => m.IDENTITY_ROUTES),
      },
      {
        // Libro de Reclamaciones virtual (Ley 32495): open to anyone, with or without an account
        path: 'libro-de-reclamaciones',
        loadComponent: () =>
          import('./complaints/presentation/pages/complaint-book-page/complaint-book-page').then(m => m.ComplaintBookPage),
      },
      {
        // Link from the "Crea una nueva contraseña" email (?token=...)
        path: 'restablecer-contrasena',
        loadComponent: () =>
          import('./identity/presentation/pages/reset-password-page/reset-password-page').then(m => m.ResetPasswordPage),
      },
      {
        // 404 inside the store: unknown URLs keep the navbar
        path: '**',
        loadComponent: () =>
          import('./layout/not-found-page/not-found-page').then(m => m.NotFoundPage),
      },
    ],
  },
];
