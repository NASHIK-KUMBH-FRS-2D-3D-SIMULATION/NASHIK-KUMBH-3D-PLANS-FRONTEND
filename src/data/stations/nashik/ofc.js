import { KY } from './frame.js';

/**
 * Control room and 20 OFC routes (survey lengths where given; others estimated from the drawing).
 * Ported verbatim from Nashik_Road_CCTV_Plan_Survey_01-12-2026.html.
 */

export const CR = Object.freeze({ x: -55, y: 290, w: 26, h: 26 });

const RAW_OFC = [
  { id: 'OF-01', name: 'Platform 1 trench', z: ['PF1', 'STN', 'NBLD', 'PCL'], len: 750, src: 'S', segs: [[[-42, 290], [-42, 267]], [[-440, 267], [204, 267]]] },
  { id: 'OF-02', name: 'Platform 2 & 3 (one shared cable)', z: ['PF23'], len: 750, src: 'S', segs: [[[-55, 296], [-119, 296], [-119, 170]], [[-258, 170], [380, 170]]] },
  { id: 'OF-03', name: 'Platform 4', z: ['PF4'], len: 750, src: 'S', segs: [[[-55, 300], [-117, 300], [-117, 72]], [[-132, 72], [479, 72]]] },
  { id: 'OF-04', name: 'FOB-1 riser', z: ['FOB1'], len: 250, src: 'S', segs: [[[-55, 304], [-115, 304], [-115, 26]]] },
  { id: 'OF-05', name: 'PF-4 back side (Kumbh office → health centre)', z: ['PF4B'], len: 300, src: 'S', segs: [[[-55, 308], [-113, 308], [-113, 60], [24, 60]]] },
  { id: 'OF-06', name: 'PF-4 reservation counter / FOB parking', z: ['PF4B'], len: null, src: 'E', segs: [[[-121, 62], [-246, 62]]] },
  { id: 'OF-07', name: 'FOB-3 riser', z: ['FOB3'], len: 250, src: 'X', segs: [[[187, 267], [187, 20]]] },
  { id: 'OF-10', name: 'FOB-2 riser', z: ['FOB2'], len: 150, src: 'S', segs: [[[75, 298], [75, 72]]] },
  { id: 'OF-11', name: 'First entry', z: ['ENT1'], len: 300, src: 'S', segs: [[[-36, 316], [-36, 432]]] },
  { id: 'OF-12', name: 'Second entry', z: ['ENT2'], len: 300, src: 'S', segs: [[[-48, 316], [-48, 343], [-90, 343], [-90, 432]]] },
  { id: 'OF-13', name: 'PF-1 exit & back-side parking', z: ['EXPK'], len: 300, src: 'S', segs: [[[-32, 316], [-32, 340], [120, 340]], [[120, 286], [120, 432]]] },
  { id: 'OF-14', name: 'Parcel office, parcel track, parcel outside area', z: ['PCL'], len: null, src: 'E', segs: [[[-334, 267], [-334, 430]], [[-334, 298], [-468, 298]]] },
  { id: 'OF-15', name: 'Holding areas & HA parking (from the PF-1 Devlali end)', z: ['HOP', 'HA1', 'HA2'], len: null, src: 'E', segs: [[[204, 267], [216, 267], [216, 333], [452, 333]]] },
  { id: 'OF-21', name: 'PF-1 CSMT end: IOW / PWI / office / GS area (spur off the holding-area route)', z: ['PF1'], len: null, src: 'E', segs: [[[216, 267], [318, 267]]] },
  { id: 'OF-16', name: 'Yard 1', z: ['YD1'], len: 600, src: 'S', segs: [[[216, 331], [880, 331]]] },
  { id: 'OF-17', name: 'Yards 2 & 3', z: ['YD2', 'YD3'], len: null, src: 'E', segs: [[[452, 333], [452, 346], [872, 346]]] },
  { id: 'OF-18', name: 'Goods office → LC → end shunt', z: ['GDS'], len: null, src: 'E', segs: [[[880, 331], [880, 334], [1272, 334], [1272, 252]]] },
  { id: 'OF-20', name: 'Stabling lines, Bhusawal side (from the FOB-1 riser along the PF-4 back road)', z: ['STB'], len: null, src: 'E', segs: [[[-115, 50], [-525, 50]]] },
  { id: 'OF-19', name: 'LC → outside PF-4 → PF-4 end, Yard 4', z: ['LCR', 'YD4'], len: null, src: 'E', segs: [[[1209, 334], [1209, 60], [479, 60]]] },
];

/**
 * Compute Manhattan metric length (with KY across-track scale) of one polyline segment.
 * @param {[number, number][]} s
 * @returns {number}
 */
export function segLen(s) {
  let L = 0;
  for (let i = 1; i < s.length; i++) {
    L += Math.abs(s[i][0] - s[i - 1][0]) + Math.abs(s[i][1] - s[i - 1][1]) * KY;
  }
  return L;
}

/** @type {readonly import('./types.js').OfcRoute[]} */
export const OFC = Object.freeze(
  RAW_OFC.map((r) => {
    const drawnM = r.segs.reduce((a, s) => a + segLen(s), 0);
    const lengthM = r.len == null ? Math.ceil((drawnM * 1.15 + 30) / 10) * 10 : r.len;
    /** @type {'survey'|'estimated'|'assumed'} */
    const basis = r.src === 'S' ? 'survey' : r.src === 'X' ? 'assumed' : 'estimated';
    return Object.freeze({
      id: r.id,
      name: r.name,
      zones: Object.freeze([...r.z]),
      lengthM,
      drawnM,
      basis,
      segments: Object.freeze(r.segs.map((seg) => Object.freeze(seg.map((pt) => Object.freeze([...pt]))))),
    });
  })
);

/** @type {Record<string, readonly import('./types.js').OfcRoute[]>} */
export const ZROUTE = Object.freeze(
  OFC.reduce((acc, route) => {
    for (const z of route.zones) {
      if (!acc[z]) acc[z] = [];
      acc[z].push(route);
    }
    return acc;
  }, /** @type {Record<string, import('./types.js').OfcRoute[]>} */ ({}))
);
