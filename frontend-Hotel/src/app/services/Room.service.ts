import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { RoomI, RoomResponseI } from '../models/Room';
import { HotelContextService } from './hotel-context.service';

export interface RoomFilterI {
  hotel_id?: number;
  roomtype_id?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

@Injectable({
  providedIn: 'root'
})
export class RoomService {
  private readonly baseUrl = `${environment.apiUrl}/rooms`;
  private RoomSubject = new BehaviorSubject<RoomResponseI[]>([]);
  public Room$ = this.RoomSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: RoomFilterI): Observable<RoomResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.roomtype_id !== undefined) {
      params = params.set('roomtype_id', filters.roomtype_id.toString());
    }
    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    return this.http.get<RoomResponseI[]>(this.baseUrl, { params }).pipe(
      tap((rooms) => this.RoomSubject.next(rooms))
    );
  }

  getAllByHotel(hotelId?: number): Observable<RoomResponseI[]> {
    return this.getAll({ hotel_id: hotelId });
  }

  getById(id: number): Observable<RoomResponseI> {
    return this.http.get<RoomResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: RoomI): Observable<RoomResponseI> {
    return this.http.post<RoomResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<RoomI>): Observable<RoomResponseI> {
    return this.http.patch<RoomResponseI>(`${this.baseUrl}/${id}`, data).pipe(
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

  updateLocalData(rooms: RoomResponseI[]): void {
    this.RoomSubject.next(rooms);
  }
}
