import { Routes } from '@angular/router';

export const CATALOGO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./catalogo.page').then((m) => m.CatalogoPage),
    children: [
      {
        path: '',
        redirectTo: 'hoteles',
        pathMatch: 'full'
      },
      {
        path: 'hoteles',
        loadComponent: () => import('./hoteles.page').then((m) => m.HotelesPage)
      },
      {
        path: 'tipos',
        loadComponent: () => import('./tipos.page').then((m) => m.TiposPage)
      },
      {
        path: 'temporadas',
        loadComponent: () => import('./temporadas.page').then((m) => m.TemporadasPage)
      },
      {
        path: 'tarifas',
        loadComponent: () => import('./tarifas.page').then((m) => m.TarifasPage)
      },
      {
        path: 'servicios',
        loadComponent: () => import('./servicios.page').then((m) => m.ServiciosPage)
      }
    ]
  }
];

export default CATALOGO_ROUTES;
