import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('junctionBoxes domain', () => {
  it('creates 122 JBs (Full HD and 4K analytics on separate JBs) with at most 4 cameras per JB and assigns every point & camera', () => {
    expect(PLAN.jbs).toHaveLength(122);

    let assignedCameras = 0;
    for (const jb of PLAN.jbs) {
      expect(jb.cameras).toBeGreaterThan(0);
      expect(jb.cameras).toBeLessThanOrEqual(4);
      assignedCameras += jb.cameras;
    }
    expect(assignedCameras).toBe(391);
    // Face-recognition cameras sit on their own JBs, never mixed with the surveyed Full HD ones
    for (const jb of PLAN.jbs) {
      const kinds = new Set(jb.pointIds.map((id) => PLAN.pointById[id].src === 'F'));
      expect(kinds.size).toBe(1);
    }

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
