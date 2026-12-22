import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../../environments/environment';
import { User, UserAccess } from '../../../../core/models/user.model';
import { AccessHistoryModal } from './access-history-modal';
import { fechaDeAcceso, resumirNavegador } from './access-history-modal.config';

const API = environment.apiUrl;

const USUARIO: User = {
  id: 7,
  firstName: 'Luis',
  lastName: 'Rojas',
  email: 'luis.rojas@ocensa.com.co',
  companyId: 1,
  companyName: 'Ocensa',
  roleId: 2,
  roleName: 'Operador',
  isActive: true,
  hasPassword: true,
  lastAccessAt: '2026-12-22T15:00:00Z',
  createdAt: '2026-11-30T15:00:00Z',
  updatedAt: null,
  createdBy: null,
};

const CHROME_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function acceso(id: number, cambios: Partial<UserAccess> = {}): UserAccess {
  return {
    id,
    accessedAt: '2026-12-01T15:30:00Z',
    ipAddress: '10.0.0.5',
    userAgent: CHROME_WINDOWS,
    ...cambios,
  };
}

describe('AccessHistoryModal', () => {
  let fixture: ComponentFixture<AccessHistoryModal>;
  let host: HTMLElement;
  let http: HttpTestingController;

  function peticion(): TestRequest {
    TestBed.tick();
    return http.expectOne((r) => r.url === `${API}/users/7/access-history`);
  }

  const filas = () => host.querySelectorAll('.access-history__tabla tbody tr');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccessHistoryModal],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AccessHistoryModal);
    host = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('usuario', USUARIO);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('es un diálogo con el nombre y correo del usuario', () => {
    peticion().flush({ items: [], totalCount: 0, page: 1, pageSize: 10 });
    const dialogo = host.querySelector('[role="dialog"]')!;
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    expect(dialogo.textContent).toContain('Historial de Accesos');
    expect(dialogo.textContent).toContain('Luis Rojas');
    expect(dialogo.textContent).toContain('luis.rojas@ocensa.com.co');
  });

  it('pide la página 1 y pinta navegador e IP de cada acceso', async () => {
    const req = peticion();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('10');
    req.flush({ items: [acceso(2), acceso(1, { ipAddress: null })], totalCount: 2, page: 1, pageSize: 10 });
    await fixture.whenStable();

    expect(filas().length).toBe(2);
    expect(filas()[0].textContent).toContain('Chrome · Windows');
    expect(filas()[0].textContent).toContain('10.0.0.5');
    expect(filas()[1].textContent).toContain('—');
    expect(host.querySelector('.access-history__total')?.textContent).toContain('2 registrados');
    // Con una sola página no hay paginador.
    expect(host.querySelector('p-paginator')).toBeNull();
  });

  it('sin accesos dice que el usuario aún no ha iniciado sesión', async () => {
    peticion().flush({ items: [], totalCount: 0, page: 1, pageSize: 10 });
    await fixture.whenStable();
    expect(host.querySelector('.access-history__vacio')?.textContent).toContain(
      'Este usuario aún no ha iniciado sesión.',
    );
  });

  it('si el backend falla lo avisa', async () => {
    peticion().flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(host.querySelector('.access-history__vacio')?.textContent).toContain(
      'No se pudo cargar el historial',
    );
  });

  it('con más de una página muestra el paginador y pide la siguiente', async () => {
    const items = Array.from({ length: 10 }, (_, i) => acceso(30 - i));
    peticion().flush({ items, totalCount: 25, page: 1, pageSize: 10 });
    await fixture.whenStable();
    expect(host.querySelector('p-paginator')).toBeTruthy();

    (fixture.componentInstance as unknown as { onPagina(e: { first: number }): void }).onPagina({
      first: 10,
    });
    const req = peticion();
    expect(req.request.params.get('page')).toBe('2');
    // Mientras carga se sigue viendo la página anterior.
    fixture.detectChanges();
    expect(filas().length).toBe(10);
    req.flush({ items: [acceso(20)], totalCount: 25, page: 2, pageSize: 10 });
    await fixture.whenStable();
    expect(filas().length).toBe(1);
  });

  it('"Cerrar", la X y Esc emiten closed', () => {
    peticion().flush({ items: [], totalCount: 0, page: 1, pageSize: 10 });
    let cerrado = 0;
    fixture.componentInstance.closed.subscribe(() => cerrado++);

    host.querySelector<HTMLButtonElement>('.register-modal__close')!.click();
    host.querySelector<HTMLButtonElement>('.register-modal__btn--secondary')!.click();
    host
      .querySelector('[role="dialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cerrado).toBe(3);
  });
});

describe('reglas del historial', () => {
  it('resumirNavegador reconoce navegador y sistema', () => {
    expect(resumirNavegador(CHROME_WINDOWS)).toEqual({ texto: 'Chrome · Windows', movil: false });
    expect(
      resumirNavegador(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      ).texto,
    ).toBe('Edge · Windows');
    expect(
      resumirNavegador(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      ),
    ).toEqual({ texto: 'Safari · iOS', movil: true });
    expect(resumirNavegador('PostmanRuntime/7.42.0').texto).toBe('PostmanRuntime');
    expect(resumirNavegador(null).texto).toBe('Desconocido');
  });

  it('fechaDeAcceso da la fecha exacta y la relativa solo dentro de la semana', () => {
    const ahora = new Date(2026, 11, 22, 18, 0);
    const hoy = fechaDeAcceso(new Date(2026, 11, 22, 10, 24).toISOString(), ahora);
    expect(hoy).toEqual({ exacta: '22 Dic 2026, 10:24 AM', relativa: 'Hoy' });

    const antes = fechaDeAcceso(new Date(2026, 10, 18, 16, 5).toISOString(), ahora);
    expect(antes).toEqual({ exacta: '18 Nov 2026, 04:05 PM', relativa: null });
  });
});
