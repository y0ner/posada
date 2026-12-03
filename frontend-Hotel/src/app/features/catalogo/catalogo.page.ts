import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface SeccionCatalogo {
  ruta: string;
  etiqueta: string;
}

const SECCIONES_CATALOGO: readonly SeccionCatalogo[] = [
  { ruta: 'hoteles', etiqueta: 'Hoteles' },
  { ruta: 'tipos', etiqueta: 'Tipos' },
  { ruta: 'temporadas', etiqueta: 'Temporadas' },
  { ruta: 'tarifas', etiqueta: 'Tarifas' },
  { ruta: 'servicios', etiqueta: 'Servicios' }
];

/**
 * Contenedor del módulo Catálogo con navegación entre las 5 secciones de configuración.
 */
@Component({
  selector: 'app-catalogo-page',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <nav class="filtros-pills catalogo-tabs" aria-label="Secciones de catálogo">
      @for (seccion of secciones; track seccion.ruta) {
        <a
          [routerLink]="seccion.ruta"
          routerLinkActive="filtro-pill--activo"
          class="filtro-pill"
        >
          {{ seccion.etiqueta }}
        </a>
      }
    </nav>
    <router-outlet />
  `,
  styles: [
    `
      .catalogo-tabs {
        margin-bottom: 16px;
      }
    `
  ]
})
export class CatalogoPage {
  protected readonly secciones = SECCIONES_CATALOGO;
}
