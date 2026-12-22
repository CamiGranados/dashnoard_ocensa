import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Navigation, Router, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { ForgotPassword } from './forgot-password';

const API = environment.apiUrl;

describe('ForgotPassword', () => {
  let fixture: ComponentFixture<ForgotPassword>;
  let host: HTMLElement;
  let http: HttpTestingController;

  /** `emailDelLogin`: lo que el login manda en `state.email` de la navegación. */
  async function crear(emailDelLogin?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    if (emailDelLogin !== undefined) {
      const navegacion = { extras: { state: { email: emailDelLogin } } } as unknown as Navigation;
      vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue(navegacion);
    }
    fixture = TestBed.createComponent(ForgotPassword);
    host = fixture.nativeElement;
    await fixture.whenStable();
  }

  const input = () => host.querySelector<HTMLInputElement>('#fp-email')!;
  const boton = () => host.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const texto = () => host.textContent ?? '';

  async function escribir(valor: string): Promise<void> {
    input().value = valor;
    input().dispatchEvent(new Event('input'));
    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  it('precarga el correo que venía escrito en el login', async () => {
    await crear('ana@empresa.com');
    expect(input().value).toBe('ana@empresa.com');
    expect(boton().disabled).toBe(false);
  });

  it('sin correo el botón está deshabilitado; uno inválido muestra el error al salir', async () => {
    await crear();
    expect(input().value).toBe('');
    expect(boton().disabled).toBe(true);

    await escribir('ana@');
    expect(texto()).toContain('Escribe un correo válido');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(boton().disabled).toBe(true);
  });

  it('envía el correo sin espacios y muestra "Revisa tu correo" sin confirmar la cuenta', async () => {
    await crear();
    await escribir('  ana@empresa.com ');
    boton().click();
    await fixture.whenStable();
    expect(boton().textContent).toContain('Enviando…');

    const req = http.expectOne({ method: 'POST', url: `${API}/auth/forgot-password` });
    expect(req.request.body).toEqual({ email: 'ana@empresa.com' });
    req.flush(null, { status: 202, statusText: 'Accepted' });
    await fixture.whenStable();

    expect(texto()).toContain('Revisa tu correo');
    expect(texto()).toContain('Si ana@empresa.com pertenece a una cuenta activa');
    expect(host.querySelector('a[href="/login"]')?.textContent).toContain(
      'Volver a iniciar sesión',
    );
  });

  it('cuenta bloqueada (403 USER_BLOCKED): dice que no se puede recuperar', async () => {
    await crear('bea@empresa.com');
    boton().click();
    http
      .expectOne(`${API}/auth/forgot-password`)
      .flush({ code: 'USER_BLOCKED' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();

    const alerta = host.querySelector('[role="alert"]')?.textContent ?? '';
    expect(alerta).toContain('No se puede recuperar la contraseña');
    expect(alerta).toContain('tu usuario se encuentra bloqueado');
    expect(texto()).not.toContain('Revisa tu correo');
  });

  it('sin contraseña aún (409 PASSWORD_NOT_SET): pide solicitar el enlace de crear contraseña', async () => {
    await crear('pedro@empresa.com');
    boton().click();
    http
      .expectOne(`${API}/auth/forgot-password`)
      .flush({ code: 'PASSWORD_NOT_SET' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();

    const alerta = host.querySelector('[role="alert"]')?.textContent ?? '';
    expect(alerta).toContain('aún no ha terminado el proceso de creación');
    expect(alerta).toContain('Solicita al administrador el enlace para crear tu contraseña');
    expect(texto()).not.toContain('Revisa tu correo');
  });

  it('un 429 se muestra como alerta y deja el formulario para reintentar', async () => {
    await crear('ana@empresa.com');
    boton().click();
    http
      .expectOne(`${API}/auth/forgot-password`)
      .flush(null, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Demasiados intentos');
    expect(boton().disabled).toBe(false);
    expect(texto()).not.toContain('Revisa tu correo');
  });
});
