import { Component, input } from '@angular/core';

export interface DatoResumen {
  valor: string | number;
  etiqueta: string;
}

/**
 * Encabezado principal de módulo: título en Barlow Condensed y línea de resumen o barra de acciones.
 */
@Component({
  selector: 'ui-encabezado-pagina',
  standalone: true,
  template: `
    <div class="page-header">
      <h1 class="page-title">{{ titulo() }}</h1>
      @if (resumen().length > 0) {
        <div class="resumen-linea" [attr.aria-label]="etiquetaResumen()">
          @for (dato of resumen(); track dato.etiqueta; let ultimo = $last) {
            <div class="resumen-dato">
              <strong class="num">{{ dato.valor }}</strong>
              <span>{{ dato.etiqueta }}</span>
            </div>
            @if (!ultimo) {
              <span class="resumen-sep" aria-hidden="true"></span>
            }
          }
        </div>
      }
      <ng-content select="[acciones]" />
      <ng-content />
    </div>
  `
})
export class UiEncabezadoPagina {
  readonly titulo = input.required<string>();
  readonly resumen = input<DatoResumen[]>([]);
  readonly etiquetaResumen = input<string>('Resumen');
}
