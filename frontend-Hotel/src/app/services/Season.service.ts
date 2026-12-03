import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { formatDateOnly } from '../core/utils/fecha';
import { SeasonI, SeasonResponseI } from '../models/Season';
import { HotelContextService } from './hotel-context.service';

export interface SeasonFilterI {
  hotel_id?: number;
  from?: string | Date;
  to?: string | Date;
}

@Injectable({
  providedIn: 'root'
})
export class SeasonService {
  private readonly baseUrl = `${environment.apiUrl}/seasons`;
  private SeasonSubject = new BehaviorSubject<SeasonResponseI[]>([]);
  public Season$ = this.SeasonSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: SeasonFilterI): Observable<SeasonResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.from) {
      params = params.set('from', formatDateOnly(filters.from));
    }
    if (filters?.to) {
      params = params.set('to', formatDateOnly(filters.to));
    }

    return this.http.get<SeasonResponseI[]>(this.baseUrl, { params }).pipe(
      tap((seasons) => this.SeasonSubject.next(seasons))
    );
  }

  getAllByHotel(hotelId?: number): Observable<SeasonResponseI[]> {
    return this.getAll({ hotel_id: hotelId });
  }

  getById(id: number): Observable<SeasonResponseI> {
    return this.http.get<SeasonResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: SeasonI): Observable<SeasonResponseI> {
    const payload: SeasonI = {
      ...data,
      start_date: formatDateOnly(data.start_date),
      end_date: formatDateOnly(data.end_date)
    };
    return this.http.post<SeasonResponseI>(this.baseUrl, payload).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<SeasonI>): Observable<SeasonResponseI> {
    const payload: Partial<SeasonI> = {
      ...data,
      ...(data.start_date !== undefined ? { start_date: formatDateOnly(data.start_date) } : {}),
      ...(data.end_date !== undefined ? { end_date: formatDateOnly(data.end_date) } : {})
    };
    return this.http.patch<SeasonResponseI>(`${this.baseUrl}/${id}`, payload).pipe(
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

  updateLocalData(seasons: SeasonResponseI[]): void {
    this.SeasonSubject.next(seasons);
  }
}
