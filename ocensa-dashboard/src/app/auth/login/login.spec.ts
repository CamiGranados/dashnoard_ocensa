import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import { LoginResponse } from '../../core/models/auth.model';
import { SessionService } from '../../core/services/session.service';
import { Login } from './login';

const RESPUESTA: LoginResponse = {
  token: 'token-de-prueba',
  expiresAt: '2999-01-01T00:00:00Z',
  user: {
    id: 7,
    firstName: 'Ana',
    lastName: 'Pérez',
    email: 'ana.perez@empresa.com',
    companyId: 1,
    companyName: 'CIC',
    roleId: 2,
    roleName: 'Operador',
    isActive: true,
    hasPassword: true,
    lastAccessAt: null,
    createdAt: '2026-11-30T15:00:00Z',
    updatedAt: null,
    createdBy: null,
  },
};

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let el: HTMLElement;

  const submitButton = () => el.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  async function type(selector: string, value: string): Promise<void> {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('preselecciona el Terminal Marítimo Coveñas', () => {
    const select = el.querySelector<HTMLSelectElement>('#login-terminal')!;
    expect(select.selectedOptions[0].textContent?.trim()).toBe('Terminal Marítimo Coveñas (Sucre)');
  });

  it('deshabilita el botón mientras el formulario es inválido', () => {
    expect(submitButton().disabled).toBe(true);
  });

  it('habilita el botón con un correo válido de cualquier dominio y contraseña', async () => {
    await type('#login-username', 'ana.perez@otra-empresa.com');
    await type('#login-password', 'secreto');
    expect(submitButton().disabled).toBe(false);
  });

  it('muestra el error de formato de correo al salir del campo', async () => {
    await type('#login-username', 'ana@empresa');
    expect(el.querySelector('#login-username-error')?.textContent).toContain('correo válido');
    expect(submitButton().disabled).toBe(true);
  });

  it('al ingresar valida contra el backend, guarda la sesión y lleva al home', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await type('#login-username', ' ana.perez@empresa.com ');
    await type('#login-password', 'Secreto#1');

    submitButton().click();
    fixture.detectChanges();
    expect(submitButton().textContent).toContain('Validando credenciales');
    expect(navigate).not.toHaveBeenCalled();

    const peticion = TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/auth/login`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ email: 'ana.perez@empresa.com', password: 'Secreto#1' });
    peticion.flush(RESPUESTA);

    const session = TestBed.inject(SessionService);
    expect(session.correo()).toBe('ana.perez@empresa.com');
    expect(session.rol()).toBe('Operador');
    expect(session.token()).toBe('token-de-prueba');
    expect(navigate).toHaveBeenCalledWith('/overview');
  });

  it('con credenciales incorrectas muestra el error, no guarda sesión ni navega', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await type('#login-username', 'ana.perez@empresa.com');
    await type('#login-password', 'mala');

    submitButton().click();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(el.querySelector('#login-error')?.textContent).toContain('Correo o contraseña incorrectos.');
    expect(submitButton().disabled).toBe(false);
    expect(TestBed.inject(SessionService).correo()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('con la cuenta bloqueada (403 USER_BLOCKED) lo dice y no inicia sesión', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await type('#login-username', 'ana.perez@empresa.com');
    await type('#login-password', 'ClaveCorrecta1!');

    submitButton().click();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ status: 403, code: 'USER_BLOCKED' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();

    expect(el.querySelector('#login-error')?.textContent).toContain('Su cuenta está bloqueada');
    expect(TestBed.inject(SessionService).correo()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('alterna la visibilidad de la contraseña', async () => {
    const input = el.querySelector<HTMLInputElement>('#login-password')!;
    const toggle = el.querySelector<HTMLButtonElement>('.field__toggle')!;
    expect(input.type).toBe('password');

    toggle.click();
    await fixture.whenStable();
    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
  });

  it('"¿Olvidó su contraseña?" lleva a /recuperar-contrasena con el correo ya escrito', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const link = () =>
      [...el.querySelectorAll<HTMLButtonElement>('.field__link')].find((b) =>
        b.textContent?.includes('¿Olvidó su contraseña?'),
      )!;

    link().click();
    expect(navigate).toHaveBeenLastCalledWith(['/recuperar-contrasena'], { state: undefined });

    await type('#login-username', ' ana.perez@empresa.com ');
    link().click();
    expect(navigate).toHaveBeenLastCalledWith(['/recuperar-contrasena'], {
      state: { email: 'ana.perez@empresa.com' },
    });
  });

  it('no incluye los elementos excluidos del diseño', () => {
    const text = el.textContent ?? '';
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Iniciar Sesión');
    expect(text).not.toContain('Microsoft 365');
    expect(text).not.toContain('Directorio Activo');
    expect(text.toUpperCase()).not.toContain('O AUTENTICAR CON IDENTIDAD CORPORATIVA');
    expect(text).not.toContain('Lote activo');
    expect(text).not.toContain('Nodo transmisor');
  });
});
