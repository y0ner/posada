import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto del módulo de Huéspedes (directorio e historial de estadías).
 */
@Component({
  selector: 'app-huespedes-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Huéspedes" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class HuespedesPage {}
