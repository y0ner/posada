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
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Drawer } from 'primeng/drawer';
import { Skeleton } from 'primeng/skeleton';
import { distinctUntilChanged } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { SeasonI, SeasonResponseI } from '../../models/Season';
import { SeasonService } from '../../services/Season.service';
import { HotelContextService } from '../../services/hotel-context.service';
import {
  DatoResumen,
  FechaCortaPipe,
  UiCampo,
  UiEncabezadoPagina,
  UiPanel,
  UiVacio
} from '../../ui';
import {
  CategoriaTemporada,
  HuecoTemporada,
  construirLineaTiempoTemporadas,
  contarDiasInclusivos,
  distribuirErrorServidor,
  extraerErrorApi,
  validadorMayorQueCero,
  validadorTextoRequerido
} from './catalogo.utils';

function validadorRangoFechas(grupo: AbstractControl): ValidationErrors | null {
  const inicio = grupo.get('start_date')?.value as string | undefined;
  const fin = grupo.get('end_date')?.value as string | undefined;
  if (!inicio || !fin) {
    return null;
  }
  return fin < inicio ? { rangoInvalido: true } : null;
}

/**
 * Administración de temporadas del hotel activo: línea de tiempo de los próximos 12 meses
 * con bandas y huecos, tabla densa, creación/edición en Drawer con manejo de solape (409)
 * y desactivación lógica con confirmación.
 */
@Component({
  selector: 'app-temporadas-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Drawer,
    Skeleton,
    UiEncabezadoPagina,
    UiPanel,
    UiVacio,
    UiCampo,
    FechaCortaPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './catalogo.shared.css',
  styles: [
    `
      .timeline-resumen {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 14px;
        margin-bottom: 10px;
        font-size: 13px;
        color: var(--texto-suave);
      }

      .timeline-contenedor {
        border: 1px solid var(--borde);
        border-radius: var(--radio-control);
        background: var(--superficie-tenue);
        padding: 10px 10px 12px;
      }

      .timeline-meses {
        display: flex;
        width: 100%;
        margin-bottom: 6px;
        border-bottom: 1px solid var(--borde);
        padding-bottom: 5px;
      }

      .timeline-mes {
        min-width: 0;
        padding: 0 3px;
        font-size: 11.5px;
        font-weight: 600;
        color: var(--texto-suave);
        border-left: 1px solid var(--borde);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .timeline-mes:first-child {
        border-left: none;
      }

      .timeline-mes-inicial {
        display: none;
      }

      .timeline-pista {
        position: relative;
        height: 44px;
        width: 100%;
        border-radius: 8px;
        border: 1px dashed var(--borde-fuerte);
        background: var(--superficie);
        overflow: hidden;
      }

      .timeline-hueco {
        position: absolute;
        top: 0;
        bottom: 0;
        background: var(--superficie-tenue);
        border-right: 1px dashed var(--borde);
      }

      .timeline-banda {
        position: absolute;
        top: 5px;
        bottom: 5px;
        min-width: 6px;
        border-radius: 6px;
        border: 1px solid var(--borde-fuerte);
        padding: 0 7px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-family: var(--fuente-ui);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        overflow: hidden;
        white-space: nowrap;
        text-align: left;
        transition: filter 120ms ease;
      }

      .timeline-banda:hover {
        filter: brightness(0.97);
      }

      .timeline-banda--baja {
        background: var(--estado-libre-suave);
        border-color: var(--estado-libre);
        color: var(--estado-libre-texto);
      }

      .timeline-banda--media {
        background: var(--badge-confirmada-bg);
        border-color: var(--esmalte-sencilla);
        color: var(--badge-confirmada-texto);
      }

      .timeline-banda--alta {
        background: var(--estado-llega-suave);
        border-color: var(--laton);
        color: var(--estado-llega-texto);
      }

      .timeline-banda-nombre {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .timeline-banda-mult {
        font-family: var(--fuente-numero);
        font-size: 13px;
        flex-shrink: 0;
      }

      .timeline-leyenda {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        margin-top: 10px;
        font-size: 12.5px;
        color: var(--texto-suave);
      }

      .timeline-leyenda-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .timeline-muestra {
        width: 14px;
        height: 10px;
        border-radius: 3px;
        border: 1px solid var(--borde-fuerte);
        display: inline-block;
      }

      .timeline-muestra--baja {
        background: var(--estado-libre-suave);
        border-color: var(--estado-libre);
      }

      .timeline-muestra--media {
        background: var(--badge-confirmada-bg);
        border-color: var(--esmalte-sencilla);
      }

      .timeline-muestra--alta {
        background: var(--estado-llega-suave);
        border-color: var(--laton);
      }

      .timeline-muestra--hueco {
        background: var(--superficie);
        border-style: dashed;
      }

      .timeline-huecos-lista {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid var(--borde);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        font-size: 12.5px;
        color: var(--texto-suave);
      }

      .timeline-hueco-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 9px;
        border-radius: 999px;
        border: 1px dashed var(--borde-fuerte);
        background: var(--superficie);
        font-family: var(--fuente-ui);
        font-size: 12px;
        color: var(--texto);
        cursor: pointer;
      }

      .timeline-hueco-btn:hover {
        border-color: var(--laton);
        background: var(--laton-suave);
      }

      .temporadas-separacion {
        margin-top: 16px;
      }

      @media (max-width: 560px) {
        .timeline-mes-largo {
          display: none;
        }

        .timeline-mes-inicial {
          display: inline;
        }

        .timeline-mes {
          text-align: center;
          padding: 0 1px;
        }

        .timeline-banda-mult {
          display: none;
        }

        .timeline-hueco-btn {
          min-height: 44px;
        }
      }
    `
  ],
  template: `
    <ui-encabezado-pagina
      titulo="Temporadas"
      [resumen]="resumen()"
      etiquetaResumen="Resumen de temporadas"
    >
      <button acciones type="button" class="btn btn--primario" (click)="abrirCrear()">
        <i class="pi pi-plus" aria-hidden="true"></i>
        <span>Nueva temporada</span>
      </button>
    </ui-encabezado-pagina>

    <ui-panel
      titulo="Línea de tiempo · próximos 12 meses"
      icono="pi-calendar"
      [conteo]="'(' + lineaTiempo().bandas.length + ' bandas)'"
    >
      @if (cargando()) {
        <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando línea de tiempo">
          <p-skeleton height="76px" borderRadius="8px" />
        </div>
      } @else if (errorCarga()) {
        <div class="catalogo-error-banner" role="alert">
          <span class="catalogo-error-texto">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <span>{{ errorCarga() }}</span>
          </span>
          <button type="button" class="btn btn--secundario btn--sm" (click)="cargar()">
            Reintentar
          </button>
        </div>
      } @else {
        <div class="timeline-resumen">
          <span>
            Ventana:
            <strong class="num">{{ lineaTiempo().inicioVentana | fechaCorta }}</strong>
            al
            <strong class="num">{{ lineaTiempo().finVentana | fechaCorta }}</strong>
          </span>
          <span>
            @if (lineaTiempo().diasSinTemporada === 0) {
              <span class="badge badge--libre">Cobertura completa en los próximos 12 meses</span>
            } @else {
              <strong class="num">{{ lineaTiempo().diasSinTemporada }}</strong>
              días sin temporada (aplicarán precio base de habitación)
            }
          </span>
        </div>

        <div class="timeline-contenedor">
          <div class="timeline-meses" aria-hidden="true">
            @for (mes of lineaTiempo().meses; track mes.clave) {
              <div class="timeline-mes" [style.width.%]="mes.anchoPct">
                <span class="timeline-mes-largo">
                  {{ mes.etiquetaCorta }}@if (mes.mostrarAnio) { {{ mes.anio }} }
                </span>
                <span class="timeline-mes-inicial">{{ mes.inicial }}</span>
              </div>
            }
          </div>

          <div
            class="timeline-pista"
            role="region"
            aria-label="Bandas de temporadas en los próximos 12 meses"
          >
            @for (hueco of lineaTiempo().huecos; track hueco.startDate) {
              <div
                class="timeline-hueco"
                [style.left.%]="hueco.leftPct"
                [style.width.%]="hueco.widthPct"
                [title]="'Sin temporada: ' + hueco.startDate + ' a ' + hueco.endDate + ' (' + hueco.dias + ' días)'"
              ></div>
            }

            @for (banda of lineaTiempo().bandas; track banda.season.id) {
              <button
                type="button"
                class="timeline-banda"
                [class.timeline-banda--baja]="banda.categoria === 'baja'"
                [class.timeline-banda--media]="banda.categoria === 'media'"
                [class.timeline-banda--alta]="banda.categoria === 'alta'"
                [style.left.%]="banda.leftPct"
                [style.width.%]="banda.widthPct"
                [title]="
                  banda.season.name +
                  ' (' +
                  banda.startClamped +
                  ' a ' +
                  banda.endClamped +
                  ', ×' +
                  banda.season.price_multiplier +
                  ')'
                "
                [attr.aria-label]="'Editar temporada ' + banda.season.name"
                (click)="abrirEditar(banda.season)"
              >
                <span class="timeline-banda-nombre">{{ banda.season.name }}</span>
                <span class="timeline-banda-mult">×{{ banda.season.price_multiplier }}</span>
              </button>
            }
          </div>

          <div class="timeline-leyenda">
            <span class="timeline-leyenda-item">
              <span class="timeline-muestra timeline-muestra--baja" aria-hidden="true"></span>
              <span>Descuento (&lt; 1×)</span>
            </span>
            <span class="timeline-leyenda-item">
              <span class="timeline-muestra timeline-muestra--media" aria-hidden="true"></span>
              <span>Estándar (1×)</span>
            </span>
            <span class="timeline-leyenda-item">
              <span class="timeline-muestra timeline-muestra--alta" aria-hidden="true"></span>
              <span>Alta (&gt; 1×)</span>
            </span>
            <span class="timeline-leyenda-item">
              <span class="timeline-muestra timeline-muestra--hueco" aria-hidden="true"></span>
              <span>Hueco sin temporada (precio base)</span>
            </span>
          </div>

          @if (lineaTiempo().huecos.length > 0) {
            <div class="timeline-huecos-lista">
              <span>Huecos detectados (clic para crear temporada):</span>
              @for (hueco of lineaTiempo().huecos; track hueco.startDate) {
                <button
                  type="button"
                  class="timeline-hueco-btn"
                  (click)="abrirCrearEnHueco(hueco)"
                >
                  <i class="pi pi-plus" aria-hidden="true"></i>
                  <span class="num">
                    {{ hueco.startDate | fechaCorta }} – {{ hueco.endDate | fechaCorta }}
                    ({{ hueco.dias }} d)
                  </span>
                </button>
              }
            </div>
          }
        </div>
      }
    </ui-panel>

    <div class="temporadas-separacion">
      <ui-panel
        titulo="Temporadas del hotel"
        icono="pi-list"
        [conteo]="'(' + temporadasFiltradas().length + ')'"
      >
        <div class="toolbar">
          <div class="toolbar-grupo">
            <div class="buscador">
              <i class="pi pi-search" aria-hidden="true"></i>
              <label for="temporadas-busqueda" class="sr-only">Buscar temporada</label>
              <input
                id="temporadas-busqueda"
                type="search"
                class="input"
                placeholder="Buscar por nombre"
                [value]="busqueda()"
                (input)="actualizarBusqueda($event)"
              />
            </div>
          </div>
        </div>

        @if (cargando()) {
          <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando temporadas">
            <p-skeleton height="36px" borderRadius="8px" />
            <p-skeleton height="36px" borderRadius="8px" />
            <p-skeleton height="36px" borderRadius="8px" />
          </div>
        } @else if (errorCarga()) {
          <div class="catalogo-error-banner" role="alert">
            <span class="catalogo-error-texto">
              <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
              <span>{{ errorCarga() }}</span>
            </span>
            <button type="button" class="btn btn--secundario btn--sm" (click)="cargar()">
              Reintentar
            </button>
          </div>
        } @else if (temporadas().length === 0) {
          <ui-vacio mensaje="No hay temporadas activas configuradas para este hotel." icono="pi-calendar">
            <button type="button" class="btn btn--primario btn--sm" (click)="abrirCrear()">
              Crear primera temporada
            </button>
          </ui-vacio>
        } @else if (temporadasFiltradas().length === 0) {
          <ui-vacio mensaje="Ninguna temporada coincide con la búsqueda." icono="pi-search" />
        } @else {
          <div class="tabla-wrap">
            <table class="tabla tabla--responsiva">
              <thead>
                <tr>
                  <th scope="col">Temporada</th>
                  <th scope="col">Inicio</th>
                  <th scope="col">Fin</th>
                  <th scope="col" class="num">Duración</th>
                  <th scope="col" class="num">Multiplicador</th>
                  <th scope="col" class="num">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (temporada of temporadasFiltradas(); track temporada.id) {
                  <tr>
                    <td data-label="Temporada">
                      <strong>{{ temporada.name }}</strong>
                    </td>
                    <td data-label="Inicio" class="fecha">
                      {{ temporada.start_date | fechaCorta }}
                    </td>
                    <td data-label="Fin" class="fecha">
                      {{ temporada.end_date | fechaCorta }}
                    </td>
                    <td data-label="Duración" class="num">
                      {{ duracionDias(temporada) }} días
                    </td>
                    <td data-label="Multiplicador" class="num">
                      <span
                        class="badge"
                        [class.badge--libre]="categoriaDe(temporada.price_multiplier) === 'baja'"
                        [class.badge--confirmada]="categoriaDe(temporada.price_multiplier) === 'media'"
                        [class.badge--llega]="categoriaDe(temporada.price_multiplier) === 'alta'"
                      >
                        ×{{ temporada.price_multiplier }}
                      </span>
                    </td>
                    <td data-label="" class="num">
                      <div class="catalogo-acciones">
                        <button
                          type="button"
                          class="btn btn--secundario btn--sm"
                          (click)="abrirEditar(temporada)"
                          [attr.aria-label]="'Editar ' + temporada.name"
                        >
                          <i class="pi pi-pencil" aria-hidden="true"></i>
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          class="btn btn--alerta btn--sm"
                          (click)="confirmarDesactivar(temporada)"
                          [attr.aria-label]="'Desactivar ' + temporada.name"
                        >
                          <i class="pi pi-ban" aria-hidden="true"></i>
                          <span>Desactivar</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </ui-panel>
    </div>

    <p-drawer
      [visible]="drawerVisible()"
      (visibleChange)="alCambiarVisibilidad($event)"
      position="right"
      [modal]="true"
      [header]="tituloDrawer()"
      [style]="{ width: 'min(460px, 100vw)' }"
    >
      @if (errorDrawer()) {
        <div class="catalogo-drawer-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          <span>{{ errorDrawer() }}</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="guardar()" class="catalogo-form" novalidate>
        <ui-campo etiqueta="Nombre de la temporada" forId="season-name" [requerido]="true" [error]="errorCampo('name')">
          <input
            id="season-name"
            type="text"
            class="input"
            [class.input--error]="!!errorCampo('name')"
            formControlName="name"
            placeholder="Ej. Temporada alta de fin de año"
          />
        </ui-campo>

        <div class="catalogo-form-fila">
          <ui-campo
            etiqueta="Fecha de inicio"
            forId="season-start-date"
            [requerido]="true"
            [error]="errorCampo('start_date')"
          >
            <input
              id="season-start-date"
              type="date"
              class="input"
              [class.input--error]="!!errorCampo('start_date') || !!errorSolape()"
              formControlName="start_date"
            />
          </ui-campo>

          <ui-campo
            etiqueta="Fecha de fin"
            forId="season-end-date"
            [requerido]="true"
            [error]="errorCampo('end_date')"
          >
            <input
              id="season-end-date"
              type="date"
              class="input"
              [class.input--error]="!!errorCampo('end_date')"
              formControlName="end_date"
            />
          </ui-campo>
        </div>

        <ui-campo
          etiqueta="Multiplicador de precio"
          forId="season-multiplier"
          [requerido]="true"
          ayuda="Debe ser mayor a 0 (ej. 1 para base, 1.3 para +30%)"
          [error]="errorCampo('price_multiplier')"
        >
          <input
            id="season-multiplier"
            type="number"
            min="0.01"
            step="0.05"
            class="input"
            [class.input--error]="!!errorCampo('price_multiplier')"
            formControlName="price_multiplier"
          />
        </ui-campo>

        <div class="catalogo-drawer-pie">
          <button
            type="button"
            class="btn btn--secundario"
            [disabled]="guardando()"
            (click)="cerrarDrawer()"
          >
            Cancelar
          </button>
          <button type="submit" class="btn btn--primario" [disabled]="guardando()">
            {{ guardando() ? 'Guardando...' : temporadaEnEdicion() ? 'Guardar cambios' : 'Crear temporada' }}
          </button>
        </div>
      </form>
    </p-drawer>
  `
})
export class TemporadasPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly seasonService = inject(SeasonService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly temporadas = signal<SeasonResponseI[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly busqueda = signal('');

  protected readonly drawerVisible = signal(false);
  protected readonly guardando = signal(false);
  protected readonly temporadaEnEdicion = signal<SeasonResponseI | null>(null);
  protected readonly errorDrawer = signal<string | null>(null);
  protected readonly errorSolape = signal<string | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected readonly lineaTiempo = computed(() =>
    construirLineaTiempoTemporadas(this.temporadas())
  );

  protected readonly temporadasFiltradas = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const lista = this.temporadas().slice().sort((a, b) =>
      formatDateOnly(a.start_date).localeCompare(formatDateOnly(b.start_date))
    );
    if (!termino) {
      return lista;
    }
    return lista.filter((temporada) => temporada.name.toLowerCase().includes(termino));
  });

  protected readonly resumen = computed<DatoResumen[]>(() => {
    const total = this.temporadas().length;
    const huecos = this.lineaTiempo().huecos.length;
    return [
      { valor: total, etiqueta: total === 1 ? 'temporada activa' : 'temporadas activas' },
      { valor: huecos, etiqueta: huecos === 1 ? 'hueco en 12 meses' : 'huecos en 12 meses' }
    ];
  });

  protected readonly tituloDrawer = computed(() =>
    this.temporadaEnEdicion() ? 'Editar temporada' : 'Nueva temporada'
  );

  protected readonly form = this.fb.nonNullable.group(
    {
      name: ['', [validadorTextoRequerido]],
      start_date: ['', [Validators.required]],
      end_date: ['', [Validators.required]],
      price_multiplier: [1, [Validators.required, validadorMayorQueCero]]
    },
    { validators: validadorRangoFechas }
  );

  constructor() {
    for (const nombreCampo of Object.keys(this.form.controls)) {
      const control = this.form.get(nombreCampo);
      control?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.limpiarErrorCampo(nombreCampo);
        if (nombreCampo === 'start_date' || nombreCampo === 'end_date') {
          this.errorSolape.set(null);
          this.limpiarErrorCampo('start_date');
          this.limpiarErrorCampo('end_date');
        }
      });
    }
  }

  ngOnInit(): void {
    this.hotelContextService
      .getCurrentHotel$()
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.cargar();
      });
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.seasonService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.temporadas.set(lista);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          const detalle = extraerErrorApi(err, 'No se pudieron cargar las temporadas.');
          this.errorCarga.set(detalle.message);
          this.cargando.set(false);
        }
      });
  }

  protected actualizarBusqueda(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.busqueda.set(input.value);
  }

  protected duracionDias(temporada: SeasonResponseI): number {
    return contarDiasInclusivos(temporada.start_date, temporada.end_date);
  }

  protected categoriaDe(multiplicador: number): CategoriaTemporada {
    const num = Number(multiplicador);
    if (num > 1) {
      return 'alta';
    }
    if (num < 1) {
      return 'baja';
    }
    return 'media';
  }

  protected abrirCrear(): void {
    this.temporadaEnEdicion.set(null);
    this.limpiarErroresServidor();
    const hoy = formatDateOnly(new Date());
    this.form.reset({
      name: '',
      start_date: hoy,
      end_date: hoy,
      price_multiplier: 1
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirCrearEnHueco(hueco: HuecoTemporada): void {
    this.temporadaEnEdicion.set(null);
    this.limpiarErroresServidor();
    this.form.reset({
      name: '',
      start_date: hueco.startDate,
      end_date: hueco.endDate,
      price_multiplier: 1
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirEditar(temporada: SeasonResponseI): void {
    this.temporadaEnEdicion.set(temporada);
    this.limpiarErroresServidor();
    this.form.reset({
      name: temporada.name,
      start_date: formatDateOnly(temporada.start_date),
      end_date: formatDateOnly(temporada.end_date),
      price_multiplier: Number(temporada.price_multiplier)
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected alCambiarVisibilidad(visible: boolean): void {
    if (!visible) {
      this.cerrarDrawer();
    } else {
      this.drawerVisible.set(true);
    }
  }

  protected cerrarDrawer(): void {
    this.drawerVisible.set(false);
    this.guardando.set(false);
    this.limpiarErroresServidor();
  }

  protected guardar(): void {
    this.limpiarErroresServidor();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const hotelId = this.hotelContextService.getCurrentHotelId();
    const payload: SeasonI = {
      name: raw.name.trim(),
      start_date: raw.start_date,
      end_date: raw.end_date,
      price_multiplier: Number(raw.price_multiplier),
      ...(hotelId !== null ? { hotel_id: hotelId } : {})
    };

    this.guardando.set(true);
    const editada = this.temporadaEnEdicion();
    const peticion$ =
      editada?.id !== undefined
        ? this.seasonService.update(editada.id, payload)
        : this.seasonService.create(payload);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.drawerVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: editada ? 'Temporada actualizada' : 'Temporada creada',
          detail: guardada.name
        });
        this.cargar();
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err, 'No se pudo guardar la temporada.');
      }
    });
  }

  protected confirmarDesactivar(temporada: SeasonResponseI): void {
    if (temporada.id === undefined) {
      return;
    }
    const id = temporada.id;
    this.confirmationService.confirm({
      header: 'Desactivar temporada',
      message: `Se desactivará "${temporada.name}". Sus fechas quedarán libres y las habitaciones aplicarán su precio base mientras no haya otra temporada.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.seasonService
          .delete(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Temporada desactivada',
                detail: temporada.name
              });
              this.cargar();
            },
            error: (err: unknown) => {
              const detalle = extraerErrorApi(err, 'No se pudo desactivar la temporada.');
              this.messageService.add({
                severity: 'error',
                summary: 'Error al desactivar',
                detail: detalle.message
              });
            }
          });
      }
    });
  }

  protected errorCampo(
    campo: 'name' | 'start_date' | 'end_date' | 'price_multiplier'
  ): string | null {
    const delServidor = this.erroresServidor()[campo];
    if (delServidor) {
      return delServidor;
    }
    if (campo === 'end_date' && this.errorSolape()) {
      return this.errorSolape();
    }
    const control = this.form.controls[campo];
    if (campo === 'end_date' && (control.touched || this.form.controls.start_date.touched)) {
      if (this.form.hasError('rangoInvalido')) {
        return 'La fecha de fin debe ser mayor o igual a la fecha de inicio.';
      }
    }
    if (!control.touched || control.valid) {
      return null;
    }
    if (campo === 'name' && control.hasError('required')) {
      return 'El nombre es obligatorio.';
    }
    if ((campo === 'start_date' || campo === 'end_date') && control.hasError('required')) {
      return 'La fecha es obligatoria.';
    }
    if (campo === 'price_multiplier') {
      if (control.hasError('required')) {
        return 'El multiplicador es obligatorio.';
      }
      if (control.hasError('positive')) {
        return 'El multiplicador de precio debe ser mayor a 0.';
      }
    }
    return 'Valor inválido.';
  }

  private limpiarErrorCampo(campo: string): void {
    const actuales = this.erroresServidor();
    if (actuales[campo]) {
      const copia = { ...actuales };
      delete copia[campo];
      this.erroresServidor.set(copia);
    }
    if (this.errorDrawer()) {
      this.errorDrawer.set(null);
    }
  }

  private limpiarErroresServidor(): void {
    this.erroresServidor.set({});
    this.errorSolape.set(null);
    this.errorDrawer.set(null);
  }

  private aplicarErrorServidor(err: unknown, defecto: string): void {
    const resultado = distribuirErrorServidor(err, defecto, Object.keys(this.form.controls));
    if (Object.keys(resultado.fields).length > 0) {
      this.erroresServidor.set(resultado.fields);
    }
    if (resultado.isConflict && resultado.conflictMessage) {
      this.errorSolape.set(resultado.conflictMessage);
    }
    this.errorDrawer.set(resultado.bannerError);
  }
}
