import { describe, expect, it } from 'vitest';
import { PLAN } from './plan.js';

describe('budget and survey domain', () => {
  it('matches plan camera totals (348 = 277 B + 37 D + 34 PTZ) inside 347-350 budget', () => {
    expect(PLAN.totals.all).toEqual({ B: 277, D: 37, P: 34, n: 348 });
    expect(PLAN.totals.inBudget).toBe(true);
  });

  it('matches survey totals (374 = 303 B + 37 D + 34 PTZ)', () => {
    expect(PLAN.totals.surveyTotals).toEqual({ B: 303, D: 37, P: 34, n: 374 });
  });

  it('verifies all 57 survey lines have drawn counts equal to plan counts', () => {
    expect(PLAN.surveyLines).toHaveLength(57);
    expect(PLAN.lineChecks).toHaveLength(57);
    expect(PLAN.totals.surveyCheckOk).toBe(true);
    for (const check of PLAN.lineChecks) {
      expect(check.ok).toBe(true);
    }
  });
});
