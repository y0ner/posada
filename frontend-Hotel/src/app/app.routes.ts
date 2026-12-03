import { Routes } from '@angular/router';
import { authGuard } from './guards/authguard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./components/auth/login/login').then((m) => m.Login)
  },
  {
    path: 'Hotel',
    loadComponent: () => import('./components/Hotel/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Hotel/new',
    loadComponent: () => import('./components/Hotel/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Hotel/edit/:id',
    loadComponent: () => import('./components/Hotel/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Hotel/delete/:id',
    loadComponent: () => import('./components/Hotel/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'TipoHabitacion',
    loadComponent: () => import('./components/TipoHabitacion/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'TipoHabitacion/new',
    loadComponent: () => import('./components/TipoHabitacion/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'TipoHabitacion/edit/:id',
    loadComponent: () => import('./components/TipoHabitacion/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'TipoHabitacion/delete/:id',
    loadComponent: () => import('./components/TipoHabitacion/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Habitacion',
    loadComponent: () => import('./components/Habitacion/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Habitacion/new',
    loadComponent: () => import('./components/Habitacion/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Habitacion/edit/:id',
    loadComponent: () => import('./components/Habitacion/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Habitacion/delete/:id',
    loadComponent: () => import('./components/Habitacion/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Temporada',
    loadComponent: () => import('./components/Temporada/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Temporada/new',
    loadComponent: () => import('./components/Temporada/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Temporada/edit/:id',
    loadComponent: () => import('./components/Temporada/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Temporada/delete/:id',
    loadComponent: () => import('./components/Temporada/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Tarifa',
    loadComponent: () => import('./components/Tarifa/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Tarifa/new',
    loadComponent: () => import('./components/Tarifa/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Tarifa/edit/:id',
    loadComponent: () => import('./components/Tarifa/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Tarifa/delete/:id',
    loadComponent: () => import('./components/Tarifa/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Cliente',
    loadComponent: () => import('./components/Cliente/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Cliente/new',
    loadComponent: () => import('./components/Cliente/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Cliente/edit/:id',
    loadComponent: () => import('./components/Cliente/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Cliente/delete/:id',
    loadComponent: () => import('./components/Cliente/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Servicio',
    loadComponent: () => import('./components/Servicio/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Servicio/new',
    loadComponent: () => import('./components/Servicio/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Servicio/edit/:id',
    loadComponent: () => import('./components/Servicio/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Servicio/delete/:id',
    loadComponent: () => import('./components/Servicio/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva',
    loadComponent: () => import('./components/Reserva/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva/new',
    loadComponent: () => import('./components/Reserva/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva/edit/:id',
    loadComponent: () => import('./components/Reserva/update/update').then((m) => m.Update),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva/:id/checkin',
    loadComponent: () => import('./components/Checkin/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva/:id/checkout',
    loadComponent: () => import('./components/Checkout/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva/:id/services',
    loadComponent: () =>
      import('./components/ReservationService/manage/manage').then((m) => m.Manage),
    canActivate: [authGuard]
  },
  {
    path: 'Reserva/delete/:id',
    loadComponent: () => import('./components/Reserva/delete/delete').then((m) => m.Delete),
    canActivate: [authGuard]
  },
  {
    path: 'Pago',
    loadComponent: () => import('./components/Pago/getall/getall').then((m) => m.Getall),
    canActivate: [authGuard]
  },
  {
    path: 'Pago/new',
    loadComponent: () => import('./components/Pago/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: 'Pago/new/:reservationId',
    loadComponent: () => import('./components/Pago/create/create').then((m) => m.Create),
    canActivate: [authGuard]
  },
  {
    path: '**',
    redirectTo: '/login',
    pathMatch: 'full'
  }
];
