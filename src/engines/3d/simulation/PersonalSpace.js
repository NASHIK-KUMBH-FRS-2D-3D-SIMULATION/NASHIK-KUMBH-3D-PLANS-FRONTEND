import { KY } from '../../../data/frame.js';
import { DT, PH } from '../builders/helpers3d.js';
import { OBSTACLE_SPACE } from './walkSpace.js';

/**
 * Personal space between everyone in the crowd (SIMULATED): no two people ever walk through each
 * other, as on a real platform. Each frame the walking passengers (CrowdSimulation) and the
 * waiting and pacing crowd (DenseCrowd) register where they are; then, for the next frame:
 *  - someone catching up a slower person ahead in the same direction slows to their pace and
 *    follows, or steps out round them where there is room;
 *  - two people meeting head-on each step to their own left (keep left, as in India) and pass
 *    shoulder to shoulder;
 *  - a walker reaching someone standing in the way steps round them, or stops and waits for a
 *    gap if there is none; the person standing shifts a little aside to let them by;
 *  - any two bodies closer than shoulder-to-shoulder are eased apart.
 * Sidesteps are smooth (at most a slow step's speed), stay on the floor they are on, clear of what
 * stands there and behind the yellow line, and ease back to the person's own line once clear.
 * The correction is applied one frame later (invisible at 60 fps) so each crowd draws in one pass.
 */

/** Bodies closer than this (centre to centre, m) are eased apart: two shoulders and a little air. */
export const CLEAR_M = 0.62;
/** A walker looks this far ahead (m) for someone in the way. */
const LOOK_M = 2.0;
/** Sidestep speed limit (m/s) and the largest sidestep (m) for walkers and for people standing. */
const STEP_RATE = 1.3;
const MAX_WALK = 1.0;
const MAX_STAND = 0.5;
/** How fast a sidestep eases back to the person's own line once clear (per second). */
const RELAX = 0.7;
/** Only people within this distance of the camera are resolved (the rest are a few pixels). */
const RANGE_M = 140;
const CELL = 2.0;

export class PersonalSpace {
  constructor() {
    /** @type {Array<{ s: any, x: number, z: number, y: number, dx: number, dz: number, v: number, walking: boolean }>} */
    this.agents = [];
    this.n = 0;
    this.cam = { x: 0, z: 0 };
  }

  /** Start a frame: forget last frame's people. */
  begin(camPos) {
    this.n = 0;
    this.cam.x = camPos.x;
    this.cam.z = camPos.z;
  }

  /**
   * Personal-space state kept on a person (offset of their body from their own line, speed share).
   * @param {any} s the person's own record
   */
  static state(s) {
    if (s.ps === undefined) s.ps = { ox: 0, oz: 0, brake: 1, side: 0 };
    return s.ps;
  }

  /**
   * Register someone where they are drawn this frame (their own line plus their current sidestep).
   * @param {any} s the person's record (keeps its state in s.ps)
   * @param {number} x world x (with the sidestep)
   * @param {number} y floor height
   * @param {number} z world z (with the sidestep)
   * @param {number} yaw heading (0 = +z)
   * @param {number} v walking speed now (0 standing)
   */
  add(s, x, y, z, yaw, v) {
    const ddx = x - this.cam.x;
    const ddz = z - this.cam.z;
    if (ddx * ddx + ddz * ddz > RANGE_M * RANGE_M) {
      // Out of range: let any sidestep ease back
      const st = PersonalSpace.state(s);
      st.ox *= 0.9;
      st.oz *= 0.9;
      st.brake = 1;
      return;
    }
    let a = this.agents[this.n];
    if (!a) a = this.agents[this.n] = { s: null, x: 0, z: 0, y: 0, dx: 0, dz: 1, v: 0, walking: false };
    a.s = s;
    a.x = x;
    a.z = z;
    a.y = y;
    a.dx = Math.sin(yaw);
    a.dz = Math.cos(yaw);
    a.v = v;
    a.walking = v > 0.05;
    this.n++;
  }

  /** Floor key: platform, ground, FOB deck or in between (stairs, ramps). */
  static level(y) {
    if (Math.abs(y - PH) < 0.2) return 1;
    if (y < 0.4) return 0;
    if (Math.abs(y - DT) < 0.3) return 3;
    return 2;
  }

  /**
   * Work out each person's sidestep and pace for the next frame.
   * @param {number} dt seconds
   */
  resolve(dt) {
    const step = Math.min(0.25, Math.max(0, dt));
    const n = this.n;
    if (!step || !n) return;
    const A = this.agents;
    // Flat arrays and a bucketed grid (cell CELL m, linked lists through `next`), rebuilt each frame
    if (!this.X || this.X.length < n) {
      const m = Math.max(1024, n * 2);
      this.X = new Float32Array(m);
      this.Z = new Float32Array(m);
      this.DX = new Float32Array(m);
      this.DZ = new Float32Array(m);
      this.V = new Float32Array(m);
      this.LV = new Int8Array(m);
      this.next = new Int32Array(m);
      this.head = new Int32Array(1 << 16);
    }
    const { X, Z, DX, DZ, V, LV, next, head } = this;
    head.fill(-1);
    const MASK = (1 << 16) - 1;
    const bucket = (cx, cz) => ((cx * 73856093) ^ (cz * 19349663)) & MASK;
    for (let i = 0; i < n; i++) {
      const a = A[i];
      X[i] = a.x;
      Z[i] = a.z;
      DX[i] = a.dx;
      DZ[i] = a.dz;
      V[i] = a.walking ? a.v : 0;
      LV[i] = PersonalSpace.level(a.y);
      const b = bucket(Math.floor(a.x / CELL), Math.floor(a.z / CELL));
      next[i] = head[b];
      head[b] = i;
    }
    const relax = Math.exp(-step * RELAX);
    const maxMove = STEP_RATE * step;
    const look2 = LOOK_M * LOOK_M;
    const clear2 = CLEAR_M * CLEAR_M;
    for (let i = 0; i < n; i++) {
      const st = PersonalSpace.state(A[i].s);
      const xi = X[i];
      const zi = Z[i];
      const walking = V[i] > 0;
      const dxi = DX[i];
      const dzi = DZ[i];
      const lv = LV[i];
      const cx = Math.floor(xi / CELL);
      const cz = Math.floor(zi / CELL);
      let px = 0;
      let pz = 0;
      let brake = 1;
      let lat = 0; // sidestep wanted, to the walker's left (+) or right (−), m
      const reach2 = walking ? look2 : clear2;
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gz = cz - 1; gz <= cz + 1; gz++) {
          for (let j = head[bucket(gx, gz)]; j >= 0; j = next[j]) {
            if (j === i || LV[j] !== lv) continue;
            const rx = X[j] - xi;
            const rz = Z[j] - zi;
            const d2 = rx * rx + rz * rz;
            if (d2 > reach2) continue;
            // (a bucket can hold another cell's people too: skip those outside this cell)
            if (Math.floor(X[j] / CELL) !== gx || Math.floor(Z[j] / CELL) !== gz) continue;
            const vj = V[j];
            // Bodies overlapping: ease apart, the person standing giving less ground than a walker
            if (d2 < clear2) {
              const d = Math.sqrt(d2) || 1e-3;
              const wa = walking ? 1 : 0.3;
              const wb = vj > 0 ? 1 : 0.3;
              const k = ((CLEAR_M - d) * wa) / (wa + wb) / d;
              px -= rx * k;
              pz -= rz * k;
            }
            if (!walking) continue;
            // Someone in the way ahead
            const ahead = rx * dxi + rz * dzi;
            if (ahead <= 0.05) continue;
            const side = rx * dzi - rz * dxi; // + : they are to the walker's right
            const off = side < 0 ? -side : side;
            if (off > CLEAR_M) continue;
            const dot = dxi * DX[j] + dzi * DZ[j];
            const same = vj > 0 && dot > 0.3;
            const headOn = vj > 0 && dot < -0.3;
            // Step out round them: away from the side they are on; head-on, to one's own left
            const dir = headOn ? 1 : off < 0.08 ? st.side || 1 : side > 0 ? 1 : -1;
            const need = (CLEAR_M - off) * (1 - ahead / LOOK_M) * 1.25;
            if (need > (lat < 0 ? -lat : lat)) lat = dir * need;
            st.side = dir;
            // Slow to the pace of someone just ahead going the same way, or stop short of
            // someone standing (or crossing) until the sidestep has made room
            if (ahead < 1.1) {
              const room = Math.max(0, Math.min(1, (ahead - CLEAR_M + 0.05) / 0.45));
              const k = same ? Math.max(room, Math.min(1, vj / Math.max(0.1, V[i]))) : headOn ? Math.max(room, 0.35) : room;
              if (k < brake) brake = k;
            }
          }
        }
      }
      // Sidestep: the step out sideways (to the walker's left is (dz, −dx)) is limited to a slow
      // step's speed and eases back towards the person's own line; bodies already touching are
      // eased apart at once, up to a quarter metre a frame
      let mx = st.ox * relax + dzi * lat * 0.6 - st.ox;
      let mz = st.oz * relax - dxi * lat * 0.6 - st.oz;
      const ml = Math.hypot(mx, mz);
      if (ml > maxMove) {
        mx *= maxMove / ml;
        mz *= maxMove / ml;
      }
      const pl = Math.hypot(px, pz);
      if (pl > 0.25) {
        px *= 0.25 / pl;
        pz *= 0.25 / pl;
      }
      let tx = st.ox + mx + px;
      let tz = st.oz + mz + pz;
      // On stairs, ramps and the FOB deck people keep to their line (railings): only a little give
      const lim = lv >= 2 ? 0.25 : walking ? MAX_WALK : MAX_STAND;
      const tl = Math.hypot(tx, tz);
      if (tl > lim) {
        tx *= lim / tl;
        tz *= lim / tl;
      }
      // A step further out from the person's own line must land on a place to stand on that floor
      // (clear of what stands there and, on a platform, behind the yellow line); otherwise they
      // only ease back and rely on slowing. Easing back towards their own line is always allowed.
      const out0 = st.ox * st.ox + st.oz * st.oz;
      if (lv <= 1 && tx * tx + tz * tz > out0 + 1e-4) {
        const nx = xi - st.ox + tx;
        const ny = (zi - st.oz + tz) / KY;
        const ok = lv === 1 ? OBSTACLE_SPACE.standOn(nx, ny, 0.25) : OBSTACLE_SPACE.standOnGround(nx, ny, 0.25);
        if (!ok) {
          tx = st.ox * relax;
          tz = st.oz * relax;
        }
      }
      st.ox = tx;
      st.oz = tz;
      // Pace: brake at once, pick up again over about half a second
      st.brake = brake < st.brake ? brake : Math.min(brake, st.brake + step * 2);
    }
  }
}
