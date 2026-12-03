import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  map,
  shareReplay,
  switchMap,
  throwError
} from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';

let refreshInFlight$: Observable<string> | null = null;

function isApiUrl(url: string): boolean {
  return url === environment.apiUrl || url.startsWith(`${environment.apiUrl}/`);
}

function matchesEndpoint(url: string, path: string): boolean {
  const target = `${environment.apiUrl}${path}`;
  return url === target || url.startsWith(`${target}?`) || url.startsWith(`${target}/`);
}

function addAuthorizationHeader(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });
}

function handleUnauthorized(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  authService: AuthService,
  router: Router,
  usedToken: string | null,
  originalError: HttpErrorResponse
): Observable<HttpEvent<unknown>> {
  // Si otra petición simultánea ya renovó el accessToken, reintentar con el nuevo
  const latestToken = authService.getAccessToken();
  if (latestToken && latestToken !== usedToken) {
    return next(addAuthorizationHeader(req, latestToken));
  }

  if (!refreshInFlight$) {
    if (!authService.getRefreshToken()) {
      authService.clearSession();
      router.navigate(['/login']);
      return throwError(() => originalError);
    }

    refreshInFlight$ = authService.refresh().pipe(
      map((res) => res.accessToken),
      catchError((refreshErr) => {
        authService.clearSession();
        router.navigate(['/login']);
        return throwError(() => refreshErr);
      }),
      finalize(() => {
        refreshInFlight$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  return refreshInFlight$.pipe(
    switchMap((newAccessToken) => next(addAuthorizationHeader(req, newAccessToken)))
  );
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url)) {
    return next(req);
  }

  const isLoginOrRefresh =
    matchesEndpoint(req.url, '/auth/login') || matchesEndpoint(req.url, '/auth/refresh');
  const isLogout = matchesEndpoint(req.url, '/auth/logout');

  const authService = inject(AuthService);
  const router = inject(Router);
  const token = isLoginOrRefresh ? null : authService.getAccessToken();
  const authReq = token ? addAuthorizationHeader(req, token) : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isLoginOrRefresh &&
        !isLogout
      ) {
        return handleUnauthorized(req, next, authService, router, token, error);
      }
      return throwError(() => error);
    })
  );
};
