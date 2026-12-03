import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto de la sección Hoteles dentro de Catálogo.
 */
@Component({
  selector: 'app-hoteles-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Hoteles" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class HotelesPage {}
