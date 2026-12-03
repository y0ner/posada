import { Component, computed, input } from '@angular/core';
import { PaymentStatus, ReservationStatus } from '../../models/Reservation';

export type EstadoInsignia =
  | ReservationStatus
  | PaymentStatus
  | 'libre'
  | 'ocupada'
  | 'llega'
  | 'sale'
  | 'fuera';

interface ConfigInsignia {
  etiqueta: string;
  clase: string;
}

const MAPA_INSIGNIAS: Record<EstadoInsignia, ConfigInsignia> = {
  PENDING: { etiqueta: 'Pendiente', clase: 'badge--llega' },
  CONFIRMED: { etiqueta: 'Confirmada', clase: 'badge--confirmada' },
  CHECKED_IN: { etiqueta: 'En casa', clase: 'badge--ocupada' },
  CHECKED_OUT: { etiqueta: 'Salió', clase: 'badge--libre' },
  CANCELLED: { etiqueta: 'Cancelada', clase: 'badge--fuera' },
  UNPAID: { etiqueta: 'Sin pago', clase: 'badge--sin-pago' },
  PARTIAL: { etiqueta: 'Parcial', clase: 'badge--parcial' },
  PAID: { etiqueta: 'Pagada', clase: 'badge--pagada' },
  libre: { etiqueta: 'Libre', clase: 'badge--libre' },
  ocupada: { etiqueta: 'Ocupada', clase: 'badge--ocupada' },
  llega: { etiqueta: 'Llega hoy', clase: 'badge--llega' },
  sale: { etiqueta: 'Sale hoy', clase: 'badge--sale' },
  fuera: { etiqueta: 'Fuera de servicio', clase: 'badge--fuera' }
};

/**
 * Insignia de estado para reservas, pagos y habitaciones con los colores de la maqueta.
 */
@Component({
  selector: 'ui-insignia',
  standalone: true,
  template: `
    <span [class]="'badge ' + configuracion().clase">
      @if (punto()) {
        <span [class]="'punto ' + clasePuntoNormalizada()" aria-hidden="true"></span>
      }
      <span>{{ texto() ?? configuracion().etiqueta }}</span>
    </span>
  `
})
export class UiInsignia {
  readonly estado = input.required<EstadoInsignia>();
  readonly texto = input<string | undefined>(undefined);
  readonly punto = input<boolean>(false);
  readonly clasePunto = input<string>('');

  protected readonly configuracion = computed(
    () => MAPA_INSIGNIAS[this.estado()] ?? { etiqueta: String(this.estado()), clase: 'badge--fuera' }
  );

  protected readonly clasePuntoNormalizada = computed(() => {
    const personalizada = this.clasePunto().trim();
    if (personalizada) {
      return personalizada;
    }
    const estadoActual = this.estado();
    if (
      estadoActual === 'libre' ||
      estadoActual === 'ocupada' ||
      estadoActual === 'llega' ||
      estadoActual === 'sale' ||
      estadoActual === 'fuera'
    ) {
      return `punto--${estadoActual}`;
    }
    return '';
  });
}
