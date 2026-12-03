import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ClientI, ClientResponseI } from '../models/Client';
import { HotelContextService } from './hotel-context.service';

export interface ClientFilterI {
  hotel_id?: number;
  q?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ClienteService {
  private readonly baseUrl = `${environment.apiUrl}/clients`;
  private ClientSubject = new BehaviorSubject<ClientResponseI[]>([]);
  public Client$ = this.ClientSubject.asObservable();

  constructor(
    private http: HttpClient,
    private hotelContextService: HotelContextService
  ) {}

  getAll(filters?: ClientFilterI): Observable<ClientResponseI[]> {
    let params = this.hotelContextService.appendHotelParam(new HttpParams(), filters?.hotel_id);
    if (filters?.q) {
      params = params.set('q', filters.q);
    }

    return this.http.get<ClientResponseI[]>(this.baseUrl, { params }).pipe(
      tap((clients) => this.ClientSubject.next(clients))
    );
  }

  getAllByHotel(hotelId?: number): Observable<ClientResponseI[]> {
    return this.getAll({ hotel_id: hotelId });
  }

  getById(id: number): Observable<ClientResponseI> {
    return this.http.get<ClientResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: ClientI): Observable<ClientResponseI> {
    return this.http.post<ClientResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<ClientI>): Observable<ClientResponseI> {
    return this.http.patch<ClientResponseI>(`${this.baseUrl}/${id}`, data).pipe(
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

  updateLocalData(clients: ClientResponseI[]): void {
    this.ClientSubject.next(clients);
  }
}
