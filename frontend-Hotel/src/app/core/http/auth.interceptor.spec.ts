import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let authService: AuthService;
  let router: Router;
  let navigateSpy: jasmine.Spy;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    });

    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('añade Authorization Bearer a peticiones hacia environment.apiUrl', () => {
    localStorage.setItem('auth_access_token', 'token-acceso-123');

    http.get(`${environment.apiUrl}/reservations`).subscribe();

    const req = httpTesting.expectOne(`${environment.apiUrl}/reservations`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-acceso-123');
    req.flush([]);
  });

  it('no añade Authorization a auth/login ni auth/refresh', () => {
    localStorage.setItem('auth_access_token', 'token-acceso-123');

    http.post(`${environment.apiUrl}/auth/login`, { email: 'a@b.test', password: '123' }).subscribe();
    http.post(`${environment.apiUrl}/auth/refresh`, { refreshToken: 'rt-1' }).subscribe();

    const loginReq = httpTesting.expectOne(`${environment.apiUrl}/auth/login`);
    const refreshReq = httpTesting.expectOne(`${environment.apiUrl}/auth/refresh`);

    expect(loginReq.request.headers.has('Authorization')).toBeFalse();
    expect(refreshReq.request.headers.has('Authorization')).toBeFalse();

    loginReq.flush({});
    refreshReq.flush({});
  });

  it('no añade Authorization a URLs de otro origen', () => {
    localStorage.setItem('auth_access_token', 'token-acceso-123');

    http.get('https://externo.ejemplo.test/api/rooms').subscribe();

    const req = httpTesting.expectOne('https://externo.ejemplo.test/api/rooms');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('ante 401 llama una sola vez a auth/refresh para dos peticiones simultáneas y reintenta ambas con el token nuevo', () => {
    localStorage.setItem('auth_access_token', 'token-vencido');
    localStorage.setItem('auth_refresh_token', 'refresh-vigente');

    let roomsData: unknown;
    let clientsData: unknown;

    http.get(`${environment.apiUrl}/rooms`).subscribe((res) => {
      roomsData = res;
    });
    http.get(`${environment.apiUrl}/clients`).subscribe((res) => {
      clientsData = res;
    });

    const roomsReq = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    const clientsReq = httpTesting.expectOne(`${environment.apiUrl}/clients`);
    expect(roomsReq.request.headers.get('Authorization')).toBe('Bearer token-vencido');
    expect(clientsReq.request.headers.get('Authorization')).toBe('Bearer token-vencido');

    roomsReq.flush({ error: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });
    clientsReq.flush({ error: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });

    const refreshReqs = httpTesting.match(`${environment.apiUrl}/auth/refresh`);
    expect(refreshReqs.length).toBe(1);
    expect(refreshReqs[0].request.method).toBe('POST');
    expect(refreshReqs[0].request.body).toEqual({ refreshToken: 'refresh-vigente' });

    refreshReqs[0].flush({
      accessToken: 'token-nuevo',
      refreshToken: 'refresh-nuevo'
    });

    const retryRooms = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    const retryClients = httpTesting.expectOne(`${environment.apiUrl}/clients`);
    expect(retryRooms.request.headers.get('Authorization')).toBe('Bearer token-nuevo');
    expect(retryClients.request.headers.get('Authorization')).toBe('Bearer token-nuevo');

    retryRooms.flush([{ id: 101 }]);
    retryClients.flush([{ id: 202 }]);

    expect(roomsData).toEqual([{ id: 101 }]);
    expect(clientsData).toEqual([{ id: 202 }]);
  });

  it('si el refresh falla, limpia la sesión y navega a /login', () => {
    localStorage.setItem('auth_access_token', 'token-vencido');
    localStorage.setItem('auth_refresh_token', 'refresh-invalido');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({
        id: 1,
        username: 'recepcion',
        email: 'recepcion@posada.test',
        hotel_id: 1,
        roles: ['receptionist'],
        status: 'ACTIVE'
      })
    );

    const clearSessionSpy = spyOn(authService, 'clearSession').and.callThrough();
    let capturedError: HttpErrorResponse | undefined;

    http.get(`${environment.apiUrl}/rooms`).subscribe({
      error: (err: HttpErrorResponse) => {
        capturedError = err;
      }
    });

    const roomsReq = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    roomsReq.flush({ error: 'No autorizado' }, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpTesting.expectOne(`${environment.apiUrl}/auth/refresh`);
    refreshReq.flush({ error: 'Refresh inválido' }, { status: 401, statusText: 'Unauthorized' });

    expect(clearSessionSpy).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('auth_access_token')).toBeNull();
    expect(localStorage.getItem('auth_refresh_token')).toBeNull();
    expect(localStorage.getItem('auth_user')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
    expect(capturedError?.status).toBe(401);
  });
});
