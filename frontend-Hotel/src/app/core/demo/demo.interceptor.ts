import {
  HttpErrorResponse,
  type HttpEvent,
  type HttpHandlerFn,
  type HttpInterceptorFn,
  type HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { type Observable, from, of, switchMap, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { AlmacenDemo } from './almacen';
import type { PeticionDemo, RespuestaDemo } from './tipos';

const DEMORA_MIN_MS = 120;
const DEMORA_MAX_MS = 250;

const TEXTOS_ESTADO: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
};

export interface OpcionesInterceptorDemo {
  activo?: boolean;
  apiUrl?: string;
  demoraMs?: number | (() => number);
  almacen?: AlmacenDemo;
  obtenerHoy?: () => string | Date;
  despachar?: (
    peticion: PeticionDemo,
    opciones?: { almacen?: AlmacenDemo; obtenerHoy?: () => string | Date },
  ) => RespuestaDemo;
}

function esUrlDeApi(url: string, apiUrl: string): boolean {
  return (
    url === apiUrl ||
    url.startsWith(`${apiUrl}/`) ||
    url.startsWith(`${apiUrl}?`)
  );
}

function construirPeticionDemo(req: HttpRequest<unknown>, apiUrl: string): PeticionDemo {
  const sufijo = req.url.slice(apiUrl.length);
  const [rutaCruda, queryInline] = sufijo.split('?');
  const path =
    rutaCruda === '' || rutaCruda === '/'
      ? '/api'
      : `/api${rutaCruda.startsWith('/') ? rutaCruda : `/${rutaCruda}`}`;

  const query: Record<string, string> = {};
  if (queryInline) {
    const search = new URLSearchParams(queryInline);
    search.forEach((valor, clave) => {
      query[clave] = valor;
    });
  }
  for (const clave of req.params.keys()) {
    const valor = req.params.get(clave);
    if (valor !== null) {
      query[clave] = valor;
    }
  }

  const headers: Record<string, string> = {};
  for (const clave of req.headers.keys()) {
    const valor = req.headers.get(clave);
    if (valor !== null) {
      headers[clave.toLowerCase()] = valor;
    }
  }

  let body: unknown = req.body;
  if (body !== undefined && body !== null) {
    try {
      body = JSON.parse(JSON.stringify(body));
    } catch {
      body = req.body;
    }
  }

  return {
    method: req.method.toUpperCase(),
    path,
    query,
    body,
    headers,
  };
}

function calcularDemora(demoraMs?: number | (() => number)): number {
  if (typeof demoraMs === 'function') {
    return Math.max(0, demoraMs());
  }
  if (typeof demoraMs === 'number') {
    return Math.max(0, demoraMs);
  }
  return DEMORA_MIN_MS + Math.floor(Math.random() * (DEMORA_MAX_MS - DEMORA_MIN_MS + 1));
}

function aEventoHttp(
  respuesta: RespuestaDemo,
  url: string,
): Observable<HttpEvent<unknown>> {
  const statusText = TEXTOS_ESTADO[respuesta.status] ?? 'OK';
  if (respuesta.status >= 400) {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: respuesta.status,
          statusText,
          error: respuesta.body,
          url,
        }),
    );
  }

  return of(
    new HttpResponse({
      status: respuesta.status,
      statusText,
      body: respuesta.body,
      url,
    }),
  );
}

/**
 * Crea un interceptor de modo demo configurable para pruebas o entornos personalizados.
 * Cuando `activo` es `false`, deja pasar todas las peticiones sin intervenir.
 */
export function crearDemoInterceptor(
  opciones: OpcionesInterceptorDemo = {},
): HttpInterceptorFn {
  return (req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
    const activo = opciones.activo ?? environment.demo;
    if (!activo) {
      return next(req);
    }

    const apiUrl = opciones.apiUrl ?? environment.apiUrl;
    if (!esUrlDeApi(req.url, apiUrl)) {
      return next(req);
    }

    const peticion = construirPeticionDemo(req, apiUrl);
    const demora = calcularDemora(opciones.demoraMs);
    const despachar = opciones.despachar;

    if (despachar) {
      const ejecutar = () =>
        aEventoHttp(
          despachar(peticion, {
            almacen: opciones.almacen,
            obtenerHoy: opciones.obtenerHoy,
          }),
          req.urlWithParams,
        );
      return demora > 0 ? timer(demora).pipe(switchMap(ejecutar)) : ejecutar();
    }

    return from(import('./enrutador')).pipe(
      switchMap(({ despacharPeticionDemo }) =>
        timer(demora).pipe(
          switchMap(() => {
            const respuesta = despacharPeticionDemo(peticion, {
              almacen: opciones.almacen,
              obtenerHoy: opciones.obtenerHoy,
            });
            return aEventoHttp(respuesta, req.urlWithParams);
          }),
        ),
      ),
    );
  };
}

/** Interceptor HTTP del modo demo: atiende `/api/*` con el enrutador local cuando `environment.demo` está activo. */
export const demoInterceptor: HttpInterceptorFn = crearDemoInterceptor();
