import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TipoLlavero, UiLlavero } from '../../ui';

/**
 * Fila operativa reutilizable para los paneles de Llegadas, Salidas,
 * Alertas con saldo y Huéspedes en casa del módulo Hoy.
 */
@Component({
  selector: 'app-fila-operativa',
  standalone: true,
  imports: [RouterLink, UiLlavero],
  templateUrl: './fila-operativa.component.html',
  styleUrl: './fila-operativa.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FilaOperativaComponent {
  readonly numero = input.required<string | number>();
  readonly tipo = input<TipoLlavero | 'alerta'>('sencilla');
  readonly titulo = input.required<string>();
  readonly ruta = input.required<string | unknown[]>();
  readonly subtitulo = input<string>('');
  readonly subtituloDestacado = input<string>('');
  readonly resaltada = input<boolean>(false);
  readonly alertaSubtitulo = input<boolean>(false);
  readonly alertaDestacado = input<boolean>(false);

  protected readonly esAlerta = computed(() => this.tipo() === 'alerta');
  protected readonly tipoLlavero = computed<TipoLlavero>(() => {
    const actual = this.tipo();
    return actual === 'alerta' ? 'sencilla' : actual;
  });
}
