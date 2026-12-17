import type { Chart, Plugin } from 'chart.js';
import { refLinesHidden } from '../../../../shared/charts/chart-reference-lines';

export interface CrosshairSyncOptions {
  groupId: string;
  onHover?: (xValue: number | null, x: number, y: number) => void;
}

export interface ReferenceLineOptions {
  value: number;
  /** Texto sobre la línea. Sin él, la etiqueta va fuera del canvas (cabecera de la banda). */
  label?: string;
  scaleId?: string;
  color?: string;
}

const groups = new Map<string, Set<Chart>>();
const hoveredXByGroup = new Map<string, number | null>();

function chartsInGroup(groupId: string): Chart[] {
  return [...(groups.get(groupId) ?? [])];
}

/**
 * Dibuja un crosshair vertical sincronizado entre todas las instancias de Chart.js
 * registradas bajo el mismo groupId. Cada banda es un p-chart independiente (Chart.js
 * no soporta subplots dentro de una sola instancia), así que la sincronización se hace
 * a mano: al mover el mouse sobre cualquiera se guarda el valor X bajo el cursor (índice de
 * fecha, ver thps-days.ts) y se repintan todas para que dibujen la misma línea. Sólo `draw()`:
 * los datos no cambian, y un `update()` por cada movimiento del mouse recalcularía las barras.
 */
export const crosshairSyncPlugin: Plugin<'line' | 'bar'> = {
  id: 'crosshairSync',

  afterInit(chart, _args, options: CrosshairSyncOptions) {
    if (!options?.groupId) return;
    const set = groups.get(options.groupId) ?? new Set<Chart>();
    set.add(chart);
    groups.set(options.groupId, set);
  },

  afterEvent(chart, args, options: CrosshairSyncOptions) {
    if (!options?.groupId) return;
    const { event, replay } = args;
    if (replay) return;

    if (event.type === 'mousemove') {
      const xScale = chart.scales['x'];
      if (!xScale) return;
      const xValue = xScale.getValueForPixel(event.x as number) ?? null;
      hoveredXByGroup.set(options.groupId, xValue);
      // event.x/event.y son relativos al canvas de ESTA banda; para posicionar un tooltip
      // compartido sobre las 4 bandas usamos las coordenadas de viewport del evento nativo.
      const native = event.native as MouseEvent | undefined;
      options.onHover?.(xValue, native?.clientX ?? 0, native?.clientY ?? 0);
    } else if (event.type === 'mouseout') {
      hoveredXByGroup.set(options.groupId, null);
      options.onHover?.(null, 0, 0);
    } else {
      return;
    }

    for (const sibling of chartsInGroup(options.groupId)) {
      if (sibling !== chart) sibling.draw();
    }
    args.changed = true; // repinta también la banda bajo el cursor
  },

  afterDatasetsDraw(chart, _args, options: CrosshairSyncOptions) {
    if (!options?.groupId) return;
    const xValue = hoveredXByGroup.get(options.groupId);
    if (xValue == null) return;

    const xScale = chart.scales['x'];
    if (!xScale) return;
    const pixel = xScale.getPixelForValue(xValue);
    if (pixel < chart.chartArea.left || pixel > chart.chartArea.right) return;

    const { top, bottom } = chart.chartArea;
    const { ctx } = chart;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pixel, top);
    ctx.lineTo(pixel, bottom);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(15, 27, 46, 0.35)';
    ctx.stroke();
    ctx.restore();
  },

  afterDestroy(chart, _args, options: CrosshairSyncOptions) {
    if (!options?.groupId) return;
    groups.get(options.groupId)?.delete(chart);
  },
};

/** Línea horizontal punteada de referencia: 20% del Residual (eje y1) y 10² de microbiología. */
export const referenceLinePlugin: Plugin<'line' | 'bar'> = {
  id: 'referenceLine',

  afterDatasetsDraw(chart, _args, options: ReferenceLineOptions) {
    if (!options || refLinesHidden(chart)) return;
    const yScale = chart.scales[options.scaleId ?? 'y'];
    if (!yScale) return;

    const pixel = yScale.getPixelForValue(options.value);
    const { left, right } = chart.chartArea;
    const { ctx } = chart;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left, pixel);
    ctx.lineTo(right, pixel);
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = options.color ?? '#7c3aed';
    ctx.stroke();

    if (options.label) {
      ctx.setLineDash([]);
      ctx.fillStyle = options.color ?? '#7c3aed';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(options.label, right, pixel - 4);
    }
    ctx.restore();
  },
};
