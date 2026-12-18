import { STATION_ID } from '../data/station.js';
import { dirName } from './cameras.js';
import { loaReserve } from './loaReserve.js';

/**
 * The one caution note shown on every Details tab, the all-stations summary and every print-out,
 * the same at every station: quantities can change once execution starts.
 */
export const SURVEY_NOTE = Object.freeze({
  title: 'Caution:',
  text: "These quantities are as per the site survey and the plan. They may change once execution starts, depending on actual site conditions (final pole positions, obstructions, cable routes and the railway's approvals). Final quantities will be confirmed by a joint measurement at site.",
});

/**
 * Face Recognition servers (LOA Sch-A 33: 23 servers for the 88 face-recognition 4K cameras, each
 * server for a minimum of 8 cameras). The 23 are shared by the stations' 4K cameras, one server for
 * every 4 cameras or part of 4, which comes to the LOA's 23 for the five stations.
 */
export const frServers = (cams) => Math.ceil(cams / 4);

/** LOA Sch-A 6 / 7: AI video analytics servers for all five stations. */
export const AI_SERVERS_LOA = 25;
/**
 * AI video analytics servers at each station (LOA Sch-A 6 supply, Sch-A 7 installation): the LOA's 25
 * shared in proportion to each station's Full HD cameras (the cameras the AI analytics licences,
 * Sch-A 8, are for), largest remainder. A test checks this is what `computeAiServers` gives for
 * the current plans.
 */
export const AI_SERVERS = Object.freeze({ nashik: 9, devlali: 4, odha: 5, kherwadi: 3, kasbe: 4 });

/**
 * Share the LOA's AI analytics servers in proportion to each station's Full HD cameras.
 * @param {Record<string, number>} hd station id → Full HD cameras (bullet + dome + PTZ)
 * @returns {Record<string, number>}
 */
export function computeAiServers(hd) {
  const ids = Object.keys(AI_SERVERS);
  const total = ids.reduce((s, id) => s + hd[id], 0);
  const raw = Object.fromEntries(ids.map((id) => [id, (AI_SERVERS_LOA * hd[id]) / total]));
  const out = Object.fromEntries(ids.map((id) => [id, Math.floor(raw[id])]));
  let left = AI_SERVERS_LOA - ids.reduce((s, id) => s + out[id], 0);
  for (const id of [...ids].sort((a, b) => raw[b] - out[b] - (raw[a] - out[a]) || ids.indexOf(a) - ids.indexOf(b))) {
    if (left <= 0) break;
    out[id] += 1;
    left -= 1;
  }
  return out;
}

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
 * Build the Bill of Materials line items matching LOA Sch-A item numbers. Each row's `qty` is what the
 * plan draws (`drawn`; Cat-6E from the region-wise rows so the totals agree) plus the station's share of
 * the LOA quantity not drawn (`reserve`, network items only; see loaReserve.js), so the five
 * stations' quantities add up to the LOA Schedule A quantities.
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 * @param {string} [stationId] station whose LOA reserve is added (default: the station shown)
 */
export function buildBomItems(plan, stationId = STATION_ID) {
  const cat6M = plan.regionRows.reduce((sum, r) => sum + r.cat6, 0);
  const ofcM = plan.totals.ofc.total;
  const jbCount = plan.jbs.length;
  const { B, D, P, F } = plan.totals.all;
  const { poles } = plan.totals;

  const rows = [
    { sl: 1, item: 'Full HD bullet type IP colour camera with housing & 128 GB SD card', schA: '1', unit: 'Nos', qty: B },
    { sl: 2, item: 'Full HD dome type IP colour camera with housing & 128 GB SD card', schA: '2', unit: 'Nos', qty: D },
    { sl: 3, item: 'Full HD PTZ type IP colour camera with housing & 128 GB SD card', schA: '3', unit: 'Nos', qty: P },
    { sl: 4, item: '4K UHD IP colour camera with video analytics (face recognition, left object, crowd) at entries, exits, stairs, FOBs, holding areas & passages', schA: '31', unit: 'Nos', qty: F },
    { sl: 5, item: 'Video Management & Recording software licence (one per Full HD camera)', schA: '5', unit: 'Nos', qty: B + D + P },
    { sl: 6, item: 'AI Video Analytics software licence (one per Full HD camera)', schA: '8', unit: 'Nos', qty: B + D + P },
    { sl: 7, item: 'AI Video Analytics server hardware (the LOA 25 shared by Full HD cameras)', schA: '6', unit: 'Nos', qty: AI_SERVERS[stationId] ?? 0 },
    { sl: 8, item: 'Installation, testing & commissioning of AI Video Analytics server', schA: '7', unit: 'Nos', qty: AI_SERVERS[stationId] ?? 0 },
    { sl: 9, item: 'Face Recognition software licence (one per 4K camera, viewing at station, RPF post & server room)', schA: '32', unit: 'Nos', qty: F },
    { sl: 10, item: 'Face Recognition server hardware (the LOA 23, each server for minimum 8 cameras, shared by 4K cameras)', schA: '33', unit: 'Nos', qty: frServers(F) },
    { sl: 11, item: 'Decorative octagonal GI pole 5 m, double bracket & foundation', schA: '13', unit: 'Nos', qty: poles },
    { sl: 12, item: 'Field junction box (JB): 19" 9U wall-mount rack', schA: '18', unit: 'Nos', qty: jbCount },
    { sl: 13, item: '8-port 10/100/1000 L2 smart managed PoE switch with 2 SFP uplinks', schA: '19', unit: 'Nos', qty: jbCount },
    { sl: 14, item: '12-port rack-mount LIU', schA: '21', unit: 'Nos', qty: jbCount },
    { sl: 15, item: 'Installation & commissioning of 12-port LIU', schA: '23', unit: 'Nos', qty: jbCount },
    { sl: 16, item: 'Single-mode SC/ST optic fibre pigtails (12 per LIU)', schA: '22', unit: 'Nos', qty: jbCount * 12 },
    { sl: 17, item: 'Fusion splicing / termination per fibre (12 per LIU)', schA: '24', unit: 'Nos', qty: jbCount * 12 },
    { sl: 18, item: 'STP Cat-6E networking cable (JB → camera)', schA: '25', unit: 'm', qty: cat6M },
    { sl: 19, item: 'Laying data cable in 25 mm PVC conduit on walls, FOBs, platforms', schA: '26', unit: 'm', qty: cat6M },
    { sl: 20, item: 'Aerial armoured OFC, 6-fibre single-mode', schA: '27', unit: 'm', qty: ofcM },
    { sl: 21, item: 'PLB HDPE pipe 40/33 (duct) for OFC', schA: '29', unit: 'm', qty: ofcM },
  ];
  return rows.map((r) => {
    const reserve = loaReserve(stationId, r.schA);
    return { ...r, drawn: r.qty, reserve, qty: r.qty + reserve };
  });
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
