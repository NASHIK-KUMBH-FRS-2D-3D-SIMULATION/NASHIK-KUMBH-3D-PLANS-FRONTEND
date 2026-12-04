import { describe, expect, it } from 'vitest';
import { ZONES } from '../data/zones.js';
import { PLAN } from './plan.js';
import { stepRegionId } from './regions.js';

const EXPECTED_COUNTS = {
  PCL: 26,
  STB: 12,
  STN: 38,
  PF1: 9,
  PF23: 36,
  PF4: 17,
  PF4B: 17,
  FOB1: 31,
  ENT2: 10,
  ENT1: 14,
  NBLD: 4,
  FOB2: 11,
  EXPK: 12,
  FOB3: 21,
  HOP: 5,
  HA1: 25,
  HA2: 28,
  YD1: 14,
  YD2: 10,
  YD3: 10,
  YD4: 10,
  GDS: 15,
  LCR: 16,
};

describe('regions domain', () => {
  it('has 23 regions in exact tour order with exact per-region camera counts', () => {
    expect(PLAN.zones).toHaveLength(23);
    expect(PLAN.zones.map((z) => z.id)).toEqual(Object.keys(EXPECTED_COUNTS));

    for (const row of PLAN.regionRows) {
      expect(row.n).toBe(EXPECTED_COUNTS[row.zone.id]);
    }
  });

  it('steps forward and backward cleanly across the 23 regions', () => {
    expect(stepRegionId(null, 1, ZONES)).toBe('PCL');
    expect(stepRegionId(null, -1, ZONES)).toBe('LCR');
    expect(stepRegionId('LCR', 1, ZONES)).toBe('PCL');
    expect(stepRegionId('PCL', -1, ZONES)).toBe('LCR');
  });
});
