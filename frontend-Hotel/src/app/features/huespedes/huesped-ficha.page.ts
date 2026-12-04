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
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { catchError, forkJoin, of } from 'rxjs';
import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import {
  DatoResumen,
  DineroPipe,
  FechaCortaPipe,
  UiEncabezadoPagina,
  UiInsignia,
  UiPanel,
  UiVacio
} from '../../ui';
import { HuespedesApiService, mensajeErrorHttp } from './huespedes.api';
import {
  calcularResumenFinancieroHuesped,
  derivarEstadoHuesped,
  nombreCompletoHuesped
} from './huespedes.modelo';

/**
 * Ficha del huésped: datos de contacto, resumen financiero,
 * historial de estancias (incluidas las canceladas) y acción de desactivación.
 */
@Component({
  selector: 'app-huesped-ficha-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    UiEncabezadoPagina,
    UiPanel,
    UiInsignia,
    UiVacio,
    DineroPipe,
    FechaCortaPipe
  ],
  templateUrl: './huesped-ficha.page.html',
  styleUrl: './huesped-ficha.page.css'
})
export class HuespedFichaPage implements OnInit {
  private readonly api = inject(HuespedesApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dineroPipe = new DineroPipe();

  protected readonly cliente = signal<ClientResponseI | null>(null);
  protected readonly reservas = signal<ReservationResponseI[]>([]);
  protected readonly cargando = signal(true);
  protected readonly desactivando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorReservas = signal<string | null>(null);

  protected readonly nombreCompleto = computed(() => {
    const actual = this.cliente();
    return actual ? nombreCompletoHuesped(actual) : 'Ficha del huésped';
  });

  protected readonly estadoHuesped = computed(() => derivarEstadoHuesped(this.reservas()));

  protected readonly resumenFinanciero = computed(() =>
    calcularResumenFinancieroHuesped(this.reservas())
  );

  protected readonly resumenEncabezado = computed<DatoResumen[]>(() => {
    if (!this.cliente() || this.errorReservas()) {
      return [];
    }
    const fin = this.resumenFinanciero();
    return [
      {
        valor: fin.totalEstancias,
        etiqueta: fin.totalEstancias === 1 ? 'estancia activa' : 'estancias activas'
      },
      {
        valor: this.dineroPipe.transform(fin.totalEnEstancias),
        etiqueta: 'total en estancias'
      },
      {
        valor: this.dineroPipe.transform(fin.saldoPendiente),
        etiqueta: 'saldo pendiente'
      }
    ];
  });

  private clienteId: number | null = null;

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      if (!Number.isInteger(id) || id <= 0) {
        this.clienteId = null;
        this.cargando.set(false);
        this.error.set('El identificador del huésped es inválido.');
        return;
      }
      this.clienteId = id;
      this.cargarFicha();
    });
  }

  protected cargarFicha(): void {
    if (this.clienteId === null) {
      return;
    }
    const id = this.clienteId;
    this.cargando.set(true);
    this.error.set(null);
    this.errorReservas.set(null);

    forkJoin({
      cliente: this.api.obtenerCliente(id),
      reservas: this.api.listarReservasCliente(id).pipe(
        catchError((err: unknown) => {
          this.errorReservas.set(
            mensajeErrorHttp(err, 'No fue posible cargar el historial de estancias.')
          );
          return of([] as ReservationResponseI[]);
        })
      )
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ cliente, reservas }) => {
          this.cliente.set(cliente);
          this.reservas.set(reservas);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          this.cliente.set(null);
          this.error.set(mensajeErrorHttp(err, 'No fue posible cargar la ficha del huésped.'));
          this.cargando.set(false);
        }
      });
  }

  protected confirmarDesactivacion(): void {
    const actual = this.cliente();
    if (!actual?.id || this.desactivando()) {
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
      accept: () => this.desactivar(actual.id!)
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
          this.cargarFicha();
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
}
