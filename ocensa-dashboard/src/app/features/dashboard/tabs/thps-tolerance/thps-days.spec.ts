import { describe, it, expect } from 'vitest';

import { ThpsChartRow } from '../../../../core/models/thps-review.model';
import { dayPoints, groupByDay, lanePoints, samplingLanes } from './thps-days';

const D1 = new Date(2025, 9, 15).getTime();
const D2 = new Date(2025, 9, 17).getTime();

function row(
  timestamp: number,
  samplingPoint: string,
  values: Partial<ThpsChartRow> = {},
): ThpsChartRow {
  return {
    timestamp,
    samplingPoint,
    dosisReal: null,
    dosisProgramada: null,
    residualPct: null,
    fwvReportada: null,
    fwvEstimada: null,
    fwvCalculada: null,
    bant: null,
    bht: null,
    bpa: null,
    bsr: null,
    ...values,
  };
}

const days = groupByDay([
  row(D1, 'DO', { dosisReal: 900, bsr: 100 }),
  row(D2, 'DC', { dosisReal: 800, bsr: 0 }),
  row(D2, 'DO', { dosisReal: 800, bsr: 10000 }),
]);

describe('thps-days', () => {
  it('agrupa DO y DC de la misma fecha en un solo día del eje, DO primero', () => {
    expect(days.map((d) => d.rows.map((r) => r.samplingPoint))).toEqual([['DO'], ['DO', 'DC']]);
  });

  it('la dosis del día sale una sola vez aunque haya muestra DO y DC', () => {
    expect(dayPoints(days, 'dosisReal')).toEqual([
      { x: 0, y: 900 },
      { x: 1, y: 800 },
    ]);
  });

  it('con dos valores distintos en la fecha, el menor va al final para pintarse encima', () => {
    const residual = groupByDay([
      row(D1, 'DO', { residualPct: 1.6 }),
      row(D1, 'DC', { residualPct: 4 }),
    ]);
    expect(dayPoints(residual, 'residualPct').map((p) => p.y)).toEqual([4, 1.6]);
  });

  it('con "Ambos", DO y DC van en carriles distintos y el 0 se conserva', () => {
    const lanes = samplingLanes(days, 'ALL');
    expect(lanes.map((l) => l.point)).toEqual(['DO', 'DC']);
    expect(lanePoints(days, 'bsr', lanes[0])).toEqual([
      { x: 0, y: 100 },
      { x: 1, y: 10000 },
    ]);
    expect(lanePoints(days, 'bsr', lanes[1])).toEqual([{ x: 1, y: 0 }]);
  });

  it('el filtro deja sólo el punto elegido', () => {
    expect(samplingLanes(days, 'DC')).toEqual([{ point: 'DC', repeat: 0 }]);
    expect(samplingLanes(days, 'DO')).toEqual([{ point: 'DO', repeat: 0 }]);
  });

  it('dos registros del mismo punto y fecha (dos empresas) no se tapan', () => {
    const repeated = groupByDay([row(D1, '', { bsr: 10 }), row(D1, '', { bsr: 1000 })]);
    const lanes = samplingLanes(repeated, 'ALL');
    expect(lanes).toHaveLength(2);
    expect(lanes.map((l) => lanePoints(repeated, 'bsr', l)[0].y)).toEqual([10, 1000]);
  });
});
