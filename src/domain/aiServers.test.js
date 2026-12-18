import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_SERVERS, AI_SERVERS_LOA, computeAiServers } from './bom.js';

afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

describe('AI video analytics servers (LOA Sch-A 6 / 7)', () => {
  it('shares the LOA 25 by each station’s Full HD cameras, as the current plans draw them', async () => {
    const hd = {};
    for (const id of Object.keys(AI_SERVERS)) {
      vi.resetModules();
      globalThis.NK_STATION = id;
      const { PLAN } = await import('./plan.js');
      const { B, D, P } = PLAN.totals.all;
      hd[id] = B + D + P;
    }
    // All five stations' Full HD cameras are the LOA's 773 licences (Sch-A 5 and 8)
    expect(Object.values(hd).reduce((s, n) => s + n, 0)).toBe(773);
    // If this fails after a plan change, put computeAiServers(hd) into AI_SERVERS
    expect(computeAiServers(hd)).toEqual({ ...AI_SERVERS });
    expect(Object.values(AI_SERVERS).reduce((s, n) => s + n, 0)).toBe(AI_SERVERS_LOA);
  }, 120000);
});
