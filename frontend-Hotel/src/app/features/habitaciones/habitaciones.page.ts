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
import { RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, forkJoin, of, switchMap, tap } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { AuthService } from '../../services/auth.service';
import { HotelContextService } from '../../services/hotel-context.service';
import { ReservationService } from '../../services/Reservation.service';
import { RoomService } from '../../services/Room.service';
import { RoomTypeService } from '../../services/RoomType.service';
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
  EstadoHabitacionHoy,
  HabitacionConEstado,
  agruparHabitacionesPorPiso,
  calcularEstadoHabitacionHoy,
  contarPorEstado,
  extraerMensajeError,
  filtrarHabitaciones,
  sumarDiasYmd
} from './habitaciones.modelo';

type ModoVistaHabitaciones = 'tablero' | 'tabla';

interface OpcionEstadoFiltro {
  valor: EstadoHabitacionHoy;
  etiqueta: string;
  clasePunto: string;
}

const OPCIONES_ESTADO: readonly OpcionEstadoFiltro[] = [
  { valor: 'libre', etiqueta: 'Libres', clasePunto: 'punto--libre' },
  { valor: 'ocupada', etiqueta: 'Ocupadas', clasePunto: 'punto--ocupada' },
  { valor: 'llega', etiqueta: 'Llegan hoy', clasePunto: 'punto--llega' },
  { valor: 'sale', etiqueta: 'Salen hoy', clasePunto: 'punto--sale' },
  { valor: 'fuera', etiqueta: 'Fuera de servicio', clasePunto: 'punto--fuera' }
];

/**
 * Vista principal del módulo de Habitaciones: tablero de llaves por piso y tabla operativa.
 */
@Component({
  selector: 'app-habitaciones-page',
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
  templateUrl: './habitaciones.page.html',
  styleUrl: './habitaciones.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HabitacionesPage implements OnInit {
  private readonly roomService = inject(RoomService);
  private readonly roomTypeService = inject(RoomTypeService);
  private readonly reservationService = inject(ReservationService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly usuario = toSignal(this.authService.currentUser$, {
    initialValue: this.authService.getCurrentUser()
  });

  protected readonly esAdmin = computed(
    () => this.usuario()?.roles?.includes('admin') ?? this.authService.hasRole('admin')
  );

  protected readonly hoy = formatDateOnly(new Date());
  protected readonly manana = sumarDiasYmd(this.hoy, 1);
  protected readonly opcionesEstado = OPCIONES_ESTADO;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO_HOY;

  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly habitaciones = signal<RoomResponseI[]>([]);
  protected readonly tiposHabitacion = signal<RoomTypeResponseI[]>([]);
  protected readonly reservasHoy = signal<ReservationResponseI[]>([]);

  protected readonly vista = signal<ModoVistaHabitaciones>('tablero');
  protected readonly estadoFiltro = signal<EstadoHabitacionHoy | 'todas'>('todas');
  protected readonly tipoFiltro = signal<number | null>(null);
  protected readonly pisoFiltro = signal<string | null>(null);
  protected readonly filtrosMovilAbiertos = signal(false);

  protected readonly habitacionesConEstado = computed<HabitacionConEstado[]>(() => {
    const reservas = this.reservasHoy();
    return this.habitaciones().map((room) =>
      calcularEstadoHabitacionHoy(room, reservas, this.hoy)
    );
  });

  protected readonly conteosEstado = computed(() =>
    contarPorEstado(this.habitacionesConEstado())
  );

  protected readonly pisosDisponibles = computed<string[]>(() => {
    const set = new Set<string>();
    for (const room of this.habitaciones()) {
      set.add(String(room.floor));
    }
    return Array.from(set).sort((a, b) => {
      const numA = Number(a);
      const numB = Number(b);
      if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
        return numA - numB;
      }
      return a.localeCompare(b, 'es', { numeric: true });
    });
  });

  protected readonly tiposActivos = computed(() =>
    this.tiposHabitacion().filter((t) => t.status !== 'INACTIVE')
  );

  protected readonly habitacionesFiltradas = computed(() =>
    filtrarHabitaciones(this.habitacionesConEstado(), {
      estado: this.estadoFiltro(),
      roomtypeId: this.tipoFiltro(),
      floor: this.pisoFiltro()
    })
  );

  protected readonly gruposPiso = computed(() =>
    agruparHabitacionesPorPiso(this.habitacionesFiltradas())
  );

  protected readonly hayFiltrosActivos = computed(
    () =>
      this.estadoFiltro() !== 'todas' ||
      this.tipoFiltro() !== null ||
      this.pisoFiltro() !== null
  );

  protected readonly cantidadFiltrosActivos = computed(() => {
    let total = 0;
    if (this.estadoFiltro() !== 'todas') {
      total += 1;
    }
    if (this.tipoFiltro() !== null) {
      total += 1;
    }
    if (this.pisoFiltro() !== null) {
      total += 1;
    }
    return total;
  });

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    const conteos = this.conteosEstado();
    if (conteos.todas === 0) {
      return [];
    }
    return [
      { valor: conteos.todas, etiqueta: 'habitaciones' },
      { valor: conteos.libre, etiqueta: 'libres' },
      { valor: conteos.ocupada, etiqueta: 'ocupadas' }
    ];
  });

  ngOnInit(): void {
    this.hotelContextService
      .getCurrentHotel$()
      .pipe(
        distinctUntilChanged(),
        tap(() => {
          this.cargando.set(true);
          this.error.set(null);
        }),
        switchMap(() => this.cargarPeticiones()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((resultado) => {
        this.aplicarResultadoCarga(resultado);
      });
  }

  protected recargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.cargarPeticiones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        this.aplicarResultadoCarga(resultado);
      });
  }

  protected cambiarVista(modo: ModoVistaHabitaciones): void {
    this.vista.set(modo);
  }

  protected seleccionarEstado(estado: EstadoHabitacionHoy | 'todas'): void {
    this.estadoFiltro.set(estado);
  }

  protected cambiarTipoFiltro(valor: string): void {
    if (!valor) {
      this.tipoFiltro.set(null);
      return;
    }
    const id = Number(valor);
    this.tipoFiltro.set(Number.isNaN(id) ? null : id);
  }

  protected cambiarPisoFiltro(valor: string): void {
    this.pisoFiltro.set(valor || null);
  }

  protected limpiarFiltros(): void {
    this.estadoFiltro.set('todas');
    this.tipoFiltro.set(null);
    this.pisoFiltro.set(null);
  }

  protected alternarFiltrosMovil(): void {
    this.filtrosMovilAbiertos.update((abierto) => !abierto);
  }

  protected conteoParaEstado(estado: EstadoHabitacionHoy): number {
    return this.conteosEstado()[estado];
  }

  protected ariaLlavero(item: HabitacionConEstado): string {
    const tipo = item.room.roomtype?.name ?? 'Habitación';
    const estadoTexto = ETIQUETAS_ESTADO_HOY[item.estadoHoy];
    return `Habitación ${item.room.number}, ${tipo}, ${estadoTexto}. Ver detalle`;
  }

  private cargarPeticiones() {
    return forkJoin({
      rooms: this.roomService.getAll(),
      roomTypes: this.roomTypeService.getAll(),
      reservations: this.reservationService.getAll({
        from: this.hoy,
        to: this.manana
      })
    }).pipe(
      catchError((err: unknown) =>
        of({
          errorCarga: extraerMensajeError(
            err,
            'No se pudieron cargar las habitaciones del hotel.'
          )
        })
      )
    );
  }

  private aplicarResultadoCarga(
    resultado:
      | {
          rooms: RoomResponseI[];
          roomTypes: RoomTypeResponseI[];
          reservations: ReservationResponseI[];
        }
      | { errorCarga: string }
  ): void {
    this.cargando.set(false);
    if ('errorCarga' in resultado) {
      this.error.set(resultado.errorCarga);
      return;
    }
    this.habitaciones.set(resultado.rooms);
    this.tiposHabitacion.set(resultado.roomTypes);
    this.reservasHoy.set(resultado.reservations);
  }
}
