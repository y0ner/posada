import { Component, input } from '@angular/core';

/**
 * Contenedor de campo de formulario con etiqueta, control proyectado, texto de ayuda opcional y mensaje de error.
 */
@Component({
  selector: 'ui-campo',
  standalone: true,
  template: `
    <div class="campo">
      <label [attr.for]="forId() || null">
        <span>{{ etiqueta() }}</span>
        @if (requerido()) {
          <span aria-hidden="true"> *</span>
        }
      </label>
      <ng-content />
      @if (ayuda() && !error()) {
        <span class="campo-ayuda">{{ ayuda() }}</span>
      }
      @if (error()) {
        <div class="mensaje-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          <span>{{ error() }}</span>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .campo-ayuda {
        font-size: 12.5px;
        color: var(--texto-suave);
      }
    `
  ]
})
export class UiCampo {
  readonly etiqueta = input.required<string>();
  readonly forId = input<string>('');
  readonly error = input<string | null | undefined>(null);
  readonly ayuda = input<string | null | undefined>(null);
  readonly requerido = input<boolean>(false);
}
