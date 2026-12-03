import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ServiceI, ServiceResponseI } from '../models/Service';

@Injectable({
  providedIn: 'root'
})
export class ServiceService {
  private readonly baseUrl = `${environment.apiUrl}/services`;
  private ServiceSubject = new BehaviorSubject<ServiceResponseI[]>([]);
  public Service$ = this.ServiceSubject.asObservable();

  constructor(private http: HttpClient) {}

  getAll(category?: string): Observable<ServiceResponseI[]> {
    let params = new HttpParams();
    if (category) {
      params = params.set('category', category);
    }

    return this.http.get<ServiceResponseI[]>(this.baseUrl, { params }).pipe(
      tap((services) => this.ServiceSubject.next(services))
    );
  }

  getById(id: number): Observable<ServiceResponseI> {
    return this.http.get<ServiceResponseI>(`${this.baseUrl}/${id}`);
  }

  create(data: ServiceI): Observable<ServiceResponseI> {
    return this.http.post<ServiceResponseI>(this.baseUrl, data).pipe(
      tap(() => this.refresh())
    );
  }

  update(id: number, data: Partial<ServiceI>): Observable<ServiceResponseI> {
    return this.http.patch<ServiceResponseI>(`${this.baseUrl}/${id}`, data).pipe(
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

  updateLocalData(services: ServiceResponseI[]): void {
    this.ServiceSubject.next(services);
  }
}
