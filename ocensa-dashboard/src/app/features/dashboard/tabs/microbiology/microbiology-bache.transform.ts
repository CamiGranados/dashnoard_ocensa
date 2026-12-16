// microbiology-bache.transform.ts
// Funciones puras (sin Angular) que agrupan la serie temporal en "baches": cada Prebache abre
// un bache que absorbe el Postbache y los Seguimientos posteriores, hasta el siguiente Prebache.
// Cada bache se pinta en una o más columnas (máx. MAX_VISITS_PER_COLUMN visitas por columna;
// el desborde va a columnas contiguas con el mismo título "ÚLTIMO BACHE").

import { TimelinePoint, toLog10 } from './microbiology-timeline.transform';
import { FULL_PERIOD, skipsMonthBetween } from '../../../../shared/utils/period-filter';
import type { PeriodFilter } from '../../../../shared/utils/period-filter';

export type MicroVariableKey = 'bsrPlanct' | 'bpaPlanct' | 'bhtPlanct' | 'bAntPlanct';

const VARIABLE_KEYS: MicroVariableKey[] = ['bsrPlanct', 'bpaPlanct', 'bhtPlanct', 'bAntPlanct'];

export type BacheRole = 'Pre' | 'Post' | 'Seg';

export interface BacheSample {
  role: BacheRole;
  // Etiqueta que se muestra en el eje X, con el punto de muestreo si se registró:
  // 'Pre DO', 'Post', 'Seg 1 DC', 'Seg 2 DO'…
  roleLabel: string;
  samplingPoint: string;
  date: Date;
  // Fecha de toma de la muestra en formato corto dd/mm/aa (va debajo de roleLabel).
  dateLabel: string;
  thpsPercent: number | null;
  values: Record<MicroVariableKey, number | null>;
  logs: Record<MicroVariableKey, number | null>;
}

export interface BacheGroup {
  // Fecha del Prebache del bache ANTERIOR (el "último bache" respecto al actual). El primer
  // bache no tiene anterior -> null ('—'). Si el grupo no tiene Prebache propio (p.ej. un
  // Postbache suelto), se arrastra el valor vigente -> la fecha "se repite".
  ultimoBacheDate: Date | null;
  ultimoBacheLabel: string;
  // Prebache propio del bache (o el vigente si no lo tiene). Lo usan las columnas de
  // continuación: sus seguimientos ya tienen como "último bache" a este.
  prebacheDate: Date | null;
  prebacheLabel: string;
  // Muestras del ciclo ordenadas cronológicamente (Pre, Post, Seg 1, Seg 2…).
  samples: BacheSample[];
}

// Máximo de visitas (Pre/Post/Seg) por columna. DO y DC del mismo día son una sola visita: van
// siempre juntos y la columna se ensancha según sus puntos (ver .micro-bache-col).
export const MAX_VISITS_PER_COLUMN = 4;

export interface BacheColumn {
  ultimoBacheDate: Date | null;
  ultimoBacheLabel: string;
  // Trozo de las muestras del bache (<= MAX_VISITS_PER_COLUMN visitas), en orden cronológico.
  // Cada muestra lleva su propio thpsPercent -> el residual se grafica muestra a muestra.
  samples: BacheSample[];
}

function formatShortDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function toSample(point: TimelinePoint, role: BacheRole): BacheSample {
  const values = {} as Record<MicroVariableKey, number | null>;
  const logs = {} as Record<MicroVariableKey, number | null>;
  for (const key of VARIABLE_KEYS) {
    values[key] = point[key];
    logs[key] = toLog10(point[key]);
  }
  return {
    role,
    roleLabel: role,
    samplingPoint: point.samplingPoint,
    date: point.date,
    dateLabel: formatShortDate(point.date),
    thpsPercent: point.thpsPercent,
    values,
    logs,
  };
}

interface WorkingGroup {
  samples: BacheSample[];
}

function finalizeGroup(
  group: WorkingGroup,
  previousPrebacheDate: Date | null,
  ownPrebacheDate: Date | null,
): BacheGroup {
  const samples = group.samples.slice().sort((a, b) => a.date.getTime() - b.date.getTime());

  // Numera los seguimientos en orden cronológico: Seg 1, Seg 2…
  let segCount = 0;
  for (const sample of samples) {
    if (sample.role === 'Seg') {
      segCount += 1;
      sample.roleLabel = `Seg ${segCount}`;
    }
    if (sample.samplingPoint) sample.roleLabel += ` ${sample.samplingPoint}`;
  }

  return {
    ultimoBacheDate: previousPrebacheDate,
    ultimoBacheLabel: previousPrebacheDate ? formatShortDate(previousPrebacheDate) : '—',
    prebacheDate: ownPrebacheDate,
    prebacheLabel: ownPrebacheDate ? formatShortDate(ownPrebacheDate) : '—',
    samples,
  };
}

/**
 * Agrupa por evento de bacheo: un Prebache abre un bache nuevo; el Postbache y los Seguimientos
 * siguientes se acumulan en ese mismo bache. Un segundo Postbache sin Prebache de por medio abre
 * otro bache (que hereda la fecha vigente -> "se repite"), salvo que sea del mismo día: entonces es
 * la misma visita medida en otro punto (DO/DC). El título "ÚLTIMO BACHE" muestra la
 * fecha del Prebache del bache anterior; el primer bache y los puntos previos al primer Prebache
 * quedan con ultimoBacheDate en null ('—').
 *
 * `period` son los años y meses del filtro global. Si entre dos puntos hay un mes que no se pidió,
 * puede haber baches que no llegaron: se corta ahí y se empieza de cero ('—'), para no mostrar como
 * "último bache" uno que no lo es ni colgarle seguimientos de otro.
 */
export function buildBacheGroups(
  points: TimelinePoint[],
  period: PeriodFilter = FULL_PERIOD,
): BacheGroup[] {
  const groups: BacheGroup[] = [];
  let current: WorkingGroup | null = null;
  // Fecha del Prebache del bache ANTERIOR: es la que se muestra en el título "ÚLTIMO BACHE".
  let lastPrebacheDate: Date | null = null;
  let previousPrebacheDate: Date | null = null;

  const flush = () => {
    if (current && current.samples.length) {
      groups.push(finalizeGroup(current, previousPrebacheDate, lastPrebacheDate));
    }
    current = null;
  };

  let previousPoint: TimelinePoint | null = null;
  for (const point of points) {
    if (previousPoint && skipsMonthBetween(previousPoint.date, point.date, period)) {
      flush();
      lastPrebacheDate = null;
      previousPrebacheDate = null;
    }
    previousPoint = point;

    if (point.category === 'Prebache') {
      flush();
      previousPrebacheDate = lastPrebacheDate;
      lastPrebacheDate = point.date;
      current = { samples: [toSample(point, 'Pre')] };
    } else if (point.category === 'Postbache') {
      const isOtherVisit = (s: BacheSample) =>
        s.role === 'Post' && s.date.getTime() !== point.date.getTime();
      if (current?.samples.some(isOtherVisit)) flush();
      current ??= { samples: [] };
      current.samples.push(toSample(point, 'Post'));
    } else {
      current ??= { samples: [] };
      current.samples.push(toSample(point, 'Seg'));
    }
  }

  flush();

  return groups;
}

// Parte las muestras de un bache en trozos de MAX_VISITS_PER_COLUMN visitas (mismo día y rol).
function chunkByVisit(samples: BacheSample[]): BacheSample[][] {
  const visits: BacheSample[][] = [];
  for (const sample of samples) {
    const last = visits.at(-1);
    if (last?.[0].role === sample.role && last[0].date.getTime() === sample.date.getTime()) {
      last.push(sample);
    } else {
      visits.push([sample]);
    }
  }

  const chunks: BacheSample[][] = [];
  for (let i = 0; i < visits.length; i += MAX_VISITS_PER_COLUMN) {
    chunks.push(visits.slice(i, i + MAX_VISITS_PER_COLUMN).flat());
  }
  return chunks;
}

/**
 * Aplana los baches a columnas para la gráfica: cada bache se parte en trozos de
 * MAX_VISITS_PER_COLUMN visitas. Todos los trozos de un mismo bache comparten el título
 * "ÚLTIMO BACHE" (misma fecha de prebache). Cada columna grafica el residual THPS de cada una
 * de sus muestras.
 */
export function buildBacheColumns(
  points: TimelinePoint[],
  period: PeriodFilter = FULL_PERIOD,
): BacheColumn[] {
  return buildBacheGroups(points, period).flatMap((group) =>
    // Primera columna: Prebache del bache anterior. Columnas de continuación (solo
    // seguimientos): el Prebache del propio bache, que ya es su "último bache".
    chunkByVisit(group.samples).map((samples, i): BacheColumn => ({
      ultimoBacheDate: i === 0 ? group.ultimoBacheDate : group.prebacheDate,
      ultimoBacheLabel: i === 0 ? group.ultimoBacheLabel : group.prebacheLabel,
      samples,
    })),
  );
}
