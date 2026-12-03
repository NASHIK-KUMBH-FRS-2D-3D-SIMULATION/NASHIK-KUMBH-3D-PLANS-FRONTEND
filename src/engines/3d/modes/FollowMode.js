import * as THREE from 'three';
import { EYE, DT, PH, ZS } from '../builders/helpers3d.js';

export const FOLLOW_SPEEDS = [0.25, 0.5, 1, 1.5, 2];

function buildFollowSegments() {
  const V = (x, y, h) => new THREE.Vector3(x, h, y * ZS);
  return [
    {
      n: 'Whole station, Manmad end → Devlali end',
      p: [V(-620, 520, 90), V(-200, 520, 85), V(300, 520, 85), V(800, 520, 85), V(1330, 520, 90)],
      t: [V(-480, 170, 0), V(-60, 170, 0), V(440, 170, 0), V(940, 170, 0), V(1260, 170, 0)],
      sp: 18,
    },
    {
      n: 'Back along PF-4 side: LC → PF-4 end → reservation counter',
      p: [V(1230, -60, 30), V(900, -60, 24), V(480, -40, 22), V(0, -40, 20), V(-260, -30, 24)],
      t: [V(1150, 60, 2), V(820, 60, 2), V(400, 80, 2), V(-80, 80, 2), V(-330, 80, 2)],
      sp: 14,
    },
    {
      n: 'Platform 1 at eye level (Manmad → Devlali)',
      p: [V(-420, 262, PH + EYE), V(-200, 262, PH + EYE), V(0, 262, PH + EYE), V(195, 262, PH + EYE)],
      t: [V(-380, 258, PH + EYE), V(-160, 258, PH + EYE), V(40, 258, PH + EYE), V(235, 258, PH + EYE)],
      sp: 5.5,
    },
    {
      n: 'Holding-area exit walkway → PF-1 (reverse: pilgrims path)',
      p: [V(420, 470, EYE + 2), V(380, 410, EYE + 1), V(420, 341, EYE), V(211, 341, EYE), V(211, 262, EYE)],
      t: [V(400, 430, EYE), V(410, 360, EYE), V(300, 341, EYE), V(211, 300, EYE), V(195, 253, PH + EYE)],
      sp: 4,
    },
    {
      n: 'Up FOB-3: across the deck from PF-1 to PF-4',
      p: [V(-80, 251, PH + EYE), V(-112, 251, DT + EYE), V(-116, 200, DT + EYE), V(-116, 60, DT + EYE), V(-150, 32, EYE + 2)],
      t: [V(-112, 251, DT), V(-116, 230, DT + EYE), V(-116, 150, DT + EYE), V(-116, 30, DT + EYE), V(-170, 32, 1)],
      sp: 3,
    },
    {
      n: 'Yards, goods line and the level crossing',
      p: [V(330, 420, 40), V(700, 420, 40), V(1000, 420, 30), V(1240, 380, 25)],
      t: [V(400, 280, 0), V(760, 300, 0), V(1060, 300, 0), V(1240, 170, 0)],
      sp: 14,
    },
  ];
}

/**
 * Arc-length progress with gentle acceleration and braking over the first and last `r` of a part.
 * @param {number} u 0..1 @param {number} r ramp fraction
 */
function ease(u, r) {
  const v = 1 / (1 - r); // cruise speed so the total distance still comes out at 1
  if (u < r) return (v * u * u) / (2 * r);
  if (u > 1 - r) return 1 - (v * (1 - u) * (1 - u)) / (2 * r);
  return v * (u - r / 2);
}

/**
 * Six-part Catmull-Rom fly-through across the station with speed, pause, and region marker sync.
 */
export class FollowMode {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('../core/CameraManager.js').CameraManager} cameraManager
   * @param {(state: { active: boolean, partName: string, partIndex: number, totalParts: number, speed: number, paused: boolean, regionId: string | null }) => void} onUpdate
   */
  constructor(camera, cameraManager, onUpdate) {
    this.camera = camera;
    this.cameraManager = cameraManager;
    this.onUpdate = onUpdate;
    this.state = null;
    /** Where the last run was stopped, so the next start resumes from there. */
    this.resume = null;
  }

  get active() {
    return !!this.state;
  }

  start() {
    if (this.state) return;
    const segments = buildFollowSegments().map((s) => {
      const cp = new THREE.CatmullRomCurve3(s.p);
      const ct = new THREE.CatmullRomCurve3(s.t);
      const len = cp.getLength();
      return { ...s, cp, ct, len, dur: (len / s.sp) * 1000 };
    });
    const r = this.resume;
    const look = new THREE.Vector3();
    this.camera.getWorldDirection(look);
    const startSeg = segments[r ? r.i : 0];
    const hop = this.camera.position.distanceTo(startSeg.cp.getPointAt(ease(r ? r.u : 0, 0.12)));
    this.state = {
      segments,
      i: r ? r.i : 0,
      u: r ? r.u : 0,
      speed: r ? r.speed : 1,
      paused: false,
      curRegion: null,
      look,
      // Glide from wherever the camera is now onto the route
      blend: 0,
      blendDur: THREE.MathUtils.clamp(hop / 220, 1.6, 5),
      fromPos: this.camera.position.clone(),
      fromLook: this.camera.position.clone().addScaledVector(look, 60),
    };
    this.cameraManager.controls.enabled = false;
    this.emit();
  }

  stop(flyOverview = false) {
    if (!this.state) return;
    const { i, u, speed } = this.state;
    this.resume = flyOverview ? null : { i, u, speed };
    this.state = null;
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    const k = d.y < -0.05 ? Math.min(400, -this.camera.position.y / d.y) : 40;
    const tgt = this.camera.position.clone().addScaledVector(d, k);
    tgt.y = Math.max(0, tgt.y);
    this.cameraManager.controls.enabled = true;
    this.cameraManager.controls.setLookAt(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      tgt.x,
      tgt.y,
      tgt.z,
      false
    );
    if (flyOverview) this.cameraManager.flyToRegion(null);
    this.emit();
  }

  togglePause() {
    if (!this.state) return;
    this.state.paused = !this.state.paused;
    this.emit();
  }

  slower() {
    if (!this.state) return;
    const idx = FOLLOW_SPEEDS.indexOf(this.state.speed);
    this.state.speed = FOLLOW_SPEEDS[Math.max(0, idx - 1)];
    this.emit();
  }

  faster() {
    if (!this.state) return;
    const idx = FOLLOW_SPEEDS.indexOf(this.state.speed);
    this.state.speed = FOLLOW_SPEEDS[Math.min(FOLLOW_SPEEDS.length - 1, idx + 1)];
    this.emit();
  }

  setRegion(regionId) {
    if (!this.state || this.state.curRegion === regionId) return;
    this.state.curRegion = regionId;
    this.emit();
  }

  /**
   * Advance along the route. Motion is smoothed so it never jerks: each part eases in and out, the camera glides between parts instead of
   * cutting, and the view direction trails the route slightly like a camera operator's pan.
   * @param {number} dt
   */
  update(dt) {
    if (!this.state) return;
    const st = this.state;
    // Real frame time keeps on-screen speed steady; a stalled frame is capped so it can't leap
    const sdt = Math.min(dt, 0.1);

    const s = st.segments[st.i];
    if (!st.paused) st.u = Math.min(1, st.u + (sdt * 1000 * st.speed) / s.dur);
    const u = st.u;
    const e = ease(u, Math.min(0.12, 40 / s.len));
    const pos = s.cp.getPointAt(e);
    const look = s.ct.getPointAt(e);
    if (st.blend < 1) {
      st.blend = Math.min(1, st.blend + sdt / st.blendDur);
      const k = st.blend * st.blend * (3 - 2 * st.blend);
      pos.lerpVectors(st.fromPos, pos, k);
      look.lerpVectors(st.fromLook, look, k);
    }
    // Light damping on position, a little more on the view direction
    const kp = 1 - Math.exp(-sdt * 10);
    const kl = 1 - Math.exp(-sdt * 4);
    if (!st.smoothed) {
      st.smoothPos = pos.clone();
      st.look.copy(look);
      st.smoothed = true;
    } else {
      st.smoothPos.lerp(pos, kp);
      st.look.lerp(look, kl);
    }
    this.camera.position.copy(st.smoothPos);
    this.camera.lookAt(st.look);

    if (u >= 1) {
      st.i++;
      st.u = 0;
      if (st.i >= st.segments.length) {
        this.stop(true);
      } else {
        // Glide from here to the start of the next part (longer hops take longer)
        const next = st.segments[st.i];
        const hop = st.smoothPos.distanceTo(next.cp.getPointAt(0));
        st.fromPos = st.smoothPos.clone();
        st.fromLook = st.look.clone();
        st.blend = 0;
        st.blendDur = THREE.MathUtils.clamp(hop / 120, 1.4, 4.5);
        this.emit();
      }
    }
  }

  emit() {
    if (!this.state) {
      this.onUpdate({
        active: false,
        partName: '',
        partIndex: 0,
        totalParts: 6,
        speed: 1,
        paused: false,
        regionId: null,
      });
      return;
    }
    const seg = this.state.segments[this.state.i];
    this.onUpdate({
      active: true,
      partName: seg.n,
      partIndex: this.state.i + 1,
      totalParts: this.state.segments.length,
      speed: this.state.speed,
      paused: this.state.paused,
      regionId: this.state.curRegion,
    });
  }
}
