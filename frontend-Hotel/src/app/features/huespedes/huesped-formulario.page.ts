import { HttpErrorResponse } from '@angular/common/http';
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
  ValidatorFn
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ClientResponseI } from '../../models/Client';
import { UiCampo, UiEncabezadoPagina, UiPanel } from '../../ui';
import {
  DatosClientePayload,
  ErrorApiHuesped,
  HuespedesApiService,
  mensajeErrorHttp
} from './huespedes.api';
import { nombreCompletoHuesped } from './huespedes.modelo';

type CampoHuesped =
  | 'first_name'
  | 'last_name'
  | 'document'
  | 'phone'
  | 'email'
  | 'nationality';

const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NACIONALIDADES_SUGERIDAS = [
  'Colombia',
  'Alemania',
  'Argentina',
  'Brasil',
  'Canadá',
  'Chile',
  'Ecuador',
  'España',
  'Estados Unidos',
  'Francia',
  'Italia',
  'México',
  'Países Bajos',
  'Perú',
  'Reino Unido',
  'Venezuela'
];

function textoRequeridoValidator(mensaje: string): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const valor = control.value ?? '';
    return valor.trim().length > 0 ? null : { requerido: mensaje };
  };
}

function correoOpcionalValidator(control: AbstractControl<string>): ValidationErrors | null {
  const valor = (control.value ?? '').trim();
  if (!valor) {
    return null;
  }
  return PATRON_EMAIL.test(valor) ? null : { correoInvalido: true };
}

/**
 * Formulario reactivo para registrar o editar un huésped.
 * Mapea errores de validación (400) y documento duplicado (409) directamente al campo.
 */
@Component({
  selector: 'app-huesped-formulario-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, UiEncabezadoPagina, UiPanel, UiCampo],
  templateUrl: './huesped-formulario.page.html',
  styleUrl: './huesped-formulario.page.css'
})
export class HuespedFormularioPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(HuespedesApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly nacionalidadesSugeridas = NACIONALIDADES_SUGERIDAS;

  protected readonly modoEdicion = signal(false);
  protected readonly clienteId = signal<number | null>(null);
  protected readonly clienteActual = signal<ClientResponseI | null>(null);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly desactivando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly erroresServidor = signal<Partial<Record<CampoHuesped, string>>>({});
  private readonly tickFormulario = signal(0);

  protected readonly form = this.fb.nonNullable.group({
    first_name: ['', [textoRequeridoValidator('El nombre es obligatorio.')]],
    last_name: ['', [textoRequeridoValidator('El apellido es obligatorio.')]],
    document: ['', [textoRequeridoValidator('El documento es obligatorio.')]],
    phone: [''],
    email: ['', [correoOpcionalValidator]],
    nationality: ['']
  });

  protected readonly tituloPagina = computed(() =>
    this.modoEdicion() ? 'Editar huésped' : 'Registrar huésped'
  );

  protected readonly rutaVolver = computed(() => {
    const id = this.clienteId();
    return this.modoEdicion() && id ? ['/huespedes', id] : ['/huespedes'];
  });

  protected readonly errorNombre = computed(() => this.obtenerErrorCampo('first_name'));
  protected readonly errorApellido = computed(() => this.obtenerErrorCampo('last_name'));
  protected readonly errorDocumento = computed(() => this.obtenerErrorCampo('document'));
  protected readonly errorTelefono = computed(() => this.obtenerErrorCampo('phone'));
  protected readonly errorCorreo = computed(() => this.obtenerErrorCampo('email'));
  protected readonly errorNacionalidad = computed(() => this.obtenerErrorCampo('nationality'));

  constructor() {
    this.form.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.tickFormulario.update((n) => n + 1);
    });

    const campos: CampoHuesped[] = [
      'first_name',
      'last_name',
      'document',
      'phone',
      'email',
      'nationality'
    ];
    for (const campo of campos) {
      this.form.controls[campo].valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          this.limpiarErrorCampo(campo);
        });
    }
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const idParam = params.get('id');
      if (idParam === null) {
        this.modoEdicion.set(false);
        this.clienteId.set(null);
        this.clienteActual.set(null);
        this.cargando.set(false);
        this.errorCarga.set(null);
        this.errorGeneral.set(null);
        this.erroresServidor.set({});
        this.form.reset({
          first_name: '',
          last_name: '',
          document: '',
          phone: '',
          email: '',
          nationality: ''
        });
        this.tickFormulario.update((n) => n + 1);
        return;
      }

      const id = Number(idParam);
      if (!Number.isInteger(id) || id <= 0) {
        this.modoEdicion.set(true);
        this.clienteId.set(null);
        this.cargando.set(false);
        this.errorCarga.set('El identificador del huésped es inválido.');
        return;
      }

      this.modoEdicion.set(true);
      this.clienteId.set(id);
      this.cargarCliente(id);
    });
  }

  protected cargarCliente(id: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.api
      .obtenerCliente(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cliente) => {
          this.clienteActual.set(cliente);
          this.form.reset({
            first_name: cliente.first_name ?? '',
            last_name: cliente.last_name ?? '',
            document: cliente.document ?? '',
            phone: cliente.phone ?? '',
            email: cliente.email ?? '',
            nationality: cliente.nationality ?? ''
          });
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          this.errorCarga.set(mensajeErrorHttp(err, 'No fue posible cargar los datos del huésped.'));
          this.cargando.set(false);
        }
      });
  }

  protected guardar(): void {
    this.erroresServidor.set({});
    this.errorGeneral.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.tickFormulario.update((n) => n + 1);
      return;
    }

    const bruto = this.form.getRawValue();
    const payload: DatosClientePayload = {
      first_name: bruto.first_name.trim(),
      last_name: bruto.last_name.trim(),
      document: bruto.document.trim(),
      phone: bruto.phone.trim() || null,
      email: bruto.email.trim() || null,
      nationality: bruto.nationality.trim() || null
    };

    this.guardando.set(true);
    const id = this.clienteId();
    const peticion$ =
      this.modoEdicion() && id !== null
        ? this.api.actualizarCliente(id, payload)
        : this.api.crearCliente(payload);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.modoEdicion() ? 'Huésped actualizado' : 'Huésped registrado',
          detail: `${nombreCompletoHuesped(guardado)} guardado correctamente.`
        });
        const destino = guardado.id ?? id;
        void this.router.navigate(destino ? ['/huespedes', destino] : ['/huespedes']);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.aplicarErrorServidor(err);
      }
    });
  }

  protected confirmarDesactivacion(): void {
    const actual = this.clienteActual();
    const id = this.clienteId();
    if (!actual || !id || this.desactivando()) {
      return;
    }

    const nombre = nombreCompletoHuesped(actual);
    this.confirmationService.confirm({
      header: 'Desactivar huésped',
      message: `¿Desactivar a ${nombre}? Dejará de aparecer en el directorio activo, pero se conservará su historial de estancias.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => this.desactivar(id)
    });
  }

  private desactivar(id: number): void {
    this.desactivando.set(true);
    this.api
      .desactivarCliente(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.desactivando.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Huésped desactivado',
            detail: 'El huésped pasó a estado inactivo.'
          });
          void this.router.navigate(['/huespedes']);
        },
        error: (err: unknown) => {
          this.desactivando.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo desactivar',
            detail: mensajeErrorHttp(err, 'Ocurrió un error al desactivar el huésped.')
          });
        }
      });
  }

  private obtenerErrorCampo(campo: CampoHuesped): string | null {
    this.tickFormulario();
    const servidor = this.erroresServidor()[campo];
    if (servidor) {
      return servidor;
    }

    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('requerido')) {
      return String(control.getError('requerido'));
    }
    if (control.hasError('correoInvalido')) {
      return 'Ingresa un correo electrónico válido.';
    }
    return 'Valor inválido.';
  }

  private limpiarErrorCampo(campo: CampoHuesped): void {
    if (this.erroresServidor()[campo]) {
      this.erroresServidor.update((actual) => {
        const copia = { ...actual };
        delete copia[campo];
        return copia;
      });
    }
    if (this.errorGeneral()) {
      this.errorGeneral.set(null);
    }
  }

  private aplicarErrorServidor(err: unknown): void {
    if (!(err instanceof HttpErrorResponse)) {
      this.errorGeneral.set('No fue posible guardar los datos del huésped.');
      return;
    }

    if (err.status === 0) {
      this.errorGeneral.set('No se pudo conectar con el servidor.');
      return;
    }

    const cuerpo = (err.error ?? null) as ErrorApiHuesped | null;
    const nuevosErrores: Partial<Record<CampoHuesped, string>> = {};

    if (cuerpo?.fields) {
      const camposValidos: CampoHuesped[] = [
        'first_name',
        'last_name',
        'document',
        'phone',
        'email',
        'nationality'
      ];
      for (const campo of camposValidos) {
        const mensaje = cuerpo.fields[campo];
        if (mensaje) {
          nuevosErrores[campo] = mensaje;
        }
      }
    }

    if (err.status === 409 && !nuevosErrores.document) {
      nuevosErrores.document =
        cuerpo?.error || 'Ya existe un huésped registrado con este documento en el hotel.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      this.erroresServidor.set(nuevosErrores);
      return;
    }

    this.errorGeneral.set(cuerpo?.error || 'No fue posible guardar los datos del huésped.');
  }
}
