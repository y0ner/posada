import { Routes } from '@angular/router';
import { rolGuard } from '../../guards/rol.guard';

export const HABITACIONES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./habitaciones.page').then((m) => m.HabitacionesPage)
  },
  {
    path: 'nueva',
    canActivate: [rolGuard('admin')],
    loadComponent: () => import('./habitacion-form.page').then((m) => m.HabitacionFormPage)
  },
  {
    path: ':id/editar',
    canActivate: [rolGuard('admin')],
    loadComponent: () => import('./habitacion-form.page').then((m) => m.HabitacionFormPage)
  },
  {
    path: ':id',
    loadComponent: () => import('./habitacion-detalle.page').then((m) => m.HabitacionDetallePage)
  }
];

export default HABITACIONES_ROUTES;
