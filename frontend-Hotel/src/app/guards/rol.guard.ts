import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Protege una ruta verificando que el usuario autenticado posea alguno de los roles requeridos.
 */
export function rolGuard(...roles: string[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }

    if (roles.some((rol) => authService.hasRole(rol))) {
      return true;
    }

    return router.createUrlTree(['/hoy']);
  };
}
