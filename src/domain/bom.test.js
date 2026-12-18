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

    expect(bySchA['1']).toBe(223);
    expect(bySchA['2']).toBe(32);
    expect(bySchA['3']).toBe(34);
    expect(bySchA['31']).toBe(24);
    expect(bySchA['32']).toBe(24);
    expect(bySchA['33']).toBe(6); // the LOA's 23 FR servers shared by 4K cameras (one per 4 or part)
    expect(bySchA['5']).toBe(223 + 32 + 34); // VMS licence: one per Full HD camera
    expect(bySchA['8']).toBe(223 + 32 + 34); // AI analytics licence: one per Full HD camera
    expect(bySchA['6']).toBe(9); // AI analytics servers: Nasik Road's share of the LOA's 25
    expect(bySchA['7']).toBe(9); // their installation
    expect(bySchA['13']).toBe(66);
    expect(bySchA['18']).toBe(98 + 183); // drawn + LOA reserve
    expect(bySchA['19']).toBe(98 + 202);
    expect(bySchA['21']).toBe(98 + 169);
    expect(bySchA['23']).toBe(98 + 169);
    expect(bySchA['22']).toBe(12 * (98 + 169));
    expect(bySchA['24']).toBe(12 * (98 + 169));
    expect(bySchA['25']).toBe(9860 + 13120); // drawn (department layout, 17-12-2026) + LOA reserve
    expect(bySchA['26']).toBe(9860 + 8530);
    expect(bySchA['27']).toBe(8190 + 4920);
    expect(bySchA['29']).toBe(8190 + 4580);

    expect(regTotals.B).toBe(bySchA['1']);
    expect(regTotals.D).toBe(bySchA['2']);
    expect(regTotals.P).toBe(bySchA['3']);
    expect(regTotals.F).toBe(bySchA['31']);
    expect(regTotals.n).toBe(313);
    expect(regTotals.poles).toBe(bySchA['13']);
    // The region-wise table shows what is drawn (the materials list adds the LOA reserve on top)
    const drawn = Object.fromEntries(bom.map((i) => [i.schA, i.drawn]));
    expect(regTotals.jb).toBe(drawn['18']);
    expect(regTotals.ofc).toBe(drawn['27']);
    expect(regTotals.cat6).toBe(drawn['25']);
    for (const i of bom) expect(i.qty).toBe(i.drawn + i.reserve);
  });

  it('provides JB parts, the caution note, and 314-row CSV schedule', () => {
    expect(JB_PARTS).toHaveLength(4);
    expect(SURVEY_NOTE.title).toBe('Caution:');
    expect(SURVEY_NOTE.text).toMatch(/may change once execution starts/i);
    expect(SURVEY_NOTE.text).not.toMatch(/\d{2}-\d{2}-\d{4}/);

    const rows = buildCameraScheduleRows(PLAN);
    expect(rows).toHaveLength(314); // 1 header + 313 cameras
    const csv = buildCameraCsv(PLAN);
    expect(csv.split('\n')).toHaveLength(314);
  });
});
