import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { UserI } from '../models/auth';
import { AuthService } from './auth.service';

function encodeBase64Url(data: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function createJwt(payload: Record<string, unknown>): string {
  const header = encodeBase64Url({ alg: 'HS256', typ: 'JWT' });
  const body = encodeBase64Url(payload);
  return `${header}.${body}.firma-simulada`;
}

describe('AuthService', () => {
  let httpTesting: HttpTestingController;

  const sampleUser: UserI = {
    id: 7,
    username: 'ana.recepcion',
    email: 'ana@posada.test',
    hotel_id: 2,
    roles: ['receptionist', 'auditor'],
    status: 'ACTIVE'
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  describe('isLoggedIn', () => {
    it('devuelve true cuando el access token está vigente', () => {
      const exp = Math.floor(Date.now() / 1000) + 600;
      const validJwt = createJwt({ sub: '7?>>', exp });
      localStorage.setItem('auth_access_token', validJwt);

      const service = TestBed.inject(AuthService);

      expect(service.isLoggedIn()).toBeTrue();
    });

    it('devuelve true cuando el access token está vencido pero existe refresh token', () => {
      const exp = Math.floor(Date.now() / 1000) - 60;
      const expiredJwt = createJwt({ sub: 7, exp });
      localStorage.setItem('auth_access_token', expiredJwt);
      localStorage.setItem('auth_refresh_token', 'refresh-token-vigente');

      const service = TestBed.inject(AuthService);

      expect(service.isLoggedIn()).toBeTrue();
    });

    it('devuelve false cuando el access token está vencido y no hay refresh token', () => {
      const exp = Math.floor(Date.now() / 1000) - 60;
      const expiredJwt = createJwt({ sub: 7, exp });
      localStorage.setItem('auth_access_token', expiredJwt);

      const service = TestBed.inject(AuthService);

      expect(service.isLoggedIn()).toBeFalse();
    });

    it('devuelve false cuando no hay tokens almacenados', () => {
      const service = TestBed.inject(AuthService);

      expect(service.isLoggedIn()).toBeFalse();
    });
  });

  describe('hasRole', () => {
    it('devuelve true si el usuario posee el rol y false en caso contrario', () => {
      localStorage.setItem('auth_user', JSON.stringify(sampleUser));
      const service = TestBed.inject(AuthService);

      expect(service.hasRole('receptionist')).toBeTrue();
      expect(service.hasRole('auditor')).toBeTrue();
      expect(service.hasRole('admin')).toBeFalse();
    });

    it('devuelve false cuando no hay usuario autenticado', () => {
      const service = TestBed.inject(AuthService);

      expect(service.hasRole('admin')).toBeFalse();
    });
  });

  describe('logout', () => {
    it('limpia la sesión local aunque falle la petición de red', () => {
      const exp = Math.floor(Date.now() / 1000) + 600;
      localStorage.setItem('auth_access_token', createJwt({ sub: 7, exp }));
      localStorage.setItem('auth_refresh_token', 'refresh-activo');
      localStorage.setItem('auth_user', JSON.stringify(sampleUser));
      localStorage.setItem('current_hotel', '2');

      const service = TestBed.inject(AuthService);
      let completed = false;
      let latestAuthState = true;
      let latestUser: UserI | null = sampleUser;

      service.authState$.subscribe((state) => (latestAuthState = state));
      service.currentUser$.subscribe((user) => (latestUser = user));

      service.logout().subscribe({
        complete: () => {
          completed = true;
        }
      });

      const req = httpTesting.expectOne(`${environment.apiUrl}/auth/logout`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ refreshToken: 'refresh-activo' });

      req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      expect(completed).toBeTrue();
      expect(localStorage.getItem('auth_access_token')).toBeNull();
      expect(localStorage.getItem('auth_refresh_token')).toBeNull();
      expect(localStorage.getItem('auth_user')).toBeNull();
      expect(localStorage.getItem('current_hotel')).toBeNull();
      expect(service.isLoggedIn()).toBeFalse();
      expect(service.getCurrentUser()).toBeNull();
      expect(service.getCurrentHotel()).toBeNull();
      expect(latestAuthState).toBeFalse();
      expect(latestUser).toBeNull();
    });

    it('limpia la sesión local sin hacer petición HTTP si no hay refresh token', () => {
      const exp = Math.floor(Date.now() / 1000) + 600;
      localStorage.setItem('auth_access_token', createJwt({ sub: 7, exp }));
      localStorage.setItem('auth_user', JSON.stringify(sampleUser));

      const service = TestBed.inject(AuthService);
      let completed = false;

      service.logout().subscribe({
        complete: () => {
          completed = true;
        }
      });

      httpTesting.expectNone(`${environment.apiUrl}/auth/logout`);
      expect(completed).toBeTrue();
      expect(localStorage.getItem('auth_access_token')).toBeNull();
      expect(localStorage.getItem('auth_user')).toBeNull();
      expect(service.isLoggedIn()).toBeFalse();
    });
  });
});
