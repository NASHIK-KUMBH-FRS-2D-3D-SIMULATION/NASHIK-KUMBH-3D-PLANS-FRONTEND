import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AREAS, BLDS } from '../../../data/site.js';
import { ZS } from './helpers3d.js';
import { personGeometry } from './StationDetailBuilder.js';

/**
 * Parking areas filled as on a working day (visual only — not survey data). Every marked parking
 * in the plan gets vehicles nose-in in its bays and people around them:
 *  - parcel office parking: parcel mini-trucks and cars, covered goods trucks loading in the
 *    aisle, handcarts and parcel stacks, porters and senders at work;
 *  - PF-1 exit back-side parking and the holding-area parking: cars, autorickshaws waiting in a
 *    line, two-wheelers, drivers by their autos and passengers walking to their vehicles;
 *  - FOB parking on the PF-4 side: a row of two-wheelers and autos.
 * Vehicles look as they do in an Indian station car park: mostly white and silver cars in glossy
 * paint that picks up the sky, tinted glass with pillars and door lines, chrome or alloy rims,
 * white private number plates (yellow on autos and goods vehicles), two-wheelers leaning on their
 * side stands, and a soft contact shadow under every vehicle. Each is parked a little off the bay
 * centre and a few degrees off square, as drivers do.
 * Vehicles are merged per colour and finish, and people into one vertex-coloured mesh: a few draw
 * calls.
 */

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const TYRE = 0x1c1c1c;
const GLASS = 0x1e293b;
const RIM = 0xc0c4ca;
const LAMP = 0xfff4d6;
const TAIL = 0xb91c1c;
const LOAD = [0x2f5d8a, 0x9a6a2c, 0x3b6b3a, 0x7b2f2f, 0xb8a27a];
const PLATE_PVT = 0xf8fafc; // private vehicles: white plate, black letters
const PLATE_COM = 0xf5d142; // commercial (autos, goods vehicles): yellow plate
const TRIM = 0x26282c; // black plastic: bumper lips, grilles, arch liners, door handles
/** Surface finishes: glossy paint reflects the sky like real car paint; tinted glass; chrome. */
const FINISH = {
  paint: { roughness: 0.38, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }, // lacquered
  glass: { roughness: 0.06, metalness: 0.65 },
  chrome: { roughness: 0.22, metalness: 0.9 },
  rubber: { roughness: 0.92, metalness: 0 },
  lamp: { roughness: 0.15, metalness: 0.2 },
  matte: { roughness: 0.7, metalness: 0.05 },
};
/** Car colours as seen in Indian car parks: about half white or silver. */
const CAR_COLOURS = [
  [0xf8fafc, 30], [0xe5e7eb, 8], [0xb8bcc2, 14], [0x9ca3af, 8], [0x4b5563, 8], [0x111827, 8],
  [0x991b1b, 9], [0x1e40af, 7], [0x7c2d12, 5], [0x6b5b45, 3],
];

export function buildParking({ groups, materials }) {
  const r = rng(29);
  /** @type {Record<string, THREE.BufferGeometry[]>} "colour|finish" → vehicle parts */
  const parts = {};
  /** @type {THREE.BufferGeometry[]} soft contact shadows under the vehicles */
  const shadows = [];
  /** Lean of the vehicle being built about its long axis (two-wheelers on their side stands). */
  let roll = 0;
  /** @type {THREE.BufferGeometry[]} */
  const people = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const at = (px, py, yaw) => m4.compose(new THREE.Vector3(px, 0, py * ZS), q.setFromAxisAngle(up, yaw), one);
  const finishOf = (color) => (color === GLASS ? 'glass' : color === RIM ? 'chrome' : color === TYRE ? 'rubber' : color === LAMP || color === TAIL ? 'lamp' : 'matte');
  /** A part in vehicle space (x across, z along, y up), placed at plan (px, py) turned by yaw. */
  const put = (geo, color, lx, ly, lz, px, py, yaw, finish = finishOf(color)) => {
    const g = geo.clone().translate(lx, ly, lz);
    if (roll) g.rotateZ(roll);
    g.applyMatrix4(at(px, py, yaw));
    (parts[`${color}|${finish}`] ??= []).push(g.index ? g.toNonIndexed() : g);
  };
  /** Soft dark patch on the ground under a vehicle (w across, l along), as ambient occlusion. */
  const shadow = (px, py, yaw, w, l, zc = 0) => {
    const g = new THREE.PlaneGeometry(w + 0.3, l + 0.3).rotateX(-Math.PI / 2).translate(0, 0.025, zc);
    shadows.push(g.applyMatrix4(at(px, py, yaw)));
  };
  /** Where a driver actually stops in a bay: a little off centre and a few degrees off square. */
  const parked = (px, py, yaw) => [px + (r() - 0.5) * 0.35, py + ((r() - 0.5) * 0.5) / ZS, yaw + (r() - 0.5) * 0.08];
  const weighted = (list) => {
    let u = r() * list.reduce((t, [, w]) => t + w, 0);
    for (const [v, w] of list) if ((u -= w) < 0) return v;
    return list[0][0];
  };
  /** A standing person at plan (px, py) facing yaw (also listed for the lifelike figures). */
  const standing = [];
  const person = (px, py, yaw) => {
    people.push(personGeometry(r, false).applyMatrix4(at(px, py, yaw)));
    const u = r();
    standing.push({ x: px, z: py * ZS, yaw, kind: u < 0.6 ? 'man' : u < 0.82 ? 'saree' : 'kurta', seed: Math.floor(r() * 4294967295), scale: 0.93 + r() * 0.1 });
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const wheelS = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12).rotateZ(Math.PI / 2);
  const pick = (list) => list[Math.floor(r() * list.length)];

  // ---- Vehicle parts from real silhouettes (side profiles extruded across the width) ----
  /**
   * Side profile [z along the vehicle (front +), y up] extruded to width w with rounded edges,
   * returned in vehicle space (x across, y up, z along).
   */
  const prof = (pts, w, bevel = 0.06) => {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const depth = Math.max(0.01, w - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
    return g.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
  };
  /** Tyre with a silver rim and hub, axle across x, at (x, y, z). */
  const tyre = (px, py, yaw, x, y, z, r0, w = 0.2) => {
    put(new THREE.CylinderGeometry(r0, r0, w, 18).rotateZ(Math.PI / 2), TYRE, x, y, z, px, py, yaw);
    const sx = Math.sign(x) || 1;
    put(new THREE.CylinderGeometry(r0 * 0.6, r0 * 0.6, 0.03, 14).rotateZ(Math.PI / 2), RIM, x + sx * (w / 2 + 0.005), y, z, px, py, yaw);
    put(new THREE.CylinderGeometry(r0 * 0.18, r0 * 0.18, 0.04, 8).rotateZ(Math.PI / 2), 0x4b5563, x + sx * (w / 2 + 0.02), y, z, px, py, yaw);
  };
  /** Head and tail lamps, number plates (white private / yellow commercial), at the vehicle's ends. */
  const lamps = (px, py, yaw, zf, zr, yF, yR, half, plate = PLATE_PVT) => {
    for (const x of [-half, half]) {
      put(box(0.34, 0.14, 0.05), LAMP, x, yF, zf, px, py, yaw);
      put(box(0.3, 0.12, 0.05), TAIL, x, yR, zr, px, py, yaw);
    }
    put(box(0.52, 0.12, 0.03), plate, 0, yF - 0.22, zf + 0.01, px, py, yaw);
    put(box(0.52, 0.12, 0.03), plate, 0, yR - 0.1, zr - 0.01, px, py, yaw);
    // Registration lettering as a dark strip across each plate
    put(box(0.4, 0.05, 0.035), 0x111111, 0, yF - 0.22, zf + 0.015, px, py, yaw);
    put(box(0.4, 0.05, 0.035), 0x111111, 0, yR - 0.1, zr - 0.015, px, py, yaw);
  };

  /** Passenger car: sedan / hatchback / SUV with a glass house, mirrors, lamps and alloy rims. */
  const car = (bx, by, byaw) => {
    const [px, py, yaw] = parked(bx, by, byaw);
    const c = weighted(CAR_COLOURS);
    const kind = r();
    const suv = kind < 0.3;
    const hatch = !suv && kind < 0.65;
    const L = suv ? 4.4 : hatch ? 3.8 : 4.3;
    const W = suv ? 1.8 : 1.7;
    const f = L / 2;
    const b = -L / 2;
    const belt = suv ? 1.12 : 0.92;
    const top = suv ? 1.78 : 1.45;
    // Lower body: bumper, bonnet line, waist and boot / hatch
    put(prof([[f, 0.3], [f + 0.04, 0.62], [f - 0.12, belt - 0.12], [f - 0.95, belt], [b + (hatch ? 0.25 : 0.7), belt + 0.02], [b + (hatch ? 0.05 : 0.15), belt - 0.06], [b, 0.62], [b + 0.08, 0.3]], W, 0.08), c, 0, 0, 0, px, py, yaw, 'paint');
    // Glass house (raked windscreen and rear glass), slightly narrower than the body
    const gf = f - 1.0;
    const gb = hatch ? b + 0.32 : suv ? b + 0.35 : b + 0.85;
    put(prof([[gf, belt - 0.02], [gf - 0.55, top - 0.05], [gb + (hatch || suv ? 0.12 : 0.45), top - 0.03], [gb, belt - 0.02]], W - 0.14, 0.05), GLASS, 0, 0, 0, px, py, yaw);
    // Roof panel and pillars in body colour; black window surrounds
    put(prof([[gf - 0.62, top - 0.06], [gf - 0.58, top], [gb + (hatch || suv ? 0.18 : 0.5), top], [gb + (hatch || suv ? 0.14 : 0.47), top - 0.06]], W - 0.12, 0.04), c, 0, 0, 0, px, py, yaw, 'paint');
    const midZ = (gf - 0.55 + gb) / 2; // B-pillar, between the front and rear doors
    for (const sx of [-1, 1]) {
      const xs = sx * (W / 2 - 0.08);
      put(box(0.06, top - belt, 0.12), TRIM, xs, (belt + top) / 2 - 0.02, midZ, px, py, yaw); // B-pillar
      if (suv || !hatch) put(box(0.06, top - belt - 0.1, 0.1), TRIM, xs, (belt + top) / 2 - 0.05, gb + 0.35, px, py, yaw); // C-pillar
      put(box(0.03, 0.025, gf - gb), TRIM, sx * (W / 2 - 0.045), belt + 0.01, (gf + gb) / 2, px, py, yaw); // window line
      // Door shut lines and handles on the body side
      for (const z of [gf + 0.05, midZ, gb + 0.15]) put(box(0.02, belt - 0.42, 0.015), TRIM, sx * (W / 2 + 0.005), (belt + 0.38) / 2, z, px, py, yaw);
      for (const z of [midZ + 0.25, gb + 0.35]) put(box(0.03, 0.04, 0.16), TRIM, sx * (W / 2 + 0.01), belt - 0.14, z, px, py, yaw);
      // Dark wheel-arch liners behind the tyres
      for (const z of [f - 0.8, b + 0.75]) put(box(0.04, 0.5, 0.86), TRIM, sx * (W / 2 - 0.02), suv ? 0.5 : 0.44, z, px, py, yaw);
    }
    // Mirrors, front grille, bumpers' dark lower lips, lamps and wheels (in arches)
    for (const x of [-W / 2 - 0.08, W / 2 + 0.08]) put(box(0.14, 0.1, 0.18), c, x, belt + 0.06, gf - 0.1, px, py, yaw, 'paint');
    put(box(W * 0.45, 0.16, 0.04), TRIM, 0, 0.56, f + 0.03, px, py, yaw); // grille
    put(box(W * 0.45, 0.02, 0.045), RIM, 0, 0.6, f + 0.035, px, py, yaw); // chrome grille bar
    put(box(W - 0.1, 0.12, 0.12), TRIM, 0, 0.32, f - 0.02, px, py, yaw);
    put(box(W - 0.1, 0.12, 0.12), TRIM, 0, 0.32, b + 0.06, px, py, yaw);
    lamps(px, py, yaw, f + 0.02, b - 0.01, 0.68, belt - 0.12, W / 2 - 0.3);
    const rw = suv ? 0.36 : 0.31;
    for (const z of [f - 0.8, b + 0.75]) for (const x of [-(W / 2 - 0.08), W / 2 - 0.08]) tyre(px, py, yaw, x, rw, z, rw);
    shadow(px, py, yaw, W, L);
  };

  /** Autorickshaw (Bajaj RE type): black body, yellow canopy, single front wheel, open sides. */
  const auto = (bx, by, byaw) => {
    const [px, py, yaw] = parked(bx, by, byaw);
    const Y = 0xf4c20d;
    const K = 0x1c1f24;
    // Front cowl and floor pan, rear body with the engine housing under the seat
    put(prof([[1.3, 0.3], [1.38, 0.62], [1.32, 1.0], [1.05, 1.08], [0.9, 0.48], [-1.0, 0.48], [-1.05, 0.3]], 0.92, 0.05), K, 0, 0, 0, px, py, yaw, 'paint');
    put(prof([[-0.25, 0.48], [-0.25, 0.95], [-1.05, 0.98], [-1.12, 0.6], [-1.08, 0.45]], 1.34, 0.06), K, 0, 0, 0, px, py, yaw, 'paint');
    put(box(1.2, 0.12, 0.5), 0x3f3f46, 0, 1.0, -0.55, px, py, yaw); // rear seat
    // Windscreen and the curved canopy over the cab
    put(box(1.05, 0.62, 0.04), GLASS, 0, 1.38, 1.08, px, py, yaw);
    put(prof([[1.12, 1.68], [1.0, 1.84], [-0.4, 1.9], [-1.08, 1.8], [-1.12, 1.66], [-0.4, 1.76], [1.0, 1.72]], 1.36, 0.05), Y, 0, 0, 0, px, py, yaw);
    for (const x of [-0.64, 0.64]) {
      put(box(0.04, 0.75, 0.04), K, x, 1.3, 1.05, px, py, yaw);
      put(box(0.04, 0.85, 0.04), K, x, 1.25, -1.05, px, py, yaw);
      put(box(0.02, 0.5, 0.75), Y, x * 1.04, 1.38, -0.62, px, py, yaw); // side curtain rolled down at the back
    }
    put(box(0.2, 0.14, 0.05), LAMP, 0, 0.95, 1.37, px, py, yaw);
    put(box(0.6, 0.06, 0.06), 0x9ca3af, 0, 1.12, 0.98, px, py, yaw); // handlebar
    put(box(0.16, 0.2, 0.1), 0x111827, 0.42, 1.2, 0.95, px, py, yaw); // fare meter
    put(box(0.13, 0.08, 0.11), 0xdc2626, 0.42, 1.27, 0.96, px, py, yaw); // meter flag
    put(box(0.3, 0.05, 0.42), K, 0, 0.5, 1.05, px, py, yaw); // front mudguard
    for (const x of [-0.3, 0.3]) put(box(0.12, 0.08, 0.03), RIM, x, 1.25, 1.1, px, py, yaw); // mirrors
    put(box(0.42, 0.12, 0.03), PLATE_COM, 0, 0.62, 1.39, px, py, yaw);
    put(box(0.42, 0.12, 0.03), PLATE_COM, 0, 0.62, -1.13, px, py, yaw);
    for (const x of [-0.5, 0.5]) put(box(0.12, 0.08, 0.04), TAIL, x, 0.8, -1.13, px, py, yaw);
    tyre(px, py, yaw, 0, 0.22, 1.05, 0.22, 0.12);
    for (const x of [-0.6, 0.6]) tyre(px, py, yaw, x, 0.22, -0.78, 0.22, 0.12);
    shadow(px, py, yaw, 1.3, 2.6, 0.1);
  };

  /** Motorcycle / scooter: wheels with tyres, frame and tank, seat, handlebar, lamp. */
  const bike = (bx, by, byaw) => {
    const px = bx + (r() - 0.5) * 0.15;
    const py = by + ((r() - 0.5) * 0.4) / ZS;
    const yaw = byaw + (r() - 0.5) * 0.25;
    const c = pick([0x111827, 0x111827, 0x991b1b, 0x1d4ed8, 0x6b7280, 0xf8fafc, 0x9ca3af]);
    const scooter = r() < 0.45;
    shadow(px, py, yaw, 0.7, 1.9);
    roll = 0.13; // leaning left on the side stand
    for (const z of [0.66, -0.64]) {
      put(new THREE.TorusGeometry(0.27, 0.055, 8, 18).rotateY(Math.PI / 2), TYRE, 0, 0.32, z, px, py, yaw);
      put(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).rotateZ(Math.PI / 2), RIM, 0, 0.32, z, px, py, yaw);
    }
    if (scooter) {
      put(prof([[0.72, 0.35], [0.72, 1.05], [0.45, 1.1], [0.38, 0.45], [-0.3, 0.45], [-0.75, 0.6], [-0.78, 0.85], [-0.2, 0.86], [-0.15, 0.7]], 0.34, 0.06), c, 0, 0, 0, px, py, yaw, 'paint');
      put(box(0.2, 0.05, 0.4), c, 0, 0.62, 0.66, px, py, yaw, 'paint'); // front mudguard
    } else {
      put(prof([[0.35, 0.95], [0.2, 1.05], [-0.15, 1.02], [-0.2, 0.75], [0.3, 0.72]], 0.3, 0.06), c, 0, 0, 0, px, py, yaw, 'paint'); // tank
      put(box(0.16, 0.04, 0.42), RIM, 0, 0.64, 0.64, px, py, yaw); // front mudguard
      put(box(0.2, 0.05, 0.5), c, 0, 0.72, -0.72, px, py, yaw, 'paint'); // tail panel
      put(bar([0, 0.32, 0.66], [0, 1.05, 0.48], 0.03), 0x9ca3af, 0, 0, 0, px, py, yaw); // fork
      put(bar([0, 0.4, -0.64], [0, 0.85, -0.1], 0.03), 0x4b5563, 0, 0, 0, px, py, yaw); // swing arm
      put(box(0.26, 0.3, 0.45), 0x374151, 0, 0.55, 0.05, px, py, yaw); // engine
      put(box(0.12, 0.08, 0.5), 0x9ca3af, 0.16, 0.42, -0.3, px, py, yaw); // silencer
    }
    put(box(0.28, 0.1, 0.62), 0x1f2937, 0, scooter ? 0.92 : 1.02, -0.3, px, py, yaw); // seat
    put(box(0.68, 0.04, 0.04), 0x9ca3af, 0, scooter ? 1.12 : 1.12, scooter ? 0.6 : 0.45, px, py, yaw); // handlebar
    put(box(0.14, 0.12, 0.06), LAMP, 0, scooter ? 1.0 : 1.0, scooter ? 0.74 : 0.56, px, py, yaw);
    for (const x of [-0.27, 0.27]) {
      put(box(0.015, 0.22, 0.015), 0x4b5563, x, 1.24, scooter ? 0.58 : 0.43, px, py, yaw); // mirror stalk
      put(box(0.1, 0.06, 0.02), RIM, x, 1.36, scooter ? 0.58 : 0.43, px, py, yaw); // mirror
    }
    put(box(0.1, 0.06, 0.04), TAIL, 0, 0.88, -0.86, px, py, yaw);
    put(box(0.22, 0.13, 0.02), PLATE_PVT, 0, 0.74, -0.88, px, py, yaw);
    roll = 0;
    // Side stand down to the ground on the left
    put(bar([-0.32, 0.02, -0.05], [-0.04, 0.42, 0.02], 0.015), 0x4b5563, 0, 0, 0, px, py, yaw);
  };

  /** Parcel mini-truck (Tata Ace type): forward cab, drop-side cargo deck, tarp-covered load. */
  const miniTruck = (bx, by, byaw) => {
    const [px, py, yaw] = parked(bx, by, byaw);
    const cab = pick([0xf1f5f9, 0xf5c542, 0xe2e8f0, 0x3f7cc4]);
    put(prof([[1.95, 0.45], [2.0, 0.95], [1.8, 1.75], [1.15, 1.8], [1.1, 0.45]], 1.5, 0.07), cab, 0, 0, 0, px, py, yaw, 'paint');
    put(prof([[1.93, 1.0], [1.76, 1.68], [1.4, 1.7], [1.4, 1.02]], 1.44, 0.03), GLASS, 0, 0, 0, px, py, yaw);
    put(box(1.55, 0.12, 2.35), 0x374151, 0, 0.62, -0.1, px, py, yaw); // deck
    for (const x of [-0.75, 0.75]) put(box(0.05, 0.4, 2.35), 0x6b7280, x, 0.88, -0.1, px, py, yaw); // drop sides
    put(box(1.5, 0.4, 0.05), 0x6b7280, 0, 0.88, -1.25, px, py, yaw);
    if (r() < 0.8) put(prof([[1.0, 0.7], [1.0, 1.3], [0.7, 1.45], [-1.0, 1.45], [-1.2, 1.3], [-1.2, 0.7]], 1.44, 0.08), pick(LOAD), 0, 0, 0, px, py, yaw);
    lamps(px, py, yaw, 2.0, -1.27, 0.85, 0.75, 0.55, PLATE_COM);
    for (const z of [1.4, -0.85]) for (const x of [-0.7, 0.7]) tyre(px, py, yaw, x, 0.3, z, 0.3, 0.18);
    shadow(px, py, yaw, 1.5, 3.3, 0.35);
  };

  /** Covered goods truck (Eicher Pro type): tilt cab, curved tarpaulin body on a flatbed. */
  const truck = (px, py, yaw) => {
    const cab = pick([0x2563eb, 0xf59e0b, 0xf8fafc]);
    put(prof([[3.3, 0.7], [3.35, 1.45], [3.15, 2.55], [2.2, 2.65], [1.6, 2.6], [1.6, 0.7]], 2.2, 0.1), cab, 0, 0, 0, px, py, yaw, 'paint');
    put(prof([[3.33, 1.6], [3.16, 2.45], [2.95, 2.47], [2.98, 1.6]], 2.12, 0.04), GLASS, 0, 0, 0, px, py, yaw);
    put(box(2.25, 0.3, 5.0), 0x1f2937, 0, 0.85, -0.9, px, py, yaw); // chassis and deck
    put(prof([[1.45, 1.0], [1.45, 2.6], [1.2, 2.95], [-3.1, 2.95], [-3.35, 2.6], [-3.35, 1.0]], 2.3, 0.12), pick([0x1f5130, 0xd9a520, 0x1e3a8a]), 0, 0, 0, px, py, yaw);
    for (const z of [0.6, -0.6, -1.8]) put(box(2.34, 0.05, 0.06), 0x111827, 0, 1.9, z - 0.9, px, py, yaw); // tarp ropes
    put(box(2.0, 0.3, 0.1), 0x9ca3af, 0, 0.9, 3.36, px, py, yaw); // bumper
    lamps(px, py, yaw, 3.38, -3.37, 1.05, 1.1, 0.85, PLATE_COM);
    shadow(px, py, yaw, 2.3, 6.8);
    for (const [z, dual] of [[2.6, false], [-1.6, true], [-2.7, true]]) {
      for (const x of [-0.95, 0.95]) tyre(px, py, yaw, x, 0.45, z, 0.45, dual ? 0.36 : 0.25);
    }
  };
  /** Round bar from a to b in vehicle space. */
  function bar(a, b, rr) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(rr, rr, A.distanceTo(B), 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  }

  /** Parcel handcart with a stack of parcels. */
  const cart = (px, py, yaw) => {
    put(box(0.9, 0.08, 1.8), 0x52525b, 0, 0.55, 0, px, py, yaw);
    for (const z of [0.6, -0.6]) {
      for (const x of [0.48, -0.48]) put(wheelS, TYRE, x, 0.28, z, px, py, yaw);
    }
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) put(box(0.8, 0.35, 0.55), [0xc8a36a, 0xb8925a, 0xe5e7eb][i % 3], 0, 0.78 + i * 0.36, (r() - 0.5) * 0.5, px, py, yaw);
  };
  /** Stack of parcels on a pallet. */
  const stack = (px, py, yaw) => {
    put(box(1.2, 0.15, 1.0), 0x8b6b3d, 0, 0.08, 0, px, py, yaw);
    for (let i = 0; i < 3; i++) {
      for (const [x, z] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) {
        if (r() < 0.85) put(box(0.55, 0.42, 0.45), [0xc8a36a, 0xb8925a, 0xd6c39a][(i + Math.round(x * 10)) % 3], x, 0.37 + i * 0.43, z, px, py, yaw);
      }
    }
  };
  /** Someone beside a vehicle in a bay: at its side, half turned towards it. */
  const besideBay = (x, yc, yaw) => {
    if (r() < 0.55) person(x + 1.45 * (r() < 0.5 ? -1 : 1), yc + (r() - 0.5) * 4, yaw + Math.PI / 2 + (r() - 0.5));
  };

  for (const [id, x0, y0, x1, y1, kind] of AREAS) {
    if (kind !== 'park') continue;
    const depth = (y1 - y0) * ZS;
    const parcel = id === 'PCL';
    // Marked bays (as painted by the site builder): 3.2 m wide; both long sides when deep enough
    const rows = depth > 20 ? [{ yc: y0 + 8.5, yaw: 0 }, { yc: y1 - 8.5, yaw: Math.PI }] : [{ yc: (y0 + y1) / 2, yaw: 0 }];
    for (const [ri, row] of rows.entries()) {
      for (let x = x0 + 4.6; x < x1 - 3; x += 3.2) {
        const k = r();
        if (k < 0.12) continue; // a few free bays
        if (!rows[1] || (ri === 0 && x > x1 - 22)) {
          bike(x - 0.6, row.yc, row.yaw);
          bike(x + 0.6, row.yc, row.yaw);
        } else if (parcel && k < 0.62) miniTruck(x, row.yc, row.yaw);
        else if (!parcel && k < 0.3) auto(x, row.yc, row.yaw);
        else car(x, row.yc, row.yaw);
        besideBay(x, row.yc, row.yaw);
      }
    }
    if (depth <= 20) continue;
    const ym = (y0 + y1) / 2;
    if (parcel) {
      // Aisle: covered trucks loading, with parcel stacks, handcarts and porters beside them
      for (const x of [x0 + 18, x0 + 42, x0 + 66]) {
        truck(x, ym - 6, Math.PI / 2);
        stack(x + 5, ym - 15, 0);
        stack(x + 6.5, ym - 15, 0.2);
        cart(x - 4, ym - 16, Math.PI / 2);
        person(x - 4, ym - 21, 0);
        person(x + 3, ym - 18, Math.PI);
        person(x + 6, ym - 21, -0.4);
      }
    } else {
      // Autos waiting in a line along the aisle, drivers chatting beside them; people walking in
      for (let x = x0 + 6, i = 0; x < x1 - 8; x += 3.4, i++) {
        auto(x, ym, Math.PI / 2);
        if (i % 2 === 0) person(x + 0.3, ym - 7, Math.PI + (r() - 0.5));
      }
      for (let i = 0; i < Math.round((x1 - x0) / 6); i++) {
        person(x0 + 4 + r() * (x1 - x0 - 8), ym + (r() < 0.5 ? -1 : 1) * (8 + r() * 10), r() * Math.PI * 2);
      }
    }
  }

  // At the parcel office door: handcarts waiting, parcel stacks under the eaves, staff and senders
  const office = BLDS.find((b) => b.z === 'PCL');
  if (office) {
    for (let i = 0; i < 4; i++) cart(office.x0 + 6 + i * 2.2, office.y1 + 8, 0.08 * (i - 1.5));
    for (let i = 0; i < 3; i++) stack(office.x0 + 18 + i * 2.6, office.y1 + 10, 0);
    for (let i = 0; i < 5; i++) person(office.x0 + 5 + i * 3.4, office.y1 + 16 + (r() - 0.5) * 4, Math.PI + (r() - 0.5) * 1.2);
  }

  const yard = new THREE.Group();
  yard.name = 'parking';
  for (const [key, list] of Object.entries(parts)) {
    const [color, finish] = key.split('|');
    const mat = finish === 'paint' ? materials.physical(Number(color), FINISH.paint) : materials.standard(Number(color), FINISH[finish]);
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    yard.add(mesh);
    list.forEach((g) => g.dispose());
  }
  if (shadows.length) {
    const tex = materials.canvasTexture(64, 64, (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(0,0,0,0.55)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.35)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    const ao = new THREE.Mesh(mergeGeometries(shadows), materials.basic(0xffffff, { map: tex, transparent: true, depthWrite: false }));
    ao.name = 'vehicle contact shadows';
    ao.renderOrder = 1;
    yard.add(ao);
    shadows.forEach((g) => g.dispose());
  }
  let crowd = null;
  if (people.length) {
    crowd = new THREE.Mesh(mergeGeometries(people), materials.trackMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
    crowd.castShadow = true;
    yard.add(crowd);
    people.forEach((g) => g.dispose());
  }
  groups.struct.add(yard);

  /**
   * People at the vehicles as lifelike figures once they are baked (the simple ones retire).
   * @param {import('../simulation/LifelikeCrowd.js').LifelikeCrowd | null} lifelike
   * @param {THREE.Vector3} camPos
   */
  const update = (lifelike, camPos) => {
    if (!lifelike?.ready || !groups.people.visible) return;
    if (crowd) crowd.visible = false;
    for (const p of standing) {
      const dx = p.x - camPos.x;
      const dz = p.z - camPos.z;
      lifelike.add(p.kind, p.seed, p.x, 0, p.z, p.yaw, p.scale, 'stand', 0, dx * dx + dz * dz + camPos.y * camPos.y);
    }
  };
  return { update };
}
