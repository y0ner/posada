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
import { ServiceI, ServiceResponseI } from '../../models/Service';
import { ServiceService } from '../../services/Service.service';
import {
  DatoResumen,
  DineroPipe,
  UiCampo,
  UiEncabezadoPagina,
  UiPanel,
  UiVacio
} from '../../ui';
import {
  distribuirErrorServidor,
  extraerErrorApi,
  validadorTextoRequerido
} from './catalogo.utils';

/**
 * Administración de servicios adicionales del catálogo: listado denso con filtros por categoría,
 * creación/edición en Drawer y desactivación lógica con confirmación.
 */
@Component({
  selector: 'app-servicios-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Drawer,
    Skeleton,
    UiEncabezadoPagina,
    UiPanel,
    UiVacio,
    UiCampo,
    DineroPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './catalogo.shared.css',
  template: `
    <ui-encabezado-pagina titulo="Servicios" [resumen]="resumen()" etiquetaResumen="Resumen de servicios">
      <button acciones type="button" class="btn btn--primario" (click)="abrirCrear()">
        <i class="pi pi-plus" aria-hidden="true"></i>
        <span>Nuevo servicio</span>
      </button>
    </ui-encabezado-pagina>

    <ui-panel
      titulo="Servicios adicionales"
      icono="pi-list"
      [conteo]="'(' + serviciosFiltrados().length + ')'"
    >
      <div class="toolbar">
        <div class="toolbar-grupo">
          <div class="buscador">
            <i class="pi pi-search" aria-hidden="true"></i>
            <label for="servicios-busqueda" class="sr-only">Buscar servicio</label>
            <input
              id="servicios-busqueda"
              type="search"
              class="input"
              placeholder="Buscar por nombre, categoría o descripción"
              [value]="busqueda()"
              (input)="actualizarBusqueda($event)"
            />
          </div>
        </div>

        @if (categorias().length > 0) {
          <div class="filtros-pills" role="group" aria-label="Filtrar por categoría">
            <button
              type="button"
              class="filtro-pill"
              [class.filtro-pill--activo]="categoriaActiva() === ''"
              (click)="categoriaActiva.set('')"
            >
              Todas
            </button>
            @for (cat of categorias(); track cat) {
              <button
                type="button"
                class="filtro-pill"
                [class.filtro-pill--activo]="categoriaActiva() === cat"
                (click)="categoriaActiva.set(cat)"
              >
                {{ cat }}
              </button>
            }
          </div>
        }
      </div>

      @if (cargando()) {
        <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando servicios">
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
      } @else if (servicios().length === 0) {
        <ui-vacio mensaje="No hay servicios activos registrados." icono="pi-list">
          <button type="button" class="btn btn--primario btn--sm" (click)="abrirCrear()">
            Crear primer servicio
          </button>
        </ui-vacio>
      } @else if (serviciosFiltrados().length === 0) {
        <ui-vacio mensaje="Ningún servicio coincide con los filtros aplicados." icono="pi-search" />
      } @else {
        <div class="tabla-wrap">
          <table class="tabla tabla--responsiva">
            <thead>
              <tr>
                <th scope="col">Servicio</th>
                <th scope="col">Categoría</th>
                <th scope="col">Descripción</th>
                <th scope="col" class="num">Precio</th>
                <th scope="col" class="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (servicio of serviciosFiltrados(); track servicio.id) {
                <tr>
                  <td data-label="Servicio">
                    <strong>{{ servicio.name }}</strong>
                  </td>
                  <td data-label="Categoría">
                    <span class="badge badge--ocupada">{{ servicio.category || 'General' }}</span>
                  </td>
                  <td data-label="Descripción">{{ servicio.description || '—' }}</td>
                  <td data-label="Precio" class="num">
                    <strong>{{ servicio.price | dinero }}</strong>
                  </td>
                  <td data-label="" class="num">
                    <div class="catalogo-acciones">
                      <button
                        type="button"
                        class="btn btn--secundario btn--sm"
                        (click)="abrirEditar(servicio)"
                        [attr.aria-label]="'Editar ' + servicio.name"
                      >
                        <i class="pi pi-pencil" aria-hidden="true"></i>
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        class="btn btn--alerta btn--sm"
                        (click)="confirmarDesactivar(servicio)"
                        [attr.aria-label]="'Desactivar ' + servicio.name"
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
      [style]="{ width: 'min(440px, 100vw)' }"
    >
      @if (errorDrawer()) {
        <div class="catalogo-drawer-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          <span>{{ errorDrawer() }}</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="guardar()" class="catalogo-form" novalidate>
        <ui-campo etiqueta="Nombre del servicio" forId="servicio-name" [requerido]="true" [error]="errorCampo('name')">
          <input
            id="servicio-name"
            type="text"
            class="input"
            [class.input--error]="!!errorCampo('name')"
            formControlName="name"
            placeholder="Ej. Desayuno, Lavandería, Transporte aeropuerto"
          />
        </ui-campo>

        <div class="catalogo-form-fila">
          <ui-campo
            etiqueta="Categoría"
            forId="servicio-category"
            ayuda="Opcional (ej. Alimentación, Tours)"
            [error]="errorCampo('category')"
          >
            <input
              id="servicio-category"
              type="text"
              class="input"
              list="servicios-categorias-lista"
              [class.input--error]="!!errorCampo('category')"
              formControlName="category"
              placeholder="General"
            />
            <datalist id="servicios-categorias-lista">
              @for (cat of categorias(); track cat) {
                <option [value]="cat"></option>
              }
            </datalist>
          </ui-campo>

          <ui-campo
            etiqueta="Precio (COP)"
            forId="servicio-price"
            [requerido]="true"
            ayuda="Monto mayor o igual a 0"
            [error]="errorCampo('price')"
          >
            <input
              id="servicio-price"
              type="number"
              min="0"
              step="100"
              class="input"
              [class.input--error]="!!errorCampo('price')"
              formControlName="price"
            />
          </ui-campo>
        </div>

        <ui-campo etiqueta="Descripción" forId="servicio-description" [error]="errorCampo('description')">
          <textarea
            id="servicio-description"
            class="input catalogo-textarea"
            [class.input--error]="!!errorCampo('description')"
            formControlName="description"
            placeholder="Detalles incluidos en el servicio"
          ></textarea>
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
            {{ guardando() ? 'Guardando...' : servicioEnEdicion() ? 'Guardar cambios' : 'Crear servicio' }}
          </button>
        </div>
      </form>
    </p-drawer>
  `
})
export class ServiciosPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly serviceService = inject(ServiceService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly servicios = signal<ServiceResponseI[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly busqueda = signal('');
  protected readonly categoriaActiva = signal('');

  protected readonly drawerVisible = signal(false);
  protected readonly guardando = signal(false);
  protected readonly servicioEnEdicion = signal<ServiceResponseI | null>(null);
  protected readonly errorDrawer = signal<string | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected readonly categorias = computed(() => {
    const unicas = new Set<string>();
    for (const servicio of this.servicios()) {
      const cat = servicio.category?.trim();
      if (cat) {
        unicas.add(cat);
      }
    }
    return Array.from(unicas).sort((a, b) => a.localeCompare(b, 'es'));
  });

  protected readonly serviciosFiltrados = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const categoria = this.categoriaActiva();

    return this.servicios().filter((servicio) => {
      if (categoria && (servicio.category?.trim() ?? '') !== categoria) {
        return false;
      }
      if (!termino) {
        return true;
      }
      return `${servicio.name} ${servicio.category ?? ''} ${servicio.description ?? ''}`
        .toLowerCase()
        .includes(termino);
    });
  });

  protected readonly resumen = computed<DatoResumen[]>(() => {
    const total = this.servicios().length;
    const totalCategorias = this.categorias().length;
    return [
      { valor: total, etiqueta: total === 1 ? 'servicio activo' : 'servicios activos' },
      { valor: totalCategorias, etiqueta: totalCategorias === 1 ? 'categoría' : 'categorías' }
    ];
  });

  protected readonly tituloDrawer = computed(() =>
    this.servicioEnEdicion() ? 'Editar servicio' : 'Nuevo servicio'
  );

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [validadorTextoRequerido]],
    category: [''],
    price: [0, [Validators.required, Validators.min(0)]],
    description: ['']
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

    this.serviceService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.servicios.set(lista);
          if (this.categoriaActiva() && !this.categorias().includes(this.categoriaActiva())) {
            this.categoriaActiva.set('');
          }
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          const detalle = extraerErrorApi(err, 'No se pudieron cargar los servicios.');
          this.errorCarga.set(detalle.message);
          this.cargando.set(false);
        }
      });
  }

  protected actualizarBusqueda(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.busqueda.set(input.value);
  }

  protected abrirCrear(): void {
    this.servicioEnEdicion.set(null);
    this.limpiarErroresServidor();
    this.form.reset({
      name: '',
      category: '',
      price: 0,
      description: ''
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirEditar(servicio: ServiceResponseI): void {
    this.servicioEnEdicion.set(servicio);
    this.limpiarErroresServidor();
    this.form.reset({
      name: servicio.name,
      category: servicio.category ?? '',
      price: Number(servicio.price),
      description: servicio.description ?? ''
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
    const categoria = raw.category.trim();
    const payload: ServiceI = {
      name: raw.name.trim(),
      price: Number(raw.price),
      description: raw.description.trim(),
      ...(categoria ? { category: categoria } : {})
    };

    this.guardando.set(true);
    const editado = this.servicioEnEdicion();
    const peticion$ =
      editado?.id !== undefined
        ? this.serviceService.update(editado.id, { ...payload, category: categoria })
        : this.serviceService.create(payload);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.drawerVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: editado ? 'Servicio actualizado' : 'Servicio creado',
          detail: guardado.name
        });
        this.cargar();
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err, 'No se pudo guardar el servicio.');
      }
    });
  }

  protected confirmarDesactivar(servicio: ServiceResponseI): void {
    if (servicio.id === undefined) {
      return;
    }
    const id = servicio.id;
    this.confirmationService.confirm({
      header: 'Desactivar servicio',
      message: `Se desactivará "${servicio.name}". Los consumos ya registrados en reservas se mantendrán intactos.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.serviceService
          .delete(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Servicio desactivado',
                detail: servicio.name
              });
              this.cargar();
            },
            error: (err: unknown) => {
              const detalle = extraerErrorApi(err, 'No se pudo desactivar el servicio.');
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
    campo: 'name' | 'category' | 'price' | 'description'
  ): string | null {
    const delServidor = this.erroresServidor()[campo];
    if (delServidor) {
      return delServidor;
    }
    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }
    if (campo === 'name' && control.hasError('required')) {
      return 'El nombre es obligatorio.';
    }
    if (campo === 'price') {
      if (control.hasError('required')) {
        return 'El precio es obligatorio.';
      }
      if (control.hasError('min')) {
        return 'El precio no puede ser negativo.';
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
