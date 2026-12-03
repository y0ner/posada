import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { formatDateOnly } from '../core/utils/fecha';
import { CheckinI, CheckinResponseI } from '../models/Checkin';
import { CheckoutI, CheckoutResponseI } from '../models/Checkout';
import {
  ReservationAvailabilityItemI,
  ReservationI,
  ReservationQuoteResponseI,
  ReservationResponseI,
  ReservationStatus,
  ReservationUpdateI
} from '../models/Reservation';
import { HotelContextService } from './hotel-context.service';

export interface ReservationFilterI {
  hotel_id?: number;
  status?: ReservationStatus;
  from?: string | Date;
  to?: string | Date;
  client_id?: number;
  room_id?: number;
}

export interface ReservationQuoteParamsI {
  room_id: number;
  start_date: string | Date;
  end_date: string | Date;
  number_of_guests: number;
  exclude_id?: number;
}

export interface ReservationAvailabilityParamsI {
  start_date: string | Date;
  end_date: string | Date;
  number_of_guests?: number;
  hotel_id?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ReservationService {
  private readonly baseUrl = `${environment.apiUrl}/reservations`;
  private ReservationSubject = new BehaviorSubject<ReservationResponseI[]>([]);
  public Reservation$ = this.ReservationSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: ReservationFilterI): Observable<ReservationResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.from) {
      params = params.set('from', formatDateOnly(filters.from));
    }
    if (filters?.to) {
      params = params.set('to', formatDateOnly(filters.to));
    }
    if (filters?.client_id !== undefined) {
      params = params.set('client_id', filters.client_id.toString());
    }
    if (filters?.room_id !== undefined) {
      params = params.set('room_id', filters.room_id.toString());
    }

    return this.http.get<ReservationResponseI[]>(this.baseUrl, { params }).pipe(
      tap((reservations) => this.ReservationSubject.next(reservations))
    );
  }

  getById(id: number): Observable<ReservationResponseI> {
    return this.http.get<ReservationResponseI>(`${this.baseUrl}/${id}`);
  }

  quote(query: ReservationQuoteParamsI): Observable<ReservationQuoteResponseI> {
    let params = new HttpParams()
      .set('room_id', query.room_id.toString())
      .set('start_date', formatDateOnly(query.start_date))
      .set('end_date', formatDateOnly(query.end_date))
      .set('number_of_guests', query.number_of_guests.toString());

    if (query.exclude_id !== undefined) {
      params = params.set('exclude_id', query.exclude_id.toString());
    }

    return this.http.get<ReservationQuoteResponseI>(`${this.baseUrl}/quote`, { params });
  }

  availability(query: ReservationAvailabilityParamsI): Observable<ReservationAvailabilityItemI[]> {
    let params = this.hotelContextService
      .appendHotelParam(new HttpParams(), query.hotel_id)
      .set('start_date', formatDateOnly(query.start_date))
      .set('end_date', formatDateOnly(query.end_date));

    if (query.number_of_guests !== undefined) {
      params = params.set('number_of_guests', query.number_of_guests.toString());
    }

    return this.http.get<ReservationAvailabilityItemI[]>(`${this.baseUrl}/availability`, { params });
  }

  create(data: ReservationI): Observable<ReservationResponseI> {
    const payload: ReservationI = {
      ...data,
      start_date: formatDateOnly(data.start_date),
      end_date: formatDateOnly(data.end_date)
    };
    return this.http.post<ReservationResponseI>(this.baseUrl, payload).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: ReservationUpdateI): Observable<ReservationResponseI> {
    const payload: ReservationUpdateI = {
      ...data,
      ...(data.start_date !== undefined ? { start_date: formatDateOnly(data.start_date) } : {}),
      ...(data.end_date !== undefined ? { end_date: formatDateOnly(data.end_date) } : {})
    };
    return this.http.patch<ReservationResponseI>(`${this.baseUrl}/${id}`, payload).pipe(
      tap(() => this.refresh())
    );
  }

  confirm(id: number): Observable<ReservationResponseI> {
    return this.http.post<ReservationResponseI>(`${this.baseUrl}/${id}/confirm`, {}).pipe(
      tap(() => this.refresh())
    );
  }

  cancel(id: number): Observable<ReservationResponseI> {
    return this.http.post<ReservationResponseI>(`${this.baseUrl}/${id}/cancel`, {}).pipe(
      tap(() => this.refresh())
    );
  }

  checkIn(id: number, data: CheckinI = {}): Observable<CheckinResponseI> {
    return this.http.post<CheckinResponseI>(`${this.baseUrl}/${id}/check-in`, data).pipe(
      tap(() => this.refresh())
    );
  }

  checkOut(id: number, data: CheckoutI = {}): Observable<CheckoutResponseI> {
    return this.http.post<CheckoutResponseI>(`${this.baseUrl}/${id}/check-out`, data).pipe(
      tap(() => this.refresh())
    );
  }

  refresh(): void {
    this.getAll().subscribe({ error: () => {} });
  }

  updateLocalData(reservations: ReservationResponseI[]): void {
    this.ReservationSubject.next(reservations);
  }
}
