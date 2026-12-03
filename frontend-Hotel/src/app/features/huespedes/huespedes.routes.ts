import { Routes } from '@angular/router';

export const HUESPEDES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./huespedes.page').then((m) => m.HuespedesPage)
  }
];

export default HUESPEDES_ROUTES;
