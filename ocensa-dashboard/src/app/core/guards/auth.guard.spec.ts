import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';

import { LoginResponse } from '../models/auth.model';
import { SessionService } from '../services/session.service';
import { adminGuard, edicionDatosGuard, sesionGuard } from './auth.guard';

function sesion(roleName: string, expiresAt = '2999-01-01T00:00:00Z'): LoginResponse {
  return { token: 'abc', expiresAt, user: { email: 'ana@empresa.com', roleName } } as LoginResponse;
}

/** `true` si deja pasar; si no, la URL a la que redirige. */
function evaluar(guard: typeof sesionGuard): true | string {
  const resultado = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
  return resultado instanceof UrlTree ? TestBed.inject(Router).serializeUrl(resultado) : (resultado as true);
}

describe('guards de sesión y rol', () => {
  let session: SessionService;

  beforeEach(() => {
    sessionStorage.clear();
    session = TestBed.inject(SessionService);
  });

  it('sin sesión, o con el token vencido, manda al login', () => {
    expect(evaluar(sesionGuard)).toBe('/login');

    session.iniciar(sesion('Admin', '2000-01-01T00:00:00Z'));
    expect(evaluar(sesionGuard)).toBe('/login');
    expect(session.token()).toBeNull(); // la sesión vencida se descarta
  });

  it('el listado de usuarios es solo para Admin', () => {
    session.iniciar(sesion('Admin'));
    expect(evaluar(adminGuard)).toBe(true);

    session.iniciar(sesion('Operador'));
    expect(evaluar(adminGuard)).toBe('/overview');
  });

  it('la carga de datos es para Admin y Operador, no para Solo lectura', () => {
    session.iniciar(sesion('Operador'));
    expect(evaluar(sesionGuard)).toBe(true);
    expect(evaluar(edicionDatosGuard)).toBe(true);

    session.iniciar(sesion('Solo lectura'));
    expect(evaluar(edicionDatosGuard)).toBe('/overview');
  });
});
