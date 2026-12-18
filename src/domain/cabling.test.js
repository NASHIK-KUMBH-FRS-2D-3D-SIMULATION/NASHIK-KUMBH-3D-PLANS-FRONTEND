import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('cabling domain', () => {
  it('verifies Cat-6E runs <= 90 m (76 m max horizontal, 84 m with 8 m riser) and 9,860 m total', () => {
    expect(PLAN.totals.maxCat6HorizontalM).toBe(76);
    expect(PLAN.totals.maxCat6RunM).toBeLessThanOrEqual(90);
    expect(PLAN.totals.cat6RegionSumM).toBe(9860); // department layout (17-12-2026): was 14,000
  });

  it('verifies 19 OFC routes totalling 8,190 m (4,450 m survey + 3,740 m estimated) and 66 poles', () => {
    expect(PLAN.ofcRoutes).toHaveLength(19);
    expect(PLAN.totals.ofc.survey).toBe(4450);
    expect(PLAN.totals.ofc.estimated).toBe(3740);
    expect(PLAN.totals.ofc.total).toBe(8190);
    expect(PLAN.totals.poles).toBe(66);
  });
});
