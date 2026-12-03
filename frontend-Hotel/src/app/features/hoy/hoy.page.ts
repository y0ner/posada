import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { distinctUntilChanged, forkJoin, skip } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { RoomResponseI } from '../../models/Room';
import { HotelContextService } from '../../services/hotel-context.service';
import { ReservationService } from '../../services/Reservation.service';
import {
  DatoResumen,
  DineroPipe,
  FechaCortaPipe,
  TipoLlavero,
  UiEncabezadoPagina,
  UiInsignia,
  UiLlavero,
  UiPanel,
  UiVacio,
  tipoLlaveroDesdeNombre
} from '../../ui';
import { FilaOperativaComponent } from './fila-operativa.component';
import { ReservaTableroResumen, RespuestaTablero, TableroApi } from './tablero.api';
import {
  agruparGanchosPorPiso,
  contarEstadosTablero,
  extraerMensajeErrorApi,
  extraerTiposLeyenda,
  formatearDiaSemanaCorto,
  formatearDineroCop,
  formatearMesCortoConPunto,
  formatearNombreMes,
  formatearNombreMesAnterior
} from './tablero.logica';

/**
 * Pantalla principal de recepción ("Hoy"): tablero de llaves por piso,
 * alertas de salida con saldo, llegadas, salidas, huéspedes en casa,
 * ingresos del mes y proyección de los próximos 7 días.
 */
@Component({
  selector: 'app-hoy-page',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    UiEncabezadoPagina,
    UiPanel,
    UiLlavero,
    UiInsignia,
    UiVacio,
    DineroPipe,
    FechaCortaPipe,
    FilaOperativaComponent
  ],
  templateUrl: './hoy.page.html',
  styleUrl: './hoy.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HoyPage implements OnInit {
  private readonly tableroApi = inject(TableroApi);
  private readonly reservationService = inject(ReservationService);
  private readonly hotelContext = inject(HotelContextService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly hoyReal = formatDateOnly(new Date());

  protected readonly fechaSeleccionada = signal<string>(this.hoyReal);
  protected readonly tablero = signal<RespuestaTablero | null>(null);
  protected readonly habitaciones = signal<RoomResponseI[]>([]);
  protected readonly cargando = signal<boolean>(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly accionEnCurso = signal<number | null>(null);

  protected readonly esHoy = computed(() => this.fechaSeleccionada() === this.hoyReal);

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    const data = this.tablero();
    if (!data) {
      return [];
    }
    const porcentaje = Math.round(data.occupancy_rate * 100);
    const mesAbr = formatearMesCortoConPunto(data.date);
    return [
      {
        valor: `${data.occupied} / ${data.rooms_total}`,
        etiqueta: `ocupadas (${porcentaje} %)`
      },
      { valor: data.arrivals.length, etiqueta: 'llegan hoy' },
      { valor: data.departures.length, etiqueta: 'salen hoy' },
      { valor: data.out_of_service, etiqueta: 'fuera de servicio' },
      {
        valor: formatearDineroCop(data.revenue.month),
        etiqueta: `${mesAbr} a la fecha`
      }
    ];
  });

  protected readonly pisos = computed(() => {
    const data = this.tablero();
    const habs = this.habitaciones();
    if (!data || habs.length === 0) {
      return [];
    }
    return agruparGanchosPorPiso(habs, data);
  });

  protected readonly conteoEstados = computed(() => contarEstadosTablero(this.pisos()));
  protected readonly tiposLeyenda = computed(() => extraerTiposLeyenda(this.habitaciones()));

  protected readonly alertas = computed(() => this.tablero()?.alerts ?? []);
  protected readonly llegadas = computed(() => this.tablero()?.arrivals ?? []);
  protected readonly salidas = computed(() => this.tablero()?.departures ?? []);
  protected readonly enCasa = computed(() => this.tablero()?.in_house ?? []);
  protected readonly enCasaPrincipales = computed(() => this.enCasa().slice(0, 5));
  protected readonly enCasaRestantes = computed(() => this.enCasa().slice(5));
  protected readonly proximosDias = computed(() => this.tablero()?.upcoming ?? []);
  protected readonly ingresos = computed(() => this.tablero()?.revenue ?? null);

  protected readonly salidasConSaldo = computed(
    () => this.salidas().filter((r) => r.balance > 0 && r.status === 'CHECKED_IN').length
  );

  protected readonly roomsConSalidaPendiente = computed(() => {
    const ids = new Set<number>();
    for (const salida of this.salidas()) {
      if (salida.status === 'CHECKED_IN') {
        ids.add(salida.room.id);
      }
    }
    return ids;
  });

  protected readonly nombreMesActual = computed(() => {
    const fecha = this.tablero()?.date ?? this.fechaSeleccionada();
    return formatearNombreMes(fecha);
  });

  protected readonly nombreMesAnterior = computed(() => {
    const fecha = this.tablero()?.date ?? this.fechaSeleccionada();
    return formatearNombreMesAnterior(fecha);
  });

  ngOnInit(): void {
    this.cargarDatos();

    this.hotelContext
      .getCurrentHotel$()
      .pipe(skip(1), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.cargarDatos();
      });
  }

  protected cargarDatos(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    forkJoin({
      tablero: this.tableroApi.obtenerTablero(this.fechaSeleccionada()),
      habitaciones: this.tableroApi.obtenerHabitacionesActivas()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tablero, habitaciones }) => {
          this.tablero.set(tablero);
          this.habitaciones.set(habitaciones);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          this.errorCarga.set(
            extraerMensajeErrorApi(err, 'No fue posible cargar el tablero del día.')
          );
          this.cargando.set(false);
        }
      });
  }

  protected cambiarFecha(evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    const valor = input?.value?.trim();
    if (!valor) {
      return;
    }
    this.fechaSeleccionada.set(valor);
    this.cargarDatos();
  }

  protected irAHoy(): void {
    this.fechaSeleccionada.set(this.hoyReal);
    this.cargarDatos();
  }

  protected tipoDe(nombreTipo?: string | null): TipoLlavero {
    return tipoLlaveroDesdeNombre(nombreTipo);
  }

  protected diaSemanaCorto(fecha: string): string {
    return formatearDiaSemanaCorto(fecha);
  }

  protected habitacionOcupadaPorSalida(roomId: number): boolean {
    return this.roomsConSalidaPendiente().has(roomId);
  }

  protected confirmarCheckIn(reserva: ReservaTableroResumen): void {
    const huesped = `${reserva.client.first_name} ${reserva.client.last_name}`.trim();
    this.confirmationService.confirm({
      header: 'Confirmar check-in',
      message: `¿Registrar la entrada de ${huesped} en la habitación ${reserva.room.number}?`,
      icon: 'pi pi-sign-in',
      acceptLabel: 'Hacer check-in',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => this.ejecutarCheckIn(reserva)
    });
  }

  protected confirmarCheckOut(reserva: ReservaTableroResumen): void {
    const huesped = `${reserva.client.first_name} ${reserva.client.last_name}`.trim();
    this.confirmationService.confirm({
      header: 'Confirmar check-out',
      message: `¿Registrar la salida de ${huesped} de la habitación ${reserva.room.number}?`,
      icon: 'pi pi-sign-out',
      acceptLabel: 'Hacer check-out',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => this.ejecutarCheckOut(reserva)
    });
  }

  private ejecutarCheckIn(reserva: ReservaTableroResumen): void {
    this.accionEnCurso.set(reserva.id);
    this.reservationService
      .checkIn(reserva.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.accionEnCurso.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Check-in registrado',
            detail: `Habitación ${reserva.room.number} entregada a ${reserva.client.first_name} ${reserva.client.last_name}.`
          });
          this.cargarDatos();
        },
        error: (err: unknown) => {
          this.accionEnCurso.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo hacer check-in',
            detail: extraerMensajeErrorApi(err, 'Error al registrar la entrada.')
          });
        }
      });
  }

  private ejecutarCheckOut(reserva: ReservaTableroResumen): void {
    this.accionEnCurso.set(reserva.id);
    this.reservationService
      .checkOut(reserva.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.accionEnCurso.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Check-out registrado',
            detail: `Habitación ${reserva.room.number} liberada.`
          });
          this.cargarDatos();
        },
        error: (err: unknown) => {
          this.accionEnCurso.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo hacer check-out',
            detail: extraerMensajeErrorApi(err, 'Error al registrar la salida.')
          });
        }
      });
  }
}
