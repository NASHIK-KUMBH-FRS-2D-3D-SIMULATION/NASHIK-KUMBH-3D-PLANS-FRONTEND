import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BLDS } from "../../../data/site.js";
import { ZS } from "./helpers3d.js";

/**
 * BIM-style multi-storey cutaway of the New Station Building (footprint and overall height
 * from the survey model; INTERIOR LAYOUT IS INDICATIVE — SIMULATED DEMO until approved
 * floor plans are loaded).
 *
 * Presentation follows the reference cutaway: concrete slabs and columns, glass curtain wall,
 * partitions and furniture, blue HVAC ducts, yellow cable trays / conduits, red fire-sprinkler
 * mains with drops, copper risers, rooftop AHUs, and the LOA telecom kit in the equipment rooms
 * (19" 42U racks Sch-A 17, 8-port PoE switches Sch-A 19, 12-port LIU Sch-A 21, VMS server Sch-A 4,
 * 3 kVA UPS Sch-A 43, 55" displays Sch-A 45, workstations Sch-A 12).
 */

export const BIM_FLOORS = Object.freeze([
  {
    id: 0,
    name: "Ground floor",
    use: "Concourse & booking · CCTV control room · server / telecom room · UPS & LT room",
  },
  {
    id: 1,
    name: "First floor",
    use: "SSE / Tele office · open office · maintenance workstations",
  },
  {
    id: 2,
    name: "Second floor",
    use: "Kumbh Mela 2027 coordination & conference room · offices",
  },
  { id: 3, name: "Roof", use: "Air-handling units · condensers · HVAC risers" },
]);

export const BIM_NOTE =
  "Indicative interior — SIMULATED DEMO. Footprint and height from the survey model; rooms, MEP and equipment positions await approved floor plans.";

const FH = 3.6; // floor-to-floor (m)
const SLAB = 0.3;

/** Collects box / cylinder geometries per material and merges them into few draw calls. */
class Batch {
  constructor() {
    /** @type {Map<THREE.Material, THREE.BufferGeometry[]>} */
    this.parts = new Map();
  }

  push(mat, geo) {
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(geo);
  }

  /** Axis-aligned box in world metres. */
  box(mat, x0, x1, y0, y1, z0, z1) {
    const g = new THREE.BoxGeometry(
      Math.max(0.02, Math.abs(x1 - x0)),
      Math.max(0.02, Math.abs(y1 - y0)),
      Math.max(0.02, Math.abs(z1 - z0)),
    );
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.push(mat, g);
  }

  /** Cylinder between two points (pipes, conduits, columns). */
  pipe(mat, a, b, r, seg = 8) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    if (len < 1e-3) return;
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      vb.clone().sub(va).normalize(),
    );
    g.applyQuaternion(q);
    const mid = va.add(vb).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.push(mat, g);
  }

  /** Merge everything into `parent`. */
  build(parent, { castShadow = false, receiveShadow = true } = {}) {
    for (const [mat, geos] of this.parts) {
      const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
      const merged = mergeGeometries(nonIndexed, false);
      for (const g of geos) g.dispose();
      for (const g of nonIndexed) g.dispose();
      if (!merged) continue;
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = castShadow;
      m.receiveShadow = receiveShadow;
      parent.add(m);
    }
    this.parts.clear();
  }
}

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager, labels: import('./LabelBuilder.js').LabelBuilder }} deps
 */
export function buildBim({ groups, materials, labels }) {
  const src = BLDS.find((b) => b.z === "NBLD");
  // Only Nashik Road has the new station building: elsewhere an empty BIM layer
  if (!src) {
    const root = new THREE.Group();
    return {
      root,
      setOptions() {},
      update() {},
      viewpoint: () => null,
      floors: [],
      extent: null,
    };
  }
  const X0 = src.x0;
  const X1 = src.x1;
  const Z0 = src.y0 * ZS; // platform side
  const Z1 = src.y1 * ZS; // forecourt / road side (faces the default view)
  const ZM = (Z0 + Z1) / 2;
  const W = X1 - X0;
  const nFloors = 3;

  const M = {
    concrete: materials.standard(0xb9bcc0, { roughness: 0.92 }),
    slabEdge: materials.standard(0x8f9499, { roughness: 0.9 }),
    floor: materials.standard(0xd8cfc0, { roughness: 0.75 }),
    timber: materials.standard(0xb58a5a, { roughness: 0.7 }),
    wall: materials.standard(0xf3f2ee, { roughness: 0.9 }),
    core: materials.standard(0xe4e2dc, { roughness: 0.9 }),
    glass: materials.physical(0x7fa7c4, {
      transparent: true,
      opacity: 0.82,
      roughness: 0.05,
      metalness: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    mullion: materials.standard(0x6b7280, { metalness: 0.6, roughness: 0.35 }),
    ext: materials.standard(0xa8c6d4, { roughness: 0.88 }),
    trim: materials.standard(0xf1f5f7, { roughness: 0.8 }),
    winGlass: materials.physical(0x26323a, { roughness: 0.1, metalness: 0.3, clearcoat: 0.5 }),
    canopy: materials.standard(0x2b3138, { roughness: 0.55, metalness: 0.35 }),
    roofSheet: materials.standard(0x8d9aa3, { roughness: 0.6, metalness: 0.4 }),
    duct: materials.standard(0x2f80ed, { roughness: 0.45, metalness: 0.25 }),
    ductDark: materials.standard(0x1f5fbf, { roughness: 0.5, metalness: 0.25 }),
    tray: materials.standard(0xf2c230, { roughness: 0.5, metalness: 0.3 }),
    sprinkler: materials.standard(0xc0392b, {
      roughness: 0.45,
      metalness: 0.3,
    }),
    copper: materials.standard(0x9a5b34, { roughness: 0.4, metalness: 0.55 }),
    conduit: materials.standard(0x9ca3af, { roughness: 0.6, metalness: 0.3 }),
    light: materials.standard(0xfff7d6, {
      emissive: 0xfff1b8,
      emissiveIntensity: 0.7,
    }),
    deskTop: materials.standard(0xf8fafc, { roughness: 0.6 }),
    chair: materials.standard(0x1f2937, { roughness: 0.7 }),
    leg: materials.standard(0x64748b, { metalness: 0.5, roughness: 0.4 }),
    screen: materials.standard(0x0b1220, {
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    }),
    rack: materials.standard(0x111827, { metalness: 0.55, roughness: 0.35 }),
    led: materials.standard(0x22d3ee, {
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
    }),
    ledG: materials.standard(0x4ade80, {
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
    }),
    ups: materials.standard(0x374151, { metalness: 0.4, roughness: 0.5 }),
    panel: materials.standard(0xd1d5db, { metalness: 0.3, roughness: 0.5 }),
    ahu: materials.standard(0xcfd4da, { metalness: 0.45, roughness: 0.45 }),
    fan: materials.standard(0x334155, { metalness: 0.5, roughness: 0.4 }),
    stair: materials.standard(0xa8a29e, { roughness: 0.9 }),
    liftCar: materials.standard(0x94a3b8, { metalness: 0.6, roughness: 0.3 }),
    rail: materials.standard(0x475569, { metalness: 0.6, roughness: 0.35 }),
  };

  const root = new THREE.Group();
  root.name = "bim-nbld";
  groups.bim.add(root);

  /**
   * Per-floor layer groups so floors can be isolated / exploded and layers toggled.
   * @type {Array<{ floor: THREE.Group, arch: THREE.Group, facadeCut: THREE.Group, mep: THREE.Group, equip: THREE.Group, baseY: number }>}
   */
  const floors = [];
  for (let f = 0; f <= nFloors; f++) {
    const floor = new THREE.Group();
    floor.name = `bim-floor-${f}`;
    floor.position.y = f * FH;
    const arch = new THREE.Group();
    const facadeCut = new THREE.Group();
    const mep = new THREE.Group();
    const equip = new THREE.Group();
    floor.add(arch, facadeCut, mep, equip);
    root.add(floor);
    floors.push({ floor, arch, facadeCut, mep, equip, baseY: f * FH });
  }

  // Column grid (7 m bays along track, 3 lines across)
  const colXs = [];
  for (let x = X0 + 0.35; x <= X1 - 0.3; x += 7) colXs.push(x);
  if (X1 - 0.35 - colXs[colXs.length - 1] > 2) colXs.push(X1 - 0.35);
  const colZs = [Z0 + 0.35, ZM, Z1 - 0.35];

  // Core (stair + lift + service shaft) at the Manmad end
  const CORE_X1 = X0 + 9;
  const CORE_Z1 = Z0 + 8.5;
  const SHAFT = {
    x0: CORE_X1 - 2.6,
    x1: CORE_X1 - 0.3,
    z0: Z0 + 0.6,
    z1: Z0 + 3.4,
  };

  // Stepped cutaway: upper slabs lose their road-side strip so lower floors read from above
  const SLAB_CUT_Z = { 0: null, 1: Z1 - 4.2, 2: ZM + 2.2, 3: ZM - 1.0 };

  // Room splits (indicative)
  const XB = X0 + 44; // concourse | control room
  const XC = X0 + 58; // control | server

  for (let f = 0; f < nFloors; f++) {
    const { arch, facadeCut, mep, equip } = floors[f];
    const A = new Batch();
    const C = new Batch();
    const P = new Batch();
    const E = new Batch();
    const ceil = FH - SLAB;

    // --- Slab + finished floor (front strip of upper slabs is removable for the stepped cutaway)
    const cz = SLAB_CUT_Z[f];
    if (cz == null) {
      A.box(M.concrete, X0, X1, -SLAB, 0, Z0, Z1);
      A.box(M.slabEdge, X0, X1, -SLAB, 0.02, Z1 - 0.15, Z1);
    } else {
      A.box(M.concrete, X0, X1, -SLAB, 0, Z0, cz);
      A.box(M.slabEdge, X0, X1, -SLAB, 0.02, cz - 0.15, cz);
      C.box(M.concrete, X0, X1, -SLAB, 0, cz, Z1);
      C.box(M.slabEdge, X0, X1, -SLAB, 0.02, Z1 - 0.15, Z1);
    }
    A.box(
      f === 0 ? M.floor : M.timber,
      CORE_X1,
      X1 - 0.3,
      0.0,
      0.03,
      Z0 + 0.3,
      Z1 - 0.3,
    );

    // --- Columns
    for (const x of colXs)
      for (const z of colZs)
        A.box(M.concrete, x - 0.28, x + 0.28, 0, ceil, z - 0.28, z + 0.28);

    // --- Core walls, stair flights, lift car
    A.box(M.core, X0, CORE_X1, 0, ceil, CORE_Z1 - 0.2, CORE_Z1);
    A.box(M.core, CORE_X1 - 0.2, CORE_X1, 0, ceil, Z0, CORE_Z1 - 1.4);
    A.box(M.core, X0, X0 + 0.3, 0, ceil, Z0, Z1);
    for (let s = 0; s < 12; s++) {
      const y = (s + 1) * (FH / 2 / 12);
      A.box(
        M.stair,
        X0 + 0.4,
        X0 + 2.0,
        y - 0.15,
        y,
        Z0 + 4.0 + s * 0.28,
        Z0 + 4.3 + s * 0.28,
      );
      A.box(
        M.stair,
        X0 + 2.1,
        X0 + 3.7,
        FH / 2 + y - 0.15,
        FH / 2 + y,
        Z0 + 7.4 - s * 0.28,
        Z0 + 7.7 - s * 0.28,
      );
    }
    A.box(
      M.stair,
      X0 + 0.4,
      X0 + 3.7,
      FH / 2 - 0.15,
      FH / 2,
      Z0 + 7.7,
      CORE_Z1 - 0.2,
    );
    A.box(M.glass, X0 + 4.2, X0 + 6.4, 0, ceil, Z0 + 0.6, Z0 + 3.0);
    E.box(M.liftCar, X0 + 4.4, X0 + 6.2, 0.05, 2.4, Z0 + 0.8, Z0 + 2.8);

    // --- Facade: platform side wall with window band, Manmad end solid, glass on road side + Devlali end
    A.box(M.wall, X0, X1, 0, 0.9, Z0, Z0 + 0.25);
    A.box(M.wall, X0, X1, 2.6, ceil, Z0, Z0 + 0.25);
    A.box(M.glass, X0, X1, 0.9, 2.6, Z0 + 0.08, Z0 + 0.16);
    for (let x = X0; x <= X1; x += 1.75)
      A.box(M.mullion, x - 0.04, x + 0.04, 0.9, 2.6, Z0 + 0.05, Z0 + 0.2);

    // Road side (+Z) and Devlali end (+X) — removable in cutaway. As in Street View: pale blue
    // painted walls with rows of punched windows (dark glass, white sills), not a glass wall;
    // the entrance bay at the Manmad end is glazed on the ground floor under a dark canopy.
    const wallT = 0.25;
    const WIN = { w: 1.6, pitch: 3.5, y0: 0.95, y1: 2.35 };
    const entrance = f === 0 ? [X0 + 2, X0 + 16] : null;
    if (entrance) C.box(M.ext, entrance[1], X1, 0, WIN.y0, Z1 - wallT, Z1);
    else C.box(M.ext, X0, X1, 0, WIN.y0, Z1 - wallT, Z1);
    C.box(M.ext, X0, X1, WIN.y1, ceil, Z1 - wallT, Z1);
    C.box(M.ext, X1 - wallT, X1, 0, WIN.y0, Z0, Z1);
    C.box(M.ext, X1 - wallT, X1, WIN.y1, ceil, Z0, Z1);
    // Piers between the windows (road side), glazing and sills
    let xa = X0;
    for (let x = X0 + 1.6; x + WIN.w <= X1 - 0.8; x += WIN.pitch) {
      if (entrance && x < entrance[1] + 0.6) {
        xa = entrance[1];
        continue;
      }
      C.box(M.ext, xa, x, WIN.y0, WIN.y1, Z1 - wallT, Z1);
      C.box(M.winGlass, x, x + WIN.w, WIN.y0, WIN.y1, Z1 - 0.16, Z1 - 0.1);
      C.box(M.trim, x - 0.1, x + WIN.w + 0.1, WIN.y0 - 0.08, WIN.y0, Z1 - 0.02, Z1 + 0.14);
      xa = x + WIN.w;
    }
    C.box(M.ext, xa, X1, WIN.y0, WIN.y1, Z1 - wallT, Z1);
    if (entrance) {
      // Glazed entrance bay with dark frames, the floor above carried on the wall band
      C.box(M.ext, X0, entrance[0], 0, WIN.y1, Z1 - wallT, Z1);
      C.box(M.winGlass, entrance[0], entrance[1], 0, WIN.y1, Z1 - 0.16, Z1 - 0.1);
      for (let x = entrance[0]; x <= entrance[1] + 0.01; x += 2.8) C.box(M.mullion, x - 0.06, x + 0.06, 0, WIN.y1, Z1 - 0.2, Z1 - 0.04);
    }
    // Devlali end: windows along it
    let za = Z0;
    for (let z = Z0 + 1.6; z + WIN.w <= Z1 - 0.8; z += WIN.pitch) {
      C.box(M.ext, X1 - wallT, X1, WIN.y0, WIN.y1, za, z);
      C.box(M.winGlass, X1 - 0.16, X1 - 0.1, WIN.y0, WIN.y1, z, z + WIN.w);
      C.box(M.trim, X1 - 0.02, X1 + 0.14, WIN.y0 - 0.08, WIN.y0, z - 0.1, z + WIN.w + 0.1);
      za = z + WIN.w;
    }
    C.box(M.ext, X1 - wallT, X1, WIN.y0, WIN.y1, za, Z1);
    // White floor band at each slab edge
    C.box(M.trim, X0, X1 + 0.06, -SLAB, 0.05, Z1 - 0.02, Z1 + 0.08);
    C.box(M.trim, X1 - 0.02, X1 + 0.08, -SLAB, 0.05, Z0, Z1 + 0.08);
    if (entrance) {
      // Dark canopy over the entrance on two posts, and the blue board above it
      C.box(M.canopy, entrance[0] - 0.5, entrance[1] + 0.5, WIN.y1 + 0.2, WIN.y1 + 0.45, Z1, Z1 + 3.0);
      for (const x of [entrance[0], entrance[1]]) C.box(M.canopy, x - 0.1, x + 0.1, 0, WIN.y1 + 0.2, Z1 + 2.8, Z1 + 3.0);
    }

    // --- Partitions (with door gaps)
    const partZ = (x, za, zb) =>
      A.box(M.wall, x - 0.08, x + 0.08, 0, ceil, za, zb);
    const partX = (z, xa, xb) =>
      A.box(M.wall, xa, xb, 0, ceil, z - 0.08, z + 0.08);

    if (f === 0) {
      partZ(XB, Z0 + 0.25, ZM - 1.2);
      partZ(XB, ZM + 0.2, Z1 - 0.1);
      partZ(XC, ZM + 1.2, Z1 - 0.1);
      partX(ZM, XB, XC - 1.4);
      partX(ZM, XC, X1 - 0.1);
      partZ(XC, Z0 + 0.25, ZM);

      // Booking counter in the concourse
      E.box(M.timber, CORE_X1 + 6, CORE_X1 + 22, 0, 1.05, Z0 + 3.0, Z0 + 3.8);
      E.box(
        M.glass,
        CORE_X1 + 6,
        CORE_X1 + 22,
        1.05,
        2.2,
        Z0 + 3.35,
        Z0 + 3.45,
      );
      for (let k = 0; k < 5; k++) desk(E, CORE_X1 + 7.5 + k * 3, Z0 + 2.0);
      // Concourse benches
      for (let k = 0; k < 4; k++) {
        E.box(
          M.leg,
          CORE_X1 + 8 + k * 6,
          CORE_X1 + 12 + k * 6,
          0.4,
          0.48,
          ZM + 2.5,
          ZM + 3.1,
        );
      }

      // CCTV control room: video wall (55" displays Sch-A 45) + operator consoles (workstations Sch-A 12)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 5; c++) {
          const x = XB + 1.2 + c * 2.5;
          E.box(
            M.screen,
            x,
            x + 2.35,
            0.9 + r * 1.35,
            2.2 + r * 1.35,
            Z1 - 0.5,
            Z1 - 0.38,
          );
        }
      }
      for (let c = 0; c < 4; c++) {
        const x = XB + 1.6 + c * 3.0;
        E.box(M.deskTop, x, x + 2.6, 0.72, 0.78, ZM + 3.3, ZM + 4.3);
        E.box(M.leg, x + 0.1, x + 2.5, 0, 0.72, ZM + 3.4, ZM + 3.5);
        for (let k = 0; k < 2; k++)
          E.box(
            M.screen,
            x + 0.3 + k * 1.1,
            x + 1.2 + k * 1.1,
            0.8,
            1.35,
            ZM + 3.4,
            ZM + 3.46,
          );
        E.box(M.chair, x + 0.9, x + 1.6, 0, 0.95, ZM + 4.7, ZM + 5.3);
      }

      // Server / telecom room: 19" 42U racks (Sch-A 17) — VMS server (Sch-A 4), L3 switch (Sch-A 35), LIU (Sch-A 21)
      for (let k = 0; k < 4; k++) {
        const x = XC + 1.0 + k * 1.15;
        rack(E, x, ZM + 2.0);
        rack(E, x, ZM + 5.0);
      }
      // UPS & LT room (Sch-A 43 3 kVA UPS, battery bank, LT panel)
      for (let k = 0; k < 3; k++)
        E.box(
          M.ups,
          XB + 2 + k * 1.6,
          XB + 3.2 + k * 1.6,
          0,
          1.7,
          Z0 + 1.0,
          Z0 + 1.9,
        );
      for (let k = 0; k < 6; k++)
        E.box(
          M.rack,
          XC + 1 + k * 1.4,
          XC + 2.1 + k * 1.4,
          0,
          0.9,
          Z0 + 1.0,
          Z0 + 1.7,
        );
      E.box(M.panel, XB + 8, XB + 12, 0, 2.1, Z0 + 0.4, Z0 + 0.9);
    } else if (f === 1) {
      partX(ZM + 2, X0 + 30, X1 - 0.1);
      partZ(X0 + 30, ZM + 2, Z1 - 0.1);
      partZ(X0 + 48, ZM + 2, Z1 - 0.1);
      // Open office (platform side)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 8; c++)
          desk(E, CORE_X1 + 2 + c * 7, Z0 + 2.2 + r * 3.4);
      }
      // SSE / Tele office + maintenance workstations
      for (let c = 0; c < 3; c++) desk(E, X0 + 33 + c * 4.6, Z1 - 3.0);
      for (let c = 0; c < 3; c++) desk(E, X0 + 51 + c * 5.6, Z1 - 3.0);
      // Meeting room
      E.box(M.deskTop, X0 + 14, X0 + 24, 0.72, 0.78, ZM + 4.4, ZM + 6.0);
      for (let c = 0; c < 5; c++) {
        E.box(
          M.chair,
          X0 + 14.5 + c * 2,
          X0 + 15.1 + c * 2,
          0,
          0.9,
          ZM + 3.5,
          ZM + 4.1,
        );
        E.box(
          M.chair,
          X0 + 14.5 + c * 2,
          X0 + 15.1 + c * 2,
          0,
          0.9,
          ZM + 6.3,
          ZM + 6.9,
        );
      }
    } else {
      // Kumbh Mela coordination / conference (Mela Tower facilities are tracked separately in Sch-B)
      partZ(X0 + 22, Z0 + 0.25, Z1 - 0.1);
      partZ(X0 + 52, Z0 + 0.25, Z1 - 0.1);
      E.box(M.timber, X0 + 26, X0 + 48, 0.72, 0.8, ZM - 1.3, ZM + 1.3);
      E.box(M.leg, X0 + 27, X0 + 47, 0, 0.72, ZM - 0.6, ZM + 0.6);
      for (let c = 0; c < 10; c++) {
        E.box(
          M.chair,
          X0 + 26.6 + c * 2.15,
          X0 + 27.3 + c * 2.15,
          0,
          0.95,
          ZM - 2.4,
          ZM - 1.7,
        );
        E.box(
          M.chair,
          X0 + 26.6 + c * 2.15,
          X0 + 27.3 + c * 2.15,
          0,
          0.95,
          ZM + 1.7,
          ZM + 2.4,
        );
      }
      for (let c = 0; c < 3; c++)
        E.box(
          M.screen,
          X0 + 29 + c * 6,
          X0 + 34 + c * 6,
          0.9,
          3.0,
          Z0 + 0.32,
          Z0 + 0.42,
        );
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 3; c++)
          desk(E, X0 + 55 + c * 4.6, Z0 + 2.5 + r * 5);
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 2; c++) desk(E, X0 + 11 + c * 5, Z0 + 10 + r * 4);
    }

    // --- MEP hung under the slab above (reference: blue ducts, yellow trays, red sprinklers)
    const yDuct = ceil - 0.75;
    const ductX0 = CORE_X1 - 1.4;
    // HVAC supply main + branches with ceiling diffusers
    P.box(
      M.duct,
      ductX0,
      X1 - 1.2,
      yDuct - 0.28,
      yDuct + 0.28,
      ZM - 0.55,
      ZM + 0.55,
    );
    P.box(
      M.ductDark,
      SHAFT.x0 + 0.2,
      CORE_X1 + 0.4,
      yDuct - 0.28,
      yDuct + 0.28,
      SHAFT.z1 - 0.2,
      ZM + 0.55,
    );
    for (const x of colXs.slice(1)) {
      const bx = x + 3.5;
      if (bx > X1 - 1.5) continue;
      P.box(
        M.duct,
        bx - 0.3,
        bx + 0.3,
        yDuct - 0.2,
        yDuct + 0.2,
        Z0 + 1.3,
        Z1 - 1.3,
      );
      for (const z of [Z0 + 1.6, ZM - 4.4, ZM + 4.4, Z1 - 1.6]) {
        P.box(
          M.ductDark,
          bx - 0.35,
          bx + 0.35,
          yDuct - 0.42,
          yDuct - 0.2,
          z - 0.35,
          z + 0.35,
        );
        P.box(
          M.light,
          bx - 0.28,
          bx + 0.28,
          yDuct - 0.44,
          yDuct - 0.42,
          z - 0.28,
          z + 0.28,
        );
      }
    }
    // Return-air duct along the platform side
    P.box(
      M.ductDark,
      ductX0,
      X1 - 1.2,
      ceil - 0.45,
      ceil - 0.15,
      Z0 + 1.0,
      Z0 + 1.6,
    );

    // Cable trays: telecom (yellow ladder tray) main + cross trays, and conduit drops
    const yTray = ceil - 0.32;
    const trayZ = [ZM - 2.6, ZM + 2.4];
    for (const tz of trayZ) {
      P.box(
        M.tray,
        CORE_X1 - 2.4,
        X1 - 0.9,
        yTray - 0.03,
        yTray,
        tz - 0.3,
        tz + 0.3,
      );
      P.box(
        M.tray,
        CORE_X1 - 2.4,
        X1 - 0.9,
        yTray,
        yTray + 0.1,
        tz - 0.31,
        tz - 0.27,
      );
      P.box(
        M.tray,
        CORE_X1 - 2.4,
        X1 - 0.9,
        yTray,
        yTray + 0.1,
        tz + 0.27,
        tz + 0.31,
      );
    }
    for (const x of colXs.slice(1)) {
      P.box(
        M.tray,
        x - 0.22,
        x + 0.22,
        yTray - 0.03,
        yTray,
        Z0 + 0.8,
        Z1 - 0.8,
      );
      // Lighting / power drops (thin yellow conduits with pendant fittings)
      for (const z of [Z0 + 4, ZM, Z1 - 4]) {
        P.pipe(
          M.tray,
          [x + 1.75, yTray, z],
          [x + 1.75, ceil - 1.25, z],
          0.02,
          5,
        );
        P.box(
          M.light,
          x + 1.25,
          x + 2.25,
          ceil - 1.3,
          ceil - 1.24,
          z - 0.12,
          z + 0.12,
        );
      }
    }
    // Riser tray into the shaft
    P.box(
      M.tray,
      SHAFT.x0 + 0.2,
      CORE_X1 - 2.2,
      yTray - 0.03,
      yTray,
      trayZ[0] - 0.3,
      trayZ[0] + 0.3,
    );
    P.box(
      M.tray,
      SHAFT.x0 + 0.2,
      SHAFT.x0 + 0.8,
      yTray - 0.03,
      yTray,
      SHAFT.z1 - 0.2,
      trayZ[0] + 0.3,
    );

    // Fire sprinkler mains (red) with branch lines and drops
    const ySpr = ceil - 0.18;
    P.pipe(
      M.sprinkler,
      [CORE_X1 - 1.6, ySpr, ZM + 5.2],
      [X1 - 1.0, ySpr, ZM + 5.2],
      0.075,
      10,
    );
    P.pipe(
      M.sprinkler,
      [CORE_X1 - 1.6, ySpr, ZM - 5.4],
      [X1 - 1.0, ySpr, ZM - 5.4],
      0.075,
      10,
    );
    for (let x = CORE_X1 + 1.2; x < X1 - 1; x += 3.5) {
      P.pipe(M.sprinkler, [x, ySpr, Z0 + 1.2], [x, ySpr, Z1 - 1.2], 0.035, 6);
      for (let z = Z0 + 2.0; z < Z1 - 1; z += 3.2) {
        P.pipe(M.sprinkler, [x, ySpr, z], [x, ySpr - 0.35, z], 0.022, 5);
      }
    }
    // Copper chilled-water pipes along the platform-side wall + vertical drops at columns
    P.pipe(
      M.copper,
      [CORE_X1 - 1.0, ceil - 0.6, Z0 + 0.55],
      [X1 - 0.8, ceil - 0.6, Z0 + 0.55],
      0.06,
      8,
    );
    P.pipe(
      M.copper,
      [CORE_X1 - 1.0, ceil - 0.8, Z0 + 0.75],
      [X1 - 0.8, ceil - 0.8, Z0 + 0.75],
      0.06,
      8,
    );
    for (const x of colXs.filter((_, i) => i % 2 === 1)) {
      P.pipe(
        M.copper,
        [x + 0.45, 0.2, Z0 + 0.55],
        [x + 0.45, ceil - 0.6, Z0 + 0.55],
        0.045,
        6,
      );
      P.pipe(
        M.sprinkler,
        [x + 0.65, 0.2, Z0 + 0.55],
        [x + 0.65, ceil - 0.18, Z0 + 0.55],
        0.045,
        6,
      );
    }
    // Electrical conduits (grey) on the core wall
    for (let k = 0; k < 4; k++) {
      P.pipe(
        M.conduit,
        [CORE_X1 + 0.12, 0.3, Z0 + 4 + k * 0.25],
        [CORE_X1 + 0.12, ceil, Z0 + 4 + k * 0.25],
        0.025,
        5,
      );
    }

    A.build(arch, { castShadow: true });
    C.build(facadeCut);
    P.build(mep);
    E.build(equip, { castShadow: true });
  }

  // --- Vertical service shaft risers (full height through all floors)
  {
    const R = new Batch();
    const top = nFloors * FH + 1.8;
    R.box(
      M.duct,
      SHAFT.x0 + 0.1,
      SHAFT.x0 + 1.1,
      0.2,
      top,
      SHAFT.z0 + 0.2,
      SHAFT.z0 + 1.3,
    );
    R.pipe(
      M.sprinkler,
      [SHAFT.x0 + 1.5, 0, SHAFT.z0 + 0.4],
      [SHAFT.x0 + 1.5, top - 1.2, SHAFT.z0 + 0.4],
      0.09,
      10,
    );
    R.pipe(
      M.copper,
      [SHAFT.x0 + 1.85, 0, SHAFT.z0 + 0.4],
      [SHAFT.x0 + 1.85, top - 0.4, SHAFT.z0 + 0.4],
      0.08,
      10,
    );
    R.pipe(
      M.copper,
      [SHAFT.x0 + 1.85, 0, SHAFT.z0 + 0.8],
      [SHAFT.x0 + 1.85, top - 0.4, SHAFT.z0 + 0.8],
      0.08,
      10,
    );
    R.box(
      M.tray,
      SHAFT.x0 + 0.1,
      SHAFT.x0 + 0.7,
      0.2,
      nFloors * FH,
      SHAFT.z1 - 0.45,
      SHAFT.z1 - 0.35,
    );
    R.box(
      M.conduit,
      SHAFT.x1 - 0.3,
      SHAFT.x1 - 0.1,
      0.2,
      nFloors * FH,
      SHAFT.z0 + 1.5,
      SHAFT.z1 - 0.6,
    );
    R.build(floors[0].mep);
    // Shaft risers belong to the whole building; keep them on the ground-floor MEP group so
    // "infrastructure only" and floor isolation treat them as service risers.
  }

  // --- Roof: slab, parapet, AHUs, condensers, ductwork into the shaft
  {
    const { arch, facadeCut, mep, equip } = floors[nFloors];
    const A = new Batch();
    const C = new Batch();
    const P = new Batch();
    const E = new Batch();
    const rz = SLAB_CUT_Z[nFloors];
    A.box(M.concrete, X0, X1, -SLAB, 0, Z0, rz);
    A.box(M.slabEdge, X0, X1, -SLAB, 0.02, rz - 0.15, rz);
    C.box(M.concrete, X0, X1, -SLAB, 0, rz, Z1);
    A.box(M.wall, X0, X1, 0, 1.0, Z0, Z0 + 0.2);
    C.box(M.wall, X0, X1, 0, 1.0, Z1 - 0.2, Z1);
    A.box(M.wall, X0, X0 + 0.2, 0, 1.0, Z0, rz);
    A.box(M.wall, X1 - 0.2, X1, 0, 1.0, Z0, rz);
    C.box(M.wall, X0, X0 + 0.2, 0, 1.0, rz, Z1);
    C.box(M.wall, X1 - 0.2, X1, 0, 1.0, rz, Z1);
    A.box(M.core, X0, CORE_X1, 0, 3.0, Z0, CORE_Z1);

    const ahu = (x, z, w, d) => {
      E.box(M.ahu, x, x + w, 0.2, 2.2, z, z + d);
      E.box(M.slabEdge, x - 0.1, x + w + 0.1, 0, 0.2, z - 0.1, z + d + 0.1);
      for (let k = 0; k < Math.floor(w / 1.6); k++) {
        E.pipe(
          M.fan,
          [x + 0.8 + k * 1.6, 2.2, z + d / 2],
          [x + 0.8 + k * 1.6, 2.35, z + d / 2],
          0.6,
          16,
        );
      }
    };
    ahu(X0 + 14, Z0 + 1.2, 6.4, 4.4);
    ahu(X0 + 28, Z0 + 1.2, 6.4, 4.4);
    for (let k = 0; k < 4; k++) ahu(X0 + 44 + k * 5.5, Z0 + 1.4, 3.2, 2.6);

    // Supply ducts AHU → shaft (reference image top)
    P.box(
      M.duct,
      SHAFT.x0 + 0.1,
      X0 + 14,
      1.0,
      1.8,
      SHAFT.z0 + 0.2,
      SHAFT.z0 + 1.3,
    );
    P.box(M.duct, X0 + 20.4, X0 + 28, 1.1, 1.7, Z0 + 3.0, Z0 + 3.8);
    P.box(M.duct, X0 + 34.4, X0 + 44, 1.1, 1.7, Z0 + 3.0, Z0 + 3.8);
    for (let k = 0; k < 3; k++) {
      const x = X0 + 16 + k * 2;
      P.box(M.duct, x - 0.35, x + 0.35, 2.2, 2.9, Z0 + 5.6, Z0 + 6.3);
      P.box(M.duct, x - 0.35, x + 0.35, 0.2, 2.9, Z0 + 6.3, Z0 + 7.0);
    }
    P.pipe(M.copper, [X0 + 62, 0.4, Z0 + 5], [X0 + 10, 0.4, Z0 + 5], 0.07, 8);
    P.pipe(M.copper, [X0 + 10, 0.4, Z0 + 5], [X0 + 10, 0.4, SHAFT.z1], 0.07, 8);

    // Pitched sheet roofs, as in Street View: one gable roof along the building and a cross gable
    // facing the forecourt over the entrance bay at the Manmad end (removed in cutaway, so the
    // rooftop plant shows)
    const prism = (shape, depth, mat, place) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      place(g);
      C.push(mat, g);
    };
    const ov = 0.6;
    const rise = 3.0;
    const main = new THREE.Shape();
    main.moveTo(Z0 - ov, 0.6);
    main.lineTo(Z1 + ov, 0.6);
    main.lineTo(ZM, 0.6 + rise);
    main.closePath();
    // Shape in (z, y), extruded along +x: map shape x → world z
    prism(main, W + 2 * ov, M.roofSheet, (g) => {
      g.rotateY(-Math.PI / 2);
      g.translate(X1 + ov, 0, 0);
    });
    const cross = new THREE.Shape();
    const cx0 = X0 + 1;
    const cx1 = X0 + 17;
    cross.moveTo(cx0 - 0.4, 0.6);
    cross.lineTo(cx1 + 0.4, 0.6);
    cross.lineTo((cx0 + cx1) / 2, 0.6 + rise + 1.2);
    cross.closePath();
    prism(cross, Z1 + ov - ZM, M.roofSheet, (g) => g.translate(0, 0, ZM));
    // Gable face in the wall colour, with a dark vent, under the cross gable's eave
    const face = new THREE.Shape();
    face.moveTo(cx0, 0.6);
    face.lineTo(cx1, 0.6);
    face.lineTo((cx0 + cx1) / 2, 0.6 + rise + 1.0);
    face.closePath();
    prism(face, 0.1, M.ext, (g) => g.translate(0, 0, Z1 + 0.05));
    C.box(M.canopy, (cx0 + cx1) / 2 - 0.9, (cx0 + cx1) / 2 + 0.9, 1.6, 2.6, Z1 + 0.15, Z1 + 0.2);

    A.build(arch, { castShadow: true });
    C.build(facadeCut);
    P.build(mep);
    E.build(equip, { castShadow: true });
  }

  // --- Label
  const midX = (X0 + X1) / 2;
  labels.add(
    "New Station Building",
    midX,
    (src.y0 + src.y1) / 2,
    nFloors * FH + 3,
    "lb",
    ["NBLD", "PF1", "EXPK"],
  );

  /** @type {{ isolate: number | null, exploded: boolean, cutaway: boolean, infraOnly: boolean, visible: boolean }} */
  const state = {
    isolate: null,
    exploded: false,
    cutaway: true,
    infraOnly: false,
    visible: true,
  };
  const targetY = floors.map((f) => f.baseY);

  const apply = () => {
    root.visible = state.visible;
    floors.forEach((f, i) => {
      const shown =
        state.isolate == null ||
        state.isolate === i ||
        (state.infraOnly && i === 0);
      f.floor.visible = shown;
      targetY[i] = f.baseY + (state.exploded ? i * 4.5 : 0);
      f.facadeCut.visible = !state.cutaway && !state.infraOnly;
      f.arch.visible = !state.infraOnly;
      f.equip.visible = !state.infraOnly;
    });
    // Upper floors hide when isolating a lower floor so the cut is clean
    if (state.isolate != null && !state.infraOnly) {
      floors.forEach((f, i) => {
        f.floor.visible = i === state.isolate;
      });
    }
  };
  apply();

  /** @param {Partial<typeof state>} next */
  const setOptions = (next) => {
    Object.assign(state, next);
    apply();
  };

  /** Smoothly animate floor offsets (explode / collapse). */
  const update = (dt) => {
    for (let i = 0; i < floors.length; i++) {
      const g = floors[i].floor;
      g.position.y += (targetY[i] - g.position.y) * Math.min(1, dt * 6);
    }
  };

  /** Camera framing for the reference-style elevated corner view. */
  const viewpoint = () => ({
    position: [X0 + 4, nFloors * FH + 15, Z1 + 26],
    target: [midX + 6, FH * 0.9, ZM],
  });

  return {
    root,
    setOptions,
    update,
    viewpoint,
    floors: BIM_FLOORS,
    extent: { X0, X1, Z0, Z1, W },
  };

  function desk(batch, x, z) {
    batch.box(M.deskTop, x, x + 1.6, 0.72, 0.76, z, z + 0.8);
    batch.box(M.leg, x + 0.05, x + 0.1, 0, 0.72, z + 0.05, z + 0.75);
    batch.box(M.leg, x + 1.5, x + 1.55, 0, 0.72, z + 0.05, z + 0.75);
    batch.box(M.screen, x + 0.5, x + 1.1, 0.78, 1.15, z + 0.08, z + 0.12);
    batch.box(M.chair, x + 0.5, x + 1.1, 0, 0.95, z + 1.0, z + 1.55);
  }

  function rack(batch, x, z) {
    batch.box(M.rack, x, x + 0.6, 0, 2.05, z, z + 1.0);
    for (let u = 0; u < 7; u++) {
      batch.box(
        u % 3 === 0 ? M.ledG : M.led,
        x + 0.08,
        x + 0.52,
        0.3 + u * 0.24,
        0.33 + u * 0.24,
        z - 0.01,
        z + 0.01,
      );
    }
  }
}
