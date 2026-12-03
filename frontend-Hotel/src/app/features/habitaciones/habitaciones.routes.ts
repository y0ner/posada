import { Routes } from '@angular/router';

export const HABITACIONES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./habitaciones.page').then((m) => m.HabitacionesPage)
  }
];

export default HABITACIONES_ROUTES;
