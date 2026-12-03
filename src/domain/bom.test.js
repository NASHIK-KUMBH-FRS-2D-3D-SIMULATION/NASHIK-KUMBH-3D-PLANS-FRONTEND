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

    expect(bySchA['1']).toBe(277);
    expect(bySchA['2']).toBe(37);
    expect(bySchA['3']).toBe(34);
    expect(bySchA['31']).toBe(45);
    expect(bySchA['32']).toBe(45);
    expect(bySchA['33']).toBe(6);
    expect(bySchA['13']).toBe(95);
    expect(bySchA['18']).toBe(119);
    expect(bySchA['19']).toBe(119);
    expect(bySchA['21']).toBe(119);
    expect(bySchA['23']).toBe(119);
    expect(bySchA['22']).toBe(1428);
    expect(bySchA['24']).toBe(1428);
    expect(bySchA['25']).toBe(13880);
    expect(bySchA['26']).toBe(13880);
    expect(bySchA['27']).toBe(7930);
    expect(bySchA['29']).toBe(7930);

    expect(regTotals.B).toBe(bySchA['1']);
    expect(regTotals.D).toBe(bySchA['2']);
    expect(regTotals.P).toBe(bySchA['3']);
    expect(regTotals.F).toBe(bySchA['31']);
    expect(regTotals.n).toBe(393);
    expect(regTotals.poles).toBe(bySchA['13']);
    expect(regTotals.jb).toBe(bySchA['18']);
    expect(regTotals.ofc).toBe(bySchA['27']);
    expect(regTotals.cat6).toBe(bySchA['25']);
  });

  it('provides JB parts, preliminary survey note, and 393-row CSV schedule', () => {
    expect(JB_PARTS).toHaveLength(4);
    expect(SURVEY_NOTE.text).toMatch(/preliminary site survey/i);

    const rows = buildCameraScheduleRows(PLAN);
    expect(rows).toHaveLength(394); // 1 header + 393 cameras
    const csv = buildCameraCsv(PLAN);
    expect(csv.split('\n')).toHaveLength(394);
  });
});
