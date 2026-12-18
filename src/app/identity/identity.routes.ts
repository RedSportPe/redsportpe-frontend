import { Routes } from '@angular/router';

export const IDENTITY_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./presentation/pages/account-page/account-page').then(m => m.AccountPage),
  },
  {
    // Mi cuenta → Datos de entrega (celular, DNI, ubigeo, motorizado o Shalom)
    path: 'datos-entrega',
    loadComponent: () =>
      import('./presentation/pages/delivery-details-page/delivery-details-page').then(m => m.DeliveryDetailsPage),
  },
  {
    // Mi cuenta → "Otros": for now only "Borrar cuenta" (customers)
    path: 'otros',
    loadComponent: () =>
      import('./presentation/pages/account-options-page/account-options-page').then(m => m.AccountOptionsPage),
  },
];
