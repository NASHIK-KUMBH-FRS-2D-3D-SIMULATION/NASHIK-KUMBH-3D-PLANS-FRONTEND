import * as THREE from 'three';
import { GOODS_PLATFORMS, GOODS_SHEDS, PARCEL_PASSAGE } from '../../../data/site.js';
import { FONT_SANS } from '../../../resources/fonts.js';
import { addBox, PH, RL, roofProfile, ZS } from './helpers3d.js';
import { buildRoofCover, buildRoofSteel, spineLevels } from './roofKit.js';

/**
 * Goods sheds in the yards (visual): a raised goods platform and a roofed shed over it and its
 * line(s), built the same way as the platform shelters (roofKit.js) — M-shaped blue
 * profiled-sheet roof with the valley on the column line, maroon peak caps and barge boards,
 * closed gable ends, lattice girder bents on a spine girder, and a yellow
 * "माल गोदाम / GOODS SHED" board in each gable. Member sizes and spacing: ENGINEERING
 * REFERENCE REQUIRED – NOT VERIFIED.
 */

/** Valley underside above ground (m): the lattice girders under it still clear a loaded wagon (≈4.3 m above rail). */
const VALLEY = RL + 6.6;

export function buildGoodsSheds({ groups, materials }) {
  const faceMat = materials.standard(0x7b2e24, { roughness: 0.9 });
  const deckMat = materials.standard(0xe9e6df, { roughness: 0.9 });
  const edgeMat = materials.standard(0xf2c230, { roughness: 0.7 });
  const frameMat = materials.standard(0xaab2bc, { metalness: 0.55, roughness: 0.4 });
  const colMat = materials.standard(0xaab2bc, { metalness: 0.55, roughness: 0.4 });
  const bandMat = materials.standard(0xf2c230, { roughness: 0.6 });
  const trimMat = materials.standard(0x5c6570, { metalness: 0.4, roughness: 0.5 });
  const gutterMat = materials.standard(0xd9dde2, { metalness: 0.5, roughness: 0.45 });
  const sheetTex = materials.trackTexture(materials.tex.blueSheet().clone());
  sheetTex.needsUpdate = true;
  const sheetMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, map: sheetTex, metalness: 0.22, roughness: 0.42 }));
  const underTex = materials.trackTexture(materials.tex.corrugated().clone());
  underTex.needsUpdate = true;
  const underSheetMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x646d75, map: underTex, metalness: 0.48, roughness: 0.52 }));
  const gableTex = materials.trackTexture(materials.tex.blueSheet().clone());
  gableTex.needsUpdate = true;
  gableTex.repeat.set(1.25, 1);
  const gableMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, map: gableTex, metalness: 0.22, roughness: 0.42, side: THREE.DoubleSide }));
  for (const m of [sheetMat, underSheetMat, gableMat]) m.userData.roof = true;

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
    // Same butterfly roof as the platform shelters, valley on the column line, high enough to
    // clear a loaded wagon under the lattice girders
    const pr = roofProfile(s.y0 * ZS, s.y1 * ZS, s.yc * ZS, VALLEY);
    buildRoofCover({ x0: s.x0, x1: s.x1, pr, group: groups.struct, mats: { sheet: sheetMat, underSheet: underSheetMat, gable: gableMat, trim: trimMat, gutter: gutterMat } });
    buildRoofSteel({ x0: s.x0, x1: s.x1, pr, start: 3, spacing: 6, colSpacing: 12, beam, web });
    // Gable boards under the valley tie at both ends, facing out along the line
    for (const [x, dir] of [
      [s.x0, -1],
      [s.x1, 1],
    ]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.17), boardMat);
      face.position.set(x + dir * 0.14, pr.valley - 1.25, pr.zc);
      face.rotation.y = dir * (Math.PI / 2);
      groups.struct.add(face);
      addBox(x + dir * 0.06 - 0.03, (pr.zc - 1.6) / ZS, x + dir * 0.06 + 0.03, (pr.zc + 1.6) / ZS, pr.valley - 1.9, pr.valley - 0.6, trimMat, groups.struct, false);
    }
    // Columns every 12 m on the platform up to the spine girder
    for (let x = s.x0 + 3; x <= s.x1 - 3; x += 12) cols.push([x, pr.zc, spineLevels(pr).bottom]);
  }

  const frames = new THREE.InstancedMesh(unit, frameMat, beams.length);
  beams.forEach((m, i) => frames.setMatrixAt(i, m));
  frames.castShadow = true;
  groups.struct.add(frames);
  const webMesh = new THREE.InstancedMesh(unit, materials.standard(0x969fa8, { metalness: 0.5, roughness: 0.45 }), Math.max(1, webs.length));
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
 * paved floor, galvanized steel columns on both sides, a muted profiled-sheet roof at the platform
 * canopy's height with a trim fascia and gutter, and direction signs at both ends.
 */
export function buildParcelPassage({ groups, materials }) {
  const P = PARCEL_PASSAGE;
  if (!P) return;
  const floorMat = materials.standard(0xd9d6cf, { roughness: 0.9 });
  const colMat = materials.standard(0xaab2bc, { metalness: 0.55, roughness: 0.4 });
  const bandMat = materials.standard(0xf2c230, { roughness: 0.6 });
  const trimMat = materials.standard(0x5c6570, { metalness: 0.4, roughness: 0.5 });
  const sheetTex = materials.trackTexture(materials.tex.blueSheet().clone());
  sheetTex.needsUpdate = true;
  sheetTex.repeat.set(1, ((P.y1 - P.y0) * ZS) / 0.9);
  const sheetMat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, map: sheetTex, metalness: 0.22, roughness: 0.42, side: THREE.DoubleSide }));
  sheetMat.userData.roof = true;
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
