import { Routes } from '@angular/router';

export const HOY_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./hoy.page').then((m) => m.HoyPage)
  }
];

export default HOY_ROUTES;
