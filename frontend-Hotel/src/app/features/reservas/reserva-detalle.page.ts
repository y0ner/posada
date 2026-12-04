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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { catchError, forkJoin, of } from 'rxjs';
import { puedeTransicionar } from '../../core/demo/dominio/reservas';
import { PaymentI, PaymentMethod, PaymentResponseI } from '../../models/Payment';
import {
  ReservationQuoteResponseI,
  ReservationResponseI
} from '../../models/Reservation';
import { ReservationServiceResponseI } from '../../models/ReservationService';
import { SeasonResponseI } from '../../models/Season';
import { ServiceResponseI } from '../../models/Service';
import { PaymentService } from '../../services/Payment.service';
import { ReservationService } from '../../services/Reservation.service';
import { ReservationServiceService } from '../../services/ReservationService.service';
import { SeasonService } from '../../services/Season.service';
import { ServiceService } from '../../services/Service.service';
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
  extraerErrorApi,
  nombreHuesped,
  numeroReservaTexto
} from './reservas.gantt';

export type FilaDesgloseDetalle = FilaDesgloseNoche;

const ETIQUETAS_METODO_PAGO: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia'
};

/**
 * Ficha completa de una reserva: encabezado con llavero e insignias,
 * desglose noche a noche desde `quote`, servicios adicionales, pagos, saldo
 * y transiciones operativas (confirmar, check-in, cobrar, check-out, cancelar y editar).
 */
@Component({
  selector: 'app-reserva-detalle-page',
  standalone: true,
  imports: [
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
  templateUrl: './reserva-detalle.page.html',
  styleUrl: './reserva-detalle.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReservaDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly reservationService = inject(ReservationService);
  private readonly reservationServiceApi = inject(ReservationServiceService);
  private readonly paymentService = inject(PaymentService);
  private readonly seasonService = inject(SeasonService);
  private readonly serviceService = inject(ServiceService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  private accionInicialProcesada = false;

  protected readonly tipoLlaveroDesdeNombre = tipoLlaveroDesdeNombre;
  protected readonly nombreHuesped = nombreHuesped;
  protected readonly numeroReservaTexto = numeroReservaTexto;

  protected readonly reservationId = signal<number>(0);
  protected readonly cargando = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly procesandoAccion = signal<boolean>(false);

  protected readonly reserva = signal<ReservationResponseI | null>(null);
  protected readonly quote = signal<ReservationQuoteResponseI | null>(null);
  protected readonly errorQuote = signal<string | null>(null);
  protected readonly seasons = signal<SeasonResponseI[]>([]);
  protected readonly catalogoServicios = signal<ServiceResponseI[]>([]);

  protected readonly agregandoServicio = signal<boolean>(false);
  protected readonly errorServicio = signal<string | null>(null);

  protected readonly dialogoPagoVisible = signal<boolean>(false);
  protected readonly registrandoPago = signal<boolean>(false);
  protected readonly errorPagoGeneral = signal<string | null>(null);
  protected readonly erroresPagoCampos = signal<Record<string, string>>({});

  protected readonly formServicio = this.fb.nonNullable.group({
    service_id: [0, [Validators.required, Validators.min(1)]],
    quantity: [1, [Validators.required, Validators.min(1)]]
  });

  protected readonly formPago = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    method: ['CASH' as PaymentMethod, [Validators.required]],
    reference: ['']
  });

  protected readonly tituloPagina = computed(() => {
    const r = this.reserva();
    if (!r) {
      return 'Ficha de reserva';
    }
    return `Reserva ${numeroReservaTexto(r.id)} · ${nombreHuesped(r)}`;
  });

  protected readonly puedeConfirmar = computed(() => {
    const r = this.reserva();
    return r !== null && puedeTransicionar(r.status, 'CONFIRMED');
  });

  protected readonly puedeCheckIn = computed(() => {
    const r = this.reserva();
    return r !== null && puedeTransicionar(r.status, 'CHECKED_IN');
  });

  protected readonly puedeCheckOut = computed(() => {
    const r = this.reserva();
    return r !== null && puedeTransicionar(r.status, 'CHECKED_OUT');
  });

  protected readonly puedeCancelar = computed(() => {
    const r = this.reserva();
    return r !== null && puedeTransicionar(r.status, 'CANCELLED');
  });

  protected readonly puedeEditar = computed(() => {
    const r = this.reserva();
    return r !== null && (r.status === 'PENDING' || r.status === 'CONFIRMED');
  });

  protected readonly puedeModificarServicios = computed(() => {
    const r = this.reserva();
    return r !== null && r.status !== 'CANCELLED' && r.status !== 'CHECKED_OUT';
  });

  protected readonly tienePagosActivos = computed(() => {
    const r = this.reserva();
    if (!r) {
      return false;
    }
    const enLista = (r.payments ?? []).some((p) => p.status === 'ACTIVE');
    return enLista || Number(r.paid_amount) > 0;
  });

  protected readonly checkoutBloqueadoPorSaldo = computed(() => {
    const r = this.reserva();
    return r !== null && this.puedeCheckOut() && Number(r.balance) > 0;
  });

  protected readonly serviciosActivos = computed(() =>
    this.catalogoServicios().filter((s) => s.status === 'ACTIVE' && s.id !== undefined)
  );

  protected readonly desgloseNoches = computed<FilaDesgloseDetalle[]>(() =>
    construirDesgloseNoches(this.quote(), this.seasons())
  );

  protected readonly resumenTemporadas = computed(() => {
    const filas = this.desgloseNoches();
    if (filas.length === 0) {
      return 'Según tarifa vigente';
    }
    const conteos = new Map<string, number>();
    for (const fila of filas) {
      conteos.set(fila.seasonName, (conteos.get(fila.seasonName) ?? 0) + 1);
    }
    return Array.from(conteos.entries())
      .map(([nombre, n]) => `${nombre} (${n} n.)`)
      .join(' + ');
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      if (!Number.isInteger(id) || id <= 0) {
        this.error.set('El identificador de la reserva no es válido.');
        this.cargando.set(false);
        return;
      }
      this.reservationId.set(id);
      this.accionInicialProcesada = false;
      this.cargarDetalle();
    });
  }

  protected cargarDetalle(): void {
    const id = this.reservationId();
    if (!id) {
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    forkJoin({
      reservation: this.reservationService.getById(id),
      seasons: this.seasonService.getAll().pipe(catchError(() => of([] as SeasonResponseI[]))),
      services: this.serviceService.getAll().pipe(catchError(() => of([] as ServiceResponseI[])))
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ reservation, seasons, services }) => {
          this.reserva.set(reservation);
          this.seasons.set(seasons);
          this.catalogoServicios.set(services);
          this.cargarCotizacion(reservation);
          this.cargando.set(false);
          this.procesarAccionQuery(reservation);
        },
        error: (err: unknown) => {
          const { mensaje } = extraerErrorApi(err, 'No fue posible cargar la ficha de la reserva.');
          this.error.set(mensaje);
          this.cargando.set(false);
        }
      });
  }

  private cargarCotizacion(reservation: ReservationResponseI): void {
    this.errorQuote.set(null);
    this.reservationService
      .quote({
        room_id: reservation.room_id,
        start_date: reservation.start_date,
        end_date: reservation.end_date,
        number_of_guests: reservation.number_of_guests,
        exclude_id: reservation.id
      })
      .pipe(
        catchError((err: unknown) => {
          const { mensaje } = extraerErrorApi(err, 'No fue posible obtener el desglose por noche.');
          this.errorQuote.set(mensaje);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((cotizacion) => {
        this.quote.set(cotizacion);
      });
  }

  private procesarAccionQuery(reservation: ReservationResponseI): void {
    if (this.accionInicialProcesada) {
      return;
    }
    this.accionInicialProcesada = true;

    const accion = this.route.snapshot.queryParamMap.get('accion');
    if (!accion) {
      return;
    }

    if (accion === 'cobrar') {
      if (reservation.status === 'CANCELLED') {
        this.messageService.add({
          severity: 'warn',
          summary: 'Reserva cancelada',
          detail: 'No se pueden registrar pagos en una reserva cancelada.'
        });
        return;
      }
      if (Number(reservation.balance) <= 0) {
        this.messageService.add({
          severity: 'info',
          summary: 'Sin saldo pendiente',
          detail: 'Esta reserva ya está pagada en su totalidad.'
        });
        return;
      }
      this.abrirDialogoPago();
      return;
    }

    if (accion === 'check-in' && puedeTransicionar(reservation.status, 'CHECKED_IN')) {
      this.confirmarCheckIn();
      return;
    }

    if (accion === 'check-out' && puedeTransicionar(reservation.status, 'CHECKED_OUT')) {
      if (Number(reservation.balance) > 0) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Saldo pendiente',
          detail: 'Debes cobrar el saldo pendiente antes de realizar el check-out.'
        });
        return;
      }
      this.confirmarCheckOut();
    }
  }

  protected confirmarReserva(): void {
    const r = this.reserva();
    if (!r || !this.puedeConfirmar()) {
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirmar reserva',
      message: `¿Confirmar la reserva ${numeroReservaTexto(r.id)} de ${nombreHuesped(r)}?`,
      icon: 'pi pi-check-circle',
      acceptLabel: 'Confirmar',
      rejectLabel: 'Volver',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.procesandoAccion.set(true);
        this.reservationService
          .confirm(r.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.procesandoAccion.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Reserva confirmada',
                detail: `${numeroReservaTexto(r.id)} pasó a estado Confirmada.`
              });
              this.cargarDetalle();
            },
            error: (err: unknown) => this.mostrarErrorAccion(err, 'No se pudo confirmar la reserva.')
          });
      }
    });
  }

  protected confirmarCheckIn(): void {
    const r = this.reserva();
    if (!r || !this.puedeCheckIn()) {
      return;
    }

    this.confirmationService.confirm({
      header: 'Registrar check-in',
      message: `¿Registrar la entrada de ${nombreHuesped(r)} en la habitación ${r.room?.number ?? r.room_id}?`,
      icon: 'pi pi-sign-in',
      acceptLabel: 'Hacer check-in',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.procesandoAccion.set(true);
        this.reservationService
          .checkIn(r.id, {})
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.procesandoAccion.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Check-in registrado',
                detail: `${nombreHuesped(r)} ya figura en casa.`
              });
              this.cargarDetalle();
            },
            error: (err: unknown) => this.mostrarErrorAccion(err, 'No se pudo registrar el check-in.')
          });
      }
    });
  }

  protected confirmarCheckOut(): void {
    const r = this.reserva();
    if (!r || !this.puedeCheckOut() || Number(r.balance) > 0) {
      return;
    }

    this.confirmationService.confirm({
      header: 'Registrar check-out',
      message: `¿Cerrar la estancia y registrar la salida de ${nombreHuesped(r)}?`,
      icon: 'pi pi-sign-out',
      acceptLabel: 'Hacer check-out',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.procesandoAccion.set(true);
        this.reservationService
          .checkOut(r.id, {})
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.procesandoAccion.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Check-out registrado',
                detail: `Salida completada para ${numeroReservaTexto(r.id)}.`
              });
              this.cargarDetalle();
            },
            error: (err: unknown) => this.mostrarErrorAccion(err, 'No se pudo registrar el check-out.')
          });
      }
    });
  }

  protected confirmarCancelacion(): void {
    const r = this.reserva();
    if (!r || !this.puedeCancelar() || this.tienePagosActivos()) {
      return;
    }

    this.confirmationService.confirm({
      header: 'Cancelar reserva',
      message: `¿Cancelar la reserva ${numeroReservaTexto(r.id)}? La habitación quedará libre en esas fechas.`,
      icon: 'pi pi-times-circle',
      acceptLabel: 'Cancelar reserva',
      rejectLabel: 'Volver',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.procesandoAccion.set(true);
        this.reservationService
          .cancel(r.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.procesandoAccion.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Reserva cancelada',
                detail: `${numeroReservaTexto(r.id)} fue cancelada.`
              });
              this.cargarDetalle();
            },
            error: (err: unknown) => this.mostrarErrorAccion(err, 'No se pudo cancelar la reserva.')
          });
      }
    });
  }

  protected abrirDialogoPago(): void {
    const r = this.reserva();
    if (!r || r.status === 'CANCELLED' || Number(r.balance) <= 0) {
      return;
    }

    this.formPago.reset({
      amount: Number(r.balance),
      method: 'CASH',
      reference: ''
    });
    this.errorPagoGeneral.set(null);
    this.erroresPagoCampos.set({});
    this.dialogoPagoVisible.set(true);
  }

  protected cerrarDialogoPago(): void {
    this.dialogoPagoVisible.set(false);
  }

  protected registrarPago(): void {
    const r = this.reserva();
    if (!r) {
      return;
    }

    this.errorPagoGeneral.set(null);
    this.erroresPagoCampos.set({});

    const raw = this.formPago.getRawValue();
    const monto = Number(raw.amount);

    if (!Number.isFinite(monto) || monto <= 0) {
      this.erroresPagoCampos.set({ amount: 'El monto debe ser mayor a 0.' });
      this.formPago.markAllAsTouched();
      return;
    }

    const payload: PaymentI = {
      reservation_id: r.id,
      amount: monto,
      method: raw.method,
      ...(raw.reference.trim() ? { reference: raw.reference.trim() } : {})
    };

    this.registrandoPago.set(true);
    this.paymentService
      .create(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.registrandoPago.set(false);
          this.dialogoPagoVisible.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Pago registrado',
            detail: `Se registró el pago en ${numeroReservaTexto(r.id)}.`
          });
          this.cargarDetalle();
        },
        error: (err: unknown) => {
          this.registrandoPago.set(false);
          const { mensaje, campos } = extraerErrorApi(err, 'No fue posible registrar el pago.');
          if (err instanceof HttpErrorResponse && err.status === 409 && !campos['amount']) {
            this.erroresPagoCampos.set({ ...campos, amount: mensaje });
            return;
          }
          if (Object.keys(campos).length > 0) {
            this.erroresPagoCampos.set(campos);
          } else {
            this.errorPagoGeneral.set(mensaje);
          }
        }
      });
  }

  protected confirmarAnulacionPago(pago: PaymentResponseI): void {
    if (pago.status !== 'ACTIVE') {
      return;
    }

    this.confirmationService.confirm({
      header: 'Anular pago',
      message: `¿Anular el pago #${pago.id} (${this.etiquetaMetodoPago(pago.method)})? El saldo pendiente volverá a subir.`,
      icon: 'pi pi-ban',
      acceptLabel: 'Anular pago',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.procesandoAccion.set(true);
        this.paymentService
          .void(pago.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.procesandoAccion.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Pago anulado',
                detail: `El pago #${pago.id} fue anulado.`
              });
              this.cargarDetalle();
            },
            error: (err: unknown) => this.mostrarErrorAccion(err, 'No se pudo anular el pago.')
          });
      }
    });
  }

  protected agregarServicio(): void {
    const r = this.reserva();
    if (!r || !this.puedeModificarServicios()) {
      return;
    }

    this.errorServicio.set(null);
    if (this.formServicio.invalid) {
      this.formServicio.markAllAsTouched();
      this.errorServicio.set('Selecciona un servicio y una cantidad válida (mínimo 1).');
      return;
    }

    const { service_id, quantity } = this.formServicio.getRawValue();
    this.agregandoServicio.set(true);

    this.reservationServiceApi
      .addServiceToReservation(r.id, Number(service_id), Number(quantity))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.agregandoServicio.set(false);
          this.formServicio.reset({ service_id: 0, quantity: 1 });
          this.messageService.add({
            severity: 'success',
            summary: 'Servicio agregado',
            detail: 'Se añadió el consumo a la reserva.'
          });
          this.cargarDetalle();
        },
        error: (err: unknown) => {
          this.agregandoServicio.set(false);
          const { mensaje } = extraerErrorApi(err, 'No se pudo agregar el servicio.');
          this.errorServicio.set(mensaje);
        }
      });
  }

  protected confirmarQuitarServicio(item: ReservationServiceResponseI): void {
    const r = this.reserva();
    if (!r || !this.puedeModificarServicios()) {
      return;
    }

    const nombre = item.service?.name ?? `Servicio #${item.service_id}`;
    this.confirmationService.confirm({
      header: 'Quitar servicio',
      message: `¿Quitar "${nombre}" (× ${item.quantity}) de esta reserva?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Quitar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.procesandoAccion.set(true);
        this.reservationServiceApi
          .removeServiceFromReservation(r.id, item.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.procesandoAccion.set(false);
              this.messageService.add({
                severity: 'success',
                summary: 'Servicio quitado',
                detail: `${nombre} fue retirado de la reserva.`
              });
              this.cargarDetalle();
            },
            error: (err: unknown) => this.mostrarErrorAccion(err, 'No se pudo quitar el servicio.')
          });
      }
    });
  }

  protected etiquetaMetodoPago(method: PaymentMethod): string {
    return ETIQUETAS_METODO_PAGO[method] ?? method;
  }

  private mostrarErrorAccion(err: unknown, respaldo: string): void {
    this.procesandoAccion.set(false);
    const { mensaje } = extraerErrorApi(err, respaldo);
    this.messageService.add({
      severity: 'error',
      summary: 'No se pudo completar',
      detail: mensaje
    });
  }
}
