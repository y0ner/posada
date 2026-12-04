import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { formatDateOnly } from '../../core/utils/fecha';
import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import { AuthService } from '../../services/auth.service';
import { HotelContextService } from '../../services/hotel-context.service';

export interface DatosClientePayload {
  first_name: string;
  last_name: string;
  document: string;
  phone: string | null;
  email: string | null;
  nationality: string | null;
  hotel_id?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface ErrorApiHuesped {
  error?: string;
  fields?: Record<string, string>;
}

/**
 * Extrae el mensaje legible de un error HTTP devuelto por la API.
 */
export function mensajeErrorHttp(err: unknown, respaldo: string): string {
  if (!(err instanceof HttpErrorResponse)) {
    return respaldo;
  }
  if (err.status === 0) {
    return 'No se pudo conectar con el servidor.';
  }
  const cuerpo = (err.error ?? null) as ErrorApiHuesped | null;
  return cuerpo?.error || respaldo;
}

/**
 * Cliente HTTP local para el módulo de Huéspedes.
 * Respeta el hotel activo del contexto cuando el usuario es administrador.
 */
@Injectable({
  providedIn: 'root'
})
export class HuespedesApiService {
  private readonly http = inject(HttpClient);
  private readonly hotelContext = inject(HotelContextService);
  private readonly authService = inject(AuthService);
  private readonly clientsUrl = `${environment.apiUrl}/clients`;
  private readonly reservationsUrl = `${environment.apiUrl}/reservations`;

  listarClientes(q?: string): Observable<ClientResponseI[]> {
    let params = this.hotelContext.appendHotelParam(new HttpParams());
    const termino = q?.trim();
    if (termino) {
      params = params.set('q', termino);
    }
    return this.http.get<ClientResponseI[]>(this.clientsUrl, { params });
  }

  obtenerCliente(id: number): Observable<ClientResponseI> {
    return this.http.get<ClientResponseI>(`${this.clientsUrl}/${id}`);
  }

  crearCliente(datos: DatosClientePayload): Observable<ClientResponseI> {
    const payload: DatosClientePayload = { ...datos };
    if (this.authService.hasRole('admin')) {
      const hotelId = this.hotelContext.getCurrentHotelId();
      if (hotelId !== null && payload.hotel_id === undefined) {
        payload.hotel_id = hotelId;
      }
    }
    return this.http.post<ClientResponseI>(this.clientsUrl, payload);
  }

  actualizarCliente(
    id: number,
    datos: Partial<DatosClientePayload>
  ): Observable<ClientResponseI> {
    return this.http.patch<ClientResponseI>(`${this.clientsUrl}/${id}`, datos);
  }

  desactivarCliente(id: number): Observable<void> {
    return this.http.delete<void>(`${this.clientsUrl}/${id}`);
  }

  listarReservasHotel(): Observable<ReservationResponseI[]> {
    const params = this.hotelContext.appendHotelParam(new HttpParams());
    return this.http.get<ReservationResponseI[]>(this.reservationsUrl, { params });
  }

  /**
   * Obtiene todas las reservas de un huésped, incluidas las canceladas,
   * combinando el listado general (que excluye CANCELLED) con ?status=CANCELLED.
   */
  listarReservasCliente(clientId: number): Observable<ReservationResponseI[]> {
    const baseParams = this.hotelContext
      .appendHotelParam(new HttpParams())
      .set('client_id', clientId.toString());

    const activas$ = this.http.get<ReservationResponseI[]>(this.reservationsUrl, {
      params: baseParams
    });
    const canceladas$ = this.http.get<ReservationResponseI[]>(this.reservationsUrl, {
      params: baseParams.set('status', 'CANCELLED')
    });

    return forkJoin([activas$, canceladas$]).pipe(
      map(([activas, canceladas]) => {
        const porId = new Map<number, ReservationResponseI>();
        for (const reserva of activas) {
          porId.set(reserva.id, reserva);
        }
        for (const reserva of canceladas) {
          porId.set(reserva.id, reserva);
        }
        return Array.from(porId.values()).sort((a, b) => {
          const fechaA = formatDateOnly(a.start_date);
          const fechaB = formatDateOnly(b.start_date);
          if (fechaA !== fechaB) {
            return fechaB.localeCompare(fechaA);
          }
          return b.id - a.id;
        });
      })
    );
  }
}
