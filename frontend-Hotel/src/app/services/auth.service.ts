import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  BehaviorSubject,
  Observable,
  catchError,
  of,
  shareReplay,
  tap,
  throwError
} from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginI, LoginResponseI, RefreshResponseI, UserI } from '../models/auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly baseUrl = environment.apiUrl;
  private readonly accessTokenKey = 'auth_access_token';
  private readonly refreshTokenKey = 'auth_refresh_token';
  private readonly userKey = 'auth_user';
  private readonly currentHotelKey = 'current_hotel';

  private authStateSubject = new BehaviorSubject<boolean>(this.hasValidSession());
  public authState$ = this.authStateSubject.asObservable();

  private currentUserSubject = new BehaviorSubject<UserI | null>(this.getStoredUser());
  public currentUser$ = this.currentUserSubject.asObservable();

  private currentHotelSubject = new BehaviorSubject<number | null>(this.getStoredHotel());
  public currentHotel$ = this.currentHotelSubject.asObservable();

  constructor(private http: HttpClient) {
    const user = this.getStoredUser();
    if (!this.currentHotelSubject.value && user?.hotel_id) {
      this.setCurrentHotel(user.hotel_id);
    }
  }

  login(credentials: LoginI): Observable<LoginResponseI> {
    return this.http.post<LoginResponseI>(`${this.baseUrl}/auth/login`, credentials).pipe(
      tap((response) => {
        if (response.accessToken && response.refreshToken && response.user) {
          this.setAccessToken(response.accessToken);
          this.setRefreshToken(response.refreshToken);
          this.setCurrentUser(response.user);
          this.setCurrentHotel(response.user.hotel_id);
          this.authStateSubject.next(true);
        }
      })
    );
  }

  refresh(): Observable<RefreshResponseI> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No hay token de actualización disponible'));
    }

    return this.http
      .post<RefreshResponseI>(`${this.baseUrl}/auth/refresh`, { refreshToken })
      .pipe(
        tap((response) => {
          this.setAccessToken(response.accessToken);
          this.setRefreshToken(response.refreshToken);
          this.authStateSubject.next(true);
        })
      );
  }

  logout(): Observable<void> {
    const refreshToken = this.getRefreshToken();
    const request$ = refreshToken
      ? this.http.post<void>(`${this.baseUrl}/auth/logout`, { refreshToken }).pipe(
          catchError(() => of(void 0)),
          tap(() => this.clearSession())
        )
      : of(void 0).pipe(tap(() => this.clearSession()));

    // Garantiza la limpieza local aunque el invocador no se suscriba explícitamente
    const shared$ = request$.pipe(shareReplay(1));
    shared$.subscribe();
    return shared$;
  }

  me(): Observable<UserI> {
    return this.http.get<UserI>(`${this.baseUrl}/auth/me`).pipe(
      tap((user) => {
        this.setCurrentUser(user);
      })
    );
  }

  clearSession(): void {
    localStorage.removeItem(this.accessTokenKey);
    localStorage.removeItem(this.refreshTokenKey);
    localStorage.removeItem(this.userKey);
    localStorage.removeItem(this.currentHotelKey);
    this.authStateSubject.next(false);
    this.currentUserSubject.next(null);
    this.currentHotelSubject.next(null);
  }

  getAccessToken(): string | null {
    return localStorage.getItem(this.accessTokenKey);
  }

  getToken(): string | null {
    return this.getAccessToken();
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(this.refreshTokenKey);
  }

  getCurrentUser(): UserI | null {
    return this.currentUserSubject.value;
  }

  hasRole(rol: string): boolean {
    const user = this.getCurrentUser();
    return !!user?.roles?.includes(rol);
  }

  getCurrentHotel(): number | null {
    return this.currentHotelSubject.value;
  }

  setCurrentHotel(hotelId: number): void {
    localStorage.setItem(this.currentHotelKey, hotelId.toString());
    this.currentHotelSubject.next(hotelId);
  }

  isLoggedIn(): boolean {
    return this.hasValidSession();
  }

  private setAccessToken(token: string): void {
    localStorage.setItem(this.accessTokenKey, token);
  }

  private setRefreshToken(token: string): void {
    localStorage.setItem(this.refreshTokenKey, token);
  }

  private setCurrentUser(user: UserI): void {
    localStorage.setItem(this.userKey, JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  private getStoredUser(): UserI | null {
    const storedUser = localStorage.getItem(this.userKey);
    if (!storedUser) {
      return null;
    }
    try {
      return JSON.parse(storedUser) as UserI;
    } catch {
      return null;
    }
  }

  private getStoredHotel(): number | null {
    const storedHotel = localStorage.getItem(this.currentHotelKey);
    if (!storedHotel) {
      return null;
    }
    const parsed = parseInt(storedHotel, 10);
    return Number.isNaN(parsed) ? null : parsed;
  }

  private hasValidSession(): boolean {
    return this.isAccessTokenValid(this.getAccessToken()) || !!this.getRefreshToken();
  }

  private isAccessTokenValid(token: string | null): boolean {
    if (!token) {
      return false;
    }

    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return false;
      }

      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded)) as { exp?: number };

      if (typeof payload.exp !== 'number') {
        return false;
      }

      return payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }
}
