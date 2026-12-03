import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { formatDateOnly } from '../core/utils/fecha';
import { CheckinResponseI } from '../models/Checkin';
import { HotelContextService } from './hotel-context.service';

export interface CheckinFilterI {
  hotel_id?: number;
  from?: string | Date;
  to?: string | Date;
}

@Injectable({
  providedIn: 'root'
})
export class CheckInService {
  private readonly baseUrl = `${environment.apiUrl}/checkins`;
  private CheckInSubject = new BehaviorSubject<CheckinResponseI[]>([]);
  public CheckIn$ = this.CheckInSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: CheckinFilterI): Observable<CheckinResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.from) {
      params = params.set('from', formatDateOnly(filters.from));
    }
    if (filters?.to) {
      params = params.set('to', formatDateOnly(filters.to));
    }

    return this.http.get<CheckinResponseI[]>(this.baseUrl, { params }).pipe(
      tap((checkins) => this.CheckInSubject.next(checkins))
    );
  }

  updateLocalData(checkins: CheckinResponseI[]): void {
    this.CheckInSubject.next(checkins);
  }
}
