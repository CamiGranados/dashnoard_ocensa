import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import { User } from '../../core/models/user.model';
import { SessionService } from '../../core/services/session.service';
import { Topbar } from './topbar';

const CORREO = 'ana.perez@empresa.com';

function usuario(cambios: Partial<User>): User {
  return {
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
  };
}

describe('Topbar', () => {
  let session: SessionService;
  let http: HttpTestingController;
  let fixture: ComponentFixture<Topbar>;
  let navigate: ReturnType<typeof vi.spyOn>;

  /** No espera a `whenStable`: la búsqueda del usuario queda pendiente hasta responderla. */
  function render(): HTMLElement {
    fixture = TestBed.createComponent(Topbar);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function peticionUsuario() {
    return http.expectOne((r) => r.url === `${environment.apiUrl}/users`);
  }

  async function responder(items: User[]): Promise<void> {
    peticionUsuario().flush({ items, totalCount: items.length, page: 1, pageSize: 100 });
    await fixture.whenStable();
  }

  const texto = (el: HTMLElement, selector: string) =>
    el.querySelector(selector)?.textContent?.trim();

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Topbar],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  it('muestra el correo de la sesión, ajustes y salir, sin notificaciones', () => {
    session.iniciar(CORREO);
    const el = render();

    expect(texto(el, '.topbar__email')).toBe(CORREO);
    expect(el.querySelector('[aria-label="Configuración"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Cerrar sesión"]')).not.toBeNull();
    expect(el.querySelector('.pi-bell')).toBeNull();
  });

  it('muestra las iniciales y el rol del usuario cuyo correo coincide exactamente', async () => {
    session.iniciar(CORREO);
    const el = render();
    // `search` es "contiene": el backend también devuelve correos que incluyen el buscado.
    await responder([
      usuario({ id: 9, email: `mari${CORREO}`, roleName: 'Admin' }),
      usuario({ email: 'Ana.Perez@empresa.com' }),
    ]);

    expect(texto(el, '.topbar__avatar')).toBe('AD');
    expect(texto(el, '.topbar__role')).toBe('Operador');
  });

  it('si el usuario no existe, usa las iniciales del correo y no muestra rol', async () => {
    session.iniciar(CORREO);
    const el = render();
    await responder([]);

    expect(texto(el, '.topbar__avatar')).toBe('AP');
    expect(el.querySelector('.topbar__role')).toBeNull();
  });

  it('si la búsqueda del usuario falla, el header se sigue mostrando con el correo', async () => {
    session.iniciar(CORREO);
    const el = render();
    peticionUsuario().flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    expect(texto(el, '.topbar__email')).toBe(CORREO);
    expect(texto(el, '.topbar__avatar')).toBe('AP');
    expect(el.querySelector('.topbar__role')).toBeNull();
  });

  it('sin sesión no muestra el usuario ni consulta el backend', () => {
    const el = render();
    expect(el.querySelector('.topbar__user')).toBeNull();
    http.expectNone(() => true);
  });

  it('el select de configuración ofrece las dos vistas y navega a la elegida', async () => {
    // jsdom no implementa matchMedia y el overlay de PrimeNG lo consulta al abrirse.
    Object.assign(document.defaultView!, { matchMedia: () => ({ matches: false }) });
    const el = render();
    el.querySelector<HTMLElement>('.topbar__settings')!.click();
    await fixture.whenStable();

    const opciones = Array.from(
      document.querySelectorAll<HTMLElement>('.settings-panel [role="option"]'),
    );
    expect(opciones.map((o) => o.textContent?.trim())).toEqual([
      'Listado de usuarios',
      'Límites operacionales',
    ]);

    opciones[1].click();
    expect(navigate).toHaveBeenCalledWith('/operational-limits');
  });

  it('cerrar sesión borra la sesión y vuelve al login', () => {
    session.iniciar(CORREO);
    const el = render();

    el.querySelector<HTMLButtonElement>('[aria-label="Cerrar sesión"]')!.click();

    expect(session.correo()).toBeNull();
    expect(new SessionService().correo()).toBeNull(); // tampoco queda en sessionStorage
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
