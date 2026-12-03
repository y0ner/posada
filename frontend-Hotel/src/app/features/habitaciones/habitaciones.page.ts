import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto del módulo de Habitaciones (tablero por pisos y listado operativo).
 */
@Component({
  selector: 'app-habitaciones-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Habitaciones" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class HabitacionesPage {}
