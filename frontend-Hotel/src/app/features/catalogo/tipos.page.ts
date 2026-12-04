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
import { RoomTypeI, RoomTypeResponseI } from '../../models/RoomType';
import { RoomTypeService } from '../../services/RoomType.service';
import {
  DatoResumen,
  UiCampo,
  UiEncabezadoPagina,
  UiInsignia,
  UiPanel,
  UiVacio,
  tipoLlaveroDesdeNombre
} from '../../ui';
import {
  distribuirErrorServidor,
  extraerErrorApi,
  validadorEntero,
  validadorTextoRequerido
} from './catalogo.utils';

type FiltroDesayuno = 'todos' | 'con' | 'sin';

/**
 * Administración de tipos de habitación: listado denso, creación/edición en Drawer
 * y desactivación lógica con confirmación.
 */
@Component({
  selector: 'app-tipos-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Drawer,
    Skeleton,
    UiEncabezadoPagina,
    UiPanel,
    UiVacio,
    UiCampo,
    UiInsignia
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './catalogo.shared.css',
  template: `
    <ui-encabezado-pagina
      titulo="Tipos de habitación"
      [resumen]="resumen()"
      etiquetaResumen="Resumen de tipos de habitación"
    >
      <button acciones type="button" class="btn btn--primario" (click)="abrirCrear()">
        <i class="pi pi-plus" aria-hidden="true"></i>
        <span>Nuevo tipo</span>
      </button>
    </ui-encabezado-pagina>

    <ui-panel
      titulo="Categorías de habitación"
      icono="pi-th-large"
      [conteo]="'(' + tiposFiltrados().length + ')'"
    >
      <div class="toolbar">
        <div class="toolbar-grupo">
          <div class="buscador">
            <i class="pi pi-search" aria-hidden="true"></i>
            <label for="tipos-busqueda" class="sr-only">Buscar tipo de habitación</label>
            <input
              id="tipos-busqueda"
              type="search"
              class="input"
              placeholder="Buscar por nombre o descripción"
              [value]="busqueda()"
              (input)="actualizarBusqueda($event)"
            />
          </div>
        </div>

        <div class="filtros-pills" role="group" aria-label="Filtrar por desayuno incluido">
          <button
            type="button"
            class="filtro-pill"
            [class.filtro-pill--activo]="filtroDesayuno() === 'todos'"
            (click)="filtroDesayuno.set('todos')"
          >
            Todos
          </button>
          <button
            type="button"
            class="filtro-pill"
            [class.filtro-pill--activo]="filtroDesayuno() === 'con'"
            (click)="filtroDesayuno.set('con')"
          >
            Con desayuno
          </button>
          <button
            type="button"
            class="filtro-pill"
            [class.filtro-pill--activo]="filtroDesayuno() === 'sin'"
            (click)="filtroDesayuno.set('sin')"
          >
            Sin desayuno
          </button>
        </div>
      </div>

      @if (cargando()) {
        <div class="catalogo-esqueleto" aria-busy="true" aria-label="Cargando tipos de habitación">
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
      } @else if (tipos().length === 0) {
        <ui-vacio mensaje="No hay tipos de habitación activos registrados." icono="pi-th-large">
          <button type="button" class="btn btn--primario btn--sm" (click)="abrirCrear()">
            Crear primer tipo
          </button>
        </ui-vacio>
      } @else if (tiposFiltrados().length === 0) {
        <ui-vacio mensaje="Ningún tipo coincide con los filtros aplicados." icono="pi-search" />
      } @else {
        <div class="tabla-wrap">
          <table class="tabla tabla--responsiva">
            <thead>
              <tr>
                <th scope="col">Tipo</th>
                <th scope="col" class="num">Capacidad máx.</th>
                <th scope="col">Desayuno</th>
                <th scope="col">Descripción</th>
                <th scope="col" class="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (tipo of tiposFiltrados(); track tipo.id) {
                <tr>
                  <td data-label="Tipo">
                    <span class="catalogo-nombre-tipo">
                      <span
                        [class]="'punto punto--' + colorTipo(tipo.name)"
                        aria-hidden="true"
                      ></span>
                      <strong>{{ tipo.name }}</strong>
                    </span>
                  </td>
                  <td data-label="Capacidad máx." class="num">
                    {{ tipo.max_people }} {{ tipo.max_people === 1 ? 'persona' : 'personas' }}
                  </td>
                  <td data-label="Desayuno">
                    @if (tipo.includes_breakfast) {
                      <ui-insignia estado="libre" texto="Incluido" />
                    } @else {
                      <ui-insignia estado="fuera" texto="No incluido" />
                    }
                  </td>
                  <td data-label="Descripción">{{ tipo.description || '—' }}</td>
                  <td data-label="" class="num">
                    <div class="catalogo-acciones">
                      <button
                        type="button"
                        class="btn btn--secundario btn--sm"
                        (click)="abrirEditar(tipo)"
                        [attr.aria-label]="'Editar ' + tipo.name"
                      >
                        <i class="pi pi-pencil" aria-hidden="true"></i>
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        class="btn btn--alerta btn--sm"
                        (click)="confirmarDesactivar(tipo)"
                        [attr.aria-label]="'Desactivar ' + tipo.name"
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
        <ui-campo etiqueta="Nombre del tipo" forId="tipo-name" [requerido]="true" [error]="errorCampo('name')">
          <input
            id="tipo-name"
            type="text"
            class="input"
            [class.input--error]="!!errorCampo('name')"
            formControlName="name"
            placeholder="Ej. Suite, Familiar, Doble"
          />
        </ui-campo>

        <ui-campo
          etiqueta="Capacidad máxima (personas)"
          forId="tipo-max-people"
          [requerido]="true"
          ayuda="Mínimo 1 huésped"
          [error]="errorCampo('max_people')"
        >
          <input
            id="tipo-max-people"
            type="number"
            min="1"
            step="1"
            class="input"
            [class.input--error]="!!errorCampo('max_people')"
            formControlName="max_people"
          />
        </ui-campo>

        <ui-campo etiqueta="Desayuno" forId="tipo-breakfast" [error]="errorCampo('includes_breakfast')">
          <label class="catalogo-checkbox-fila" for="tipo-breakfast">
            <input id="tipo-breakfast" type="checkbox" formControlName="includes_breakfast" />
            <span>Incluye desayuno en la estadía</span>
          </label>
        </ui-campo>

        <ui-campo etiqueta="Descripción" forId="tipo-description" [error]="errorCampo('description')">
          <textarea
            id="tipo-description"
            class="input catalogo-textarea"
            [class.input--error]="!!errorCampo('description')"
            formControlName="description"
            placeholder="Características principales, camas y vista"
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
            {{ guardando() ? 'Guardando...' : tipoEnEdicion() ? 'Guardar cambios' : 'Crear tipo' }}
          </button>
        </div>
      </form>
    </p-drawer>
  `
})
export class TiposPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly roomTypeService = inject(RoomTypeService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tipos = signal<RoomTypeResponseI[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly busqueda = signal('');
  protected readonly filtroDesayuno = signal<FiltroDesayuno>('todos');

  protected readonly drawerVisible = signal(false);
  protected readonly guardando = signal(false);
  protected readonly tipoEnEdicion = signal<RoomTypeResponseI | null>(null);
  protected readonly errorDrawer = signal<string | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected readonly tiposFiltrados = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const filtro = this.filtroDesayuno();

    return this.tipos().filter((tipo) => {
      if (filtro === 'con' && !tipo.includes_breakfast) {
        return false;
      }
      if (filtro === 'sin' && tipo.includes_breakfast) {
        return false;
      }
      if (!termino) {
        return true;
      }
      return `${tipo.name} ${tipo.description ?? ''}`.toLowerCase().includes(termino);
    });
  });

  protected readonly resumen = computed<DatoResumen[]>(() => {
    const lista = this.tipos();
    const conDesayuno = lista.filter((t) => t.includes_breakfast).length;
    return [
      { valor: lista.length, etiqueta: lista.length === 1 ? 'tipo activo' : 'tipos activos' },
      { valor: conDesayuno, etiqueta: 'con desayuno' }
    ];
  });

  protected readonly tituloDrawer = computed(() =>
    this.tipoEnEdicion() ? 'Editar tipo de habitación' : 'Nuevo tipo de habitación'
  );

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [validadorTextoRequerido]],
    max_people: [2, [Validators.required, Validators.min(1), validadorEntero]],
    includes_breakfast: [false],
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

    this.roomTypeService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.tipos.set(lista);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          const detalle = extraerErrorApi(err, 'No se pudieron cargar los tipos de habitación.');
          this.errorCarga.set(detalle.message);
          this.cargando.set(false);
        }
      });
  }

  protected colorTipo(nombre: string) {
    return tipoLlaveroDesdeNombre(nombre);
  }

  protected actualizarBusqueda(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.busqueda.set(input.value);
  }

  protected abrirCrear(): void {
    this.tipoEnEdicion.set(null);
    this.limpiarErroresServidor();
    this.form.reset({
      name: '',
      max_people: 2,
      includes_breakfast: false,
      description: ''
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.drawerVisible.set(true);
  }

  protected abrirEditar(tipo: RoomTypeResponseI): void {
    this.tipoEnEdicion.set(tipo);
    this.limpiarErroresServidor();
    this.form.reset({
      name: tipo.name,
      max_people: tipo.max_people,
      includes_breakfast: tipo.includes_breakfast,
      description: tipo.description ?? ''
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
    const payload: RoomTypeI = {
      name: raw.name.trim(),
      max_people: Number(raw.max_people),
      includes_breakfast: raw.includes_breakfast,
      description: raw.description.trim()
    };

    this.guardando.set(true);
    const editado = this.tipoEnEdicion();
    const peticion$ =
      editado?.id !== undefined
        ? this.roomTypeService.update(editado.id, payload)
        : this.roomTypeService.create(payload);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.drawerVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: editado ? 'Tipo actualizado' : 'Tipo creado',
          detail: guardado.name
        });
        this.cargar();
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err, 'No se pudo guardar el tipo de habitación.');
      }
    });
  }

  protected confirmarDesactivar(tipo: RoomTypeResponseI): void {
    if (tipo.id === undefined) {
      return;
    }
    const id = tipo.id;
    this.confirmationService.confirm({
      header: 'Desactivar tipo de habitación',
      message: `Se desactivará "${tipo.name}". Las habitaciones existentes conservarán su historial, pero no aparecerá para nuevas configuraciones.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.roomTypeService
          .delete(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Tipo desactivado',
                detail: tipo.name
              });
              this.cargar();
            },
            error: (err: unknown) => {
              const detalle = extraerErrorApi(err, 'No se pudo desactivar el tipo de habitación.');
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
    campo: 'name' | 'max_people' | 'includes_breakfast' | 'description'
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
    if (campo === 'max_people') {
      if (control.hasError('required')) {
        return 'La capacidad máxima es obligatoria.';
      }
      if (control.hasError('integer')) {
        return 'La capacidad máxima debe ser un número entero.';
      }
      if (control.hasError('min')) {
        return 'La capacidad máxima debe ser al menos 1.';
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
