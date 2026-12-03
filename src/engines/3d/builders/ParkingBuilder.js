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
 * Vehicles are merged per colour and people into one vertex-coloured mesh: a few draw calls.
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
const LOAD = [0x2f5d8a, 0x9a6a2c, 0x3b6b3a, 0x7b2f2f, 0xb8a27a];

export function buildParking({ groups, materials }) {
  const r = rng(29);
  /** @type {Record<number, THREE.BufferGeometry[]>} colour → vehicle parts */
  const parts = {};
  /** @type {THREE.BufferGeometry[]} */
  const people = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const at = (px, py, yaw) => m4.compose(new THREE.Vector3(px, 0, py * ZS), q.setFromAxisAngle(up, yaw), one);
  /** A part in vehicle space (x across, z along, y up), placed at plan (px, py) turned by yaw. */
  const put = (geo, color, lx, ly, lz, px, py, yaw) => {
    const g = geo.clone().translate(lx, ly, lz).applyMatrix4(at(px, py, yaw));
    (parts[color] ??= []).push(g.index ? g.toNonIndexed() : g);
  };
  /** A standing person at plan (px, py) facing yaw. */
  const person = (px, py, yaw) => people.push(personGeometry(r, false).applyMatrix4(at(px, py, yaw)));
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10).rotateZ(Math.PI / 2);
  const wheelS = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10).rotateZ(Math.PI / 2);
  const pick = (list) => list[Math.floor(r() * list.length)];

  /** Parcel mini-truck (Tata Ace type): cab, open deck with a tarp-covered load. */
  const miniTruck = (px, py, yaw) => {
    put(box(1.5, 1.45, 1.25), pick([0xf1f5f9, 0xf5c542, 0xe2e8f0, 0x3f7cc4]), 0, 1.05, 1.25, px, py, yaw);
    put(box(1.4, 0.55, 0.05), GLASS, 0, 1.45, 1.88, px, py, yaw);
    put(box(1.55, 0.35, 2.3), 0x475569, 0, 0.75, -0.6, px, py, yaw);
    if (r() < 0.8) put(box(1.4, 0.8, 2.1), pick(LOAD), 0, 1.3, -0.6, px, py, yaw);
    for (const [x, z] of [[-0.72, 1.2], [0.72, 1.2], [-0.72, -1.2], [0.72, -1.2]]) put(wheel, TYRE, x, 0.3, z, px, py, yaw);
  };
  /** Covered goods truck (Eicher type): cab and a tarpaulin-covered body. */
  const truck = (px, py, yaw) => {
    put(box(2.2, 2.1, 1.8), pick([0x2563eb, 0xf59e0b, 0xf8fafc]), 0, 1.55, 2.4, px, py, yaw);
    put(box(2.0, 0.75, 0.05), GLASS, 0, 2.1, 3.31, px, py, yaw);
    put(box(2.3, 2.5, 4.6), pick([0x1f5130, 0xd9a520, 0x1e3a8a]), 0, 2.0, -0.95, px, py, yaw);
    for (const [x, z] of [[-1.0, 2.4], [1.0, 2.4], [-1.0, -1.6], [1.0, -1.6], [-1.0, -2.7], [1.0, -2.7]]) put(wheel, TYRE, x, 0.36, z, px, py, yaw);
  };
  /** Car (hatchback / sedan / SUV). */
  const car = (px, py, yaw) => {
    const c = pick([0xf8fafc, 0x9ca3af, 0x991b1b, 0x1f2937, 0x2563eb, 0xe5e7eb, 0x7c2d12]);
    const suv = r() < 0.3;
    put(box(1.7, suv ? 0.85 : 0.7, suv ? 4.3 : 3.9), c, 0, suv ? 0.75 : 0.65, 0, px, py, yaw);
    put(box(1.5, 0.55, suv ? 2.7 : 2.0), c, 0, suv ? 1.45 : 1.25, suv ? -0.3 : -0.2, px, py, yaw);
    put(box(1.52, 0.42, suv ? 2.6 : 1.9), GLASS, 0, suv ? 1.45 : 1.25, suv ? -0.3 : -0.2, px, py, yaw);
    for (const [x, z] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) put(wheel, TYRE, x, 0.3, z, px, py, yaw);
  };
  /** Autorickshaw: black body, yellow canopy, three wheels (as in Nashik). */
  const auto = (px, py, yaw) => {
    put(box(1.3, 0.75, 2.4), 0x1f2937, 0, 0.7, 0, px, py, yaw);
    put(box(1.36, 0.08, 2.0), 0xf4c20d, 0, 1.75, -0.15, px, py, yaw);
    for (const x of [-0.62, 0.62]) put(box(0.05, 0.75, 0.05), 0x1f2937, x, 1.35, 0.75, px, py, yaw);
    put(box(1.2, 0.5, 0.05), GLASS, 0, 1.4, 0.82, px, py, yaw);
    put(box(0.05, 0.7, 1.4), 0xf4c20d, 0.66, 1.35, -0.45, px, py, yaw);
    put(box(0.05, 0.7, 1.4), 0xf4c20d, -0.66, 1.35, -0.45, px, py, yaw);
    put(wheelS, TYRE, 0, 0.28, 1.0, px, py, yaw);
    for (const x of [-0.6, 0.6]) put(wheelS, TYRE, x, 0.28, -0.8, px, py, yaw);
  };
  /** Motorcycle / scooter. */
  const bike = (px, py, yaw) => {
    put(box(0.3, 0.45, 1.3), pick([0x111827, 0x991b1b, 0x1d4ed8, 0x6b7280]), 0, 0.7, 0, px, py, yaw);
    put(box(0.6, 0.05, 0.05), 0x9ca3af, 0, 1.05, 0.5, px, py, yaw);
    for (const z of [0.62, -0.62]) put(wheelS, TYRE, 0, 0.28, z, px, py, yaw);
  };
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
  for (const [color, list] of Object.entries(parts)) {
    const c = Number(color);
    const mesh = new THREE.Mesh(mergeGeometries(list), materials.standard(c, { roughness: c === GLASS ? 0.2 : 0.7 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    yard.add(mesh);
    list.forEach((g) => g.dispose());
  }
  if (people.length) {
    const crowd = new THREE.Mesh(mergeGeometries(people), materials.trackMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
    crowd.castShadow = true;
    yard.add(crowd);
    people.forEach((g) => g.dispose());
  }
  groups.struct.add(yard);
}
