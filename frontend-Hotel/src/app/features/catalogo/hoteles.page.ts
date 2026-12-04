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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Drawer } from 'primeng/drawer';
import { Skeleton } from 'primeng/skeleton';
import { HotelI, HotelResponseI } from '../../models/Hotel';
import { HotelService } from '../../services/Hotel.service';
import { HotelContextService } from '../../services/hotel-context.service';
import { DatoResumen, UiCampo, UiEncabezadoPagina, UiPanel, UiVacio } from '../../ui';
import {
  distribuirErrorServidor,
  extraerErrorApi,
  validadorEntero,
  validadorTextoRequerido
} from './catalogo.utils';

/**
 * Administración de hoteles del catálogo: listado denso, creación/edición en Drawer
 * y desactivación lógica con confirmación.
 */
@Component({
  selector: 'app-hoteles-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Drawer,
    Skeleton,
    UiEncabezadoPagina,
    UiPanel,
    UiVacio,
    UiCampo
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './catalogo.shared.css',
  template: `
    <ui-encabezado-pagina titulo="Hoteles" [resumen]="resumen()" etiquetaResumen="Resumen de hoteles">
      <button acciones type="button" class="btn btn--primario" (click)="abrirCrear()">
        <i class="pi pi-plus" aria-hidden="true"></i>
        <span>Nuevo hotel</span>
      </button>
    </ui-encabezado-pagina>

    <ui-panel titulo="Sedes registradas" icono="pi-building" [conteo]="'(' + hotelesFiltrados().length + ')'">
      <div class="toolbar">
        <div class="toolbar-grupo">
          <div class="buscador">
            <i class="pi pi-search" aria-hidden="true"></i>
            <label for="hoteles-busqueda" class="sr-only">Buscar hotel</label>
            <input
              id="hoteles-busqueda"
              type="search"
              class="input"
              placeholder="Buscar por nombre, ciudad o país"
              [value]="busqueda()"
              (input)="actualizarBusqueda($event)"
            />
          </div>
        </div>
      </div>

      @if (cargando()) {
        <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando hoteles">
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
      } @else if (hoteles().length === 0) {
        <ui-vacio mensaje="No hay hoteles activos registrados." icono="pi-building">
          <button type="button" class="btn btn--primario btn--sm" (click)="abrirCrear()">
            Crear primer hotel
          </button>
        </ui-vacio>
      } @else if (hotelesFiltrados().length === 0) {
        <ui-vacio mensaje="Ningún hotel coincide con la búsqueda." icono="pi-search" />
      } @else {
        <div class="tabla-wrap">
          <table class="tabla tabla--responsiva">
            <thead>
              <tr>
                <th scope="col">Hotel</th>
                <th scope="col">Dirección</th>
                <th scope="col">Ciudad / País</th>
                <th scope="col">Teléfono</th>
                <th scope="col">Estrellas</th>
                <th scope="col" class="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (hotel of hotelesFiltrados(); track hotel.id) {
                <tr>
                  <td data-label="Hotel">
                    <span class="catalogo-celda-grupo">
                      <strong>{{ hotel.name }}</strong>
                      @if (hotel.id === hotelActivoId()) {
                        <span class="badge badge--libre">En uso</span>
                      }
                    </span>
                  </td>
                  <td data-label="Dirección">{{ hotel.address }}</td>
                  <td data-label="Ciudad / País">{{ hotel.city }}, {{ hotel.country }}</td>
                  <td data-label="Teléfono" class="num">{{ hotel.phone || '—' }}</td>
                  <td data-label="Estrellas">
                    @if (hotel.stars) {
                      <span class="catalogo-estrellas" [attr.aria-label]="hotel.stars + ' estrellas'">
                        @for (estrella of listaEstrellas(hotel.stars); track estrella) {
                          <i class="pi pi-star-fill" aria-hidden="true"></i>
                        }
                        <span class="num">({{ hotel.stars }})</span>
                      </span>
                    } @else {
                      <span>Sin especificar</span>
                    }
                  </td>
                  <td data-label="" class="num">
                    <div class="catalogo-acciones">
                      @if (hotel.id !== undefined && hotel.id !== hotelActivoId()) {
                        <button
                          type="button"
                          class="btn btn--secundario btn--sm"
                          (click)="seleccionarHotel(hotel)"
                        >
                          Usar
                        </button>
                      }
                      <button
                        type="button"
                        class="btn btn--secundario btn--sm"
                        (click)="abrirEditar(hotel)"
                        [attr.aria-label]="'Editar ' + hotel.name"
                      >
                        <i class="pi pi-pencil" aria-hidden="true"></i>
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        class="btn btn--alerta btn--sm"
                        (click)="confirmarDesactivar(hotel)"
                        [attr.aria-label]="'Desactivar ' + hotel.name"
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
        <ui-campo etiqueta="Nombre del hotel" forId="hotel-name" [requerido]="true" [error]="errorCampo('name')">
          <input
            id="hotel-name"
            type="text"
            class="input"
            [class.input--error]="!!errorCampo('name')"
            formControlName="name"
            placeholder="Ej. Hotel Los Almendros"
          />
        </ui-campo>

        <ui-campo etiqueta="Dirección" forId="hotel-address" [requerido]="true" [error]="errorCampo('address')">
          <input
            id="hotel-address"
            type="text"
            class="input"
            [class.input--error]="!!errorCampo('address')"
            formControlName="address"
            placeholder="Calle 1 # 7-42, Centro"
          />
        </ui-campo>

        <div class="catalogo-form-fila">
          <ui-campo etiqueta="Ciudad" forId="hotel-city" [requerido]="true" [error]="errorCampo('city')">
            <input
              id="hotel-city"
              type="text"
              class="input"
              [class.input--error]="!!errorCampo('city')"
              formControlName="city"
              placeholder="Riohacha"
            />
          </ui-campo>

          <ui-campo etiqueta="País" forId="hotel-country" [requerido]="true" [error]="errorCampo('country')">
            <input
              id="hotel-country"
              type="text"
              class="input"
              [class.input--error]="!!errorCampo('country')"
              formControlName="country"
              placeholder="Colombia"
            />
          </ui-campo>
        </div>

        <div class="catalogo-form-fila">
          <ui-campo etiqueta="Teléfono" forId="hotel-phone" [error]="errorCampo('phone')">
            <input
              id="hotel-phone"
              type="text"
              class="input"
              [class.input--error]="!!errorCampo('phone')"
              formControlName="phone"
              placeholder="+57 315 555 0100"
            />
          </ui-campo>

          <ui-campo
            etiqueta="Estrellas (1–5)"
            forId="hotel-stars"
            ayuda="Opcional, entre 1 y 5"
            [error]="errorCampo('stars')"
          >
            <input
              id="hotel-stars"
              type="number"
              min="1"
              max="5"
              step="1"
              class="input"
              [class.input--error]="!!errorCampo('stars')"
              formControlName="stars"
              placeholder="3"
            />
          </ui-campo>
        </div>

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
            {{ guardando() ? 'Guardando...' : hotelEnEdicion() ? 'Guardar cambios' : 'Crear hotel' }}
          </button>
        </div>
      </form>
    </p-drawer>
  `
})
export class HotelesPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly hotelService = inject(HotelService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoteles = signal<HotelResponseI[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly busqueda = signal('');

  protected readonly drawerVisible = signal(false);
  protected readonly guardando = signal(false);
  protected readonly hotelEnEdicion = signal<HotelResponseI | null>(null);
  protected readonly errorDrawer = signal<string | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected readonly hotelActivoId = toSignal(this.hotelContextService.getCurrentHotel$(), {
    initialValue: this.hotelContextService.getCurrentHotelId()
  });

  protected readonly hotelesFiltrados = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    if (!termino) {
      return this.hoteles();
    }
    return this.hoteles().filter((hotel) =>
      `${hotel.name} ${hotel.city} ${hotel.country} ${hotel.address}`.toLowerCase().includes(termino)
    );
  });

  protected readonly resumen = computed<DatoResumen[]>(() => {
    const total = this.hoteles().length;
    return [{ valor: total, etiqueta: total === 1 ? 'hotel activo' : 'hoteles activos' }];
  });

  protected readonly tituloDrawer = computed(() =>
    this.hotelEnEdicion() ? 'Editar hotel' : 'Nuevo hotel'
  );

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [validadorTextoRequerido]],
    address: ['', [validadorTextoRequerido]],
    city: ['', [validadorTextoRequerido]],
    country: ['', [validadorTextoRequerido]],
    phone: [''],
    stars: [null as number | null, [Validators.min(1), Validators.max(5), validadorEntero]]
  });

  constructor() {
    for (const nombreCampo of Object.keys(this.form.controls)) {
      const control = this.form.get(nombreCampo);
      control?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.limpiarErrorCampo(nombreCampo);
      });
    }
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.hotelService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.hoteles.set(lista);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          const detalle = extraerErrorApi(err, 'No se pudieron cargar los hoteles.');
          this.errorCarga.set(detalle.message);
          this.cargando.set(false);
        }
      });
  }

  protected actualizarBusqueda(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.busqueda.set(input.value);
  }

  protected listaEstrellas(cantidad: number): number[] {
    return Array.from({ length: Math.max(0, Math.min(5, Math.round(cantidad))) }, (_, i) => i);
  }

  protected seleccionarHotel(hotel: HotelResponseI): void {
    if (hotel.id === undefined) {
      return;
    }
    this.hotelContextService.setCurrentHotelId(hotel.id);
    this.messageService.add({
      severity: 'info',
      summary: 'Hotel activo actualizado',
      detail: `Ahora trabajas sobre ${hotel.name}.`
    });
  }

  protected abrirCrear(): void {
    this.hotelEnEdicion.set(null);
    this.limpiarErroresServidor();
    this.form.reset({
      name: '',
      address: '',
      city: '',
      country: '',
      phone: '',
      stars: null
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirEditar(hotel: HotelResponseI): void {
    this.hotelEnEdicion.set(hotel);
    this.limpiarErroresServidor();
    this.form.reset({
      name: hotel.name,
      address: hotel.address,
      city: hotel.city,
      country: hotel.country,
      phone: hotel.phone ?? '',
      stars: hotel.stars ?? null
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
    const editado = this.hotelEnEdicion();
    const payloadBase: Omit<HotelI, 'stars'> & { stars?: number | null } = {
      name: raw.name.trim(),
      address: raw.address.trim(),
      city: raw.city.trim(),
      country: raw.country.trim(),
      phone: raw.phone.trim()
    };

    if (raw.stars !== null && String(raw.stars).trim() !== '') {
      payloadBase.stars = Number(raw.stars);
    } else if (editado?.id !== undefined && editado.stars != null) {
      payloadBase.stars = null;
    }

    this.guardando.set(true);
    const peticion$ =
      editado?.id !== undefined
        ? this.hotelService.update(editado.id, payloadBase as Partial<HotelI>)
        : this.hotelService.create(payloadBase as HotelI);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.drawerVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: editado ? 'Hotel actualizado' : 'Hotel creado',
          detail: guardado.name
        });
        this.cargar();
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err, 'No se pudo guardar el hotel.');
      }
    });
  }

  protected confirmarDesactivar(hotel: HotelResponseI): void {
    if (hotel.id === undefined) {
      return;
    }
    const id = hotel.id;
    this.confirmationService.confirm({
      header: 'Desactivar hotel',
      message: `Se desactivará "${hotel.name}". Sus habitaciones y reservas históricas se conservarán, pero dejará de aparecer en los listados activos.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.hotelService
          .delete(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Hotel desactivado',
                detail: hotel.name
              });
              if (id === this.hotelActivoId()) {
                const restante = this.hoteles().find((h) => h.id !== undefined && h.id !== id);
                if (restante?.id !== undefined) {
                  this.hotelContextService.setCurrentHotelId(restante.id);
                }
              }
              this.cargar();
            },
            error: (err: unknown) => {
              const detalle = extraerErrorApi(err, 'No se pudo desactivar el hotel.');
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

  protected errorCampo(campo: 'name' | 'address' | 'city' | 'country' | 'phone' | 'stars'): string | null {
    const delServidor = this.erroresServidor()[campo];
    if (delServidor) {
      return delServidor;
    }
    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      const etiquetas: Record<typeof campo, string> = {
        name: 'El nombre es obligatorio.',
        address: 'La dirección es obligatoria.',
        city: 'La ciudad es obligatoria.',
        country: 'El país es obligatorio.',
        phone: '',
        stars: ''
      };
      return etiquetas[campo];
    }
    if (campo === 'stars') {
      if (control.hasError('integer')) {
        return 'Las estrellas deben ser un número entero.';
      }
      if (control.hasError('min') || control.hasError('max')) {
        return 'Las estrellas deben estar entre 1 y 5.';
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
    this.errorDrawer.set(null);
  }

  private aplicarErrorServidor(err: unknown, defecto: string): void {
    const resultado = distribuirErrorServidor(err, defecto, Object.keys(this.form.controls));
    if (Object.keys(resultado.fields).length > 0) {
      this.erroresServidor.set(resultado.fields);
    }
    this.errorDrawer.set(resultado.bannerError ?? resultado.conflictMessage);
  }
}
