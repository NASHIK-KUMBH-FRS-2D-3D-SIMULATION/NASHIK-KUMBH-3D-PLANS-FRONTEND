import * as THREE from 'three';
import { SHELTER_ROOF_DEPTH_M, shelterSegments } from '../../../data/structures.js';
import { PLATS } from '../../../data/site.js';
import { FONT_SANS } from '../../../resources/fonts.js';
import { addBox, addSlope, PH, shelterProfile, toXZ, ZS } from './helpers3d.js';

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
 * Shelter: pitched corrugated roof on a central column line with blue steel framing (see
 * StationDetailBuilder), eave gutters and a sawtooth valance; as at Nashik Road (photographed):
 * blue profiled sheets, maroon barge boards up each gable end and a maroon ridge, and the yellow
 * trilingual name board (नाशिक रोड / नासिक रोड / NASHIK ROAD) hung in the gable at the platform ends. Member sizes, bay spacing
 * and pitch are ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (RDSO shelter drawings not obtained).
 */

/** Which long faces of each platform adjoin a running line (plan y of the face). */
const TRACK_FACES = { PF4: ['y1'], PF23: ['y0', 'y1'], PF1: ['y0'] };
/** Ramp strip width along a track face (m); IRSOD asks for not less than 1 m. */
const RAMP_W = 1.2;

export function buildPlatforms({ groups, materials }) {
  /** Texture clone tiled to a surface of `w` × `d` metres (one tile ≈ `tile` m). */
  const tiled = (base, w, d, tile) => {
    const t = materials.trackTexture(base.clone());
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w / tile), Math.max(1, d / tile));
    return t;
  };
  const faceMat = materials.standard(0x7b2e24, { roughness: 0.9 });
  const copingMat = materials.standard(0xe9e7e2, { roughness: 0.8 });
  const edgeMat = materials.standard(0xf2c230, { roughness: 0.7 });
  const lineMat = materials.standard(0xf7f7f5, { roughness: 0.7 });
  const tactileMat = materials.standard(0xe0b11c, { roughness: 0.85 });
  const railMat = materials.standard(0x9aa3ad, { metalness: 0.6, roughness: 0.4 });
  const colMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });
  const bandMat = materials.standard(0xf2c230, { roughness: 0.6 });
  const plateMat = materials.standard(0x4b5563, { metalness: 0.6, roughness: 0.5 });

  const ramp = PH * 6; // 1 in 6 from ground to platform level
  const rails = [];
  const fence = (ax, ay, bx, by) => rails.push([ax, ay, bx, by]);

  for (const p of PLATS) {
    const len = p.x1 - p.x0;
    const wid = (p.y1 - p.y0) * ZS;
    const deckMat = materials.standard(0xf4f4f2, { map: tiled(materials.tex.concrete(), len, wid, 4), roughness: 0.9 });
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
    // Full-height deck between the end ramps, and the fenced (unramped) part of each end
    const xa = p.x0 + ramp;
    const xb = p.x1 - ramp;
    slab(xa, xb, p.y0, p.y1);
    for (const [ya, yb] of solidYs) {
      slab(p.x0, xa, ya, yb);
      slab(xb, p.x1, ya, yb);
      fence(p.x0, ya, p.x0, yb);
      fence(p.x1, ya, p.x1, yb);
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
      const band = (d0, d1, h, mat) => {
        const ya = y + (dir * d0) / ZS;
        const yb = y + (dir * d1) / ZS;
        addBox(xa, Math.min(ya, yb), xb, Math.max(ya, yb), PH, PH + h, mat, groups.struct, false);
      };
      band(-0.05, 0.45, 0.03, copingMat);
      if (!faces.includes(y)) continue;
      band(0.45, 0.6, 0.033, edgeMat);
      band(1.8, 1.9, 0.032, lineMat);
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

  // ---- Pitched shelter roofs ----
  const sheetMat = materials.standard(0x3f93d6, {
    map: tiled(materials.tex.corrugated(), 1, 1, 1),
    metalness: 0.4,
    roughness: 0.5,
  });
  sheetMat.map.repeat.set(1, 1);
  const ridgeMat = materials.standard(0x7a2420, { metalness: 0.3, roughness: 0.55 });
  const bargeMat = ridgeMat;
  // Gable cladding: the same blue profiled sheet, ribs vertical (shape UVs are in metres)
  const gableMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x3f93d6, map: tiled(materials.tex.corrugated(), 1, 1, 1), metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide })
  );
  gableMat.map.repeat.set(1.25, 1);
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
    g.fillText('नाशिक रोड', w / 2, 70);
    g.fillText('नासिक रोड', w / 2, 136);
    g.font = `800 50px ${FONT_SANS}`;
    g.fillText('NASHIK ROAD', w / 2, 200);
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
    // Two roof planes, ribs running down the slope
    for (const [za, zb] of [
      [pr.z0, pr.zr],
      [pr.z1, pr.zr],
    ]) {
      const L = Math.hypot(zb - za, pr.rise);
      const geo = new THREE.BoxGeometry(len, SHELTER_ROOF_DEPTH_M * 0.2, L + 0.15);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 0.9), uv.getY(i));
      const m = new THREE.Mesh(geo, sheetMat);
      m.position.set(cx, (pr.underside(za) + pr.ridge) / 2 + 0.04, (za + zb) / 2);
      m.rotation.x = Math.atan2(pr.rise, Math.abs(zb - za)) * (zb > za ? -1 : 1);
      m.castShadow = true;
      m.receiveShadow = true;
      groups.struct.add(m);
      // Eave gutter and sawtooth valance
      addBox(seg.x0, za / ZS - 0.12 / ZS, seg.x1, za / ZS + 0.12 / ZS, pr.underside(za) - 0.1, pr.underside(za) + 0.06, gutterMat, groups.struct, false);
      const vt = materials.trackTexture(materials.tex.valance().clone());
      vt.needsUpdate = true;
      vt.repeat.set(len / 0.35, 1);
      const vm = materials.trackMaterial(valanceMat.clone());
      vm.map = vt;
      const val = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.42), vm);
      val.position.set(cx, pr.underside(za) - 0.24, za + (za < pr.zr ? -0.13 : 0.13));
      groups.struct.add(val);
    }
    // Ridge cap
    addBox(seg.x0, pr.zr / ZS - 0.25 / ZS, seg.x1, pr.zr / ZS + 0.25 / ZS, pr.ridge + 0.02, pr.ridge + 0.14, ridgeMat, groups.struct, false);
    // Gable ends closed as on the station (photographed): a triangle of blue profiled sheet with
    // vertical ribs from the eaves up to the ridge, a maroon tie along its foot and maroon barge
    // boards up both slopes
    const tri = new THREE.Shape([
      new THREE.Vector2(pr.z0 + 0.05, pr.underside(pr.z0) - 0.02),
      new THREE.Vector2(pr.zr, pr.ridge - 0.04),
      new THREE.Vector2(pr.z1 - 0.05, pr.underside(pr.z1) - 0.02),
    ]);
    for (const [x, dir] of [
      [seg.x0, -1],
      [seg.x1, 1],
    ]) {
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(tri).rotateY(-Math.PI / 2), gableMat);
      gable.position.x = x + dir * 0.02;
      gable.receiveShadow = true;
      groups.struct.add(gable);
      addBox(x + dir * 0.03 - 0.05, pr.z0 / ZS, x + dir * 0.03 + 0.05, pr.z1 / ZS, pr.underside(pr.z0) - 0.28, pr.underside(pr.z0) - 0.02, bargeMat, groups.struct, false);
    }
    // Maroon barge boards up both slopes at each gable end
    for (const x of [seg.x0 - 0.04, seg.x1 + 0.04]) {
      for (const za of [pr.z0, pr.z1]) {
        const L = Math.hypot(pr.zr - za, pr.rise) + 0.2;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, L), bargeMat);
        b.position.set(x, (pr.underside(za) + pr.ridge) / 2 + 0.02, (za + pr.zr) / 2);
        b.rotation.x = Math.atan2(pr.rise, Math.abs(pr.zr - za)) * (pr.zr > za ? -1 : 1);
        groups.struct.add(b);
      }
    }
    if (!ends[seg.band] || seg.x0 < ends[seg.band].w.x) ends[seg.band] = { ...ends[seg.band], w: { x: seg.x0, pr } };
    if (!ends[seg.band]?.e || seg.x1 > ends[seg.band].e.x) ends[seg.band] = { ...ends[seg.band], e: { x: seg.x1, pr } };
    // Columns stop under the spine girder that carries the truss ties
    for (let x = seg.x0 + 4; x <= seg.x1 - 3; x += 15) colPts.push([x, seg.yc, pr.underside(pr.z0) - 1.1]);
  }

  valanceMat.dispose(); // template only; each valance uses a tracked clone

  // Name boards in the gables at both ends of every platform's shelter, facing out along the line
  for (const { w, e } of Object.values(ends)) {
    for (const [end, dir] of [
      [w, -1],
      [e, 1],
    ]) {
      const y = end.pr.ridge - 0.95;
      const back = new THREE.Mesh(backGeo, bargeMat);
      back.position.set(end.x + dir * 0.1, y, end.pr.zr);
      const face = new THREE.Mesh(nameGeo, nameMat);
      face.position.set(end.x + dir * 0.14, y, end.pr.zr);
      face.rotation.y = dir * (Math.PI / 2);
      groups.struct.add(back, face);
    }
  }

  // Shelter columns on base plates, painted in contrast from floor to 900 mm
  const n = Math.max(1, colPts.length);
  const colIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 1, 10), colMat, n);
  const bandIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.175, 0.175, 0.9, 10), bandMat, n);
  const plateIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.03, 0.5), plateMat, n);
  [colIM, bandIM, plateIM].forEach((m) => (m.count = colPts.length));
  colPts.forEach(([x, y, top], i) => {
    const [X, Z] = toXZ(x, y);
    d.quaternion.identity();
    d.position.set(X, (PH + top) / 2, Z);
    d.scale.set(1, top - PH, 1);
    d.updateMatrix();
    colIM.setMatrixAt(i, d.matrix);
    d.scale.set(1, 1, 1);
    d.position.set(X, PH + 0.45, Z);
    d.updateMatrix();
    bandIM.setMatrixAt(i, d.matrix);
    d.position.set(X, PH + 0.015, Z);
    d.updateMatrix();
    plateIM.setMatrixAt(i, d.matrix);
  });
  colIM.castShadow = true;
  groups.struct.add(colIM, bandIM, plateIM);

  // Station frontage canopy + support columns
  const canopyMat = materials.standard(0x7d97b8, {
    map: tiled(materials.tex.corrugated(), 440, 1, 2.4),
    metalness: 0.45,
    roughness: 0.45,
  });
  addBox(-330, 271, 110, 282, 4.4, 4.6, canopyMat, groups.struct, false);
  for (let x = -326; x <= 106; x += 18) {
    addBox(x - 0.15, 280.6, x + 0.15, 281.4, 0, 4.4, colMat, groups.struct);
  }
}
