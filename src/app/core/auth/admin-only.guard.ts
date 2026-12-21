import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../api/auth.service';

/**
 * Rutas del panel reservadas a administradores (radar, agenda, contactos y
 * perfiles). Un redactor que llegue por URL directa vuelve a sus artículos.
 * Se ejecuta después de `adminGuard`, que ya ha cargado la sesión.
 */
export const adminOnlyGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isAdmin() ? true : router.createUrlTree(['/admin/articulos']);
};
