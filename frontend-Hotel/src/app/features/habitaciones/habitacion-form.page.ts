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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { RoomI, RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { HotelContextService } from '../../services/hotel-context.service';
import { RoomService } from '../../services/Room.service';
import { RoomTypeService } from '../../services/RoomType.service';
import { UiCampo, UiEncabezadoPagina, UiPanel, UiVacio } from '../../ui';
import { extraerErroresCampos, extraerMensajeError } from './habitaciones.modelo';

type CampoFormulario =
  | 'number'
  | 'floor'
  | 'roomtype_id'
  | 'capacity'
  | 'base_price'
  | 'description';

const CAMPOS_VISIBLES: ReadonlySet<string> = new Set<CampoFormulario>([
  'number',
  'floor',
  'roomtype_id',
  'capacity',
  'base_price',
  'description'
]);

function enteroValidator(control: AbstractControl): ValidationErrors | null {
  const valor = control.value;
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  const numero = Number(valor);
  return Number.isInteger(numero) ? null : { entero: true };
}

/**
 * Formulario de creación y edición de habitaciones (solo administradores).
 */
@Component({
  selector: 'app-habitacion-form-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, UiEncabezadoPagina, UiPanel, UiCampo, UiVacio],
  templateUrl: './habitacion-form.page.html',
  styleUrl: './habitacion-form.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HabitacionFormPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly roomTypeService = inject(RoomTypeService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly errorEnvio = signal<string | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});
  protected readonly tiposHabitacion = signal<RoomTypeResponseI[]>([]);
  protected readonly habitacionId = signal<number | null>(null);
  protected readonly habitacionActual = signal<RoomResponseI | null>(null);
  private readonly interaccionTick = signal(0);

  protected readonly esEdicion = computed(() => this.habitacionId() !== null);

  protected readonly tituloPagina = computed(() => {
    const actual = this.habitacionActual();
    if (this.esEdicion()) {
      return actual ? `Editar habitación ${actual.number}` : 'Editar habitación';
    }
    return 'Nueva habitación';
  });

  protected readonly rutaRegreso = computed(() => {
    const id = this.habitacionId();
    return id !== null ? ['/habitaciones', id] : ['/habitaciones'];
  });

  protected readonly tiposDisponibles = computed(() => {
    const actualTipoId = this.habitacionActual()?.roomtype_id;
    return this.tiposHabitacion().filter(
      (tipo) => tipo.status !== 'INACTIVE' || tipo.id === actualTipoId
    );
  });

  protected readonly form = this.fb.group({
    number: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      enteroValidator
    ]),
    floor: this.fb.control<number | null>(null, [Validators.required, enteroValidator]),
    roomtype_id: this.fb.control<number | null>(null, [Validators.required]),
    capacity: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      enteroValidator
    ]),
    base_price: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    description: this.fb.nonNullable.control<string>(''),
    available: this.fb.nonNullable.control<boolean>(true)
  });

  protected readonly capacidadMaximaTipo = computed(() => {
    this.interaccionTick();
    const tipoId = this.form.controls.roomtype_id.value;
    if (tipoId === null) {
      return null;
    }
    const encontrado = this.tiposHabitacion().find((t) => t.id === Number(tipoId));
    return encontrado?.max_people ?? null;
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.interaccionTick.update((v) => v + 1);
      if (this.errorEnvio()) {
        this.errorEnvio.set(null);
      }
      if (Object.keys(this.erroresServidor()).length > 0) {
        this.erroresServidor.set({});
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => {
          const raw = params.get('id');
          if (!raw) {
            return { modo: 'crear' as const, id: null };
          }
          const id = Number(raw);
          return Number.isInteger(id) && id > 0
            ? { modo: 'editar' as const, id }
            : { modo: 'invalido' as const, id: null };
        }),
        tap((estadoRuta) => {
          this.habitacionId.set(estadoRuta.id);
          this.cargando.set(true);
          this.errorCarga.set(null);
        }),
        switchMap((estadoRuta) => {
          if (estadoRuta.modo === 'invalido') {
            return of({ errorCarga: 'El identificador de la habitación es inválido.' });
          }
          return this.cargarFormulario(estadoRuta.id);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((resultado) => {
        this.aplicarResultadoCarga(resultado);
      });
  }

  protected recargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.cargarFormulario(this.habitacionId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        this.aplicarResultadoCarga(resultado);
      });
  }

  protected alCambiarTipo(): void {
    this.marcarInteraccion();
    if (this.esEdicion()) {
      return;
    }
    const tipoId = this.form.controls.roomtype_id.value;
    const capacidadActual = this.form.controls.capacity.value;
    if (tipoId !== null && (capacidadActual === null || !this.form.controls.capacity.dirty)) {
      const tipo = this.tiposHabitacion().find((t) => t.id === Number(tipoId));
      if (tipo) {
        this.form.controls.capacity.setValue(tipo.max_people);
      }
    }
  }

  protected marcarInteraccion(): void {
    this.interaccionTick.update((v) => v + 1);
  }

  protected errorDeCampo(campo: CampoFormulario): string | null {
    this.interaccionTick();
    const servidor = this.erroresServidor()[campo];
    if (servidor) {
      return servidor;
    }

    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }

    if (campo === 'number') {
      if (control.hasError('required')) {
        return 'El número de habitación es obligatorio.';
      }
      return 'Ingresa un número entero positivo.';
    }

    if (campo === 'floor') {
      if (control.hasError('required')) {
        return 'El piso es obligatorio.';
      }
      return 'El piso debe ser un número entero.';
    }

    if (campo === 'roomtype_id') {
      return 'Selecciona un tipo de habitación.';
    }

    if (campo === 'capacity') {
      if (control.hasError('required')) {
        return 'La capacidad es obligatoria.';
      }
      return 'La capacidad debe ser un entero mayor o igual a 1.';
    }

    if (campo === 'base_price') {
      if (control.hasError('required')) {
        return 'El precio base es obligatorio.';
      }
      return 'El precio base debe ser mayor o igual a 0.';
    }

    return null;
  }

  protected submit(): void {
    this.errorEnvio.set(null);
    this.erroresServidor.set({});

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.marcarInteraccion();
      return;
    }

    const raw = this.form.getRawValue();
    const hotelId = this.hotelContextService.getCurrentHotelId();

    const payload: RoomI = {
      number: Number(raw.number),
      floor: Number(raw.floor),
      roomtype_id: Number(raw.roomtype_id),
      capacity: Number(raw.capacity),
      base_price: Number(raw.base_price),
      description: raw.description.trim(),
      available: raw.available,
      ...(!this.esEdicion() && hotelId !== null ? { hotel_id: hotelId } : {})
    };

    this.guardando.set(true);
    const idEdicion = this.habitacionId();
    const peticion$ =
      idEdicion !== null
        ? this.roomService.update(idEdicion, payload)
        : this.roomService.create(payload);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.esEdicion() ? 'Habitación actualizada' : 'Habitación creada',
          detail: `Habitación ${guardada.number} guardada correctamente.`
        });
        const destinoId = guardada.id ?? idEdicion;
        void this.router.navigate(destinoId ? ['/habitaciones', destinoId] : ['/habitaciones']);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err);
      }
    });
  }

  private aplicarErrorServidor(err: unknown): void {
    const campos = extraerErroresCampos(err);
    this.erroresServidor.set(campos);

    const mensajesNoVisibles = Object.entries(campos)
      .filter(([clave]) => !CAMPOS_VISIBLES.has(clave))
      .map(([, mensaje]) => mensaje);

    if (Object.keys(campos).length === 0) {
      this.errorEnvio.set(
        extraerMensajeError(err, 'No fue posible guardar la habitación.')
      );
    } else if (mensajesNoVisibles.length > 0) {
      this.errorEnvio.set(mensajesNoVisibles.join(' '));
    }
  }

  private cargarFormulario(id: number | null) {
    return forkJoin({
      roomTypes: this.roomTypeService.getAll(),
      room: id !== null ? this.roomService.getById(id) : of(null)
    }).pipe(
      catchError((err: unknown) =>
        of({
          errorCarga: extraerMensajeError(
            err,
            'No se pudieron cargar los datos para el formulario.'
          )
        })
      )
    );
  }

  private aplicarResultadoCarga(
    resultado:
      | { roomTypes: RoomTypeResponseI[]; room: RoomResponseI | null }
      | { errorCarga: string }
  ): void {
    this.cargando.set(false);
    if ('errorCarga' in resultado) {
      this.errorCarga.set(resultado.errorCarga);
      return;
    }

    this.tiposHabitacion.set(resultado.roomTypes);
    this.habitacionActual.set(resultado.room);

    if (resultado.room) {
      this.form.reset(
        {
          number: Number(resultado.room.number),
          floor: Number(resultado.room.floor),
          roomtype_id: resultado.room.roomtype_id,
          capacity: resultado.room.capacity,
          base_price: resultado.room.base_price,
          description: resultado.room.description ?? '',
          available: resultado.room.available
        },
        { emitEvent: false }
      );
    } else {
      this.form.reset(
        {
          number: null,
          floor: null,
          roomtype_id: null,
          capacity: null,
          base_price: null,
          description: '',
          available: true
        },
        { emitEvent: false }
      );
    }
  }
}
