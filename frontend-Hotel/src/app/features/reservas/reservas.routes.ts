import { Routes } from '@angular/router';

export const RESERVAS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./reservas.page').then((m) => m.ReservasPage)
  },
  {
    path: 'nueva',
    loadComponent: () =>
      import('./reserva-formulario.page').then((m) => m.ReservaFormularioPage)
  },
  {
    path: ':id/editar',
    loadComponent: () =>
      import('./reserva-formulario.page').then((m) => m.ReservaFormularioPage)
  },
  {
    path: ':id',
    loadComponent: () => import('./reserva-detalle.page').then((m) => m.ReservaDetallePage)
  }
];

export default RESERVAS_ROUTES;
