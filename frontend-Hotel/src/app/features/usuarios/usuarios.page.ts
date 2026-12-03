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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { catchError, forkJoin, map, of } from 'rxjs';
import { HotelResponseI } from '../../models/Hotel';
import { AuthService } from '../../services/auth.service';
import { HotelService } from '../../services/Hotel.service';
import { HotelContextService } from '../../services/hotel-context.service';
import {
  DatoResumen,
  EstadoInsignia,
  UiCampo,
  UiEncabezadoPagina,
  UiInsignia,
  UiPanel,
  UiVacio
} from '../../ui';
import {
  ActualizarUsuarioDto,
  CrearUsuarioDto,
  EstadoUsuario,
  RolItem,
  UsuarioItem,
  UsuariosApi
} from './usuarios.api';

type FiltroEstadoUsuarios = EstadoUsuario | 'ALL';
type ModoPanelUsuario = 'crear' | 'editar';

interface ErrorApiUsuarios {
  error?: string;
  fields?: Record<string, string>;
}

function validadorNoSoloEspacios(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length > 0 ? null : { required: true };
}

function validadorMinimoUnRol(control: AbstractControl<string[]>): ValidationErrors | null {
  return Array.isArray(control.value) && control.value.length > 0 ? null : { sinRoles: true };
}

function validadorPasswordOpcionalMin8(control: AbstractControl<string>): ValidationErrors | null {
  const valor = control.value ?? '';
  if (valor.length === 0) {
    return null;
  }
  return valor.length >= 8 ? null : { minlength: { requiredLength: 8, actualLength: valor.length } };
}

const CAMPOS_CONOCIDOS = new Set(['username', 'email', 'password', 'hotel_id', 'roles', 'status']);

/**
 * Gestión administrativa de cuentas de usuario y asignación de roles por hotel.
 */
@Component({
  selector: 'app-usuarios-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Drawer,
    Skeleton,
    UiEncabezadoPagina,
    UiPanel,
    UiInsignia,
    UiCampo,
    UiVacio
  ],
  templateUrl: './usuarios.page.html',
  styleUrl: './usuarios.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsuariosPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usuariosApi = inject(UsuariosApi);
  private readonly authService = inject(AuthService);
  private readonly hotelService = inject(HotelService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly usuarioActual = toSignal(this.authService.currentUser$, {
    initialValue: this.authService.getCurrentUser()
  });

  protected readonly usuarios = signal<UsuarioItem[]>([]);
  protected readonly rolesDisponibles = signal<RolItem[]>([]);
  protected readonly hoteles = signal<HotelResponseI[]>([]);

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly desactivandoId = signal<number | null>(null);

  protected readonly busqueda = signal('');
  protected readonly filtroRol = signal<string>('todos');
  protected readonly filtroEstado = signal<FiltroEstadoUsuarios>('ACTIVE');

  protected readonly panelAbierto = signal(false);
  protected readonly modoPanel = signal<ModoPanelUsuario>('crear');
  protected readonly usuarioEditando = signal<UsuarioItem | null>(null);
  protected readonly guardando = signal(false);
  protected readonly mostrarPassword = signal(false);
  protected readonly errorGeneralFormulario = signal<string | null>(null);
  protected readonly erroresServidorCampos = signal<Record<string, string>>({});

  protected readonly filasEsqueleto = [1, 2, 3, 4, 5];

  protected readonly formulario = this.fb.group({
    username: this.fb.nonNullable.control('', [Validators.required, validadorNoSoloEspacios]),
    email: this.fb.nonNullable.control('', [Validators.required, Validators.email]),
    password: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(8)]),
    hotel_id: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    roles: this.fb.nonNullable.control<string[]>([], [validadorMinimoUnRol]),
    status: this.fb.nonNullable.control<EstadoUsuario>('ACTIVE')
  });

  protected readonly opcionesRolesFiltro = computed(() => {
    const desdeApi = this.rolesDisponibles().map((rol) => rol.name);
    if (desdeApi.length > 0) {
      return desdeApi;
    }
    const desdeUsuarios = new Set<string>();
    for (const usuario of this.usuarios()) {
      for (const rol of usuario.roles) {
        desdeUsuarios.add(rol);
      }
    }
    return [...desdeUsuarios];
  });

  protected readonly usuariosFiltrados = computed(() => {
    const rol = this.filtroRol();
    const texto = this.busqueda().trim().toLowerCase();

    return this.usuarios().filter((usuario) => {
      if (rol !== 'todos' && !usuario.roles.includes(rol)) {
        return false;
      }
      if (!texto) {
        return true;
      }
      const hotelNombre = this.nombreHotel(usuario).toLowerCase();
      return (
        usuario.username.toLowerCase().includes(texto) ||
        usuario.email.toLowerCase().includes(texto) ||
        hotelNombre.includes(texto)
      );
    });
  });

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    const lista = this.usuarios();
    const admins = lista.filter((u) => u.roles.includes('admin')).length;
    const recepcion = lista.filter((u) => u.roles.includes('recepcion')).length;

    return [
      { valor: lista.length, etiqueta: lista.length === 1 ? 'cuenta' : 'cuentas' },
      { valor: admins, etiqueta: 'admin' },
      { valor: recepcion, etiqueta: 'recepción' }
    ];
  });

  protected readonly hayFiltrosLocalesActivos = computed(
    () => this.filtroRol() !== 'todos' || this.busqueda().trim().length > 0
  );

  protected readonly tituloPanel = computed(() =>
    this.modoPanel() === 'crear' ? 'Nuevo usuario' : 'Editar usuario'
  );

  protected readonly editandoUsuarioActual = computed(() => {
    const editando = this.usuarioEditando();
    return editando !== null && this.esUsuarioActual(editando);
  });

  constructor() {
    this.formulario.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.errorGeneralFormulario()) {
        this.errorGeneralFormulario.set(null);
      }
      if (Object.keys(this.erroresServidorCampos()).length > 0) {
        this.erroresServidorCampos.set({});
      }
    });
  }

  ngOnInit(): void {
    this.cargarDatosIniciales();
  }

  protected cargarDatosIniciales(): void {
    this.cargarRoles();
    this.cargarHoteles();
    this.cargarUsuarios();
  }

  protected cargarUsuarios(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    const estado = this.filtroEstado();
    const peticion$ =
      estado === 'ALL'
        ? forkJoin([
            this.usuariosApi.listUsers({ status: 'ACTIVE' }),
            this.usuariosApi.listUsers({ status: 'INACTIVE' })
          ]).pipe(
            map(([activos, inactivos]) => [...activos, ...inactivos].sort((a, b) => a.id - b.id))
          )
        : this.usuariosApi.listUsers({ status: estado });

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.errorCarga.set(this.extraerMensajeError(err, 'No fue posible cargar los usuarios.'));
      }
    });
  }

  protected cambiarFiltroEstado(estado: FiltroEstadoUsuarios): void {
    if (this.filtroEstado() === estado) {
      return;
    }
    this.filtroEstado.set(estado);
    this.cargarUsuarios();
  }

  protected cambiarFiltroRol(rol: string): void {
    this.filtroRol.set(rol);
  }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }

  protected alEscribirBusqueda(evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    this.actualizarBusqueda(input?.value ?? '');
  }

  protected limpiarFiltrosLocales(): void {
    this.filtroRol.set('todos');
    this.busqueda.set('');
  }

  protected abrirCrear(): void {
    if (this.rolesDisponibles().length === 0) {
      this.cargarRoles();
    }
    if (this.hoteles().length === 0) {
      this.cargarHoteles();
    }

    this.modoPanel.set('crear');
    this.usuarioEditando.set(null);
    this.mostrarPassword.set(false);
    this.errorGeneralFormulario.set(null);
    this.erroresServidorCampos.set({});

    const passwordCtrl = this.formulario.controls.password;
    passwordCtrl.setValidators([Validators.required, Validators.minLength(8)]);
    passwordCtrl.updateValueAndValidity({ emitEvent: false });

    const hotelPorDefecto =
      this.hotelContextService.getCurrentHotelId() ??
      this.usuarioActual()?.hotel_id ??
      this.hoteles()[0]?.id ??
      null;

    this.formulario.controls.status.enable({ emitEvent: false });
    this.formulario.reset(
      {
        username: '',
        email: '',
        password: '',
        hotel_id: hotelPorDefecto,
        roles: [],
        status: 'ACTIVE'
      },
      { emitEvent: false }
    );
    this.formulario.markAsPristine();
    this.formulario.markAsUntouched();
    this.panelAbierto.set(true);
  }

  protected abrirEditar(usuario: UsuarioItem): void {
    if (this.rolesDisponibles().length === 0) {
      this.cargarRoles();
    }
    if (this.hoteles().length === 0) {
      this.cargarHoteles();
    }

    this.modoPanel.set('editar');
    this.usuarioEditando.set(usuario);
    this.mostrarPassword.set(false);
    this.errorGeneralFormulario.set(null);
    this.erroresServidorCampos.set({});

    const passwordCtrl = this.formulario.controls.password;
    passwordCtrl.setValidators([validadorPasswordOpcionalMin8]);
    passwordCtrl.updateValueAndValidity({ emitEvent: false });

    if (this.esUsuarioActual(usuario)) {
      this.formulario.controls.status.disable({ emitEvent: false });
    } else {
      this.formulario.controls.status.enable({ emitEvent: false });
    }

    this.formulario.reset(
      {
        username: usuario.username,
        email: usuario.email,
        password: '',
        hotel_id: usuario.hotel_id,
        roles: [...usuario.roles],
        status: usuario.status
      },
      { emitEvent: false }
    );
    this.formulario.markAsPristine();
    this.formulario.markAsUntouched();
    this.panelAbierto.set(true);
  }

  protected cerrarPanel(): void {
    this.panelAbierto.set(false);
  }

  protected alCambiarVisibilidadPanel(visible: boolean): void {
    this.panelAbierto.set(visible);
    if (!visible) {
      this.errorGeneralFormulario.set(null);
      this.erroresServidorCampos.set({});
    }
  }

  protected alternarVisibilidadPassword(): void {
    this.mostrarPassword.update((actual) => !actual);
  }

  protected rolSeleccionado(nombreRol: string): boolean {
    return this.formulario.controls.roles.value.includes(nombreRol);
  }

  protected alternarRol(nombreRol: string): void {
    const actuales = this.formulario.controls.roles.value;
    const siguientes = actuales.includes(nombreRol)
      ? actuales.filter((rol) => rol !== nombreRol)
      : [...actuales, nombreRol];

    this.formulario.controls.roles.setValue(siguientes);
    this.formulario.controls.roles.markAsDirty();
    this.formulario.controls.roles.markAsTouched();
    this.formulario.controls.roles.updateValueAndValidity();
  }

  protected guardar(): void {
    this.errorGeneralFormulario.set(null);
    this.erroresServidorCampos.set({});

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const raw = this.formulario.getRawValue();
    const hotelId = Number(raw.hotel_id);
    if (!Number.isInteger(hotelId) || hotelId <= 0) {
      this.formulario.controls.hotel_id.markAsTouched();
      return;
    }

    this.guardando.set(true);

    if (this.modoPanel() === 'crear') {
      const payload: CrearUsuarioDto = {
        username: raw.username.trim(),
        email: raw.email.trim(),
        password: raw.password,
        hotel_id: hotelId,
        roles: [...raw.roles]
      };

      this.usuariosApi
        .createUser(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (creado) => {
            this.guardando.set(false);
            this.panelAbierto.set(false);
            this.messageService.add({
              severity: 'success',
              summary: 'Usuario creado',
              detail: `Se creó la cuenta de ${creado.username}.`
            });
            this.cargarUsuarios();
          },
          error: (err: unknown) => {
            this.guardando.set(false);
            this.aplicarErrorFormulario(err);
          }
        });
      return;
    }

    const editando = this.usuarioEditando();
    if (!editando) {
      this.guardando.set(false);
      return;
    }

    const payload: ActualizarUsuarioDto = {
      username: raw.username.trim(),
      email: raw.email.trim(),
      hotel_id: hotelId,
      roles: [...raw.roles]
    };

    if (!this.esUsuarioActual(editando)) {
      payload.status = raw.status;
    }

    if (raw.password.length > 0) {
      payload.password = raw.password;
    }

    this.usuariosApi
      .updateUser(editando.id, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (actualizado) => {
          this.guardando.set(false);
          this.panelAbierto.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Usuario actualizado',
            detail: `Se guardaron los cambios de ${actualizado.username}.`
          });
          this.cargarUsuarios();
        },
        error: (err: unknown) => {
          this.guardando.set(false);
          this.aplicarErrorFormulario(err);
        }
      });
  }

  protected confirmarDesactivar(usuario: UsuarioItem): void {
    if (this.esUsuarioActual(usuario) || usuario.status === 'INACTIVE') {
      return;
    }

    this.confirmationService.confirm({
      header: 'Desactivar usuario',
      message: `¿Desactivar la cuenta de ${usuario.username} (${usuario.email})? Perderá el acceso de inmediato.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => this.desactivarUsuario(usuario)
    });
  }

  protected esUsuarioActual(usuario: UsuarioItem): boolean {
    const actual = this.usuarioActual();
    return actual !== null && actual.id === usuario.id;
  }

  protected nombreHotel(usuario: UsuarioItem): string {
    if (usuario.hotel?.name) {
      return usuario.hotel.name;
    }
    const encontrado = this.hoteles().find((h) => h.id === usuario.hotel_id);
    return encontrado?.name ?? `Hotel #${usuario.hotel_id}`;
  }

  protected etiquetaRol(rol: string): string {
    if (rol === 'admin') {
      return 'Administrador';
    }
    if (rol === 'recepcion') {
      return 'Recepción';
    }
    return rol;
  }

  protected estadoInsigniaRol(rol: string): EstadoInsignia {
    if (rol === 'admin') {
      return 'llega';
    }
    if (rol === 'recepcion') {
      return 'CONFIRMED';
    }
    return 'ocupada';
  }

  protected errorCampo(campo: 'username' | 'email' | 'password' | 'hotel_id' | 'roles' | 'status'): string | null {
    const errorServidor = this.erroresServidorCampos()[campo];
    if (errorServidor) {
      return errorServidor;
    }

    const control = this.formulario.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }

    switch (campo) {
      case 'username':
        return 'El nombre de usuario es obligatorio.';
      case 'email':
        return control.hasError('required')
          ? 'El correo electrónico es obligatorio.'
          : 'Ingresa un correo electrónico válido.';
      case 'password':
        return control.hasError('required')
          ? 'La contraseña es obligatoria.'
          : 'La contraseña debe tener al menos 8 caracteres.';
      case 'hotel_id':
        return 'Selecciona un hotel.';
      case 'roles':
        return 'Selecciona al menos un rol.';
      case 'status':
        return 'Selecciona un estado válido.';
    }
  }

  private desactivarUsuario(usuario: UsuarioItem): void {
    this.desactivandoId.set(usuario.id);
    this.usuariosApi
      .deleteUser(usuario.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.desactivandoId.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Usuario desactivado',
            detail: `La cuenta de ${usuario.username} quedó inactiva.`
          });
          this.cargarUsuarios();
        },
        error: (err: unknown) => {
          this.desactivandoId.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo desactivar',
            detail: this.extraerMensajeError(err, 'No fue posible desactivar la cuenta.')
          });
        }
      });
  }

  private cargarRoles(): void {
    this.usuariosApi
      .listRoles()
      .pipe(
        catchError(() => of([] as RolItem[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((roles) => {
        this.rolesDisponibles.set(roles.filter((r) => r.is_active === 'ACTIVE'));
      });
  }

  private cargarHoteles(): void {
    this.hotelService
      .getAll()
      .pipe(
        catchError(() => of([] as HotelResponseI[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((lista) => {
        this.hoteles.set(lista);
      });
  }

  private aplicarErrorFormulario(err: unknown): void {
    if (!(err instanceof HttpErrorResponse)) {
      this.errorGeneralFormulario.set('No fue posible guardar los datos del usuario.');
      return;
    }

    const cuerpo = (err.error ?? null) as ErrorApiUsuarios | null;
    const camposMapeados: Record<string, string> = {};

    if (cuerpo?.fields) {
      for (const [clave, mensaje] of Object.entries(cuerpo.fields)) {
        if (mensaje) {
          camposMapeados[clave] = mensaje;
        }
      }
    }

    if (err.status === 409 && !camposMapeados['email'] && cuerpo?.error) {
      const mensajeLower = cuerpo.error.toLowerCase();
      if (mensajeLower.includes('correo') || mensajeLower.includes('email')) {
        camposMapeados['email'] = cuerpo.error;
      }
    }

    this.erroresServidorCampos.set(camposMapeados);

    const hayCampoConocido = Object.keys(camposMapeados).some((clave) =>
      CAMPOS_CONOCIDOS.has(clave)
    );
    if (!hayCampoConocido) {
      if (err.status === 0) {
        this.errorGeneralFormulario.set('No se pudo conectar con el servidor.');
      } else {
        this.errorGeneralFormulario.set(
          cuerpo?.error || 'No fue posible guardar los datos del usuario.'
        );
      }
    }
  }

  private extraerMensajeError(err: unknown, respaldo: string): string {
    if (!(err instanceof HttpErrorResponse)) {
      return respaldo;
    }
    if (err.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }
    const cuerpo = (err.error ?? null) as ErrorApiUsuarios | null;
    return cuerpo?.error || respaldo;
  }
}
