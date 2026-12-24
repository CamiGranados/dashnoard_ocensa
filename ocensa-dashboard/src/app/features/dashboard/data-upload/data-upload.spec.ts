import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { LoginResponse } from '../../../core/models/auth.model';
import { DataChangeRequest } from '../../../core/models/data-change-request.model';
import { FilesStore } from '../../../core/services/file-store.service';
import { SessionService } from '../../../core/services/session.service';
import { DataUpload } from './data-upload';

const SOLICITUDES = `${environment.apiUrl}/LoadFile/solicitudes`;

function sesion(roleName: string): LoginResponse {
  return { token: 'abc', expiresAt: '2999-01-01T00:00:00Z', user: { roleName } } as LoginResponse;
}

const SOLICITUD: DataChangeRequest = {
  id: 15,
  fileName: 'microbiologia.xlsx',
  summary: '3 registro(s) a modificar y 0 a agregar.',
  status: 'Pendiente',
  requestedAt: '2026-12-24T15:00:00Z',
  requestedByName: 'Luis Rojas',
  requestedByEmail: 'luis.rojas@ocensa.com.co',
  reviewedAt: null,
  reviewedByName: null,
  reviewComment: null,
};

describe('DataUpload', () => {
  let fixture: ComponentFixture<DataUpload>;
  let host: HTMLElement;
  let http: HttpTestingController;
  /** Query params de la ruta (`?solicitud=ID`). */
  let query: BehaviorSubject<ParamMap>;

  async function crear(params: Record<string, string> = {}): Promise<void> {
    query.next(convertToParamMap(params));
    fixture = TestBed.createComponent(DataUpload);
    host = fixture.nativeElement;
    fixture.detectChanges();
  }

  /**
   * Espera a que la solicitud y su archivo ya estén en pantalla. Sin whenStable: la campana del
   * Admin y las vistas del dashboard dejan peticiones pendientes que no son de esta prueba.
   */
  async function mostrada(): Promise<void> {
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(host.querySelector('.file-card')).not.toBeNull();
    });
  }

  const boton = (texto: string) =>
    Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes(texto),
    );

  beforeEach(async () => {
    sessionStorage.clear();
    query = new BehaviorSubject(convertToParamMap({}));
    await TestBed.configureTestingModule({
      imports: [DataUpload],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: query } },
      ],
    }).compileComponents();
    // Sin http.verify(): las vistas del dashboard que esta pantalla recarga (y la campana del
    // Admin) son servicios en root que hacen sus propias peticiones; aquí no importan.
    http = TestBed.inject(HttpTestingController);
  });

  it('sin archivo invita a seleccionar uno', async () => {
    await crear();
    expect(host.textContent).toContain('No hay archivo cargado');
    expect(boton('Seleccionar archivo')).toBeTruthy();
  });

  it('a un Operador, la actualización le ofrece "Enviar para aprobación"', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Operador'));
    TestBed.inject(FilesStore).setImportType('actualizacion');
    await crear();

    expect(host.textContent).toContain('Enviar para aprobación');
    expect(host.textContent).toContain('Requiere aprobación');
  });

  it('a un Admin, la actualización se aplica directo', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Admin'));
    TestBed.inject(FilesStore).setImportType('actualizacion');
    await crear();

    expect(host.textContent).toContain('Actualizar datos ya cargados');
    expect(host.textContent).not.toContain('Enviar para aprobación');
  });

  it('con ?solicitud=ID muestra quién la envió y ofrece aprobar o rechazar', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Admin'));
    await crear({ solicitud: '15' });

    http.expectOne(`${SOLICITUDES}/15`).flush(SOLICITUD);
    http.expectOne(`${SOLICITUDES}/15/archivo`).flush(new Blob(['no es un excel']));
    await mostrada();

    expect(host.textContent).toContain('Solicitud de actualización');
    expect(host.textContent).toContain('Luis Rojas');
    expect(host.textContent).toContain('3 registro(s) a modificar');
    expect(boton('Rechazar')).toBeTruthy();
    expect(boton('Aprobar y aplicar cambios')).toBeTruthy();
    // En revisión no se cambia ni se quita el archivo.
    expect(boton('Cambiar archivo')).toBeUndefined();
    expect(boton('Quitar archivo')).toBeUndefined();
  });

  it('muestra el antes y después de cada celda que cambiaría', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Admin'));
    await crear({ solicitud: '15' });

    http.expectOne(`${SOLICITUDES}/15`).flush(SOLICITUD);
    http.expectOne(`${SOLICITUDES}/15/archivo`).flush(new Blob(['x']));
    const cambios = await vi.waitFor(() => http.expectOne(`${SOLICITUDES}/15/cambios`));
    cambios.flush({
      total: 2,
      cambios: [
        { origen: 'Ocensa', tanque: 'TK-101', fecha: '12/03/2026', punto: 'Facilidad A', campo: 'BSR (bact/ml)', antes: '120', despues: '150', agregado: false },
        { origen: 'Ocensa', tanque: 'TK-205', fecha: '14/03/2026', punto: 'Facilidad B', campo: 'pH', antes: null, despues: '7,2', agregado: true },
      ],
    });

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(host.querySelectorAll('.changes__table tbody tr').length).toBe(2);
    });
    const filas = Array.from(host.querySelectorAll('.changes__table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => td.textContent!.trim()),
    );
    expect(filas[0]).toEqual(['TK-101', '12/03/2026', 'Ocensa', 'Facilidad A', 'BSR (bact/ml)', '120', '150']);
    expect(filas[1]).toEqual(['TK-205', '14/03/2026', 'Ocensa', 'Facilidad B', 'pH', 'Nuevo', '7,2']);
    expect(host.textContent).toContain('2 cambio(s)');
  });

  it('si el archivo ya no se puede aplicar, lo dice en lugar de la tabla', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Admin'));
    await crear({ solicitud: '15' });

    http.expectOne(`${SOLICITUDES}/15`).flush(SOLICITUD);
    http.expectOne(`${SOLICITUDES}/15/archivo`).flush(new Blob(['x']));
    const cambios = await vi.waitFor(() => http.expectOne(`${SOLICITUDES}/15/cambios`));
    cambios.flush(
      { exito: false, mensaje: '1 día(s) del archivo no existen en la base de datos y no se actualizó nada.', errores: [] },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(host.textContent).toContain('1 día(s) del archivo no existen');
    });
    expect(host.textContent).toContain('puede rechazarla');
  });

  it('una solicitud ya resuelta no se puede aprobar ni rechazar', async () => {
    TestBed.inject(SessionService).iniciar(sesion('Admin'));
    await crear({ solicitud: '15' });

    http.expectOne(`${SOLICITUDES}/15`).flush({
      ...SOLICITUD,
      status: 'Rechazada',
      reviewedByName: 'Ana Duarte',
      reviewedAt: '2026-12-24T16:00:00Z',
      reviewComment: 'Fechas erradas',
    });
    http.expectOne(`${SOLICITUDES}/15/archivo`).flush(new Blob(['x']));
    await mostrada();

    expect(host.textContent).toContain('Rechazada por Ana Duarte');
    expect(host.textContent).toContain('Fechas erradas');
    // Ya resuelta: no se calcula el "antes → después".
    http.expectNone(`${SOLICITUDES}/15/cambios`);
    expect(host.textContent).not.toContain('Cambios que se aplicarían');
    expect(boton('Rechazar')?.disabled).toBe(true);
    expect(boton('Aprobar y aplicar cambios')?.disabled).toBe(true);
  });
});
