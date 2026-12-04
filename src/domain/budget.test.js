import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('budget and survey domain', () => {
  it('matches plan camera totals (336 Full HD = 269 B + 31 D + 36 PTZ inside 335-338, + 55 4K analytics)', () => {
    expect(PLAN.totals.all).toEqual({ B: 269, D: 31, P: 36, F: 55, hd: 336, n: 391 });
    expect(PLAN.totals.inBudget).toBe(true);
    expect(PLAN.totals.bySource.F).toEqual({ B: 0, D: 0, P: 0, F: 55, hd: 0, n: 55 });
  });

  it('matches survey totals (386 = 313 B + 37 D + 36 PTZ, incl. the 04-12-2026 stabling-line comment)', () => {
    expect(PLAN.totals.surveyTotals).toEqual({ B: 313, D: 37, P: 36, n: 386 });
  });

  it('verifies all 58 survey lines have drawn counts equal to plan counts', () => {
    expect(PLAN.surveyLines).toHaveLength(58);
    expect(PLAN.lineChecks).toHaveLength(58);
    expect(PLAN.totals.surveyCheckOk).toBe(true);
    for (const check of PLAN.lineChecks) {
      expect(check.ok).toBe(true);
    }
  });
});
