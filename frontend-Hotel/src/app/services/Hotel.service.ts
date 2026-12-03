import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { HotelI, HotelResponseI } from '../models/Hotel';

@Injectable({
  providedIn: 'root'
})
export class HotelService {
  private readonly baseUrl = `${environment.apiUrl}/hotels`;
  private HotelSubject = new BehaviorSubject<HotelResponseI[]>([]);
  public Hotel$ = this.HotelSubject.asObservable();

  constructor(private http: HttpClient) {}

  getAll(): Observable<HotelResponseI[]> {
    return this.http.get<HotelResponseI[]>(this.baseUrl).pipe(
      tap((hotels) => this.HotelSubject.next(hotels))
    );
  }

  getById(id: number): Observable<HotelResponseI> {
    return this.http.get<HotelResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: HotelI): Observable<HotelResponseI> {
    return this.http.post<HotelResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<HotelI>): Observable<HotelResponseI> {
    return this.http.patch<HotelResponseI>(`${this.baseUrl}/${id}`, data).pipe(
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

  updateLocalData(hotels: HotelResponseI[]): void {
    this.HotelSubject.next(hotels);
  }
}
