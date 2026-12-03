import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto del módulo de Facturación (pagos por método, cobros y cierre).
 */
@Component({
  selector: 'app-facturacion-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Facturación" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class FacturacionPage {}
