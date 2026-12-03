import { describe, expect, it } from 'vitest';
import {
  analyzeRegionCoverage,
  analyzeStationCoverage,
  castSightRay,
  computeCameraCoveragePolygon,
  getObstructionBoxes,
} from './coverageEngine.js';
import { PLAN } from './plan.js';

describe('coverageEngine domain', () => {
  it('clips camera sightlines against physical building obstructions', () => {
    const boxes = getObstructionBoxes();
    // Ray from PF-1 side (-20, 261) straight south across Main Station Building (-59..32, 282..330) to (-20, 360)
    const frac = castSightRay(-20, 261, -20, 360, boxes);
    expect(frac).toBeLessThan(0.5);

    const stnCamPoint = PLAN.points.find((p) => p.zone === 'STN' && p.bullets.length > 0);
    const poly = computeCameraCoveragePolygon(stnCamPoint, stnCamPoint.cameras[0], boxes);
    expect(poly.polygon.length).toBeGreaterThan(5);
  });

  it('computes per-region and station-wide coverage and blind-spot metrics', () => {
    const boxes = getObstructionBoxes();
    const ha1 = analyzeRegionCoverage(PLAN.zoneById.HA1, PLAN.points, boxes);
    expect(ha1.totalCells).toBeGreaterThan(10);
    expect(ha1.coveragePct).toBeGreaterThan(50);

    const summary = analyzeStationCoverage(PLAN);
    expect(summary.byRegion).toHaveLength(24);
    expect(summary.overallCoveragePct).toBeGreaterThan(0);
  });
});
