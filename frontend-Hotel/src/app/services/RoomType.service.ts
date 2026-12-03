import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { RoomTypeI, RoomTypeResponseI } from '../models/RoomType';

@Injectable({
  providedIn: 'root'
})
export class RoomTypeService {
  private readonly baseUrl = `${environment.apiUrl}/room-types`;
  private RoomTypeSubject = new BehaviorSubject<RoomTypeResponseI[]>([]);
  public RoomType$ = this.RoomTypeSubject.asObservable();

  constructor(private http: HttpClient) {}

  getAll(): Observable<RoomTypeResponseI[]> {
    return this.http.get<RoomTypeResponseI[]>(this.baseUrl).pipe(
      tap((roomTypes) => this.RoomTypeSubject.next(roomTypes))
    );
  }

  getById(id: number): Observable<RoomTypeResponseI> {
    return this.http.get<RoomTypeResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: RoomTypeI): Observable<RoomTypeResponseI> {
    return this.http.post<RoomTypeResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<RoomTypeI>): Observable<RoomTypeResponseI> {
    return this.http.patch<RoomTypeResponseI>(`${this.baseUrl}/${id}`, data).pipe(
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

  updateLocalData(roomTypes: RoomTypeResponseI[]): void {
    this.RoomTypeSubject.next(roomTypes);
  }
}
