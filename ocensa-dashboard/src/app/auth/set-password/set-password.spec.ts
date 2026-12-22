import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { SetPassword } from './set-password';
import { ModoContrasena, fortalezaDe, requisitosContrasena } from './set-password.config';

const API = environment.apiUrl;
const VALIDA = 'Segura#2026';

describe('SetPassword', () => {
  let fixture: ComponentFixture<SetPassword>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function crear(token: string | null, modo: ModoContrasena = 'invitacion'): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [SetPassword],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(token ? { token } : {}),
              data: { modo },
            },
          },
        },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(SetPassword);
    host = fixture.nativeElement;
  }

  const peticionInvitacion = (): TestRequest =>
    http.expectOne((r) => r.method === 'GET' && r.url === `${API}/auth/invitation`);

  /** Crea el componente con token y responde la invitación como válida. */
  async function abrirFormulario(): Promise<void> {
    await crear('abc');
    peticionInvitacion().flush({ firstName: 'Ana', email: 'ana@empresa.com' });
    await fixture.whenStable();
  }

  function escribir(id: string, valor: string, salir = true): void {
    const input = host.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    if (salir) input.dispatchEvent(new Event('blur'));
  }

  const texto = () => host.textContent ?? '';
  const boton = () => host.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  afterEach(() => http.verify());

  it('valida el token con el backend, saluda y muestra el correo de solo lectura', async () => {
    await crear('abc');
    // detectChanges y no whenStable: con la petición HTTP pendiente la app no está "estable".
    fixture.detectChanges();
    expect(texto()).toContain('Verificando tu invitación');
    const req = peticionInvitacion();
    expect(req.request.params.get('token')).toBe('abc');
    req.flush({ firstName: 'Ana', email: 'ana@empresa.com' });
    await fixture.whenStable();

    expect(texto()).toContain('Hola, Ana');
    const correo = host.querySelector<HTMLInputElement>('#sp-email')!;
    expect(correo.value).toBe('ana@empresa.com');
    expect(correo.readOnly).toBe(true);
  });

  it('quita el token de la URL sin dejarlo en el historial', async () => {
    await abrirFormulario();
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: {}, replaceUrl: true }),
    );
  });

  it('sin token muestra "Este enlace ya no es válido" sin llamar al backend', async () => {
    await crear(null);
    await fixture.whenStable();
    http.expectNone(`${API}/auth/invitation`);
    expect(texto()).toContain('Este enlace ya no es válido');
    expect(host.querySelector('a[href="/login"]')?.textContent).toContain('Volver al inicio');
  });

  it('410 INVITATION_INVALID → "Este enlace ya no es válido"', async () => {
    await crear('vencido');
    peticionInvitacion().flush(
      { status: 410, code: 'INVITATION_INVALID' },
      { status: 410, statusText: 'Gone' },
    );
    await fixture.whenStable();
    expect(texto()).toContain('Este enlace ya no es válido');
  });

  it('si el backend no responde muestra "Reintentar", que vuelve a consultar', async () => {
    await crear('abc');
    peticionInvitacion().flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(texto()).toContain('No pudimos verificar tu enlace');

    host.querySelector<HTMLButtonElement>('.set-password__btn')!.click();
    peticionInvitacion().flush({ firstName: 'Ana', email: 'ana@empresa.com' });
    await fixture.whenStable();
    expect(texto()).toContain('Crea tu contraseña');
  });

  it('marca los requisitos y la fortaleza en vivo', async () => {
    await abrirFormulario();
    const cumplidos = () => host.querySelectorAll('.set-password__requirement.is-ok').length;
    const etiqueta = () => host.querySelector('.set-password__strength-label')!.textContent!.trim();
    const encendidos = () => host.querySelectorAll('.set-password__strength-segment.is-on').length;

    expect(cumplidos()).toBe(0);
    expect(encendidos()).toBe(0);

    escribir('sp-password', 'abc');
    await fixture.whenStable();
    expect(cumplidos()).toBe(1);
    expect(etiqueta()).toBe('Seguridad: Débil');
    expect(encendidos()).toBe(1);

    escribir('sp-password', VALIDA);
    await fixture.whenStable();
    expect(cumplidos()).toBe(5);
    expect(etiqueta()).toBe('Seguridad: Buena'); // VALIDA tiene 11 caracteres
    expect(encendidos()).toBe(3);

    escribir('sp-password', 'MuySegura#2026');
    await fixture.whenStable();
    expect(etiqueta()).toBe('Seguridad: Fuerte');
    expect(encendidos()).toBe(4);
  });

  it('"no coinciden" sólo aparece después de tocar la confirmación', async () => {
    await abrirFormulario();
    escribir('sp-password', VALIDA);
    escribir('sp-confirm', 'Otra#2026', false);
    await fixture.whenStable();
    expect(texto()).not.toContain('Las contraseñas no coinciden.');
    expect(boton().disabled).toBe(true);

    host.querySelector('#sp-confirm')!.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(texto()).toContain('Las contraseñas no coinciden.');
    expect(host.querySelector('#sp-confirm')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('el ojo alterna mostrar/ocultar con aria-label', async () => {
    await abrirFormulario();
    const input = host.querySelector<HTMLInputElement>('#sp-password')!;
    const ojo = host.querySelector<HTMLButtonElement>('.set-password__toggle')!;
    expect(input.type).toBe('password');
    expect(ojo.getAttribute('aria-label')).toBe('Mostrar contraseña');

    ojo.click();
    await fixture.whenStable();
    expect(input.type).toBe('text');
    expect(ojo.getAttribute('aria-label')).toBe('Ocultar contraseña');
  });

  it('se habilita con todo válido, se deshabilita al enviar y termina en "¡Contraseña creada!"', async () => {
    await abrirFormulario();
    expect(boton().disabled).toBe(true);
    escribir('sp-password', VALIDA);
    escribir('sp-confirm', VALIDA);
    await fixture.whenStable();
    expect(boton().disabled).toBe(false);

    boton().click();
    await fixture.whenStable();
    expect(boton().disabled).toBe(true);
    expect(boton().textContent).toContain('Guardando…');

    const post = http.expectOne({ method: 'POST', url: `${API}/auth/set-password` });
    expect(post.request.body).toEqual({ token: 'abc', password: VALIDA, confirmPassword: VALIDA });
    post.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(texto()).toContain('¡Contraseña creada!');
    expect(host.querySelector('a[href="/login"]')?.textContent).toContain('Ir a iniciar sesión');
  });

  it('si al guardar el token ya no sirve (410), pasa a "Este enlace ya no es válido"', async () => {
    await abrirFormulario();
    escribir('sp-password', VALIDA);
    escribir('sp-confirm', VALIDA);
    await fixture.whenStable();
    boton().click();

    http
      .expectOne(`${API}/auth/set-password`)
      .flush({ code: 'INVITATION_INVALID' }, { status: 410, statusText: 'Gone' });
    await fixture.whenStable();
    expect(texto()).toContain('Este enlace ya no es válido');
  });

  it('un 400 del backend se muestra como alerta sobre el botón', async () => {
    await abrirFormulario();
    escribir('sp-password', VALIDA);
    escribir('sp-confirm', VALIDA);
    await fixture.whenStable();
    boton().click();

    http
      .expectOne(`${API}/auth/set-password`)
      .flush(
        { errors: { Password: ['La contraseña debe tener al menos un número.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('al menos un número');
    expect(texto()).toContain('Crea tu contraseña');
  });

  describe('modo recuperación (/restablecer-contrasena)', () => {
    const peticionRecuperacion = (): TestRequest =>
      http.expectOne((r) => r.method === 'GET' && r.url === `${API}/auth/reset-password`);

    async function abrirRecuperacion(): Promise<void> {
      await crear('xyz', 'recuperacion');
      peticionRecuperacion().flush({ firstName: 'Ana', email: 'ana@empresa.com' });
      await fixture.whenStable();
    }

    it('valida el token en /auth/reset-password y muestra los textos de recuperación', async () => {
      await crear('xyz', 'recuperacion');
      fixture.detectChanges();
      expect(texto()).toContain('Verificando tu enlace');
      const req = peticionRecuperacion();
      expect(req.request.params.get('token')).toBe('xyz');
      req.flush({ firstName: 'Ana', email: 'ana@empresa.com' });
      await fixture.whenStable();

      expect(texto()).toContain('Restablece tu contraseña');
      expect(texto()).toContain('Hola, Ana');
      expect(host.querySelector('label[for="sp-password"]')?.textContent).toContain(
        'Nueva contraseña',
      );
      expect(boton().textContent).toContain('Actualizar contraseña');
      http.expectNone(`${API}/auth/invitation`);
    });

    it('guarda con PUT /auth/reset-password y termina en "¡Contraseña actualizada!"', async () => {
      await abrirRecuperacion();
      escribir('sp-password', VALIDA);
      escribir('sp-confirm', VALIDA);
      await fixture.whenStable();
      boton().click();

      const put = http.expectOne({ method: 'PUT', url: `${API}/auth/reset-password` });
      expect(put.request.body).toEqual({ token: 'xyz', password: VALIDA, confirmPassword: VALIDA });
      put.flush(null, { status: 204, statusText: 'No Content' });
      await fixture.whenStable();

      expect(texto()).toContain('¡Contraseña actualizada!');
      expect(host.querySelector('a[href="/login"]')?.textContent).toContain('Ir a iniciar sesión');
    });

    it('410 PASSWORD_RESET_INVALID → enlace vencido, con opción de pedir otro', async () => {
      await crear('vencido', 'recuperacion');
      peticionRecuperacion().flush(
        { status: 410, code: 'PASSWORD_RESET_INVALID' },
        { status: 410, statusText: 'Gone' },
      );
      await fixture.whenStable();

      expect(texto()).toContain('Este enlace ya no es válido');
      expect(texto()).not.toContain('administrador');
      expect(host.querySelector('a[href="/recuperar-contrasena"]')?.textContent).toContain(
        'Solicitar un enlace nuevo',
      );
    });

    it('el código de invitación no cuenta como enlace vencido en este modo', async () => {
      await crear('xyz', 'recuperacion');
      peticionRecuperacion().flush(
        { code: 'INVITATION_INVALID' },
        { status: 410, statusText: 'Gone' },
      );
      await fixture.whenStable();
      expect(texto()).toContain('No pudimos verificar tu enlace');
    });
  });
});

describe('reglas de contraseña', () => {
  it('requisitosContrasena devuelve los que faltan (mismas reglas que el backend)', () => {
    expect(new FormControl('abcdefgh', requisitosContrasena).errors).toEqual({
      requisitos: ['mayuscula', 'numero', 'especial'],
    });
    expect(new FormControl(VALIDA, requisitosContrasena).errors).toBeNull();
    expect(new FormControl('Ñandú 2026!', requisitosContrasena).errors).toBeNull();
    // El espacio no cuenta como carácter especial
    expect(new FormControl('Abcdefg 1', requisitosContrasena).errors).toEqual({
      requisitos: ['especial'],
    });
  });

  it('fortalezaDe: Débil ≤ 2 · Regular 3–4 · Buena los 5 · Fuerte los 5 y 12+', () => {
    expect(fortalezaDe('').nivel).toBe(0);
    expect(fortalezaDe('abc').etiqueta).toBe('Débil');
    expect(fortalezaDe('Abcdefgh').etiqueta).toBe('Regular');
    expect(fortalezaDe(VALIDA).etiqueta).toBe('Buena');
    expect(fortalezaDe('MuySegura#2026').etiqueta).toBe('Fuerte');
  });
});
