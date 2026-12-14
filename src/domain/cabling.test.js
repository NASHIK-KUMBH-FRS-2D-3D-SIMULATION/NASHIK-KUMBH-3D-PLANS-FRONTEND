import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('cabling domain', () => {
  it('verifies Cat-6E runs <= 90 m (76 m max horizontal, 84 m with 8 m riser) and 14,000 m total', () => {
    expect(PLAN.totals.maxCat6HorizontalM).toBe(76);
    expect(PLAN.totals.maxCat6RunM).toBeLessThanOrEqual(90);
    expect(PLAN.totals.cat6RegionSumM).toBe(14000); // JBs fixed to columns / camera poles (2026-12-14): was 13,990
  });

  it('verifies 18 OFC routes totalling 8,040 m (4,450 m survey + 3,590 m estimated) and 100 poles', () => {
    expect(PLAN.ofcRoutes).toHaveLength(18);
    expect(PLAN.totals.ofc.survey).toBe(4450);
    expect(PLAN.totals.ofc.estimated).toBe(3590);
    expect(PLAN.totals.ofc.total).toBe(8040);
    expect(PLAN.totals.poles).toBe(100);
  });
});
