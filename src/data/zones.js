/**
 * 24 station regions in tour order (Manmad → Devlali), region lookup, and map-pin anchors.
 * Ported verbatim from Nashik_Road_CCTV_Plan_Survey_01-12-2026.html.
 */

/** @type {readonly import('./types.js').Zone[]} */
export const ZONES = Object.freeze([
  { id: 'PCL', name: 'Parcel office, parcel track & PF-1 end board', sub: 'PF-1 Manmad end · LC 0.52 km beyond it', col: '#b45309', box: [-575, 88, -286, 446] },
  { id: 'STN', name: 'Station building & waiting halls', sub: 'Godavari hall, lobby, waiting halls 1–4, booking, medical', col: '#0d9488', box: [-292, 270, 36, 334] },
  { id: 'PF1', name: 'Platform 1', sub: '535 m (OSM) · PTZ at both ends · junctions towards SSE office', col: '#2563eb', box: [-444, 232, 214, 272] },
  { id: 'PF23', name: 'Platform 2 & 3 (island)', sub: '650 m each, one shared OFC', col: '#ea580c', box: [-268, 136, 390, 204] },
  { id: 'PF4', name: 'Platform 4', sub: '610 m · PTZ at the Devlali / LTT end', col: '#e11d48', box: [-142, 66, 490, 108] },
  { id: 'PF4B', name: 'PF-4 back side', sub: 'Reservation counter, FOB parking, Kumbh office → health centre', col: '#0369a1', box: [-252, 2, 40, 70] },
  { id: 'FOB1', name: 'FOB-1', sub: 'Walk-over bridge with staircases, up to the station building', col: '#7c3aed', box: [-274, 64, -224, 292] },
  { id: 'FOB2', name: 'FOB-2', sub: 'Ramps + skywalk to PF-4 outside (new)', col: '#7c3aed', box: [-218, 0, -126, 262] },
  { id: 'FOB3', name: 'FOB-3', sub: 'Lifts + escalators + stairs, slope off PF-4', col: '#7c3aed', box: [-168, 16, -78, 292] },
  { id: 'ENT2', name: 'Second entry', sub: 'OFC 300 m', col: '#65a30d', box: [-130, 280, -58, 446] },
  { id: 'ENT1', name: 'First entry (main forecourt)', sub: 'OFC 300 m', col: '#65a30d', box: [-56, 334, 44, 446] },
  { id: 'NBLD', name: 'New station building', sub: 'PF-1 poles beside the new building', col: '#0891b2', box: [36, 236, 114, 334] },
  { id: 'FOB4', name: 'FOB-4', sub: 'Stair bridge at the new station building', col: '#7c3aed', box: [38, 64, 102, 306] },
  { id: 'EXPK', name: 'PF-1 exit & back-side parking', sub: 'OFC 300 m', col: '#65a30d', box: [92, 270, 162, 446] },
  { id: 'FOB5', name: 'FOB-5', sub: 'Ramps, near the SSE office (new)', col: '#7c3aed', box: [128, 12, 214, 306] },
  { id: 'HOP', name: 'Holding-area parking', sub: '1 pole × 8 bullet', col: '#a16207', box: [158, 338, 214, 448] },
  { id: 'HA1', name: 'Holding area 1', sub: 'Entry from Station Road, exit walkway to PF-1', col: '#a16207', box: [200, 276, 352, 478] },
  { id: 'HA2', name: 'Holding area 2', sub: 'Entry from Station Road, exit walkway to PF-1', col: '#a16207', box: [346, 276, 462, 478] },
  { id: 'YD1', name: 'Yard 1', sub: 'Both-end access · OFC 600 m', col: '#4d7c0f', box: [322, 232, 886, 338] },
  { id: 'YD2', name: 'Yard 2', sub: 'Both ends PTZ', col: '#4d7c0f', box: [464, 344, 666, 446] },
  { id: 'YD3', name: 'Yard 3', sub: 'Both ends PTZ', col: '#4d7c0f', box: [674, 344, 876, 446] },
  { id: 'YD4', name: 'Yard 4', sub: 'PF-4 side · both ends PTZ', col: '#4d7c0f', box: [692, 40, 968, 108] },
  { id: 'GDS', name: 'Goods office → LC → end shunt', sub: 'Yard 1 end, 100 m poles', col: '#57534e', box: [876, 232, 1290, 350] },
  { id: 'LCR', name: 'LC → PF-4 end (7 poles)', sub: 'Outside PF-4 up to the PF-4 signal shutter', col: '#0f766e', box: [466, 26, 1222, 72] },
]);

/** @type {Record<import('./types.js').ZoneId, import('./types.js').Zone>} */
export const ZM = Object.freeze(Object.fromEntries(ZONES.map((z) => [z.id, z])));

/**
 * Return the smallest-area region containing (x, y), or null if outside all boxes.
 * @param {number} x
 * @param {number} y
 * @returns {import('./types.js').ZoneId | null}
 */
export function regionAt(x, y) {
  let best = null;
  let ba = 1e12;
  for (const z of ZONES) {
    const b = z.box;
    if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) {
      const a = (b[2] - b[0]) * (b[3] - b[1]);
      if (a < ba) {
        ba = a;
        best = z.id;
      }
    }
  }
  return best;
}

/** Map-pin coordinates for non-FOB regions (FOBs use purple deck tags). */
export const PIN = Object.freeze({
  PCL: [-390, 334],
  STN: [-200, 300],
  PF1: [-262, 253],
  PF23: [100, 170],
  PF4: [300, 87],
  PF4B: [-60, 27],
  ENT2: [-92, 395],
  ENT1: [-6, 395],
  NBLD: [95, 306],
  EXPK: [127, 395],
  HOP: [186, 395],
  HA1: [301, 396],
  HA2: [398, 396],
  YD1: [600, 283],
  YD2: [565, 396],
  YD3: [775, 396],
  YD4: [830, 86],
  GDS: [1080, 300],
  LCR: [840, 48],
});
