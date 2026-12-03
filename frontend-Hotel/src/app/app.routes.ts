import { Routes } from '@angular/router';
import { authGuard } from './guards/authguard';
import { rolGuard } from './guards/rol.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/acceso/acceso.page').then((m) => m.AccesoPage)
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/carcasa.component').then((m) => m.CarcasaComponent),
    children: [
      {
        path: '',
        redirectTo: 'hoy',
        pathMatch: 'full'
      },
      {
        path: 'hoy',
        loadChildren: () => import('./features/hoy/hoy.routes')
      },
      {
        path: 'reservas',
        loadChildren: () => import('./features/reservas/reservas.routes')
      },
      {
        path: 'habitaciones',
        loadChildren: () => import('./features/habitaciones/habitaciones.routes')
      },
      {
        path: 'huespedes',
        loadChildren: () => import('./features/huespedes/huespedes.routes')
      },
      {
        path: 'facturacion',
        loadChildren: () => import('./features/facturacion/facturacion.routes')
      },
      {
        path: 'catalogo',
        canActivate: [rolGuard('admin')],
        loadChildren: () => import('./features/catalogo/catalogo.routes')
      },
      {
        path: 'usuarios',
        canActivate: [rolGuard('admin')],
        loadChildren: () => import('./features/usuarios/usuarios.routes')
      },
      {
        path: '**',
        loadComponent: () => import('./shell/no-encontrada.page').then((m) => m.NoEncontradaPage)
      }
    ]
  }
];
