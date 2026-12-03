import { Component, computed, input } from '@angular/core';

/**
 * Bloque de estado vacío o módulo en construcción con icono PrimeIcons y texto descriptivo.
 */
@Component({
  selector: 'ui-vacio',
  standalone: true,
  template: `
    <div class="empty-state">
      <i [class]="'pi ' + iconoNormalizado()" aria-hidden="true"></i>
      <span>{{ mensaje() }}</span>
      <ng-content />
    </div>
  `
})
export class UiVacio {
  readonly mensaje = input.required<string>();
  readonly icono = input<string>('pi-inbox');

  protected readonly iconoNormalizado = computed(() => {
    const valor = this.icono().trim() || 'pi-inbox';
    return valor.startsWith('pi ') ? valor.slice(3) : valor;
  });
}
