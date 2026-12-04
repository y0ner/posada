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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Drawer } from 'primeng/drawer';
import { Skeleton } from 'primeng/skeleton';
import { distinctUntilChanged, forkJoin } from 'rxjs';
import { RateI, RateResponseI } from '../../models/Rate';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { SeasonResponseI } from '../../models/Season';
import { TarifaService } from '../../services/Rate.service';
import { RoomService } from '../../services/Room.service';
import { RoomTypeService } from '../../services/RoomType.service';
import { SeasonService } from '../../services/Season.service';
import { HotelContextService } from '../../services/hotel-context.service';
import {
  DatoResumen,
  DineroPipe,
  FechaCortaPipe,
  UiCampo,
  UiEncabezadoPagina,
  UiInsignia,
  UiPanel,
  UiVacio,
  tipoLlaveroDesdeNombre
} from '../../ui';
import {
  CeldaMatrizTarifa,
  construirMatrizTarifas,
  distribuirErrorServidor,
  extraerErrorApi,
  validadorTextoRequerido
} from './catalogo.utils';

/**
 * Administración de tarifas: matriz temporada × tipo de habitación (mostrando tarifas
 * explícitas y montos de respaldo `base_price × price_multiplier` rotulados "por multiplicador"),
 * listado denso de tarifas configuradas, creación/edición en Drawer y desactivación con confirmación.
 */
@Component({
  selector: 'app-tarifas-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Drawer,
    Skeleton,
    UiEncabezadoPagina,
    UiPanel,
    UiVacio,
    UiCampo,
    UiInsignia,
    DineroPipe,
    FechaCortaPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './catalogo.shared.css',
  styles: [
    `
      .matriz-wrap {
        width: 100%;
        overflow-x: auto;
        border: 1px solid var(--borde);
        border-radius: var(--radio-control);
        background: var(--superficie);
      }

      .matriz-tabla {
        width: 100%;
        min-width: 620px;
        border-collapse: separate;
        border-spacing: 0;
      }

      .matriz-tabla th,
      .matriz-tabla td {
        padding: 8px 10px;
        border-bottom: 1px solid var(--borde);
        border-right: 1px solid var(--borde);
        vertical-align: middle;
      }

      .matriz-tabla th:last-child,
      .matriz-tabla td:last-child {
        border-right: none;
      }

      .matriz-tabla tbody tr:last-child td {
        border-bottom: none;
      }

      .matriz-col-tipo {
        position: sticky;
        left: 0;
        z-index: 2;
        min-width: 170px;
        background: var(--superficie);
        border-right: 2px solid var(--borde-fuerte) !important;
        text-align: left;
      }

      .matriz-tabla thead th {
        background: var(--superficie-tenue);
        font-size: 12.5px;
        font-weight: 600;
        color: var(--texto-suave);
        text-align: left;
      }

      .matriz-tabla thead th.matriz-col-tipo {
        z-index: 3;
        background: var(--superficie-tenue);
      }

      .matriz-th-temporada {
        min-width: 150px;
      }

      .matriz-th-titulo {
        display: block;
        font-size: 13.5px;
        font-weight: 600;
        color: var(--texto);
      }

      .matriz-th-meta {
        display: block;
        margin-top: 2px;
        font-size: 11.5px;
        font-weight: 500;
        color: var(--texto-suave);
        font-variant-numeric: tabular-nums;
      }

      .matriz-celda-td {
        padding: 6px !important;
      }

      .matriz-celda {
        width: 100%;
        min-height: 54px;
        padding: 7px 10px;
        border-radius: var(--radio-control);
        border: 1px solid var(--laton-borde);
        background: var(--laton-suave);
        color: var(--texto);
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        gap: 2px;
        font-family: var(--fuente-ui);
        text-align: left;
        cursor: pointer;
        transition: border-color 120ms ease, background-color 120ms ease;
      }

      .matriz-celda:hover {
        border-color: var(--nogal);
        background: var(--superficie-hover);
      }

      .matriz-celda--multiplicador {
        border: 1px dashed var(--borde-fuerte);
        background: var(--estado-fuera-suave);
        color: var(--estado-fuera-texto);
      }

      .matriz-celda--multiplicador:hover {
        border-color: var(--laton);
        background: var(--superficie);
        color: var(--texto);
      }

      .matriz-celda-monto {
        font-family: var(--fuente-numero);
        font-size: 19px;
        font-weight: 600;
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
      }

      .matriz-celda-meta {
        font-size: 11.5px;
        color: var(--texto-suave);
        line-height: 1.2;
      }

      .matriz-leyenda {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 18px;
        margin-top: 12px;
        font-size: 12.5px;
        color: var(--texto-suave);
      }

      .matriz-leyenda-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .matriz-muestra {
        width: 14px;
        height: 12px;
        border-radius: 3px;
        display: inline-block;
      }

      .matriz-muestra--explicita {
        background: var(--laton-suave);
        border: 1px solid var(--laton-borde);
      }

      .matriz-muestra--multiplicador {
        background: var(--superficie-tenue);
        border: 1px dashed var(--borde-fuerte);
      }

      .tarifas-separacion {
        margin-top: 16px;
      }

      @media (max-width: 560px) {
        .matriz-col-tipo {
          min-width: 130px;
        }
      }
    `
  ],
  template: `
    <ui-encabezado-pagina titulo="Tarifas" [resumen]="resumen()" etiquetaResumen="Resumen de tarifas">
      <button
        acciones
        type="button"
        class="btn btn--primario"
        [disabled]="matriz().temporadas.length === 0 || tiposActivos().length === 0"
        (click)="abrirCrear()"
      >
        <i class="pi pi-plus" aria-hidden="true"></i>
        <span>Nueva tarifa</span>
      </button>
    </ui-encabezado-pagina>

    <ui-panel
      titulo="Matriz de precios por noche (temporada × tipo)"
      icono="pi-table"
      [conteo]="'(' + matriz().celdasConTarifa + ' / ' + matriz().totalCeldas + ' definidas)'"
    >
      @if (cargando()) {
        <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando matriz de tarifas">
          <p-skeleton height="40px" borderRadius="8px" />
          <p-skeleton height="40px" borderRadius="8px" />
          <p-skeleton height="40px" borderRadius="8px" />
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
      } @else if (matriz().temporadas.length === 0 || matriz().filas.length === 0) {
        <ui-vacio
          mensaje="Necesitas al menos una temporada activa y un tipo de habitación activo para construir la matriz de tarifas."
          icono="pi-table"
        />
      } @else {
        <div class="matriz-wrap" role="region" aria-label="Matriz de tarifas temporada por tipo">
          <table class="matriz-tabla">
            <thead>
              <tr>
                <th scope="col" class="matriz-col-tipo">Tipo de habitación</th>
                @for (temporada of matriz().temporadas; track temporada.id) {
                  <th scope="col" class="matriz-th-temporada">
                    <span class="matriz-th-titulo">{{ temporada.name }}</span>
                    <span class="matriz-th-meta">
                      {{ temporada.start_date | fechaCorta }} – {{ temporada.end_date | fechaCorta }}
                      · ×{{ temporada.price_multiplier }}
                    </span>
                  </th>
                }
              </tr>
            </thead>
            <tbody>
              @for (fila of matriz().filas; track fila.roomType.id) {
                <tr>
                  <th scope="row" class="matriz-col-tipo">
                    <span class="catalogo-nombre-tipo">
                      <span
                        [class]="'punto punto--' + colorTipo(fila.roomType.name)"
                        aria-hidden="true"
                      ></span>
                      <span>{{ fila.roomType.name }}</span>
                    </span>
                    <span class="catalogo-subdato num">
                      @if (fila.precioBaseUnico !== null) {
                        Base: {{ fila.precioBaseUnico | dinero }}
                      } @else if (fila.preciosBase.length > 1) {
                        Base desde {{ fila.preciosBase[0] | dinero }}
                      } @else {
                        Sin habitaciones en este hotel
                      }
                    </span>
                  </th>

                  @for (celda of fila.celdas; track celda.season.id) {
                    <td class="matriz-celda-td">
                      <button
                        type="button"
                        class="matriz-celda"
                        [class.matriz-celda--multiplicador]="celda.esPorMultiplicador"
                        (click)="abrirDesdeCelda(celda)"
                        [attr.aria-label]="descripcionAccesibleCelda(celda)"
                      >
                        @if (celda.tieneTarifa) {
                          <span class="matriz-celda-monto">
                            {{ celda.monto | dinero }}
                          </span>
                          <span class="matriz-celda-meta">
                            {{ celda.rate?.refundable ? 'Reembolsable' : 'No reembolsable' }}
                            @if (celda.moneda !== 'COP') { · {{ celda.moneda }} }
                          </span>
                        } @else if (!celda.sinHabitacionesBase) {
                          <span class="matriz-celda-monto">
                            @if (celda.montoMaximo !== null) {
                              {{ celda.monto | dinero }} – {{ celda.montoMaximo | dinero }}
                            } @else {
                              {{ celda.monto | dinero }}
                            }
                          </span>
                          <span class="matriz-celda-meta">por multiplicador</span>
                        } @else {
                          <span class="matriz-celda-monto">Base ×{{ celda.season.price_multiplier }}</span>
                          <span class="matriz-celda-meta">por multiplicador</span>
                        }
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="matriz-leyenda">
          <span class="matriz-leyenda-item">
            <span class="matriz-muestra matriz-muestra--explicita" aria-hidden="true"></span>
            <span>Tarifa fija configurada (clic para editar)</span>
          </span>
          <span class="matriz-leyenda-item">
            <span class="matriz-muestra matriz-muestra--multiplicador" aria-hidden="true"></span>
            <span>Sin tarifa fija: precio base de la habitación × multiplicador de la temporada</span>
          </span>
        </div>
      }
    </ui-panel>

    <div class="tarifas-separacion">
      <ui-panel
        titulo="Tarifas configuradas"
        icono="pi-dollar"
        [conteo]="'(' + tarifas().length + ')'"
      >
        @if (cargando()) {
          <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando tarifas">
            <p-skeleton height="36px" borderRadius="8px" />
            <p-skeleton height="36px" borderRadius="8px" />
          </div>
        } @else if (errorCarga()) {
          <div class="catalogo-error-banner" role="alert">
            <span class="catalogo-error-texto">
              <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
              <span>{{ errorCarga() }}</span>
            </span>
          </div>
        } @else if (tarifas().length === 0) {
          <ui-vacio
            mensaje="No hay tarifas fijas creadas; todas las noches usan el precio base por multiplicador."
            icono="pi-dollar"
          />
        } @else {
          <div class="tabla-wrap">
            <table class="tabla tabla--responsiva">
              <thead>
                <tr>
                  <th scope="col">Temporada</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Condición</th>
                  <th scope="col">Descripción</th>
                  <th scope="col" class="num">Monto</th>
                  <th scope="col" class="num">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (tarifa of tarifas(); track tarifa.id) {
                  <tr>
                    <td data-label="Temporada">
                      <strong>{{ nombreTemporada(tarifa) }}</strong>
                    </td>
                    <td data-label="Tipo">{{ nombreTipo(tarifa) }}</td>
                    <td data-label="Condición">
                      @if (tarifa.refundable) {
                        <ui-insignia estado="libre" texto="Reembolsable" />
                      } @else {
                        <ui-insignia estado="fuera" texto="No reembolsable" />
                      }
                    </td>
                    <td data-label="Descripción">{{ tarifa.description || '—' }}</td>
                    <td data-label="Monto" class="num">
                      <span class="catalogo-celda-grupo">
                        <strong>{{ tarifa.amount | dinero }}</strong>
                        @if (tarifa.currency && tarifa.currency !== 'COP') {
                          <span class="catalogo-subdato">{{ tarifa.currency }}</span>
                        }
                      </span>
                    </td>
                    <td data-label="" class="num">
                      <div class="catalogo-acciones">
                        <button
                          type="button"
                          class="btn btn--secundario btn--sm"
                          (click)="abrirEditar(tarifa)"
                          [attr.aria-label]="'Editar tarifa ' + nombreTemporada(tarifa) + ' ' + nombreTipo(tarifa)"
                        >
                          <i class="pi pi-pencil" aria-hidden="true"></i>
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          class="btn btn--alerta btn--sm"
                          (click)="confirmarDesactivar(tarifa)"
                          [attr.aria-label]="'Desactivar tarifa ' + nombreTemporada(tarifa) + ' ' + nombreTipo(tarifa)"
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
        <ui-campo
          etiqueta="Temporada"
          forId="rate-season"
          [requerido]="true"
          [error]="errorCampo('season_id')"
        >
          <select
            id="rate-season"
            class="select"
            [class.input--error]="!!errorCampo('season_id') || !!errorConflictoPar()"
            formControlName="season_id"
          >
            <option [ngValue]="0" disabled>Selecciona una temporada</option>
            @for (temporada of matriz().temporadas; track temporada.id) {
              <option [ngValue]="temporada.id">
                {{ temporada.name }} (×{{ temporada.price_multiplier }})
              </option>
            }
          </select>
        </ui-campo>

        <ui-campo
          etiqueta="Tipo de habitación"
          forId="rate-roomtype"
          [requerido]="true"
          [error]="errorCampo('roomtype_id')"
        >
          <select
            id="rate-roomtype"
            class="select"
            [class.input--error]="!!errorCampo('roomtype_id') || !!errorConflictoPar()"
            formControlName="roomtype_id"
          >
            <option [ngValue]="0" disabled>Selecciona un tipo</option>
            @for (tipo of tiposActivos(); track tipo.id) {
              <option [ngValue]="tipo.id">{{ tipo.name }}</option>
            }
          </select>
        </ui-campo>

        <div class="catalogo-form-fila">
          <ui-campo
            etiqueta="Monto por noche"
            forId="rate-amount"
            [requerido]="true"
            [ayuda]="ayudaMonto()"
            [error]="errorCampo('amount')"
          >
            <input
              id="rate-amount"
              type="number"
              min="0"
              step="1000"
              class="input"
              [class.input--error]="!!errorCampo('amount')"
              formControlName="amount"
            />
          </ui-campo>

          <ui-campo
            etiqueta="Moneda"
            forId="rate-currency"
            [requerido]="true"
            [error]="errorCampo('currency')"
          >
            <input
              id="rate-currency"
              type="text"
              maxlength="10"
              class="input"
              [class.input--error]="!!errorCampo('currency')"
              formControlName="currency"
              placeholder="COP"
            />
          </ui-campo>
        </div>

        <ui-campo etiqueta="Condición" forId="rate-refundable" [error]="errorCampo('refundable')">
          <label class="catalogo-checkbox-fila" for="rate-refundable">
            <input id="rate-refundable" type="checkbox" formControlName="refundable" />
            <span>Tarifa reembolsable</span>
          </label>
        </ui-campo>

        <ui-campo etiqueta="Descripción" forId="rate-description" [error]="errorCampo('description')">
          <textarea
            id="rate-description"
            class="input catalogo-textarea"
            [class.input--error]="!!errorCampo('description')"
            formControlName="description"
            placeholder="Notas o condiciones de la tarifa"
          ></textarea>
        </ui-campo>

        <div class="catalogo-drawer-pie" [class.catalogo-drawer-pie--con-extra]="!!tarifaEnEdicion()">
          @if (tarifaEnEdicion(); as actual) {
            <button
              type="button"
              class="btn btn--alerta"
              [disabled]="guardando()"
              (click)="confirmarDesactivar(actual)"
            >
              Desactivar
            </button>
          }

          <div class="catalogo-acciones">
            <button
              type="button"
              class="btn btn--secundario"
              [disabled]="guardando()"
              (click)="cerrarDrawer()"
            >
              Cancelar
            </button>
            <button type="submit" class="btn btn--primario" [disabled]="guardando()">
              {{ guardando() ? 'Guardando...' : tarifaEnEdicion() ? 'Guardar cambios' : 'Crear tarifa' }}
            </button>
          </div>
        </div>
      </form>
    </p-drawer>
  `
})
export class TarifasPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly tarifaService = inject(TarifaService);
  private readonly seasonService = inject(SeasonService);
  private readonly roomTypeService = inject(RoomTypeService);
  private readonly roomService = inject(RoomService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tarifas = signal<RateResponseI[]>([]);
  protected readonly temporadas = signal<SeasonResponseI[]>([]);
  protected readonly tipos = signal<RoomTypeResponseI[]>([]);
  protected readonly habitaciones = signal<RoomResponseI[]>([]);

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);

  protected readonly drawerVisible = signal(false);
  protected readonly guardando = signal(false);
  protected readonly tarifaEnEdicion = signal<RateResponseI | null>(null);
  protected readonly ayudaMonto = signal<string>('Monto mayor o igual a 0');
  protected readonly errorDrawer = signal<string | null>(null);
  protected readonly errorConflictoPar = signal<string | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected readonly tiposActivos = computed(() =>
    this.tipos().filter((tipo) => tipo.status !== 'INACTIVE')
  );

  protected readonly matriz = computed(() =>
    construirMatrizTarifas(this.temporadas(), this.tipos(), this.tarifas(), this.habitaciones())
  );

  protected readonly resumen = computed<DatoResumen[]>(() => {
    const m = this.matriz();
    return [
      { valor: m.celdasConTarifa, etiqueta: 'tarifas fijas' },
      { valor: m.celdasPorMultiplicador, etiqueta: 'por multiplicador' }
    ];
  });

  protected readonly tituloDrawer = computed(() =>
    this.tarifaEnEdicion() ? 'Editar tarifa' : 'Nueva tarifa'
  );

  protected readonly form = this.fb.nonNullable.group({
    season_id: [0, [Validators.required, Validators.min(1)]],
    roomtype_id: [0, [Validators.required, Validators.min(1)]],
    amount: [0, [Validators.required, Validators.min(0)]],
    currency: ['COP', [validadorTextoRequerido, Validators.maxLength(10)]],
    refundable: [false],
    description: ['']
  });

  constructor() {
    for (const nombreCampo of Object.keys(this.form.controls)) {
      const control = this.form.get(nombreCampo);
      control?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.limpiarErrorCampo(nombreCampo);
        if (nombreCampo === 'season_id' || nombreCampo === 'roomtype_id') {
          this.errorConflictoPar.set(null);
          if (!this.tarifaEnEdicion()) {
            this.actualizarAyudaDesdeSeleccion();
          }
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

    forkJoin({
      tarifas: this.tarifaService.getAll(),
      temporadas: this.seasonService.getAll(),
      tipos: this.roomTypeService.getAll(),
      habitaciones: this.roomService.getAll()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tarifas, temporadas, tipos, habitaciones }) => {
          this.tarifas.set(tarifas);
          this.temporadas.set(temporadas);
          this.tipos.set(tipos);
          this.habitaciones.set(habitaciones);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          const detalle = extraerErrorApi(err, 'No se pudo cargar la matriz de tarifas.');
          this.errorCarga.set(detalle.message);
          this.cargando.set(false);
        }
      });
  }

  protected colorTipo(nombre: string) {
    return tipoLlaveroDesdeNombre(nombre);
  }

  protected nombreTemporada(tarifa: RateResponseI): string {
    if (tarifa.season?.name) {
      return tarifa.season.name;
    }
    return (
      this.temporadas().find((temporada) => temporada.id === tarifa.season_id)?.name ??
      `Temporada #${tarifa.season_id}`
    );
  }

  protected nombreTipo(tarifa: RateResponseI): string {
    if (tarifa.roomtype?.name) {
      return tarifa.roomtype.name;
    }
    return (
      this.tipos().find((tipo) => tipo.id === tarifa.roomtype_id)?.name ??
      `Tipo #${tarifa.roomtype_id}`
    );
  }

  protected descripcionAccesibleCelda(celda: CeldaMatrizTarifa): string {
    if (celda.tieneTarifa) {
      return `Editar tarifa de ${celda.roomType.name} en ${celda.season.name}: ${celda.monto} ${celda.moneda}`;
    }
    if (celda.sinHabitacionesBase) {
      return `Crear tarifa para ${celda.roomType.name} en ${celda.season.name}, actualmente por multiplicador`;
    }
    return `Crear tarifa para ${celda.roomType.name} en ${celda.season.name}, actualmente ${celda.monto} por multiplicador`;
  }

  protected abrirCrear(): void {
    const primeraTemporada = this.matriz().temporadas[0]?.id ?? 0;
    const primerTipo = this.tiposActivos()[0]?.id ?? 0;
    this.tarifaEnEdicion.set(null);
    this.limpiarErroresServidor();
    this.form.reset({
      season_id: primeraTemporada,
      roomtype_id: primerTipo,
      amount: 0,
      currency: 'COP',
      refundable: false,
      description: ''
    });
    this.actualizarAyudaDesdeSeleccion();
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirDesdeCelda(celda: CeldaMatrizTarifa): void {
    if (celda.rate) {
      this.abrirEditar(celda.rate);
      return;
    }

    this.tarifaEnEdicion.set(null);
    this.limpiarErroresServidor();

    const sugerido = celda.monto ?? 0;
    this.ayudaMonto.set(
      celda.monto !== null
        ? `Actualmente usa precio por multiplicador (${celda.monto}).`
        : 'Sin habitaciones base asociadas; ingresa el monto deseado.'
    );

    this.form.reset({
      season_id: celda.season.id ?? 0,
      roomtype_id: celda.roomType.id ?? 0,
      amount: sugerido,
      currency: 'COP',
      refundable: false,
      description: ''
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirEditar(tarifa: RateResponseI): void {
    this.tarifaEnEdicion.set(tarifa);
    this.limpiarErroresServidor();
    this.ayudaMonto.set('Monto mayor o igual a 0');
    this.form.reset({
      season_id: tarifa.season_id,
      roomtype_id: tarifa.roomtype_id,
      amount: Number(tarifa.amount),
      currency: tarifa.currency || 'COP',
      refundable: tarifa.refundable,
      description: tarifa.description ?? ''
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
    const payload: RateI = {
      season_id: Number(raw.season_id),
      roomtype_id: Number(raw.roomtype_id),
      amount: Number(raw.amount),
      currency: raw.currency.trim(),
      refundable: raw.refundable,
      description: raw.description.trim()
    };

    this.guardando.set(true);
    const editada = this.tarifaEnEdicion();
    const peticion$ =
      editada?.id !== undefined
        ? this.tarifaService.update(editada.id, payload)
        : this.tarifaService.create(payload);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.drawerVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: editada ? 'Tarifa actualizada' : 'Tarifa creada',
          detail: 'La matriz de precios se actualizó.'
        });
        this.cargar();
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err, 'No se pudo guardar la tarifa.');
      }
    });
  }

  protected confirmarDesactivar(tarifa: RateResponseI): void {
    if (tarifa.id === undefined) {
      return;
    }
    const id = tarifa.id;
    const etiqueta = `${this.nombreTipo(tarifa)} · ${this.nombreTemporada(tarifa)}`;

    this.confirmationService.confirm({
      header: 'Desactivar tarifa',
      message: `Se desactivará la tarifa "${etiqueta}". En adelante esa combinación usará el precio base de la habitación × multiplicador de la temporada.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.tarifaService
          .delete(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.drawerVisible.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Tarifa desactivada',
                detail: etiqueta
              });
              this.cargar();
            },
            error: (err: unknown) => {
              const detalle = extraerErrorApi(err, 'No se pudo desactivar la tarifa.');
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
    campo: 'season_id' | 'roomtype_id' | 'amount' | 'currency' | 'refundable' | 'description'
  ): string | null {
    const delServidor = this.erroresServidor()[campo];
    if (delServidor) {
      return delServidor;
    }
    if (campo === 'roomtype_id' && this.errorConflictoPar()) {
      return this.errorConflictoPar();
    }
    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }
    if (campo === 'season_id') {
      return 'Selecciona una temporada.';
    }
    if (campo === 'roomtype_id') {
      return 'Selecciona un tipo de habitación.';
    }
    if (campo === 'amount') {
      if (control.hasError('required')) {
        return 'El monto es obligatorio.';
      }
      if (control.hasError('min')) {
        return 'El monto no puede ser negativo.';
      }
    }
    if (campo === 'currency') {
      if (control.hasError('required')) {
        return 'La moneda es obligatoria.';
      }
      if (control.hasError('maxlength')) {
        return 'La moneda es demasiado larga.';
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
    this.errorConflictoPar.set(null);
    this.errorDrawer.set(null);
  }

  private actualizarAyudaDesdeSeleccion(): void {
    const seasonId = Number(this.form.controls.season_id.value);
    const roomtypeId = Number(this.form.controls.roomtype_id.value);
    const fila = this.matriz().filas.find((f) => f.roomType.id === roomtypeId);
    const celda = fila?.celdas.find((c) => c.season.id === seasonId);
    if (!celda) {
      this.ayudaMonto.set('Monto mayor o igual a 0');
      return;
    }
    if (celda.tieneTarifa && celda.monto !== null) {
      this.ayudaMonto.set(`Ya existe una tarifa fija (${celda.monto}).`);
      return;
    }
    this.ayudaMonto.set(
      celda.monto !== null
        ? `Actualmente usa precio por multiplicador (${celda.monto}).`
        : 'Sin habitaciones base asociadas; ingresa el monto deseado.'
    );
  }

  private aplicarErrorServidor(err: unknown, defecto: string): void {
    const resultado = distribuirErrorServidor(err, defecto, Object.keys(this.form.controls));
    if (Object.keys(resultado.fields).length > 0) {
      this.erroresServidor.set(resultado.fields);
    }
    if (resultado.isConflict && resultado.conflictMessage) {
      this.errorConflictoPar.set(resultado.conflictMessage);
    }
    this.errorDrawer.set(resultado.bannerError);
  }
}
