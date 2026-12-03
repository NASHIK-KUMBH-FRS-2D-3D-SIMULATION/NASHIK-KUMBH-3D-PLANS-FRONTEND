import { describe, expect, it } from 'vitest';
import { computeOfcJoints } from './ofcJoints.js';
import { PLAN } from './plan.js';

describe('OFC joints (derived from route geometry)', () => {
  const joints = computeOfcJoints(PLAN.ofcRoutes, PLAN.jbs);
  const route = joints.filter((j) => j.kind !== 'splice');

  it('finds the branch joints where FOB risers leave the PF-1 trench', () => {
    for (const x of [-238, -184, 187]) {
      const j = route.find((q) => Math.abs(q.x - x) < 3 && Math.abs(q.y - 267) < 3);
      expect(j, `riser at x ${x}`).toBeTruthy();
      expect(j.kind).toBe('branch');
      expect(j.routes).toContain('OF-01');
    }
  });

  it('finds straight-through joints where one route continues as the next', () => {
    const j = route.find((q) => Math.abs(q.x - 204) < 3 && Math.abs(q.y - 267) < 3);
    expect(j.kind).toBe('through');
    expect(j.routes).toEqual(['OF-01', 'OF-15']);
  });

  it('never puts a joint inside the control room (ODF terminations)', () => {
    expect(route.some((j) => j.x >= -56 && j.x <= -28 && j.y >= 289 && j.y <= 317)).toBe(false);
  });

  it('adds one fusion splice per tapped junction box and gives every joint a unique id', () => {
    expect(joints.filter((j) => j.kind === 'splice')).toHaveLength(PLAN.jbs.filter((b) => b.tap).length);
    expect(new Set(joints.map((j) => j.id)).size).toBe(joints.length);
  });
});
