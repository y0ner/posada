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
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { Subscription, catchError, forkJoin, of } from 'rxjs';
import { formatDateOnly } from '../../core/utils/fecha';
import { PaymentMethod } from '../../models/Payment';
import { ReservationResponseI } from '../../models/Reservation';
import { HotelContextService } from '../../services/hotel-context.service';
import {
  DatoResumen,
  DineroPipe,
  FechaCortaPipe,
  UiCampo,
  UiEncabezadoPagina,
  UiInsignia,
  UiPanel,
  UiVacio
} from '../../ui';
import { FacturacionApi, PaymentDetalleApi } from './facturacion.api';
import {
  EstadoPagoFiltro,
  MetodoPagoFiltro,
  PagoTablaFila,
  PeriodoFiltro,
  calcularRangoPeriodo,
  calcularSaldoPorCobrar,
  calcularTotalesPorMetodo,
  construirFilasPagos,
  filtrarPagos,
  filtrarReservasConSaldo,
  obtenerCuentasPorCobrar
} from './facturacion.helpers';

interface ErrorApiPago {
  error?: string;
  fields?: Record<string, string>;
}

const OPCIONES_METODO: ReadonlyArray<{ valor: MetodoPagoFiltro; etiqueta: string }> = [
  { valor: 'ALL', etiqueta: 'Todos' },
  { valor: 'TRANSFER', etiqueta: 'Transferencia' },
  { valor: 'CARD', etiqueta: 'Tarjeta' },
  { valor: 'CASH', etiqueta: 'Efectivo' }
];

const OPCIONES_ESTADO: ReadonlyArray<{ valor: EstadoPagoFiltro; etiqueta: string }> = [
  { valor: 'ALL', etiqueta: 'Todos' },
  { valor: 'ACTIVE', etiqueta: 'Activos' },
  { valor: 'CANCELLED', etiqueta: 'Anulados' }
];

const LIMITE_CUENTAS_POR_COBRAR = 10;

/**
 * Módulo de Facturación: resumen de ingresos por método, historial de pagos con anulación,
 * cuentas por cobrar y registro rápido de cobros.
 */
@Component({
  selector: 'app-facturacion-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    Dialog,
    UiEncabezadoPagina,
    UiPanel,
    UiInsignia,
    UiCampo,
    UiVacio,
    DineroPipe,
    FechaCortaPipe
  ],
  templateUrl: './facturacion.page.html',
  styleUrl: './facturacion.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FacturacionPage implements OnInit {
  private readonly api = inject(FacturacionApi);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dineroPipe = new DineroPipe();
  private readonly fechaCortaPipe = new FechaCortaPipe();

  protected readonly opcionesMetodo = OPCIONES_METODO;
  protected readonly opcionesEstado = OPCIONES_ESTADO;

  private readonly rangoMesActual = calcularRangoPeriodo('este_mes');
  private readonly rangoMesAnterior = calcularRangoPeriodo('mes_anterior');
  protected readonly etiquetaMesActual = this.rangoMesActual.etiqueta;
  protected readonly etiquetaMesAnterior = this.rangoMesAnterior.etiqueta;

  protected readonly periodoSeleccionado = signal<PeriodoFiltro>('este_mes');
  protected readonly rangoDesde = signal<string>(this.rangoMesActual.from);
  protected readonly rangoHasta = signal<string>(formatDateOnly(new Date()));
  protected readonly rangoAplicado = signal<{ from: string; to: string }>({
    from: this.rangoMesActual.from,
    to: this.rangoMesActual.to
  });
  protected readonly errorRangoFechas = signal<string | null>(null);

  protected readonly filtroMetodo = signal<MetodoPagoFiltro>('ALL');
  protected readonly filtroEstado = signal<EstadoPagoFiltro>('ALL');
  protected readonly mostrarTodasCuentas = signal(false);

  protected readonly cargando = signal(true);
  protected readonly datosCargados = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly anulandoId = signal<number | null>(null);

  protected readonly pagosPeriodo = signal<PaymentDetalleApi[]>([]);
  protected readonly reservasActivas = signal<ReservationResponseI[]>([]);
  protected readonly reservasCanceladas = signal<ReservationResponseI[]>([]);

  private cargaSub?: Subscription;
  private canceladasSub?: Subscription;

  protected readonly dialogoPagoAbierto = signal(false);
  protected readonly guardandoPago = signal(false);
  protected readonly busquedaReserva = signal('');
  protected readonly errorServidorReserva = signal<string | null>(null);
  protected readonly errorServidorMetodo = signal<string | null>(null);
  protected readonly errorServidorMonto = signal<string | null>(null);
  protected readonly errorServidorReferencia = signal<string | null>(null);
  protected readonly errorGeneralDialogo = signal<string | null>(null);

  protected readonly pagoForm = this.fb.group({
    reservation_id: this.fb.control<number | null>(null, [Validators.required]),
    method: this.fb.nonNullable.control<PaymentMethod>('TRANSFER', [Validators.required]),
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    reference: this.fb.nonNullable.control<string>('')
  });

  private readonly reservasPorId = computed(() => {
    const mapa = new Map<number, ReservationResponseI>();
    for (const r of this.reservasCanceladas()) {
      mapa.set(r.id, r);
    }
    for (const r of this.reservasActivas()) {
      mapa.set(r.id, r);
    }
    return mapa;
  });

  protected readonly totalesPeriodo = computed(() =>
    calcularTotalesPorMetodo(this.pagosPeriodo())
  );

  protected readonly cuentasPorCobrar = computed(() =>
    obtenerCuentasPorCobrar(this.reservasActivas())
  );

  protected readonly cuentasPorCobrarVisibles = computed(() => {
    const cuentas = this.cuentasPorCobrar();
    return this.mostrarTodasCuentas() ? cuentas : cuentas.slice(0, LIMITE_CUENTAS_POR_COBRAR);
  });

  protected readonly hayMasCuentasPorCobrar = computed(
    () => this.cuentasPorCobrar().length > LIMITE_CUENTAS_POR_COBRAR
  );

  protected readonly totalCuentasPorCobrar = computed(() =>
    calcularSaldoPorCobrar(this.reservasActivas())
  );

  protected readonly reservasConSaldo = computed(() => this.cuentasPorCobrar());

  protected readonly reservasFiltradasDialogo = computed(() =>
    filtrarReservasConSaldo(this.reservasActivas(), this.busquedaReserva())
  );

  protected readonly reservaSeleccionadaDialogo = computed<ReservationResponseI | null>(() => {
    const id = this.pagoForm.controls.reservation_id.value;
    if (!id) {
      return null;
    }
    return this.reservasConSaldo().find((r) => r.id === id) ?? null;
  });

  private readonly pagosFiltrados = computed(() =>
    filtrarPagos(this.pagosPeriodo(), this.filtroMetodo(), this.filtroEstado())
  );

  protected readonly filasPagosVisibles = computed(() =>
    construirFilasPagos(this.pagosFiltrados(), this.reservasPorId())
  );

  protected readonly totalesVisibles = computed(() =>
    calcularTotalesPorMetodo(this.pagosFiltrados())
  );

  protected readonly etiquetaPeriodoActual = computed(() => {
    const periodo = this.periodoSeleccionado();
    if (periodo === 'este_mes') {
      return this.etiquetaMesActual;
    }
    if (periodo === 'mes_anterior') {
      return this.etiquetaMesAnterior;
    }
    const rango = this.rangoAplicado();
    return `${this.fechaCortaPipe.transform(rango.from)} a ${this.fechaCortaPipe.transform(rango.to)}`;
  });

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    const totales = this.totalesPeriodo();
    return [
      { valor: this.dineroPipe.transform(totales.total), etiqueta: 'ingresos del periodo' },
      { valor: this.dineroPipe.transform(totales.CASH), etiqueta: 'efectivo' },
      { valor: this.dineroPipe.transform(totales.CARD), etiqueta: 'tarjeta' },
      { valor: this.dineroPipe.transform(totales.TRANSFER), etiqueta: 'transferencia' },
      {
        valor: this.dineroPipe.transform(this.totalCuentasPorCobrar()),
        etiqueta: 'por cobrar'
      }
    ];
  });

  protected readonly errorReserva = computed(() => {
    const servidor = this.errorServidorReserva();
    if (servidor) {
      return servidor;
    }
    const control = this.pagoForm.controls.reservation_id;
    if (!control.touched || control.valid) {
      return null;
    }
    return 'Selecciona una reserva con saldo pendiente.';
  });

  protected readonly errorMetodo = computed(() => {
    const servidor = this.errorServidorMetodo();
    if (servidor) {
      return servidor;
    }
    const control = this.pagoForm.controls.method;
    if (!control.touched || control.valid) {
      return null;
    }
    return 'Selecciona un método de pago.';
  });

  protected readonly errorMonto = computed(() => {
    const servidor = this.errorServidorMonto();
    if (servidor) {
      return servidor;
    }
    const control = this.pagoForm.controls.amount;
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Ingresa el monto a recibir.';
    }
    return 'El monto debe ser mayor a 0.';
  });

  protected readonly errorReferencia = computed(() => this.errorServidorReferencia());

  constructor() {
    this.pagoForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.limpiarErroresDialogo();
    });
  }

  ngOnInit(): void {
    let hotelAnterior = this.hotelContextService.getCurrentHotelId();
    this.hotelContextService
      .getCurrentHotel$()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((hotelId) => {
        if (hotelId !== hotelAnterior) {
          hotelAnterior = hotelId;
          this.mostrarTodasCuentas.set(false);
          this.cargarDatos();
        }
      });

    this.cargarDatos();
  }

  protected cargarDatos(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    const { from, to } = this.rangoAplicado();

    this.cargaSub?.unsubscribe();
    this.canceladasSub?.unsubscribe();
    this.cargaSub = forkJoin({
      pagos: this.api.listarPagos({ from, to }),
      reservas: this.api.listarReservas()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ pagos, reservas }) => {
          this.pagosPeriodo.set(pagos);
          this.reservasActivas.set(reservas);
          this.cargando.set(false);
          this.datosCargados.set(true);

          const idsActivas = new Set(reservas.map((r) => r.id));
          const hayPagosDeCanceladas = pagos.some((p) => !idsActivas.has(p.reservation_id));
          if (hayPagosDeCanceladas) {
            this.cargarReservasCanceladas();
          } else {
            this.reservasCanceladas.set([]);
          }
        },
        error: (err: unknown) => {
          this.cargando.set(false);
          this.errorCarga.set(this.extraerMensajeError(err, 'No se pudo cargar la facturación.'));
        }
      });
  }

  private cargarReservasCanceladas(): void {
    this.canceladasSub?.unsubscribe();
    this.canceladasSub = this.api
      .listarReservas('CANCELLED')
      .pipe(
        catchError(() => of([] as ReservationResponseI[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((canceladas) => {
        this.reservasCanceladas.set(canceladas);
      });
  }

  protected cambiarPeriodo(periodo: PeriodoFiltro): void {
    this.periodoSeleccionado.set(periodo);
    this.errorRangoFechas.set(null);

    if (periodo === 'este_mes') {
      const rango = calcularRangoPeriodo('este_mes');
      this.rangoAplicado.set({ from: rango.from, to: rango.to });
      this.cargarDatos();
    } else if (periodo === 'mes_anterior') {
      const rango = calcularRangoPeriodo('mes_anterior');
      this.rangoAplicado.set({ from: rango.from, to: rango.to });
      this.cargarDatos();
    }
  }

  protected aplicarRangoPersonalizado(): void {
    const desde = this.rangoDesde();
    const hasta = this.rangoHasta();
    if (!desde || !hasta) {
      this.errorRangoFechas.set('Selecciona las dos fechas del rango.');
      return;
    }
    if (hasta < desde) {
      this.errorRangoFechas.set('La fecha final debe ser igual o posterior a la inicial.');
      return;
    }
    this.errorRangoFechas.set(null);
    this.rangoAplicado.set({ from: desde, to: hasta });
    this.cargarDatos();
  }

  protected abrirDialogoPago(): void {
    this.limpiarErroresDialogo();
    this.busquedaReserva.set('');
    const primera = this.reservasConSaldo()[0] ?? null;

    this.pagoForm.reset({
      reservation_id: primera?.id ?? null,
      method: 'TRANSFER',
      amount: primera ? Number(primera.balance) : null,
      reference: ''
    });
    this.pagoForm.markAsPristine();
    this.pagoForm.markAsUntouched();
    this.dialogoPagoAbierto.set(true);
  }

  protected cerrarDialogoPago(): void {
    this.dialogoPagoAbierto.set(false);
    this.limpiarErroresDialogo();
  }

  protected alCambiarVisibilidadDialogo(visible: boolean): void {
    if (!visible) {
      this.cerrarDialogoPago();
    } else {
      this.dialogoPagoAbierto.set(true);
    }
  }

  protected actualizarBusquedaReserva(termino: string): void {
    this.busquedaReserva.set(termino);
    const filtradas = this.reservasFiltradasDialogo();
    const actualId = this.pagoForm.controls.reservation_id.value;
    const sigueVisible = filtradas.some((r) => r.id === actualId);

    if (!sigueVisible) {
      const nueva = filtradas[0] ?? null;
      this.pagoForm.patchValue({
        reservation_id: nueva?.id ?? null,
        amount: nueva ? Number(nueva.balance) : null
      });
    }
  }

  protected alCambiarReservaSeleccionada(): void {
    const seleccionada = this.reservaSeleccionadaDialogo();
    if (seleccionada) {
      this.pagoForm.patchValue({
        amount: Number(seleccionada.balance)
      });
    }
  }

  protected submitPago(): void {
    this.limpiarErroresDialogo();
    if (this.pagoForm.invalid) {
      this.pagoForm.markAllAsTouched();
      return;
    }

    const raw = this.pagoForm.getRawValue();
    if (raw.reservation_id === null || raw.amount === null) {
      this.pagoForm.markAllAsTouched();
      return;
    }

    this.guardandoPago.set(true);
    const referenciaLimpia = raw.reference.trim();

    this.api
      .registrarPago({
        reservation_id: Number(raw.reservation_id),
        amount: Number(raw.amount),
        method: raw.method,
        ...(referenciaLimpia ? { reference: referenciaLimpia } : {})
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pagoCreado) => {
          this.guardandoPago.set(false);
          this.dialogoPagoAbierto.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Pago registrado',
            detail: `Se registró el pago de ${this.dineroPipe.transform(pagoCreado.amount)} para la reserva #R-${pagoCreado.reservation_id}.`
          });
          this.cargarDatos();
        },
        error: (err: unknown) => {
          this.guardandoPago.set(false);
          this.aplicarErrorPago(err);
        }
      });
  }

  protected confirmarAnularPago(fila: PagoTablaFila): void {
    const montoTexto = this.dineroPipe.transform(fila.pago.amount);
    this.confirmationService.confirm({
      header: 'Anular pago',
      message: `¿Seguro que deseas anular el pago de ${montoTexto} de la reserva #R-${fila.reservaId}? El saldo pendiente de la reserva volverá a subir.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, anular',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.ejecutarAnularPago(fila.pago.id);
      }
    });
  }

  protected alternarMostrarTodasCuentas(): void {
    this.mostrarTodasCuentas.update((abierto) => !abierto);
  }

  protected nombreHuesped(reserva: ReservationResponseI): string {
    if (!reserva.client) {
      return 'Huésped no disponible';
    }
    return `${reserva.client.first_name} ${reserva.client.last_name}`.trim();
  }

  private ejecutarAnularPago(id: number): void {
    this.anulandoId.set(id);
    this.api
      .anularPago(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.anulandoId.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Pago anulado',
            detail: 'El pago fue anulado y el saldo de la reserva se actualizó.'
          });
          this.cargarDatos();
        },
        error: (err: unknown) => {
          this.anulandoId.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo anular el pago',
            detail: this.extraerMensajeError(err, 'No fue posible anular el pago.')
          });
        }
      });
  }

  private limpiarErroresDialogo(): void {
    this.errorServidorReserva.set(null);
    this.errorServidorMetodo.set(null);
    this.errorServidorMonto.set(null);
    this.errorServidorReferencia.set(null);
    this.errorGeneralDialogo.set(null);
  }

  private aplicarErrorPago(err: unknown): void {
    if (!(err instanceof HttpErrorResponse)) {
      this.errorGeneralDialogo.set('No fue posible registrar el pago.');
      return;
    }

    const cuerpo = (err.error ?? null) as ErrorApiPago | null;
    const campos = cuerpo?.fields;

    if (campos) {
      if (campos['reservation_id']) {
        this.errorServidorReserva.set(campos['reservation_id']);
      }
      if (campos['method']) {
        this.errorServidorMetodo.set(campos['method']);
      }
      if (campos['amount']) {
        this.errorServidorMonto.set(campos['amount']);
      }
      if (campos['reference']) {
        this.errorServidorReferencia.set(campos['reference']);
      }
    }

    if (err.status === 409) {
      const mensajeConflicto =
        cuerpo?.error || 'El monto supera el saldo pendiente de la reserva.';
      if (mensajeConflicto.toLowerCase().includes('cancelada')) {
        this.errorGeneralDialogo.set(mensajeConflicto);
      } else {
        this.errorServidorMonto.set(mensajeConflicto);
      }
      return;
    }

    if (!campos || Object.keys(campos).length === 0) {
      this.errorGeneralDialogo.set(
        this.extraerMensajeError(err, 'No fue posible registrar el pago.')
      );
    }
  }

  private extraerMensajeError(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'No se pudo conectar con el servidor.';
      }
      const cuerpo = (err.error ?? null) as ErrorApiPago | null;
      if (cuerpo?.error) {
        return cuerpo.error;
      }
    }
    return respaldo;
  }
}
