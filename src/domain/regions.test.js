import { describe, expect, it } from 'vitest';
import { ZONES } from '../data/zones.js';
import { PLAN } from './plan.js';
import { stepRegionId } from './regions.js';

const EXPECTED_COUNTS = {
  PCL: 26,
  STN: 36,
  PF1: 9,
  PF23: 36,
  PF4: 17,
  PF4B: 16,
  FOB1: 14,
  FOB2: 20,
  FOB3: 25,
  ENT2: 10,
  ENT1: 14,
  NBLD: 4,
  FOB4: 8,
  EXPK: 12,
  FOB5: 18,
  HOP: 4,
  HA1: 23,
  HA2: 26,
  YD1: 14,
  YD2: 10,
  YD3: 10,
  YD4: 10,
  GDS: 15,
  LCR: 16,
};

describe('regions domain', () => {
  it('has 24 regions in exact tour order with exact per-region camera counts', () => {
    expect(PLAN.zones).toHaveLength(24);
    expect(PLAN.zones.map((z) => z.id)).toEqual(Object.keys(EXPECTED_COUNTS));

    for (const row of PLAN.regionRows) {
      expect(row.n).toBe(EXPECTED_COUNTS[row.zone.id]);
    }
  });

  it('steps forward and backward cleanly across the 24 regions', () => {
    expect(stepRegionId(null, 1, ZONES)).toBe('PCL');
    expect(stepRegionId(null, -1, ZONES)).toBe('LCR');
    expect(stepRegionId('LCR', 1, ZONES)).toBe('PCL');
    expect(stepRegionId('PCL', -1, ZONES)).toBe('LCR');
  });
});
