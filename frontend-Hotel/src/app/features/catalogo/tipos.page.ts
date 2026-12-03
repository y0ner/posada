import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto de la sección Tipos de habitación dentro de Catálogo.
 */
@Component({
  selector: 'app-tipos-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Tipos de habitación" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class TiposPage {}
