import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('cabling domain', () => {
  it('verifies Cat-6E runs <= 90 m (76 m max horizontal, 84 m with 8 m riser) and 13,880 m total', () => {
    expect(PLAN.totals.maxCat6HorizontalM).toBe(76);
    expect(PLAN.totals.maxCat6RunM).toBeLessThanOrEqual(90);
    expect(PLAN.totals.cat6RegionSumM).toBe(13880);
  });

  it('verifies 19 OFC routes totalling 7,930 m (4,850 m survey + 3,080 m estimated) and 95 poles', () => {
    expect(PLAN.ofcRoutes).toHaveLength(19);
    expect(PLAN.totals.ofc.survey).toBe(4850);
    expect(PLAN.totals.ofc.estimated).toBe(3080);
    expect(PLAN.totals.ofc.total).toBe(7930);
    expect(PLAN.totals.poles).toBe(95);
  });
});
