import { Routes } from '@angular/router';

export const HUESPEDES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./huespedes.page').then((m) => m.HuespedesPage)
  },
  {
    path: 'nuevo',
    loadComponent: () =>
      import('./huesped-formulario.page').then((m) => m.HuespedFormularioPage)
  },
  {
    path: ':id/editar',
    loadComponent: () =>
      import('./huesped-formulario.page').then((m) => m.HuespedFormularioPage)
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./huesped-ficha.page').then((m) => m.HuespedFichaPage)
  }
];

export default HUESPEDES_ROUTES;
