import { describe, expect, it } from 'vitest';
import { ZONES } from '../data/zones.js';
import { PLAN } from './plan.js';
import { stepRegionId } from './regions.js';

const EXPECTED_COUNTS = {
  PCL: 12,
  STB: 26,
  STN: 26,
  PF1: 48,
  PF23: 44,
  PF4: 16,
  PF4B: 15,
  FOB1: 25,
  ENT2: 6,
  ENT1: 10,
  NBLD: 4,
  FOB2: 10,
  EXPK: 7,
  FOB3: 10,
  HOP: 5,
  HA1: 9,
  HA2: 10,
  YD1: 3,
  YD2: 3,
  YD3: 3,
  YD4: 3,
  GDS: 8,
  LCR: 10,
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
