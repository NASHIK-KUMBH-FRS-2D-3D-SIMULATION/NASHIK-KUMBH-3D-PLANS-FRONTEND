import { describe, expect, it } from 'vitest';
import { buildPlan, PLAN } from './plan.js';

describe('plan builder', () => {
  it('is deterministic and deeply frozen', () => {
    const second = buildPlan();
    expect(PLAN.cameras.map((c) => c.id)).toEqual(second.cameras.map((c) => c.id));
    expect(PLAN.jbs).toEqual(second.jbs);

    expect(Object.isFrozen(PLAN)).toBe(true);
    expect(Object.isFrozen(PLAN.points)).toBe(true);
    expect(Object.isFrozen(PLAN.jbs)).toBe(true);
    expect(() => {
      PLAN.totals.all.n = 999;
    }).toThrow();
  });
});
