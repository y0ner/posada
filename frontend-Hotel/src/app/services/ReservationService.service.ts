import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ReservationServiceResponseI } from '../models/ReservationService';

@Injectable({
  providedIn: 'root'
})
export class ReservationServiceService {
  private readonly baseUrl = `${environment.apiUrl}/reservations`;

  constructor(private http: HttpClient) {}

  getServicesByReservation(reservationId: number): Observable<ReservationServiceResponseI[]> {
    return this.http.get<ReservationServiceResponseI[]>(
      `${this.baseUrl}/${reservationId}/services`
    );
  }

  addServiceToReservation(
    reservationId: number,
    service_id: number,
    quantity: number
  ): Observable<ReservationServiceResponseI> {
    return this.http.post<ReservationServiceResponseI>(
      `${this.baseUrl}/${reservationId}/services`,
      { service_id, quantity }
    );
  }

  removeServiceFromReservation(reservationId: number, itemId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${reservationId}/services/${itemId}`);
  }
}
