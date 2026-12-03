import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PaymentMethod } from '../../models/Payment';
import { PaymentStatus, ReservationStatus } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { HotelContextService } from '../../services/hotel-context.service';

export interface ReservaTableroResumen {
  id: number;
  room: {
    id: number;
    number: number;
    floor: number;
    roomtype: { name: string };
  };
  client: {
    id: number;
    first_name: string;
    last_name: string;
  };
  start_date: string;
  end_date: string;
  nights: number;
  number_of_guests: number;
  status: ReservationStatus;
  total_amount: number;
  balance: number;
  payment_status: PaymentStatus;
}

export interface IngresosTablero {
  month: number;
  previous_month: number;
  by_method: Record<PaymentMethod, number>;
}

export interface ProximoDiaTablero {
  date: string;
  arrivals: number;
  departures: number;
}

export interface AlertaTablero {
  type: 'DEPARTURE_WITH_BALANCE';
  reservation_id: number;
  room_number: string;
  guest: string;
  balance: number;
}

export interface RespuestaTablero {
  date: string;
  rooms_total: number;
  occupied: number;
  out_of_service: number;
  occupancy_rate: number;
  arrivals: ReservaTableroResumen[];
  departures: ReservaTableroResumen[];
  in_house: ReservaTableroResumen[];
  revenue: IngresosTablero;
  upcoming: ProximoDiaTablero[];
  alerts: AlertaTablero[];
}

/**
 * Cliente HTTP específico del tablero Hoy para consultar el resumen del día y las habitaciones activas.
 */
@Injectable({
  providedIn: 'root'
})
export class TableroApi {
  private readonly http = inject(HttpClient);
  private readonly hotelContext = inject(HotelContextService);

  obtenerTablero(fecha?: string): Observable<RespuestaTablero> {
    let params = this.hotelContext.appendHotelParam(new HttpParams());
    if (fecha) {
      params = params.set('date', fecha);
    }
    return this.http.get<RespuestaTablero>(`${environment.apiUrl}/dashboard`, { params });
  }

  obtenerHabitacionesActivas(): Observable<RoomResponseI[]> {
    const params = this.hotelContext
      .appendHotelParam(new HttpParams())
      .set('status', 'ACTIVE');
    return this.http.get<RoomResponseI[]>(`${environment.apiUrl}/rooms`, { params });
  }
}
