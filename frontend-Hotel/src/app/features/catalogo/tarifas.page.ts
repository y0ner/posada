import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto de la sección Tarifas dentro de Catálogo.
 */
@Component({
  selector: 'app-tarifas-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Tarifas" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class TarifasPage {}
