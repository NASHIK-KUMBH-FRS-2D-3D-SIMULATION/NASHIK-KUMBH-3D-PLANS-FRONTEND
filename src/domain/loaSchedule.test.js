import { describe, expect, it } from 'vitest';
import { buildLoaComparison, LOA_QTY } from './loaSchedule.js';
import { PLAN } from './plan.js';

describe('loaSchedule domain', () => {
  it('separates combined 5-station LOA quantities from Nashik Road allocations', () => {
    const { metadata, scheduleA, scheduleBMelaTower } = buildLoaComparison(PLAN);
    expect(metadata.tenderNo).toBe('BSL-N-SNT-20-2026-27');
    expect(metadata.stations).toContain('Nashik Road');

    const bulletRow = scheduleA.find((r) => r.item === 'Full HD Bullet IP Cameras');
    expect(bulletRow.combinedQty).toBe(550);
    expect(bulletRow.nkAllocatedQty).toBe(223);
    expect(bulletRow.unallocatedCombinedQty).toBe(327);

    const uhdRow = scheduleA.find((r) => r.schA === '31');
    expect(uhdRow.combinedQty).toBe(88);
    expect(uhdRow.nkAllocatedQty).toBe(24);
    expect(scheduleA.find((r) => r.schA === '32').nkAllocatedQty).toBe(24);
    expect(scheduleA.find((r) => r.schA === '33').nkAllocatedQty).toBe(6);

    expect(scheduleBMelaTower.length).toBeGreaterThanOrEqual(4);
  });

  it('lists every LOA Schedule A item (1–45) with the LOA quantity (same as the BOQ, 26-10-2026)', () => {
    // LOA letter 02-11-2026, Schedule A, item → quantity (the BOQ working sheet has the same)
    const LOA = [550, 46, 177, 26, 773, 25, 25, 773, 73, 49600, 39680, 10, 161, 1500, 400, 20, 10, 793, 849, 180, 754, 9048, 754, 9048, 58200, 46560, 76400, 5000, 74400, 59520, 88, 88, 23, 26, 9, 4, 4, 5, 100, 40, 22, 10, 3, 90, 20];
    const { scheduleA } = buildLoaComparison(PLAN);
    expect(scheduleA.map((r) => Number(r.schA))).toEqual(LOA.map((_, i) => i + 1));
    for (const r of scheduleA) expect(r.combinedQty, `Sch-A ${r.schA}`).toBe(LOA[Number(r.schA) - 1]);
    for (const [k, q] of Object.entries(LOA_QTY)) expect(q, `LOA_QTY ${k}`).toBe(LOA[Number(k) - 1]);
    // Full HD licences and AI analytics servers are now worked out for Nasik Road
    expect(scheduleA.find((r) => r.schA === '5').nkAllocatedQty).toBe(289);
    expect(scheduleA.find((r) => r.schA === '8').nkAllocatedQty).toBe(289);
    expect(scheduleA.find((r) => r.schA === '6').nkAllocatedQty).toBe(9);
  });
});
