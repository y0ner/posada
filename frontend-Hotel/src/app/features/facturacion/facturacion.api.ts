import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { formatDateOnly } from '../../core/utils/fecha';
import { PaymentMethod, PaymentResponseI } from '../../models/Payment';
import { ReservationResponseI, ReservationStatus } from '../../models/Reservation';
import { HotelContextService } from '../../services/hotel-context.service';

export interface PaymentReservationSummaryApi {
  id: number;
  hotel_id: number;
  client_id: number;
  room_id: number;
  status: ReservationStatus;
}

export interface PaymentDetalleApi extends PaymentResponseI {
  reservation?: PaymentReservationSummaryApi;
}

export interface ListarPagosParams {
  hotel_id?: number;
  reservation_id?: number;
  from?: string | Date;
  to?: string | Date;
  status?: 'ACTIVE' | 'CANCELLED';
}

export interface RegistrarPagoPayload {
  reservation_id: number;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  payment_date?: string | Date;
}

/**
 * Cliente HTTP local del módulo de Facturación para consultar pagos, registrar cobros,
 * anular pagos y obtener reservas con saldo pendiente.
 */
@Injectable({
  providedIn: 'root'
})
export class FacturacionApi {
  private readonly http = inject(HttpClient);
  private readonly hotelContextService = inject(HotelContextService);

  private readonly paymentsUrl = `${environment.apiUrl}/payments`;
  private readonly reservationsUrl = `${environment.apiUrl}/reservations`;

  listarPagos(filtros?: ListarPagosParams): Observable<PaymentDetalleApi[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filtros?.hotel_id);
    if (filtros?.reservation_id !== undefined) {
      params = params.set('reservation_id', String(filtros.reservation_id));
    }
    if (filtros?.from) {
      params = params.set('from', formatDateOnly(filtros.from));
    }
    if (filtros?.to) {
      params = params.set('to', formatDateOnly(filtros.to));
    }
    if (filtros?.status) {
      params = params.set('status', filtros.status);
    }
    return this.http.get<PaymentDetalleApi[]>(this.paymentsUrl, { params });
  }

  registrarPago(payload: RegistrarPagoPayload): Observable<PaymentDetalleApi> {
    return this.http.post<PaymentDetalleApi>(this.paymentsUrl, payload);
  }

  anularPago(id: number): Observable<PaymentDetalleApi> {
    return this.http.post<PaymentDetalleApi>(`${this.paymentsUrl}/${id}/void`, {});
  }

  listarReservas(status?: ReservationStatus): Observable<ReservationResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams());
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<ReservationResponseI[]>(this.reservationsUrl, { params });
  }
}
