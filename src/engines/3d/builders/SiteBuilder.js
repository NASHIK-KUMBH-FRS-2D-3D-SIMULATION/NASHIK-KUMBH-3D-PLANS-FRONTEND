import * as THREE from 'three';
import { LCS, PLAT } from '../../../data/frame.js';
import { AREAS, GATES, HAX, ROADS, WALKS } from '../../../data/site.js';
import { ZM } from '../../../data/zones.js';
import { FONT_SANS } from '../../../resources/fonts.js';
import { addBox, addMesh, addSlope, baseAt, PH, RL, ROOF, toXZ, ZS } from './helpers3d.js';
import { titleCase } from './LabelBuilder.js';

/**
 * Builds ground, roads, parking/holding/yard areas, walkways, fences, gates,
 * level crossing boom barriers, station name boards, signal posts, and context trains.
 */
export function buildSite({ groups, materials, labels }) {
  // Clean white studio ground: pure white (matches the background) with soft shadows on top,
  // so the station stands on its own without surrounding land
  const groundMat = materials.trackMaterial(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(330, -0.02, 100);
  groups.ground.add(ground);
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 1600),
    materials.trackMaterial(new THREE.ShadowMaterial({ color: 0x1e293b, opacity: 0.22 }))
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(330, 0, 100);
  shade.receiveShadow = true;
  groups.ground.add(shade);

  /** Surface material tiled to an area of `w` × `d` metres. */
  const surface = (base, w, d, tile, tint = 0xffffff) => {
    const t = materials.trackTexture(base.clone());
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w / tile), Math.max(1, d / tile));
    return materials.standard(tint, { map: t, roughness: 0.95 });
  };
  const SURFACE = {
    pave: (w, d) => surface(materials.tex.concrete(), w, d, 4),
    park: (w, d) => surface(materials.tex.asphalt(), w, d, 6),
    // Holding areas: light paved ground (no bare earth around the station)
    sand: (w, d) => surface(materials.tex.concrete(), w, d, 5, 0xf6f1e7),
    // Railway yards: plain compacted gravel between the tracks (each track has its own ballast bed)
    yard: (w, d) => surface(materials.tex.concrete(), w, d, 8, 0xc9c2b6),
  };

  for (const [x0, y0, x1, y1] of ROADS) {
    const asph = surface(materials.tex.asphalt(), x1 - x0, (y1 - y0) * ZS, 6);
    addBox(x0, y0, x1, y1, 0, 0.06, asph, groups.ground, false);
  }

  const white = materials.standard(0xffffff);
  for (let x = -630; x < 1295; x += 12) {
    if (LCS.every((l) => Math.abs(x - l.x) > 10)) {
      addBox(x, 450.6, x + 6, 451.4, 0.06, 0.08, white, groups.ground, false);
    }
  }

  addBox(-20, 270, 204, 282, 0, 0.07, SURFACE.pave(224, 4.8), groups.ground, false);
  addBox(-440, 270, -20, 282, 0, 0.07, SURFACE.pave(420, 4.8), groups.ground, false);

  for (const [, x0, y0, x1, y1, k] of AREAS) {
    addBox(x0, y0, x1, y1, 0, k === 'sand' ? 0.09 : 0.08, SURFACE[k](x1 - x0, (y1 - y0) * ZS), groups.ground, false);
    if (k === 'park') {
      for (let x = x0 + 3; x < x1 - 3; x += 3.2) {
        for (const [a, b] of [
          [y0 + 3, y0 + 14],
          [y1 - 14, y1 - 3],
        ]) {
          if (b - a > 4) addBox(x, a, x + 0.12, b, 0.08, 0.1, white, groups.ground, false);
        }
      }
    }
  }

  // Level crossings (road deck + boom barriers + signals)
  const darkIron = materials.standard(0x111827);
  const red = materials.standard(0xdc2626);
  const yellow = materials.standard(0xfacc15);
  for (const l of LCS) {
    addBox(l.x - 6, 104, l.x + 6, 236, RL + 0.01, RL + 0.11, surface(materials.tex.asphalt(), 12, 52.8, 6), groups.rail, false);
    for (const y of [104, 236]) {
      const [X, Z] = toXZ(l.x - 8, y);
      addMesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), darkIron, X, 0.6, Z, groups.rail);
      addBox(l.x - 7.8, y - 0.5, l.x + 5.5, y + 0.5, 1.05, 1.25, red, groups.rail);
      for (let x = l.x - 6; x < l.x + 5; x += 2.4) {
        addBox(x, y - 0.55, x + 1.1, y + 0.55, 1.04, 1.26, white, groups.rail, false);
      }
      const [SX, SZ] = toXZ(l.x + 8, y);
      addMesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8), darkIron, SX, 1.6, SZ, groups.rail);
      addMesh(new THREE.BoxGeometry(0.9, 0.9, 0.12), yellow, SX, 3.3, SZ, groups.rail);
    }
    labels.add(l.name, l.x, 250, 9, 'lz lp', l.z);
  }

  // Nashik Road platform name boards
  const boardTex = materials.canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = '#facc15';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111827';
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    // Lettering as on the station's boards (photographed): Marathi, Hindi, English
    g.font = 'bold 56px "Noto Sans Devanagari", "Mangal", sans-serif';
    g.fillText('नाशिक रोड', w / 2, 62);
    g.font = 'bold 30px "Noto Sans Devanagari", "Mangal", sans-serif';
    g.fillText('नासिक रोड', w * 0.3, 108);
    g.font = `800 30px ${FONT_SANS}`;
    g.fillText('NASHIK ROAD', w * 0.7, 108);
  });
  const boardMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({ map: boardTex, side: THREE.DoubleSide })
  );
  const boardGeo = new THREE.PlaneGeometry(6, 1.5);
  for (const [x, y] of [
    [-60, 92],
    [300, 92],
    [-150, 170],
    [250, 170],
    [-200, 250],
    [100, 250],
    [-443, 253],
  ]) {
    const [X, Z] = toXZ(x, y);
    addMesh(boardGeo, boardMat, X, baseAt(x, y) + 3, Z, groups.struct);
  }

  // End signal posts
  const sigLampMat = materials.standard(0xdc2626, { emissive: 0xdc2626, emissiveIntensity: 0.8 });
  for (const [x, y, n] of [
    [483, 87, 'PF-4 signal shutter'],
    [-443, 262, 'Signal / shutter'],
  ]) {
    const [X, Z] = toXZ(x, y);
    addMesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 8), darkIron, X, 3, Z, groups.struct);
    addMesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), darkIron, X, 6, Z, groups.struct);
    addMesh(new THREE.SphereGeometry(0.18, 10, 8), sigLampMat, X + 0.31, 6.4, Z, groups.struct, false);
    labels.add(titleCase(n), x, y, 8, 'lk', x > 0 ? ['PF4', 'LCR'] : ['PCL', 'PF1']);
  }

  // Holding-area perimeter fences & gates
  const fenceMat = materials.standard(0x8b6b3d);
  const gateMat = materials.standard(0x0f172a);
  for (const [z, [x0, x1]] of Object.entries(HAX)) {
    const y0 = 348;
    const y1 = 444;
    const gaps = GATES.filter((g) => g[0] === z).map((g) => [g[1], g[2]]);
    const run = (ax, ay, bx, by) => {
      const n = Math.ceil(Math.hypot(bx - ax, (by - ay) * ZS) / 5);
      for (let i = 0; i <= n; i++) {
        const x = ax + ((bx - ax) * i) / n;
        const y = ay + ((by - ay) * i) / n;
        if (gaps.some(([gx, gy]) => Math.abs(gy - y) < 1 && Math.abs(gx - x) < 7)) continue;
        const [X, Z] = toXZ(x, y);
        addMesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6), fenceMat, X, 0.7, Z, groups.struct, false);
      }
      for (const h of [0.6, 1.2]) {
        let segs = [[0, 1]];
        for (const [gx, gy] of gaps) {
          if (Math.abs(gy - ay) < 1 && Math.abs(gy - by) < 1) {
            const t0 = (gx - 7 - ax) / (bx - ax);
            const t1 = (gx + 7 - ax) / (bx - ax);
            segs = segs.flatMap(([s, e]) =>
              [
                [s, Math.min(e, Math.min(t0, t1))],
                [Math.max(s, Math.max(t0, t1)), e],
              ].filter(([u, v]) => v - u > 0.01)
            );
          }
        }
        for (const [s, e] of segs) {
          const ux = ax + (bx - ax) * s;
          const uy = ay + (by - ay) * s;
          const vx = ax + (bx - ax) * e;
          const vy = ay + (by - ay) * e;
          addBox(
            Math.min(ux, vx) - 0.04,
            Math.min(uy, vy) - 0.1,
            Math.max(ux, vx) + 0.04,
            Math.max(uy, vy) + 0.1,
            h - 0.04,
            h + 0.04,
            fenceMat,
            groups.struct,
            false
          );
        }
      }
    };
    run(x0, y0, x1, y0);
    run(x0, y1, x1, y1);
    run(x0, y0, x0, y1);
    run(x1, y0, x1, y1);
  }

  const gateInMat = materials.standard(0xd97706);
  const gateOutMat = materials.standard(0x16a34a);
  for (const [z, x, y, , k] of GATES) {
    for (const d of [-7, 7]) {
      const [X, Z] = toXZ(x + d, y);
      addMesh(new THREE.BoxGeometry(0.4, 4, 0.4), gateMat, X, 2, Z, groups.struct);
    }
    addBox(x - 7.2, y - 0.6, x + 7.2, y + 0.6, 3.8, 4.4, k === 'in' ? gateInMat : gateOutMat, groups.struct);
    labels.add(k === 'in' ? 'Entry' : 'Exit to PF-1', x, y, 5.6, k === 'in' ? 'le' : 'lx', z);
  }

  // Walkways
  const walkMats = {
    out: materials.standard(0xa7dcb8, { roughness: 0.9 }),
    in: materials.standard(0xf3d79a, { roughness: 0.9 }),
    two: materials.standard(0xd6e4dc, { roughness: 0.9 }),
  };
  for (const w of WALKS) {
    for (let i = 1; i < w.pts.length; i++) {
      const [ax, ay] = w.pts[i - 1];
      const [bx, by] = w.pts[i];
      const hw = 2;
      if (ax === bx) {
        addBox(ax - hw, Math.min(ay, by) - hw / ZS, ax + hw, Math.max(ay, by) + hw / ZS, 0.1, 0.16, walkMats[w.k], groups.walk, false);
      } else {
        addBox(Math.min(ax, bx) - hw, ay - hw / ZS, Math.max(ax, bx) + hw, ay + hw / ZS, 0.1, 0.16, walkMats[w.k], groups.walk, false);
      }
    }
    if (w.lab) {
      const lz = w.z.filter((z) => z !== 'PF1');
      const m =
        w.k === 'in'
          ? w.pts[0]
          : [w.pts[2][0] + (w.pts[1][0] - w.pts[2][0]) * 0.25, w.pts[1][1]];
      labels.add(
        w.k === 'in' ? 'Entry from Station Road' : 'Exit Walkway to PF-1',
        m[0],
        m[1],
        3.4,
        w.k === 'in' ? 'le' : 'lx',
        lz,
        groups.walk
      );
    }
  }
  addSlope(213, 204, 0.16, PH, 249, 257, 0.2, walkMats.out, groups.walk);
  labels.add('First Entry', -20, 452, 4, 'le', 'ENT1', groups.walk);
  labels.add('Second Entry', -100, 452, 4, 'le', 'ENT2', groups.walk);
  labels.add('PF-1 Exit', 127, 346, 4, 'lx', 'EXPK', groups.walk);

  // Parked freight wagons in the yards (moving trains are built by TrainBuilder)
  const wagMats = [0x7c2d12, 0x8a3a1a, 0x6b2a12].map((c) => materials.standard(c));
  const tankMat = materials.standard(0x1f2937, { metalness: 0.4, roughness: 0.4 });
  const wagGeo = new THREE.BoxGeometry(14, 2.8, 3);
  const tankGeo = new THREE.CylinderGeometry(1.45, 1.45, 13.5, 14);
  for (const [rIdx, [y, a, b, k]] of [
    [262, 410, 620, 'w'],
    [290, 500, 850, 'w'],
    [380, 590, 805, 'w'],
    [412, 570, 795, 'w'],
    [86, 730, 920, 'w'],
  ].entries()) {
    for (let x = a; x < b; x += 15.5) {
      const [X, Z] = toXZ(x + 7, y);
      if (k === 'w') {
        addMesh(wagGeo, wagMats[(rIdx + Math.round(x)) % 3], X, 2.1, Z, groups.struct);
      } else {
        const c = addMesh(tankGeo, tankMat, X, 2.3, Z, groups.struct);
        c.rotation.z = Math.PI / 2;
      }
    }
  }

  // Platform and area names
  labels.add('Platform 4', PLAT.PF4[0] + 60, 96, ROOF + 3, 'lz', 'PF4');
  labels.add('Platform 3', PLAT.PF23[0] + 60, 150, ROOF + 3, 'lz', 'PF23');
  labels.add('Platform 2', PLAT.PF23[0] + 60, 190, ROOF + 3, 'lz', 'PF23');
  labels.add('Platform 1', PLAT.PF1[0] + 60, 262, ROOF + 3, 'lz', 'PF1');
  for (const z of ['HA1', 'HA2', 'HOP', 'YD1', 'YD2', 'YD3', 'YD4', 'GDS', 'LCR', 'PCL', 'PF4B']) {
    const b = ZM[z].box;
    labels.add(titleCase(ZM[z].name), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 9, 'lz', z);
  }
  labels.add('← MANMAD (north)', -640, 170, 14, 'ld', null);
  labels.add('DEVLALI / MUMBAI (LTT) (south) →', 1300, 170, 14, 'ld', null);

  return { groundMat };
}
