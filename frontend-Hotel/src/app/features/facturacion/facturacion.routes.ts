import { Routes } from '@angular/router';

export const FACTURACION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./facturacion.page').then((m) => m.FacturacionPage)
  }
];

export default FACTURACION_ROUTES;
