import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AlmacenDemo, StorageDemo } from './almacen';
import { REINICIO_DEMO } from './demo.contrato';
import { crearDemoInterceptor, demoInterceptor } from './demo.interceptor';
import { crearProveedoresDemo, proveedoresDemo, resolverUrlLogin } from './demo.providers';
import { despacharPeticionDemo } from './enrutador';
import { crearSemillaMini } from './pruebas/semilla-mini';

function crearStorageMemoria(): StorageDemo {
  const datos = new Map<string, string>();
  return {
    getItem: (clave) => mapaGet(datos, clave),
    setItem: (clave, valor) => {
      datos.set(clave, valor);
    },
    removeItem: (clave) => {
      datos.delete(clave);
    },
  };
}

function mapaGet(mapa: Map<string, string>, clave: string): string | null {
  return mapa.get(clave) ?? null;
}

describe('demoInterceptor y proveedoresDemo', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('con environment.demo en false el interceptor deja pasar peticiones y proveedoresDemo queda vacio', () => {
    expect(environment.demo).toBe(false);
    expect(proveedoresDemo).toEqual([]);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([demoInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);

    let respuesta: unknown = null;
    http.get(`${environment.apiUrl}/health`).subscribe((res) => {
      respuesta = res;
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/health`);
    req.flush({ status: 'ok' });
    expect(respuesta).toEqual({ status: 'ok' });
    httpTesting.verify();
  });

  it('cuando el modo demo esta activo atiende peticiones sin salir a red y devuelve HttpErrorResponse', () => {
    const almacen = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage: crearStorageMemoria(),
      obtenerHoy: () => '2026-12-04',
    });

    const interceptorActivo = crearDemoInterceptor({
      activo: true,
      apiUrl: '/api',
      demoraMs: 0,
      almacen,
      obtenerHoy: () => '2026-12-04',
      despachar: despacharPeticionDemo,
    });

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorActivo])),
        provideHttpClientTesting(),
      ],
    });

    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);

    let token = '';
    http
      .post<{ accessToken: string }>('/api/auth/login', {
        email: 'recepcion@posada.demo',
        password: 'demo-recepcion',
      })
      .subscribe((res) => {
        token = res.accessToken;
      });

    expect(token.split('.').length).toBe(3);

    let errorRecibido: HttpErrorResponse | undefined;
    http
      .post(
        '/api/hotels',
        { name: 'Hotel Test', address: 'Dir', city: 'Riohacha', country: 'Colombia' },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      .subscribe({
        error: (err: HttpErrorResponse) => {
          errorRecibido = err;
        },
      });

    expect(errorRecibido).toBeDefined();
    expect(errorRecibido?.status).toBe(403);
    expect(errorRecibido?.error).toEqual({
      error: 'No tienes permiso para acceder a este recurso',
    });
    httpTesting.verify();
  });

  it('usa el enrutador dinamico con demora asincrona cuando no se pasa despachar', (done: DoneFn) => {
    const almacen = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage: crearStorageMemoria(),
      obtenerHoy: () => '2026-12-04',
    });

    const interceptorDinamico = crearDemoInterceptor({
      activo: true,
      apiUrl: '/api',
      demoraMs: 5,
      almacen,
      obtenerHoy: () => '2026-12-04',
    });

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorDinamico])),
        provideHttpClientTesting(),
      ],
    });

    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);

    http.get<{ status: string }>('/api/health').subscribe({
      next: (res) => {
        expect(res).toEqual({ status: 'ok' });
        httpTesting.verify();
        done();
      },
      error: done.fail,
    });
  });

  it('crearProveedoresDemo(true) provee REINICIO_DEMO que reinicia el almacen y recarga en /login', () => {
    const storage = crearStorageMemoria();
    storage.setItem('auth_access_token', 'token-demo');
    const almacen = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage,
      obtenerHoy: () => '2026-12-04',
    });

    const estado = almacen.obtenerEstado();
    estado.tables.hotels.pop();
    almacen.guardar();
    expect(almacen.obtenerEstado().tables.hotels.length).toBe(1);

    const recargarSpy = jasmine.createSpy('recargarEnLogin');

    TestBed.configureTestingModule({
      providers: [
        ...crearProveedoresDemo(true, {
          almacen,
          limpiarSesion: () => storage.removeItem('auth_access_token'),
          recargarEnLogin: recargarSpy,
        }),
      ],
    });

    const reinicio = TestBed.inject(REINICIO_DEMO);
    reinicio.reiniciar();

    expect(storage.getItem('auth_access_token')).toBeNull();
    expect(almacen.obtenerEstado().tables.hotels.length).toBe(2);
    expect(recargarSpy).toHaveBeenCalledTimes(1);
  });

  it('crearProveedoresDemo(true) carga ./almacen de forma diferida cuando falta alguna opcion inyectada', async () => {
    const storage = crearStorageMemoria();
    const almacen = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage,
      obtenerHoy: () => '2026-12-04',
    });

    const estado = almacen.obtenerEstado();
    estado.tables.hotels.pop();
    almacen.guardar();
    expect(almacen.obtenerEstado().tables.hotels.length).toBe(1);

    const removeItemSpy = spyOn(localStorage, 'removeItem');
    let recargo!: () => void;
    const recargaCompletada = new Promise<void>((resolve) => {
      recargo = resolve;
    });

    TestBed.configureTestingModule({
      providers: [
        ...crearProveedoresDemo(true, {
          almacen,
          recargarEnLogin: recargo,
        }),
      ],
    });

    const reinicio = TestBed.inject(REINICIO_DEMO);
    reinicio.reiniciar();

    await recargaCompletada;

    expect(removeItemSpy).toHaveBeenCalledWith('auth_access_token');
    expect(almacen.obtenerEstado().tables.hotels.length).toBe(2);
  });

  it('resolverUrlLogin respeta el base href tanto en raiz como en subruta /demo/', () => {
    expect(resolverUrlLogin('https://posada-hotel.vercel.app/')).toBe(
      'https://posada-hotel.vercel.app/login',
    );
    expect(resolverUrlLogin('https://posada-hotel.vercel.app/demo/')).toBe(
      'https://posada-hotel.vercel.app/demo/login',
    );
    expect(resolverUrlLogin()).toBe(new URL('login', document.baseURI).href);
  });
});
