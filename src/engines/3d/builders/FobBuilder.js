import * as THREE from 'three';
import { BAND_NAMES, cy, MAIN_LINES_Y } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { PLATS, YARD_TRACKS } from '../../../data/site.js';
import { STATION_ID } from '../../../data/station.js';
import { deckSpan } from '../simulation/walkSpace.js';
import { addBox, addMesh, addSlope, baseAt, DECK_D, DT, mergeStatic, PH, ZS } from './helpers3d.js';

/**
 * Builds the 5 Indian Railways FOBs: concrete decks, steel railings, solid roof sheets,
 * round columns, glass lifts with moving cars, standard staircases (also used where the survey
 * records a ramp or slope) and escalators with moving treads.
 */
export function buildFobs({ groups, materials, labels }) {
  // Palette after Indian Railways FOBs: maroon girders and piers, pale walking surface, white
  // lattice parapets, blue steel roof frame over light sheets
  const deckMat = materials.standard(0xdce8e2, { roughness: 0.9 });
  const girderMat = materials.standard(0x8a3b2e, { roughness: 0.7, metalness: 0.2 });
  const frameMat = materials.standard(0x7c8794, { metalness: 0.5, roughness: 0.42 });
  const railFMat = materials.standard(0xe9edf0, { metalness: 0.4, roughness: 0.45 });
  const colMat = materials.standard(0x8a3b2e, { metalness: 0.2, roughness: 0.65 });
  const glassMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.1,
    })
  );
  const liftGlassMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x7fb8d6, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.3 })
  );
  const liftHeadMat = materials.standard(0xb4573f, { roughness: 0.7 });
  const stepMat = materials.standard(0xe5e7eb);
  const stairSlabMat = materials.standard(0x94a3b8);
  const escMat = materials.standard(0x334155, { metalness: 0.4, roughness: 0.4 });
  const carMat = materials.standard(0xcbd5e1, { metalness: 0.5 });

  const footH = (b, x, y) => (b === 'END' ? 0 : baseAt(x, y));

  /** @type {THREE.Mesh[]} */
  const lifts = [];
  /** @type {Array<{ pts: [number, number, number][], col: number, n: number, back: number }>} */
  const journeys = [];
  /** @type {Array<{ fob: string, kind: string, foot: [number, number, number], top: [number, number, number] }>} */
  const links = [];

  /**
   * Staircase from the deck edge `xs` running `Lx` metres along track down to `fh`, across plan
   * band [a0, a1], inside the same footprint as before: flights of at most 12 risers (≈ 160 mm)
   * on ≈ 300 mm treads, level landings between flights, a waist slab and steel stringers under each
   * flight, posts under each landing and handrails following flights and landings.
   * Riser / tread / flight limits: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (BIS / RDSO).
   * Returns the walking line (foot → deck) for the passenger journeys.
   */
  /**
   * Covered flight, as on Indian Railways FOBs: a roof of the FOB's blue sheets over a staircase or
   * escalator, parallel to its pitch line COVER m above the nosing (so it meets the deck roof's
   * eaves at the top), overhanging each side, on steel posts beside the flight with a cross beam
   * under the sheets at each post and a gutter along both edges. Clear height and post spacing:
   * ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (Railway Board signage para 2.9 asks 2.5 m clear
   * under hanging items; COVER keeps well above that).
   * @param {THREE.Group} g
   * @param {Array<[number, number]>} line nosing line from the deck down: [plan x, level (m)]
   * @param {number} a0 @param {number} a1 plan-y edges of the flight
   */
  const COVER = 3.3;
  const OVERHANG = 0.45 / ZS;
  const POST_EVERY = 4.5;
  const coverFlight = (g, line, a0, a1) => {
    const y0 = a0 - OVERHANG;
    const y1 = a1 + OVERHANG;
    const roofAt = (x) => {
      for (let i = 1; i < line.length; i++) {
        const [xa, ha] = line[i - 1];
        const [xb, hb] = line[i];
        if ((x - xa) * (x - xb) <= 0 && xa !== xb) return ha + ((hb - ha) * (x - xa)) / (xb - xa) + COVER;
      }
      return line[line.length - 1][1] + COVER;
    };
    for (let i = 1; i < line.length; i++) {
      const [xa, ha] = line[i - 1];
      const [xb, hb] = line[i];
      if (Math.abs(xb - xa) < 0.05) continue;
      addSlope(xa, xb, ha + COVER + 0.06, hb + COVER + 0.06, y0, y1, 0.06, fobSheetMat, g);
      for (const yy of [y0, y1 - 0.3 / ZS]) addSlope(xa, xb, ha + COVER + 0.1, hb + COVER + 0.1, yy, yy + 0.3 / ZS, 0.16, gutterMat, g);
    }
    const xs = line[0][0];
    const xe = line[line.length - 1][0];
    const dir = Math.sign(xe - xs) || 1;
    const len = Math.abs(xe - xs);
    const n = Math.max(1, Math.round(len / POST_EVERY));
    // Posts from the second station on (the deck end is carried by the FOB's own roof frame)
    for (let k = 1; k <= n; k++) {
      const x = xs + (dir * len * k) / n;
      const top = roofAt(x - dir * 0.01);
      addBox(x - 0.06, y0, x + 0.06, y1, top - 0.16, top - 0.02, frameMat, g, false); // cross beam
      for (const yy of [a0 - OVERHANG * 0.55, a1 + OVERHANG * 0.55]) {
        const base = baseAt(x, yy);
        addMesh(new THREE.BoxGeometry(0.14, top - base, 0.14), frameMat, x, base + (top - base) / 2, yy * ZS, g);
      }
    }
  };

  const buildStair = (g, xs, Lx, a0, a1, fh) => {
    const dir = Math.sign(Lx); // +1: the stair runs towards +x away from the deck
    const L = Math.abs(Lx);
    const H = DT - fh;
    const nR = Math.max(1, Math.round(H / 0.16));
    const rise = H / nR;
    const tread = Math.min(0.3, L / nR);
    const flights = Math.ceil(nR / 12);
    const landing = flights > 1 ? (L - nR * tread) / (flights - 1) : 0;
    const zc = ((a0 + a1) / 2) * ZS;
    const width = (a1 - a0) * ZS;

    // Walk down from the deck: per flight a run of steps, then a landing
    const stepsAt = [];
    const line = [[xs, DT]];
    let x = xs;
    let h = DT;
    let left = nR;
    for (let f = 0; f < flights; f++) {
      const r = Math.ceil(left / (flights - f));
      left -= r;
      const xa = x;
      const ha = h;
      for (let k = 0; k < r; k++) {
        stepsAt.push([x + dir * tread * (k + 0.5), h - rise * (k + 1)]);
      }
      x += dir * tread * r;
      h -= rise * r;
      line.push([x, h]);
      addSlope(xa, x, ha - 0.25, h - 0.25, a0, a1, 0.25, stairSlabMat, g); // waist slab
      for (const yy of [a0, a1]) addSlope(xa, x, ha - 0.05, h - 0.05, yy - 0.12, yy + 0.12, 0.42, girderMat, g); // stringers
      if (f < flights - 1) {
        addBox(Math.min(x, x + dir * landing), a0, Math.max(x, x + dir * landing), a1, h - 0.2, h, stairSlabMat, g);
        const xm = x + (dir * landing) / 2;
        const base = baseAt(xm, (a0 + a1) / 2);
        for (const yy of [a0 + 0.6, a1 - 0.6]) {
          addMesh(new THREE.BoxGeometry(0.3, h - 0.2 - base, 0.3), colMat, xm, base + (h - 0.2 - base) / 2, yy * ZS, g);
        }
        x += dir * landing;
        line.push([x, h]);
      }
    }

    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(tread + 0.01, rise, width), stepMat, stepsAt.length);
    const dummy = new THREE.Object3D();
    stepsAt.forEach(([sx, top], i) => {
      dummy.position.set(sx, top + rise / 2, zc);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    g.add(im);

    // Roof over the whole flight (steps and landings), down to the platform
    coverFlight(g, [...line, [line[line.length - 1][0] + dir * 1.2, line[line.length - 1][1]]], a0, a1);

    // Handrails 1 m above the nosing line on both sides, with posts at every change of slope
    for (let i = 1; i < line.length; i++) {
      const [pxa, pha] = line[i - 1];
      const [pxb, phb] = line[i];
      for (const yy of [a0 + 0.2, a1 - 0.2]) {
        addSlope(pxa, pxb, pha + 1, phb + 1, yy - 0.05, yy + 0.05, 0.06, railFMat, g);
        addBox(pxb - 0.04, yy - 0.1, pxb + 0.04, yy + 0.1, phb, phb + 1, railFMat, g, false);
      }
    }
    return {
      yc: (a0 + a1) / 2,
      up: line
        .slice()
        .reverse()
        .map(([lx, lh]) => /** @type {[number, number, number]} */ ([lx, (a0 + a1) / 2, lh])),
    };
  };

  /** Moving escalator treads, animated every frame. @type {Array<{ im: THREE.InstancedMesh, xa: number, xb: number, ha: number, hb: number, z: number, n: number, dir: number }>} */
  const escalators = [];
  const escStepGeo = new THREE.BoxGeometry(0.42, 0.12, 1);
  const escStepMat = materials.standard(0xd1d5db, { metalness: 0.6, roughness: 0.35 });
  const escEdgeMat = materials.standard(0xfacc15, { roughness: 0.6 });

  const stiffMat = materials.standard(0x6e2c22, { roughness: 0.7, metalness: 0.25 });
  const pedestalMat = materials.standard(0xb9b5ae, { roughness: 0.95 });
  const gutterMat = materials.standard(0xd9dde2, { metalness: 0.5, roughness: 0.45 });
  const fobSheetMat = materials.standard(0xffffff, { map: materials.tex.blueSheet(), metalness: 0.22, roughness: 0.42 });
  fobSheetMat.userData.roof = true;
  /** Roof rise from eaves to ridge (m): ENGINEERING REFERENCE REQUIRED – NOT VERIFIED. */
  const FOB_ROOF_RISE = 0.9;
  /** Height of the services purlin (bottom-chord level) above the deck (m). */
  const FOB_PURLIN_H = 3.3;
  /** Web stiffener positions on the girder faces, and truss members (instanced after the loop). */
  const stiffeners = [];
  const truss = [];
  const tq = new THREE.Object3D();
  const trussBeam = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    tq.position.copy(a).add(b).multiplyScalar(0.5);
    tq.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    tq.scale.set(a.distanceTo(b), t, t);
    tq.updateMatrix();
    truss.push(tq.matrix.clone());
  };

  /** Where a connector meets the deck: deck side (−1 west / +1 east), plan-y span, kind, destination. */
  const accessOf = (c) => {
    const dest = BAND_NAMES[c.band] ?? BAND_NAMES.END;
    if (c.kind === 'framp') return { side: c.side, a0: cy(c.band) - 4, a1: cy(c.band) + 4, kind: 'Stairs', dest };
    if (c.kind === 'stair') {
      const [a0, a1] = c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
      return { side: c.side, a0, a1, kind: 'Stairs', dest };
    }
    if (c.kind === 'esc') return { side: 1, a0: c.y0, a1: c.y1, kind: 'Escalator', dest };
    if (c.kind === 'lift') return { side: c.side, a0: cy(c.band) - 3, a1: cy(c.band) + 3, kind: 'Lift', dest };
    if (c.kind === 'slope') return { side: -1, a0: 28, a1: 36, kind: 'Stairs', dest: { en: 'PF-4 back road · Exit', hi: 'निकास' } };
    return null;
  };
  const tactileMat = materials.standard(0xe0b11c, { roughness: 0.85 });
  const accessSignGeo = new THREE.PlaneGeometry(2.4, 0.62);
  const signCache = new Map();
  /** Blue direction sign: Hindi destination over "↓ Destination · Stairs / Escalator / Lift". */
  const accessSignMat = (dest, kind) => {
    const key = `${dest.en}|${kind}`;
    if (!signCache.has(key)) {
      const t = materials.canvasTexture(512, 132, (cg, w, h) => {
        cg.fillStyle = '#1f4e9a';
        cg.fillRect(0, 0, w, h);
        cg.strokeStyle = '#ffffff';
        cg.lineWidth = 5;
        cg.strokeRect(6, 6, w - 12, h - 12);
        cg.fillStyle = '#ffffff';
        cg.textAlign = 'center';
        cg.textBaseline = 'middle';
        cg.font = 'bold 40px "Noto Sans Devanagari", "Mangal", sans-serif';
        cg.fillText(dest.hi, w / 2, 42);
        cg.font = '800 34px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
        cg.fillText(`${kind === 'Lift' ? '' : '↓ '}${dest.en} · ${kind}`, w / 2, 96);
      });
      signCache.set(key, materials.standard(0xffffff, { map: t, roughness: 0.6 }));
    }
    return signCache.get(key);
  };

  /** Thin steel members for the lattice parapets, one instanced mesh for all FOBs. */
  const lattice = [];
  const ld = new THREE.Object3D();
  const latticeBeam = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    ld.position.copy(a).add(b).multiplyScalar(0.5);
    ld.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    ld.scale.set(a.distanceTo(b), t, t);
    ld.updateMatrix();
    lattice.push(ld.matrix.clone());
  };

  for (const f of FOBS) {
    const g = new THREE.Group();
    groups.fob.add(g);
    const x0 = f.x - 4;
    const x1 = f.x + 4;
    const ends = [];

    // Deck: plate girders with bottom flanges and web stiffeners, walking surface on top. The whole
    // structural depth stays within FOB_DECK_SLAB_M so the 6.25 m + 275 mm clearance holds.
    addBox(x0, f.top, x1, f.bot, DT - DECK_D, DT - 0.06, girderMat, g);
    addBox(x0, f.top, x1, f.bot, DT - 0.06, DT, deckMat, g);
    for (const [a, b] of [
      [x0 - 0.06, x0 + 0.3],
      [x1 - 0.3, x1 + 0.06],
    ]) {
      addBox(a, f.top, b, f.bot, DT - DECK_D, DT - DECK_D + 0.05, stiffMat, g, false);
      addBox(a, f.top, b, f.bot, DT - 0.1, DT - 0.05, stiffMat, g, false);
    }
    for (let z = f.top * ZS + 1.5; z < f.bot * ZS - 1; z += 3) {
      for (const x of [x0 - 0.03, x1 + 0.03]) stiffeners.push([x, z]);
    }

    // Pitched roof on steel trusses. The horizontal bottom chord stays at DT + 3.3 (JBs and
    // cable runs hang from it); top chords at the roof pitch with king post and diagonals.
    // Pitch and member sizes: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
    const ex0 = x0 - 0.4;
    const ex1 = x1 + 0.4;
    const eaveH = DT + 3.4;
    const ridgeH = eaveH + FOB_ROOF_RISE;
    const zt = f.top * ZS;
    const zb = f.bot * ZS;
    for (const x of [x0 - 0.3, x1 + 0.3]) addBox(x - 0.12, f.top, x + 0.12, f.bot, DT + 3.25, DT + 3.45, frameMat, g, false);
    for (let y = f.top; y <= f.bot; y += 15) {
      const z = y * ZS;
      addBox(ex0, y - 0.15, ex1, y + 0.15, DT + 3.3, DT + 3.42, frameMat, g, false); // bottom chord
      trussBeam(ex0, eaveH, z, f.x, ridgeH, z, 0.13);
      trussBeam(ex1, eaveH, z, f.x, ridgeH, z, 0.13);
      trussBeam(f.x, DT + 3.42, z, f.x, ridgeH, z, 0.09);
      for (const xe of [ex0, ex1]) {
        const xm = (xe + f.x) / 2;
        trussBeam(xm, DT + 3.42, z, xm, (eaveH + ridgeH) / 2, z, 0.07);
        trussBeam(xm, DT + 3.42, z, f.x, ridgeH, z, 0.06);
      }
    }
    const W = Math.hypot(f.x - ex0, FOB_ROOF_RISE);
    const Lz = zb - zt + 0.3;
    for (const side of [-1, 1]) {
      const geo = new THREE.BoxGeometry(Lz, 0.06, W + 0.1).rotateY(Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (Lz / 0.9));
      const sheet = new THREE.Mesh(geo, fobSheetMat);
      sheet.position.set(f.x + (side * (f.x - ex0)) / 2, (eaveH + ridgeH) / 2 + 0.06, (zt + zb) / 2);
      sheet.rotation.z = -side * Math.atan2(FOB_ROOF_RISE, f.x - ex0);
      sheet.castShadow = true;
      sheet.receiveShadow = true;
      g.add(sheet);
      const xe = side < 0 ? ex0 : ex1;
      addBox(xe - 0.12, f.top, xe + 0.12, f.bot, eaveH - 0.12, eaveH + 0.04, gutterMat, g, false);
      const vt = materials.trackTexture(materials.tex.valance().clone());
      vt.needsUpdate = true;
      vt.repeat.set(Lz / 0.35, 1);
      const vm = materials.trackMaterial(new THREE.MeshStandardMaterial({ map: vt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }));
      const val = new THREE.Mesh(new THREE.PlaneGeometry(Lz, 0.42), vm);
      val.rotation.y = Math.PI / 2;
      val.position.set(xe + side * 0.14, eaveH - 0.25, (zt + zb) / 2);
      g.add(val);
    }
    addBox(f.x - 0.25, f.top, f.x + 0.25, f.bot, ridgeH + 0.03, ridgeH + 0.15, frameMat, g, false);
    // Services purlin along the bridge centreline at bottom-chord level: deck cameras hang from it
    addBox(f.x - 0.08, f.top, f.x + 0.08, f.bot, DT + FOB_PURLIN_H, DT + FOB_PURLIN_H + 0.12, frameMat, g, false);

    // Access points (stairs, escalators, lifts) on each deck edge: the parapet is open there
    const openings = f.connectors.map((c) => accessOf(c)).filter(Boolean);
    const gapsOn = (side) => openings.filter((o) => o.side === side).map((o) => [o.a0, o.a1]);

    // Lattice parapet as on Indian Railways FOBs (kick plate, top and mid rails, posts, diagonals),
    // broken at every access so the way on and off the bridge reads clearly
    for (const side of [-1, 1]) {
      const x = side < 0 ? x0 + 0.15 : x1 - 0.15;
      const runs = gapsOn(side).reduce(
        (iv, [a, b]) => iv.flatMap(([u, v]) => (b <= u || a >= v ? [[u, v]] : [[u, a], [b, v]].filter(([m, n]) => n - m > 0.6))),
        [[f.top, f.bot]]
      );
      for (const [ya, yb] of runs) {
        addBox(x - 0.06, ya, x + 0.06, yb, DT, DT + 0.15, railFMat, g, false);
        const z0 = ya * ZS;
        const z1 = yb * ZS;
        latticeBeam(x, DT + 1.1, z0, x, DT + 1.1, z1, 0.09);
        latticeBeam(x, DT + 0.6, z0, x, DT + 0.6, z1, 0.05);
        const n = Math.max(1, Math.round((z1 - z0) / 1.2));
        for (let k = 0; k <= n; k++) {
          const z = z0 + ((z1 - z0) * k) / n;
          latticeBeam(x, DT + 0.15, z, x, DT + 1.1, z, k === 0 || k === n ? 0.09 : 0.05);
          if (k < n) {
            const zn = z0 + ((z1 - z0) * (k + 1)) / n;
            latticeBeam(x, DT + 0.15, z, x, DT + 0.6, zn, 0.03);
            latticeBeam(x, DT + 0.6, z, x, DT + 1.1, zn, 0.03);
          }
        }
      }
      // Roof posts every 12 units, never inside an opening; a post on each edge of every opening
      const gaps = gapsOn(side);
      const xp = side < 0 ? x0 + 0.2 : x1 - 0.2;
      for (let y = f.top; y <= f.bot; y += 12) {
        if (gaps.some(([a, b]) => y > a - 0.5 && y < b + 0.5)) continue;
        addBox(xp - 0.07, y - 0.2, xp + 0.07, y + 0.2, DT, DT + 3.3, frameMat, g, false);
      }
      for (const [a, b] of gaps) {
        for (const y of [a - 0.3, b + 0.3]) addBox(xp - 0.07, y - 0.2, xp + 0.07, y + 0.2, DT, DT + 3.3, frameMat, g, false);
      }
    }

    // At each access: yellow tactile warning band on the deck edge and an overhead direction sign
    // (IRWM Jan 2026 para 410(1)(d): FOBs shall show the direction to each platform and the exit)
    for (const o of openings) {
      const xi = o.side < 0 ? x0 + 0.15 : x1 - 0.75;
      addBox(xi, o.a0 + 0.2, xi + 0.6, o.a1 - 0.2, DT, DT + 0.025, tactileMat, g, false);
      const sx = o.side < 0 ? x0 + 1.8 : x1 - 1.8;
      const zc = ((o.a0 + o.a1) / 2) * ZS;
      const sign = new THREE.Group();
      for (const r of [0, Math.PI]) {
        const m = new THREE.Mesh(accessSignGeo, accessSignMat(o.dest, o.kind));
        m.rotation.y = r; // faces along the deck, towards people walking across the bridge
        m.position.z = r ? -0.02 : 0.02;
        sign.add(m);
      }
      sign.position.set(sx, DT + 2.6, zc);
      g.add(sign);
      for (const dx of [-0.9, 0.9]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 5), frameMat);
        rod.position.set(sx + dx, DT + 3.08, zc);
        g.add(rod);
      }
    }

    // Piers clear of every track (≥ 4 m from its centre): Nashik Road's surveyed spacing, or at each
    // platform's middle and the deck ends elsewhere
    const trackYs = [...MAIN_LINES_Y, ...YARD_TRACKS.map((t) => t.y)];
    const colYs =
      STATION_ID === 'nashik'
        ? [f.top + 2, f.bot - 2, 102, 170, 238, 30, 60, 290].filter((y) => y >= f.top && y <= f.bot && !(y > 106 && y < 138) && !(y > 202 && y < 234))
        : [f.top + 2, f.bot - 2, ...PLATS.map((p) => (p.y0 + p.y1) / 2)].filter((y) => y >= f.top && y <= f.bot && trackYs.every((t) => Math.abs(t - y) > 10));
    // Piers: concrete pedestal, steel column, cap plate under the girder (foundation not modelled)
    for (const y of colYs) {
      for (const x of [x0 + 0.6, x1 - 0.6]) {
        const b = baseAt(x, y);
        const top = DT - DECK_D - 0.2;
        addMesh(new THREE.BoxGeometry(1.1, 0.5, 1.1), pedestalMat, x, b + 0.25, y * ZS, g);
        addMesh(new THREE.CylinderGeometry(0.35, 0.35, top - b - 0.5, 10), colMat, x, (b + 0.5 + top) / 2, y * ZS, g);
        addMesh(new THREE.BoxGeometry(1.0, 0.2, 1.0), stiffMat, x, top + 0.1, y * ZS, g, false);
      }
    }

    for (const c of f.connectors) {
      if (c.kind === 'framp') {
        // Shown as a standard railway staircase (survey records a folded ramp here)
        const [a0, a1] = [cy(c.band) - 4, cy(c.band) + 4];
        const Lx = c.side * 24;
        const xs = c.side > 0 ? x1 : x0;
        ends.push(buildStair(g, xs, Lx, a0, a1, footH(c.band, xs + Lx, (a0 + a1) / 2)));
      }

      if (c.kind === 'lift') {
        const center = cy(c.band);
        const lx = c.side > 0 ? x1 : x0 - 8;
        const bl = baseAt(lx + 4, center);
        // Lift tower: maroon steel frame, glazed shaft, solid machine room with a capping roof
        addBox(lx + 0.15, center - 3.9, lx + 7.85, center + 3.9, bl, DT + 3.3, liftGlassMat, g, false);
        for (const [x, y] of [
          [lx, center - 4],
          [lx + 8, center - 4],
          [lx, center + 4],
          [lx + 8, center + 4],
        ]) {
          addBox(x - 0.18, y - 0.45, x + 0.18, y + 0.45, bl, DT + 4.4, colMat, g);
        }
        for (let h = bl + 3; h < DT + 3; h += 3) addBox(lx, center - 4, lx + 8, center + 4, h, h + 0.18, colMat, g, false);
        addBox(lx, center - 4, lx + 8, center + 4, DT + 3.3, DT + 4.4, liftHeadMat, g);
        addBox(lx - 0.3, center - 4.75, lx + 8.3, center + 4.75, DT + 4.4, DT + 4.6, colMat, g);
        const car = addBox(lx + 1, center - 3, lx + 7, center + 3, bl, bl + 2.6, carMat, g);
        car.userData.lift = { lo: bl, hi: DT, ph: lifts.length * 1.7 };
        lifts.push(car);
        labels.add('Lift', lx + 4, center, DT + 5.6, 'lk', f.id, g);
      }

      if (c.kind === 'esc') {
        // Escalator: dark truss, glass balustrades, yellow comb plates and moving steel treads
        addSlope(x1, x1 + 28, DT - 0.35, PH - 0.25, c.y0, c.y1, 0.6, escMat, g);
        for (const yy of [c.y0, c.y1]) {
          addSlope(x1, x1 + 28, DT + 0.9, PH + 0.9, yy - 0.2, yy + 0.2, 1.0, glassMat, g);
          addSlope(x1, x1 + 28, DT + 1.05, PH + 1.05, yy - 0.12, yy + 0.12, 0.08, escMat, g);
        }
        // Covered like the stairs: down the incline and over the landing at the foot
        coverFlight(
          g,
          [
            [x1, DT],
            [x1 + 28, PH],
            [x1 + 30.2, PH],
          ],
          c.y0,
          c.y1
        );
        const zc = ((c.y0 + c.y1) / 2) * ZS;
        const width = (c.y1 - c.y0) * ZS - 0.7;
        addBox(x1 - 1.2, c.y0 + 0.6, x1, c.y1 - 0.6, DT - 0.05, DT + 0.02, escEdgeMat, g, false);
        addBox(x1 + 28, c.y0 + 0.6, x1 + 29.2, c.y1 - 0.6, PH - 0.05, PH + 0.02, escEdgeMat, g, false);
        const nSteps = 64;
        const im = new THREE.InstancedMesh(escStepGeo, escStepMat, nSteps);
        g.add(im);
        escalators.push({ im, xa: x1, xb: x1 + 28, ha: DT, hb: PH, z: zc, w: width, n: nSteps, dir: escalators.length % 2 ? 1 : -1 });
        labels.add('Escalator', x1 + 14, (c.y0 + c.y1) / 2, (DT + PH) / 2 + 2.4, 'lk', f.id, g);
        ends.push({
          kind: 'Escalator',
          yc: (c.y0 + c.y1) / 2,
          // Riders keep within the moving treads (a 4th value: how wide people spread there)
          up: [
            [x1 + 28, (c.y0 + c.y1) / 2, PH, 1.2],
            [x1, (c.y0 + c.y1) / 2, DT, 1.2],
          ],
        });
      }

      if (c.kind === 'stair') {
        const [a0, a1] = c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
        const Lx = c.side * (c.length || (c.side > 0 ? 20 : 24));
        const xs = c.side > 0 ? x1 : x0;
        ends.push(buildStair(g, xs, Lx, a0, a1, footH(c.band, xs + Lx, (a0 + a1) / 2)));
      }

      if (c.kind === 'slope') {
        // Shown as a standard staircase down to the PF-4 back road (survey records a slope)
        ends.push(buildStair(g, x0, -24, 28, 36, 0));
      }
    }

    labels.add(f.id.replace('FOB', 'FOB-'), f.x, f.top, DT + 5.2, 'lf', f.id, g);

    // Stair / escalator links between the deck and the level below, for Street View navigation
    for (const e of ends) links.push({ fob: f.id, kind: e.kind ?? 'Stairs', foot: e.up[0], top: e.up[e.up.length - 1] });
    ends.sort((a, b) => a.yc - b.yc);
    for (let i = 1; i < ends.length; i++) {
      const A = ends[i - 1];
      const B = ends[i];
      journeys.push({
        pts: [...A.up, [f.x, A.yc, DT], [f.x, B.yc, DT], ...B.up.slice().reverse()],
        col: 0x7c3aed,
        n: 1,
        back: 1,
      });
    }
    // Straight-through crossings on the plain stair bridges (Nashik Road FOB-2 at the new building)
    // (at the other stations the stair-to-stair walks carry people across every bridge)
    if (STATION_ID === 'nashik' && f.id === 'FOB2') {
      // Along the part of the deck people can reach (not into a building, not past the last stairs)
      const [ya, yb] = deckSpan(f);
      journeys.push({
        pts: [
          [f.x, ya, DT],
          [f.x, yb, DT],
        ],
        col: 0x7c3aed,
        n: 2,
        back: 1,
      });
    }
  }

  const trussIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), frameMat, truss.length);
  truss.forEach((m, i) => trussIM.setMatrixAt(i, m));
  trussIM.castShadow = true;
  groups.fob.add(trussIM);
  const stiffIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, DECK_D - 0.12, 0.2), stiffMat, stiffeners.length);
  stiffeners.forEach(([x, z], i) => {
    tq.position.set(x, DT - DECK_D / 2, z);
    tq.quaternion.identity();
    tq.scale.set(1, 1, 1);
    tq.updateMatrix();
    stiffIM.setMatrixAt(i, tq.matrix);
  });
  groups.fob.add(stiffIM);

  const latticeIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), railFMat, lattice.length);
  lattice.forEach((m, i) => latticeIM.setMatrixAt(i, m));
  groups.fob.add(latticeIM);

  const dummy = new THREE.Object3D();
  /** Advance escalator treads (one tread every 0.45 m along the incline). */
  const update = (elapsed) => {
    for (const e of escalators) {
      const L = Math.hypot(e.xb - e.xa, e.ha - e.hb);
      const ang = Math.atan2(e.hb - e.ha, e.xb - e.xa);
      const shift = ((elapsed * 0.5 * e.dir) % (L / e.n) + L / e.n) % (L / e.n);
      for (let i = 0; i < e.n; i++) {
        const t = ((i * L) / e.n + shift) / L;
        dummy.position.set(e.xa + (e.xb - e.xa) * t, e.ha + (e.hb - e.ha) * t + 0.02, e.z);
        dummy.rotation.set(0, 0, ang);
        dummy.scale.set(1, 1, e.w);
        dummy.updateMatrix();
        e.im.setMatrixAt(i, dummy.matrix);
      }
      e.im.instanceMatrix.needsUpdate = true;
    }
  };
  update(0);

  // Fold the static FOB structure into one mesh per material (lift cars keep moving)
  mergeStatic(groups.fob, (o) => !!o.userData.lift);

  return { lifts, journeys, links, update };
}
