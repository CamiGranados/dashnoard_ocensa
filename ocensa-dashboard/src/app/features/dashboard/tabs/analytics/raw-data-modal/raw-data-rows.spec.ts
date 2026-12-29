import { MicroRecordDto } from '../../../../../core/models/microbiology.model';
import { buildRawDataRows } from './raw-data-rows';

function registro(cambios: Partial<MicroRecordDto>): MicroRecordDto {
  return {
    date: '2026-03-17T00:00:00',
    bsrPlanct: 0,
    bpaPlanct: 0,
    bhtPlanct: 0,
    bAntPlanct: 0,
    thpsPercent: null,
    standardSamplingType: 'Seguimiento',
    samplingPoint: 'DO',
    ...cambios,
  };
}

describe('buildRawDataRows', () => {
  it('ordena de la más antigua a la más reciente y conserva los conteos crudos', () => {
    const filas = buildRawDataRows([
      registro({ date: '2026-03-25T00:00:00', standardSamplingType: 'Prebache' }),
      registro({ bsrPlanct: 10000, bpaPlanct: 100000, bhtPlanct: null, bAntPlanct: 10, thpsPercent: 0.7 }),
    ]);

    expect(filas.map((f) => f.fecha)).toEqual(['17 Mar 2026', '25 Mar 2026']);
    expect(filas[0]).toEqual({
      fecha: '17 Mar 2026',
      tipo: 'Seguimiento',
      punto: 'DO',
      bsr: 10000,
      bpa: 100000,
      bht: null,
      bant: 10,
      thps: 0.7,
      controlado: false,
    });
  });

  it('omite otros tipos de muestreo y muestras sin conteos, pero no las que dan 0', () => {
    const sinConteos = { bsrPlanct: null, bpaPlanct: null, bhtPlanct: null, bAntPlanct: null };
    const filas = buildRawDataRows([
      registro({ standardSamplingType: 'No disponible por OPS' }),
      registro(sinConteos),
      registro({ samplingPoint: 'DC' }),
    ]);

    expect(filas).toHaveLength(1);
    expect(filas[0].punto).toBe('DC');
  });

  it('marca controlada la muestra con todos los grupos medidos en 10² o menos', () => {
    const [enElLimite, sobreElLimite, conFaltantes] = buildRawDataRows([
      registro({ bsrPlanct: null, bhtPlanct: 10 }),
      registro({ bAntPlanct: 101 }),
      registro({ bsrPlanct: 100, bpaPlanct: 100, bhtPlanct: 100, bAntPlanct: 100 }),
    ]);

    expect(enElLimite.controlado).toBe(true);
    expect(sobreElLimite.controlado).toBe(false);
    expect(conFaltantes.controlado).toBe(true);
  });
});
