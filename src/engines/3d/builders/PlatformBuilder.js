import * as THREE from 'three';
import { SHELTER_ROOF_DEPTH_M, shelterSegments } from '../../../data/structures.js';
import { PLATS } from '../../../data/site.js';
import { addBox, PH, ROOF, toXZ } from './helpers3d.js';

/**
 * Builds platforms, yellow safety edges, solid shelter roofs (gapped at FOB connectors),
 * InstancedMesh shelter columns, and the station frontage canopy.
 */
export function buildPlatforms({ groups, materials }) {
  /** Texture clone tiled to a surface of `w` × `d` metres (one tile ≈ `tile` m). */
  const tiled = (base, w, d, tile) => {
    const t = materials.trackTexture(base.clone());
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w / tile), Math.max(1, d / tile));
    return t;
  };
  const faceMat = materials.standard(0x9c978f, { roughness: 0.95 });
  const copingMat = materials.standard(0xe7e4de, { roughness: 0.8 });
  const edgeMat = materials.standard(0xf2c230, { roughness: 0.7 });
  const fasciaMat = materials.standard(0x2f5d8a, { metalness: 0.4, roughness: 0.5 });
  const colMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });

  for (const p of PLATS) {
    const len = p.x1 - p.x0;
    const wid = (p.y1 - p.y0) * 0.4;
    // Concrete deck on a masonry face
    addBox(p.x0, p.y0, p.x1, p.y1, 0, PH - 0.06, faceMat, groups.struct);
    const deckMat = materials.standard(0xeefcf5, {
      map: tiled(materials.tex.concrete(), len, wid, 4),
      roughness: 0.9,
    });
    addBox(p.x0, p.y0, p.x1, p.y1, PH - 0.06, PH, deckMat, groups.struct);
    // Light coping stone at the edge, then the yellow warning line
    for (const [a, b, c, d] of [
      [p.y0, p.y0 + 0.9, p.y0 + 0.9, p.y0 + 1.6],
      [p.y1 - 0.9, p.y1, p.y1 - 1.6, p.y1 - 0.9],
    ]) {
      addBox(p.x0, a, p.x1, b, PH, PH + 0.025, copingMat, groups.struct, false);
      addBox(p.x0, c, p.x1, d, PH, PH + 0.02, edgeMat, groups.struct, false);
    }
  }

  const colPts = [];
  for (const seg of shelterSegments()) {
    const len = seg.x1 - seg.x0;
    // Light corrugated roof sheets (ribs run across the platform) under a blue steel frame
    const roofMat = materials.standard(0xa9c8e6, {
      map: tiled(materials.tex.corrugated(), len, 1, 2.4),
      bumpMap: materials.tex.corrugated(),
      bumpScale: 1.5,
      metalness: 0.45,
      roughness: 0.45,
    });
    addBox(seg.x0, seg.y0, seg.x1, seg.y1, ROOF, ROOF + SHELTER_ROOF_DEPTH_M * 0.5, roofMat, groups.struct, false);
    // Fascia boards along both long edges
    for (const y of [seg.y0, seg.y1]) {
      addBox(seg.x0, y - 0.4, seg.x1, y + 0.4, ROOF - 0.12, ROOF + SHELTER_ROOF_DEPTH_M, fasciaMat, groups.struct, false);
    }
    for (let x = seg.x0 + 4; x <= seg.x1 - 3; x += 15) colPts.push([x, seg.yc]);
  }

  const im = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.18, ROOF - PH, 10),
    colMat,
    Math.max(1, colPts.length)
  );
  im.count = colPts.length;
  const dummy = new THREE.Object3D();
  colPts.forEach(([x, y], i) => {
    const [X, Z] = toXZ(x, y);
    dummy.position.set(X, PH + (ROOF - PH) / 2, Z);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  im.castShadow = true;
  groups.struct.add(im);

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
