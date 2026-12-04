import { describe, expect, it } from 'vitest';
import { buildLoaComparison } from './loaSchedule.js';
import { PLAN } from './plan.js';

describe('loaSchedule domain', () => {
  it('separates combined 5-station LOA quantities from Nashik Road allocations', () => {
    const { metadata, scheduleA, scheduleBMelaTower } = buildLoaComparison(PLAN);
    expect(metadata.tenderNo).toBe('BSL-N-SNT-20-2026-27');
    expect(metadata.stations).toContain('Nashik Road');

    const bulletRow = scheduleA.find((r) => r.item === 'Full HD Bullet IP Cameras');
    expect(bulletRow.combinedQty).toBe(550);
    expect(bulletRow.nkAllocatedQty).toBe(269);
    expect(bulletRow.unallocatedCombinedQty).toBe(281);

    const uhdRow = scheduleA.find((r) => r.schA === '31');
    expect(uhdRow.combinedQty).toBe(88);
    expect(uhdRow.nkAllocatedQty).toBe(55);
    expect(scheduleA.find((r) => r.schA === '32').nkAllocatedQty).toBe(55);
    expect(scheduleA.find((r) => r.schA === '33').nkAllocatedQty).toBe(7);

    expect(scheduleBMelaTower.length).toBeGreaterThanOrEqual(4);
  });
});
