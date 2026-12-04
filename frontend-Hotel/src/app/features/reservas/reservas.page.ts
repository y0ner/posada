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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { SeasonResponseI } from '../../models/Season';
import { HotelContextService } from '../../services/hotel-context.service';
import { ReservationService } from '../../services/Reservation.service';
import { RoomService } from '../../services/Room.service';
import { SeasonService } from '../../services/Season.service';
import {
  FechaCortaPipe,
  FechaLargaPipe,
  UiEncabezadoPagina,
  UiInsignia,
  UiLlavero,
  UiPanel,
  UiVacio,
  tipoLlaveroDesdeNombre
} from '../../ui';
import {
  FiltroEstadoReserva,
  construirAgendaMovil,
  construirBandasTemporada,
  construirDiasGantt,
  construirFilasGantt,
  etiquetaHoyBoton,
  etiquetaRangoCorto,
  extraerErrorApi,
  nombreHuesped,
  numeroReservaTexto,
  sumarDiasYmd
} from './reservas.gantt';

/**
 * Cuadro de ocupación de 14 días: responde qué habitaciones están ocupadas o libres
 * y permite navegar a una ficha existente o crear una nueva reserva desde una celda libre.
 */
@Component({
  selector: 'app-reservas-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    UiEncabezadoPagina,
    UiPanel,
    UiLlavero,
    UiInsignia,
    UiVacio,
    FechaCortaPipe,
    FechaLargaPipe
  ],
  templateUrl: './reservas.page.html',
  styleUrl: './reservas.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReservasPage implements OnInit {
  private readonly reservationService = inject(ReservationService);
  private readonly roomService = inject(RoomService);
  private readonly seasonService = inject(SeasonService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = formatDateOnly(new Date());
  protected readonly inicioVentana = signal<string>(this.hoy);
  protected readonly busqueda = signal<string>('');
  protected readonly estadoFiltro = signal<FiltroEstadoReserva>('ALL');

  protected readonly cargando = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rooms = signal<RoomResponseI[]>([]);
  protected readonly seasons = signal<SeasonResponseI[]>([]);
  protected readonly reservations = signal<ReservationResponseI[]>([]);

  protected readonly tipoLlaveroDesdeNombre = tipoLlaveroDesdeNombre;
  protected readonly nombreHuesped = nombreHuesped;
  protected readonly numeroReservaTexto = numeroReservaTexto;

  protected readonly finVentana = computed(() => sumarDiasYmd(this.inicioVentana(), 13));
  protected readonly etiquetaHoy = computed(() => etiquetaHoyBoton(this.hoy));
  protected readonly rangoTexto = computed(() =>
    etiquetaRangoCorto(this.inicioVentana(), this.finVentana())
  );

  protected readonly dias = computed(() =>
    construirDiasGantt(this.inicioVentana(), this.hoy, this.seasons(), 14)
  );

  protected readonly bandasTemporada = computed(() => construirBandasTemporada(this.dias()));

  protected readonly filasGantt = computed(() =>
    construirFilasGantt(
      this.rooms(),
      this.reservations(),
      this.dias(),
      this.hoy,
      this.busqueda(),
      this.estadoFiltro()
    )
  );

  protected readonly agendaMovil = computed(() =>
    construirAgendaMovil(this.dias(), this.reservations(), this.busqueda(), this.estadoFiltro())
  );

  protected readonly hayFiltrosActivos = computed(
    () => this.busqueda().trim().length > 0 || this.estadoFiltro() !== 'ALL'
  );

  protected readonly habitacionesActivasConteo = computed(
    () => this.rooms().filter((room) => room.status === 'ACTIVE').length
  );

  ngOnInit(): void {
    let inicializado = false;
    this.hotelContextService
      .getCurrentHotel$()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (inicializado) {
          this.cargarTodo();
        }
      });

    inicializado = true;
    this.cargarTodo();
  }

  protected cargarTodo(): void {
    this.cargando.set(true);
    this.error.set(null);

    const estado = this.estadoFiltro();
    forkJoin({
      rooms: this.roomService.getAll(),
      seasons: this.seasonService.getAll(),
      reservations: this.reservationService.getAll({
        from: this.inicioVentana(),
        to: this.finVentana(),
        ...(estado === 'CANCELLED' ? { status: 'CANCELLED' } : {})
      })
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ rooms, seasons, reservations }) => {
          this.rooms.set(rooms);
          this.seasons.set(seasons);
          this.reservations.set(reservations);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          const { mensaje } = extraerErrorApi(err, 'No fue posible cargar el cuadro de ocupación.');
          this.error.set(mensaje);
          this.cargando.set(false);
        }
      });
  }

  protected irAQuincenaAnterior(): void {
    this.inicioVentana.update((actual) => sumarDiasYmd(actual, -14));
    this.recargarRango();
  }

  protected irAHoy(): void {
    if (this.inicioVentana() === this.hoy) {
      return;
    }
    this.inicioVentana.set(this.hoy);
    this.recargarRango();
  }

  protected irAQuincenaSiguiente(): void {
    this.inicioVentana.update((actual) => sumarDiasYmd(actual, 14));
    this.recargarRango();
  }

  protected cambiarEstadoFiltro(nuevoEstado: FiltroEstadoReserva): void {
    const anterior = this.estadoFiltro();
    this.estadoFiltro.set(nuevoEstado);
    if (nuevoEstado === 'CANCELLED' || anterior === 'CANCELLED') {
      this.recargarRango();
    }
  }

  protected limpiarFiltros(): void {
    const veniaCancelada = this.estadoFiltro() === 'CANCELLED';
    this.busqueda.set('');
    this.estadoFiltro.set('ALL');
    if (veniaCancelada) {
      this.recargarRango();
    }
  }

  private recargarRango(): void {
    if (this.rooms().length === 0) {
      this.cargarTodo();
      return;
    }
    this.cargarSoloReservas();
  }

  private cargarSoloReservas(): void {
    this.cargando.set(true);
    this.error.set(null);

    const estado = this.estadoFiltro();
    this.reservationService
      .getAll({
        from: this.inicioVentana(),
        to: this.finVentana(),
        ...(estado === 'CANCELLED' ? { status: 'CANCELLED' } : {})
      })
      .pipe(
        catchError((err: unknown) => {
          const { mensaje } = extraerErrorApi(err, 'No fue posible cargar las reservas del rango.');
          this.error.set(mensaje);
          this.cargando.set(false);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((lista) => {
        if (lista !== null) {
          this.reservations.set(lista);
          this.cargando.set(false);
        }
      });
  }
}
