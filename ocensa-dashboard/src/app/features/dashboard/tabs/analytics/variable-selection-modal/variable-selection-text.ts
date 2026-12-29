import { VariableSignificance } from '../../../../../core/models/variable-selection.model';
import { chemLabel, formatBoxNumber } from '../../../../../shared/charts/boxplot-card/boxplot-card';

const P_FORMAT = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

export function formatPValue(p: number | null): string {
  if (p === null) return '—';
  return p < 0.0001 ? '< 0,0001' : P_FORMAT.format(p);
}

/** Diferencia con signo explícito: +2,74 / −21,08. */
export function formatDifference(n: number | null): string {
  if (n === null) return '—';
  const abs = formatBoxNumber(Math.abs(n));
  if (abs === formatBoxNumber(0)) return abs;
  return `${n > 0 ? '+' : '−'}${abs}`;
}

/** Lectura en una frase. `variables` llega ordenado de mayor a menor evidencia. */
export function selectionHeadline(variables: VariableSignificance[]): string {
  const evaluadas = variables.filter((v) => v.pValue !== null);
  if (!evaluadas.length) {
    return 'No hay datos suficientes para comparar los dos grupos con los filtros seleccionados.';
  }

  const primera = chemLabel(evaluadas[0].label);
  const significativas = evaluadas.filter((v) => v.significant).length;
  if (!significativas) {
    return `Ninguna variable muestra una diferencia significativa por sí sola; la más cercana es ${primera}.`;
  }
  return significativas === 1
    ? `1 de ${evaluadas.length} variables muestra una diferencia significativa: ${primera}.`
    : `${significativas} de ${evaluadas.length} variables muestran una diferencia significativa; la de mayor evidencia es ${primera}.`;
}
