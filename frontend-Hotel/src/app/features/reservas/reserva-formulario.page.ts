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
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { Subject, catchError, debounceTime, distinctUntilChanged, forkJoin, of, switchMap } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { ClientI, ClientResponseI } from '../../models/Client';
import {
  ReservationAvailabilityItemI,
  ReservationI,
  ReservationQuoteResponseI,
  ReservationResponseI,
  ReservationUpdateI
} from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { SeasonResponseI } from '../../models/Season';
import { ClienteService } from '../../services/Client.service';
import { ReservationService } from '../../services/Reservation.service';
import { SeasonService } from '../../services/Season.service';
import {
  DineroPipe,
  FechaCortaPipe,
  UiCampo,
  UiEncabezadoPagina,
  UiInsignia,
  UiLlavero,
  UiPanel,
  UiVacio,
  tipoLlaveroDesdeNombre
} from '../../ui';
import {
  FilaDesgloseNoche,
  construirDesgloseNoches,
  diferenciaDiasYmd,
  extraerErrorApi,
  numeroReservaTexto,
  sumarDiasYmd
} from './reservas.gantt';

export interface OpcionHabitacionFormulario {
  room: RoomResponseI;
  nights: number;
  room_amount: number;
  esActualEnEdicion: boolean;
}

export type FilaDesgloseFormulario = FilaDesgloseNoche;

/**
 * Pantalla de creación (`nueva`) y edición (`:id/editar`) de una reserva.
 * Consulta disponibilidad en vivo, cotiza el desglose por noche desde el servidor
 * y permite buscar o registrar un huésped sin salir del flujo.
 */
@Component({
  selector: 'app-reserva-formulario-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    Dialog,
    UiEncabezadoPagina,
    UiPanel,
    UiLlavero,
    UiInsignia,
    UiCampo,
    UiVacio,
    DineroPipe,
    FechaCortaPipe
  ],
  templateUrl: './reserva-formulario.page.html',
  styleUrl: './reserva-formulario.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReservaFormularioPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reservationService = inject(ReservationService);
  private readonly clienteService = inject(ClienteService);
  private readonly seasonService = inject(SeasonService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly busquedaCliente$ = new Subject<string>();
  private consultaDisponibilidadSeq = 0;
  private consultaCotizacionSeq = 0;
  private habitacionInicialQuery: number | null = null;

  protected readonly hoy = formatDateOnly(new Date());
  protected readonly tipoLlaveroDesdeNombre = tipoLlaveroDesdeNombre;
  protected readonly numeroReservaTexto = numeroReservaTexto;

  protected readonly reservationId = signal<number | null>(null);
  protected readonly esEdicion = computed(() => this.reservationId() !== null);
  protected readonly reservaOriginal = signal<ReservationResponseI | null>(null);

  protected readonly cargandoInicial = signal<boolean>(true);
  protected readonly errorInicial = signal<string | null>(null);
  protected readonly seasons = signal<SeasonResponseI[]>([]);

  protected readonly cargandoDisponibilidad = signal<boolean>(false);
  protected readonly errorDisponibilidad = signal<string | null>(null);
  protected readonly disponibles = signal<ReservationAvailabilityItemI[]>([]);

  protected readonly cargandoCotizacion = signal<boolean>(false);
  protected readonly errorCotizacion = signal<string | null>(null);
  protected readonly cotizacion = signal<ReservationQuoteResponseI | null>(null);

  protected readonly busquedaCliente = signal<string>('');
  protected readonly cargandoClientes = signal<boolean>(false);
  protected readonly clientes = signal<ClientResponseI[]>([]);
  protected readonly clienteSeleccionado = signal<ClientResponseI | null>(null);

  protected readonly guardando = signal<boolean>(false);
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly erroresCampos = signal<Record<string, string>>({});

  protected readonly dialogoClienteVisible = signal<boolean>(false);
  protected readonly guardandoCliente = signal<boolean>(false);
  protected readonly errorClienteGeneral = signal<string | null>(null);
  protected readonly erroresClienteCampos = signal<Record<string, string>>({});

  protected readonly form = this.fb.nonNullable.group({
    start_date: [this.hoy, [Validators.required]],
    end_date: [sumarDiasYmd(this.hoy, 1), [Validators.required]],
    number_of_guests: [2, [Validators.required, Validators.min(1)]],
    room_id: [0, [Validators.required, Validators.min(1)]],
    client_id: [0, [Validators.required, Validators.min(1)]],
    status: ['PENDING' as 'PENDING' | 'CONFIRMED'],
    notes: ['']
  });

  protected readonly formCliente = this.fb.nonNullable.group({
    first_name: ['', [Validators.required]],
    last_name: ['', [Validators.required]],
    document: ['', [Validators.required]],
    phone: [''],
    email: ['', [Validators.email]],
    nationality: ['']
  });

  protected readonly tituloPagina = computed(() => {
    const id = this.reservationId();
    return id !== null ? `Editar reserva ${numeroReservaTexto(id)}` : 'Nueva reserva';
  });

  protected readonly noEditablePorEstado = computed(() => {
    const orig = this.reservaOriginal();
    return orig !== null && orig.status !== 'PENDING' && orig.status !== 'CONFIRMED';
  });

  protected readonly nochesEstimadas = computed(() => {
    const inicio = this.form.controls.start_date.value;
    const fin = this.form.controls.end_date.value;
    if (!inicio || !fin) {
      return 0;
    }
    return Math.max(0, diferenciaDiasYmd(inicio, fin));
  });

  protected readonly opcionesHabitacion = computed<OpcionHabitacionFormulario[]>(() => {
    const lista = this.disponibles();
    const originales = this.reservaOriginal();
    const opciones: OpcionHabitacionFormulario[] = lista.map((item) => ({
      room: item.room,
      nights: item.nights,
      room_amount: item.room_amount,
      esActualEnEdicion: originales?.room_id === item.room.id
    }));

    if (
      this.esEdicion() &&
      originales?.room &&
      originales.room.id !== undefined &&
      !opciones.some((o) => o.room.id === originales.room_id)
    ) {
      const cotizacionActual =
        this.form.controls.room_id.value === originales.room_id ? this.cotizacion() : null;
      opciones.unshift({
        room: originales.room,
        nights: cotizacionActual?.nights ?? originales.nights,
        room_amount: cotizacionActual?.room_amount ?? originales.room_amount,
        esActualEnEdicion: true
      });
    }

    return opciones;
  });

  protected readonly habitacionSeleccionada = computed<RoomResponseI | null>(() => {
    const id = this.form.controls.room_id.value;
    if (!id) {
      return null;
    }
    return this.opcionesHabitacion().find((o) => o.room.id === id)?.room ?? null;
  });

  protected readonly desgloseNoches = computed<FilaDesgloseFormulario[]>(() =>
    construirDesgloseNoches(this.cotizacion(), this.seasons())
  );

  ngOnInit(): void {
    this.configurarBusquedaClientes();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      if (!Number.isInteger(id) || id <= 0) {
        this.errorInicial.set('El identificador de la reserva no es válido.');
        this.cargandoInicial.set(false);
        return;
      }
      this.reservationId.set(id);
      this.cargarParaEdicion(id);
    } else {
      this.cargarParaCreacion();
    }
  }

  private configurarBusquedaClientes(): void {
    this.busquedaCliente$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((termino) => {
          this.cargandoClientes.set(true);
          return this.clienteService.getAll(termino.trim() ? { q: termino.trim() } : undefined).pipe(
            catchError(() => of([] as ClientResponseI[]))
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((lista) => {
        this.clientes.set(lista);
        this.cargandoClientes.set(false);
      });
  }

  private cargarParaCreacion(): void {
    const query = this.route.snapshot.queryParamMap;
    const desdeParam = query.get('desde');
    const hastaParam = query.get('hasta');
    const habitacionParam = Number(query.get('habitacion'));
    const clienteParam = Number(query.get('cliente'));

    const desde = desdeParam && /^\d{4}-\d{2}-\d{2}$/.test(desdeParam) ? desdeParam : this.hoy;
    const hasta =
      hastaParam && /^\d{4}-\d{2}-\d{2}$/.test(hastaParam) && hastaParam > desde
        ? hastaParam
        : sumarDiasYmd(desde, 1);

    this.habitacionInicialQuery =
      Number.isInteger(habitacionParam) && habitacionParam > 0 ? habitacionParam : null;

    this.form.patchValue({
      start_date: desde,
      end_date: hasta,
      number_of_guests: 2,
      room_id: this.habitacionInicialQuery ?? 0
    });

    const clienteObservable =
      Number.isInteger(clienteParam) && clienteParam > 0
        ? this.clienteService.getById(clienteParam).pipe(catchError(() => of(null)))
        : of(null);

    forkJoin({
      seasons: this.seasonService.getAll().pipe(catchError(() => of([] as SeasonResponseI[]))),
      clients: this.clienteService.getAll().pipe(catchError(() => of([] as ClientResponseI[]))),
      clienteInicial: clienteObservable
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ seasons, clients, clienteInicial }) => {
        this.seasons.set(seasons);
        const listaClientes = [...clients];
        if (clienteInicial && !listaClientes.some((c) => c.id === clienteInicial.id)) {
          listaClientes.unshift(clienteInicial);
        }
        this.clientes.set(listaClientes);
        if (clienteInicial?.id) {
          this.seleccionarCliente(clienteInicial);
        }
        this.cargandoInicial.set(false);
        this.consultarDisponibilidad();
      });
  }

  private cargarParaEdicion(id: number): void {
    this.cargandoInicial.set(true);
    this.errorInicial.set(null);

    forkJoin({
      reservation: this.reservationService.getById(id),
      seasons: this.seasonService.getAll().pipe(catchError(() => of([] as SeasonResponseI[]))),
      clients: this.clienteService.getAll().pipe(catchError(() => of([] as ClientResponseI[])))
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ reservation, seasons, clients }) => {
          this.reservaOriginal.set(reservation);
          this.seasons.set(seasons);

          const listaClientes = [...clients];
          if (
            reservation.client &&
            !listaClientes.some((c) => c.id === reservation.client?.id)
          ) {
            listaClientes.unshift(reservation.client);
          }
          this.clientes.set(listaClientes);
          if (reservation.client) {
            this.clienteSeleccionado.set(reservation.client);
          }

          this.form.patchValue({
            start_date: formatDateOnly(reservation.start_date),
            end_date: formatDateOnly(reservation.end_date),
            number_of_guests: reservation.number_of_guests,
            room_id: reservation.room_id,
            client_id: reservation.client_id,
            status: reservation.status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING',
            notes: reservation.notes ?? ''
          });

          this.cargandoInicial.set(false);
          if (!this.noEditablePorEstado()) {
            this.consultarDisponibilidad();
          }
        },
        error: (err: unknown) => {
          const { mensaje } = extraerErrorApi(err, 'No fue posible cargar la reserva.');
          this.errorInicial.set(mensaje);
          this.cargandoInicial.set(false);
        }
      });
  }

  protected alCambiarParametrosEstancia(): void {
    this.limpiarErrorCampo('start_date');
    this.limpiarErrorCampo('end_date');
    this.limpiarErrorCampo('number_of_guests');
    this.errorGeneral.set(null);
    this.consultarDisponibilidad();
  }

  protected consultarDisponibilidad(): void {
    const startDate = this.form.controls.start_date.value;
    const endDate = this.form.controls.end_date.value;
    const guests = Number(this.form.controls.number_of_guests.value);

    this.errorDisponibilidad.set(null);

    if (!startDate || !endDate || endDate <= startDate) {
      this.disponibles.set([]);
      this.cotizacion.set(null);
      if (startDate && endDate && endDate <= startDate) {
        this.errorDisponibilidad.set('La fecha de salida debe ser posterior a la de entrada.');
      }
      return;
    }

    if (!Number.isInteger(guests) || guests < 1) {
      this.disponibles.set([]);
      this.cotizacion.set(null);
      return;
    }

    const seq = ++this.consultaDisponibilidadSeq;
    this.cargandoDisponibilidad.set(true);

    this.reservationService
      .availability({
        start_date: startDate,
        end_date: endDate,
        number_of_guests: guests
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          if (seq !== this.consultaDisponibilidadSeq) {
            return;
          }
          this.disponibles.set(lista);
          this.cargandoDisponibilidad.set(false);

          const seleccionado = this.form.controls.room_id.value;
          if (seleccionado > 0) {
            this.consultarCotizacion(seleccionado);
          } else if (this.habitacionInicialQuery) {
            this.form.controls.room_id.setValue(this.habitacionInicialQuery);
            this.consultarCotizacion(this.habitacionInicialQuery);
          }
        },
        error: (err: unknown) => {
          if (seq !== this.consultaDisponibilidadSeq) {
            return;
          }
          const { mensaje } = extraerErrorApi(err, 'No fue posible consultar habitaciones disponibles.');
          this.errorDisponibilidad.set(mensaje);
          this.disponibles.set([]);
          this.cargandoDisponibilidad.set(false);
        }
      });
  }

  protected seleccionarHabitacion(roomId: number): void {
    this.form.controls.room_id.setValue(roomId);
    this.limpiarErrorCampo('room_id');
    this.errorGeneral.set(null);
    this.consultarCotizacion(roomId);
  }

  private consultarCotizacion(roomId: number): void {
    const startDate = this.form.controls.start_date.value;
    const endDate = this.form.controls.end_date.value;
    const guests = Number(this.form.controls.number_of_guests.value);

    if (!roomId || !startDate || !endDate || endDate <= startDate || !Number.isInteger(guests) || guests < 1) {
      this.cotizacion.set(null);
      return;
    }

    const seq = ++this.consultaCotizacionSeq;
    this.cargandoCotizacion.set(true);
    this.errorCotizacion.set(null);

    this.reservationService
      .quote({
        room_id: roomId,
        start_date: startDate,
        end_date: endDate,
        number_of_guests: guests,
        ...(this.reservationId() !== null ? { exclude_id: this.reservationId() as number } : {})
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (quote) => {
          if (seq !== this.consultaCotizacionSeq) {
            return;
          }
          this.cotizacion.set(quote);
          this.cargandoCotizacion.set(false);
        },
        error: (err: unknown) => {
          if (seq !== this.consultaCotizacionSeq) {
            return;
          }
          const { mensaje } = extraerErrorApi(err, 'No fue posible cotizar esta habitación.');
          this.errorCotizacion.set(mensaje);
          this.cotizacion.set(null);
          this.cargandoCotizacion.set(false);
        }
      });
  }

  protected buscarClientes(termino: string): void {
    this.busquedaCliente.set(termino);
    this.busquedaCliente$.next(termino);
  }

  protected seleccionarCliente(cliente: ClientResponseI): void {
    if (!cliente.id) {
      return;
    }
    this.form.controls.client_id.setValue(cliente.id);
    this.clienteSeleccionado.set(cliente);
    this.limpiarErrorCampo('client_id');
    this.errorGeneral.set(null);
  }

  protected abrirDialogoNuevoCliente(): void {
    this.formCliente.reset({
      first_name: '',
      last_name: '',
      document: '',
      phone: '',
      email: '',
      nationality: ''
    });
    this.errorClienteGeneral.set(null);
    this.erroresClienteCampos.set({});
    this.dialogoClienteVisible.set(true);
  }

  protected cerrarDialogoNuevoCliente(): void {
    this.dialogoClienteVisible.set(false);
  }

  protected crearNuevoCliente(): void {
    this.errorClienteGeneral.set(null);
    this.erroresClienteCampos.set({});

    if (this.formCliente.invalid) {
      this.formCliente.markAllAsTouched();
      return;
    }

    const raw = this.formCliente.getRawValue();
    const payload = {
      first_name: raw.first_name.trim(),
      last_name: raw.last_name.trim(),
      document: raw.document.trim(),
      ...(raw.phone.trim() ? { phone: raw.phone.trim() } : {}),
      ...(raw.email.trim() ? { email: raw.email.trim() } : {}),
      ...(raw.nationality.trim() ? { nationality: raw.nationality.trim() } : {})
    } as ClientI;

    this.guardandoCliente.set(true);
    this.clienteService
      .create(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (creado) => {
          this.guardandoCliente.set(false);
          this.clientes.update((prev) => [creado, ...prev.filter((c) => c.id !== creado.id)]);
          this.seleccionarCliente(creado);
          this.dialogoClienteVisible.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Huésped registrado',
            detail: `${creado.first_name} ${creado.last_name} fue seleccionado en la reserva.`
          });
        },
        error: (err: unknown) => {
          this.guardandoCliente.set(false);
          const { mensaje, campos } = extraerErrorApi(err, 'No fue posible registrar el huésped.');
          if (err instanceof HttpErrorResponse && err.status === 409 && !campos['document']) {
            this.erroresClienteCampos.set({ ...campos, document: mensaje });
            return;
          }
          if (Object.keys(campos).length > 0) {
            this.erroresClienteCampos.set(campos);
          } else {
            this.errorClienteGeneral.set(mensaje);
          }
        }
      });
  }

  protected guardarReserva(): void {
    this.errorGeneral.set(null);
    this.erroresCampos.set({});

    const raw = this.form.getRawValue();
    const erroresLocales: Record<string, string> = {};

    if (!raw.start_date) {
      erroresLocales['start_date'] = 'La fecha de entrada es obligatoria.';
    }
    if (!raw.end_date || raw.end_date <= raw.start_date) {
      erroresLocales['end_date'] = 'La fecha de salida debe ser posterior a la de entrada.';
    }
    if (!Number.isInteger(Number(raw.number_of_guests)) || Number(raw.number_of_guests) < 1) {
      erroresLocales['number_of_guests'] = 'Debe haber al menos 1 huésped.';
    }
    if (!raw.room_id || raw.room_id <= 0) {
      erroresLocales['room_id'] = 'Selecciona una habitación disponible.';
    }
    if (!raw.client_id || raw.client_id <= 0) {
      erroresLocales['client_id'] = 'Selecciona o registra un huésped.';
    }

    if (Object.keys(erroresLocales).length > 0) {
      this.erroresCampos.set(erroresLocales);
      this.form.markAllAsTouched();
      return;
    }

    const idEdicion = this.reservationId();
    this.guardando.set(true);

    if (idEdicion !== null) {
      const payload: ReservationUpdateI = {
        client_id: raw.client_id,
        room_id: raw.room_id,
        start_date: raw.start_date,
        end_date: raw.end_date,
        number_of_guests: Number(raw.number_of_guests),
        notes: raw.notes.trim()
      };
      this.reservationService
        .update(idEdicion, payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (actualizada) => {
            this.guardando.set(false);
            this.messageService.add({
              severity: 'success',
              summary: 'Reserva actualizada',
              detail: `${numeroReservaTexto(actualizada.id)} guardada correctamente.`
            });
            void this.router.navigate(['/reservas', actualizada.id]);
          },
          error: (err: unknown) => this.manejarErrorGuardado(err)
        });
      return;
    }

    const payload: ReservationI = {
      client_id: raw.client_id,
      room_id: raw.room_id,
      start_date: raw.start_date,
      end_date: raw.end_date,
      number_of_guests: Number(raw.number_of_guests),
      status: raw.status,
      ...(raw.notes.trim() ? { notes: raw.notes.trim() } : {})
    };

    this.reservationService
      .create(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (creada) => {
          this.guardando.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Reserva creada',
            detail: `${numeroReservaTexto(creada.id)} registrada correctamente.`
          });
          void this.router.navigate(['/reservas', creada.id]);
        },
        error: (err: unknown) => this.manejarErrorGuardado(err)
      });
  }

  protected errorCampoCliente(campo: 'first_name' | 'last_name' | 'document' | 'email'): string | null {
    const servidor = this.erroresClienteCampos()[campo];
    if (servidor) {
      return servidor;
    }
    const control = this.formCliente.controls[campo];
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Este campo es obligatorio.';
    }
    if (control.hasError('email')) {
      return 'Ingresa un correo electrónico válido.';
    }
    return null;
  }

  private manejarErrorGuardado(err: unknown): void {
    this.guardando.set(false);
    const { mensaje, campos } = extraerErrorApi(err, 'No fue posible guardar la reserva.');
    if (Object.keys(campos).length > 0) {
      this.erroresCampos.set(campos);
    }
    this.errorGeneral.set(mensaje);

    if (err instanceof HttpErrorResponse && err.status === 409) {
      this.consultarDisponibilidad();
    }
  }

  private limpiarErrorCampo(campo: string): void {
    if (this.erroresCampos()[campo]) {
      this.erroresCampos.update((prev) => {
        const copia = { ...prev };
        delete copia[campo];
        return copia;
      });
    }
  }
}
