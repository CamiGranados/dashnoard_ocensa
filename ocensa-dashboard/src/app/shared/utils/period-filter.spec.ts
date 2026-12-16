import { describe, it, expect } from 'vitest';

import { FULL_PERIOD, isRequestedMonth, skipsMonthBetween } from './period-filter';

const dec22 = new Date(2022, 11, 26);
const jan25 = new Date(2025, 0, 10);

describe('skipsMonthBetween', () => {
  it('sin filtro nunca hay hueco', () => {
    expect(skipsMonthBetween(dec22, jan25, FULL_PERIOD)).toBe(false);
  });

  it('años salteados dejan hueco; consecutivos no', () => {
    expect(skipsMonthBetween(dec22, jan25, { years: [2025, 2022], months: [] })).toBe(true);
    expect(skipsMonthBetween(dec22, jan25, { years: [2022, 2023, 2024, 2025], months: [] })).toBe(
      false,
    );
    expect(skipsMonthBetween(dec22, new Date(2023, 0, 5), { years: [2022, 2023], months: [] })).toBe(
      false,
    );
  });

  it('meses salteados dejan hueco aunque el año esté completo', () => {
    const from = new Date(2025, 0, 23);
    expect(skipsMonthBetween(from, new Date(2025, 5, 5), { years: [2025], months: [1, 6] })).toBe(
      true,
    );
    expect(skipsMonthBetween(from, new Date(2025, 1, 7), { years: [2025], months: [1, 2] })).toBe(
      false,
    );
  });
});

describe('isRequestedMonth', () => {
  it('exige que coincidan año y mes', () => {
    const period = { years: [2022, 2025], months: [1] };
    expect(isRequestedMonth(2025 * 12, period)).toBe(true);
    expect(isRequestedMonth(2024 * 12, period)).toBe(false);
    expect(isRequestedMonth(2025 * 12 + 1, period)).toBe(false);
  });
});
