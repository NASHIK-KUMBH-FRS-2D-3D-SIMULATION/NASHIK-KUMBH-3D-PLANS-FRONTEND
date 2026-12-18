/**
 * Nashik Road town round the station, for the 3D view: an organised, built-up town on both sides
 * of the railway — shops and commercial buildings facing Station Road, residential colonies behind
 * them on a regular street grid, lower housing on the PF-4 (Jail Road) side, small parks between.
 *
 * Representative, not surveyed: OpenStreetMap could not be reached when this was made, so the
 * blocks follow the station's own axis and roads (Station Road, the PF-4 back road, the two level
 * crossings, which carry on as town streets) rather than real footprints. It never comes onto
 * railway land: everything lies beyond Station Road on the station side and beyond the PF-4 side
 * areas on the other, and the open forecourt facing the main entrance is kept clear.
 *
 * Units: metres. x = chainage along the tracks (as the plan), z = across the tracks, the plan's y
 * in metres (plan y × 0.4): + towards Station Road, − towards the PF-4 side.
 */

/** Plan y units → metres across the tracks. */
const KY = 0.4;
/** The town's extent along the tracks. */
const X0 = -1180;
const X1 = 1720;
/** Station Road (plan y 444–458) and the PF-4 side areas (plan y ≥ 2) as metres across. */
export const STATION_ROAD_Z = Object.freeze([444 * KY, 458 * KY]);
/**
 * Nearest the town comes to the railway, each side (metres across): beyond the holding areas'
 * outer edge on the station side (plan y 478, just past Station Road), beyond the PF-4 side areas.
 */
export const TOWN_EDGE = Object.freeze({ station: 478 * KY + 2, pf4: -12 });
/** Level crossings (plan x): their roads carry on through the town. */
const LC_X = Object.freeze([-549, 1209]);
/** Forecourt facing the main entrance (ENT1 / ENT2, plan x −130 … 44): kept open across Station Road. */
export const FORECOURT = Object.freeze({ x0: -150, x1: 66 });

/** Façade colours: the pale plaster shades of the town. */
export const FACADES = Object.freeze([0xf1ead9, 0xf3f1ea, 0xece0b8, 0xead4cb, 0xdedcd6, 0xd5e0e6, 0xe2c9b2, 0xd9e5d3]);

/** Small seeded random numbers, so the town is the same every time. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bands across the tracks, from the railway outwards. `kind`: 'front' = shops facing the road;
 * 'block' = a block of two rows of buildings back to back; 'road' = a town road (width = its band).
 * `floors`: [min, max] storeys (ground + upper floors).
 */
const STATION_SIDE = [
  { kind: 'front', d: 18, floors: [2, 4] },
  { kind: 'road', d: 7, name: 'service lane' },
  { kind: 'block', d: 76, floors: [3, 6] },
  { kind: 'road', d: 12, name: 'avenue' },
  { kind: 'block', d: 76, floors: [3, 6] },
  { kind: 'road', d: 8, name: 'lane' },
  { kind: 'block', d: 70, floors: [2, 4] },
];
const PF4_SIDE = [
  { kind: 'road', d: 10, name: 'Jail Road side road' },
  { kind: 'front', d: 16, floors: [2, 3] },
  { kind: 'road', d: 7, name: 'lane' },
  { kind: 'block', d: 72, floors: [2, 4] },
  { kind: 'road', d: 12, name: 'avenue' },
  { kind: 'block', d: 72, floors: [2, 4] },
  { kind: 'road', d: 8, name: 'lane' },
  { kind: 'block', d: 64, floors: [1, 3] },
];

/** Cross streets along the tracks: every ~130 m, and the two level-crossing roads. */
function crossStreets() {
  const xs = LC_X.map((x) => ({ x, w: 12, lc: true }));
  for (let x = X0 + 10; x < X1; x += 130) {
    if (LC_X.every((l) => Math.abs(x - l) > 70)) xs.push({ x, w: 9, lc: false });
  }
  return xs.sort((a, b) => a.x - b.x);
}

/**
 * Lay the town out.
 * @returns {{ buildings: Array<{x0:number,x1:number,z0:number,z1:number,h:number,floors:number,color:number,tank:boolean,kind:string}>,
 *   roads: Array<{x0:number,x1:number,z0:number,z1:number,name:string}>,
 *   plots: Array<{x0:number,x1:number,z0:number,z1:number}>, parks: Array<{x0:number,x1:number,z0:number,z1:number}>,
 *   plazas: Array<{x0:number,x1:number,z0:number,z1:number}> }}
 */
export function layoutTown() {
  const rand = rng(20261218);
  const buildings = [];
  const roads = [];
  const plots = [];
  const parks = [];
  const plazas = [];
  const cross = crossStreets();

  // Station Road carries on beyond the station's own stretch, and the cross streets run through the town
  roads.push({ x0: X0, x1: -640, z0: STATION_ROAD_Z[0], z1: STATION_ROAD_Z[1], name: 'Station Road' });
  roads.push({ x0: 1300, x1: X1, z0: STATION_ROAD_Z[0], z1: STATION_ROAD_Z[1], name: 'Station Road' });

  /** Spans along the tracks between the cross streets. */
  const spans = [];
  let at = X0;
  for (const c of cross) {
    if (c.x - c.w / 2 > at + 20) spans.push([at, c.x - c.w / 2]);
    at = c.x + c.w / 2;
  }
  if (X1 > at + 20) spans.push([at, X1]);

  const side = (bands, sign, z00) => {
    let z = z00;
    const zEnd = z00 + sign * bands.reduce((s, b) => s + b.d, 0);
    for (const c of cross) {
      const [a, b] = sign > 0 ? [z00, zEnd] : [zEnd, z00];
      roads.push({ x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: a, z1: b, name: c.lc ? 'Level-crossing road' : 'Cross street' });
    }
    let blockNo = 0;
    for (const band of bands) {
      const za = z;
      const zb = z + sign * band.d;
      const [lo, hi] = za < zb ? [za, zb] : [zb, za];
      z = zb;
      if (band.kind === 'road') {
        roads.push({ x0: X0, x1: X1, z0: lo, z1: hi, name: band.name });
        continue;
      }
      for (const [sx0, sx1] of spans) {
        // The forecourt facing the main entrance stays open (station side, first row only)
        if (sign > 0 && band.kind === 'front' && sx1 > FORECOURT.x0 && sx0 < FORECOURT.x1) {
          plazas.push({ x0: Math.max(sx0, FORECOURT.x0), x1: Math.min(sx1, FORECOURT.x1), z0: lo, z1: hi });
          if (sx0 < FORECOURT.x0) fillRow(sx0, FORECOURT.x0, lo, hi, band, sign, 'front', -sign);
          if (sx1 > FORECOURT.x1) fillRow(FORECOURT.x1, sx1, lo, hi, band, sign, 'front', -sign);
          continue;
        }
        plots.push({ x0: sx0, x1: sx1, z0: lo, z1: hi });
        blockNo += 1;
        // A small park in every seventh block (never in the shop rows)
        if (band.kind === 'block' && blockNo % 7 === 3) {
          parks.push({ x0: sx0 + 3, x1: sx1 - 3, z0: lo + 3, z1: hi - 3 });
          continue;
        }
        // The shop row faces the road nearest the railway
        if (band.kind === 'front') fillRow(sx0, sx1, lo, hi, band, sign, 'front', -sign);
        else {
          // Two rows back to back with a 6 m service lane between them, each facing its own road
          const mid = (lo + hi) / 2;
          fillRow(sx0, sx1, lo, mid - 3, band, sign, 'block', -1);
          fillRow(sx0, sx1, mid + 3, hi, band, sign, 'block', +1);
        }
      }
    }
  };

  /**
   * A row of buildings along a span: lots 12–24 m wide, gaps between, set back 1.5 m from the road
   * on the side they face (`face`: +1 = towards +z, −1 = towards −z).
   */
  function fillRow(x0, x1, z0, z1, band, sign, kind, face) {
    let x = x0 + 2;
    while (x1 - 2 - x >= 9) {
      let w = kind === 'front' ? 9 + rand() * 7 : 12 + rand() * 12;
      if (x1 - 2 - (x + w) < 9) w = x1 - 2 - x;
      const depth = z1 - z0;
      const d = Math.min(depth - 3, kind === 'front' ? depth - 3 : 14 + rand() * Math.max(0, depth - 18));
      const [fmin, fmax] = band.floors;
      // Taller buildings on the main roads near the cross streets; the shop row keeps low near the station
      let floors = fmin + Math.floor(rand() * (fmax - fmin + 1));
      // Now and then a taller landmark (at most 8 storeys)
      if (kind === 'block' && rand() < 0.05) floors = Math.min(8, fmax + 1 + Math.floor(rand() * 2));
      const h = floors * 3.2 + 0.6;
      // Set back 1.5 m from the road it faces
      const zz0 = face < 0 ? z0 + 1.5 : z1 - 1.5 - d;
      buildings.push({
        x0: x + 0.8,
        x1: x + w - 0.8,
        z0: zz0,
        z1: zz0 + d,
        h,
        floors,
        color: FACADES[Math.floor(rand() * FACADES.length)],
        tank: rand() < 0.65,
        kind,
        face,
        // Façade style: 0–1 seed for window rhythm, balconies, shop signs
        seed: rand(),
        // Stair head-room (mumty) on the roof of most buildings of three storeys or more
        mumty: floors >= 3 && rand() < 0.6,
      });
      x += w;
    }
  }

  side(STATION_SIDE, +1, TOWN_EDGE.station);
  side(PF4_SIDE, -1, TOWN_EDGE.pf4);
  return { buildings, roads, plots, parks, plazas };
}
