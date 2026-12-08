import * as THREE from 'three';
import { BLDS, PLATS } from '../../../data/site.js';
import { BOARD } from '../../../data/station.js';
import { ENTRANCE, MAIN_HALL } from '../../../data/structures.js';
import { addBox, PH, ZS } from './helpers3d.js';

/**
 * Main entrances of the stations other than Nashik Road, each in its own form as it stands there
 * (read from Esri imagery and station records; details are representative, not drawings —
 * ENGINEERING REFERENCE REQUIRED – NOT VERIFIED):
 *  - heritage (Devlali, built 1900): single-storey block with a hipped red Mangalore-tile roof
 *    whose verandah reaches over Platform 1 on cast-iron columns with a timber valance; stone
 *    quoins and plinth; an arched stone porch with a tiled gable roof on the circulating area,
 *    the station name board over its arches; the concourse rises inside to platform level.
 *  - gateway (Odha): small flat-roofed booking office with an RCC canopy over its booking window;
 *    beside it the forecourt meets Platform 1 at an entry gate — two pillars and a beam carrying
 *    the name board — with steps up to the platform and a railing along the platform's back.
 *  - halt (Kherwadi): small flat-roofed office with a lean-to profiled-sheet canopy over the
 *    booking window at its forecourt end, and the yellow name board on two posts in the forecourt.
 *  - porch (Kasbe Sukene): single-storey building with a grey sheet gable roof and a blue sheet
 *    gable porch on columns over the entrance, the name board in its gable; concourse rising inside
 *    to platform level.
 */

/** Verandah eave height above ground at its platform edge, and where it meets the wall below the eaves. */
const VERANDAH_EDGE_H = PH + 3.0;
const verandahWallH = (b) => b.h - 0.25;

const mainBuilding = () => BLDS.find((b) => b.n === 'Main station building') ?? BLDS.find((b) => b.z === 'STN');

/** Underside of the heritage verandah roof at plan (x, y), or null outside it (for cameras, lamps). */
export function verandahRoofAt(x, y) {
  const V = ENTRANCE?.verandah;
  if (!V || x < V.x0 || x > V.x1 || y < V.y0 || y > V.y1) return null;
  const b = mainBuilding();
  const u = (y - V.y0) / (V.y1 - V.y0);
  return VERANDAH_EDGE_H + (verandahWallH(b) - VERANDAH_EDGE_H) * u - 0.12;
}

/**
 * @param {{ root: THREE.Object3D, materials: any, labels: any,
 *   board: (m: THREE.Material, w: number, h: number, x: number, y: number, z: number, rotY?: number, both?: boolean) => THREE.Object3D,
 *   tex: (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => THREE.Texture,
 *   mat: (map: THREE.Texture, opts?: object) => THREE.Material }} deps
 */
export function buildEntrance({ root, materials, labels, board, tex, mat }) {
  const E = ENTRANCE;
  const b = mainBuilding();
  if (!E || !b) return;
  const pf1 = PLATS.find((p) => p.z === 'PF1');
  const DEV = '"Noto Sans Devanagari", "Mangal", "Nirmala UI", sans-serif';
  const LAT = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

  // ---- Shared pieces ----
  /** Yellow station name board, black lettering: Marathi over Hindi and English (as on IR boards). */
  const nameTex = tex(768, 256, (g, w, h) => {
    g.fillStyle = '#f5c400';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111827';
    g.lineWidth = 10;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 96px ${DEV}`;
    g.fillText(BOARD.mr, w / 2, 92, w - 60);
    g.font = `bold 52px ${DEV}`;
    g.fillText(BOARD.hi, w * 0.3, 196, w * 0.42);
    g.font = `800 52px ${LAT}`;
    g.fillText(BOARD.enAlt, w * 0.7, 196, w * 0.46);
  });
  const nameMat = mat(nameTex, { roughness: 0.55 });
  /** Small blue sign, white lettering (booking office). */
  const signMat = (hi, en) =>
    mat(
      tex(512, 160, (g, w, h) => {
        g.fillStyle = '#1f4e9a';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#ffffff';
        g.lineWidth = 5;
        g.strokeRect(6, 6, w - 12, h - 12);
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `bold 52px ${DEV}`;
        g.fillText(hi, w / 2, 56, w - 40);
        g.font = `800 40px ${LAT}`;
        g.fillText(en, w / 2, 116, w - 40);
      }),
      { roughness: 0.6 }
    );
  const tiled = (base, rx, ry, color, opts = {}) => {
    const t = materials.trackTexture(base.clone());
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    return materials.standard(color, { map: t, side: THREE.DoubleSide, roughness: 0.6, ...opts });
  };
  /** Polygon (fan) from world points; UVs in metres along the given axes. */
  const poly = (pts, m, ua = 0, va = 2, shadow = true) => {
    const pos = [];
    const uv = [];
    for (const q of pts) {
      pos.push(...q);
      uv.push(q[ua], q[va]);
    }
    const idx = [];
    for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  /** Thin member between two world points. */
  const member = (a, c, t, m) => {
    const A = new THREE.Vector3(...a);
    const C = new THREE.Vector3(...c);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, t, A.distanceTo(C)), m);
    mesh.position.copy(A).add(C).multiplyScalar(0.5);
    mesh.lookAt(C);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  };
  /** Ramp inside the concourse, across the doorway width: from the forecourt-side floor up to platform level. */
  const concourseRamp = (floorH) => {
    if (!MAIN_HALL || !pf1) return;
    // Landing at platform level from the platform doorway out to the platform's back edge, where
    // the building stands a little back from it (no step down into a gap)
    if (b.y0 > pf1.y1 + 0.05) addBox(MAIN_HALL.door0, pf1.y1 - 0.1, MAIN_HALL.door1, b.y0 + 0.1, 0, PH, materials.standard(0xd6d0c4, { roughness: 0.85 }), root);
    const za = b.y1 * ZS;
    const zb = b.y0 * ZS;
    const L = Math.hypot(za - zb, PH - floorH);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(MAIN_HALL.door1 - MAIN_HALL.door0, 0.12, L), materials.standard(0xd6d0c4, { roughness: 0.85 }));
    ramp.position.set((MAIN_HALL.door0 + MAIN_HALL.door1) / 2, (floorH + PH) / 2 - 0.06, (za + zb) / 2);
    ramp.rotation.x = Math.atan2(PH - floorH, za - zb);
    ramp.receiveShadow = true;
    root.add(ramp);
  };
  /** Maroon dado band round a building (Central Railway livery). */
  const dado = (bb) => {
    const m = materials.standard(0x7b2e24, { roughness: 0.8 });
    const t = 0.04 / ZS;
    // Along the long walls, stopping at the concourse doorways (forecourt and platform sides)
    const runs = MAIN_HALL && bb === b ? [[bb.x0 - 0.04, MAIN_HALL.door0], [MAIN_HALL.door1, bb.x1 + 0.04]] : [[bb.x0 - 0.04, bb.x1 + 0.04]];
    for (const [u, v] of runs) {
      addBox(u, bb.y0 - t, v, bb.y0, 0.6, 1.1, m, root, false);
      addBox(u, bb.y1, v, bb.y1 + t, 0.6, 1.1, m, root, false);
    }
    addBox(bb.x0 - 0.04, bb.y0, bb.x0, bb.y1, 0.6, 1.1, m, root, false);
    addBox(bb.x1, bb.y0, bb.x1 + 0.04, bb.y1, 0.6, 1.1, m, root, false);
  };

  if (E.style === 'heritage') heritage();
  else if (E.style === 'gateway') gateway();
  else if (E.style === 'halt') halt();
  else porch();

  // ---------------- Devlali: heritage block, verandah, arched porch ----------------
  function heritage() {
    const tileTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#a8442c';
      g.fillRect(0, 0, w, h);
      // Mangalore tiles: overlapping courses, each tile with a ridge and a shadowed lower lip
      for (let row = 0; row < 8; row++) {
        const y = row * 32;
        for (let col = 0; col < 8; col++) {
          const x = col * 32 + (row % 2) * 16;
          const gr = g.createLinearGradient(x, 0, x + 32, 0);
          gr.addColorStop(0, '#8e3522');
          gr.addColorStop(0.5, '#c25a3c');
          gr.addColorStop(1, '#8e3522');
          g.fillStyle = gr;
          g.fillRect(x + 1, y + 1, 30, 28);
          g.fillStyle = 'rgba(40,12,6,0.45)';
          g.fillRect(x + 1, y + 26, 30, 4);
        }
      }
    });
    const tileMat = tiled(tileTex, 1, 1, 0xffffff, { roughness: 0.75 });
    tileMat.map.repeat.set(0.55, 0.55);
    const ridgeMat = materials.standard(0x7a2c1c, { roughness: 0.7 });
    const stoneTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#d8cdb4';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,104,80,0.55)';
      g.lineWidth = 2;
      for (let y = 0; y <= h; y += 32) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
        for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + 32);
          g.stroke();
        }
      }
    });
    const stoneMat = tiled(stoneTex, 1, 1, 0xffffff, { roughness: 0.9, side: THREE.FrontSide });
    const basaltMat = materials.standard(0x5b5650, { roughness: 0.95 });
    const ironMat = materials.standard(0x5a1f1a, { roughness: 0.5, metalness: 0.35 });
    const timberMat = materials.standard(0xefe6d2, { roughness: 0.7 });

    const x0 = b.x0;
    const x1 = b.x1;
    const zA = b.y0 * ZS; // platform side
    const zB = b.y1 * ZS; // circulating-area side
    const o = 0.7;
    const e = b.h + 0.02;
    const zm = (zA + zB) / 2;
    const half = (zB - zA) / 2 + o;
    const r = half * 0.5; // ≈ 27° pitch
    const xr0 = x0 - o + half;
    const xr1 = x1 + o - half;
    // Hipped roof: two long slopes and two hips
    poly([[x0 - o, e, zB + o], [x1 + o, e, zB + o], [xr1, e + r, zm], [xr0, e + r, zm]], tileMat);
    poly([[x1 + o, e, zA - o], [x0 - o, e, zA - o], [xr0, e + r, zm], [xr1, e + r, zm]], tileMat);
    poly([[x0 - o, e, zA - o], [x0 - o, e, zB + o], [xr0, e + r, zm]], tileMat, 2, 1);
    poly([[x1 + o, e, zB + o], [x1 + o, e, zA - o], [xr1, e + r, zm]], tileMat, 2, 1);
    member([xr0, e + r + 0.06, zm], [xr1, e + r + 0.06, zm], 0.22, ridgeMat);
    for (const [xa, xb] of [
      [x0 - o, xr0],
      [x1 + o, xr1],
    ]) {
      for (const zz of [zA - o, zB + o]) member([xa, e + 0.06, zz], [xb, e + r + 0.06, zm], 0.16, ridgeMat);
    }
    // Stone quoins at the corners, dark basalt plinth
    for (const x of [x0, x1]) {
      for (const y of [b.y0, b.y1]) {
        const sx = x === x0 ? 1 : -1;
        const sy = y === b.y0 ? 1 : -1;
        addBox(x - sx * 0.08, y - (sy * 0.08) / ZS, x + sx * 0.75, y + (sy * 0.75) / ZS, 0.6, b.h - 0.35, stoneMat, root);
      }
    }
    addBox(x0 - 0.1, b.y0 - 0.1 / ZS, x1 + 0.1, b.y1 + 0.1 / ZS, 0, 0.62, basaltMat, root, false);

    // Verandah over Platform 1: tiled lean-to on cast-iron columns with brackets, timber valance
    const V = E.verandah;
    if (V) {
      const zE = V.y0 * ZS;
      const hw = verandahWallH(b);
      poly([[V.x0, hw, zA], [V.x1, hw, zA], [V.x1, VERANDAH_EDGE_H, zE], [V.x0, VERANDAH_EDGE_H, zE]], tileMat);
      const valTex = tex(256, 64, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#f1e8d4';
        g.fillRect(0, 0, w, 30);
        // Scalloped lower edge with drop points, as on old station valances
        for (let x = 0; x < w; x += 32) {
          g.beginPath();
          g.moveTo(x, 30);
          g.quadraticCurveTo(x + 16, 62, x + 32, 30);
          g.fill();
        }
        g.fillStyle = '#7b2e24';
        g.fillRect(0, 8, w, 5);
      });
      valTex.wrapS = THREE.RepeatWrapping;
      valTex.repeat.set((V.x1 - V.x0) / 2.2, 1);
      const valMat = materials.standard(0xffffff, { map: valTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
      const val = new THREE.Mesh(new THREE.PlaneGeometry(V.x1 - V.x0, 0.55), valMat);
      val.position.set((V.x0 + V.x1) / 2, VERANDAH_EDGE_H - 0.25, zE - 0.02);
      root.add(val);
      member([V.x0, VERANDAH_EDGE_H + 0.02, zE], [V.x1, VERANDAH_EDGE_H + 0.02, zE], 0.12, timberMat);
      const zc = zE + 0.45;
      const n = Math.max(2, Math.round((V.x1 - V.x0) / 4.5));
      for (let i = 0; i <= n; i++) {
        const x = V.x0 + 0.4 + ((V.x1 - V.x0 - 0.8) * i) / n;
        const top = VERANDAH_EDGE_H + ((hw - VERANDAH_EDGE_H) * (zc - zE)) / (zA - zE) - 0.06;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, top - PH, 10), ironMat);
        col.position.set(x, (top + PH) / 2, zc);
        col.castShadow = true;
        root.add(col);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 0.32), ironMat);
        base.position.set(x, PH + 0.175, zc);
        root.add(base);
        // Curved brackets either side under the beam
        for (const s of [-1, 1]) member([x, top - 0.75, zc], [x + s * 0.7, top - 0.02, zc], 0.04, ironMat);
        member([x, top - 0.6, zc], [x, top - 0.05, zc + 1.1], 0.04, ironMat);
      }
      member([V.x0, VERANDAH_EDGE_H - 0.05, zc], [V.x1, VERANDAH_EDGE_H - 0.05, zc], 0.14, ironMat);
    }

    // Arched stone porch on the circulating area, tiled gable roof, name board over the arches
    const cx = E.x;
    const wP = 10;
    const dP = E.porch * ZS;
    const hp = 5.5;
    const floor = 0.45;
    const zF = zB + dP;
    addBox(cx - wP / 2, b.y1, cx + wP / 2, b.y1 + E.porch, 0, floor, basaltMat, root);
    for (let k = 1; k <= 3; k++) {
      const yk = b.y1 + E.porch + (k * 0.32) / ZS;
      addBox(cx - wP / 2 + 0.6, yk - 0.32 / ZS, cx + wP / 2 - 0.6, yk, 0, floor - (k * floor) / 4, basaltMat, root);
    }
    /** Wall panel with round-arched openings (centres along the panel, width, springing height). */
    const arched = (W, H, holes) => {
      const sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, H), new THREE.Vector2(-W / 2, H)]);
      for (const [c, w, spring] of holes) {
        const hole = new THREE.Path();
        hole.moveTo(c - w / 2, 0.01);
        hole.lineTo(c + w / 2, 0.01);
        hole.lineTo(c + w / 2, spring);
        hole.absarc(c, spring, w / 2, 0, Math.PI, false);
        hole.lineTo(c - w / 2, 0.01);
        sh.holes.push(hole);
      }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false });
      geo.translate(0, 0, -0.3);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35);
      return geo;
    };
    const front = new THREE.Mesh(
      arched(wP, hp - floor, [
        [-3.2, 2.0, 2.2],
        [0, 2.6, 2.4],
        [3.2, 2.0, 2.2],
      ]),
      stoneMat
    );
    front.position.set(cx, floor, zF - 0.3);
    front.castShadow = true;
    root.add(front);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(arched(dP - 0.6, hp - floor, [[0, 2.2, 2.2]]), stoneMat);
      side.rotation.y = Math.PI / 2;
      side.position.set(cx + s * (wP / 2 - 0.3), floor, zB + (dP - 0.6) / 2);
      side.castShadow = true;
      root.add(side);
    }
    // Cornice and the name board above the central arch
    addBox(cx - wP / 2 - 0.15, b.y1 + E.porch - 0.75 / ZS, cx + wP / 2 + 0.15, b.y1 + E.porch + 0.15 / ZS, hp - 0.05, hp + 0.15, timberMat, root, false);
    // Board on the wall band between the arch crowns (≈ 4.2 m) and the cornice
    board(nameMat, 4.2, 1.05, cx, hp - 0.62, zF + 0.04, 0, false);
    // Tiled gable roof over the porch (ridge out from the building), stone pediment at the front
    const rh = hp + 0.15;
    const rr = (wP / 2 + 0.4) * 0.55;
    const zR = zF + 0.4;
    poly([[cx - wP / 2 - 0.4, rh, zB], [cx, rh + rr, zB], [cx, rh + rr, zR], [cx - wP / 2 - 0.4, rh, zR]], tileMat, 2, 1);
    poly([[cx + wP / 2 + 0.4, rh, zR], [cx, rh + rr, zR], [cx, rh + rr, zB], [cx + wP / 2 + 0.4, rh, zB]], tileMat, 2, 1);
    poly([[cx - wP / 2, rh, zF - 0.02], [cx + wP / 2, rh, zF - 0.02], [cx, rh + rr - 0.15, zF - 0.02]], stoneMat, 0, 1);
    member([cx, rh + rr + 0.05, zB], [cx, rh + rr + 0.05, zR], 0.2, ridgeMat);
    concourseRamp(floor);
    labels.add('Main Entrance', cx, b.y1 + E.porch + 10, 8.5, 'lb', ['STN', 'ENT1']);
  }

  // ---------------- Odha: booking office and the entry gate onto Platform 1 ----------------
  function gateway() {
    const cream = materials.standard(0xeee4c8, { roughness: 0.85 });
    const maroon = materials.standard(0x7b2e24, { roughness: 0.8 });
    const rcc = materials.standard(0xd9d4c8, { roughness: 0.9 });
    const rail = materials.standard(0x2f3b45, { roughness: 0.5, metalness: 0.4 });
    const step = materials.standard(0xc9c6c0, { roughness: 0.9 });
    dado(b);
    // RCC canopy over the booking window on the forecourt end, window grille and the sign above
    const ym = (b.y0 + b.y1) / 2;
    addBox(b.x1, ym - 2.4 / ZS, b.x1 + 1.4, ym + 2.4 / ZS, 2.85, 3.0, rcc, root);
    addBox(b.x1, ym - 0.9 / ZS, b.x1 + 0.06, ym + 0.9 / ZS, 1.0, 2.1, materials.standard(0x2b2f36, { roughness: 0.5 }), root, false);
    for (let k = -4; k <= 4; k++) addBox(b.x1 + 0.06, ym + (k * 0.2) / ZS - 0.02 / ZS, b.x1 + 0.09, ym + (k * 0.2) / ZS + 0.02 / ZS, 1.0, 2.1, rail, root, false);
    board(signMat('तिकीट घर', 'BOOKING OFFICE'), 2.6, 0.82, b.x1 + 0.05, 3.55, ym * ZS, Math.PI / 2, false);

    // Entry gate: two pillars on the forecourt edge of the platform, beam and name board over the opening
    const [g0, g1] = E.gate;
    const top = pf1.y1;
    const yp = top + 1.0 / ZS;
    const pillarH = PH + 4.6;
    for (const x of [g0 - 0.45, g1 + 0.45]) {
      addBox(x - 0.35, yp - 0.35 / ZS, x + 0.35, yp + 0.35 / ZS, 0, pillarH, cream, root);
      addBox(x - 0.38, yp - 0.38 / ZS, x + 0.38, yp + 0.38 / ZS, 0, 0.9, maroon, root, false);
      addBox(x - 0.42, yp - 0.42 / ZS, x + 0.42, yp + 0.42 / ZS, pillarH, pillarH + 0.18, maroon, root, false);
    }
    addBox(g0 - 0.8, yp - 0.25 / ZS, g1 + 0.8, yp + 0.25 / ZS, pillarH - 0.7, pillarH - 0.1, cream, root);
    board(nameMat, g1 - g0 + 1.2, 1.45, (g0 + g1) / 2, pillarH + 0.95, yp * ZS + 0.12, 0, true);
    // Steps from the forecourt up to the platform, the full gate width
    const n = 6;
    for (let k = 1; k <= n; k++) {
      const yk = top + ((n - k + 1) * 0.32) / ZS;
      addBox(g0, top, g1, yk, 0, (PH * k) / n, step, root);
    }
    // Railing along the platform's back, either side of the gate and clear of the building
    const runs = [
      [pf1.x0 + 1, b.x0 - 0.5],
      [b.x1 + 0.5, g0 - 0.8],
      [g1 + 0.8, pf1.x1 - 1],
    ];
    const yr = top - 0.15 / ZS;
    for (const [a, c] of runs) {
      if (c - a < 1) continue;
      for (let x = a; x <= c; x += 2.5) addBox(x - 0.04, yr - 0.04 / ZS, x + 0.04, yr + 0.04 / ZS, PH, PH + 1.1, rail, root, false);
      for (const h of [PH + 0.55, PH + 1.05]) addBox(a, yr - 0.03 / ZS, c, yr + 0.03 / ZS, h, h + 0.06, rail, root, false);
    }
    labels.add('Entry gate · Platform 1', (g0 + g1) / 2, top + 14, 7.5, 'lb', ['STN', 'ENT1']);
  }

  // ---------------- Kherwadi: lean-to canopy at the booking window, name board in the forecourt ----------------
  function halt() {
    const blue = tiled(materials.tex.blueSheet(), 3, 1, 0xffffff, { metalness: 0.22, roughness: 0.42 });
    const maroon = materials.standard(0x7b2e24, { roughness: 0.75 });
    const post = materials.standard(0x2a3442, { metalness: 0.5, roughness: 0.5 });
    dado(b);
    const s = E.end === 'x0' ? -1 : 1;
    const xw = E.end === 'x0' ? b.x0 : b.x1;
    const xo = xw + s * 3.6;
    const za = b.y0 * ZS + 0.4;
    const zb = b.y1 * ZS - 0.4;
    const hw = 3.55;
    const he = 3.05;
    poly([[xw, hw, za], [xw, hw, zb], [xo, he, zb], [xo, he, za]], blue, 0, 2);
    member([xo, he - 0.08, za], [xo, he - 0.08, zb], 0.16, maroon);
    for (const z of [za + 0.25, zb - 0.25]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, he - 0.1, 8), post);
      p.position.set(xo - s * 0.2, (he - 0.1) / 2, z);
      p.castShadow = true;
      root.add(p);
    }
    // Booking window with grille, sign above it on the end wall
    const zm = (za + zb) / 2;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), materials.standard(0x2b2f36, { roughness: 0.5 }));
    win.rotation.y = s * (Math.PI / 2);
    win.position.set(xw + s * 0.03, 1.6, zm);
    root.add(win);
    board(signMat('तिकीट', 'TICKETS'), 1.9, 0.6, xw + s * 0.04, 2.6, zm, s * (Math.PI / 2), false);
    // Station name board on two posts in the forecourt, facing the lane
    const fx = xw + s * 13;
    const fz = (b.y1 + 14) * ZS;
    board(nameMat, 4.6, 1.55, fx, 2.6, fz, 0, true);
    for (const dx of [-1.9, 1.9]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.35, 0.12), post);
      p.position.set(fx + dx, 1.675, fz - 0.06);
      p.castShadow = true;
      root.add(p);
    }
    labels.add('Booking window · entry', xo, (b.y0 + b.y1) / 2, 6.5, 'lb', ['STN', 'ENT1']);
  }

  // ---------------- Kasbe Sukene: sheet gable roof, blue gable porch ----------------
  function porch() {
    const grey = tiled(materials.tex.corrugated(), 4, 1, 0xb6bcc2, { metalness: 0.35, roughness: 0.52 });
    const blue = tiled(materials.tex.blueSheet(), 3, 1, 0xffffff, { metalness: 0.22, roughness: 0.42 });
    const maroon = materials.standard(0x7a2420, { metalness: 0.2, roughness: 0.6 });
    const wall = materials.standard(0xeee4c8, { roughness: 0.85, side: THREE.DoubleSide });
    const colMat = materials.standard(0x9aa3ad, { metalness: 0.55, roughness: 0.42 });
    const band = materials.standard(0xf2c230, { roughness: 0.6 });
    dado(b);
    // Gable roof over the building: ridge along the platform, cream gable ends, maroon barge boards
    const o = 0.6;
    const zA = b.y0 * ZS - o;
    const zB = b.y1 * ZS + o;
    const zm = (zA + zB) / 2;
    const e = b.h + 0.02;
    const r = ((zB - zA) / 2) * 0.33;
    poly([[b.x0 - o, e, zB], [b.x1 + o, e, zB], [b.x1 + o, e + r, zm], [b.x0 - o, e + r, zm]], grey);
    poly([[b.x1 + o, e, zA], [b.x0 - o, e, zA], [b.x0 - o, e + r, zm], [b.x1 + o, e + r, zm]], grey);
    for (const x of [b.x0 - 0.02, b.x1 + 0.02]) {
      poly([[x, e - 0.02, b.y0 * ZS], [x, e - 0.02, b.y1 * ZS], [x, e + r - 0.2, zm]], wall, 2, 1);
      for (const zz of [zA, zB]) member([x - (x < b.x1 ? o : -o), e, zz], [x - (x < b.x1 ? o : -o), e + r, zm], 0.12, maroon);
    }
    member([b.x0 - o, e + r + 0.05, zm], [b.x1 + o, e + r + 0.05, zm], 0.16, maroon);

    // Gable porch over the entrance: blue sheet on four columns, name board in the gable
    const cx = E.x;
    const wP = 9;
    const dP = 4.5;
    const zW = b.y1 * ZS;
    const zF = zW + dP;
    const eave = 4.3;
    const rr = (wP / 2 + 0.3) * 0.42;
    for (const x of [cx - wP / 2 + 0.3, cx + wP / 2 - 0.3]) {
      for (const z of [zW + 0.4, zF - 0.3]) {
        addBox(x - 0.15, z / ZS - 0.15 / ZS, x + 0.15, z / ZS + 0.15 / ZS, 0.05, eave, colMat, root);
        addBox(x - 0.16, z / ZS - 0.16 / ZS, x + 0.16, z / ZS + 0.16 / ZS, 0.05, 0.95, band, root, false);
      }
      member([x, eave - 0.1, zW + 0.2], [x, eave - 0.1, zF], 0.18, colMat);
    }
    poly([[cx - wP / 2 - 0.3, eave, zW], [cx, eave + rr, zW], [cx, eave + rr, zF + 0.3], [cx - wP / 2 - 0.3, eave, zF + 0.3]], blue, 2, 1);
    poly([[cx + wP / 2 + 0.3, eave, zF + 0.3], [cx, eave + rr, zF + 0.3], [cx, eave + rr, zW], [cx + wP / 2 + 0.3, eave, zW]], blue, 2, 1);
    poly([[cx - wP / 2, eave - 0.05, zF + 0.28], [cx + wP / 2, eave - 0.05, zF + 0.28], [cx, eave + rr - 0.12, zF + 0.28]], blue, 0, 1);
    for (const s of [-1, 1]) member([cx + s * (wP / 2 + 0.3), eave, zF + 0.32], [cx, eave + rr + 0.02, zF + 0.32], 0.14, maroon);
    member([cx - wP / 2 - 0.3, eave - 0.06, zF + 0.32], [cx + wP / 2 + 0.3, eave - 0.06, zF + 0.32], 0.14, maroon);
    board(nameMat, 4.4, 1.45, cx, eave + 0.62, zF + 0.32, 0, true);
    concourseRamp(0.05);
    labels.add('Main Entrance', cx, b.y1 + 22, 8, 'lb', ['STN', 'ENT1']);
  }
}
