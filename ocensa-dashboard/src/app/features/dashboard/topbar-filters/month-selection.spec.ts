import { describe, it, expect } from 'vitest';

import { ALL_MONTHS, normalizeMonthSelection, toMonthsFilter } from './month-selection';

describe('normalizeMonthSelection', () => {
  it('marcar un mes quita "Todos los meses"', () => {
    expect(normalizeMonthSelection([ALL_MONTHS], [ALL_MONTHS, 3])).toEqual([3]);
  });

  it('acumula varios meses en orden de calendario, no de clic', () => {
    expect(normalizeMonthSelection([6], [6, 1])).toEqual([1, 6]);
  });

  it('marcar "Todos los meses" limpia los meses sueltos', () => {
    expect(normalizeMonthSelection([1, 6], [1, 6, ALL_MONTHS])).toEqual([ALL_MONTHS]);
  });

  it('sin ningún mes marcado vuelve a "Todos los meses"', () => {
    expect(normalizeMonthSelection([1], [])).toEqual([ALL_MONTHS]);
    expect(normalizeMonthSelection([ALL_MONTHS], [])).toEqual([ALL_MONTHS]);
  });

  it('los 12 meses equivalen a "Todos los meses"', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => i + 1);
    expect(normalizeMonthSelection(twelve.slice(0, 11), twelve)).toEqual([ALL_MONTHS]);
  });
});

describe('toMonthsFilter', () => {
  it('"Todos los meses" se envía como arreglo vacío', () => {
    expect(toMonthsFilter([ALL_MONTHS])).toEqual([]);
    expect(toMonthsFilter([1, 6])).toEqual([1, 6]);
  });
});
