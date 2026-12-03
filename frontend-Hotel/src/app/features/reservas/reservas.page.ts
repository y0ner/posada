import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto del módulo de Reservas (cuadro de ocupación, creación y detalle).
 */
@Component({
  selector: 'app-reservas-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Reservas" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class ReservasPage {}
