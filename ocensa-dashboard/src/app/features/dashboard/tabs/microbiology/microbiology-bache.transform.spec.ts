import { describe, it, expect } from 'vitest';

import { buildBacheColumns, buildBacheGroups } from './microbiology-bache.transform';
import type { TimelinePoint } from './microbiology-timeline.transform';
import type { PeriodFilter } from '../../../../shared/utils/period-filter';

function point(
  date: Date,
  category: TimelinePoint['category'],
  samplingPoint = '',
): TimelinePoint {
  return {
    timestamp: date.getTime(),
    date,
    category,
    samplingPoint,
    thpsPercent: null,
    bsrPlanct: 1,
    bpaPlanct: null,
    bhtPlanct: null,
    bAntPlanct: null,
  };
}

const summary = (points: TimelinePoint[], period?: PeriodFilter) =>
  buildBacheGroups(points, period).map((g) => ({
    ultimo: g.ultimoBacheLabel,
    roles: g.samples.map((s) => s.roleLabel),
  }));

describe('buildBacheGroups', () => {
  it('sin filtro de meses, "último bache" es el Prebache anterior', () => {
    const points = [
      point(new Date(2025, 0, 23), 'Prebache'),
      point(new Date(2025, 5, 5), 'Prebache'),
    ];

    expect(summary(points).map((g) => g.ultimo)).toEqual(['—', '23/01/25']);
  });

  it('con meses salteados no arrastra el bache ni el "último bache" a través del hueco', () => {
    const points = [
      point(new Date(2025, 0, 23), 'Prebache'),
      point(new Date(2025, 6, 1), 'Seguimiento'), // es del bache de junio, que no se pidió
      point(new Date(2025, 6, 3), 'Prebache'),
      point(new Date(2025, 6, 21), 'Prebache'),
    ];

    expect(summary(points, { years: null, months: [1, 7] })).toEqual([
      { ultimo: '—', roles: ['Pre'] },
      { ultimo: '—', roles: ['Seg 1'] },
      { ultimo: '—', roles: ['Pre'] },
      { ultimo: '03/07/25', roles: ['Pre'] },
    ]);
  });

  it('con años salteados el primer bache del año siguiente no muestra uno de años atrás', () => {
    const points = [
      point(new Date(2022, 11, 21), 'Prebache'),
      point(new Date(2022, 11, 26), 'Prebache'),
      point(new Date(2025, 0, 10), 'Prebache'),
      point(new Date(2025, 0, 22), 'Prebache'),
    ];

    expect(summary(points, { years: [2025, 2022], months: [] }).map((g) => g.ultimo)).toEqual([
      '—',
      '21/12/22',
      '—',
      '10/01/25',
    ]);
  });

  it('los meses consecutivos del filtro sí encadenan, también de diciembre a enero', () => {
    const points = [
      point(new Date(2024, 11, 20), 'Prebache'),
      point(new Date(2025, 0, 10), 'Prebache'),
    ];

    expect(summary(points, { years: null, months: [1, 12] }).map((g) => g.ultimo)).toEqual(['—', '20/12/24']);
  });
});

describe('buildBacheColumns con puntos de muestreo DO/DC', () => {
  const roles = (points: TimelinePoint[]) =>
    buildBacheColumns(points).map((c) => c.samples.map((s) => s.roleLabel));

  it('rotula cada muestra con su punto y deja sin sufijo las que no lo registran', () => {
    const points = [
      point(new Date(2025, 9, 7), 'Prebache'),
      point(new Date(2025, 9, 21), 'Seguimiento', 'DC'),
      point(new Date(2025, 9, 21), 'Seguimiento', 'DO'),
    ];

    expect(roles(points)).toEqual([['Pre', 'Seg 1 DC', 'Seg 2 DO']]);
  });

  it('DO y DC del mismo día son una visita: un solo bache y una sola columna', () => {
    const points = [
      point(new Date(2025, 9, 15), 'Prebache', 'DO'),
      point(new Date(2025, 9, 17), 'Postbache', 'DC'),
      point(new Date(2025, 9, 17), 'Postbache', 'DO'),
      point(new Date(2025, 9, 21), 'Seguimiento', 'DC'),
      point(new Date(2025, 9, 21), 'Seguimiento', 'DO'),
    ];

    expect(roles(points)).toEqual([['Pre DO', 'Post DC', 'Post DO', 'Seg 1 DC', 'Seg 2 DO']]);
  });

  it('un segundo Postbache de otro día sí abre otro bache', () => {
    const points = [
      point(new Date(2025, 9, 15), 'Prebache', 'DO'),
      point(new Date(2025, 9, 17), 'Postbache', 'DO'),
      point(new Date(2025, 9, 19), 'Postbache', 'DO'),
    ];

    expect(roles(points)).toEqual([['Pre DO', 'Post DO'], ['Post DO']]);
  });

  it('parte el bache en columnas de 4 visitas', () => {
    const points = [
      point(new Date(2025, 9, 1), 'Prebache', 'DO'),
      ...[3, 5, 7, 9].map((d) => point(new Date(2025, 9, d), 'Seguimiento', 'DO')),
    ];

    expect(roles(points)).toEqual([
      ['Pre DO', 'Seg 1 DO', 'Seg 2 DO', 'Seg 3 DO'],
      ['Seg 4 DO'],
    ]);
  });
});
