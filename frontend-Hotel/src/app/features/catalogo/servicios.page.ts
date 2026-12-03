import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto de la sección Servicios dentro de Catálogo.
 */
@Component({
  selector: 'app-servicios-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Servicios" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class ServiciosPage {}
