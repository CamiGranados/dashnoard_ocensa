import { describe, it, expect } from 'vitest';

import { buildTimelinePoints } from './microbiology-timeline.transform';
import type { MicroRecordDto } from '../../../../core/models/microbiology.model';

const postbache = (samplingPoint: string): MicroRecordDto => ({
  date: '2025-10-17T00:00:00',
  bsrPlanct: 0,
  bpaPlanct: 0,
  bhtPlanct: 0,
  bAntPlanct: 0,
  thpsPercent: null,
  standardSamplingType: 'Postbache',
  samplingPoint,
});

describe('buildTimelinePoints', () => {
  it('conserva DO y DC del mismo día aunque midan lo mismo (TK7313, 17/10/25)', () => {
    const points = buildTimelinePoints([postbache('DC'), postbache('DO')]);

    expect(points.map((p) => p.samplingPoint)).toEqual(['DC', 'DO']);
  });

  it('colapsa el mismo registro repetido (mismo punto y mismos valores)', () => {
    expect(buildTimelinePoints([postbache('DO'), postbache('DO')])).toHaveLength(1);
  });
});
