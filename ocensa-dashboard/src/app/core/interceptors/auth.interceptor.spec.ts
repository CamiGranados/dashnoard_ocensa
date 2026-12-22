import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import { LoginResponse } from '../models/auth.model';
import { SessionService } from '../services/session.service';
import { authInterceptor } from './auth.interceptor';

const SESION = {
  token: 'abc',
  expiresAt: '2999-01-01T00:00:00Z',
  user: { email: 'ana@empresa.com', roleName: 'Operador' },
} as LoginResponse;

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: SessionService;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  it('con sesión manda el token al backend', () => {
    session.iniciar(SESION);
    http.get(`${environment.apiUrl}/Tanks/listTanks`).subscribe();
    const req = backend.expectOne(`${environment.apiUrl}/Tanks/listTanks`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
  });

  it('no manda el token a otros dominios ni cuando no hay sesión', () => {
    session.iniciar(SESION);
    http.get('https://otro.dominio/recurso').subscribe();
    expect(backend.expectOne('https://otro.dominio/recurso').request.headers.has('Authorization')).toBe(false);

    session.cerrar();
    http.get(`${environment.apiUrl}/auth/invitation`).subscribe();
    expect(backend.expectOne(`${environment.apiUrl}/auth/invitation`).request.headers.has('Authorization')).toBe(false);
  });

  it('un 401 con token cierra la sesión y vuelve al login', () => {
    session.iniciar(SESION);
    http.get(`${environment.apiUrl}/Tanks/years`).subscribe({ error: () => undefined });
    backend.expectOne(`${environment.apiUrl}/Tanks/years`).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(session.token()).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('un 403 no cierra la sesión', () => {
    session.iniciar(SESION);
    http.get(`${environment.apiUrl}/users`).subscribe({ error: () => undefined });
    backend.expectOne(`${environment.apiUrl}/users`).flush(null, { status: 403, statusText: 'Forbidden' });

    expect(session.token()).toBe('abc');
    expect(navigate).not.toHaveBeenCalled();
  });
});
