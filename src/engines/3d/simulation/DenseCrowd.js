import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOBS } from '../../../data/fobs.js';
import { AREAS } from '../../../data/site.js';
import { PF1_BLOCKS, shelterSegments } from '../../../data/structures.js';
import { DT, PH, ZS } from '../builders/helpers3d.js';
import { KURTA, SAREE, SHIRT, SKIN } from './peoplePalette.js';

/**
 * Dense standing crowd for the crowd simulation (SIMULATED): simple figures packed on a 0.9 m
 * grid over the platforms (under the shelters, clear of the column line, the FOB stairs and the
 * PF-1 buildings), the FOB decks, the entry forecourts and the holding areas. `setCover` fills
 * each area to a share of its grid — about ¼–⅓ for a light crowd, ½ moderate, ¾ heavy — so the
 * density reads at a glance. Two instanced meshes (bodies, heads), no shadows: cheap even with
 * twenty thousand people.
 */

const STEP = 0.9; // metres between people at full packing

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: any }} deps
 */
export function buildDenseCrowd({ groups, materials }) {
  const r = rng(77);
  /** @type {Record<string, Array<[number, number, number, number]>>} area → [x, h, z, yaw] */
  const cells = { PF1: [], PF23: [], PF4: [], FOB: [], HALL: [] };
  const band = { PF1: 'PF1', ISL: 'PF23', PF4: 'PF4' };
  const jitter = () => (r() - 0.5) * STEP * 0.45;
  const stepY = STEP / ZS;

  // Platforms: the sheltered waiting area, people facing the nearest track
  const faces = { PF4: [104], ISL: [140, 200], PF1: [236] };
  for (const seg of shelterSegments()) {
    for (let x = seg.x0 + 1; x <= seg.x1 - 1; x += STEP) {
      for (let y = seg.y0 + 1; y <= seg.y1 - 1; y += stepY) {
        if (Math.abs(y - seg.yc) < 1.4) continue;
        if (seg.band === 'PF1' && PF1_BLOCKS.some((b) => x > b.x0 - 1.5 && x < b.x1 + 1.5 && y > b.y0 - 1.5)) continue;
        const face = faces[seg.band].reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
        cells[band[seg.band]].push([x + jitter(), PH, (y + jitter() / ZS) * ZS, (face < y ? Math.PI : 0) + (r() - 0.5) * 1.4]);
      }
    }
  }
  // FOB decks: people walking across, both ways
  for (const f of FOBS) {
    for (let x = f.x - 3; x <= f.x + 3; x += STEP) {
      for (let y = f.top + 4; y <= f.bot - 4; y += stepY) {
        cells.FOB.push([x + jitter() * 0.5, DT, (y + jitter() / ZS) * ZS, (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.6]);
      }
    }
  }
  // Entry forecourts and the pilgrim holding areas
  for (const [id, x0, y0, x1, y1] of AREAS) {
    if (!['ENT1', 'ENT2', 'HA1', 'HA2'].includes(id)) continue;
    for (let x = x0 + 3; x <= x1 - 3; x += STEP) {
      for (let y = y0 + 6; y <= y1 - 6; y += stepY) {
        cells.HALL.push([x + jitter(), 0.1, (y + jitter() / ZS) * ZS, r() * Math.PI * 2]);
      }
    }
  }
  // Shuffle each area once, so any fill level is spread evenly over it
  for (const list of Object.values(cells)) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }
  const total = Object.values(cells).reduce((a, l) => a + l.length, 0);

  const bodyGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.15, 0.19, 0.95, 6).translate(0, 1.0, 0),
    new THREE.CylinderGeometry(0.13, 0.11, 0.55, 6).translate(0, 0.28, 0),
  ]);
  const headGeo = new THREE.SphereGeometry(0.11, 6, 4).translate(0, 1.6, 0);
  const bodies = new THREE.InstancedMesh(bodyGeo, materials.standard(0xffffff, { roughness: 0.9 }), total);
  const heads = new THREE.InstancedMesh(headGeo, materials.standard(0xffffff, { roughness: 0.7 }), total);
  const col = new THREE.Color();
  const palette = [...SHIRT, ...SAREE, ...KURTA];
  for (let i = 0; i < total; i++) {
    bodies.setColorAt(i, col.setHex(palette[Math.floor(r() * palette.length)]));
    heads.setColorAt(i, col.setHex(SKIN[Math.floor(r() * SKIN.length)]));
  }
  for (const m of [bodies, heads]) {
    m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    groups.people.add(m);
  }

  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let shown = {};

  /**
   * Fill each area to a share of its grid (0 empty … 1 packed); null clears the crowd.
   * @param {Record<string, number> | null} cover
   */
  const setCover = (cover) => {
    const want = Object.fromEntries(Object.keys(cells).map((k) => [k, Math.round(Math.max(0, Math.min(0.92, cover?.[k] ?? 0)) * cells[k].length)]));
    // Rewrite only when some area changes noticeably
    if (Object.keys(want).every((k) => Math.abs((shown[k] ?? 0) - want[k]) < Math.max(20, cells[k].length * 0.02))) return;
    shown = want;
    let n = 0;
    for (const [k, list] of Object.entries(cells)) {
      for (let i = 0; i < want[k]; i++, n++) {
        const [x, h, z, yaw] = list[i];
        q.setFromAxisAngle(up, yaw);
        mat.compose(pos.set(x, h, z), q, sc.setScalar(0.92 + ((i * 7919) % 100) / 700));
        bodies.setMatrixAt(n, mat);
        heads.setMatrixAt(n, mat);
      }
    }
    for (const m of [bodies, heads]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  };

  return { setCover, capacity: Object.fromEntries(Object.entries(cells).map(([k, l]) => [k, l.length])) };
}
