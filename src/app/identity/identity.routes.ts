import { Routes } from '@angular/router';

export const IDENTITY_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./presentation/pages/account-page/account-page').then(m => m.AccountPage),
  },
  {
    // Mi cuenta → "Otros": for now only "Borrar cuenta" (customers)
    path: 'otros',
    loadComponent: () =>
      import('./presentation/pages/account-options-page/account-options-page').then(m => m.AccountOptionsPage),
  },
];
