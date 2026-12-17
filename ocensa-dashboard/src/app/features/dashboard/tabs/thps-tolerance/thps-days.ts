import { ThpsChartRow } from '../../../../core/models/thps-review.model';

// Funciones puras (sin Angular ni Chart.js) que agrupan los registros por fecha. El eje X de las
// 3 bandas es el ÍNDICE de la fecha, no el tiempo real: Pre y Post se toman con 1-2 días de
// diferencia y en un eje proporcional al tiempo sus barras se montan unas sobre otras.

/** Filtro del selector de la banda de microbiología. */
export type SamplingPointFilter = 'DO' | 'DC' | 'ALL';

export type ThpsValueKey = Exclude<keyof ThpsChartRow, 'timestamp' | 'samplingPoint'>;

/** Una fecha del eje X con todos sus registros (puede traer DO, DC y los de otra empresa). */
export interface ThpsDay {
  timestamp: number;
  rows: ThpsChartRow[];
}

export interface DayPoint {
  /** Índice de la fecha en el eje X. */
  x: number;
  y: number;
}

/** "Carril" de barras dentro de una fecha: punto de muestreo y nº de repetición en ese punto. */
export interface SamplingLane {
  point: string;
  repeat: number;
}

const POINT_ORDER = ['DO', 'DC'];

function pointRank(point: string): number {
  const rank = POINT_ORDER.indexOf(point);
  return rank === -1 ? POINT_ORDER.length : rank;
}

/** Agrupa las filas (ya ordenadas por fecha) en una entrada por día, con DO antes que DC. */
export function groupByDay(rows: ThpsChartRow[]): ThpsDay[] {
  const days: ThpsDay[] = [];
  for (const row of rows) {
    const last = days.at(-1);
    if (last?.timestamp === row.timestamp) last.rows.push(row);
    else days.push({ timestamp: row.timestamp, rows: [row] });
  }
  for (const { rows: sameDay } of days) {
    sameDay.sort((a, b) => pointRank(a.samplingPoint) - pointRank(b.samplingPoint));
  }
  return days;
}

/**
 * Puntos de una serie que es de la operación diaria (dosis, FWV): DO y DC repiten el mismo valor,
 * así que se emite una sola vez por fecha. Si hay valores distintos salen todos, el menor al final:
 * se pinta encima y la barra mayor no lo tapa.
 */
export function dayPoints(days: ThpsDay[], key: ThpsValueKey): DayPoint[] {
  return days.flatMap((day, x) =>
    [...new Set(day.rows.map((r) => r[key]))]
      .filter((y) => y != null)
      .sort((a, b) => b - a)
      .map((y) => ({ x, y })),
  );
}

export function matchesPoint(row: ThpsChartRow, filter: SamplingPointFilter): boolean {
  return filter === 'ALL' || row.samplingPoint === filter;
}

function rowsAt(day: ThpsDay, point: string): ThpsChartRow[] {
  return day.rows.filter((r) => r.samplingPoint === point);
}

/**
 * Carriles necesarios para que ninguna medición tape a otra: uno por punto de muestreo, más los
 * que hagan falta si una fecha trae dos registros del mismo punto (p. ej. de dos empresas).
 */
export function samplingLanes(days: ThpsDay[], filter: SamplingPointFilter): SamplingLane[] {
  const repeats = new Map<string, number>();
  for (const day of days) {
    for (const { samplingPoint: point } of day.rows.filter((r) => matchesPoint(r, filter))) {
      repeats.set(point, Math.max(repeats.get(point) ?? 0, rowsAt(day, point).length));
    }
  }
  return [...repeats]
    .sort(([a], [b]) => pointRank(a) - pointRank(b))
    .flatMap(([point, count]) => Array.from({ length: count }, (_, repeat) => ({ point, repeat })));
}

/** Puntos de una bacteria en un carril. */
export function lanePoints(days: ThpsDay[], key: ThpsValueKey, lane: SamplingLane): DayPoint[] {
  return days.flatMap((day, x) => {
    const y = rowsAt(day, lane.point)[lane.repeat]?.[key];
    return y == null ? [] : [{ x, y }];
  });
}
