import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { LoginResponse } from '../../core/models/auth.model';
import { Limit } from '../../core/models/limit.model';
import { SessionService } from '../../core/services/session.service';
import { OperationalLimits } from './operational-limits';

/** Agregar y editar exigen Admin u Operador: las pruebas corren con sesión de Operador. */
function sesion(roleName: string): LoginResponse {
  return { token: 'abc', expiresAt: '2999-01-01T00:00:00Z', user: { roleName } } as LoginResponse;
}

const URL = `${environment.apiUrl}/limits`;

const H2S: Limit = {
  id: 2,
  variableKey: 'h2S',
  variableName: 'H2S',
  minValue: 0,
  maxValue: 0.5,
  dateRegistered: '2026-12-16T12:00:00Z',
};

describe('OperationalLimits', () => {
  let fixture: ComponentFixture<OperationalLimits>;
  let host: HTMLElement;
  let http: HttpTestingController;

  /** Deja correr las promesas pendientes (la de `submitHook`). */
  const esperar = () => new Promise((resolve) => setTimeout(resolve));

  async function responderListado(limites: Limit[]): Promise<void> {
    await esperar();
    TestBed.tick();
    http.expectOne({ method: 'GET', url: URL }).flush(limites);
    await fixture.whenStable();
  }

  function escribir(id: string, valor: string): void {
    const el = host.querySelector<HTMLInputElement>(`#${id}`)!;
    el.value = valor;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('blur'));
  }

  async function enviar(): Promise<void> {
    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    await esperar();
    fixture.detectChanges();
  }

  async function clic(selector: string): Promise<void> {
    host.querySelector<HTMLElement>(selector)!.click();
    await fixture.whenStable();
  }

  const modal = () => host.querySelector('[role="dialog"]');
  const errores = () =>
    Array.from(host.querySelectorAll('.register-modal__error')).map((e) => e.textContent!.trim());

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [OperationalLimits],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    TestBed.inject(SessionService).iniciar(sesion('Operador'));
    fixture = TestBed.createComponent(OperationalLimits);
    host = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    await responderListado([H2S]);
  });

  afterEach(() => http.verify());

  it('muestra cada variable con su mínimo y su máximo', () => {
    const celdas = Array.from(host.querySelectorAll('.user-list__row td')).map((td) =>
      td.textContent!.trim(),
    );
    expect(celdas.slice(0, 3)).toEqual(['H2S', '0', '0.5']);
    expect(host.querySelector('.user-list__footer-start')?.textContent).toContain('1-1');
  });

  it('Solo lectura ve la tabla pero no puede agregar ni editar', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Solo lectura'));
    await fixture.whenStable();

    expect(host.querySelector('.user-list__row')).not.toBeNull();
    expect(host.textContent).not.toContain('Agregar variable');
    expect(host.querySelector('[aria-label^="Editar límites"]')).toBeNull();
  });

  it('agrega una variable con POST y recarga la tabla', async () => {
    await clic('.user-list__add-btn');
    escribir('limit-variable', '  Cloruros ');
    escribir('limit-min', '0');
    escribir('limit-max', '250.5');
    await enviar();

    const post = http.expectOne({ method: 'POST', url: URL });
    expect(post.request.body).toEqual({ variableName: 'Cloruros', minValue: 0, maxValue: 250.5 });
    const creado: Limit = { ...H2S, id: 7, variableKey: null, variableName: 'Cloruros' };
    post.flush(creado);
    await responderListado([H2S, creado]);

    expect(modal()).toBeNull();
    expect(host.querySelectorAll('.user-list__row').length).toBe(2);
  });

  it('edita con PUT a partir de los valores actuales', async () => {
    await clic('.user-list__action button');
    expect(host.querySelector<HTMLInputElement>('#limit-variable')!.value).toBe('H2S');
    expect(host.querySelector<HTMLInputElement>('#limit-max')!.value).toBe('0.5');

    escribir('limit-max', '0.75');
    await enviar();

    const put = http.expectOne({ method: 'PUT', url: `${URL}/2` });
    expect(put.request.body).toEqual({ variableName: 'H2S', minValue: 0, maxValue: 0.75 });
    put.flush({ ...H2S, maxValue: 0.75 });
    await responderListado([{ ...H2S, maxValue: 0.75 }]);

    expect(modal()).toBeNull();
  });

  it('no envía si faltan datos o el máximo no es mayor que el mínimo', async () => {
    await clic('.user-list__add-btn');
    await enviar();
    expect(errores()).toEqual(Array(3).fill('Este campo es obligatorio.'));

    escribir('limit-variable', 'Cloruros');
    escribir('limit-min', '10');
    escribir('limit-max', '10');
    await enviar();
    expect(errores()).toEqual(['El límite máximo debe ser mayor que el mínimo.']);
  });

  it('un 409 se muestra debajo de "Variable" y el modal sigue abierto', async () => {
    await clic('.user-list__add-btn');
    escribir('limit-variable', 'H2S');
    escribir('limit-min', '0');
    escribir('limit-max', '1');
    await enviar();

    http
      .expectOne({ method: 'POST', url: URL })
      .flush(
        { status: 409, errors: { VariableName: ['Ya existe un límite para esta variable.'] } },
        { status: 409, statusText: 'Conflict' },
      );
    await esperar();
    fixture.detectChanges();

    expect(errores()).toEqual(['Ya existe un límite para esta variable.']);
    expect(modal()).not.toBeNull();
  });
});
