import * as THREE from 'three';
import { GOODS_PLATFORMS, GOODS_SHEDS, PARCEL_PASSAGE } from '../../../data/site.js';
import { FONT_SANS } from '../../../resources/fonts.js';
import { addBox, PH, RL, ZS } from './helpers3d.js';

/**
 * Goods sheds in the yards (visual): a raised goods platform and a roofed shed over it and its
 * line(s), built the same way as the platform shelters — blue profiled-sheet gable roof with a
 * maroon ridge and barge boards, triangular trusses with a flat tie (Howe web) on a lattice spine
 * girder along a central column line, purlins at the panel points, end-bay bracing, gutters, and a yellow
 * "माल गोदाम / GOODS SHED" board in each gable. The eaves clear a loaded wagon. Member sizes
 * and spacing: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 */

/** Eave underside above ground (m): clears a wagon (≈4.3 m above rail) with room to spare. */
const EAVE = RL + 6.2;

export function buildGoodsSheds({ groups, materials }) {
  const faceMat = materials.standard(0x7b2e24, { roughness: 0.9 });
  const deckMat = materials.standard(0xe9e6df, { roughness: 0.9 });
  const edgeMat = materials.standard(0xf2c230, { roughness: 0.7 });
  const frameMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });
  const colMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });
  const bandMat = materials.standard(0xf2c230, { roughness: 0.6 });
  const trimMat = materials.standard(0x7a2420, { metalness: 0.3, roughness: 0.55 });
  const gutterMat = materials.standard(0xd9dde2, { metalness: 0.5, roughness: 0.45 });
  const sheetTex = materials.trackTexture(materials.tex.corrugated().clone());
  sheetTex.needsUpdate = true;
  const sheetMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x3f93d6, map: sheetTex, metalness: 0.4, roughness: 0.5 }));
  const gableTex = materials.trackTexture(materials.tex.corrugated().clone());
  gableTex.needsUpdate = true;
  gableTex.repeat.set(1.25, 1);
  const gableMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x3f93d6, map: gableTex, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }));

  // Goods platforms: maroon face, light deck, yellow edge
  for (const p of GOODS_PLATFORMS) {
    addBox(p.x0, p.y0, p.x1, p.y1, 0, PH - 0.05, faceMat, groups.struct);
    addBox(p.x0, p.y0, p.x1, p.y1, PH - 0.05, PH, deckMat, groups.struct, false);
    for (const y of [p.y0, p.y1 - 0.5 / ZS]) addBox(p.x0, y, p.x1, y + 0.5 / ZS, PH, PH + 0.01, edgeMat, groups.struct, false);
  }

  // Gable board, as on the station's sheds
  const boardTex = materials.canvasTexture(512, 200, (g, w, h) => {
    g.fillStyle = '#f5cf1f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111827';
    g.lineWidth = 9;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    g.font = 'bold 60px "Noto Sans Devanagari", "Mangal", sans-serif';
    g.fillText('माल गोदाम', w / 2, 82);
    g.font = `800 54px ${FONT_SANS}`;
    g.fillText('GOODS SHED', w / 2, 160);
  });
  const boardMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.6 }));

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const beams = [];
  const d = new THREE.Object3D();
  const beam = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    d.position.copy(a).add(b).multiplyScalar(0.5);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    d.scale.set(a.distanceTo(b), t, t);
    d.updateMatrix();
    beams.push(d.matrix.clone());
  };
  const cols = [];
  const webs = [];
  /** A web member (vertical / diagonal), drawn in the web colour. */
  const web = (ax, ay, az, bx, by, bz, t) => {
    beam(ax, ay, az, bx, by, bz, t);
    webs.push(beams.pop());
  };

  for (const s of GOODS_SHEDS) {
    const z0 = s.y0 * ZS;
    const z1 = s.y1 * ZS;
    const zr = (z0 + z1) / 2;
    const zc = s.yc * ZS;
    const rise = THREE.MathUtils.clamp(0.1 * (zr - z0), 0.6, 1.4);
    const under = (z) => EAVE + rise * (1 - Math.min(1, Math.abs(z - zr) / (zr - z0)));
    const ridge = EAVE + rise;
    const len = s.x1 - s.x0;
    const cx = (s.x0 + s.x1) / 2;

    // Roof planes, gutters, ridge and barge boards
    for (const za of [z0, z1]) {
      const L = Math.hypot(zr - za, rise);
      const geo = new THREE.BoxGeometry(len, 0.05, L + 0.15);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 0.9), uv.getY(i));
      const m = new THREE.Mesh(geo, sheetMat);
      m.position.set(cx, (under(za) + ridge) / 2 + 0.05, (za + zr) / 2);
      m.rotation.x = Math.atan2(rise, Math.abs(zr - za)) * (zr > za ? -1 : 1);
      m.castShadow = true;
      m.receiveShadow = true;
      groups.struct.add(m);
      addBox(s.x0, za / ZS - 0.12 / ZS, s.x1, za / ZS + 0.12 / ZS, under(za) - 0.1, under(za) + 0.06, gutterMat, groups.struct, false);
      for (const x of [s.x0 - 0.04, s.x1 + 0.04]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, L + 0.2), trimMat);
        b.position.copy(m.position).setX(x);
        b.rotation.x = m.rotation.x;
        groups.struct.add(b);
      }
    }
    addBox(s.x0, zr / ZS - 0.25 / ZS, s.x1, zr / ZS + 0.25 / ZS, ridge + 0.03, ridge + 0.16, trimMat, groups.struct, false);
    // Closed gable ends: blue profiled-sheet triangle with a maroon tie along its foot
    const tri = new THREE.Shape([new THREE.Vector2(z0 + 0.05, EAVE - 0.02), new THREE.Vector2(zr, ridge - 0.04), new THREE.Vector2(z1 - 0.05, EAVE - 0.02)]);
    for (const [x, dir] of [
      [s.x0, -1],
      [s.x1, 1],
    ]) {
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(tri).rotateY(-Math.PI / 2), gableMat);
      gable.position.x = x + dir * 0.02;
      groups.struct.add(gable);
      addBox(x + dir * 0.03 - 0.05, z0 / ZS, x + dir * 0.03 + 0.05, z1 / ZS, EAVE - 0.3, EAVE - 0.02, trimMat, groups.struct, false);
    }

    // Gable boards facing out along the line at both ends
    for (const [x, dir] of [
      [s.x0, -1],
      [s.x1, 1],
    ]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.17), boardMat);
      face.position.set(x + dir * 0.14, ridge - 0.95, zr);
      face.rotation.y = dir * (Math.PI / 2);
      groups.struct.add(face);
      addBox(x + dir * 0.06 - 0.03, (zr - 1.6) / ZS, x + dir * 0.06 + 0.03, (zr + 1.6) / ZS, ridge - 1.6, ridge - 0.3, trimMat, groups.struct, false);
    }

    // Steelwork: triangular trusses with a flat tie every 6 m (Howe web, chords blue, web maroon),
    // a lattice spine girder under the ties on the column line, purlins, end-bay bracing
    const u = (z) => under(z) - 0.08;
    const tie = u(z0);
    const half = Math.max(3, Math.round((zr - z0) / 1.3));
    const zs = Array.from({ length: half * 2 + 1 }, (_, i) => z0 + ((z1 - z0) * i) / (half * 2));
    for (let x = s.x0 + 3; x <= s.x1 - 2; x += 6) {
      for (let i = 1; i < zs.length; i++) {
        const a = zs[i - 1];
        const b = zs[i];
        beam(x, u(a), a, x, u(b), b, 0.13);
        beam(x, tie, a, x, tie, b, 0.11);
        if (i <= half) web(x, tie, a, x, u(b), b, 0.06);
        else web(x, u(a), a, x, tie, b, 0.06);
      }
      for (let i = 1; i < zs.length - 1; i++) web(x, tie, zs[i], x, u(zs[i]), zs[i], 0.065);
    }
    beam(s.x0 + 1, tie - 0.1, zc, s.x1 - 1, tie - 0.1, zc, 0.15);
    beam(s.x0 + 1, tie - 1.1, zc, s.x1 - 1, tie - 1.1, zc, 0.15);
    for (let x = s.x0 + 1, k = 0; x < s.x1 - 2.5; x += 1.5, k++) web(x, k % 2 ? tie - 0.1 : tie - 1.1, zc, x + 1.5, k % 2 ? tie - 1.1 : tie - 0.1, zc, 0.05);
    for (const z of zs) beam(s.x0 - 0.2, u(z) + 0.04, z, s.x1 + 0.2, u(z) + 0.04, z, 0.07);
    for (const xa of [s.x0 + 3, s.x1 - 2 - 6]) {
      for (const [za, zb] of [
        [z0, zr],
        [zr, z1],
      ]) {
        beam(xa, u(za) + 0.02, za, xa + 6, u(zb) + 0.02, zb, 0.035);
        beam(xa, u(zb) + 0.02, zb, xa + 6, u(za) + 0.02, za, 0.035);
      }
    }
    // Columns every 12 m on the platform up to the spine girder, knee braces to it
    for (let x = s.x0 + 3; x <= s.x1 - 2; x += 12) {
      cols.push([x, zc, tie - 1.1]);
      for (const dx of [-1.8, 1.8]) beam(x, tie - 2.5, zc, x + dx, tie - 1.1, zc, 0.08);
    }
  }

  const frames = new THREE.InstancedMesh(unit, frameMat, beams.length);
  beams.forEach((m, i) => frames.setMatrixAt(i, m));
  frames.castShadow = true;
  groups.struct.add(frames);
  const webMesh = new THREE.InstancedMesh(unit, materials.standard(0x8f2a22, { metalness: 0.4, roughness: 0.5 }), Math.max(1, webs.length));
  webs.forEach((m, i) => webMesh.setMatrixAt(i, m));
  webMesh.count = webs.length;
  groups.struct.add(webMesh);

  // Columns stand on the goods platform, painted in contrast from floor to 900 mm
  const n = Math.max(1, cols.length);
  const colIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 10), colMat, n);
  const bandIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.205, 0.205, 0.9, 10), bandMat, n);
  cols.forEach(([x, z, topY], i) => {
    d.quaternion.identity();
    d.position.set(x, (PH + topY) / 2, z);
    d.scale.set(1, topY - PH, 1);
    d.updateMatrix();
    colIM.setMatrixAt(i, d.matrix);
    d.position.set(x, PH + 0.45, z);
    d.scale.set(1, 1, 1);
    d.updateMatrix();
    bandIM.setMatrixAt(i, d.matrix);
  });
  colIM.castShadow = true;
  groups.struct.add(colIM, bandIM);
}

/**
 * Covered passage from the platform frontage, beside the parcel office, to the parcel parking:
 * paved floor, blue steel columns on both sides, a blue profiled-sheet roof at the platform
 * canopy's height with a maroon fascia and gutter, and direction signs at both ends.
 */
export function buildParcelPassage({ groups, materials }) {
  const P = PARCEL_PASSAGE;
  const floorMat = materials.standard(0xd9d6cf, { roughness: 0.9 });
  const colMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });
  const bandMat = materials.standard(0xf2c230, { roughness: 0.6 });
  const trimMat = materials.standard(0x7a2420, { metalness: 0.3, roughness: 0.55 });
  const sheetTex = materials.trackTexture(materials.tex.corrugated().clone());
  sheetTex.needsUpdate = true;
  sheetTex.repeat.set(1, ((P.y1 - P.y0) * ZS) / 0.9);
  const sheetMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x3f93d6, map: sheetTex, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }));
  const H = 4.4; // same as the platform frontage canopy
  addBox(P.x0, P.y0, P.x1, P.y1, 0, 0.12, floorMat, groups.ground, false);
  // Mono-pitch roof falling towards the parcel office side, fascia and gutter
  const w = P.x1 - P.x0 + 0.8;
  const len = (P.y1 - P.y0) * ZS;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, len), sheetMat);
  roof.position.set((P.x0 + P.x1) / 2, H + 0.25, ((P.y0 + P.y1) / 2) * ZS);
  roof.rotation.z = 0.07;
  roof.castShadow = true;
  roof.receiveShadow = true;
  groups.struct.add(roof);
  addBox(P.x0 - 0.45, P.y0, P.x0 - 0.35, P.y1, H, H + 0.3, trimMat, groups.struct, false);
  addBox(P.x1 + 0.35, P.y0, P.x1 + 0.45, P.y1, H + 0.32, H + 0.62, trimMat, groups.struct, false);
  // Columns both sides every 4 m, banded yellow at the foot; beams across at each pair
  for (let y = P.y0 + 2; y <= P.y1 - 1; y += 10) {
    for (const x of [P.x0 + 0.15, P.x1 - 0.15]) {
      addBox(x - 0.1, y - 0.25, x + 0.1, y + 0.25, 0.12, H + 0.25, colMat, groups.struct);
      addBox(x - 0.11, y - 0.27, x + 0.11, y + 0.27, 0.12, 1.0, bandMat, groups.struct, false);
    }
    addBox(P.x0, y - 0.2, P.x1, y + 0.2, H + 0.05, H + 0.2, colMat, groups.struct, false);
  }
  // Direction signs at both ends
  const sign = materials.canvasTexture(512, 128, (g, wd, ht) => {
    g.fillStyle = '#1e3a8a';
    g.fillRect(0, 0, wd, ht);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `800 40px ${FONT_SANS}`;
    g.fillText('PARCEL OFFICE  ⇄  PARKING', wd / 2, 58);
    g.font = 'bold 34px "Noto Sans Devanagari", sans-serif';
    g.fillText('पार्सल कार्यालय  ⇄  पार्किंग', wd / 2, 108);
  });
  const signMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6, side: THREE.DoubleSide }));
  for (const y of [P.y0 + 0.6, P.y1 - 0.6]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), signMat);
    m.position.set((P.x0 + P.x1) / 2, H - 0.6, y * ZS);
    groups.struct.add(m);
  }
}
