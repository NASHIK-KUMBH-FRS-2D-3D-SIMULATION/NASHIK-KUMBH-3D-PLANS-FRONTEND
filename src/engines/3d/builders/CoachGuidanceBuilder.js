import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAND, cy as bandMiddle, LINE_NAMES, MAIN_LINES_Y } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { PLATS } from '../../../data/site.js';
import { PH, ZS } from './helpers3d.js';
import { underSteel } from './roofKit.js';
import { COACH_PITCH, RAKE, trainOn } from './displayRoster.js';

/**
 * Coach Guidance Display Boards (IPIS, RDSO/SPN/TC/108), as on Indian Railways platforms: a row
 * of small double-sided LED boards along each platform edge that has a track, one at every coach
 * position, each showing the due train's number and the coach that stops there (the Divyangjan /
 * ladies SLRD marked); positions beyond the rake stay dark. Hung from the shelter steel on drop
 * rods with 2.5 m clear headroom (Railway Board "Standard Signages at Stations", para 2.9:
 * platform hanging signs 2.5 m clearance), faces along the platform so a passenger looking down
 * it reads the whole row; past the shelters they stand on a pole with a bracket arm.
 * Positions and content: SIMULATED (not surveyed).
 */

/** Board centre in from the platform edge (m): clear of the edge, in front of the bench line. */
const IN_FROM_EDGE = 3.2;
/** Clear headroom under hanging platform boards (m). */
const CLEAR = 2.5;
const CAB = { w: 1.1, h: 0.42, t: 0.12 };
const FACE = { w: 1.02, h: 0.36 };
/** Atlas cells (px) and layout. */
const CELL = { w: 256, h: 96, cols: 4 };

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: any, housingMat: THREE.Material, rodMat: THREE.Material,
 *   segs: Array<{ x0: number, x1: number, y0: number, y1: number, pr: any }>,
 *   snap: (seg: { x0: number, x1: number }, x: number, z: number) => number,
 *   nearCamera: (x: number, y: number, m: number) => boolean }} o
 */
/**
 * Rows of coach-position boards: one along each platform face that serves a numbered line,
 * IN_FROM_EDGE in from the face.
 */
function boardRows() {
  const rows = [];
  for (const p of PLATS) {
    if (p.ext) continue;
    for (const [edge, out] of [
      [p.y0, -1],
      [p.y1, 1],
    ]) {
      // The main line just outside this edge, if any (the platform face it serves)
      let li = -1;
      MAIN_LINES_Y.forEach((y, i) => {
        if ((y - edge) * out > 0 && Math.abs(y - edge) < 20 && (li < 0 || Math.abs(y - edge) < Math.abs(MAIN_LINES_Y[li] - edge))) li = i;
      });
      if (li < 0) continue;
      const pf = (LINE_NAMES[li]?.match(/\d+/) ?? [''])[0];
      if (!pf) continue;
      rows.push({ p, pf, y: edge - out * (IN_FROM_EDGE / ZS) });
    }
  }
  return rows;
}

/** FOB stair / ramp / escalator footprints [x0, x1, y0, y1]: no board hangs inside an opening. */
export const stairBoxes = () =>
  FOBS.flatMap((f) =>
    f.connectors
      .filter((c) => (c.kind === 'stair' || c.kind === 'framp' || (c.kind === 'esc' && c.y0 != null)) && c.band !== 'END' && BAND[c.band])
      .map((c) => {
        const side = c.kind === 'esc' ? 1 : c.side;
        const xs = side > 0 ? f.x + 4 : f.x - 4;
        const xe = xs + side * (c.kind === 'framp' ? 24 : c.kind === 'esc' ? 29 : c.length || (side > 0 ? 20 : 24));
        const [a0, a1] = (c.kind === 'stair' || c.kind === 'esc') && c.y0 != null ? [c.y0, c.y1] : [bandMiddle(c.band) - 4, bandMiddle(c.band) + 4];
        return [Math.min(xs, xe) - 1.5, Math.max(xs, xe) + 1.5, a0 - 3, a1 + 3];
      })
  );

/**
 * Where each coach-position board goes: plan x (before snapping to the roof steel), the row,
 * its shelter segment (hung from the roof) or none (on a pole beside it, towards the platform's
 * middle). Shared with the crowd's walk space, which keeps people clear of the poles.
 * @param {Array<{ x0: number, x1: number, y0: number, y1: number }>} segs
 * @param {(x: number, y: number, m: number) => boolean} nearCamera
 */
export function coachBoardSpots(segs, nearCamera) {
  const stairs = stairBoxes();
  return boardRows().map((row) => {
    const mid = (row.p.x0 + row.p.x1) / 2;
    const first = mid - (RAKE.length * COACH_PITCH) / 2 + COACH_PITCH / 2;
    const kMin = Math.ceil((row.p.x0 + 8 - first) / COACH_PITCH);
    const kMax = Math.floor((row.p.x1 - 8 - first) / COACH_PITCH);
    const spots = [];
    for (let k = kMin; k <= kMax; k++) {
      const code = k >= 0 && k < RAKE.length ? RAKE[k] : '';
      let x = first + k * COACH_PITCH;
      const seg = segs.find((s) => x >= s.x0 + 2 && x <= s.x1 - 2 && row.y >= s.y0 && row.y <= s.y1) ?? null;
      if (!seg && nearCamera(x, row.y, 1.5)) x += 3;
      if (stairs.some(([a, b, c, d]) => x > a && x < b && row.y > c && row.y < d)) continue;
      const side = row.y > (row.p.y0 + row.p.y1) / 2 ? -1 : 1;
      spots.push({ x, code, seg, poleY: row.y + (side * (CAB.w / 2 + 0.18)) / ZS });
    }
    return { row, spots };
  });
}

export function buildCoachGuidance({ groups, materials, housingMat, rodMat, segs, snap, nearCamera }) {
  const rows = boardRows();
  if (!rows.length) return;
  const spotsOf = new Map(coachBoardSpots(segs, nearCamera).map((q) => [q.row.y + ':' + q.row.p.z, q.spots]));

  const cabinets = [];
  const rods = [];
  const dummy = new THREE.Object3D();
  const putBox = (list, x, y, z, sx, sy, sz) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  };
  const cy = PH + CLEAR + CAB.h / 2;

  for (const row of rows) {
    const t = trainOn(row.pf);
    const codes = [...RAKE, ''];
    const tex = materials.canvasTexture(CELL.w * CELL.cols, CELL.h * Math.ceil(codes.length / CELL.cols), (g) => {
      codes.forEach((code, i) => drawCell(g, (i % CELL.cols) * CELL.w, Math.floor(i / CELL.cols) * CELL.h, code, t.no, row.pf));
    });
    const rowsN = Math.ceil(codes.length / CELL.cols);
    const mat = materials.standard(0x111111, { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.4 });
    const faces = [];
    const z = row.y * ZS;
    // Coach positions: the rake stands centred on the platform; boards run the platform's length
    for (const spot of spotsOf.get(row.y + ':' + row.p.z) ?? []) {
      const { code, seg } = spot;
      let x = spot.x;
      if (seg) x = snap(seg, x, z);
      const ci = code ? RAKE.indexOf(code) : codes.length - 1;
      const u0 = ((ci % CELL.cols) * CELL.w + 3) / (CELL.w * CELL.cols);
      const u1 = ((ci % CELL.cols + 1) * CELL.w - 3) / (CELL.w * CELL.cols);
      const v1 = 1 - (Math.floor(ci / CELL.cols) * CELL.h + 3) / (CELL.h * rowsN);
      const v0 = 1 - ((Math.floor(ci / CELL.cols) + 1) * CELL.h - 3) / (CELL.h * rowsN);
      for (const sx of [-1, 1]) {
        const f = new THREE.PlaneGeometry(FACE.w, FACE.h);
        const uv = f.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
        f.rotateY((sx * Math.PI) / 2);
        f.translate(x + sx * (CAB.t / 2 + 0.004), cy, z);
        faces.push(f);
      }
      putBox(cabinets, x, cy, z, CAB.t, CAB.h, CAB.w);
      const top = cy + CAB.h / 2;
      if (seg) {
        // Two drop rods up to the shelter steel
        for (const dz of [-0.38, 0.38]) {
          const L = underSteel(seg.pr, z + dz) - top;
          if (L > 0.02) putBox(rods, x, top + L / 2, z + dz, 0.022, L, 0.022);
        }
      } else {
        // Pole beside the board (towards the platform middle) with a bracket arm over it
        const side = row.y > (row.p.y0 + row.p.y1) / 2 ? -1 : 1;
        const pz = z + side * (CAB.w / 2 + 0.18);
        const ph = top + 0.32 - PH;
        putBox(rods, x, PH + ph / 2, pz, 0.08, ph, 0.08);
        putBox(rods, x, top + 0.3, (pz + z - side * 0.38) / 2, 0.05, 0.05, Math.abs(pz - (z - side * 0.38)) + 0.05);
        for (const dz of [-0.38, 0.38]) putBox(rods, x, top + 0.15, z + dz, 0.022, 0.3, 0.022);
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(faces, false), mat);
    faces.forEach((f) => f.dispose());
    mesh.name = `CoachGuidance PF${row.pf}`;
    groups.struct.add(mesh);
  }

  const unit = new THREE.BoxGeometry(1, 1, 1);
  for (const [list, m, cast] of [
    [cabinets, housingMat, true],
    [rods, rodMat, false],
  ]) {
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(unit, m, list.length);
    list.forEach((mx, i) => im.setMatrixAt(i, mx));
    im.castShadow = cast;
    groups.struct.add(im);
  }
}

/**
 * One board's display: train number and platform small in amber at the left, the coach large in
 * red at the right, as a dot-matrix; the SLRD coach with the wheelchair (Divyangjan) symbol. An
 * empty code draws the board switched off.
 */
function drawCell(g, x0, y0, code, trainNo, pf) {
  const { w, h } = CELL;
  g.save();
  g.translate(x0, y0);
  g.fillStyle = '#07090c';
  g.fillRect(0, 0, w, h);
  if (code) {
    g.textBaseline = 'middle';
    g.shadowBlur = 6;
    g.shadowColor = '#ff8a00';
    g.fillStyle = '#ffb020';
    g.textAlign = 'left';
    g.font = 'bold 30px monospace';
    g.fillText(trainNo, 10, 30);
    g.font = 'bold 22px monospace';
    g.fillText(`PF ${pf}`, 10, 70);
    g.shadowColor = '#ff1a1a';
    g.fillStyle = '#ff3030';
    g.textAlign = 'right';
    g.font = `bold ${code.length > 3 ? 46 : 60}px monospace`;
    g.fillText(code, w - 10, h / 2 + 2);
    if (code === 'SLRD') {
      // Wheelchair symbol under the train number area
      g.strokeStyle = '#ffb020';
      g.fillStyle = '#ffb020';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(116, 22, 4, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(116, 28);
      g.lineTo(116, 44);
      g.lineTo(128, 44);
      g.lineTo(132, 56);
      g.stroke();
      g.beginPath();
      g.arc(114, 52, 9, 0.3, Math.PI * 1.7);
      g.stroke();
    }
    g.shadowBlur = 0;
  }
  // Dot-matrix mask: the characters read as separate LEDs
  g.fillStyle = code ? 'rgba(7, 9, 12, 0.7)' : 'rgba(30, 34, 40, 0.9)';
  for (let x = 0; x < w; x += 5) g.fillRect(x, 0, 1.8, h);
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1.8);
  g.strokeStyle = '#1e232a';
  g.lineWidth = 4;
  g.strokeRect(2, 2, w - 4, h - 4);
  g.restore();
}
