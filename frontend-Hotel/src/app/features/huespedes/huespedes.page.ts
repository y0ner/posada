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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  forkJoin,
  merge,
  of,
  skip,
  switchMap
} from 'rxjs';
import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import { HotelContextService } from '../../services/hotel-context.service';
import {
  DatoResumen,
  FechaCortaPipe,
  UiEncabezadoPagina,
  UiInsignia,
  UiPanel,
  UiVacio
} from '../../ui';
import { HuespedesApiService, mensajeErrorHttp } from './huespedes.api';
import {
  FilaHuesped,
  derivarEstadoHuesped,
  extraerNacionalidades,
  filtrarClientesPorNacionalidad,
  nombreCompletoHuesped
} from './huespedes.modelo';

const TAMANO_PAGINA = 12;

/**
 * Directorio de huéspedes: búsqueda rápida con ?q=, filtro por nacionalidad,
 * estado actual derivado de sus reservas y paginación.
 */
@Component({
  selector: 'app-huespedes-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    UiEncabezadoPagina,
    UiPanel,
    UiInsignia,
    UiVacio,
    FechaCortaPipe
  ],
  templateUrl: './huespedes.page.html',
  styleUrl: './huespedes.page.css'
})
export class HuespedesPage implements OnInit {
  private readonly api = inject(HuespedesApiService);
  private readonly hotelContext = inject(HotelContextService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly busquedaSubject = new Subject<string>();
  private readonly reinicioBusquedaSubject = new Subject<string>();

  protected readonly clientes = signal<ClientResponseI[]>([]);
  protected readonly reservas = signal<ReservationResponseI[]>([]);
  protected readonly cargando = signal(true);
  protected readonly buscando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly consulta = signal('');
  protected readonly nacionalidad = signal('todas');
  protected readonly paginaActual = signal(1);
  protected readonly filasEsqueleto = [1, 2, 3, 4, 5, 6];

  protected readonly nacionalidades = computed(() => extraerNacionalidades(this.clientes()));

  private readonly reservasPorCliente = computed(() => {
    const mapa = new Map<number, ReservationResponseI[]>();
    for (const reserva of this.reservas()) {
      const lista = mapa.get(reserva.client_id);
      if (lista) {
        lista.push(reserva);
      } else {
        mapa.set(reserva.client_id, [reserva]);
      }
    }
    return mapa;
  });

  protected readonly filasCompletas = computed<FilaHuesped[]>(() => {
    const mapaReservas = this.reservasPorCliente();
    return this.clientes().map((cliente) => {
      const id = cliente.id ?? 0;
      const reservasCliente = mapaReservas.get(id) ?? [];
      return {
        cliente,
        nombreCompleto: nombreCompletoHuesped(cliente),
        resumen: derivarEstadoHuesped(reservasCliente)
      };
    });
  });

  protected readonly filasFiltradas = computed(() =>
    filtrarClientesPorNacionalidad(this.filasCompletas(), this.nacionalidad())
  );

  protected readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.filasFiltradas().length / TAMANO_PAGINA))
  );

  protected readonly filasPagina = computed(() => {
    const pagina = Math.min(this.paginaActual(), this.totalPaginas());
    const inicio = (pagina - 1) * TAMANO_PAGINA;
    return this.filasFiltradas().slice(inicio, inicio + TAMANO_PAGINA);
  });

  protected readonly textoPaginacion = computed(() => {
    const total = this.filasFiltradas().length;
    if (total === 0) {
      return 'Sin resultados';
    }
    const pagina = Math.min(this.paginaActual(), this.totalPaginas());
    const desde = (pagina - 1) * TAMANO_PAGINA + 1;
    const hasta = Math.min(pagina * TAMANO_PAGINA, total);
    const unidad = total === 1 ? 'huésped' : 'huéspedes';
    return `Mostrando ${desde}–${hasta} de ${total} ${unidad}`;
  });

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    const filas = this.filasCompletas();
    const total = filas.length;
    const enCasa = filas.filter((f) => f.resumen.estadoActual === 'en_casa').length;
    const recurrentes = filas.filter((f) => f.resumen.totalEstancias >= 2).length;
    const porcentaje = total > 0 ? Math.round((recurrentes / total) * 100) : 0;

    return [
      { valor: total, etiqueta: total === 1 ? 'registrado' : 'registrados' },
      { valor: enCasa, etiqueta: 'con estadía activa hoy' },
      { valor: `${porcentaje} %`, etiqueta: 'huéspedes recurrentes' }
    ];
  });

  protected readonly tieneFiltrosActivos = computed(
    () => this.consulta().trim() !== '' || this.nacionalidad() !== 'todas'
  );

  ngOnInit(): void {
    const qInicial = this.route.snapshot.queryParamMap.get('q') ?? '';
    this.consulta.set(qInicial);

    merge(
      this.busquedaSubject.pipe(debounceTime(250)),
      this.reinicioBusquedaSubject
    )
      .pipe(
        distinctUntilChanged(),
        switchMap((termino) => {
          this.consulta.set(termino);
          this.paginaActual.set(1);
          this.error.set(null);
          this.buscando.set(true);
          this.sincronizarQueryParam(termino);
          return this.api.listarClientes(termino).pipe(
            catchError((err: unknown) => {
              this.error.set(mensajeErrorHttp(err, 'No fue posible buscar huéspedes.'));
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((clientes) => {
        this.buscando.set(false);
        if (clientes !== null) {
          this.clientes.set(clientes);
        }
      });

    this.hotelContext
      .getCurrentHotel$()
      .pipe(skip(1), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.nacionalidad.set('todas');
        this.paginaActual.set(1);
        this.cargarDirectorio();
      });

    this.cargarDirectorio();
  }

  protected cargarDirectorio(): void {
    this.cargando.set(true);
    this.error.set(null);

    forkJoin({
      clientes: this.api.listarClientes(this.consulta()),
      reservas: this.api.listarReservasHotel().pipe(catchError(() => of([] as ReservationResponseI[])))
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ clientes, reservas }) => {
          this.clientes.set(clientes);
          this.reservas.set(reservas);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          this.error.set(mensajeErrorHttp(err, 'No fue posible cargar el directorio de huéspedes.'));
          this.cargando.set(false);
        }
      });
  }

  protected alEscribirBusqueda(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.busquedaSubject.next(valor);
  }

  protected alCambiarNacionalidad(evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    this.nacionalidad.set(valor || 'todas');
    this.paginaActual.set(1);
  }

  protected limpiarFiltros(): void {
    const habiaConsulta = this.consulta().trim() !== '';
    this.nacionalidad.set('todas');
    this.paginaActual.set(1);
    if (habiaConsulta) {
      this.reinicioBusquedaSubject.next('');
    }
  }

  protected paginaAnterior(): void {
    this.paginaActual.update((p) => Math.max(1, p - 1));
  }

  protected paginaSiguiente(): void {
    this.paginaActual.update((p) => Math.min(this.totalPaginas(), p + 1));
  }

  private sincronizarQueryParam(termino: string): void {
    const limpio = termino.trim();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: limpio || null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }
}
