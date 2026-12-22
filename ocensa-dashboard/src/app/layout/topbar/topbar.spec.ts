import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { LoginResponse } from '../../core/models/auth.model';
import { User } from '../../core/models/user.model';
import { SessionService } from '../../core/services/session.service';
import { Topbar } from './topbar';

const CORREO = 'ana.perez@empresa.com';

function sesion(cambios: Partial<User> = {}): LoginResponse {
  return {
    token: 'token-de-prueba',
    expiresAt: '2999-01-01T00:00:00Z',
    user: {
      id: 1,
      firstName: 'Ana María',
      lastName: 'Duarte',
      email: CORREO,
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
      ...cambios,
    },
  };
}

describe('Topbar', () => {
  let session: SessionService;
  let fixture: ComponentFixture<Topbar>;
  let navigate: ReturnType<typeof vi.spyOn>;

  function render(): HTMLElement {
    fixture = TestBed.createComponent(Topbar);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const texto = (el: HTMLElement, selector: string) =>
    el.querySelector(selector)?.textContent?.trim();

  /** Abre el select del engranaje y devuelve el texto de sus opciones. */
  async function opcionesDelEngranaje(el: HTMLElement): Promise<HTMLElement[]> {
    // jsdom no implementa matchMedia y el overlay de PrimeNG lo consulta al abrirse.
    Object.assign(document.defaultView!, { matchMedia: () => ({ matches: false }) });
    el.querySelector<HTMLElement>('.topbar__settings')!.click();
    await fixture.whenStable();
    return Array.from(document.querySelectorAll<HTMLElement>('.settings-panel [role="option"]'));
  }

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Topbar],
    }).compileComponents();
    session = TestBed.inject(SessionService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    document.querySelectorAll('.settings-panel').forEach((panel) => panel.remove());
  });

  it('muestra correo, iniciales y rol del usuario de la sesión, ajustes y salir', () => {
    session.iniciar(sesion());
    const el = render();

    expect(texto(el, '.topbar__email')).toBe(CORREO);
    expect(texto(el, '.topbar__avatar')).toBe('AD');
    expect(texto(el, '.topbar__role')).toBe('Operador');
    expect(el.querySelector('[aria-label="Configuración"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Cerrar sesión"]')).not.toBeNull();
    expect(el.querySelector('.pi-bell')).toBeNull();
  });

  it('sin nombre en la sesión usa las iniciales del correo', () => {
    session.iniciar(sesion({ firstName: '', lastName: '' }));
    expect(texto(render(), '.topbar__avatar')).toBe('AP');
  });

  it('sin sesión no muestra el usuario', () => {
    expect(render().querySelector('.topbar__user')).toBeNull();
  });

  it('a un Admin le ofrece las dos vistas y navega a la elegida', async () => {
    session.iniciar(sesion({ roleName: 'Admin' }));
    const opciones = await opcionesDelEngranaje(render());

    expect(opciones.map((o) => o.textContent?.trim())).toEqual([
      'Listado de usuarios',
      'Límites operacionales',
    ]);
    opciones[0].click();
    expect(navigate).toHaveBeenCalledWith('/user-list');
  });

  it('a Operador y Solo lectura no les ofrece el listado de usuarios', async () => {
    session.iniciar(sesion({ roleName: 'Solo lectura' }));
    const opciones = await opcionesDelEngranaje(render());

    expect(opciones.map((o) => o.textContent?.trim())).toEqual(['Límites operacionales']);
  });

  it('cerrar sesión borra la sesión y vuelve al login', () => {
    session.iniciar(sesion());
    const el = render();

    el.querySelector<HTMLButtonElement>('[aria-label="Cerrar sesión"]')!.click();

    expect(session.correo()).toBeNull();
    expect(new SessionService().correo()).toBeNull(); // tampoco queda en sessionStorage
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
