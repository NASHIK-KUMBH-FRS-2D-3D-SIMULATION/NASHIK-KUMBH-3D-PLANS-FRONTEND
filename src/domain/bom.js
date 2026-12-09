import { STATION_ID } from '../data/station.js';
import { PACKS } from '../data/stations/packs.js';
import { dirName } from './cameras.js';

/** Date of the site survey a generated station's cameras come from (all four since 09-12-2026), or null. */
const SURVEYED = PACKS[STATION_ID]?.meta.survey ?? null;
const ddmmyyyy = (iso) => iso.split('-').reverse().join('-');

/**
 * Highlighted note shown on every Details tab and print-out: Nashik Road's quantities come from
 * the preliminary survey; Devlali's, Odha's, Kherwadi's and Kasbe Sukene's cameras from their site
 * surveys (the planned-design note stays for a station without one).
 */
export const SURVEY_NOTE = Object.freeze(
  SURVEYED
    ? {
        title: `Note: camera counts are from the site survey of ${ddmmyyyy(SURVEYED)}.`,
        text: `Every bullet, dome and PTZ camera at this station is one the site survey of ${ddmmyyyy(SURVEYED)} lists (sketch and camera list). Their positions are laid on the track layout from the sketch, OpenStreetMap and satellite imagery and are to be confirmed at site; poles, junction boxes and cable lengths follow from them. The 4K analytics cameras are a planned design. With the surveys the four smaller stations need more bullets, domes, PTZ and GI poles than the LOA has left after Nashik Road. Final quantities will be confirmed by a joint measurement at site.`,
      }
    : STATION_ID === 'nashik'
    ? {
        title: 'Note: quantities are based on the preliminary survey.',
        text: "All camera counts, poles, junction boxes and cable lengths in this plan come from the preliminary site survey. During execution they may vary depending on actual site conditions (final pole positions, obstructions, cable routes and the railway's approvals). Final quantities will be confirmed by a joint measurement at site.",
      }
    : {
        title: 'Note: quantities are a planned design, not yet surveyed.',
        text: "Camera positions, poles, junction boxes and cable lengths for this station are a planned design laid on the track layout from OpenStreetMap and satellite imagery, within the LOA quantities left after Nashik Road (the LOA gives no station-wise split). A site survey will fix final positions; final quantities will be confirmed by a joint measurement at site.",
      }
);

/** Face Recognition servers needed: LOA Sch-A 33 serves a minimum of 8 cameras per server. */
export const frServers = (cams) => Math.ceil(cams / 8);

/** Contents inside every junction box (JB). */
export const JB_PARTS = Object.freeze([
  Object.freeze({
    part: '19" 9U wall-mount rack, IP-rated: on platforms on the shelter column under the roof (≈2.5 m); on FOBs on the deck railing under the FOB roof; elsewhere on a pole or pedestal',
    schA: '18',
    perJb: '1',
  }),
  Object.freeze({
    part: '8-port L2 managed PoE switch, 2 SFP uplinks: 4 cameras per JB (4 ports spare for later cameras / maintenance)',
    schA: '19',
    perJb: '1',
  }),
  Object.freeze({
    part: '12-port LIU with 12 pigtails and 12 fusion splices: 6-fibre OFC in and out (looped JB to JB, back to the control room)',
    schA: '21, 22, 24',
    perJb: '1 / 12 / 12',
  }),
  Object.freeze({
    part: 'STP Cat-6E to each camera, in 25 mm PVC conduit, every run under 90 m',
    schA: '25, 26',
    perJb: '≤ 4 runs',
  }),
]);

/**
 * Build the Bill of Materials line items matching LOA Sch-A item numbers.
 * Uses the sum of region-wise Cat-6E rows so BOM totals equal region-wise totals.
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 */
export function buildBomItems(plan) {
  const cat6M = plan.regionRows.reduce((sum, r) => sum + r.cat6, 0);
  const ofcM = plan.totals.ofc.total;
  const jbCount = plan.jbs.length;
  const { B, D, P, F } = plan.totals.all;
  const { poles } = plan.totals;

  return [
    { sl: 1, item: 'Full HD bullet type IP colour camera with housing & 128 GB SD card', schA: '1', unit: 'Nos', qty: B },
    { sl: 2, item: 'Full HD dome type IP colour camera with housing & 128 GB SD card', schA: '2', unit: 'Nos', qty: D },
    { sl: 3, item: 'Full HD PTZ type IP colour camera with housing & 128 GB SD card', schA: '3', unit: 'Nos', qty: P },
    { sl: 4, item: '4K UHD IP colour camera with video analytics (face recognition, left object, crowd) at entries, exits, stairs, FOBs, holding areas & passages', schA: '31', unit: 'Nos', qty: F },
    { sl: 5, item: 'Face Recognition software licence (one per 4K camera, viewing at station, RPF post & server room)', schA: '32', unit: 'Nos', qty: F },
    { sl: 6, item: 'Face Recognition server hardware (min. 8 cameras per server)', schA: '33', unit: 'Nos', qty: frServers(F) },
    { sl: 7, item: 'Decorative octagonal GI pole 5 m, double bracket & foundation', schA: '13', unit: 'Nos', qty: poles },
    { sl: 8, item: 'Field junction box (JB): 19" 9U wall-mount rack (one JB for every 4 cameras)', schA: '18', unit: 'Nos', qty: jbCount },
    { sl: 9, item: '8-port 10/100/1000 L2 smart managed PoE switch with 2 SFP uplinks (one in every JB)', schA: '19', unit: 'Nos', qty: jbCount },
    { sl: 10, item: '12-port rack-mount LIU (one in every JB)', schA: '21', unit: 'Nos', qty: jbCount },
    { sl: 11, item: 'Installation & commissioning of 12-port LIU', schA: '23', unit: 'Nos', qty: jbCount },
    { sl: 12, item: 'Single-mode SC/ST optic fibre pigtails (12 per LIU)', schA: '22', unit: 'Nos', qty: jbCount * 12 },
    { sl: 13, item: 'Fusion splicing / termination per fibre (12 per JB)', schA: '24', unit: 'Nos', qty: jbCount * 12 },
    { sl: 14, item: 'STP Cat-6E networking cable (JB → camera)', schA: '25', unit: 'm', qty: cat6M },
    { sl: 15, item: 'Laying data cable in 25 mm PVC conduit on walls, FOBs, platforms', schA: '26', unit: 'm', qty: cat6M },
    { sl: 16, item: 'Aerial armoured OFC, 6-fibre single-mode', schA: '27', unit: 'm', qty: ofcM },
    { sl: 17, item: 'PLB HDPE pipe 40/33 (duct) for OFC', schA: '29', unit: 'm', qty: ofcM },
  ];
}

/**
 * Sum all numeric columns of regionRows into a totals row.
 * @param {ReturnType<import('./plan.js').buildPlan>['regionRows']} regionRows
 */
export function sumRegionRows(regionRows) {
  const totals = { B: 0, D: 0, P: 0, F: 0, n: 0, poles: 0, jb: 0, ofc: 0, cat6: 0 };
  for (const r of regionRows) {
    totals.B += r.B;
    totals.D += r.D;
    totals.P += r.P;
    totals.F += r.F;
    totals.n += r.n;
    totals.poles += r.poles;
    totals.jb += r.jb;
    totals.ofc += r.ofc;
    totals.cat6 += r.cat6;
  }
  return totals;
}

const CAM_TYPE_LABEL = { B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K analytics' };
const SOURCE_LABEL = { S: 'Survey', A: 'Added', P: 'Planned design', F: '4K analytics: FRS, left object, crowd (LOA Sch-A 31)' };

/**
 * Build CSV rows (one row per camera + 1 header row).
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 * @returns {string[][]}
 */
export function buildCameraScheduleRows(plan) {
  const header = [
    'Camera ID',
    'Type',
    'Facing',
    'Point',
    'Location',
    'Region',
    'Chainage m',
    'Mount',
    'Survey line',
    'Source',
    'JB',
    'OFC route',
  ];

  const rows = [header];
  for (const cam of plan.cameras) {
    const pt = plan.pointById[cam.pointId];
    const zone = plan.zoneById[pt.zone];
    rows.push([
      cam.id,
      CAM_TYPE_LABEL[cam.type],
      cam.type === 'B' || cam.type === 'F' ? dirName(cam.dir) : '',
      pt.id,
      pt.label,
      zone.name,
      String(Math.round(pt.x)),
      pt.mount,
      pt.line,
      SOURCE_LABEL[pt.src] ?? 'Added',
      pt.jbId,
      pt.routeId,
    ]);
  }
  return rows;
}

/**
 * Serialize camera schedule to CSV string.
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 * @returns {string}
 */
export function buildCameraCsv(plan) {
  return buildCameraScheduleRows(plan)
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
