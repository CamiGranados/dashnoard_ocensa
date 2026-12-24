import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import { LoginResponse } from '../../core/models/auth.model';
import { NotificationsResponse } from '../../core/models/notification.model';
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

  /** Responde el GET de la campana (solo lo pide un Admin). */
  async function responderNotificaciones(respuesta: NotificationsResponse): Promise<void> {
    TestBed.tick();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/notifications`)
      .flush(respuesta);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Topbar],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    session = TestBed.inject(SessionService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    document.querySelectorAll('.settings-panel, .notifications-panel').forEach((panel) => panel.remove());
  });

  it('muestra correo, iniciales y rol del usuario de la sesión, ajustes y salir', () => {
    session.iniciar(sesion());
    const el = render();

    expect(texto(el, '.topbar__email')).toBe(CORREO);
    expect(texto(el, '.topbar__avatar')).toBe('AD');
    expect(texto(el, '.topbar__role')).toBe('Operador');
    expect(el.querySelector('[aria-label="Configuración"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Cerrar sesión"]')).not.toBeNull();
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
    const el = render();
    await responderNotificaciones({ unreadCount: 0, items: [] });
    const opciones = await opcionesDelEngranaje(el);

    expect(opciones.map((o) => o.textContent?.trim())).toEqual([
      'Listado de usuarios',
      'Límites operacionales',
    ]);
    expect(opciones.some((o) => o.textContent?.includes('No tienes acceso'))).toBe(false);
    opciones[0].click();
    expect(navigate).toHaveBeenCalledWith('/user-list');
  });

  it.each(['Operador', 'Solo lectura'])(
    'a %s no le ofrece usuarios y le deja los límites deshabilitados con el aviso',
    async (roleName) => {
      session.iniciar(sesion({ roleName }));
      const el = render();
      if (roleName === 'Operador') await responderNotificaciones({ unreadCount: 0, items: [] });
      const opciones = await opcionesDelEngranaje(el);

      expect(opciones.length).toBe(1);
      expect(opciones[0].textContent).toContain('Límites operacionales');
      expect(opciones[0].textContent).toContain('No tienes acceso a esta sección');
      expect(opciones[0].classList).toContain('p-disabled');

      opciones[0].click();
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('a un Admin le muestra la campana con las notificaciones sin leer', async () => {
    session.iniciar(sesion({ roleName: 'Admin' }));
    const el = render();
    await responderNotificaciones({
      unreadCount: 3,
      items: [
        {
          id: 9,
          message: 'Luis Rojas solicitó actualizar datos con el archivo "micro.xlsx".',
          createdAt: '2026-12-24T15:00:00Z',
          readAt: null,
          dataChangeRequestId: 15,
          requestStatus: 'Pendiente',
        },
      ],
    });

    const campana = el.querySelector<HTMLButtonElement>('[aria-label="Notificaciones, 3 sin leer"]');
    expect(campana).not.toBeNull();
    expect(texto(el, '.topbar__badge')).toBe('3');

    // Abre el panel (al abrirse vuelve a pedir las notificaciones: esa petición queda pendiente,
    // por eso no se usa whenStable). Al elegir el aviso va a la vista de carga en modo revisión.
    Object.assign(document.defaultView!, { matchMedia: () => ({ matches: false }) });
    const navigateTo = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    campana!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(document.querySelector('.notifications__item')).not.toBeNull();
    });
    const aviso = document.querySelector<HTMLButtonElement>('.notifications__item');
    expect(aviso?.textContent).toContain('Luis Rojas solicitó actualizar datos');
    expect(aviso?.textContent).toContain('Pendiente');

    aviso!.click();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/notifications/9/read`)
      .flush(null);
    expect(navigateTo).toHaveBeenCalledWith(['/carga-datos'], { queryParams: { solicitud: 15 } });
  });

  it('a un Operador le muestra el resultado de su solicitud sin llevarlo a la revisión', async () => {
    session.iniciar(sesion({ roleName: 'Operador' }));
    const el = render();
    await responderNotificaciones({
      unreadCount: 1,
      items: [
        {
          id: 12,
          message: 'Ana Duarte rechazó tu actualización de datos ("micro.xlsx"). Motivo: fechas erradas',
          createdAt: '2026-12-24T16:00:00Z',
          readAt: null,
          dataChangeRequestId: 15,
          requestStatus: 'Rechazada',
        },
      ],
    });

    const campana = el.querySelector<HTMLButtonElement>('[aria-label="Notificaciones, 1 sin leer"]');
    expect(campana).not.toBeNull();

    Object.assign(document.defaultView!, { matchMedia: () => ({ matches: false }) });
    const navigateTo = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    campana!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(document.querySelector('.notifications__item')).not.toBeNull();
    });
    const aviso = document.querySelector<HTMLButtonElement>('.notifications__item')!;
    expect(aviso.textContent).toContain('Motivo: fechas erradas');

    aviso.click();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/notifications/12/read`)
      .flush(null);
    expect(navigateTo).not.toHaveBeenCalled();
  });

  it('a Solo lectura no le muestra la campana ni pide notificaciones', () => {
    session.iniciar(sesion({ roleName: 'Solo lectura' }));
    const el = render();
    TestBed.tick();

    expect(el.querySelector('.pi-bell')).toBeNull();
    TestBed.inject(HttpTestingController).expectNone(`${environment.apiUrl}/notifications`);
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
