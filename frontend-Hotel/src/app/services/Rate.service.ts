import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { RateI, RateResponseI } from '../models/Rate';
import { HotelContextService } from './hotel-context.service';

export interface RateFilterI {
  hotel_id?: number;
  season_id?: number;
  roomtype_id?: number;
}

@Injectable({
  providedIn: 'root'
})
export class TarifaService {
  private readonly baseUrl = `${environment.apiUrl}/rates`;
  private RateSubject = new BehaviorSubject<RateResponseI[]>([]);
  public Rate$ = this.RateSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: RateFilterI): Observable<RateResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.season_id !== undefined) {
      params = params.set('season_id', filters.season_id.toString());
    }
    if (filters?.roomtype_id !== undefined) {
      params = params.set('roomtype_id', filters.roomtype_id.toString());
    }

    return this.http.get<RateResponseI[]>(this.baseUrl, { params }).pipe(
      tap((rates) => this.RateSubject.next(rates))
    );
  }

  getAllByHotel(hotelId?: number): Observable<RateResponseI[]> {
    return this.getAll({ hotel_id: hotelId });
  }

  getById(id: number): Observable<RateResponseI> {
    return this.http.get<RateResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: RateI): Observable<RateResponseI> {
    return this.http.post<RateResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<RateI>): Observable<RateResponseI> {
    return this.http.patch<RateResponseI>(`${this.baseUrl}/${id}`, data).pipe(
      tap(() => this.refresh())
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => this.refresh())
    );
  }

  refresh(): void {
    this.getAll().subscribe({ error: () => {} });
  }

  updateLocalData(rates: RateResponseI[]): void {
    this.RateSubject.next(rates);
  }
}
