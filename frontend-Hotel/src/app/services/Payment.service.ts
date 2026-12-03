import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { formatDateOnly } from '../core/utils/fecha';
import { PaymentI, PaymentResponseI } from '../models/Payment';
import { HotelContextService } from './hotel-context.service';

export interface PaymentFilterI {
  hotel_id?: number;
  reservation_id?: number;
  from?: string | Date;
  to?: string | Date;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private readonly baseUrl = `${environment.apiUrl}/payments`;
  private PaymentSubject = new BehaviorSubject<PaymentResponseI[]>([]);
  public Payment$ = this.PaymentSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: PaymentFilterI): Observable<PaymentResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.reservation_id !== undefined) {
      params = params.set('reservation_id', filters.reservation_id.toString());
    }
    if (filters?.from) {
      params = params.set('from', formatDateOnly(filters.from));
    }
    if (filters?.to) {
      params = params.set('to', formatDateOnly(filters.to));
    }

    return this.http.get<PaymentResponseI[]>(this.baseUrl, { params }).pipe(
      tap((payments) => this.PaymentSubject.next(payments))
    );
  }

  getById(id: number): Observable<PaymentResponseI> {
    return this.http.get<PaymentResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: PaymentI): Observable<PaymentResponseI> {
    return this.http.post<PaymentResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  void(id: number): Observable<PaymentResponseI> {
    return this.http.post<PaymentResponseI>(`${this.baseUrl}/${id}/void`, {}).pipe(
      tap(() => this.refresh())
    );
  }

  refresh(): void {
    this.getAll().subscribe({ error: () => {} });
  }

  updateLocalData(payments: PaymentResponseI[]): void {
    this.PaymentSubject.next(payments);
  }
}
