import { Component, computed, input } from '@angular/core';

export type TipoLlavero = 'sencilla' | 'doble' | 'familiar' | 'suite';
export type EstadoLlavero = 'libre' | 'ocupada' | 'llega' | 'sale' | 'fuera';
export type TamanoLlavero = 'normal' | 'compacto';

const ABREVIATURAS_TIPO: Record<TipoLlavero, string> = {
  sencilla: 'Sen',
  doble: 'Dob',
  familiar: 'Fam',
  suite: 'Sui'
};

/**
 * Convierte el nombre de un tipo de habitación del backend al esmalte del llavero.
 */
export function tipoLlaveroDesdeNombre(nombre?: string | null): TipoLlavero {
  const normalizado = (nombre ?? '').trim().toLowerCase();
  if (normalizado.includes('suite')) {
    return 'suite';
  }
  if (normalizado.includes('familiar')) {
    return 'familiar';
  }
  if (normalizado.includes('doble')) {
    return 'doble';
  }
  return 'sencilla';
}

/**
 * Llavero esmaltado de Posada: gancho de latón, óvalo con número en Barlow Condensed,
 * esmalte por tipo de habitación y estado operativo, en tamaño normal o compacto.
 */
@Component({
  selector: 'ui-llavero',
  standalone: true,
  templateUrl: './llavero.component.html',
  styleUrl: './llavero.component.css'
})
export class UiLlavero {
  readonly numero = input.required<string | number>();
  readonly tipo = input<TipoLlavero>('sencilla');
  readonly estado = input<EstadoLlavero>('libre');
  readonly tamano = input<TamanoLlavero>('normal');
  readonly etiqueta = input<string>('');
  readonly subtitulo = input<string>('');
  readonly alerta = input<boolean>(false);
  readonly etiquetaEstado = input<string>('Llega hoy');

  protected readonly abreviaturaTipo = computed(() => ABREVIATURAS_TIPO[this.tipo()]);
  protected readonly esOval = computed(
    () => this.estado() === 'libre' || this.estado() === 'llega'
  );
  protected readonly esContorno = computed(
    () => this.estado() === 'ocupada' || this.estado() === 'sale'
  );
  protected readonly claseMini = computed(() =>
    this.estado() === 'fuera'
      ? 'llavero-mini llavero-mini--fuera'
      : `llavero-mini llavero-mini--${this.tipo()}`
  );
}
