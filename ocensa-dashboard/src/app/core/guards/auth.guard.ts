import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '../services/session.service';

/** Rutas del Shell: sin sesión vigente, al login. */
export const sesionGuard: CanActivateFn = () =>
  inject(SessionService).vigente() || inject(Router).parseUrl('/login');

/** Solo administradores (usuarios y límites operacionales); los demás vuelven a la Vista Ejecutiva. */
export const adminGuard: CanActivateFn = () =>
  inject(SessionService).esAdmin() || inject(Router).parseUrl('/overview');

/** Carga y actualización de datos: Admin u Operador. */
export const edicionDatosGuard: CanActivateFn = () =>
  inject(SessionService).puedeEditarDatos() || inject(Router).parseUrl('/overview');
