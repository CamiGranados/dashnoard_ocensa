/** Años y meses (1-12) del filtro global. Vacío o null = todos. `DashboardFilters` encaja aquí. */
export interface PeriodFilter {
  years: readonly number[] | null;
  months: readonly number[];
}

export const FULL_PERIOD: PeriodFilter = { years: null, months: [] };

/** Ordinal de mes contiguo (año * 12 + mes0): permite recorrer meses sin saltos entre años. */
export function monthOrdinal(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

/** ¿El filtro pidió ese mes? Si no, que no haya datos no significa que no los haya en la base. */
export function isRequestedMonth(ordinal: number, { years, months }: PeriodFilter): boolean {
  return (
    (!years?.length || years.includes(Math.floor(ordinal / 12))) &&
    (!months.length || months.includes((ordinal % 12) + 1))
  );
}

/**
 * ¿Entre los meses de `from` y `to` hay alguno que el filtro dejó fuera? Entonces pueden faltar
 * registros de por medio y los dos no se pueden tratar como consecutivos.
 */
export function skipsMonthBetween(from: Date, to: Date, period: PeriodFilter): boolean {
  const end = monthOrdinal(to);
  for (let ordinal = monthOrdinal(from) + 1; ordinal < end; ordinal++) {
    if (!isRequestedMonth(ordinal, period)) return true;
  }
  return false;
}
