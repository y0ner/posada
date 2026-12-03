import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { catchError, combineLatest, distinctUntilChanged, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { AuthService } from '../../services/auth.service';
import { HotelContextService } from '../../services/hotel-context.service';
import { ReservationService } from '../../services/Reservation.service';
import { RoomService } from '../../services/Room.service';
import {
  DatoResumen,
  DineroPipe,
  FechaCortaPipe,
  UiEncabezadoPagina,
  UiInsignia,
  UiLlavero,
  UiPanel,
  UiVacio
} from '../../ui';
import {
  ETIQUETAS_ESTADO_HOY,
  HabitacionConEstado,
  calcularEstadoHabitacionHoy,
  extraerMensajeError,
  nombreHuesped
} from './habitaciones.modelo';

/**
 * Vista de detalle de una habitación: ficha técnica, estado de hoy,
 * reserva actual, próximas reservas y acciones de administración (solo admin).
 */
@Component({
  selector: 'app-habitacion-detalle-page',
  standalone: true,
  imports: [
    RouterLink,
    UiEncabezadoPagina,
    UiPanel,
    UiLlavero,
    UiInsignia,
    UiVacio,
    DineroPipe,
    FechaCortaPipe
  ],
  templateUrl: './habitacion-detalle.page.html',
  styleUrl: './habitacion-detalle.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HabitacionDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly reservationService = inject(ReservationService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly authService = inject(AuthService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly usuario = toSignal(this.authService.currentUser$, {
    initialValue: this.authService.getCurrentUser()
  });

  protected readonly esAdmin = computed(
    () => this.usuario()?.roles?.includes('admin') ?? this.authService.hasRole('admin')
  );

  protected readonly hoy = formatDateOnly(new Date());
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO_HOY;
  protected readonly nombreHuesped = nombreHuesped;

  protected readonly cargando = signal(true);
  protected readonly procesando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly habitacion = signal<RoomResponseI | null>(null);
  protected readonly reservas = signal<ReservationResponseI[]>([]);

  protected readonly habitacionId = signal<number | null>(null);

  protected readonly detalleEstado = computed<HabitacionConEstado | null>(() => {
    const room = this.habitacion();
    if (!room) {
      return null;
    }
    return calcularEstadoHabitacionHoy(room, this.reservas(), this.hoy);
  });

  protected readonly historialReservas = computed<ReservationResponseI[]>(() => {
    const actualId = this.detalleEstado()?.reservaActual?.id;
    const proximasIds = new Set(
      (this.detalleEstado()?.proximasReservas ?? []).map((r) => r.id)
    );
    return this.reservas()
      .filter((r) => r.id !== actualId && !proximasIds.has(r.id))
      .slice()
      .sort((a, b) => {
        const finA = formatDateOnly(a.end_date);
        const finB = formatDateOnly(b.end_date);
        if (finA !== finB) {
          return finA > finB ? -1 : 1;
        }
        return b.id - a.id;
      });
  });

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    const detalle = this.detalleEstado();
    if (!detalle) {
      return [];
    }
    return [
      { valor: `Piso ${detalle.room.floor}`, etiqueta: detalle.room.roomtype?.name ?? 'Habitación' },
      { valor: `${detalle.room.capacity} pers.`, etiqueta: 'capacidad' },
      { valor: ETIQUETAS_ESTADO_HOY[detalle.estadoHoy], etiqueta: 'hoy' }
    ];
  });

  ngOnInit(): void {
    const id$ = this.route.paramMap.pipe(
      map((params) => {
        const raw = params.get('id');
        const id = raw ? Number(raw) : Number.NaN;
        return Number.isInteger(id) && id > 0 ? id : null;
      }),
      distinctUntilChanged()
    );

    const hotel$ = this.hotelContextService.getCurrentHotel$().pipe(distinctUntilChanged());

    combineLatest([id$, hotel$])
      .pipe(
        tap(([id]) => {
          this.habitacionId.set(id);
          this.cargando.set(true);
          this.error.set(null);
        }),
        switchMap(([id]) => {
          if (id === null) {
            return of({ errorCarga: 'El identificador de la habitación es inválido.' });
          }
          return this.cargarPeticiones(id);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((resultado) => {
        this.aplicarResultado(resultado);
      });
  }

  protected recargar(): void {
    const id = this.habitacionId();
    if (id === null) {
      return;
    }
    this.cargando.set(true);
    this.error.set(null);
    this.cargarPeticiones(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        this.aplicarResultado(resultado);
      });
  }

  protected confirmarCambioDisponibilidad(room: RoomResponseI): void {
    if (!this.esAdmin() || !room.id || this.procesando()) {
      return;
    }

    const nuevoEstadoDisponible = !room.available;
    const accionTitulo = nuevoEstadoDisponible
      ? 'Marcar habitación disponible'
      : 'Marcar fuera de servicio';
    const mensaje = nuevoEstadoDisponible
      ? `La habitación ${room.number} volverá a estar disponible para recibir reservas.`
      : `La habitación ${room.number} quedará marcada fuera de servicio en el tablero.`;

    this.confirmationService.confirm({
      header: accionTitulo,
      message: mensaje,
      icon: nuevoEstadoDisponible ? 'pi pi-check-circle' : 'pi pi-ban',
      acceptLabel: nuevoEstadoDisponible ? 'Marcar disponible' : 'Marcar fuera de servicio',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: nuevoEstadoDisponible ? 'primary' : 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.ejecutarCambioDisponibilidad(room.id!, nuevoEstadoDisponible);
      }
    });
  }

  protected confirmarDesactivacion(room: RoomResponseI): void {
    if (!this.esAdmin() || !room.id || room.status === 'INACTIVE' || this.procesando()) {
      return;
    }

    this.confirmationService.confirm({
      header: `Desactivar habitación ${room.number}`,
      message:
        'La habitación dejará de mostrarse en el tablero y no podrá usarse en nuevas reservas. Se conservará su historial.',
      icon: 'pi pi-trash',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.ejecutarDesactivacion(room);
      }
    });
  }

  private ejecutarCambioDisponibilidad(id: number, available: boolean): void {
    this.procesando.set(true);
    this.roomService
      .update(id, { available })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.procesando.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Disponibilidad actualizada',
            detail: available
              ? 'La habitación quedó disponible.'
              : 'La habitación quedó fuera de servicio.'
          });
          this.recargar();
        },
        error: (err: unknown) => {
          this.procesando.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo actualizar la habitación',
            detail: extraerMensajeError(err, 'Ocurrió un error al cambiar la disponibilidad.')
          });
        }
      });
  }

  private ejecutarDesactivacion(room: RoomResponseI): void {
    if (!room.id) {
      return;
    }
    this.procesando.set(true);
    this.roomService
      .delete(room.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.procesando.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Habitación desactivada',
            detail: `La habitación ${room.number} fue desactivada.`
          });
          void this.router.navigate(['/habitaciones']);
        },
        error: (err: unknown) => {
          this.procesando.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo desactivar la habitación',
            detail: extraerMensajeError(err, 'Ocurrió un error al desactivar la habitación.')
          });
        }
      });
  }

  private cargarPeticiones(id: number) {
    return forkJoin({
      room: this.roomService.getById(id),
      reservations: this.reservationService.getAll({ room_id: id })
    }).pipe(
      catchError((err: unknown) =>
        of({
          errorCarga: extraerMensajeError(
            err,
            'No se pudo cargar la información de la habitación.'
          )
        })
      )
    );
  }

  private aplicarResultado(
    resultado:
      | { room: RoomResponseI; reservations: ReservationResponseI[] }
      | { errorCarga: string }
  ): void {
    this.cargando.set(false);
    if ('errorCarga' in resultado) {
      this.habitacion.set(null);
      this.reservas.set([]);
      this.error.set(resultado.errorCarga);
      return;
    }
    this.habitacion.set(resultado.room);
    this.reservas.set(resultado.reservations);
  }
}
