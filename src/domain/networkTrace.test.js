import { describe, expect, it } from 'vitest';
import { tracePointChain } from './networkTrace.js';
import { PLAN } from './plan.js';

describe('networkTrace domain', () => {
  it('traces every camera point end-to-end through JB, PoE switch port, LIU, OFC, and Core Rack', () => {
    for (const pt of PLAN.points) {
      const chain = tracePointChain(PLAN, pt.id);
      expect(chain).not.toBeNull();
      expect(chain.jbId).toBe(pt.jbId);
      expect(chain.routeId).toBe(pt.routeId);
      expect(chain.pointBindings).toHaveLength(pt.cameras.length);
      for (const b of chain.pointBindings) {
        expect(b.switchPort).toBeGreaterThanOrEqual(1);
        expect(b.switchPort).toBeLessThanOrEqual(4);
        expect(b.cat6RunM).toBeLessThanOrEqual(90);
      }
      expect(chain.coreRackId).toBe('CR-42U-01');
    }
  });
});
