import * as THREE from 'three';
import { BOARD, STATION_ID } from '../../../data/station.js';
import { CROSSINGS, FRONTAGE_CANOPY, shelterSegments } from '../../../data/structures.js';
import { PLATS } from '../../../data/site.js';
import { FONT_SANS } from '../../../resources/fonts.js';
import { addBox, addSlope, PH, RL, shelterProfile, toXZ, ZS } from './helpers3d.js';
import { buildRoofCover, spineLevels } from './roofKit.js';
import { SAFETY_LINE_M, TRACK_FACES } from '../../../data/platformEdges.js';

/**
 * Platforms and platform shelters (footprints unchanged; geometry and finishes only).
 *
 * Platform (IRSOD BG 2022 Ch II items 3–6; IRWM Jan 2026 para 410(2)(a), 413(3)(d)):
 * - maroon masonry wall face, light coping, yellow high-contrast edge strip
 * - trolley demarcation line 1.8 m from the platform edge (IRWM 413(3)(d)(v)) — VERIFIED
 * - platform ends ramped 1 in 6 for a 1.2 m wide strip along each track face, the rest of the end
 *   fenced (IRSOD Ch II note (b) to items 4–6: ramp ≥ 1 m wide at 1 in 6, rest ramped or fenced) — VERIFIED
 * - tactile guiding strip (offset and tile size: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED)
 * - columns painted in a contrasting colour from floor to 900 mm (IRWM 410(2)(a)) — VERIFIED
 *
 * Shelter: M-shaped (butterfly) corrugated roof on a central column line with blue steel framing (see
 * StationDetailBuilder), eave gutters and a sawtooth valance; as at Nashik Road (photographed):
 * blue profiled sheets, maroon barge boards up each gable end and a maroon ridge, and the yellow
 * trilingual name board (नाशिक रोड / नासिक रोड / NASHIK ROAD) hung in the gable at the platform ends. Member sizes, bay spacing
 * and pitch are ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (RDSO shelter drawings not obtained).
 */

/** Ramp strip width along a track face (m); IRSOD asks for not less than 1 m. */
const RAMP_W = 1.2;
/**
 * Openings in a platform's end railing where a walkway arrives at platform level: Nashik Road's
 * exit walkway comes up its slope onto Platform 1's Mumbai end (SiteBuilder: x 213 → 204 over plan
 * y 249–257).
 */
const END_OPENINGS = STATION_ID === 'nashik' ? [{ z: 'PF1', x: 204, y0: 249, y1: 257 }] : [];

/** Top of a rail-level foot-crossing deck and its landings (m), level with the rail top. */
export const CROSS_DECK_H = RL + 0.02;

/** Rectangles [x0, x1, y0, y1] left of `rects` once `hole` is cut out of them. */
function carve(rects, [hx0, hx1, hy0, hy1]) {
  return rects.flatMap(([x0, x1, y0, y1]) => {
    if (hx1 <= x0 || hx0 >= x1 || hy1 <= y0 || hy0 >= y1) return [[x0, x1, y0, y1]];
    const a = Math.max(x0, hx0);
    const b = Math.min(x1, hx1);
    return [
      [x0, a, y0, y1],
      [b, x1, y0, y1],
      [a, b, y0, Math.max(y0, hy0)],
      [a, b, Math.min(y1, hy1), y1],
    ].filter(([u, v, m, n]) => v - u > 0.01 && n - m > 0.01);
  });
}

export function buildPlatforms({ groups, materials }) {
  /** Texture clone tiled to a surface of `w` × `d` metres (one tile ≈ `tile` m). */
  const tiled = (base, w, d, tile) => {
    const t = materials.trackTexture(base.clone());
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w / tile), Math.max(1, d / tile));
    return t;
  };
  /** Texture clone with an exact repeat (no minimum): `rx` × `ry` repeats over a face. */
  const repeated = (base, rx, ry) => {
    const t = materials.trackTexture(base.clone());
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
    return t;
  };
  const edgeMat = materials.standard(0xf2c230, { roughness: 0.7 });
  const lineMat = materials.standard(0xf7f7f5, { roughness: 0.7 });
  const tactileMat = materials.standard(0xe0b11c, { roughness: 0.85 });
  const railMat = materials.standard(0x9aa3ad, { metalness: 0.6, roughness: 0.4 });
  const colMat = materials.standard(0xaab2bc, { metalness: 0.55, roughness: 0.4 });
  const bandMat = materials.standard(0xf2c230, { roughness: 0.6 });
  const plateMat = materials.standard(0x7c8590, { metalness: 0.6, roughness: 0.42 });
  // Shelter-column pedestals (≈ 0.75 m cubes): weathered cast concrete, one photo repeat ≈ 3 m
  const pedMat = materials.standard(0xc8c4bc, { map: repeated(materials.tex.castConcrete(), 0.25, 0.25), roughness: 0.92 });

  const ramp = PH * 6; // 1 in 6 from ground to platform level
  const rails = [];
  const fence = (ax, ay, bx, by) => rails.push([ax, ay, bx, by]);

  for (const p of PLATS) {
    const len = p.x1 - p.x0;
    const wid = (p.y1 - p.y0) * ZS;
    const deckMat = materials.standard(0xf4f4f2, { map: tiled(materials.tex.concrete(), len, wid, 4), roughness: 0.9 });
    // Platform faces (the maroon walls down to the track and round the ends): the same maroon on
    // weathered cast concrete, one repeat ≈ 3 m along the platform
    const faceMat = materials.standard(0x7b2e24, { map: repeated(materials.tex.castConcrete(), len / 3, (PH - 0.06) / 3), roughness: 0.9 });
    // Coping (0.5 m wide strips along the whole platform): weathered cast concrete, one repeat ≈ 3 m
    const copingMat = materials.standard(0xe9e7e2, { map: repeated(materials.tex.castConcrete(), len / 3, 0.5 / 3), roughness: 0.8 });
    const faces = (TRACK_FACES[p.z] ?? []).map((k) => p[k]);
    const sw = RAMP_W / ZS; // strip width in plan units
    /** Track-face strips (plan y intervals) that are ramped at the platform ends. */
    const strips = faces.map((y) => (y === p.y0 ? [p.y0, p.y0 + sw] : [p.y1 - sw, p.y1]));
    const solidYs = strips.reduce(
      (iv, [a, b]) => iv.flatMap(([u, v]) => (b <= u || a >= v ? [[u, v]] : [[u, a], [b, v]].filter(([m, n]) => n - m > 0.01))),
      [[p.y0, p.y1]]
    );
    const slab = (xa, xb, ya, yb) => {
      addBox(xa, ya, xb, yb, 0, PH - 0.06, faceMat, groups.struct);
      addBox(xa, ya, xb, yb, PH - 0.06, PH, deckMat, groups.struct);
    };

    if (!faces.length) {
      slab(p.x0, p.x1, p.y0, p.y1);
      continue;
    }
    // Full-height deck between the end ramps, and the fenced (unramped) part of each end; where a
    // foot crossing meets a track face, a notch: landing at rail level and a 1 in 6 ramp up along
    // the face, fenced on the platform side
    const xa = p.x0 + ramp;
    const xb = p.x1 - ramp;
    const notches = CROSSINGS.filter((c) => c.z === p.z);
    let deck = [[xa, xb, p.y0, p.y1]];
    for (const n of notches) deck = carve(deck, [Math.min(n.ramp[0], n.land[0]), Math.max(n.ramp[1], n.land[1]), n.y0, n.y1]);
    for (const [x0, x1, y0, y1] of deck) slab(x0, x1, y0, y1);
    for (const n of notches) {
      addBox(n.land[0], n.y0, n.land[1], n.y1, 0, CROSS_DECK_H - 0.06, faceMat, groups.struct);
      addBox(n.land[0], n.y0, n.land[1], n.y1, CROSS_DECK_H - 0.06, CROSS_DECK_H, deckMat, groups.struct);
      if (n.side < 0) addSlope(n.ramp[0], n.ramp[1], PH, CROSS_DECK_H, n.y0, n.y1, PH, deckMat, groups.struct);
      else addSlope(n.ramp[0], n.ramp[1], CROSS_DECK_H, PH, n.y0, n.y1, PH, deckMat, groups.struct);
      const inner = n.dir > 0 ? n.y1 : n.y0;
      const nx0 = Math.min(n.ramp[0], n.land[0]);
      const nx1 = Math.max(n.ramp[1], n.land[1]);
      fence(nx0, inner, nx1, inner);
      // Across the notch at the landing's far end, where the platform stands higher
      const xe = n.side < 0 ? n.land[1] : n.land[0];
      fence(xe, n.y0, xe, n.y1);
    }
    // Openings in the end railing where a walkway comes up onto the platform end
    const gaps = END_OPENINGS.filter((o) => o.z === p.z);
    const endFence = (x, ya, yb) => {
      let runs = [[ya, yb]];
      for (const o of gaps.filter((q) => q.x === x)) runs = runs.flatMap(([u, v]) => (o.y1 <= u || o.y0 >= v ? [[u, v]] : [[u, o.y0], [o.y1, v]].filter(([m, n]) => n - m > 0.5)));
      for (const [u, v] of runs) fence(x, u, x, v);
    };
    for (const [ya, yb] of solidYs) {
      slab(p.x0, xa, ya, yb);
      slab(xb, p.x1, ya, yb);
      endFence(p.x0, ya, yb);
      endFence(p.x1, ya, yb);
    }
    // 1 in 6 end ramps along the track faces, fenced on the inner side where the deck stands higher
    for (const [ya, yb] of strips) {
      addSlope(p.x0, xa, 0.02, PH, ya, yb, PH, deckMat, groups.struct);
      addSlope(xb, p.x1, PH, 0.02, ya, yb, PH, deckMat, groups.struct);
      const inner = ya === p.y0 ? yb : ya;
      fence(p.x0, inner, xa, inner);
      fence(xb, inner, p.x1, inner);
    }

    // Edge finishes along each track face (full-height length), coping only on back faces
    for (const y of [p.y0, p.y1]) {
      const dir = y === p.y0 ? 1 : -1;
      // Edge finishes stop at a foot-crossing notch in this face
      const cut = notches.filter((n) => n.face === y).map((n) => [Math.min(n.ramp[0], n.land[0]), Math.max(n.ramp[1], n.land[1]), Math.abs(n.y1 - n.y0) * ZS]);
      const band = (d0, d1, h, mat) => {
        const ya = y + (dir * d0) / ZS;
        const yb = y + (dir * d1) / ZS;
        let runs = [[xa, xb]];
        for (const [c0, c1, depth] of cut) if (d0 < depth) runs = runs.flatMap(([u, v]) => (c1 <= u || c0 >= v ? [[u, v]] : [[u, c0], [c1, v]].filter(([m, k]) => k - m > 0.05)));
        for (const [u, v] of runs) addBox(u, Math.min(ya, yb), v, Math.max(ya, yb), PH, PH + h, mat, groups.struct, false);
      };
      band(-0.05, 0.45, 0.03, copingMat);
      if (!faces.includes(y)) continue;
      band(0.45, 0.6, 0.033, edgeMat);
      band(SAFETY_LINE_M, SAFETY_LINE_M + 0.1, 0.032, lineMat);
      band(2.4, 2.7, 0.035, tactileMat);
    }
  }

  // Galvanised pipe railings: posts every ~1.5 m, top and mid rails at 1.1 m / 0.55 m
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const railM = [];
  const d = new THREE.Object3D();
  const bar = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    d.position.copy(a).add(b).multiplyScalar(0.5);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    d.scale.set(Math.max(0.01, a.distanceTo(b)), t, t);
    d.updateMatrix();
    railM.push(d.matrix.clone());
  };
  for (const [ax, ay, bx, by] of rails) {
    const [AX, AZ] = toXZ(ax, ay);
    const [BX, BZ] = toXZ(bx, by);
    const L = Math.hypot(BX - AX, BZ - AZ);
    const n = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k <= n; k++) {
      const x = AX + ((BX - AX) * k) / n;
      const z = AZ + ((BZ - AZ) * k) / n;
      bar(x, PH, z, x, PH + 1.1, z, 0.05);
    }
    for (const h of [0.55, 1.1]) bar(AX, PH + h, AZ, BX, PH + h, BZ, 0.045);
  }
  if (railM.length) {
    const im = new THREE.InstancedMesh(unit, railMat, railM.length);
    railM.forEach((m, i) => im.setMatrixAt(i, m));
    groups.struct.add(im);
  }

  // ---- Pitched shelter roofs (Indian Railways blue outer sheet, dark steel-grey underside) ----
  const sheetMat = materials.standard(0xffffff, {
    map: tiled(materials.tex.blueSheet(), 1, 1, 1),
    metalness: 0.22,
    roughness: 0.42,
  });
  sheetMat.map.repeat.set(1, 1);
  const underSheetMat = materials.standard(0x646d75, {
    map: tiled(materials.tex.corrugated(), 1, 1, 1),
    metalness: 0.48,
    roughness: 0.52,
  });
  underSheetMat.map.repeat.set(1, 1);
  const ridgeMat = materials.standard(0x5c6570, { metalness: 0.4, roughness: 0.5 });
  const bargeMat = ridgeMat;
  // Roof sheets turn see-through with the crowd heat map (engine.setRoofsSeeThrough)
  sheetMat.userData.roof = true;
  underSheetMat.userData.roof = true;
  // Gable cladding: Indian Railways blue profiled sheet
  const gableMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tiled(materials.tex.blueSheet(), 1, 1, 1), metalness: 0.22, roughness: 0.42, side: THREE.DoubleSide })
  );
  gableMat.map.repeat.set(1.25, 1);
  gableMat.userData.roof = true;
  // Gable-end name board, lettered as on the station's shelters
  const nameTex = materials.canvasTexture(512, 230, (g, w, h) => {
    g.fillStyle = '#f5cf1f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111827';
    g.lineWidth = 9;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    g.font = 'bold 58px "Noto Sans Devanagari", "Mangal", sans-serif';
    g.fillText(BOARD.mr, w / 2, 70, w - 40);
    g.fillText(BOARD.hi, w / 2, 136, w - 40);
    g.font = `800 50px ${FONT_SANS}`;
    g.fillText(BOARD.enAlt, w / 2, 200, w - 40);
  });
  const nameMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ map: nameTex, roughness: 0.6 }));
  const nameGeo = new THREE.PlaneGeometry(3.2, 1.44);
  const backGeo = new THREE.BoxGeometry(0.06, 1.5, 3.3);
  /** Outermost shelter end on each platform band (gets the name board). */
  const ends = {};
  const gutterMat = materials.standard(0xd9dde2, { metalness: 0.5, roughness: 0.45 });
  const valanceMat = new THREE.MeshStandardMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });

  const colPts = [];
  for (const seg of shelterSegments()) {
    const len = seg.x1 - seg.x0;
    const pr = shelterProfile(seg);
    const cx = (seg.x0 + seg.x1) / 2;
    // V butterfly roof: sheets, valley gutter, edge fascias, open ends with an end tie
    buildRoofCover({ x0: seg.x0, x1: seg.x1, pr, group: groups.struct, mats: { sheet: sheetMat, underSheet: underSheetMat, gable: gableMat, trim: bargeMat, gutter: gutterMat } });
    // Sawtooth valance along both eaves
    for (const za of [pr.z0, pr.z1]) {
      const vt = materials.trackTexture(materials.tex.valance().clone());
      vt.needsUpdate = true;
      vt.repeat.set(len / 0.35, 1);
      const vm = materials.trackMaterial(valanceMat.clone());
      vm.map = vt;
      const val = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.42), vm);
      val.position.set(cx, pr.eave - 0.24, za + (za < pr.zc ? -0.13 : 0.13));
      groups.struct.add(val);
    }
    if (!ends[seg.band] || seg.x0 < ends[seg.band].w.x) ends[seg.band] = { ...ends[seg.band], w: { x: seg.x0, pr } };
    if (!ends[seg.band]?.e || seg.x1 > ends[seg.band].e.x) ends[seg.band] = { ...ends[seg.band], e: { x: seg.x1, pr } };
    // Columns stop under the spine girder that carries the valley
    for (let x = seg.x0 + 4; x <= seg.x1 - 3; x += 15) colPts.push([x, seg.yc, spineLevels(pr).bottom]);
  }

  valanceMat.dispose(); // template only; each valance uses a tracked clone

  // Name boards in the gables at both ends of every platform's shelter, facing out along the line
  for (const { w, e } of Object.values(ends)) {
    for (const [end, dir] of [
      [w, -1],
      [e, 1],
    ]) {
      // Hung centrally under the end tie on two drop rods
      const y = end.pr.valley - 1.3;
      const back = new THREE.Mesh(backGeo, bargeMat);
      back.position.set(end.x + dir * 0.1, y, end.pr.zc);
      const face = new THREE.Mesh(nameGeo, nameMat);
      face.position.set(end.x + dir * 0.14, y, end.pr.zc);
      face.rotation.y = dir * (Math.PI / 2);
      groups.struct.add(back, face);
      const tieBottom = end.pr.valley - 0.48;
      const top = y + 0.75;
      for (const dz of [-1.2, 1.2]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, Math.max(0.05, tieBottom - top), 6), bargeMat);
        rod.position.set(end.x + dir * 0.03, (tieBottom + top) / 2, end.pr.zc + dz);
        groups.struct.add(rod);
      }
    }
  }

  // Galvanized twin-channel battened shelter columns on concrete pedestals with gussets (Image 2)
  const colParts = [];
  const plateParts = [];
  const pedParts = [];
  const bandParts = [];
  const pushM = (arr, px, py, pz, sx, sy, sz) => {
    d.quaternion.identity();
    d.position.set(px, py, pz);
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    arr.push(d.matrix.clone());
  };
  for (const [x, y, top] of colPts) {
    const [X, Z] = toXZ(x, y);
    const pedTop = PH + 0.32;
    // Concrete pedestal & steel baseplate with 4 gusset fins
    pushM(pedParts, X, PH + 0.16, Z, 0.72, 0.32, 0.76);
    pushM(plateParts, X, pedTop + 0.02, Z, 0.56, 0.04, 0.62);
    for (const dz of [-0.24, 0.24]) pushM(plateParts, X, pedTop + 0.16, Z + dz, 0.36, 0.24, 0.045);
    // Twin vertical steel channel uprights separated across-track to support the V-truss
    const hCol = top - pedTop;
    for (const dz of [-0.16, 0.16]) pushM(colParts, X, pedTop + hCol / 2, Z + dz, 0.20, hCol, 0.09);
    // Horizontal batten plates along the column creating rectangular ladder openings
    for (let h = pedTop + 0.55; h < top - 0.35; h += 0.66) {
      for (const dx of [-0.095, 0.095]) pushM(colParts, X + dx, h, Z, 0.035, 0.18, 0.42);
    }
    // Yellow safety collar near the foot (IRWM 410(2)(a))
    pushM(bandParts, X, pedTop + 0.28, Z, 0.23, 0.48, 0.44);
    // Top V-head gusset plate connecting twin column uprights to the butterfly truss
    pushM(plateParts, X, top + 0.18, Z, 0.12, 0.72, 0.92);
  }
  const addIM = (list, mat, shadow) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = shadow;
    groups.struct.add(im);
  };
  addIM(pedParts, pedMat, false);
  addIM(plateParts, plateMat, false);
  addIM(colParts, colMat, true);
  addIM(bandParts, bandMat, false);

  // Station frontage canopy + support columns
  const canopyMat = materials.standard(0xffffff, {
    map: tiled(materials.tex.blueSheet(), 440, 1, 2.4),
    metalness: 0.22,
    roughness: 0.42,
  });
  if (FRONTAGE_CANOPY) {
    const C = FRONTAGE_CANOPY;
    addBox(C.x0, C.y0, C.x1, C.y1, C.z0, C.z1, canopyMat, groups.struct, false);
    for (let x = C.x0 + 4; x <= C.x1 - 4; x += 18) {
      addBox(x - 0.15, C.y1 - 1.4, x + 0.15, C.y1 - 0.6, 0, C.z0, colMat, groups.struct);
    }
  }
}
