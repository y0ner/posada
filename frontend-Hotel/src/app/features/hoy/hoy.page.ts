import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto de la vista principal Hoy (tablero de llaves y operación diaria).
 */
@Component({
  selector: 'app-hoy-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Hoy" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class HoyPage {}
