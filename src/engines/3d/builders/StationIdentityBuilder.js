import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BAND, cy, LANE } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { BOARD } from '../../../data/station.js';
import { PLAN } from '../../../domain/plan.js';
import { GATES } from '../../../data/gates.js';
import { PLATS } from '../../../data/site.js';
import { SAFETY_LINE_M, TRACK_FACES } from '../../../data/platformEdges.js';
import { MAIN_HALL, POST_PF1, RPF_PF1, shelterSegments, WASHROOM_PF1 } from '../../../data/structures.js';
import { addBox, PH, ROOF, shelterProfile, toXZ, ZS } from './helpers3d.js';
import { underSteel } from './roofKit.js';
import { buildEntrance } from './EntranceBuilder.js';

/**
 * Nashik Road station identity, replicated from site photographs supplied by the user:
 * - main entrance on the Main Station Building: stone-clad frontispiece with grilled window row and
 *   CR emblem, vaulted navy canopy lettered "मध्य रेल · CENTRAL RAILWAY / नासिक रोड NASIK ROAD",
 *   rooftop board "नाशिक रोड नासिक रोड NASIK ROAD", Indian Railways roundel and Central Railway board
 * - platform-end RCC station-name boards: yellow board on two yellow RCC posts, Marathi / Hindi / English
 * - yellow station name boards (black text, three languages) on shelter columns, on a granite plinth
 * - yellow name boards hung from the shelter eaves on the track side
 * - RPF post and India Post Transit Mail Office on Platform 1 (Devlali end); the SSE / signal /
 *   relay offices stay outside the platform, towards the yards
 * - MSRTC Nashik Road bus stand across Station Road, opposite the main entrance
 * All texts are as photographed. Positions of these additions are visual placements (not surveyed).
 */

const DEV = '"Noto Sans Devanagari", "Mangal", "Nirmala UI", sans-serif';
const LAT = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

const NK = BOARD.id === 'nashik';
/** Main entrance on the Main Station Building (x −59…32), forecourt face at plan y 330. */
const ENTRY = { x0: -30, x1: 4, face: 330 };
/** Post office footprint (plan) and bus stand footprint (plan). */
const POST = POST_PF1;
const RPF = RPF_PF1;
const BUS = { x0: -45, x1: 15, y0: 472, y1: 492, apron: 458 };

/** Arc helper: top edge height over x for a segmental arch between x0 and x1. */
function arc(x0, x1, yEnd, rise) {
  const c = x1 - x0;
  const R = (c * c) / 4 + rise * rise;
  const r = R / (2 * rise);
  const cx = (x0 + x1) / 2;
  const yc = yEnd + rise - r;
  return (x) => yc + Math.sqrt(Math.max(0, r * r - (x - cx) * (x - cx)));
}

/** Ribbon geometry from two edges sampled along x: `edge(u)` → [[x, y, z], [x, y, z]]. */
function ribbon(n, edge) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const [a, b] = edge(u);
    pos.push(...a, ...b);
    uv.push(u, 1, u, 0);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: any, labels: any }} deps
 */
/**
 * Plan x of the station name boards standing at the shelter columns of a shelter segment (every
 * fourth column, starting with the second), so hung boards elsewhere can keep clear of them.
 * @param {{ x0: number, x1: number }} seg
 * @returns {number[]}
 */
export function columnBoardXs(seg) {
  const out = [];
  for (let x = seg.x0 + 4, k = 0; x <= seg.x1 - 3; x += 15, k++) if (k % 4 === 1) out.push(x);
  return out;
}

/**
 * RCC station-name board at a platform end (as photographed at Nashik Road): two square RCC posts
 * and a board between them, standing across the platform so the name faces along the track (read by
 * the crew and passengers of an arriving train, and by people walking along the platform). Sizes: ENGINEERING REFERENCE REQUIRED – NOT
 * VERIFIED (Railway Board signage guidelines not obtained); taken from the photograph.
 */
export const NAME_BOARD = Object.freeze({ boardW: 3.9, boardH: 1.25, boardT: 0.14, boardBottom: 1.75, postW: 0.3, postGap: 4.2, postTop: 3.25 }); // board spans between the posts (postGap = boardW + postW)
/** Half length of an end name board along the platform (m): its post thickness, with margin. */
const CANOPY_HALF = NAME_BOARD.postW / 2 + 0.1;
/** Width of an end name board across the platform (m), posts included. */
export const NAME_BOARD_ACROSS = NAME_BOARD.postGap + NAME_BOARD.postW;
/** Clear space between a name board's track-side post and the platform edge (m): behind the yellow line. */
const BOARD_EDGE_CLEAR_M = SAFETY_LINE_M + 0.5;
/** Shelter column line of each platform band (as walkSpace): the walk along the shelters. */
const COLUMN_LINE = { PF4: LANE.cam4, ISL: LANE.ofc23, PF1: LANE.cam1 };
/** Clear space kept between an end name board and any camera or JB (m). */
const CANOPY_CLEAR_M = 2;

/** Footprints (plan x m, plan y) of the FOB stairs, escalators and lifts on the platforms. */
function fobFootprints() {
  const out = [];
  for (const f of FOBS) {
    const x0 = f.x - 4;
    const x1 = f.x + 4;
    out.push([x0, x1, f.top, f.bot]);
    for (const c of f.connectors) {
      if (c.band === 'END' || c.kind === 'slope' || !BAND[c.band]) continue;
      if (c.kind === 'stair' || c.kind === 'framp') {
        const xs = c.side > 0 ? x1 : x0;
        const xe = xs + c.side * (c.kind === 'framp' ? 24 : c.length || (c.side > 0 ? 20 : 24));
        const [a0, a1] = c.kind === 'stair' && c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
        out.push([Math.min(xs, xe) - 3, Math.max(xs, xe) + 3, a0, a1]);
      } else if (c.kind === 'esc') out.push([x1, x1 + 32.2, c.y0, c.y1]);
      else if (c.kind === 'lift') {
        const lx = c.side > 0 ? x1 : x0 - 8;
        out.push([lx - 1, lx + 9, cy(c.band) - 5, cy(c.band) + 5]);
      }
    }
  }
  return out;
}

/**
 * Keep an end name board clear of the CCTV equipment, as a field team would query it otherwise (a
 * board against a camera pole, or blocking a platform-end PTZ's view along the platform). Where a
 * camera or JB stands within CANOPY_CLEAR_M of the board, the board moves along the platform in
 * 1 m steps, inward first, up to 6 m, to a place clear of the equipment, the shelters, the FOB
 * stairs / escalators / lifts and the end ramps. Surveyed cameras never move.
 * @param {[number, number, number]} c board [x, y, depth across the platform]
 * @returns {[number, number, number] | null}
 */
function clearOfEquipment([x, y, w]) {
  const things = [...PLAN.points, ...PLAN.jbs];
  const clash = (cx) => things.some((t) => Math.abs(t.x - cx) < CANOPY_HALF + CANOPY_CLEAR_M && Math.abs(t.y - y) * ZS < w / 2 + CANOPY_CLEAR_M);
  if (!clash(x)) return [x, y, w];
  const p = PLATS.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
  if (!p) return [x, y, w];
  const band = p.z === 'PF23' ? 'ISL' : p.z;
  const segs = shelterSegments().filter((g) => g.band === band);
  const fob = fobFootprints();
  const ok = (cx) =>
    cx - CANOPY_HALF >= p.x0 + 7.5 &&
    cx + CANOPY_HALF <= p.x1 - 7.5 &&
    !clash(cx) &&
    !segs.some((g) => cx + CANOPY_HALF > g.x0 - 1 && cx - CANOPY_HALF < g.x1 + 1) &&
    !fob.some(([a, b, c, d]) => cx + CANOPY_HALF > a - 1 && cx - CANOPY_HALF < b + 1 && y + w / 2 / ZS > c && y - w / 2 / ZS < d) &&
    !(p.z === 'PF1' && [WASHROOM_PF1, RPF_PF1, POST_PF1].some((b) => b && cx + CANOPY_HALF > b.x0 - 1 && cx - CANOPY_HALF < b.x1 + 1));
  const inward = x - p.x0 < p.x1 - x ? 1 : -1;
  for (let k = 1; k <= 6; k++) for (const s of [inward, -inward]) if (ok(x + s * k)) return [x + s * k, y, w];
  // No room clear of the equipment, the stairs and the ramp: no board at that end
  return null;
}

/**
 * RCC station-name boards at both ends of every passenger platform (plan x m, plan y, width across
 * the platform m): on the platform's middle line, just past the 1 in 6 end ramp, across the
 * platform facing along the track, clear of the CCTV equipment, the FOB stairs / lifts / escalators, the shelters and the
 * PF-1 buildings. (Replaces the platform-end canopies, which the stations do not have.) Shared
 * with the crowd's walk space, which keeps people off the posts.
 */
export function endCanopies() {
  return PLATS.filter((p) => !p.ext && p.z !== 'PCL')
    .flatMap((p) => {
      // As near the platform's middle line as allows: the track-side post behind the yellow line,
      // the back post off the platform's back edge, and neither post on the shelter column line
      // (people walk along it, and pass under the board between the posts)
      const faces = (TRACK_FACES[p.z] ?? []).map((k) => p[k]);
      const backs = [p.y0, p.y1].filter((f) => !faces.includes(f));
      const colY = COLUMN_LINE[p.z === 'PF23' ? 'ISL' : p.z];
      const postYs = (y) => [y - NAME_BOARD.postGap / 2 / ZS, y + NAME_BOARD.postGap / 2 / ZS];
      const fits = (y) =>
        faces.every((f) => Math.abs(y - f) * ZS - NAME_BOARD_ACROSS / 2 >= BOARD_EDGE_CLEAR_M) &&
        backs.every((f) => Math.abs(y - f) * ZS - NAME_BOARD_ACROSS / 2 >= 0.5) &&
        (colY == null || colY < p.y0 || colY > p.y1 || postYs(y).every((q) => Math.abs(q - colY) * ZS >= 1.2));
      const mid = (p.y0 + p.y1) / 2;
      let y = mid;
      for (let k = 0; k <= 120; k++) {
        const c = [mid + (k * 0.1) / ZS, mid - (k * 0.1) / ZS].find(fits);
        if (c != null) {
          y = c;
          break;
        }
      }
      return [
        [p.x0 + 10, y, NAME_BOARD_ACROSS],
        [p.x1 - 10, y, NAME_BOARD_ACROSS],
      ];
    })
    .map(clearOfEquipment)
    .filter(Boolean);
}

export function buildStationIdentity({ groups, materials, labels }) {
  const root = groups.struct;
  const tex = (w, h, draw) => materials.canvasTexture(w, h, draw);
  const mat = (map, opts = {}) => materials.standard(0xffffff, { map, roughness: 0.75, ...opts });
  /** Double-sided board: two planes back to back so the lettering reads from both sides. */
  const board = (m, w, h, x, y, z, rotY = 0, both = true) => {
    const g = new THREE.Group();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    front.position.z = 0.02;
    g.add(front);
    if (both) {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      back.rotation.y = Math.PI;
      back.position.z = -0.02;
      g.add(back);
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    root.add(g);
    return g;
  };
  const steel = materials.standard(0xb8bec6, { metalness: 0.6, roughness: 0.4 });
  const dark = materials.standard(0x1f2937, { roughness: 0.6 });

  // Main entrance: Nashik Road's as photographed; the other stations' own (EntranceBuilder.js)
  if (NK) {
    // ---------------- Main entrance ----------------
    const fx0 = ENTRY.x0;
    const fx1 = ENTRY.x1;
    const W = fx1 - fx0;
    const zFace = ENTRY.face * ZS;
    const stoneTex = tex(1024, 400, (g, w, h) => {
      g.fillStyle = '#dcdcd6';
      g.fillRect(0, 0, w, h);
      const r = (s) => ((Math.sin(s * 12.9898) * 43758.5453) % 1 + 1) % 1;
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(120,120,112,${0.05 + r(i) * 0.08})`;
        g.fillRect(r(i + 1) * w, r(i + 2) * h, 2 + r(i + 3) * 18, 1 + r(i + 4) * 6);
      }
      g.strokeStyle = 'rgba(150,150,142,0.55)';
      g.lineWidth = 2;
      for (let y = 40; y < h; y += 46) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      // Vertical joints between the cladding slabs (staggered course by course)
      for (let y = 40, row = 0; y < h; y += 46, row++) {
        for (let x = row % 2 ? 60 : 0; x < w; x += 120) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, Math.min(h, y + 46));
          g.stroke();
        }
      }
      // CR emblem
      g.strokeStyle = '#b9bab3';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(w / 2, h * 0.08 + 6, 26, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#b9bab3';
      g.font = `bold 30px ${LAT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('CR', w / 2, h * 0.08 + 7);
    });
    // Joints read as real grooves in the stone (relief from the cladding drawing itself)
    const stoneMat = mat(stoneTex, { roughness: 0.85, bumpMap: stoneTex, bumpScale: 1.6 });
    const frontH = 13.5;
    // Frontispiece proud of the facade, with the window row and emblem; two fins carry the rooftop board
    // Open doorway (MAIN_HALL.door0…door1) into the concourse: piers either side, the block above it
    const frontMat = materials.standard(0xd9d9d3, { roughness: 0.9 });
    const fy0 = ENTRY.face - 1.5 / ZS;
    const fy1 = ENTRY.face + 0.6 / ZS;
    for (const [a, c, h0, h1] of [
      [fx0, MAIN_HALL.door0, 0, frontH],
      [MAIN_HALL.door1, fx1, 0, frontH],
      [MAIN_HALL.door0, MAIN_HALL.door1, MAIN_HALL.doorH + 0.2, frontH],
    ]) {
      addBox(a, fy0, c, fy1, h0, h1, frontMat, root).castShadow = true;
    }
    const faceTex = new THREE.Mesh(new THREE.PlaneGeometry(W, frontH - 5.4), stoneMat);
    faceTex.position.set((fx0 + fx1) / 2, 5.4 + (frontH - 5.4) / 2, zFace + 0.62);
    root.add(faceTex);

    // Grilled window row (photo: nine square windows above the canopy), built in 3D where the
    // drawing had them: raised frame, sill, dark reflective glass and a square steel grille
    const cladTop = frontH;
    const cladH = frontH - 5.4;
    const winW = (50 / 1024) * W;
    const winH = (62 / 400) * cladH;
    const winTopY = cladTop - (80 / 400) * cladH;
    const zWin = zFace + 0.62;
    const frameMat = materials.standard(0xe9e9e4, { roughness: 0.7 });
    const glassMat = materials.physical(0x2b333c, { roughness: 0.12, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.15 });
    const grilleMat = materials.standard(0x8f969d, { metalness: 0.7, roughness: 0.38 });
    const bars = [];
    for (let i = 0; i < 9; i++) {
      const cxw = fx0 + ((120 + i * 92 + 25) / 1024) * W;
      const cyw = winTopY - winH / 2;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glassMat);
      glass.position.set(cxw, cyw, zWin + 0.012);
      root.add(glass);
      const fw = 0.12;
      for (const [w, h, dx, dy] of [
        [winW + 2 * fw, fw, 0, winH / 2 + fw / 2],
        [winW + 2 * fw, fw, 0, -winH / 2 - fw / 2],
        [fw, winH, -winW / 2 - fw / 2, 0],
        [fw, winH, winW / 2 + fw / 2, 0],
      ]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), frameMat);
        f.position.set(cxw + dx, cyw + dy, zWin + 0.07);
        f.castShadow = true;
        root.add(f);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.5, 0.07, 0.3), frameMat);
      sill.position.set(cxw, cyw - winH / 2 - fw - 0.035, zWin + 0.15);
      sill.castShadow = true;
      root.add(sill);
      // Square grille, as photographed: bars every ≈ 0.27 m both ways
      const nx = Math.max(2, Math.round(winW / 0.27));
      const ny = Math.max(2, Math.round(winH / 0.27));
      for (let k = 1; k < nx; k++) bars.push([cxw - winW / 2 + (winW * k) / nx, cyw, 0.025, winH]);
      for (let k = 1; k < ny; k++) bars.push([cxw, cyw - winH / 2 + (winH * k) / ny, winW, 0.025]);
    }
    const barIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.03), grilleMat, bars.length);
    const bm = new THREE.Matrix4();
    bars.forEach(([x, y, w, h], i) => barIM.setMatrixAt(i, bm.compose(new THREE.Vector3(x, y, zWin + 0.06), new THREE.Quaternion(), new THREE.Vector3(w, h, 1))));
    root.add(barIM);
    // Coping along the top of the frontispiece
    addBox(fx0 - 0.15, fy0 - 0.15 / ZS, fx1 + 0.15, fy1 + 0.15 / ZS, frontH, frontH + 0.18, frameMat, root).castShadow = true;
    // Stone surround framing the doorway into the concourse
    const surround = materials.standard(0xcfcfc8, { roughness: 0.8 });
    for (const [a, c, h0, h1] of [
      [MAIN_HALL.door0 - 0.45, MAIN_HALL.door0, 0, MAIN_HALL.doorH + 0.45],
      [MAIN_HALL.door1, MAIN_HALL.door1 + 0.45, 0, MAIN_HALL.doorH + 0.45],
      [MAIN_HALL.door0 - 0.45, MAIN_HALL.door1 + 0.45, MAIN_HALL.doorH, MAIN_HALL.doorH + 0.45],
    ]) {
      addBox(a, fy1, c, fy1 + 0.18 / ZS, h0, h1, surround, root).castShadow = true;
    }

    for (const x of [fx0 + 9, fx1 - 9]) addBox(x - 0.7, ENTRY.face - 1.2 / ZS, x + 0.7, ENTRY.face + 1.4 / ZS, 0, frontH + 2.4, materials.standard(0xe2e2dc, { roughness: 0.9 }), root);
    // Doorway soffit and reveals, and steps up from the frontage to Platform 1 at the platform doorway
    addBox(MAIN_HALL.door0, fy0, MAIN_HALL.door1, fy1, MAIN_HALL.doorH, MAIN_HALL.doorH + 0.2, materials.standard(0x5b4a3f, { roughness: 0.7 }), root, false);
    const stepMat = materials.standard(0xc9c6c0, { roughness: 0.9 });
    const nSteps = 7;
    for (let k = 1; k <= nSteps; k++) {
      // Step k: top at frontage level + k risers, running from the platform edge (y 270) out to y_k
      const yk = 279 - ((k - 1) * 8) / nSteps;
      addBox(MAIN_HALL.door0, 270, MAIN_HALL.door1, yk, 0, 0.07 + ((PH - 0.07) * k) / nSteps, stepMat, root);
    }

    // Rooftop name board: white with blue lettering
    const roofBoard = tex(2048, 180, (g, w, h) => {
      g.fillStyle = '#f4f6f8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f4fa3';
      g.textBaseline = 'middle';
      g.font = `bold 122px ${DEV}`;
      g.textAlign = 'left';
      g.fillText(BOARD.pair, 40, h / 2 + 6, w * 0.56);
      g.font = `800 118px ${LAT}`;
      g.textAlign = 'right';
      g.fillText(BOARD.en, w - 40, h / 2 + 4, w * 0.38);
    });
    board(mat(roofBoard), W - 4, 2.3, (fx0 + fx1) / 2, frontH + 1.3, zFace + 1.45, 0, false);
    // Indian Railways roundel and Central Railway board above it
    const roundel = tex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#c62828';
      g.beginPath();
      g.arc(w / 2, h / 2, 124, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e9d7b0';
      g.beginPath();
      g.arc(w / 2, h / 2, 80, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `bold 22px ${LAT}`;
      g.textAlign = 'center';
      g.fillText('INDIAN RAILWAYS', w / 2, 40);
      g.font = `bold 22px ${DEV}`;
      g.fillText('भारतीय रेल', w / 2, 232);
      // Locomotive front in the centre of the roundel
      g.fillStyle = '#7a5a2a';
      g.fillRect(w / 2 - 34, h / 2 - 30, 68, 50);
      g.fillStyle = '#e9d7b0';
      g.fillRect(w / 2 - 24, h / 2 - 22, 48, 18);
      g.fillStyle = '#7a5a2a';
      for (const dx of [-22, 22]) {
        g.beginPath();
        g.arc(w / 2 + dx, h / 2 + 30, 11, 0, Math.PI * 2);
        g.fill();
      }
    });
    board(materials.standard(0xffffff, { map: roundel, transparent: true, alphaTest: 0.4 }), 3.2, 3.2, (fx0 + fx1) / 2 - 3, frontH + 4.3, zFace + 1.42, 0, false);
    const crBoard = tex(256, 128, (g, w, h) => {
      g.fillStyle = '#1f4fa3';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.font = `bold 26px ${DEV}`;
      g.fillText('मध्य रेल्वे', w / 2, 38);
      g.fillText('मध्य रेल', w / 2, 70);
      g.font = `bold 20px ${LAT}`;
      g.fillText('CENTRAL RAILWAY', w / 2, 104);
    });
    board(mat(crBoard), 4.2, 2.1, (fx0 + fx1) / 2 + 1.2, frontH + 3.7, zFace + 1.42, 0, false);
    for (const x of [(fx0 + fx1) / 2 - 3, (fx0 + fx1) / 2 + 1.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), steel);
      post.position.set(x, frontH + 2.6, zFace + 1.35);
      root.add(post);
    }

    // Vaulted canopy: segmental arch across the entrance, navy lettered fascia, dark soffit
    const cx0 = fx0 - 1.5;
    const cx1 = fx1 + 1.5;
    const top = arc(cx0, cx1, 6.2, 1.6);
    const zOut = zFace + 7.4;
    const fasciaTex = tex(2048, 256, (g, w, h) => {
      g.fillStyle = '#16233a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0d1626';
      g.fillRect(0, 0, w, 18);
      g.fillStyle = '#e8c35a';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = `bold 64px ${DEV}`;
      g.fillText('मध्य रेल', w / 2 - 260, 92);
      g.font = `800 60px ${LAT}`;
      g.fillText('CENTRAL RAILWAY', w / 2 + 300, 92);
      g.beginPath();
      g.arc(w / 2 + 10, 90, 30, 0, Math.PI * 2);
      g.fillStyle = '#c9a65a';
      g.fill();
      g.fillStyle = '#e8c35a';
      g.font = `bold 72px ${DEV}`;
      g.fillText(BOARD.hi, w / 2 - 260, 190, 480);
      g.font = `800 68px ${LAT}`;
      g.fillText(BOARD.en, w / 2 + 300, 190, 560);
    });
    const band = 2.5;
    const fascia = new THREE.Mesh(
      ribbon(40, (u) => {
        const x = cx0 + (cx1 - cx0) * u;
        return [
          [x, top(x), zOut],
          [x, top(x) - band, zOut],
        ];
      }),
      materials.standard(0xffffff, { map: fasciaTex, roughness: 0.55, side: THREE.DoubleSide })
    );
    fascia.castShadow = true;
    root.add(fascia);
    // The fascia is a deep curved beam: back face, underside and top closed, gold edge trims
    const fasciaD = 0.42;
    const navy = materials.standard(0x16233a, { roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });
    const gold = materials.standard(0xc9a65a, { roughness: 0.35, metalness: 0.75, side: THREE.DoubleSide });
    const along = (yOf, z0, z1, m) => {
      const g = new THREE.Mesh(
        ribbon(40, (u) => {
          const x = cx0 + (cx1 - cx0) * u;
          return [
            [x, yOf(x), z0],
            [x, yOf(x), z1],
          ];
        }),
        m
      );
      g.castShadow = true;
      root.add(g);
    };
    const facing = (y0f, y1f, z, m) => {
      const g = new THREE.Mesh(
        ribbon(40, (u) => {
          const x = cx0 + (cx1 - cx0) * u;
          return [
            [x, y0f(x), z],
            [x, y1f(x), z],
          ];
        }),
        m
      );
      root.add(g);
    };
    facing((x) => top(x), (x) => top(x) - band, zOut - fasciaD, navy);
    along((x) => top(x) - band, zOut - fasciaD, zOut, navy);
    along((x) => top(x), zOut - fasciaD, zOut, navy);
    facing((x) => top(x) - band + 0.12, (x) => top(x) - band, zOut + 0.006, gold);
    facing((x) => top(x), (x) => top(x) - 0.08, zOut + 0.006, gold);
    // Arched steel rafters and recessed downlights under the vault
    const rafterMat = materials.standard(0x2a3140, { metalness: 0.55, roughness: 0.45 });
    const lampMat = materials.standard(0xffffff, { emissive: 0xfff4dd, emissiveIntensity: 1.6, roughness: 0.3 });
    for (let x = cx0 + 1.4; x < cx1 - 1; x += 2.8) {
      const y = top(x) - 0.2;
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, zOut - fasciaD - zFace - 0.7), rafterMat);
      r.position.set(x, y, (zFace + 0.65 + zOut - fasciaD) / 2);
      r.castShadow = true;
      root.add(r);
      const lx = x + 1.4;
      if (lx < cx1 - 1) {
        for (const zz of [zFace + 2.6, zFace + 5.2]) {
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16), lampMat);
          lamp.position.set(lx, top(lx) - 0.04, zz);
          root.add(lamp);
        }
      }
    }
    const vault = new THREE.Mesh(
      ribbon(40, (u) => {
        const x = cx0 + (cx1 - cx0) * u;
        return [
          [x, top(x) + 0.05, zFace + 0.6],
          [x, top(x) + 0.05, zOut + 0.3],
        ];
      }),
      materials.standard(0x3b4352, { metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide })
    );
    vault.castShadow = true;
    root.add(vault);
    // Soffit and the patterned maroon / black entrance columns
    const colTex = tex(64, 256, (g, w, h) => {
      g.fillStyle = '#7b2a22';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#111111';
      for (let y = 0; y < h; y += 64) {
        g.beginPath();
        g.moveTo(w / 2, y + 6);
        g.lineTo(w - 8, y + 32);
        g.lineTo(w / 2, y + 58);
        g.lineTo(8, y + 32);
        g.closePath();
        g.fill();
      }
    });
    const colMat = mat(colTex, { roughness: 0.6 });
    const nCol = 6;
    const granite = materials.standard(0x2b2b2e, { roughness: 0.32, metalness: 0.05 });
    const capMat = materials.standard(0x1b1f27, { roughness: 0.45, metalness: 0.4 });
    for (let i = 0; i < nCol; i++) {
      const x = cx0 + 1.2 + ((cx1 - cx0 - 2.4) * i) / (nCol - 1);
      const h = top(x) - band;
      const zc = zOut - 0.5;
      // Patterned shaft with softened arrises, on a polished granite plinth, under a steel cap
      const plinthH = 0.9;
      const shaftH = h - plinthH - 0.3;
      const c = new THREE.Mesh(new RoundedBoxGeometry(0.75, shaftH, 0.75, 2, 0.05), colMat);
      c.position.set(x, plinthH + shaftH / 2, zc);
      c.castShadow = true;
      root.add(c);
      const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.95, plinthH, 0.95, 2, 0.03), granite);
      plinth.position.set(x, plinthH / 2, zc);
      plinth.castShadow = true;
      root.add(plinth);
      const cap = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.3, 0.95, 2, 0.03), capMat);
      cap.position.set(x, h - 0.15, zc);
      cap.castShadow = true;
      root.add(cap);
    }
    labels.add('Main Entrance', (fx0 + fx1) / 2, ENTRY.face + 22, 9, 'lb', ['STN', 'ENT1']);
  } else {
    buildEntrance({ root, materials, labels, board, tex, mat });
  }

  // ---------------- RCC station-name boards at the platform ends ----------------
  // As photographed at Nashik Road: a yellow RCC board between two square yellow RCC posts with a
  // black base band and a small pyramid cap, the station's name in black: Marathi large, then Hindi
  // and English; parallel to the track, lettered on both faces. Sizes: NAME_BOARD (not verified).
  const NB = NAME_BOARD;
  const ircYellow = '#f5c400';
  const nameBoardTex = tex(1248, 400, (g, w, h) => {
    g.fillStyle = ircYellow;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 5;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#111111';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 168px ${DEV}`;
    g.fillText(BOARD.mr, w / 2, h * 0.34, w - 80);
    const second = BOARD.hi === BOARD.mr ? BOARD.enAlt : `${BOARD.hi}   ${BOARD.enAlt}`;
    g.font = `bold 104px ${DEV.replace(', sans-serif', '')}, ${LAT}`;
    g.fillText(second, w / 2, h * 0.76, w - 80);
  });
  const nbFace = materials.standard(0xffffff, { map: nameBoardTex, roughness: 0.72 });
  const nbYellow = materials.standard(0xf5c400, { roughness: 0.78 });
  const nbBlack = materials.standard(0x1a1a1a, { roughness: 0.8 });
  const nbSlab = [nbYellow, nbYellow, nbYellow, nbYellow, nbFace, nbFace];
  const nbPost = new THREE.BoxGeometry(NB.postW, NB.postTop, NB.postW);
  const nbBand = new THREE.BoxGeometry(NB.postW + 0.02, 0.4, NB.postW + 0.02);
  const nbCap = new THREE.ConeGeometry((NB.postW / 2) * Math.SQRT2 + 0.01, 0.2, 4).rotateY(Math.PI / 4);
  /** One RCC name board at plan (x, y), parallel to the track, standing on the platform. */
  const nameBoard = (x, y) => {
    const [X, Z] = toXZ(x, y);
    const g = new THREE.Group();
    g.position.set(X, PH, Z);
    g.rotation.y = Math.PI / 2; // across the platform: the name faces along the track
    for (const dx of [-NB.postGap / 2, NB.postGap / 2]) {
      const post = new THREE.Mesh(nbPost, nbYellow);
      post.position.set(dx, NB.postTop / 2, 0);
      post.castShadow = true;
      g.add(post);
      const band = new THREE.Mesh(nbBand, nbBlack);
      band.position.set(dx, 0.2, 0);
      g.add(band);
      const cap = new THREE.Mesh(nbCap, nbYellow);
      cap.position.set(dx, NB.postTop + 0.1, 0);
      g.add(cap);
    }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(NB.boardW, NB.boardH, NB.boardT), nbSlab);
    slab.position.set(0, NB.boardBottom + NB.boardH / 2, 0);
    slab.castShadow = true;
    g.add(slab);
    root.add(g);
  };
  for (const [x, y] of endCanopies()) nameBoard(x, y);

  // Named entry / exit points at the FOB ends (the Station Road entries are labelled with the site)
  for (const g of GATES.filter((q) => q.zone.startsWith('FOB'))) {
    labels.add(g.name, g.x, g.y, 4.2, g.use === 'out' ? 'lx' : 'le', g.zone, groups.walk);
  }

  // ---------------- Station name boards on shelter columns ----------------
  // Indian Railways standard: station name in Marathi, Hindi and English, black on yellow
  const diamondTex = tex(512, 240, (g, w, h) => {
    g.fillStyle = '#f5c400';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111111';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111111';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 58px ${DEV}`;
    g.fillText(BOARD.mr, w / 2, 56, w - 40);
    g.fillText(BOARD.hi, w / 2, 122, w - 40);
    g.font = `800 52px ${LAT}`;
    g.fillText(BOARD.enAlt, w / 2, 192, w - 40);
  });
  const diamondMat = materials.standard(0xffffff, { map: diamondTex, roughness: 0.6 });
  const plinthMat = materials.standard(0xd9d6cf, { roughness: 0.9 });
  const graniteMat = materials.standard(0x8a3b2e, { roughness: 0.45 });
  for (const seg of shelterSegments()) {
    for (const x of columnBoardXs(seg)) {
      const [X, Z] = toXZ(x, seg.yc);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.5), plinthMat);
      pl.position.set(X, PH + 0.225, Z);
      root.add(pl);
      const gr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.6), graniteMat);
      gr.position.set(X, PH + 0.48, Z);
      root.add(gr);
      for (const s of [1, -1]) board(diamondMat, 1.9, 0.9, X + s * 0.2, PH + 2.55, Z, (s * Math.PI) / 2, false);
    }
  }

  // ---------------- Name boards hung from the shelter eaves (track side) ----------------
  const hangTex = tex(512, 240, (g, w, h) => {
    g.fillStyle = '#f5c400';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111111';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111111';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 58px ${DEV}`;
    g.fillText(BOARD.mr, w / 2, 56, w - 40);
    g.fillText(BOARD.hi, w / 2, 122, w - 40);
    g.font = `800 52px ${LAT}`;
    g.fillText(BOARD.enAlt, w / 2, 192, w - 40);
  });
  const hangMat = mat(hangTex, { roughness: 0.6 });
  const trackSide = { PF4: ['z1'], ISL: ['z0', 'z1'], PF1: ['z0'] };
  for (const seg of shelterSegments()) {
    const pr = shelterProfile(seg);
    for (const key of trackSide[seg.band]) {
      const ze = pr[key];
      // Just inside the edge lattice drop, hung under the roof steel
      const z = ze + (key === 'z0' ? 1.2 : -1.2);
      const steelY = underSteel(pr, z);
      const y = Math.min(steelY - 0.95, ROOF - 0.85);
      for (let x = seg.x0 + 20; x < seg.x1 - 10; x += 90) {
        board(hangMat, 2.6, 1.2, x, y, z, 0);
        const L = steelY - (y + 0.6);
        for (const dx of [-1, 1]) {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, Math.max(0.05, L), 5), steel);
          rod.position.set(x + dx, y + 0.6 + L / 2, z);
          root.add(rod);
        }
      }
    }
  }

  // The platform buildings and the bus stand below are Nashik Road's own
  if (!NK) return { zones: [] };

  // ---------------- India Post Transit Mail Office on Platform 1 (Devlali end), facing the tracks ----------------
  const pb = PH; // stands on the platform deck
  const wallMat = materials.standard(0xefe6cf, { roughness: 0.9 });
  addBox(POST.x0, POST.y0, POST.x1, POST.y1, pb, pb + POST.h, wallMat, root);
  addBox(POST.x0 - 0.1, POST.y0 - 0.1 / ZS, POST.x1 + 0.1, POST.y1 + 0.1 / ZS, pb + POST.h, pb + POST.h + 0.5, materials.standard(0xe5dcc4, { roughness: 0.9 }), root);
  addBox(POST.x0 - 0.06, POST.y0 - 0.06 / ZS, POST.x1 + 0.06, POST.y1 + 0.06 / ZS, pb, pb + 0.6, materials.standard(0x7b2e24, { roughness: 0.9 }), root, false);
  const postTex = tex(1024, 280, (g, w, h) => {
    g.fillStyle = '#d32f2f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a8f96';
    g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.strokeStyle = '#f3e3c3';
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      g.lineWidth = 12 - i * 2;
      g.beginPath();
      g.moveTo(60, 120 + i * 18);
      g.quadraticCurveTo(360, 170 + i * 10, 640, 60 + i * 12);
      g.stroke();
    }
    g.fillStyle = '#f7f1e3';
    g.font = `bold 44px ${DEV}`;
    g.textAlign = 'left';
    g.fillText('भारतीय डाक', 330, 200);
    g.font = `bold 46px Georgia, serif`;
    g.fillText('India Post', 330, 252);
    g.fillStyle = '#f7f7f5';
    g.fillRect(760, 16, 248, 248);
    g.fillStyle = '#1f2937';
    g.font = `bold 22px ${DEV}`;
    g.fillText('नासिक रोड आर.एस.', 774, 58);
    g.fillText('परिवहन डाक कार्यालय', 774, 92);
    g.font = `bold 22px ${LAT}`;
    g.fillText('Nasik Road R.S.', 774, 132);
    g.fillText('Transit Mail Office', 774, 164);
    g.font = `bold 30px ${LAT}`;
    g.fillText('422101', 774, 212);
  });
  const postFace = POST.y0 * ZS - 0.03;
  const pcx = (POST.x0 + POST.x1) / 2;
  board(mat(postTex), 4.6, 1.26, pcx + 1.6, pb + 2.75, postFace - 0.04, Math.PI, false);
  // Door, grilled window and the red letter box on the platform face
  addBox(POST.x0 + 1.6, POST.y0 - 0.05 / ZS, POST.x0 + 2.8, POST.y0, pb, pb + 2.1, materials.standard(0x7b3f2a, { roughness: 0.7 }), root, false);
  addBox(POST.x1 - 3.4, POST.y0 - 0.05 / ZS, POST.x1 - 1.4, POST.y0, pb + 0.9, pb + 1.9, materials.standard(0x3a4450, { roughness: 0.4, metalness: 0.3 }), root, false);
  const lbX = POST.x0 + 3.6;
  const box = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.75, 14), materials.standard(0xc62828, { roughness: 0.5 }));
  // A wall-mounted box (flattened against the wall, ~0.22 m deep) so it stays out of the walking lane
  box.scale.z = 0.5;
  box.position.set(lbX, pb + 1.35, postFace - 0.12);
  box.castShadow = true;
  root.add(box);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), materials.standard(0xc62828, { roughness: 0.5 }));
  cap.scale.z = 0.5;
  cap.position.set(lbX, pb + 1.73, postFace - 0.12);
  root.add(cap);
  labels.add('India Post · Transit Mail Office', pcx, (POST.y0 + POST.y1) / 2, pb + POST.h + 2, 'lb', 'PF1');

  // ---------------- RPF post (Railway Protection Force) on Platform 1, facing the tracks ----------------
  const rb = PH;
  const rpfWall = materials.standard(0xf1ede4, { roughness: 0.9 });
  addBox(RPF.x0, RPF.y0, RPF.x1, RPF.y1, rb, rb + RPF.h, rpfWall, root);
  addBox(RPF.x0 - 0.1, RPF.y0 - 0.1 / ZS, RPF.x1 + 0.1, RPF.y1 + 0.1 / ZS, rb + RPF.h, rb + RPF.h + 0.6, materials.standard(0xe6e0d4, { roughness: 0.9 }), root);
  addBox(RPF.x0 - 0.08, RPF.y0 - 0.08 / ZS, RPF.x1 + 0.08, RPF.y1 + 0.08 / ZS, rb, rb + 0.6, materials.standard(0x7b2e24, { roughness: 0.9 }), root, false);
  const rpfFace = RPF.y0 * ZS - 0.03;
  // Door and grilled windows on the platform face
  const rcx = (RPF.x0 + RPF.x1) / 2;
  addBox(rcx - 0.6, RPF.y0 - 0.05 / ZS, rcx + 0.6, RPF.y0, rb, rb + 2.2, materials.standard(0x3f2a20, { roughness: 0.7 }), root, false);
  for (const x of [RPF.x0 + 2.2, RPF.x0 + 4.8, RPF.x1 - 4.8, RPF.x1 - 2.2]) {
    addBox(x - 0.8, RPF.y0 - 0.05 / ZS, x + 0.8, RPF.y0, rb + 1.0, rb + 2.2, materials.standard(0x3a4450, { roughness: 0.4, metalness: 0.3 }), root, false);
  }
  const rpfTex = tex(1024, 220, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c62828';
    g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#1f4e9a';
    g.fillRect(16, 16, 150, h - 32);
    g.fillStyle = '#ffffff';
    g.font = `800 64px ${LAT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('RPF', 91, h / 2);
    g.fillStyle = '#c62828';
    g.textAlign = 'left';
    g.font = `bold 62px ${DEV}`;
    g.fillText('रेलवे सुरक्षा बल', 196, 70);
    g.fillStyle = '#1f4e9a';
    g.font = `800 48px ${LAT}`;
    g.fillText('RAILWAY PROTECTION FORCE', 196, 140);
    g.fillStyle = '#1f2937';
    g.font = `bold 30px ${LAT}`;
    g.fillText('Helpline 182', 196, 190);
  });
  board(mat(rpfTex), 8, 1.7, rcx, rb + 3.0, rpfFace - 0.04, Math.PI, false);
  labels.add('RPF Post', rcx, (RPF.y0 + RPF.y1) / 2, rb + RPF.h + 2.2, 'lb', 'PF1');

  // ---------------- Washroom block on Platform 1 (Gents / Ladies / accessible) ----------------
  // Tiled walls with a maroon dado, flat roof with parapet and a black overhead water tank, louvred
  // ventilation band, screened entrances facing the platform, wash basins at the east end.
  const WR = WASHROOM_PF1;
  const wb = PH; // stands on the platform deck
  const tileTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#efe9dc';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,140,120,0.35)';
    g.lineWidth = 2;
    for (let i = 0; i <= w; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, h);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(w, i);
      g.stroke();
    }
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(6, 2);
  const tileMat = mat(tileTex, { roughness: 0.6 });
  const dadoMat = materials.standard(0x7b2e24, { roughness: 0.8 });
  addBox(WR.x0, WR.y0, WR.x1, WR.y1, wb, wb + WR.h, tileMat, root);
  addBox(WR.x0 - 0.05, WR.y0 - 0.05 / ZS, WR.x1 + 0.05, WR.y1 + 0.05 / ZS, wb, wb + 0.9, dadoMat, root, false);
  addBox(WR.x0 - 0.1, WR.y0 - 0.1 / ZS, WR.x1 + 0.1, WR.y1 + 0.1 / ZS, wb + WR.h, wb + WR.h + 0.15, materials.standard(0xd9d2c3, { roughness: 0.9 }), root);
  for (const [a, b, c, d] of [
    [WR.x0 - 0.1, WR.y0 - 0.1 / ZS, WR.x1 + 0.1, WR.y0 + 0.1 / ZS],
    [WR.x0 - 0.1, WR.y1 - 0.1 / ZS, WR.x1 + 0.1, WR.y1 + 0.1 / ZS],
    [WR.x0 - 0.1, WR.y0, WR.x0 + 0.1, WR.y1],
    [WR.x1 - 0.1, WR.y0, WR.x1 + 0.1, WR.y1],
  ]) {
    addBox(a, b, c, d, wb + WR.h + 0.15, wb + WR.h + 0.7, materials.standard(0xe6dfd0, { roughness: 0.9 }), root, false);
  }
  // Overhead water tank on a small stand
  const [TX, TZ] = toXZ(WR.x1 - 2.5, (WR.y0 + WR.y1) / 2);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(2, 0.3, 2), materials.standard(0xb8b4ac, { roughness: 0.9 }));
  stand.position.set(TX, wb + WR.h + 0.3, TZ);
  root.add(stand);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 1.3, 20), materials.standard(0x1c1d20, { roughness: 0.55 }));
  tank.position.set(TX, wb + WR.h + 1.1, TZ);
  tank.castShadow = true;
  root.add(tank);
  // Platform face (track side, plan y0): louvred vent band, three entrances with privacy screens
  const zf = WR.y0 * ZS;
  const ventMat = materials.standard(0x3b4048, { roughness: 0.5, metalness: 0.3 });
  addBox(WR.x0 + 0.4, WR.y0 - 0.04 / ZS, WR.x1 - 0.4, WR.y0, wb + WR.h - 0.75, wb + WR.h - 0.3, ventMat, root, false);
  const doorMat = materials.standard(0x5a3a2a, { roughness: 0.7 });
  const doors = [WR.x0 + 3, (WR.x0 + WR.x1) / 2, WR.x1 - 3];
  for (const x of doors) {
    addBox(x - 0.55, WR.y0 - 0.04 / ZS, x + 0.55, WR.y0, wb, wb + 2.15, doorMat, root, false);
  }
  for (const x of [doors[0], doors[2]]) addBox(x - 1.3, WR.y0 - 1.3 / ZS, x + 1.3, WR.y0 - 1.1 / ZS, wb, wb + 2.0, tileMat, root); // privacy screen walls
  // Signs (passenger-amenity style: blue on white; accessible toilet with the wheelchair symbol)
  const signTex = (top, en, kind) =>
    tex(512, 200, (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1f4e9a';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#1f4e9a';
      g.fillRect(14, 14, 150, h - 28);
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 9;
      g.lineCap = 'round';
      const cx = 89;
      if (kind === 'man' || kind === 'woman') {
        g.beginPath();
        g.arc(cx, 54, 15, 0, Math.PI * 2);
        g.fill();
        if (kind === 'man') g.fillRect(cx - 17, 74, 34, 50);
        else {
          g.beginPath();
          g.moveTo(cx - 8, 74);
          g.lineTo(cx + 8, 74);
          g.lineTo(cx + 26, 128);
          g.lineTo(cx - 26, 128);
          g.closePath();
          g.fill();
        }
        g.fillRect(cx - 14, 124, 10, 44);
        g.fillRect(cx + 4, 124, 10, 44);
      } else {
        // International Symbol of Accessibility (simplified)
        g.beginPath();
        g.arc(cx - 4, 46, 12, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.moveTo(cx - 6, 64);
        g.lineTo(cx - 4, 112);
        g.lineTo(cx + 26, 112);
        g.lineTo(cx + 38, 150);
        g.stroke();
        g.beginPath();
        g.arc(cx - 4, 124, 30, 0.2, Math.PI * 1.55);
        g.stroke();
      }
      g.fillStyle = '#1f4e9a';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.font = `bold 44px ${DEV}`;
      g.fillText(top, 186, 72);
      g.font = `800 40px ${LAT}`;
      g.fillText(en, 186, 140);
    });
  const signs = [
    [doors[0], 'पुरुष', 'GENTS', 'man'],
    [doors[1], 'दिव्यांगजन', 'ACCESSIBLE', 'access'],
    [doors[2], 'महिला', 'LADIES', 'woman'],
  ];
  for (const [x, hi, en, kind] of signs) board(mat(signTex(hi, en, kind)), 1.9, 0.75, x, wb + 2.65, zf - 0.03, Math.PI, false);
  const mainSign = tex(1024, 160, (g, w, h) => {
    g.fillStyle = '#1f4e9a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 70px ${DEV}`;
    g.fillText('शौचालय', w * 0.3, h / 2 + 4);
    g.font = `800 68px ${LAT}`;
    g.fillText('TOILETS', w * 0.72, h / 2 + 4);
  });
  board(mat(mainSign), 7, 1.1, (WR.x0 + WR.x1) / 2, wb + WR.h + 1.25, zf - 0.08, Math.PI, false);
  for (const dx of [-3, 3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), steel);
    post.position.set((WR.x0 + WR.x1) / 2 + dx, wb + WR.h + 0.6, zf + 0.05);
    root.add(post);
  }
  // Wash basins at the east end (outside), with a mirror strip
  const [BX, BZ] = toXZ(WR.x1, (WR.y0 + WR.y1) / 2);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 3.2), materials.standard(0xd9d6cf, { roughness: 0.5 }));
  counter.position.set(BX + 0.3, wb + 0.425, BZ);
  root.add(counter);
  for (const dz of [-1, 0, 1]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.12, 14), materials.standard(0xf8fafc, { roughness: 0.3 }));
    basin.position.set(BX + 0.32, wb + 0.9, BZ + dz);
    root.add(basin);
  }
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.8), materials.standard(0x9fb4c8, { roughness: 0.1, metalness: 0.8 }));
  mirror.rotation.y = Math.PI / 2;
  mirror.position.set(BX + 0.02, wb + 1.6, BZ);
  root.add(mirror);
  labels.add('Washrooms (Gents / Ladies / Accessible)', (WR.x0 + WR.x1) / 2, (WR.y0 + WR.y1) / 2, wb + WR.h + 3, 'lb', 'PF1');

  // ---------------- MSRTC Nashik Road bus stand (across Station Road) ----------------
  const bh = 3.6;
  const yellow = materials.standard(0xe9d27a, { roughness: 0.85 });
  const bx0 = BUS.x0;
  const bx1 = BUS.x1;
  const zF = BUS.y0 * ZS;
  const zB = BUS.y1 * ZS;
  addBox(bx0, BUS.y0, bx1, BUS.y1, bh, bh + 0.35, yellow, root); // roof slab
  addBox(bx0, BUS.y1 - 0.3 / ZS, bx1, BUS.y1, 0, bh, materials.standard(0xd8c070, { roughness: 0.9 }), root); // back wall
  addBox(bx0 - 0.5, BUS.y0 - 4.5, bx1 + 0.5, BUS.y0, 0, 0.18, materials.standard(0xc8c6c0, { roughness: 0.95 }), root); // platform
  for (let i = 0; i < 3; i++) addBox(bx0 - 0.5, BUS.y0 - 4.5 - (i + 1) * 0.8, bx1 + 0.5, BUS.y0 - 4.5 - i * 0.8, 0, 0.18 - (i + 1) * 0.05, materials.standard(0xbdbab3, { roughness: 0.95 }), root, false);
  // Arched front: piers with a sign band above
  const bays = 10;
  for (let i = 0; i <= bays; i++) {
    const x = bx0 + ((bx1 - bx0) * i) / bays;
    addBox(x - 0.4, BUS.y0, x + 0.4, BUS.y0 + 0.8 / ZS, 0, bh, yellow, root);
  }
  const archTex = tex(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e9d27a';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(6, h);
    g.lineTo(6, 34);
    g.quadraticCurveTo(w / 2, -6, w - 6, 34);
    g.lineTo(w - 6, h);
    g.closePath();
    g.fill();
  });
  archTex.wrapS = THREE.RepeatWrapping;
  archTex.repeat.set(bays, 1);
  const archMat = materials.standard(0xffffff, { map: archTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 });
  const arches = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0, 1.4), archMat);
  arches.position.set((bx0 + bx1) / 2, bh - 0.7, zF - 0.01);
  root.add(arches);
  const busSign1 = tex(2048, 200, (g, w, h) => {
    g.fillStyle = '#f7f7f5';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d32f2f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 44px ${DEV}`;
    g.fillText('महाराष्ट्र राज्य मार्ग परिवहन महामंडळ', w / 2, 46);
    g.font = `bold 104px ${DEV}`;
    g.fillText('नाशिक रोड बसस्थानक', w / 2, 136);
  });
  const busSign2 = tex(1536, 160, (g, w, h) => {
    g.fillStyle = '#f2f2ee';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8822a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 96px ${DEV}`;
    g.fillText('नाशिकरोड बस स्थानक', w / 2, h / 2 + 4);
  });
  // As seen from the station: MSRTC board on the left, the second board on the right
  board(mat(busSign1), 30, 2.6, bx1 - 16, bh + 1.6, zF - 0.1, Math.PI, false);
  board(mat(busSign2), 24, 2.2, bx0 + 14, bh + 1.4, zF - 0.1, Math.PI, false);
  // Seats inside, dustbins in front
  for (let x = bx0 + 3; x < bx1 - 2; x += 6) addBox(x - 2, BUS.y1 - 2.2 / ZS, x + 2, BUS.y1 - 1.6 / ZS, 0, 0.45, materials.standard(0xd8d2c4, { roughness: 0.9 }), root, false);
  for (const [x, c] of [
    [bx1 - 4, 0x1e5bb5],
    [bx1 - 3, 0x2e7d32],
    [bx1 - 2, 0x2e7d32],
  ]) {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.7, 12), materials.standard(c, { roughness: 0.6 }));
    bin.position.set(x, 0.53, zF - 1.2);
    root.add(bin);
  }
  // Two MSRTC buses at the bays (red lower body, silver upper, dark window band)
  const busTex = tex(512, 128, (g, w, h) => {
    g.fillStyle = '#c62828';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d7dbe0';
    g.fillRect(0, 0, w, 60);
    g.fillStyle = '#1f2937';
    for (let x = 40; x < w - 30; x += 52) g.fillRect(x, 12, 44, 36);
    g.fillStyle = '#f2c230';
    g.fillRect(0, 64, w, 6);
    g.fillStyle = '#1f2937';
    g.fillRect(8, 14, 24, 100);
  });
  const busMat = mat(busTex, { roughness: 0.5, metalness: 0.2 });
  const wheel = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14).rotateX(Math.PI / 2);
  for (const x of [bx0 + 12, bx1 - 14]) {
    const zc = BUS.apron * ZS + 1.4; // bay between Station Road and the bus stand steps
    const body = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.7, 2.55), busMat);
    body.position.set(x, 0.55 + 1.35, zc);
    body.castShadow = true;
    root.add(body);
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.18, 2.4), materials.standard(0xeef0f2, { roughness: 0.6 }));
    roofB.position.set(x, 3.34, zc);
    root.add(roofB);
    for (const wx of [-3.8, 3.6]) {
      for (const wz of [-1.2, 1.2]) {
        const w = new THREE.Mesh(wheel, dark);
        w.position.set(x + wx, 0.5, zc + wz);
        root.add(w);
      }
    }
  }
  labels.add('Nashik Road Bus Stand (MSRTC)', (bx0 + bx1) / 2, (BUS.y0 + BUS.y1) / 2, bh + 3.2, 'lb', 'ENT1');

  /** Extra Street View floors (bus stand platform and post office). */
  const zones = [
    { id: 'XTRA:BUS', kind: 'area', name: 'Nashik Road Bus Stand', x0: bx0, x1: bx1, z0: (BUS.y0 - 4.5) * ZS, z1: zB - 0.4, h: 0.18, axis: 'x', entry: [(bx0 + bx1) / 2, zF + 1], yaw: Math.PI },
    { id: 'XTRA:WC', kind: 'building', name: 'Washrooms · Platform 1', top: PH + WASHROOM_PF1.h, x0: WASHROOM_PF1.x0, x1: WASHROOM_PF1.x1, z0: WASHROOM_PF1.y0 * ZS, z1: WASHROOM_PF1.y1 * ZS, h: PH + 0.05, axis: 'x', entry: [(WASHROOM_PF1.x0 + WASHROOM_PF1.x1) / 2, ((WASHROOM_PF1.y0 + WASHROOM_PF1.y1) / 2) * ZS], yaw: -Math.PI / 2 },
    { id: 'XTRA:RPF', kind: 'building', name: 'RPF Post', top: PH + RPF.h, x0: RPF.x0, x1: RPF.x1, z0: RPF.y0 * ZS, z1: RPF.y1 * ZS, h: PH + 0.05, axis: 'x', entry: [(RPF.x0 + RPF.x1) / 2, ((RPF.y0 + RPF.y1) / 2) * ZS], yaw: -Math.PI / 2 },
    { id: 'XTRA:POST', kind: 'building', name: 'India Post · Transit Mail Office', top: PH + POST.h, x0: POST.x0, x1: POST.x1, z0: POST.y0 * ZS, z1: POST.y1 * ZS, h: PH + 0.05, axis: 'x', entry: [(POST.x0 + POST.x1) / 2, ((POST.y0 + POST.y1) / 2) * ZS], yaw: -Math.PI / 2 },
  ];
  return { zones };
}
