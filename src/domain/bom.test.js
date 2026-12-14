import { describe, expect, it } from 'vitest';
import {
  buildBomItems,
  buildCameraCsv,
  buildCameraScheduleRows,
  JB_PARTS,
  sumRegionRows,
  SURVEY_NOTE,
} from './bom.js';
import { PLAN } from './plan.js';

describe('bom domain', () => {
  it('matches all Bill of Materials quantities and region-wise totals', () => {
    const bom = buildBomItems(PLAN);
    const bySchA = Object.fromEntries(bom.map((r) => [r.schA, r.qty]));
    const regTotals = sumRegionRows(PLAN.regionRows);

    expect(bySchA['1']).toBe(269);
    expect(bySchA['2']).toBe(31);
    expect(bySchA['3']).toBe(36);
    expect(bySchA['31']).toBe(55);
    expect(bySchA['32']).toBe(55);
    expect(bySchA['33']).toBe(7);
    expect(bySchA['13']).toBe(100);
    expect(bySchA['18']).toBe(122);
    expect(bySchA['19']).toBe(122);
    expect(bySchA['21']).toBe(122);
    expect(bySchA['23']).toBe(122);
    expect(bySchA['22']).toBe(1464);
    expect(bySchA['24']).toBe(1464);
    expect(bySchA['25']).toBe(14000); // JBs fixed to columns / camera poles (2026-12-14): was 13,990
    expect(bySchA['26']).toBe(14000);
    expect(bySchA['27']).toBe(8040);
    expect(bySchA['29']).toBe(8040);

    expect(regTotals.B).toBe(bySchA['1']);
    expect(regTotals.D).toBe(bySchA['2']);
    expect(regTotals.P).toBe(bySchA['3']);
    expect(regTotals.F).toBe(bySchA['31']);
    expect(regTotals.n).toBe(391);
    expect(regTotals.poles).toBe(bySchA['13']);
    expect(regTotals.jb).toBe(bySchA['18']);
    expect(regTotals.ofc).toBe(bySchA['27']);
    expect(regTotals.cat6).toBe(bySchA['25']);
  });

  it('provides JB parts, the caution note, and 393-row CSV schedule', () => {
    expect(JB_PARTS).toHaveLength(4);
    expect(SURVEY_NOTE.title).toBe('Caution:');
    expect(SURVEY_NOTE.text).toMatch(/may change once execution starts/i);
    expect(SURVEY_NOTE.text).not.toMatch(/\d{2}-\d{2}-\d{4}/);

    const rows = buildCameraScheduleRows(PLAN);
    expect(rows).toHaveLength(392); // 1 header + 391 cameras
    const csv = buildCameraCsv(PLAN);
    expect(csv.split('\n')).toHaveLength(392);
  });
});
