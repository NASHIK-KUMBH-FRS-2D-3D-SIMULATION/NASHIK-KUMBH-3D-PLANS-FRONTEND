import { describe, expect, it } from 'vitest';
import { ZONES } from '../data/zones.js';
import { PLAN } from './plan.js';
import { stepRegionId } from './regions.js';

const EXPECTED_COUNTS = {
  PCL: 21,
  STN: 36,
  PF1: 8,
  PF23: 36,
  PF4: 17,
  PF4B: 16,
  FOB1: 8,
  FOB2: 16,
  FOB3: 19,
  ENT2: 8,
  ENT1: 10,
  NBLD: 4,
  FOB4: 4,
  EXPK: 11,
  FOB5: 12,
  HOP: 4,
  HA1: 20,
  HA2: 23,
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
