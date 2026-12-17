import type { Chart, ChartEvent, LegendElement, LegendItem } from 'chart.js';
import { chartToken } from '../../../../shared/charts/chart-tokens';

// Aspecto de la banda de microbiología: el COLOR es la bacteria y el RELLENO el punto de muestreo
// (DC rayado; DO y los registros sin punto, lisos), para distinguirlos dentro de una misma fecha. Los
// que no tienen punto los identifica el tooltip. En modo línea lo distingue el trazo.

export const UNKNOWN_POINT_LABEL = 'Sin punto';

const STRIPE_TILE = 6;

/** Trama diagonal para las barras DC. Sin canvas (tests) cae al relleno liso. */
function stripes(stroke: string, fill: string): CanvasPattern | string {
  const tile = document.createElement('canvas');
  tile.width = tile.height = STRIPE_TILE;
  const ctx = tile.getContext('2d');
  if (!ctx) return fill;
  ctx.fillStyle = chartToken('--color-white');
  ctx.fillRect(0, 0, STRIPE_TILE, STRIPE_TILE);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Tres trazos: la diagonal y sus esquinas, para que la trama empalme entre mosaicos.
  for (const offset of [-STRIPE_TILE, 0, STRIPE_TILE]) {
    ctx.moveTo(offset, STRIPE_TILE);
    ctx.lineTo(offset + STRIPE_TILE, 0);
  }
  ctx.stroke();
  return ctx.createPattern(tile, 'repeat') ?? fill;
}

export function pointFill(point: string, stroke: string, fill: string): CanvasPattern | string {
  return point === 'DC' ? stripes(stroke, fill) : fill;
}

/** Trazo de la línea según el punto de muestreo, con su nombre para la leyenda. */
export function pointLine(point: string): { dash: number[]; name: string } {
  if (point === 'DO') return { dash: [], name: 'continua' };
  if (point === 'DC') return { dash: [7, 4], name: 'discontinua' };
  return { dash: [2, 3], name: 'punteada' };
}

/** Campos propios que llevan los datasets de esta banda (los lee la leyenda). */
export interface MicroDatasetMeta {
  seriesLabel: string;
  samplingPoint: string;
  legendFill: string;
}

function microDatasets(chart: Chart): (MicroDatasetMeta & { borderColor?: unknown })[] {
  return chart.data.datasets as unknown as (MicroDatasetMeta & { borderColor?: unknown })[];
}

/**
 * Leyenda en dos grupos: una entrada por bacteria (clic = mostrar/ocultar sus barras DO y DC) y la
 * clave del relleno por punto de muestreo. Sin esto saldría una entrada por cada combinación.
 */
export const MICRO_LEGEND = {
  onClick(_event: ChartEvent, item: LegendItem, legend: LegendElement<'line' | 'bar'>): void {
    if (item.datasetIndex === undefined) return; // clave de relleno: sólo informativa
    const chart = legend.chart as Chart;
    microDatasets(chart).forEach((ds, i) => {
      if (ds.seriesLabel === item.text) chart.setDatasetVisibility(i, !!item.hidden);
    });
    chart.update('none');
  },
  generateLabels(chart: Chart): LegendItem[] {
    const datasets = microDatasets(chart);
    const fontColor = chartToken('--color-gray-dark');
    const series = datasets.flatMap((ds, datasetIndex): LegendItem[] =>
      datasets.findIndex((other) => other.seriesLabel === ds.seriesLabel) === datasetIndex
        ? [
            {
              text: ds.seriesLabel,
              datasetIndex,
              fillStyle: ds.legendFill,
              strokeStyle: ds.borderColor as string,
              lineWidth: 1.5,
              hidden: !chart.isDatasetVisible(datasetIndex),
              fontColor,
            },
          ]
        : [],
    );
    const stroke = chartToken('--chart-axis-text');
    const hasLines = chart.data.datasets.some((ds) => ds.type === 'line');
    const points = [...new Set(datasets.map((ds) => ds.samplingPoint))];
    // En barras, DO y "sin punto" comparten relleno: una sola clave para los dos.
    const groups = hasLines
      ? points.map((point) => [point])
      : [points.filter((p) => p !== 'DC'), points.filter((p) => p === 'DC')];
    const keys = groups
      .filter((group) => group.length)
      .map((group): LegendItem => ({
        text: group
          .map((p) => (p || UNKNOWN_POINT_LABEL) + (hasLines ? ` (${pointLine(p).name})` : ''))
          .join(' / '),
        fillStyle: pointFill(group[0], stroke, chartToken('--chart-bant-fill')),
        strokeStyle: stroke,
        lineWidth: 1.5,
        fontColor,
      }));
    return [...series, ...keys];
  },
};
