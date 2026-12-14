import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAND, cy, LANE } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { BOARD } from '../../../data/station.js';
import { PLAN } from '../../../domain/plan.js';
import { GATES } from '../../../data/gates.js';
import { BLDS, PLATS } from '../../../data/site.js';
import { SAFETY_LINE_M, TRACK_FACES } from '../../../data/platformEdges.js';
import { FRONT_WINGS, MAIN_HALL, POST_PF1, RPF_PF1, shelterSegments, WASHROOM_PF1 } from '../../../data/structures.js';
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
    // As in Street View (forecourt, Jan 2022): a tall flat-roofed block in pale mint-white plaster,
    // two slender fins on its face, the station name in dark letters standing on the parapet, the
    // CR emblem in relief, a row of tall narrow windows, rooftop lamp posts at both corners; and in
    // front of it the green vaulted canopy over the entrance, its fascia lettered नाशिक रोड /
    // NASHIK ROAD in white, on slim columns. Sizes from the photographs: ENGINEERING REFERENCE
    // REQUIRED – NOT VERIFIED.
    const bx0 = MAIN_HALL.x0 - 1;
    const bx1 = MAIN_HALL.x1 + 1;
    const bxc = (bx0 + bx1) / 2;
    const BW = bx1 - bx0;
    const frontH = 15;
    const mint = '#e3ece2';
    const plasterTex = tex(512, 256, (g, w, h) => {
      g.fillStyle = mint;
      g.fillRect(0, 0, w, h);
      const r = (q) => ((Math.sin(q * 12.9898) * 43758.5453) % 1 + 1) % 1;
      for (let k = 0; k < 700; k++) {
        g.fillStyle = `rgba(${r(k) < 0.5 ? '120,130,118' : '255,255,255'},${0.04 + r(k + 7) * 0.06})`;
        g.fillRect(r(k + 1) * w, r(k + 2) * h, 2 + r(k + 3) * 14, 1 + r(k + 4) * 4);
      }
      // Rain streaks from the parapet and a darker band of splash dirt at the foot
      for (let k = 0; k < 40; k++) {
        const x = r(k + 90) * w;
        const st = g.createLinearGradient(0, 0, 0, h * (0.2 + r(k + 91) * 0.5));
        st.addColorStop(0, 'rgba(90,96,88,0.16)');
        st.addColorStop(1, 'rgba(90,96,88,0)');
        g.fillStyle = st;
        g.fillRect(x, 0, 3 + r(k + 92) * 8, h);
      }
    });
    plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping;
    plasterTex.repeat.set(BW / 8, frontH / 4);
    const frontMat = materials.standard(0xffffff, { map: plasterTex, roughness: 0.92 });
    const trimMat = materials.standard(0xf1f5f0, { roughness: 0.85 });
    const fy0 = ENTRY.face - 1.5 / ZS;
    const fy1 = ENTRY.face + 0.6 / ZS;
    const zF = fy1 * ZS; // the block's face
    // Block with the open doorway into the concourse below the canopy
    for (const [a, c, h0, h1] of [
      [bx0, MAIN_HALL.door0, 0, frontH],
      [MAIN_HALL.door1, bx1, 0, frontH],
      [MAIN_HALL.door0, MAIN_HALL.door1, MAIN_HALL.doorH + 0.2, frontH],
    ]) {
      addBox(a, fy0, c, fy1, h0, h1, frontMat, root).castShadow = true;
    }
    // Parapet coping and a dark plinth band
    addBox(bx0 - 0.12, fy0, bx1 + 0.12, fy1 + 0.15 / ZS, frontH, frontH + 0.2, trimMat, root).castShadow = true;
    for (const [a, c] of [
      [bx0, MAIN_HALL.door0],
      [MAIN_HALL.door1, bx1],
    ]) addBox(a, fy1, c, fy1 + 0.06 / ZS, 0, 0.6, materials.standard(0x6b706a, { roughness: 0.9 }), root);
    // Two slender fins up the face, standing a little above the parapet
    const finXs = [bxc - 6.2, bxc + 6.2];
    for (const x of finXs) addBox(x - 0.3, fy1, x + 0.3, fy1 + 0.55 / ZS, 0, frontH + 0.9, trimMat, root).castShadow = true;
    // Row of tall narrow windows across the block (dark glass in grey frames, with sills)
    const glassMat = materials.physical(0x243038, { roughness: 0.12, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.15 });
    const frameMat = materials.standard(0x9aa39b, { roughness: 0.6 });
    const winY0 = 9.3;
    const winY1 = 10.8;
    const nWin = 15;
    for (let k = 0; k < nWin; k++) {
      const x = bx0 + 1.8 + ((BW - 3.6) * k) / (nWin - 1);
      if (finXs.some((fx) => Math.abs(fx - x) < 0.75)) continue;
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, winY1 - winY0), glassMat);
      gl.position.set(x, (winY0 + winY1) / 2, zF + 0.01);
      root.add(gl);
      for (const [w, h, dx, dy] of [
        [0.8, 0.09, 0, (winY1 - winY0) / 2 + 0.045],
        [0.8, 0.09, 0, -(winY1 - winY0) / 2 - 0.045],
        [0.09, winY1 - winY0, -0.355, 0],
        [0.09, winY1 - winY0, 0.355, 0],
      ]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameMat);
        f.position.set(x + dx, (winY0 + winY1) / 2 + dy, zF + 0.05);
        root.add(f);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.22), trimMat);
      sill.position.set(x, winY0 - 0.12, zF + 0.11);
      root.add(sill);
    }
    // CR emblem in relief between the fins, under the parapet
    const crTex = tex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = '#7d877c';
      g.lineWidth = 16;
      g.beginPath();
      g.arc(w / 2, h / 2, 108, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#7d877c';
      g.font = `900 128px ${LAT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('CR', w / 2, h / 2 + 8);
    });
    board(materials.standard(0xffffff, { map: crTex, transparent: true, alphaTest: 0.3, roughness: 0.8 }), 1.9, 1.9, bxc, 12.3, zF + 0.02, 0, false);
    const crRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 8, 40), trimMat);
    crRing.position.set(bxc, 12.3, zF + 0.04);
    root.add(crRing);
    // Station name in dark letters standing on the parapet between the fins (no board behind them)
    const nameTex = tex(2048, 160, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#26282b';
      g.textBaseline = 'middle';
      g.font = `bold 128px ${DEV}`;
      g.textAlign = 'right';
      g.fillText(BOARD.mr, w / 2 - 30, h / 2 + 6);
      g.font = `900 112px ${LAT}`;
      g.textAlign = 'left';
      g.fillText(BOARD.enAlt, w / 2 + 30, h / 2 + 4);
    });
    board(materials.standard(0xffffff, { map: nameTex, transparent: true, alphaTest: 0.35, roughness: 0.6, side: THREE.DoubleSide }), 17, 1.32, bxc, frontH + 0.86, fy1 * ZS - 0.4, 0, false);
    // Lamp posts at the roof's front corners
    for (const x of [bx0 + 0.8, bx1 - 0.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 8), steel);
      post.position.set(x, frontH + 1.3, fy0 * ZS + 1.0);
      root.add(post);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), dark);
      head.position.set(x + (x < bxc ? 0.2 : -0.2), frontH + 2.6, fy0 * ZS + 1.0);
      root.add(head);
    }

    // Transom glazing in maroon frames above the doorway, under the canopy
    const maroon = materials.standard(0x5a2620, { roughness: 0.55, metalness: 0.2 });
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(MAIN_HALL.door1 - MAIN_HALL.door0, 0.9), glassMat);
    tr.position.set((MAIN_HALL.door0 + MAIN_HALL.door1) / 2, MAIN_HALL.doorH - 0.45, zF - 0.3);
    root.add(tr);
    for (let x = MAIN_HALL.door0; x <= MAIN_HALL.door1 + 0.01; x += (MAIN_HALL.door1 - MAIN_HALL.door0) / 6) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), maroon);
      m.position.set(x, MAIN_HALL.doorH - 0.45, zF - 0.28);
      root.add(m);
    }
    for (const y of [MAIN_HALL.doorH - 0.9, MAIN_HALL.doorH]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(MAIN_HALL.door1 - MAIN_HALL.door0, 0.12, 0.14), maroon);
      m.position.set((MAIN_HALL.door0 + MAIN_HALL.door1) / 2, y, zF - 0.28);
      root.add(m);
    }
    // Doorway soffit, and steps up from the frontage to Platform 1 at the platform doorway
    addBox(MAIN_HALL.door0, fy0, MAIN_HALL.door1, fy1, MAIN_HALL.doorH, MAIN_HALL.doorH + 0.2, materials.standard(0x5b4a3f, { roughness: 0.7 }), root, false);
    const stepMat = materials.standard(0xc9c6c0, { roughness: 0.9 });
    const nSteps = 7;
    for (let k = 1; k <= nSteps; k++) {
      const yk = 279 - ((k - 1) * 8) / nSteps;
      addBox(MAIN_HALL.door0, 270, MAIN_HALL.door1, yk, 0, 0.07 + ((PH - 0.07) * k) / nSteps, stepMat, root);
    }

    // Green vaulted canopy: segmental arch across the entrance, lettered fascia, slim columns
    const cx0 = bxc - 12;
    const cx1 = bxc + 12;
    const top = arc(cx0, cx1, 6.7, 2.1);
    const zOut = zF + 7.0;
    const green = '#17765a';
    const fasciaTex = tex(2048, 192, (g, w, h) => {
      g.fillStyle = green;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillRect(0, 6, w, 5);
      g.fillRect(0, h - 11, w, 5);
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = `bold 80px ${DEV}`;
      g.fillText(BOARD.mr, w * 0.2, h / 2 + 4, w * 0.26);
      g.fillText(BOARD.hi, w * 0.5, h / 2 + 4, w * 0.26);
      g.font = `900 74px ${LAT}`;
      g.fillText(BOARD.enAlt, w * 0.8, h / 2 + 4, w * 0.3);
    });
    const band = 1.6;
    const fascia = new THREE.Mesh(
      ribbon(48, (u) => {
        const x = cx0 + (cx1 - cx0) * u;
        return [
          [x, top(x), zOut],
          [x, top(x) - band, zOut],
        ];
      }),
      materials.standard(0xffffff, { map: fasciaTex, roughness: 0.5, side: THREE.DoubleSide })
    );
    fascia.castShadow = true;
    root.add(fascia);
    const fasciaD = 0.35;
    const greenMat = materials.standard(0x17765a, { roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
    const soffitMat = materials.standard(0x2c8a6c, { roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });
    const along = (yOf, z0, z1, m) => {
      const g = new THREE.Mesh(
        ribbon(48, (u) => {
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
      root.add(
        new THREE.Mesh(
          ribbon(48, (u) => {
            const x = cx0 + (cx1 - cx0) * u;
            return [
              [x, y0f(x), z],
              [x, y1f(x), z],
            ];
          }),
          m
        )
      );
    };
    facing((x) => top(x), (x) => top(x) - band, zOut - fasciaD, greenMat);
    along((x) => top(x) - band, zOut - fasciaD, zOut, greenMat);
    along((x) => top(x), zOut - fasciaD, zOut, greenMat);
    // Vault from the block's face out to the fascia, green on top, a lighter green underneath
    along((x) => top(x) + 0.05, zF, zOut + 0.25, greenMat);
    along((x) => top(x) - 0.1, zF, zOut - fasciaD, soffitMat);
    // Small red Indian Railways logo at the crown of the fascia
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), materials.standard(0xc62828, { roughness: 0.5 }));
    logo.position.set(bxc, top(bxc) + 0.38, zOut + 0.02);
    root.add(logo);
    // Downlights under the vault
    const lampMat = materials.standard(0xffffff, { emissive: 0xfff4dd, emissiveIntensity: 1.6, roughness: 0.3 });
    for (let x = cx0 + 2.4; x < cx1 - 1; x += 3.2) {
      for (const zz of [zF + 2.4, zF + 4.8]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16), lampMat);
        lamp.position.set(x, top(x) - 0.14, zz);
        root.add(lamp);
      }
    }
    // Slim round columns in dark green under the fascia
    const colMat = materials.standard(0x14523f, { roughness: 0.45, metalness: 0.4 });
    for (const x of [cx0 + 0.5, bxc - 6.2, bxc + 6.2, cx1 - 0.5]) {
      const h = top(x) - band;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, h, 14), colMat);
      c.position.set(x, h / 2, zOut - 0.25);
      c.castShadow = true;
      root.add(c);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.35, 14), materials.standard(0x3a3d40, { roughness: 0.6 }));
      base.position.set(x, 0.175, zOut - 0.25);
      root.add(base);
    }

    // ---------------- Wings brought forward beside the forecourt (L on each side) ----------------
    // Booking office block on the left, the new station building's front-gabled entrance block on
    // the right, each with its own painted facade: windows to scale, as in Street View.
    const wingTex = (wm, hm, o) =>
      tex(Math.round(wm * 32), Math.round(hm * 32), (g, w, h) => {
        const P = 32;
        g.fillStyle = o.wall;
        g.fillRect(0, 0, w, h);
        for (let k = 0; k < 300; k++) {
          g.fillStyle = `rgba(90,96,90,${0.03 + ((k * 37) % 7) / 120})`;
          g.fillRect((k * 97) % w, (k * 53) % h, 2 + (k % 9), 1 + (k % 3));
        }
        const floors = Math.max(1, Math.round(hm / 3.6));
        for (let f = 0; f < floors; f++) {
          const yb = h - f * 3.6 * P; // floor line
          if (f > 0) {
            g.fillStyle = o.band;
            g.fillRect(0, yb - 4, w, 6);
          }
          const n = Math.max(1, Math.floor((wm - 1.2) / 3.2));
          for (let i = 0; i < n; i++) {
            const xc = ((i + 0.5) * wm) / n;
            if (o.door && f === 0 && Math.abs(xc - wm / 2) < wm * 0.2) continue;
            const x = (xc - 0.75) * P;
            const y = yb - 2.4 * P;
            g.fillStyle = o.frame;
            g.fillRect(x - 3, y - 3, 1.5 * P + 6, 1.4 * P + 6);
            g.fillStyle = '#263036';
            g.fillRect(x, y, 1.5 * P, 1.4 * P);
            g.fillStyle = 'rgba(255,255,255,0.15)';
            g.fillRect(x + 3, y + 3, 0.45 * P, 1.4 * P - 6);
            g.fillStyle = o.frame;
            g.fillRect(x + 0.75 * P - 1, y, 2, 1.4 * P);
            g.fillStyle = '#f4f7f5';
            g.fillRect(x - 6, y + 1.4 * P + 2, 1.5 * P + 12, 4);
          }
        }
        if (o.door) {
          // Entrance doors at the middle of the ground floor
          const dw = Math.min(wm * 0.36, 5.4) * P;
          g.fillStyle = '#3a2a24';
          g.fillRect(w / 2 - dw / 2 - 4, h - 2.9 * P - 4, dw + 8, 2.9 * P + 4);
          g.fillStyle = '#20282d';
          g.fillRect(w / 2 - dw / 2, h - 2.9 * P, dw, 2.9 * P);
          g.fillStyle = '#5a3a2c';
          for (let k = 1; k < 3; k++) g.fillRect(w / 2 - dw / 2 + (dw * k) / 3 - 2, h - 2.9 * P, 4, 2.9 * P);
        }
        const dirt = g.createLinearGradient(0, h - 0.8 * P, 0, h);
        dirt.addColorStop(0, 'rgba(110,100,85,0)');
        dirt.addColorStop(1, 'rgba(110,100,85,0.3)');
        g.fillStyle = dirt;
        g.fillRect(0, 0, w, h);
      });
    const WING_LOOK = {
      booking: { wall: '#e3ece2', band: '#f1f5f0', frame: '#8f9a92', door: true },
      nbld: { wall: '#a8c6d4', band: '#f1f5f7', frame: '#7d93a0', door: true },
    };
    for (const wg of FRONT_WINGS) {
      const o = WING_LOOK[wg.id];
      const wm = wg.x1 - wg.x0;
      const dm = (wg.y1 - wg.y0) * ZS;
      const front = materials.standard(0xffffff, { map: wingTex(wm, wg.h, o), roughness: 0.88 });
      const side = materials.standard(0xffffff, { map: wingTex(dm, wg.h, { ...o, door: false }), roughness: 0.88 });
      const roofM = materials.standard(0xcfd3cf, { roughness: 0.95 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(wm, wg.h, dm), [side, side, roofM, roofM, front, front]);
      m.position.set((wg.x0 + wg.x1) / 2, wg.h / 2, ((wg.y0 + wg.y1) / 2) * ZS);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
      // Plinth band at the foot of the three outer walls
      const plinthM = materials.standard(0x8a8f89, { roughness: 0.9 });
      addBox(wg.x0 - 0.06, wg.y1 - 0.2 / ZS, wg.x1 + 0.06, wg.y1 + 0.06 / ZS, 0, 0.5, plinthM, root);
      for (const x of [wg.x0 - 0.06, wg.x1 - 0.2]) addBox(x, wg.y0, x + 0.26, wg.y1, 0, 0.5, plinthM, root);
      // Small canopy over the entrance doors
      const cw = Math.min(wm * 0.45, 7);
      addBox((wg.x0 + wg.x1) / 2 - cw / 2, wg.y1, (wg.x0 + wg.x1) / 2 + cw / 2, wg.y1 + 1.6 / ZS, 3.0, 3.18, materials.standard(wg.id === 'nbld' ? 0x2b3138 : 0xeef3ed, { roughness: 0.6 }), root).castShadow = true;
      if (wg.id === 'nbld') {
        // Front gable over the entrance block, sheet roof as the main building's
        const ov = 0.5;
        const rise = 4.0;
        const shape = new THREE.Shape();
        shape.moveTo(wg.x0 - ov, 0);
        shape.lineTo(wg.x1 + ov, 0);
        shape.lineTo((wg.x0 + wg.x1) / 2, rise);
        shape.closePath();
        const depth = (wg.y1 - 282) * ZS + ov; // from the main building's back line to the wing's eave
        const roofGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
        roofGeo.translate(0, wg.h + 0.15, 282 * ZS);
        const roofSheet = new THREE.Mesh(roofGeo, materials.standard(0x8d9aa3, { roughness: 0.6, metalness: 0.4 }));
        roofSheet.castShadow = true;
        root.add(roofSheet);
        // Gable face in the wall colour with a dark louvred vent, and a white bargeboard
        const face = new THREE.Shape();
        face.moveTo(wg.x0, 0);
        face.lineTo(wg.x1, 0);
        face.lineTo((wg.x0 + wg.x1) / 2, rise - 0.3);
        face.closePath();
        const fm = new THREE.Mesh(new THREE.ShapeGeometry(face), materials.standard(0xa8c6d4, { roughness: 0.88, side: THREE.DoubleSide }));
        fm.position.set(0, wg.h + 0.15, wg.y1 * ZS + 0.02);
        root.add(fm);
        const vent = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), materials.standard(0x2b3138, { roughness: 0.6 }));
        vent.position.set((wg.x0 + wg.x1) / 2, wg.h + 1.4, wg.y1 * ZS + 0.04);
        root.add(vent);
        // Blue board on the gable band over the entrance, white lettering
        const nbTex = tex(1024, 192, (g, w, h) => {
          g.fillStyle = '#1d4f9a';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#ffffff';
          g.lineWidth = 6;
          g.strokeRect(6, 6, w - 12, h - 12);
          g.fillStyle = '#ffffff';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = `bold 62px ${DEV}`;
          g.fillText('मध्य रेल', w / 2, 62);
          g.font = `900 56px ${LAT}`;
          g.fillText('CENTRAL RAILWAY', w / 2, 140);
        });
        board(mat(nbTex), 5.2, 1.0, (wg.x0 + wg.x1) / 2, 7.9, wg.y1 * ZS + 0.06, 0, false);
      }
    }

    // ---------------- Along the frontage, as in Street View ----------------
    // National flag on a tall steel mast in front of the building, left of the main entrance
    {
      const fx = -88;
      const fz = 336 * ZS;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 18, 12), materials.standard(0xd8dde2, { metalness: 0.7, roughness: 0.35 }));
      mast.position.set(fx, 9, fz);
      mast.castShadow = true;
      root.add(mast);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), materials.standard(0xd4a72c, { metalness: 0.8, roughness: 0.3 }));
      ball.position.set(fx, 18.1, fz);
      root.add(ball);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 16), materials.standard(0xbfc2c0, { roughness: 0.85 }));
      plinth.position.set(fx, 0.3, fz);
      root.add(plinth);
      const flagTex = tex(300, 200, (g, w, h) => {
        g.fillStyle = '#ff9933';
        g.fillRect(0, 0, w, h / 3);
        g.fillStyle = '#ffffff';
        g.fillRect(0, h / 3, w, h / 3);
        g.fillStyle = '#138808';
        g.fillRect(0, (2 * h) / 3, w, h / 3);
        g.strokeStyle = '#000080';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(w / 2, h / 2, h / 6 - 3, 0, Math.PI * 2);
        g.stroke();
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          g.beginPath();
          g.moveTo(w / 2, h / 2);
          g.lineTo(w / 2 + Math.cos(a) * (h / 6 - 3), h / 2 + Math.sin(a) * (h / 6 - 3));
          g.lineWidth = 1;
          g.stroke();
        }
      });
      // Flag 2.7 m × 1.8 m (3:2), gently rippled, flying from the masthead
      const fg = new THREE.PlaneGeometry(2.7, 1.8, 16, 1);
      const pos = fg.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const u = (pos.getX(k) + 1.35) / 2.7;
        pos.setZ(k, Math.sin(u * Math.PI * 2.2) * 0.12 * u);
      }
      fg.computeVertexNormals();
      fg.translate(1.35 + 0.08, 0, 0);
      const flag = new THREE.Mesh(fg, materials.standard(0xffffff, { map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
      flag.position.set(fx, 17, fz);
      flag.rotation.y = -0.5;
      root.add(flag);
    }
    // Booking office: teal fascia and a small pediment with the emblem on the roof edge, a
    // brown board lettered तिकीट घर / टिकट घर / BOOKING OFFICE across its front
    {
      const wing = FRONT_WINGS.find((q) => q.id === 'booking');
      const bo = wing ? { ...wing, n: 'Booking office' } : BLDS.find((b) => b.n.startsWith('Booking'));
      if (bo) {
        const zf = bo.y1 * ZS;
        const teal = materials.standard(0x1f8a83, { roughness: 0.55 });
        addBox(bo.x0 - 0.2, bo.y1 - 0.2 / ZS, bo.x1 + 0.2, bo.y1 + 0.35 / ZS, bo.h - 0.1, bo.h + 0.55, teal, root).castShadow = true;
        const xm = (bo.x0 + bo.x1) / 2;
        const ped = new THREE.Shape();
        ped.moveTo(-5, 0);
        ped.lineTo(5, 0);
        ped.lineTo(0, 1.5);
        ped.closePath();
        const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.3, bevelEnabled: false }), teal);
        pm.position.set(xm, bo.h + 0.55, zf + 0.05);
        pm.castShadow = true;
        root.add(pm);
        const em = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), materials.standard(0xf1f5f0, { roughness: 0.6 }));
        em.position.set(xm, bo.h + 1.05, zf + 0.36);
        root.add(em);
        // White band at the first-floor line and a brown lettered board above it
        addBox(bo.x0, bo.y1, bo.x1, bo.y1 + 0.3 / ZS, 3.3, 3.55, materials.standard(0xf1f5f0, { roughness: 0.8 }), root);
        const boTex = tex(1024, 160, (g, w, h) => {
          g.fillStyle = '#9a6b45';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#5e3d22';
          g.lineWidth = 6;
          g.strokeRect(3, 3, w - 6, h - 6);
          g.fillStyle = '#2a1a0e';
          g.textBaseline = 'middle';
          g.textAlign = 'center';
          g.font = `bold 52px ${DEV}`;
          g.fillText('तिकीट घर', w * 0.22, 54);
          g.fillText('टिकट घर', w * 0.78, 54);
          g.font = `900 48px ${LAT}`;
          g.fillText('BOOKING OFFICE', w / 2, 118);
        });
        board(mat(boTex), 10, 1.55, xm, 4.75, zf + 0.06, 0, false);
      }
    }
    // Telecom lattice tower behind the station building, between the main building and the new
    // station building (seen above the roofs from the forecourt)
    {
      const tx = 36;
      const tz = 298 * ZS;
      const H = 38;
      const legs = [];
      const halfAt = (y) => 2.2 - (1.6 * y) / H;
      const steelT = materials.standard(0x9ea4a9, { metalness: 0.7, roughness: 0.4 });
      const strut = (a, b, r) => {
        const A = new THREE.Vector3(...a);
        const B = new THREE.Vector3(...b);
        const geo = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 5);
        geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
        legs.push(geo.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2));
      };
      const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
      for (const [sx, sz] of corners) strut([sx * halfAt(0), 0, sz * halfAt(0)], [sx * halfAt(H), H, sz * halfAt(H)], 0.07);
      for (let y = 0; y < H; y += 3) {
        const y2 = Math.min(H, y + 3);
        for (let k = 0; k < 4; k++) {
          const [ax, az] = corners[k];
          const [bx, bz] = corners[(k + 1) % 4];
          strut([ax * halfAt(y), y, az * halfAt(y)], [bx * halfAt(y2), y2, bz * halfAt(y2)], 0.03);
          strut([bx * halfAt(y), y, bz * halfAt(y)], [ax * halfAt(y2), y2, az * halfAt(y2)], 0.03);
          strut([ax * halfAt(y2), y2, az * halfAt(y2)], [bx * halfAt(y2), y2, bz * halfAt(y2)], 0.03);
        }
      }
      const tower = new THREE.Mesh(mergeGeometries(legs), steelT);
      legs.forEach((q) => q.dispose());
      tower.position.set(tx, 0, tz);
      tower.castShadow = true;
      root.add(tower);
      // Antenna panels and microwave dishes near the top
      for (const [a, y] of [[0, H - 2], [Math.PI / 2, H - 2], [Math.PI, H - 2], [0.8, H - 6], [3.9, H - 6]]) {
        const ant = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.12), materials.standard(0xe5e7eb, { roughness: 0.6 }));
        ant.position.set(tx + Math.cos(a) * 1.0, y, tz + Math.sin(a) * 1.0);
        ant.rotation.y = -a;
        root.add(ant);
      }
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 16).rotateZ(Math.PI / 2), materials.standard(0xf3f4f6, { roughness: 0.5 }));
      dish.position.set(tx + 1.2, H - 9, tz);
      root.add(dish);
    }
    labels.add('Main Entrance', bxc, ENTRY.face + 22, 9, 'lb', ['STN', 'ENT1']);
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
