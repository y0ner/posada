import { Component, computed, input } from '@angular/core';

/**
 * Panel estándar sobre superficie blanca con cabecera opcional, icono, conteo y acciones.
 */
@Component({
  selector: 'ui-panel',
  standalone: true,
  template: `
    <section class="panel" [attr.aria-labelledby]="titulo() && tituloId() ? tituloId() : null">
      @if (titulo()) {
        <div class="panel-header">
          <h2 class="panel-title" [attr.id]="tituloId() || null">
            @if (iconoNormalizado()) {
              <i [class]="'pi ' + iconoNormalizado()" aria-hidden="true"></i>
            }
            <span>{{ titulo() }}</span>
            @if (conteo() !== null && conteo() !== undefined && conteo() !== '') {
              <span class="conteo">{{ conteo() }}</span>
            }
          </h2>
          <ng-content select="[acciones]" />
        </div>
      }
      <ng-content />
    </section>
  `
})
export class UiPanel {
  readonly titulo = input<string>('');
  readonly icono = input<string>('');
  readonly conteo = input<string | number | null>(null);
  readonly tituloId = input<string>('');

  protected readonly iconoNormalizado = computed(() => {
    const valor = this.icono().trim();
    if (!valor) {
      return '';
    }
    return valor.startsWith('pi ') ? valor.slice(3) : valor;
  });
}
