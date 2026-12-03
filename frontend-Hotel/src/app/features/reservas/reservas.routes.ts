import { Routes } from '@angular/router';

export const RESERVAS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./reservas.page').then((m) => m.ReservasPage)
  },
  {
    path: 'nueva',
    loadComponent: () => import('./reservas.page').then((m) => m.ReservasPage)
  }
];

export default RESERVAS_ROUTES;
