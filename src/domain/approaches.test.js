import { describe, expect, it } from 'vitest';
import { GATES } from '../data/gates.js';
import { APPROACHES, approachFlows, endName } from './approaches.js';

describe('routes to the station (tender Ch. IV item 1)', () => {
  it('follows the roads of the plan to every entry', () => {
    expect(APPROACHES.map((a) => a.road)).toEqual(['Station Road', 'PF-4 Back Road']);
    const covered = APPROACHES.flatMap((a) => a.gates);
    for (const g of GATES.filter((q) => q.use !== 'out')) expect(covered).toContain(g.id);
    for (const a of APPROACHES) {
      expect(a.ends.map((e) => e.end)).toEqual(['Manmad', 'Devlali / Mumbai (LTT)']);
      // each end's approach runs from out along the road in to the outermost entry
      expect(a.ends[0].from).toBeLessThan(a.ends[0].to);
      expect(a.ends[1].from).toBeGreaterThan(a.ends[1].to);
    }
  });

  it('names the line ends plainly', () => {
    expect(endName('← MANMAD (north)')).toBe('Manmad');
    expect(endName('IGATPURI / MUMBAI (LTT) (south) →')).toBe('Igatpuri / Mumbai (LTT)');
    expect(endName('← KHERWADI / MANMAD (north-east)')).toBe('Kherwadi / Manmad');
  });

  it('shares the people coming in by a road\'s entries between its two ends', () => {
    const f = approachFlows({ G1: 60, G2: 40, G4: 0, G6: 10, G8: 30, G9: 0 });
    expect(f[0]).toMatchObject({ road: 'Station Road', total: 110, ends: [{ perMin: 55 }, { perMin: 55 }] });
    expect(f[1]).toMatchObject({ road: 'PF-4 Back Road', total: 30 });
  });
});
