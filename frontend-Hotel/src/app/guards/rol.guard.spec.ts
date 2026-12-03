import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { rolGuard } from './rol.guard';

describe('rolGuard', () => {
  const rutaDummy = {} as ActivatedRouteSnapshot;
  const estadoDummy = {} as RouterStateSnapshot;

  function configurar(opciones: { autenticado: boolean; roles: string[] }) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: () => opciones.autenticado,
            hasRole: (rol: string) => opciones.roles.includes(rol)
          }
        }
      ]
    });

    const router = TestBed.inject(Router);
    const resultado = TestBed.runInInjectionContext(() =>
      rolGuard('admin')(rutaDummy, estadoDummy)
    );
    return { router, resultado };
  }

  it('permite el paso cuando el usuario tiene el rol requerido', () => {
    const { resultado } = configurar({ autenticado: true, roles: ['admin'] });
    expect(resultado).toBeTrue();
  });

  it('redirige a /hoy cuando el usuario autenticado no tiene el rol requerido', () => {
    const { router, resultado } = configurar({ autenticado: true, roles: ['recepcion'] });
    expect(resultado instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/hoy');
  });

  it('redirige a /login cuando el usuario no ha iniciado sesión', () => {
    const { router, resultado } = configurar({ autenticado: false, roles: [] });
    expect(resultado instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/login');
  });
});
