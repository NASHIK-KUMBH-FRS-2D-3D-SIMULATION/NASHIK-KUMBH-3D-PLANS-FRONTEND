import { KY, MAIN_LINES_Y } from '../data/frame.js';
import { PLATS } from '../data/site.js';
import {
  CONTACT_WIRE_HEIGHT_M,
  FOB_DECK_HALF_WIDTH_M,
  FOB_DECK_LEVEL_M,
  FOB_DECK_SLAB_M,
  PLATFORM_LEVEL_M,
  SHELTER_ROOF_LEVEL_M,
  shelterSegments,
} from '../data/structures.js';

/**
 * Engineering clearance checks of the model against VERIFIED Indian Railways clauses only.
 * Sources (read 03 Dec 2026):
 *   IRSOD — Indian Railways Schedule of Dimensions, 1676 mm (BG), Revised 2022
 *           (RB letter 2021/CEDO/SD/IRSOD2021 dt 27.07.2022). ACS 1–5 not yet reviewed.
 *   IRWM  — Indian Railways Works Manual, Jan 2026.
 * All levels are metres above rail level, as the Schedule of Dimensions measures them.
 *
 * Status: PASS, or CONFLICT (the fixed master plan or a shared data value does not meet the
 * clause; reported, never silently changed).
 */

const mm = (m) => Math.round(m * 1000);

/** Plan-y distance between a platform face and the nearest main line, in metres. */
function copingOffsets() {
  const out = [];
  for (const p of PLATS.filter((q) => !q.ext)) {
    for (const face of [p.y0, p.y1]) {
      const d = Math.min(...MAIN_LINES_Y.map((y) => Math.abs(y - face))) * KY;
      if (d < 8) out.push({ platform: p.z, face, m: d });
    }
  }
  return out;
}

/**
 * @returns {Array<{ id: string, item: string, model: string, requirement: string, source: string, status: 'PASS' | 'CONFLICT' }>}
 */
export function runEngineeringChecks() {
  const checks = [];
  const add = (id, item, ok, model, requirement, source) =>
    checks.push({ id, item, model, requirement, source, status: ok ? 'PASS' : 'CONFLICT' });

  const centres = [];
  for (let i = 1; i < MAIN_LINES_Y.length; i++) {
    const d = (MAIN_LINES_Y[i] - MAIN_LINES_Y[i - 1]) * KY;
    if (d < 10) centres.push(d);
  }
  const minCentre = Math.min(...centres);
  add('TRACK_CENTRES', 'Track centres, main lines', minCentre >= 4.265, `${mm(minCentre)} mm`, '≥ 4265 mm (existing works)', 'IRSOD Ch II, Spacing of tracks, item 1(i)');

  const cop = copingOffsets();
  const worst = cop.reduce((a, b) => (Math.abs(b.m - 1.675) > Math.abs(a.m - 1.675) ? b : a), cop[0]);
  add(
    'PLATFORM_COPING',
    'Track centre to platform coping',
    cop.every((c) => c.m >= 1.67 && c.m <= 1.68),
    `${mm(worst.m)} mm (${cop.length} faces)`,
    '1670–1680 mm',
    'IRSOD Ch II item 3(i)'
  );

  add(
    'PLATFORM_HEIGHT',
    'High-level passenger platform above rail',
    PLATFORM_LEVEL_M >= 0.76 && PLATFORM_LEVEL_M <= 0.84,
    `${mm(PLATFORM_LEVEL_M)} mm`,
    '760–840 mm',
    'IRSOD Ch II item 4; IRWM 413(3)(c)'
  );

  const fobUnderside = FOB_DECK_LEVEL_M - FOB_DECK_SLAB_M;
  add(
    'FOB_HEADROOM',
    'FOB underside above rail (25 kV AC), incl. 275 mm track-raising allowance',
    fobUnderside >= 6.25 + 0.275,
    `${mm(fobUnderside)} mm`,
    '≥ 6250 mm + 275 mm',
    'IRSOD Ch I item 10(c)(i) and note (e); Ch II item 10'
  );

  add(
    'FOB_WIDTH',
    'FOB walkway width',
    2 * FOB_DECK_HALF_WIDTH_M >= 6,
    `${mm(2 * FOB_DECK_HALF_WIDTH_M)} mm`,
    '≥ 6 m (new FOBs, NSG 1–3 / SG 1–3)',
    'IRWM 419(3)'
  );

  add(
    'CONTACT_WIRE',
    'Contact wire above rail',
    CONTACT_WIRE_HEIGHT_M >= 5.5,
    `${mm(CONTACT_WIRE_HEIGHT_M)} mm`,
    '≥ 5500 mm in the open',
    'IRSOD Ch V-A item 2(ii)'
  );

  add(
    'CONTACT_UNDER_FOB',
    'FOB underside clear of contact wire (electrical clearance, long duration)',
    fobUnderside - CONTACT_WIRE_HEIGHT_M >= 0.25,
    `${mm(fobUnderside - CONTACT_WIRE_HEIGHT_M)} mm`,
    '≥ 250 mm',
    'IRSOD Ch V-A item 1(i)'
  );

  add(
    'SHELTER_HEIGHT',
    'Platform shelter edge above rail',
    SHELTER_ROOF_LEVEL_M >= 4.61,
    `${mm(SHELTER_ROOF_LEVEL_M)} mm`,
    '≥ 4610 mm',
    'IRSOD Ch II note (2) to item 1 (platform shelter)'
  );

  const colDist = Math.min(
    ...shelterSegments().map((s) => Math.min(...MAIN_LINES_Y.map((y) => Math.abs(y - s.yc))) * KY)
  );
  add(
    'SHELTER_COLUMNS',
    'Track centre to shelter columns (isolated structures on platform)',
    colDist >= 4.72,
    `${mm(colDist)} mm`,
    '≥ 4720 mm',
    'IRSOD Ch II item 8(ii)'
  );

  return checks;
}
