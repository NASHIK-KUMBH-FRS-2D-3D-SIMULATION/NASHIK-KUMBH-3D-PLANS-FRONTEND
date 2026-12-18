import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ZS } from './helpers3d.js';
import { PARCEL_BUFFER_X, PARCEL_SIDING, STABLING_LINES } from '../../../data/site.js';
import { TRAIN_RUNS as RUNS, X_LIMITS } from '../../../data/frame.js';
import { CONTACT_H, RAIL_OFFSET, RAIL_TOP } from './TrackBuilder.js';

/**
 * Moving trains for context (SIMULATED — not a timetable): passenger rakes that brake into the
 * platform, dwell, and pull out, plus a freight train passing through on the PF-4 line.
 * Motion is along the straight lines of the station's TRAIN_RUNS; a run on a loop crosses over
 * from its main line at the loop's ends.
 *
 * Rolling stock to published dimensions (Indian Railways):
 *  - WAP-7 locomotive: 20.56 m long, 3.15 m wide, Co-Co on two 3-axle Flexicoil bogies (axles
 *    1.85 m apart, 15.7 m overall wheelbase, 1.092 m wheels); white body, red band, dark lower
 *    body; cab at both ends with twin windscreens, headlights, marker lamps, buffers, CBC coupler
 *    and cowcatcher; two pantographs (rear one raised to the contact wire), roof insulators and
 *    HV bus bar; transformer tank and air reservoirs underneath.
 *  - LHB coach: 23.54 m body, 24.0 m over couplers, 3.24 m wide, 4.04 m above rail; FIAT bogies
 *    (2.56 m wheelbase, centres 14.9 m apart, 0.915 m wheels) with coil and air springs; CBC
 *    couplers at 1.105 m; enclosed vestibules; roof AC units on AC coaches, ventilators on the
 *    others; power cars at both ends of a mail rake; red tail lamp on the last coach.
 *  - MEMU: no locomotive — driving motor cars with cabs at both ends, pantographs on the motor
 *    cars, white and violet.
 *  - BOXN open wagons: 10.71 m over couplers, CASNUB bogies; hauled by the same Co-Co loco.
 * Details such as equipment layout are representative, not drawings.
 */

const LOCO_L = 20.56;
const LHB = { L: 23.54, pitch: 24.0, W: 3.24, bc: 7.45, ax: 1.28, wr: 0.4575 };
const MEMU = { L: 21.34, pitch: 21.9, W: 3.24, bc: 7.3, ax: 1.45, wr: 0.457 };
const BOXN = { L: 10.0, pitch: 10.71, W: 3.2, bc: 3.26, ax: 1.0, wr: 0.5 };
/**
 * Rakes as run by Central Railway with head-on generation (HOG): an SLRD (luggage, guard and
 * Divyangjan coach) at both ends, general (GS) coaches next to them, then the reserved coaches in
 * their marked positions. Coach types: slrd, general (GS), seater (2S, D), chair (AC chair car, C),
 * sleeper (S), ac (AC 3-tier, B), ac2 (AC 2-tier, A), pantry (PC). Train numbers and names are
 * those on the station's indication boards (displayRoster); compositions are representative.
 */
const RAKES = {
  // 12110 Manmad – Mumbai CSMT Panchavati Express: day train, second sitting and AC chair cars
  panchavati: {
    no: '12110', hi: 'मनमाड – मुंबई सीएसएमटी पंचवटी एक्सप्रेस', en: 'MANMAD – MUMBAI CSMT  PANCHAVATI EXP',
    order: ['slrd', 'general', 'general', 'seater', 'seater', 'seater', 'seater', 'seater', 'seater', 'seater', 'seater', 'chair', 'chair', 'chair', 'general', 'slrd'],
  },
  // 12137 Mumbai CSMT – Firozpur Punjab Mail
  punjab: {
    no: '12137', hi: 'मुंबई सीएसएमटी – फिरोजपुर पंजाब मेल', en: 'MUMBAI CSMT – FIROZPUR  PUNJAB MAIL',
    order: ['slrd', 'general', 'general', 'sleeper', 'sleeper', 'sleeper', 'sleeper', 'sleeper', 'pantry', 'ac', 'ac', 'ac', 'ac2', 'slrd'],
  },
  // 12141 Lokmanya Tilak T – Patliputra Express
  patliputra: {
    no: '12141', hi: 'लोकमान्य तिलक ट. – पाटलिपुत्र एक्सप्रेस', en: 'LOKMANYA TILAK T – PATLIPUTRA EXP',
    order: ['slrd', 'general', 'general', 'sleeper', 'sleeper', 'sleeper', 'sleeper', 'sleeper', 'sleeper', 'ac', 'ac', 'ac', 'ac', 'ac2', 'general', 'slrd'],
  },
};
/** Which rake runs where: Nasik Road by platform (as its indication boards); elsewhere by direction. */
const rakeFor = (run) => (run.pf === 'PF1' ? RAKES.panchavati : run.pf === 'PF2' ? RAKES.punjab : run.pf === 'PF4' ? RAKES.patliputra : run.dir > 0 ? RAKES.panchavati : RAKES.punjab);
/** Coach position code painted on each coach (S1, B2, GS …), counting each type from the locomotive. */
const positionCodes = (order) => {
  const n = {};
  const pre = { sleeper: 'S', ac: 'B', ac2: 'A', chair: 'C', seater: 'D' };
  return order.map((t) => (pre[t] ? `${pre[t]}${(n[t] = (n[t] ?? 0) + 1)}` : { general: 'GS', slrd: 'SLRD', pantry: 'PC', power: 'EOG' }[t] ?? ''));
};
/** Stabled rake without its locomotive (generic). */
const STABLED_ORDER = ['slrd', 'general', 'sleeper', 'sleeper', 'sleeper', 'ac', 'ac', 'pantry', 'ac', 'slrd'];

const APPROACH_M = 700; // braking distance shown on screen
const APPROACH_S = 55;
const DWELL_S = 22;
const DEPART_S = 50;
const REST_S = 18;
const FREIGHT_SPEED = 14; // m/s
/** Freight: off the scene for this many metres of running (about 45 s) before it comes round again. */
const FREIGHT_GAP_M = 630;
/**
 * The modelled track: trains run only on it. A train comes in at one end and goes out at the
 * other, and nothing of it is drawn past either end (each vehicle is cut off exactly at the track
 * end, as if the line ran on out of the picture); once the whole rake is past the end the train is
 * taken out of the scene until its next run.
 */
const SPAN = [X_LIMITS[0], X_LIMITS[1]];
/** World-space planes that keep only what lies within the track's chainage (moving trains only). */
const TRACK_CLIP = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -SPAN[0]), new THREE.Plane(new THREE.Vector3(-1, 0, 0), SPAN[1])];
const COUPLER_Y = 1.105;

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager }} deps
 */
export function buildTrains({ groups, materials }) {
  const tex = materials.tex;
  const coachMats = {};
  /** Coach side material for a livery and coach type (created once). */
  const coachMat = (livery, type) =>
    (coachMats[`${livery}-${type}`] ??= materials.standard(0xffffff, { map: tex.coachSide(livery, type), roughness: 0.45, metalness: 0.15 }));
  const mats = {
    loco: materials.standard(0xffffff, { map: tex.locoSide(), roughness: 0.42, metalness: 0.12 }),
    locoFront1: materials.standard(0xffffff, { map: tex.locoFront('CAB1'), roughness: 0.42, metalness: 0.12 }),
    locoFront2: materials.standard(0xffffff, { map: tex.locoFront('CAB2'), roughness: 0.42, metalness: 0.12 }),
    roof: materials.standard(0xc2c7ce, { metalness: 0.55, roughness: 0.4 }),
    dark: materials.standard(0x1b1e23, { metalness: 0.5, roughness: 0.58 }),
    steel: materials.standard(0xb8bec5, { metalness: 0.85, roughness: 0.3 }),
    panto: materials.standard(0x9a8046, { metalness: 0.72, roughness: 0.35 }),
    glass: materials.standard(0x0f172a, { metalness: 0.7, roughness: 0.12 }),
    lamp: materials.standard(0xfff7d6, { emissive: 0xfff1b8, emissiveIntensity: 1.2 }),
    red: materials.standard(0xdc2626, { emissive: 0xb91c1c, emissiveIntensity: 0.9 }),
    band: materials.standard(0xdc2626, { roughness: 0.48 }),
    white: materials.standard(0xf2f4f7, { roughness: 0.45 }),
    yellow: materials.standard(0xf2c230, { roughness: 0.6 }),
    insul: materials.standard(0x6b3a24, { roughness: 0.32 }),
    wagon: materials.standard(0x7a3b22, { roughness: 0.85, metalness: 0.2 }),
    violet: materials.standard(0x6d28d9, { roughness: 0.5 }),
  };

  /** Box with its long sides textured and ends / top / bottom sampling the body colour. */
  const bodyGeo = (L, H, W) => {
    const g = new THREE.BoxGeometry(L, H, W);
    const uv = g.attributes.uv;
    for (let face = 0; face < 4; face++) {
      for (let k = 0; k < 4; k++) uv.setXY(face * 4 + k, 0.02, 0.97);
    }
    uv.needsUpdate = true;
    return g;
  };
  const at = (geo, x, y, z = 0) => geo.translate(x, y, z);
  const box = (l, h, w) => new THREE.BoxGeometry(l, h, w);
  const cylX = (r, len, seg = 12) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
  const cylZ = (r, len, seg = 14) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
  const cylY = (r, len, seg = 10) => new THREE.CylinderGeometry(r, r, len, seg);
  /** Round bar from a to b (pantograph arms, rods). */
  const bar = (a, b, r) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const g = cylY(r, A.distanceTo(B), 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  };

  /** One wheelset: two wheels on the rails, axle, and axle boxes outside the wheels. */
  const wheelset = (P, x, r) => {
    for (const z of [-RAIL_OFFSET, RAIL_OFFSET]) {
      P.steel.push(at(cylZ(r, 0.13), x, r, z));
      P.dark.push(at(cylZ(r * 0.62, 0.15), x, r, z * 1.002)); // web / disc centre
    }
    P.dark.push(at(cylZ(0.09, 2.0, 8), x, r));
    for (const z of [-1.08, 1.08]) P.dark.push(at(box(0.38, 0.32, 0.26), x, r, z));
  };
  /** Co-Co loco bogie (Flexicoil): side frames, three wheelsets, coil springs, traction motors. */
  const locoBogie = (P, x) => {
    const r = 0.546;
    for (const z of [-1.08, 1.08]) P.dark.push(at(box(4.9, 0.42, 0.22), x, 0.95, z));
    for (const bx of [-1.85, 0, 1.85]) {
      wheelset(P, x + bx, r);
      for (const z of [-1.08, 1.08]) P.steel.push(at(cylY(0.13, 0.36), x + bx, 1.3, z));
      P.dark.push(at(box(0.8, 0.6, 1.3), x + bx + 0.5, 0.75)); // traction motor
    }
    for (const bx of [-2.6, 2.6]) P.dark.push(at(box(0.25, 0.32, 2.4), x + bx, 0.95));
  };
  /** FIAT / CASNUB style two-axle bogie: side frames, transom, coil springs, air springs. */
  const coachBogie = (P, x, ax, r, air) => {
    for (const z of [-1.0, 1.0]) P.dark.push(at(box(ax * 2 + 0.9, 0.3, 0.24), x, r + 0.32, z));
    P.dark.push(at(box(0.5, 0.3, 2.1), x, r + 0.32));
    for (const bx of [-ax, ax]) {
      wheelset(P, x + bx, r);
      for (const z of [-1.0, 1.0]) P.steel.push(at(cylY(0.11, 0.3), x + bx, r + 0.55, z));
    }
    if (air) for (const z of [-1.0, 1.0]) P.dark.push(at(cylY(0.3, 0.32, 14), x, r + 0.72, z)); // air springs
  };
  /** CBC coupler head at an end (x), pointing out (s = +1 front, −1 rear). */
  const coupler = (P, x, s) => {
    P.dark.push(at(box(0.7, 0.3, 0.34), x + s * 0.35, COUPLER_Y));
    P.dark.push(at(box(0.18, 0.42, 0.5), x + s * 0.72, COUPLER_Y));
  };

  /** Ribbed brown porcelain roof insulator at (x, y, z), vertical height h. */
  const ribbedInsul = (P, x, y, z, h = 0.45) => {
    P.insul.push(at(cylY(0.055, h, 8), x, y, z));
    for (let k = -2; k <= 2; k++) P.insul.push(at(cylY(0.105, 0.032, 10), x, y + k * (h * 0.17), z));
  };

  /** Pantograph on the roof at x: raised to the contact wire, or folded down (bronze-gold arms, Image 4). */
  const pantograph = (P, x, roofY, raised) => {
    P.dark.push(at(box(1.9, 0.14, 1.5), x, roofY + 0.07));
    for (const z of [-0.6, 0.6]) {
      ribbedInsul(P, x - 0.8, roofY + 0.22, z, 0.38);
      ribbedInsul(P, x + 0.8, roofY + 0.22, z, 0.38);
    }
    const base = roofY + 0.42;
    const head = raised ? CONTACT_H - RAIL_TOP : base + 0.24;
    const knee = raised ? [x + 1.05, (base + head) / 2] : [x + 1.15, base + 0.12];
    for (const z of [-0.45, 0.45]) {
      P.panto.push(bar([x - 0.72, base, z], [knee[0], knee[1], z * 0.6], 0.036));
      P.panto.push(bar([knee[0], knee[1], z * 0.6], [x, head, z * 0.28], 0.03));
    }
    // Diagonal cross-brace & twin collector contact strips
    P.panto.push(bar([x - 0.72, base, -0.45], [knee[0], knee[1], 0.27], 0.022));
    P.panto.push(at(box(0.22, 0.05, 1.9), x, head));
    P.dark.push(at(box(0.08, 0.05, 1.55), x - 0.05, head + 0.05));
    P.dark.push(at(box(0.08, 0.05, 1.55), x + 0.05, head + 0.05));
  };

  /** WAP-7 locomotive, front at local x = 0, running towards +x (matching Image 4). */
  const loco = (P) => {
    const L = LOCO_L;
    const cx = -L / 2;
    P.loco.push(at(bodyGeo(L - 0.5, 2.75, 3.05), cx, 2.55)); // body side 1.18–3.93 m
    P.roof.push(at(box(L - 1.9, 0.3, 2.86), cx, 4.07));
    // Front & rear nose panels (CAB1 / CAB2 with Indian Flag, red band, WAP7, 30809)
    P.locoFront1.push(new THREE.PlaneGeometry(3.04, 2.74).rotateY(Math.PI / 2).translate(-0.235, 2.55, 0));
    P.locoFront2.push(new THREE.PlaneGeometry(3.04, 2.74).rotateY(-Math.PI / 2).translate(-L + 0.235, 2.55, 0));

    // Cab ends: sloped cab brow, twin windscreens with black protective grilles, twin nose headlights, cowcatcher
    for (const [ex, s] of [
      [-0.25, 1],
      [-L + 0.25, -1],
    ]) {
      // Sloped cab brow between nose top (3.92m) and main roof (4.22m)
      P.roof.push(at(box(0.75, 0.26, 2.86).rotateZ(-s * 0.36), ex - s * 0.36, 4.02));
      // Twin front windshields + black centre mullion + protective black wire grilles (Image 4)
      for (const z of [-0.62, 0.62]) {
        P.glass.push(at(box(0.08, 0.90, 1.08), ex + s * 0.025, 3.32, z));
        // Protective grille frame & bars over windshield
        for (const dz of [-0.36, -0.12, 0.12, 0.36]) P.dark.push(at(box(0.03, 0.90, 0.028), ex + s * 0.075, 3.32, z + dz));
        for (const dy of [-0.30, 0, 0.30]) P.dark.push(at(box(0.03, 0.028, 1.08), ex + s * 0.075, 3.32 + dy, z));
      }
      P.dark.push(at(box(0.09, 0.94, 0.12), ex + s * 0.03, 3.32));

      // Twin circular nose headlights in silver pod at center-nose (Image 4)
      P.steel.push(at(box(0.10, 0.26, 0.62), ex + s * 0.03, 2.66, 0.14));
      for (const dz of [-0.14, 0.14]) P.lamp.push(at(cylX(0.09, 0.06), ex + s * 0.08, 2.66, 0.14 + dz));

      // Cab roof flasher/headlight hood & dual air horns
      P.dark.push(at(box(0.36, 0.24, 0.68), ex - s * 0.38, 4.24));
      P.lamp.push(at(cylX(0.09, 0.05), ex - s * 0.19, 4.24));
      for (const z of [-0.45, 0.45]) P.dark.push(at(cylX(0.05, 0.28), ex - s * 0.55, 4.22, z));

      // Marker lamps low on the face
      for (const z of [-1.15, 1.15]) (s > 0 ? P.lamp : P.red).push(at(box(0.06, 0.14, 0.22), ex + s * 0.04, 1.78, z));

      // Buffers, CBC coupler and slotted cowcatcher (Image 4)
      for (const z of [-0.978, 0.978]) {
        P.dark.push(at(cylX(0.11, 0.52), ex + s * 0.28, COUPLER_Y, z));
        P.dark.push(at(cylX(0.22, 0.06), ex + s * 0.54, COUPLER_Y, z));
      }
      coupler(P, ex, s);
      P.dark.push(at(box(0.1, 0.62, 2.86).rotateZ(s * 0.38), ex + s * 0.52, 0.42));
      for (let gz = -1.2; gz <= 1.2; gz += 0.3) P.dark.push(at(box(0.12, 0.58, 0.05).rotateZ(s * 0.38), ex + s * 0.55, 0.42, gz));

      // Cab door steps and vertical grab rails on both sides
      for (const z of [-1.56, 1.56]) {
        P.dark.push(at(box(0.65, 0.06, 0.24), ex - s * 1.4, 0.95, z));
        P.steel.push(at(cylY(0.025, 1.25, 6), ex - s * 1.05, 2.02, z * 1.01));
      }
    }
    // Roof: two pantographs (rear raised), ribbed brown insulators, HV busbar, cooling grilles & roof rails
    pantograph(P, -L + 3.6, 4.22, true);
    pantograph(P, -3.6, 4.22, false);
    P.steel.push(at(cylX(0.04, L - 8.4, 6), cx, 4.74));
    for (const bx of [-6.0, -8.2, cx, -L + 8.2, -L + 6.0]) ribbedInsul(P, bx, 4.46, 0, 0.48);
    for (const bx of [-7.1, -9.4, -11.7, -13.9]) P.roof.push(at(box(1.75, 0.16, 2.0), bx, 4.28));
    for (const z of [-1.18, 1.18]) {
      P.steel.push(at(cylX(0.022, L - 9.2, 6), cx, 4.54, z));
      for (const px of [-6.4, -8.8, -11.4, -14.0]) P.steel.push(at(cylY(0.02, 0.34, 6), px, 4.38, z));
    }
    // Underframe: transformer tank, air reservoirs, battery boxes
    P.dark.push(at(box(L - 1.2, 0.3, 2.9), cx, 1.05));
    P.dark.push(at(box(4.6, 0.85, 2.3), cx, 0.65));
    for (const z of [-1.2, 1.2]) P.steel.push(at(cylX(0.24, 3.6), cx - 3.6, 0.72, z));
    for (const z of [-1.3, 1.3]) P.dark.push(at(box(1.6, 0.5, 0.4), cx + 3.4, 0.72, z));
    for (const bx of [-L / 2 + 6.0, -L / 2 - 6.0]) locoBogie(P, bx);
  };

  /** LHB coach (or a MEMU car with `memu`), its front end at local x. */
  const coach = (P, x, type, livery, opts = {}) => {
    const D = opts.memu ? MEMU : LHB;
    const cx = x - D.L / 2;
    const key = `body:${livery}-${type}`;
    (P[key] ??= []).push(at(bodyGeo(D.L, 2.8, D.W), cx, 2.5)); // body side 1.10–3.90 m
    // Curved roof up to 4.04 m above rail
    P.roof.push(at(new THREE.CylinderGeometry(D.W / 2, D.W / 2, D.L, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.29, 1), cx, 3.9));
    if (type === 'ac' || type === 'ac2' || type === 'chair' || type === 'pantry' || opts.memu) {
      // Roof-mounted AC package units near both ends
      for (const vx of [-D.L / 2 + 3.4, D.L / 2 - 3.4]) {
        P.roof.push(at(box(2.6, 0.3, 1.7), cx + vx, 4.18));
        for (const k of [-0.6, 0.6]) P.dark.push(at(cylY(0.32, 0.05, 14), cx + vx + k, 4.34));
      }
    } else if (type !== 'power' && type !== 'parcel' && type !== 'slrd') {
      for (let k = 0; k < 7; k++) P.roof.push(at(cylY(0.2, 0.2, 10), cx - D.L / 2 + 3 + k * 2.95, 4.08)); // roof ventilators
    } else if (type === 'slrd') {
      for (let k = 0; k < 4; k++) P.roof.push(at(cylY(0.2, 0.2, 10), cx - D.L / 2 + 4 + k * 2.95, 4.08)); // ventilators over the seating
    } else {
      P.dark.push(at(box(3.2, 0.35, 1.4), cx - 4, 4.12)); // generator exhaust housings
      for (const k of [-1.2, 1.2]) P.steel.push(at(cylY(0.15, 0.6, 10), cx - 4 + k, 4.45));
    }
    // Underframe: sole bar, equipment boxes, brake / air tanks, door steps
    P.dark.push(at(box(D.L - 0.4, 0.22, D.W - 0.2), cx, 1.0));
    for (const [ex, ew] of [
      [-2.6, 2.8],
      [1.2, 2.2],
      [3.9, 1.6],
    ]) P.dark.push(at(box(ew, 0.55, 2.2), cx + ex, 0.62));
    P.steel.push(at(cylX(0.22, 2.4), cx - 0.2, 0.62, 1.05));
    for (const dx of [-D.L / 2 + 1.25, D.L / 2 - 1.25]) {
      for (const z of [-D.W / 2 - 0.02, D.W / 2 + 0.02]) P.dark.push(at(box(1.0, 0.36, 0.08), cx + dx, 0.82, z));
    }
    // End walls: vestibule doors and enclosed gangway frames
    for (const s of [-1, 1]) {
      const ex = cx + (s * D.L) / 2;
      // A driving cab end has no gangway door
      if (opts.cab !== s) P.dark.push(at(box(0.08, 2.1, 1.0), ex + s * 0.02, 2.25));
      coupler(P, ex, s);
    }
    for (const s of [-1, 1]) coachBogie(P, cx + s * D.bc, D.ax, D.wr, true);
    // Driving cab (MEMU end car)
    if (opts.cab) {
      const ex = opts.cab > 0 ? x : x - D.L;
      const s = opts.cab;
      for (const z of [-0.7, 0.7]) P.glass.push(at(box(0.08, 0.9, 1.15), ex + s * 0.03, 3.2, z));
      P.violet.push(at(box(0.05, 0.5, D.W), ex + s * 0.03, 2.2));
      for (const z of [-0.95, 0.95]) P.lamp.push(at(cylX(0.12, 0.06), ex + s * 0.06, 1.75, z));
      P.lamp.push(at(cylX(0.14, 0.06), ex + s * 0.06, 3.85));
      P.dark.push(at(box(0.1, 0.55, 2.8).rotateZ(s * 0.4), ex + s * 0.35, 0.45)); // cowcatcher
    }
    if (opts.panto) pantograph(P, cx + 3, 4.0, opts.panto !== 'down');
    // Coach position code beside both doors, and the route board at mid-length, both sides
    if (opts.code || opts.route) (P.decals ??= []).push({ cx, L: D.L, W: D.W, code: opts.code, route: opts.route });
    // Gangway bellows to the next vehicle
    if (!opts.last) P.dark.push(at(box(D.pitch - D.L + 0.3, 2.2, 1.35), x - D.L - (D.pitch - D.L) / 2, 2.35));
    // Rear of the train: red tail lamp and the "X" board
    if (opts.last) {
      const ex = x - D.L;
      P.red.push(at(cylX(0.1, 0.06), ex - 0.05, 1.9, 0.6));
      P.yellow.push(at(box(0.03, 0.5, 0.5), ex - 0.04, 2.5, -0.5));
      P.dark.push(at(box(0.035, 0.6, 0.07).rotateX(0.785), ex - 0.06, 2.5, -0.5));
      P.dark.push(at(box(0.035, 0.6, 0.07).rotateX(-0.785), ex - 0.06, 2.5, -0.5));
    }
  };

  /** BOXN open wagon, front end at local x. */
  const wagon = (P, x, last) => {
    const D = BOXN;
    const cx = x - D.L / 2;
    P.wagon.push(at(box(D.L, 1.95, D.W), cx, 2.27));
    for (let k = 1; k < 8; k++) P.dark.push(at(box(0.12, 1.85, D.W + 0.06), x - (D.L * k) / 8, 2.27)); // side stiffeners
    P.dark.push(at(box(D.L - 0.6, 0.08, D.W - 0.4), cx, 3.2));
    P.dark.push(at(box(D.L, 0.2, D.W - 0.3), cx, 1.2));
    for (const s of [-1, 1]) {
      coupler(P, cx + (s * D.L) / 2, s);
      coachBogie(P, cx + s * D.bc, D.ax, D.wr, false);
    }
    if (last) P.red.push(at(cylX(0.1, 0.06), x - D.L - 0.05, 1.9, 0.6));
  };

  /** Moving-train copy of a material, cut off at the track ends (shadows too). */
  const clipped = new Map();
  const clipMat = (m) => {
    if (!clipped.has(m)) {
      const c = m.clone();
      c.clippingPlanes = TRACK_CLIP;
      c.clipShadows = true;
      clipped.set(m, materials.trackMaterial(c));
    }
    return clipped.get(m);
  };

  /** Merge each part list into one mesh with its material, under group g (clip: a moving train). */
  const addMeshes = (g, P, clip = false) => {
    for (const [k, list] of Object.entries(P)) {
      if (k === 'decals' || !list.length) continue;
      const merged = mergeGeometries(list, false);
      for (const geo of list) geo.dispose();
      const mat = k.startsWith('body:') ? coachMat(...k.slice(5).split('-')) : mats[k];
      const m = new THREE.Mesh(merged, clip ? clipMat(mat) : mat);
      m.castShadow = k !== 'lamp' && k !== 'glass' && k !== 'red';
      g.add(m);
    }
  };
  /**
   * Coach position codes (white stencil on a dark panel, beside each door, as painted on IR
   * coaches) and route boards (white board, black lettering: number, route and name in Hindi and
   * English) on both sides of every coach of a group, as one mesh each.
   */
  const codeTex = {};
  const routeTex = {};
  const addDecals = (g, P, clip = false) => {
    const list = P.decals ?? [];
    if (!list.length) return;
    const codes = [...new Set(list.map((d) => d.code).filter(Boolean))].sort();
    const n = Math.max(1, Math.ceil(Math.sqrt(codes.length)));
    const key = codes.join(',');
    const atlas = (codeTex[key] ??= materials.basic(0xffffff, {
      map: materials.canvasTexture(n * 128, n * 64, (c) => {
        codes.forEach((t, i) => {
          const x = (i % n) * 128;
          const y = Math.floor(i / n) * 64;
          c.fillStyle = '#1b1e23';
          c.fillRect(x + 2, y + 2, 124, 60);
          c.strokeStyle = '#f2c230';
          c.lineWidth = 3;
          c.strokeRect(x + 5, y + 5, 118, 54);
          c.fillStyle = '#ffffff';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = `800 ${t.length > 3 ? 30 : 40}px "Plus Jakarta Sans", Arial, sans-serif`;
          c.fillText(t, x + 64, y + 34, 112);
        });
      }),
    }));
    const geos = [];
    const routeGeos = {};
    const plane = (w, h, x, y, z, flip) => {
      const pg = new THREE.PlaneGeometry(w, h);
      if (flip) pg.rotateY(Math.PI);
      return pg.translate(x, y, z);
    };
    for (const d of list) {
      for (const sz of [1, -1]) {
        const z = sz * (d.W / 2 + 0.006);
        if (d.code) {
          const i = codes.indexOf(d.code);
          const u0 = (i % n) / n;
          const v1 = 1 - Math.floor(i / n) / n;
          for (const dx of [-d.L / 2 + 2.25, d.L / 2 - 2.25]) {
            const pg = plane(0.62, 0.31, d.cx + dx, 3.42, z, sz < 0);
            const uv = pg.attributes.uv;
            for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / n, v1 - (1 - uv.getY(k)) / n);
            geos.push(pg);
          }
        }
        if (d.route) (routeGeos[d.route.no] ??= { rake: d.route, list: [] }).list.push(plane(3.2, 0.36, d.cx, 1.74, z, sz < 0));
      }
    }
    if (geos.length) g.add(new THREE.Mesh(mergeGeometries(geos), clip ? clipMat(atlas) : atlas));
    for (const { rake, list: rg } of Object.values(routeGeos)) {
      const m = (routeTex[rake.no] ??= materials.basic(0xffffff, {
        map: materials.canvasTexture(1024, 116, (c, w, h) => {
          c.fillStyle = '#f8fafc';
          c.fillRect(0, 0, w, h);
          c.strokeStyle = '#111827';
          c.lineWidth = 5;
          c.strokeRect(3, 3, w - 6, h - 6);
          c.fillStyle = '#111827';
          c.textBaseline = 'middle';
          c.textAlign = 'left';
          c.font = '800 54px "Plus Jakarta Sans", Arial, sans-serif';
          c.fillText(rake.no, 16, h / 2 + 2);
          c.textAlign = 'center';
          c.font = 'bold 36px "Noto Sans Devanagari", "Mangal", sans-serif';
          c.fillText(rake.hi, 600, 36, 790);
          c.font = '800 32px "Plus Jakarta Sans", Arial, sans-serif';
          c.fillText(rake.en, 600, 86, 790);
        }),
      }));
      g.add(new THREE.Mesh(mergeGeometries(rg), clip ? clipMat(m) : m));
    }
    for (const x of [...geos, ...Object.values(routeGeos).flatMap((r) => r.list)]) x.dispose();
  };
  const newParts = () => ({ body: [], loco: [], locoFront1: [], locoFront2: [], roof: [], dark: [], steel: [], panto: [], glass: [], lamp: [], red: [], band: [], white: [], yellow: [], insul: [], wagon: [], violet: [] });

  // Two parcel vans standing on the parcel siding, their front at the buffer stop by the office
  if (PARCEL_SIDING.length) {
    const g = new THREE.Group();
    g.position.set(0, RAIL_TOP, PARCEL_SIDING[0][1] * ZS);
    const P = newParts();
    for (let i = 0; i < 2; i++) coach(P, PARCEL_BUFFER_X - 1.2 - i * LHB.pitch, 'parcel', 'red', { last: i === 1 });
    addMeshes(g, P);
    addDecals(g, P);
    groups.struct.add(g);
  }

  // Stabled rakes on the stabling lines, front at the buffer stop: an 8-car MEMU (pantographs
  // down) on the outermost line and a 10-coach LHB rake without its locomotive on the second
  const stabled = [
    [STABLING_LINES[3], 8, true],
    [STABLING_LINES[1], 10, false],
  ];
  for (const [line, n, memu] of stabled) {
    if (!line) continue;
    const g = new THREE.Group();
    g.position.set(0, RAIL_TOP, line.y * ZS);
    const P = newParts();
    let x = line.x1 - 1.2;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      if (memu) coach(P, x, 'memu', 'white', { memu: true, cab: i === 0 ? 1 : last ? -1 : 0, panto: i % 4 === 0 ? 'down' : false, last });
      else coach(P, x, STABLED_ORDER[i % STABLED_ORDER.length], 'red', { last, code: positionCodes(STABLED_ORDER)[i % STABLED_ORDER.length] });
      x -= memu ? MEMU.pitch : LHB.pitch;
    }
    addMeshes(g, P);
    addDecals(g, P);
    groups.struct.add(g);
  }

  const trains = RUNS.map((run) => {
    const g = new THREE.Group();
    g.position.set(0, RAIL_TOP, run.y * ZS);
    groups.struct.add(g);

    /** @type {Record<string, THREE.BufferGeometry[]>} */
    const P = newParts();

    let x;
    if (run.kind === 'emu') {
      // MEMU: driving motor cars at both ends (cabs), a motor car with a pantograph every four
      x = 0;
      for (let i = 0; i < run.coaches; i++) {
        const last = i === run.coaches - 1;
        coach(P, x, 'memu', 'white', { memu: true, cab: i === 0 ? 1 : last ? -1 : 0, panto: i % 4 === 0, last });
        x -= MEMU.pitch;
      }
    } else {
      loco(P);
      x = -LOCO_L - 0.45;
      if (run.kind === 'freight') {
        for (let i = 0; i < run.coaches; i++) {
          wagon(P, x, i === run.coaches - 1);
          x -= BOXN.pitch;
        }
      } else {
        // LHB rake in the red-grey livery, as the train on the station's indication board
        const rake = rakeFor(run);
        const codes = positionCodes(rake.order);
        for (let i = 0; i < run.coaches; i++) {
          const k = i % rake.order.length;
          coach(P, x, rake.order[k], 'red', { last: i === run.coaches - 1, code: codes[k], route: rake });
          x -= LHB.pitch;
        }
      }
    }

    addMeshes(g, P, true);
    addDecals(g, P, true);

    const length = -x;
    // Turn (not mirror) trains running towards -x so liveries and lettering read correctly
    g.rotation.y = run.dir < 0 ? Math.PI : 0;
    return { run, g, length };
  });

  /**
   * Timing of a stopping train's call, so it comes in from the track end and goes out past the
   * other: it runs in at line speed from the end until the last APPROACH_M, brakes to its stop,
   * stands, pulls away accelerating, and keeps going at that speed until its last coach has passed
   * the far end of the track.
   */
  const timing = new Map();
  const timingOf = (run, length) => {
    if (!timing.has(run)) {
      const d = run.dir;
      const headStop = run.stopX + (d * length) / 2;
      const inDist = Math.max(APPROACH_M, d > 0 ? headStop - SPAN[0] : SPAN[1] - headStop);
      const vIn = (2 * APPROACH_M) / APPROACH_S;
      const cIn = (inDist - APPROACH_M) / vIn;
      const base = APPROACH_M + length;
      const vOut = (2 * base) / DEPART_S;
      const need = (d > 0 ? SPAN[1] - headStop : headStop - SPAN[0]) + length + 2;
      const cOut = Math.max(0, need - base) / vOut;
      const app = cIn + APPROACH_S;
      const dep = DEPART_S + cOut;
      timing.set(run, { headStop, inDist, cIn, base, vOut, app, dep, cycle: app + DWELL_S + dep + REST_S });
    }
    return timing.get(run);
  };

  /** Head position for a stopping train at a stage of its call (u: 0…1 through the stage). */
  const headAt = (run, length, stage, u) => {
    const d = run.dir;
    const T = timingOf(run, length);
    if (stage === 'approach') {
      const t = u * T.app;
      if (t < T.cIn) return T.headStop - d * (T.inDist - (T.inDist - APPROACH_M) * (t / T.cIn)); // running in
      const k = (t - T.cIn) / APPROACH_S;
      return T.headStop - d * APPROACH_M * (1 - k) * (1 - k); // braking
    }
    if (stage === 'dwell') return T.headStop;
    const t = u * T.dep;
    if (t <= DEPART_S) {
      const k = t / DEPART_S;
      return T.headStop + d * T.base * k * k; // accelerating away
    }
    return T.headStop + d * (T.base + T.vOut * (t - DEPART_S)); // on out past the track end
  };

  /** Stage and progress of a stopping train's everyday call at time e (null: off the scene). */
  const callAt = (run, length, e) => {
    const T = timingOf(run, length);
    const t = (e + run.phase) % T.cycle;
    if (t < T.app) return headAt(run, length, 'approach', t / T.app);
    if (t < T.app + DWELL_S) return headAt(run, length, 'dwell', 0);
    if (t < T.app + DWELL_S + T.dep) return headAt(run, length, 'depart', (t - T.app - DWELL_S) / T.dep);
    return null;
  };

  /** Whether any part of a rake with its head at x lies on the track. */
  const onTrack = (run, length, head) => {
    const tail = head - run.dir * length;
    return Math.max(head, tail) > SPAN[0] && Math.min(head, tail) < SPAN[1];
  };

  /**
   * Position every train for the current time.
   * @param {number} elapsed seconds since start
   * @param {Record<string, { stage: 'approach' | 'dwell' | 'depart', u: number }> | null} [scripted]
   *   crowd scenario trains per platform (SIMULATED); null for the ambient loop
   */
  /** Across-track position: a loop run eases over from its main line as it passes the loop's turnouts. */
  const laneZ = (run, head, length) => {
    if (!run.loop) return run.y * ZS;
    const mid = head - (run.dir * length) / 2;
    const out = Math.max(run.loop.x0 - mid, mid - run.loop.x1, 0);
    const f = Math.max(0, 1 - out / 60);
    const k = f * f * (3 - 2 * f);
    return (run.loop.y + (run.y - run.loop.y) * k) * ZS;
  };

  let lastElapsed = 0;
  /** @type {Record<string, { stage: string, u: number }> | null} */
  let lastScripted = null;
  const update = (elapsed, scripted = null) => {
    lastElapsed = elapsed;
    lastScripted = scripted;
    for (const { run, g, length } of trains) {
      const d = run.dir;
      if (scripted) {
        const st = run.pf && scripted[run.pf];
        g.visible = !!st;
        if (st) g.position.x = headAt(run, length, st.stage, st.u);
        if (st) g.position.z = laneZ(run, g.position.x, length);
        if (st) g.visible = onTrack(run, length, g.position.x);
        continue;
      }
      if (run.scenarioOnly) {
        g.visible = false;
        continue;
      }
      if (run.stopX == null) {
        // Freight: constant speed through the station, then wraps round
        const travel = SPAN[1] - SPAN[0] + length + FREIGHT_GAP_M;
        const s = ((elapsed + run.phase) * FREIGHT_SPEED) % travel;
        g.position.x = d > 0 ? SPAN[0] + s : SPAN[1] - s;
        g.visible = onTrack(run, length, g.position.x);
        continue;
      }
      // Head stops so the rake sits centred on the platform
      const head = callAt(run, length, elapsed);
      if (head == null || !onTrack(run, length, head)) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.x = head;
      g.position.z = laneZ(run, head, length);
    }
  };
  update(0);

  /**
   * Where each train is now and will be over the next half-minute, for people at a foot
   * crossing: per train the plan y of its track and the stretch of line its body sweeps from now
   * until WARN_S seconds on (braking in, standing, pulling out), worked out from the same run as
   * the model draws. Nobody starts down onto a crossing while a train will be there in that time;
   * from there, getting clear of the far track takes about 15–18 s at a slow walk. WARN_S is an
   * assumption, not a measured rule.
   * @returns {Array<{ y: number, x0: number, x1: number, body: [number, number] | null }>}
   */
  const WARN_S = 20;
  const NEXT = { approach: 'dwell', dwell: 'depart', depart: null };
  /** Head x of a run `dt` seconds after the last update (null: not in the scene then). */
  const headLater = (run, length, dt) => {
    if (lastScripted) {
      const st = run.pf && lastScripted[run.pf];
      if (!st) return null;
      // On through the stages at the everyday run's pace (the scenario's own pace is not known here)
      let { stage, u } = st;
      let rem = dt;
      const T = timingOf(run, length);
      const DUR = { approach: T.app, dwell: DWELL_S, depart: T.dep };
      while (stage && rem > 0) {
        const left = (1 - u) * DUR[stage];
        if (rem < left) {
          u += rem / DUR[stage];
          rem = 0;
        } else {
          rem -= left;
          stage = NEXT[stage];
          u = 0;
        }
      }
      return stage ? headAt(run, length, stage, u) : null;
    }
    if (run.scenarioOnly) return null;
    const e = lastElapsed + dt;
    if (run.stopX == null) {
      const travel = SPAN[1] - SPAN[0] + length + FREIGHT_GAP_M;
      const s = ((e + run.phase) * FREIGHT_SPEED) % travel;
      return run.dir > 0 ? SPAN[0] + s : SPAN[1] - s;
    }
    return callAt(run, length, e);
  };
  const spans = () => {
    const out = [];
    for (const { run, g, length } of trains) {
      let x0 = Infinity;
      let x1 = -Infinity;
      for (let dt = 0; dt <= WARN_S; dt += 1.5) {
        const head = headLater(run, length, dt);
        if (head == null) continue;
        const tail = head - run.dir * length;
        x0 = Math.min(x0, head, tail);
        x1 = Math.max(x1, head, tail);
      }
      if (x0 > x1) continue;
      const head = g.visible ? g.position.x : null;
      out.push({ y: run.y, x0, x1, body: head == null ? null : [Math.min(head, head - run.dir * length), Math.max(head, head - run.dir * length)] });
    }
    return out;
  };

  return { update, spans };
}
