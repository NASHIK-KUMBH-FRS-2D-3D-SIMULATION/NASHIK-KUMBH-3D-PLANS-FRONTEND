import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeLoaReserve, LOA_RESERVE, LOA_RESERVED_ITEMS } from './loaReserve.js';

afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

describe('LOA reserve', () => {
  it('is the reserve worked out from what the current plans draw, and fills each item up to the LOA', async () => {
    const drawn = {};
    for (const id of Object.keys(LOA_RESERVE)) {
      vi.resetModules();
      globalThis.NK_STATION = id;
      const { PLAN } = await import('./plan.js');
      const { buildBomItems } = await import('./bom.js');
      drawn[id] = Object.fromEntries(buildBomItems(PLAN, '-').map((r) => [r.schA, r.drawn]));
    }
    // If this fails after a plan change, put computeLoaReserve(drawn) into LOA_RESERVE
    expect(computeLoaReserve(drawn)).toEqual(JSON.parse(JSON.stringify(LOA_RESERVE)));
    for (const [schA, loa] of Object.entries(LOA_RESERVED_ITEMS)) {
      const total = Object.keys(LOA_RESERVE).reduce((s, id) => s + drawn[id][schA] + LOA_RESERVE[id][schA], 0);
      expect(total, `Sch-A ${schA}`).toBe(loa);
    }
    for (const id of Object.keys(LOA_RESERVE)) {
      for (const n of Object.values(LOA_RESERVE[id])) expect(n).toBeGreaterThanOrEqual(0);
      expect(LOA_RESERVE[id][22]).toBe(12 * LOA_RESERVE[id][21]);
      expect(LOA_RESERVE[id][24]).toBe(12 * LOA_RESERVE[id][21]);
    }
  }, 120000);
});
