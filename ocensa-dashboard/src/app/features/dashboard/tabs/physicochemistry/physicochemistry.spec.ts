import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../../environments/environment';
import { Limit } from '../../../../core/models/limit.model';
import { PhysicalChemistryRecord } from '../../../../core/models/physicochemistry.model';
import { FiltersStateService } from '../../../../core/services/filters-state.service';
import { Physicochemistry } from './physicochemistry';

const API = environment.apiUrl;

function limite(variableKey: string | null, minValue: number | null, maxValue: number): Limit {
  return {
    id: 1,
    variableKey,
    variableName: 'Nombre editado por el usuario',
    minValue,
    maxValue,
    dateRegistered: '2026-12-16T12:00:00Z',
  };
}

const REGISTRO: PhysicalChemistryRecord = {
  date: '2026-05-23T00:00:00',
  temperatureC: 30,
  h2S: 0.6,
  ph: 7,
  conductivity: null,
  alkalinity: null,
  calcium: null,
  generalCorrosionRate: null,
  maximumStingSpeed: null,
  corrosionRateMean: null,
  maximumStingMean: null,
};

describe('Physicochemistry', () => {
  let component: Physicochemistry;
  let fixture: ComponentFixture<Physicochemistry>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Physicochemistry],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Physicochemistry);
    component = fixture.componentInstance;
    TestBed.tick();
  });

  const grafica = (key: string) => component.miniCharts().find((c) => c.key === key)!;
  const lineas = (key: string) =>
    (grafica(key).options['plugins'] as { limitLines: unknown }).limitLines;

  async function cargarRegistros(): Promise<void> {
    TestBed.inject(FiltersStateService).setFilters({ tank: '1' });
    TestBed.tick();
    http.expectOne(`${API}/Tanks/physical-chemistry`).flush({ data: [REGISTRO] });
    await Promise.resolve();
  }

  it('toma los límites del backend y los enlaza por variableKey, no por el nombre', async () => {
    http
      .expectOne(`${API}/limits`)
      .flush([limite('h2S', 0, 0.5), limite('ph', null, 7.5), limite(null, 100, 200)]);
    await cargarRegistros();

    expect(lineas('h2S')).toEqual({ min: 0, max: 0.5 });
    expect(grafica('h2S').hasAlert).toBe(true);

    // Sólo tiene máximo, y 7 no lo supera.
    expect(lineas('ph')).toEqual({ min: null, max: 7.5 });
    expect(grafica('ph').hasAlert).toBe(false);
  });

  it('si los límites no cargan, lo avisa y las gráficas quedan sin rango ni alertas', async () => {
    http.expectOne(`${API}/limits`).flush(null, { status: 500, statusText: 'Error' });
    await cargarRegistros();
    fixture.detectChanges();

    expect(lineas('h2S')).toEqual({ min: null, max: null });
    expect(component.miniCharts().some((c) => c.hasAlert)).toBe(false);
    expect(fixture.nativeElement.querySelector('.pq-limits-error')).not.toBeNull();
  });
});
