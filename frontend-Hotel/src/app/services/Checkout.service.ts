import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { formatDateOnly } from '../core/utils/fecha';
import { CheckoutResponseI } from '../models/Checkout';
import { HotelContextService } from './hotel-context.service';

export interface CheckoutFilterI {
  hotel_id?: number;
  from?: string | Date;
  to?: string | Date;
}

@Injectable({
  providedIn: 'root'
})
export class CheckOutService {
  private readonly baseUrl = `${environment.apiUrl}/checkouts`;
  private CheckOutSubject = new BehaviorSubject<CheckoutResponseI[]>([]);
  public CheckOut$ = this.CheckOutSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: CheckoutFilterI): Observable<CheckoutResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.from) {
      params = params.set('from', formatDateOnly(filters.from));
    }
    if (filters?.to) {
      params = params.set('to', formatDateOnly(filters.to));
    }

    return this.http.get<CheckoutResponseI[]>(this.baseUrl, { params }).pipe(
      tap((checkouts) => this.CheckOutSubject.next(checkouts))
    );
  }

  updateLocalData(checkouts: CheckoutResponseI[]): void {
    this.CheckOutSubject.next(checkouts);
  }
}
