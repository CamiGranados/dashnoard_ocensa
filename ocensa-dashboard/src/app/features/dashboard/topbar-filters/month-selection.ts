/** Valor de la opción "Todos los meses" en el select de mes (los meses reales van de 1 a 12). */
export const ALL_MONTHS = 0;

/**
 * "Todos los meses" es excluyente con los meses sueltos: marcarla limpia los demás y marcar un
 * mes la quita. Sin nada marcado, o con los 12 meses, se vuelve a "Todos los meses". El resultado
 * va en orden de calendario (no en el de los clics), que es como se lee en el select.
 */
export function normalizeMonthSelection(previous: number[], next: number[]): number[] {
  const allJustChecked = next.includes(ALL_MONTHS) && !previous.includes(ALL_MONTHS);
  const months = toMonthsFilter(next).sort((a, b) => a - b);

  if (allJustChecked || months.length === 0 || months.length === 12) return [ALL_MONTHS];
  return months;
}

/** Selección del select → filtro `months` del backend, que con el arreglo vacío trae todos. */
export function toMonthsFilter(selection: number[]): number[] {
  return selection.filter((month) => month !== ALL_MONTHS);
}
