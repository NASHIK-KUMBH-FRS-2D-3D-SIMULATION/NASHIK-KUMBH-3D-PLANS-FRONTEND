import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('junctionBoxes domain', () => {
  it('creates 103 JBs with at most 4 cameras per JB and assigns every point & camera', () => {
    expect(PLAN.jbs).toHaveLength(103);

    let assignedCameras = 0;
    for (const jb of PLAN.jbs) {
      expect(jb.cameras).toBeGreaterThan(0);
      expect(jb.cameras).toBeLessThanOrEqual(4);
      assignedCameras += jb.cameras;
    }
    expect(assignedCameras).toBe(348);

    for (const pt of PLAN.points) {
      expect(pt.jbId).toMatch(/^JB-/);
      expect(PLAN.jbById[pt.jbId]).toBeDefined();
      expect(pt.routeId).toMatch(/^OF-/);
    }
  });

  it('places platform JBs under roofs with short fibre taps where needed', () => {
    const roofJbs = PLAN.jbs.filter((j) => j.underRoof);
    expect(roofJbs.length).toBeGreaterThan(0);
    expect(roofJbs.some((j) => Boolean(j.tap))).toBe(true);
  });
});
