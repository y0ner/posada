import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface SeccionCatalogo {
  ruta: string;
  etiqueta: string;
  icono: string;
}

const SECCIONES_CATALOGO: readonly SeccionCatalogo[] = [
  { ruta: 'hoteles', etiqueta: 'Hoteles', icono: 'pi-building' },
  { ruta: 'tipos', etiqueta: 'Tipos', icono: 'pi-th-large' },
  { ruta: 'temporadas', etiqueta: 'Temporadas', icono: 'pi-calendar' },
  { ruta: 'tarifas', etiqueta: 'Tarifas', icono: 'pi-dollar' },
  { ruta: 'servicios', etiqueta: 'Servicios', icono: 'pi-list' }
];

/**
 * Contenedor del módulo Catálogo con navegación entre las 5 secciones de configuración.
 */
@Component({
  selector: 'app-catalogo-page',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="filtros-pills catalogo-tabs" aria-label="Secciones de catálogo">
      @for (seccion of secciones; track seccion.ruta) {
        <a
          [routerLink]="seccion.ruta"
          routerLinkActive="filtro-pill--activo"
          #enlace="routerLinkActive"
          [attr.aria-current]="enlace.isActive ? 'page' : null"
          class="filtro-pill"
        >
          <i [class]="'pi ' + seccion.icono" aria-hidden="true"></i>
          <span>{{ seccion.etiqueta }}</span>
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

      @media (max-width: 560px) {
        .catalogo-tabs .filtro-pill {
          min-height: 44px;
        }
      }
    `
  ]
})
export class CatalogoPage {
  protected readonly secciones = SECCIONES_CATALOGO;
}
