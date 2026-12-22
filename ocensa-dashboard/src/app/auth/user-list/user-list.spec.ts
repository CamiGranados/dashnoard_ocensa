import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Confirmation, ConfirmationService, MenuItem, MessageService } from 'primeng/api';

import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result.model';
import { User, UserRequest } from '../../core/models/user.model';
import { SessionService } from '../../core/services/session.service';
import { UserList } from './user-list';
import { DEBOUNCE_BUSQUEDA_MS } from './user-list.config';

const API = environment.apiUrl;
const ROLES = [
  { id: 1, name: 'Admin' },
  { id: 2, name: 'Operador' },
  { id: 3, name: 'Solo lectura' },
];
const EMPRESAS = [
  { id: 9, name: 'Ocensa' },
  { id: 7, name: 'Corrosión CIC' },
];
const TOTAL = 23;

function usuario(id: number, cambios: Partial<User> = {}): User {
  return {
    id,
    firstName: `Nombre${id}`,
    lastName: 'Pérez',
    email: `usuario${id}@empresa.com`,
    companyId: 9,
    companyName: 'Ocensa',
    roleId: 2,
    roleName: 'Operador',
    isActive: true,
    hasPassword: false,
    lastAccessAt: null,
    createdAt: '2026-11-30T15:00:00Z',
    updatedAt: null,
    createdBy: null,
    ...cambios,
  };
}

/** Lo que respondería el backend para esa página con `total` usuarios en BD. */
function pagina(page: number, pageSize: number, total: number): PagedResult<User> {
  const desde = (page - 1) * pageSize;
  const cuantos = Math.max(0, Math.min(pageSize, total - desde));
  return {
    items: Array.from({ length: cuantos }, (_, i) => usuario(desde + i + 1)),
    totalCount: total,
    page,
    pageSize,
  };
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface UserListInterno {
  onPage(e: { first: number; rows: number }): void;
  cambiarFilasPorPagina(n: number): void;
  onBuscar(texto: string): void;
  guardarUsuario(usuario: UserRequest): Promise<void>;
  itemsDelMenu(usuario: User): MenuItem[];
  onEditar(usuario: User): void;
}

const SOLICITUD: UserRequest = {
  firstName: 'Ana',
  lastName: 'Duarte',
  email: 'ana@ocensa.com.co',
  companyId: 9,
  roleId: 1,
};

describe('UserList', () => {
  let fixture: ComponentFixture<UserList>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let cmp: UserListInterno;
  let primeraPeticion: TestRequest;

  /** Deja que el httpResource lance su petición y devuelve la pendiente de `GET /users`. */
  function peticionListado(): TestRequest {
    TestBed.tick();
    return http.expectOne((r) => r.method === 'GET' && r.url === `${API}/users`);
  }

  async function responder(req: TestRequest, total = TOTAL): Promise<void> {
    const page = Number(req.request.params.get('page'));
    const pageSize = Number(req.request.params.get('pageSize'));
    req.flush(pagina(page, pageSize, total));
    await fixture.whenStable();
  }

  const filas = () => host.querySelectorAll('tr.user-list__row');
  const pie = () => host.querySelector('.user-list__footer-start')?.textContent ?? '';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(UserList);
    host = fixture.nativeElement;
    cmp = fixture.componentInstance as unknown as UserListInterno;
    http = TestBed.inject(HttpTestingController);

    http.expectOne(`${API}/Tanks/listCompanies`).flush(EMPRESAS);
    http.expectOne(`${API}/roles`).flush(ROLES);
    primeraPeticion = peticionListado();
    await responder(primeraPeticion);
  });

  afterEach(() => http.verify());

  it('pide la página 1 al servidor y muestra el total en el badge', () => {
    const params = primeraPeticion.request.params;
    expect(params.get('page')).toBe('1');
    expect(params.get('pageSize')).toBe('10');
    expect(params.has('search')).toBe(false);

    expect(host.querySelector('.user-list__count')?.textContent?.trim()).toBe('23 Registros');
    expect(filas().length).toBe(10);
    expect(pie()).toContain('1-10');
  });

  it('muestra empresa, el rol con el nombre del backend y "Nunca" sin último acceso', () => {
    const fila = filas()[0];
    expect(fila.textContent).toContain('Nombre1 Pérez');
    expect(fila.textContent).toContain('Ocensa');
    expect(fila.textContent).toContain('Operador');
    expect(fila.textContent).toContain('Nunca');
    expect(fila.textContent).toContain('Activo');
    expect(fila.querySelector('.user-list__rol--operacion')).toBeTruthy();
  });

  it('paginar pide la página correspondiente al servidor', async () => {
    cmp.onPage({ first: 20, rows: 10 });
    const req = peticionListado();
    expect(req.request.params.get('page')).toBe('3');
    await responder(req);

    expect(filas().length).toBe(3);
    expect(pie()).toContain('21-23');
  });

  it('cambiar filas por página vuelve a la página 1', async () => {
    cmp.onPage({ first: 10, rows: 10 });
    await responder(peticionListado());

    cmp.cambiarFilasPorPagina(25);
    const req = peticionListado();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('25');
    await responder(req);

    expect(filas().length).toBe(23);
    expect(pie()).toContain('1-23');
  });

  it('la búsqueda espera a que se deje de escribir, va al servidor y vuelve a la página 1', async () => {
    cmp.onPage({ first: 10, rows: 10 });
    await responder(peticionListado());

    cmp.onBuscar('a');
    cmp.onBuscar('ana ');
    TestBed.tick();
    http.expectNone(`${API}/users`);

    await esperar(DEBOUNCE_BUSQUEDA_MS + 50);
    const req = peticionListado();
    expect(req.request.params.get('search')).toBe('ana');
    expect(req.request.params.get('page')).toBe('1');
    await responder(req, 0);

    expect(filas().length).toBe(0);
    expect(host.querySelector('.user-list__empty')?.textContent).toContain(
      'No hay usuarios que coincidan con «ana»',
    );
  });

  it('"Agregar usuario" abre el modal con las empresas y roles del backend', async () => {
    host.querySelector<HTMLButtonElement>('.user-list__add-btn')!.click();
    await fixture.whenStable();

    const opciones = (sufijo: string) =>
      Array.from(
        host.querySelectorAll<HTMLOptionElement>(
          `app-register-user-modal select[id$="-${sufijo}"] option`,
        ),
      ).map((o) => o.textContent!.trim());
    expect(opciones('empresa')).toEqual(['Seleccione una empresa', 'Corrosión CIC', 'Ocensa']);
    expect(opciones('rol')).toEqual(['Seleccione un rol', 'Admin', 'Operador', 'Solo lectura']);
  });

  it('al registrar: POST /users, notificación de éxito y recarga del listado', async () => {
    const mensajes = fixture.debugElement.injector.get(MessageService);
    const add = vi.spyOn(mensajes, 'add');

    const promesa = cmp.guardarUsuario(SOLICITUD);
    const post = http.expectOne({ method: 'POST', url: `${API}/users` });
    expect(post.request.body).toEqual(SOLICITUD);
    post.flush({
      user: usuario(99, { firstName: 'Ana', lastName: 'Duarte', email: 'ana@ocensa.com.co' }),
      invitationSent: true,
    });
    await promesa;

    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Usuario registrado' }),
    );
    await responder(peticionListado());
  });

  it('si el usuario se crea pero el correo falla, avisa que hay que reenviar la invitación', async () => {
    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');

    const promesa = cmp.guardarUsuario(SOLICITUD);
    http
      .expectOne({ method: 'POST', url: `${API}/users` })
      .flush({ user: usuario(99), invitationSent: false });
    await promesa;

    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
        summary: 'Usuario registrado sin correo de invitación',
      }),
    );
    await responder(peticionListado());
  });

  it('menú: "Reenviar invitación" sin contraseña; "Bloquear" o "Desbloquear" según el estado', () => {
    const etiquetas = (u: User) => cmp.itemsDelMenu(u).map((i) => i.label ?? '—');
    expect(etiquetas(usuario(1, { hasPassword: false }))).toEqual([
      'Reenviar invitación',
      '—',
      'Bloquear usuario',
    ]);
    expect(etiquetas(usuario(2, { hasPassword: true }))).toEqual(['Bloquear usuario']);
    // Bloqueado: no se le reenvía la invitación (el backend la rechaza) hasta desbloquearlo.
    expect(etiquetas(usuario(3, { isActive: false, hasPassword: false }))).toEqual([
      'Desbloquear usuario',
    ]);
  });

  it('un usuario bloqueado se muestra como "Bloqueado"', async () => {
    cmp.onPage({ first: 10, rows: 10 });
    const req = peticionListado();
    req.flush({ items: [usuario(11, { isActive: false })], totalCount: 11, page: 2, pageSize: 10 });
    await fixture.whenStable();

    const estado = host.querySelector('tr.user-list__row .user-list__estado');
    expect(estado?.textContent).toContain('Bloqueado');
    expect(estado?.classList).toContain('user-list__estado--bloqueado');
  });

  it('"Bloquear usuario" pide confirmación y, al aceptar, hace PATCH y recarga', async () => {
    const confirm = vi
      .spyOn(fixture.debugElement.injector.get(ConfirmationService), 'confirm')
      .mockImplementation((c: Confirmation) => {
        c.accept?.();
        return fixture.debugElement.injector.get(ConfirmationService);
      });
    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');

    cmp.itemsDelMenu(usuario(4)).find((i) => i.label === 'Bloquear usuario')!.command!({});
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ header: 'Bloquear usuario' }));

    const patch = http.expectOne({ method: 'PATCH', url: `${API}/users/4/status` });
    expect(patch.request.body).toEqual({ isActive: false });
    patch.flush(usuario(4, { isActive: false }));
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Usuario bloqueado' }),
    );
    await responder(peticionListado());
  });

  it('"Desbloquear usuario" hace PATCH sin pedir confirmación; si falla muestra el motivo', async () => {
    const confirm = vi.spyOn(fixture.debugElement.injector.get(ConfirmationService), 'confirm');
    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');
    const desbloquear = cmp
      .itemsDelMenu(usuario(6, { isActive: false, hasPassword: true }))
      .find((i) => i.label === 'Desbloquear usuario')!;

    desbloquear.command!({});
    const patch = http.expectOne({ method: 'PATCH', url: `${API}/users/6/status` });
    expect(patch.request.body).toEqual({ isActive: true });
    patch.flush(usuario(6));
    expect(confirm).not.toHaveBeenCalled();
    expect(add).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Usuario desbloqueado' }),
    );
    await responder(peticionListado());

    desbloquear.command!({});
    http
      .expectOne({ method: 'PATCH', url: `${API}/users/6/status` })
      .flush(
        { status: 404, title: 'Usuario no encontrado.' },
        { status: 404, statusText: 'Not Found' },
      );
    expect(add).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'error', detail: 'Usuario no encontrado.' }),
    );
  });

  it('"Editar" abre el modal con los datos del usuario y guarda con PUT sin volver a la página 1', async () => {
    cmp.onPage({ first: 10, rows: 10 });
    await responder(peticionListado());

    cmp.onEditar(usuario(12));
    await fixture.whenStable();
    expect(host.querySelector('app-register-user-modal h2')?.textContent).toContain('Editar Usuario');
    expect(
      host.querySelector<HTMLInputElement>('app-register-user-modal input[id$="-correo"]')?.value,
    ).toBe('usuario12@empresa.com');

    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');
    const promesa = cmp.guardarUsuario(SOLICITUD);
    const put = http.expectOne({ method: 'PUT', url: `${API}/users/12` });
    expect(put.request.body).toEqual(SOLICITUD);
    put.flush(usuario(12, { firstName: 'Ana', lastName: 'Duarte' }));
    await promesa;

    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Usuario actualizado' }),
    );
    const recarga = peticionListado();
    expect(recarga.request.params.get('page')).toBe('2');
    await responder(recarga);
  });

  it('"Historial de accesos" abre el modal y pide el historial de ese usuario', async () => {
    host.querySelectorAll<HTMLButtonElement>('.user-list__action button')[1].click();
    // Sin whenStable aquí: esperaría a la petición pendiente del historial.
    TestBed.tick();

    const req = http.expectOne((r) => r.url === `${API}/users/1/access-history`);
    expect(req.request.params.get('page')).toBe('1');
    req.flush({ items: [], totalCount: 0, page: 1, pageSize: 10 });
    await fixture.whenStable();

    const modal = host.querySelector('app-access-history-modal');
    expect(modal?.textContent).toContain('Historial de Accesos');
    expect(modal?.textContent).toContain('Este usuario aún no ha iniciado sesión.');
  });

  it('"Reenviar invitación" llama al backend y notifica; si falla muestra el motivo', async () => {
    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');
    const reenviar = cmp.itemsDelMenu(usuario(5)).find((i) => i.label === 'Reenviar invitación')!;

    reenviar.command!({});
    http.expectOne({ method: 'POST', url: `${API}/users/5/resend-invitation` }).flush(null);
    expect(add).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Invitación reenviada' }),
    );

    reenviar.command!({});
    http
      .expectOne({ method: 'POST', url: `${API}/users/5/resend-invitation` })
      .flush(
        { status: 503, title: 'No se pudo enviar el correo de invitación. Intente de nuevo más tarde.' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    expect(add).toHaveBeenLastCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'No se pudo enviar el correo de invitación. Intente de nuevo más tarde.',
      }),
    );
  });

  it('si el POST responde 409, rechaza con el error para que el modal lo pinte en "Correo"', async () => {
    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');

    const promesa = cmp.guardarUsuario(SOLICITUD);
    http
      .expectOne({ method: 'POST', url: `${API}/users` })
      .flush(
        { status: 409, errors: { Email: ['Ya existe un usuario con este correo.'] } },
        { status: 409, statusText: 'Conflict' },
      );

    await expect(promesa).rejects.toMatchObject({ status: 409 });
    expect(add).not.toHaveBeenCalled();
  });

  it('el administrador conectado no puede bloquearse a sí mismo: su menú queda vacío', () => {
    TestBed.inject(SessionService).iniciar({
      token: 't',
      expiresAt: '2999-01-01T00:00:00Z',
      user: usuario(3, { roleName: 'Admin', hasPassword: true }),
    });
    expect(cmp.itemsDelMenu(usuario(3, { hasPassword: true }))).toEqual([]);
    TestBed.inject(SessionService).cerrar();
  });

  it('los botones de solo icono llevan aria-label', () => {
    const botones = host.querySelectorAll<HTMLButtonElement>('.user-list__action button');
    expect(botones.length).toBe(30);
    botones.forEach((b) => expect(b.getAttribute('aria-label')).toBeTruthy());
  });
});

describe('UserList con un catálogo que no carga', () => {
  it('avisa con un toast en vez de dejar el select de roles vacío sin explicación', async () => {
    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(UserList);
    const http = TestBed.inject(HttpTestingController);
    const add = vi.spyOn(fixture.debugElement.injector.get(MessageService), 'add');

    http.expectOne(`${API}/Tanks/listCompanies`).flush(EMPRESAS);
    // p.ej. una API vieja que todavía no tiene RolesController
    http.expectOne(`${API}/roles`).flush(null, { status: 404, statusText: 'Not Found' });
    TestBed.tick();
    http.expectOne((r) => r.url === `${API}/users`).flush(pagina(1, 10, 0));
    await fixture.whenStable();

    expect(add).toHaveBeenCalledTimes(1);
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        summary: 'No se pudieron cargar las opciones de roles',
      }),
    );
    http.verify();
  });
});
