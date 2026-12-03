import * as THREE from 'three';
import { EYE, DT, PH, ZS } from '../builders/helpers3d.js';
import { avoidObstacles } from './walkAvoid.js';

export const FOLLOW_SPEEDS = [0.25, 0.5, 1, 1.5, 2];

/**
 * Inside walk-through at eye height: main entrance → booking hall → Platform 1 → FOB-3 stairs →
 * Platform 2 / 3 → FOB-5 stairs → Platform 4 → Devlali end. Uses the real stair links of the FOBs;
 * the line is then steered round whatever stands in the scene (see walkAvoid.js).
 * @param {Array<{ fob: string, kind: string, foot: number[], top: number[] }>} links
 */
function buildInsideSegments(links) {
  const V = (x, y, h) => new THREE.Vector3(x, h + EYE, y * ZS);
  const stair = (fob, y) => links.find((l) => l.fob === fob && l.kind === 'Stairs' && Math.abs(l.foot[1] - y) < 6);
  const a = stair('FOB3', 251);
  const b = stair('FOB3', 179);
  const c = stair('FOB5', 160.5);
  const d = stair('FOB5', 92);
  if (!a || !b || !c || !d) return [];
  const P = (l, end) => V(l[end][0], l[end][1], l[end][2]);
  const walk = { curve: 'centripetal', lookAhead: 9 };
  return [
    {
      n: 'Main entrance → booking hall → Platform 1',
      // Starts in the forecourt facing the entrance, walks in through the doorway, across the
      // concourse, out of the platform doorway and up the steps onto Platform 1
      p: [
        V(-13, 410, 0.1),
        V(-13, 372, 0.1),
        V(-13, 344, 0.1),
        V(-13, 330, 0.05),
        V(-13, 316, 0.05),
        V(-13, 296, 0.05),
        V(-13, 282, 0.05),
        V(-13, 279.6, 0.07),
        V(-13, 271, PH),
        V(-14, 264, PH),
        V(-22, 254, PH),
        V(-36, 251, PH),
      ],
      sp: 2.2,
      ...walk,
    },
    {
      n: 'Platform 1 towards FOB-3',
      p: [V(-36, 251, PH), V(-62, 251, PH), P(a, 'foot')],
      sp: 3,
      ...walk,
    },
    {
      n: 'Up FOB-3, across the bridge, down to Platform 2 / 3',
      p: [P(a, 'foot'), P(a, 'top'), V(-114, 240, DT), V(-114, 190, DT), P(b, 'top'), P(b, 'foot')],
      sp: 2.4,
      ...walk,
    },
    {
      n: 'Platform 2 / 3 towards the Devlali end',
      p: [P(b, 'foot'), V(-60, 179, PH), V(40, 179, PH), V(138, 179, PH), V(150, 163, PH), P(c, 'foot')],
      sp: 3.2,
      ...walk,
    },
    {
      n: 'Up FOB-5, across the bridge, down to Platform 4',
      p: [P(c, 'foot'), P(c, 'top'), V(183, 150, DT), V(183, 100, DT), P(d, 'top'), P(d, 'foot'), V(152, 86, PH)],
      sp: 2.4,
      ...walk,
    },
    {
      n: 'Platform 4 to the Devlali end',
      p: [V(152, 86, PH), V(260, 86, PH), V(460, 86, PH)],
      sp: 3.4,
      ...walk,
    },
  ];
}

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

/** Height of the arc for a glide of `hop` metres onto the route (short steps stay level). */
const liftFor = (hop) => (hop > 12 ? THREE.MathUtils.clamp(hop * 0.25, 6, 40) : 0);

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
  constructor(camera, cameraManager, onUpdate, links = [], obstacleRoots = () => []) {
    this.links = links;
    /** Scene groups whose objects the Inside walk keeps clear of. */
    this.obstacleRoots = obstacleRoots;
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

  /** 'inside' (eye-level walk) or 'outside' (aerial fly-through), or null when stopped. */
  get kind() {
    return this.state?.kind ?? null;
  }

  /** @param {'inside' | 'outside'} [kind] */
  start(kind = 'outside') {
    if (this.state) return;
    let route = kind === 'inside' ? buildInsideSegments(this.links) : buildFollowSegments();
    if (!route.length) return;
    if (kind === 'inside') {
      // Walk round whatever stands in the way, like a person: never through walls, poles or kiosks
      const V = (x, y, h) => new THREE.Vector3(x, h + EYE, y * ZS);
      const anchors = this.links.flatMap((l) => [V(l.foot[0], l.foot[1], l.foot[2]), V(l.top[0], l.top[1], l.top[2])]);
      route = avoidObstacles(route, this.obstacleRoots(), [0.07, PH, DT], EYE, anchors);
    }
    const segments = route.map((s) => {
      const cp = new THREE.CatmullRomCurve3(s.p, false, s.curve ?? 'catmullrom', 0.5);
      const ct = s.t ? new THREE.CatmullRomCurve3(s.t) : null;
      const len = cp.getLength();
      return { ...s, cp, ct, len, dur: (len / s.sp) * 1000 };
    });
    // Resume only a run of the same kind
    const r = this.resume?.kind === kind ? this.resume : null;
    const look = new THREE.Vector3();
    this.camera.getWorldDirection(look);
    const startSeg = segments[r ? r.i : 0];
    const hop = this.camera.position.distanceTo(startSeg.cp.getPointAt(ease(r ? r.u : 0, 0.12)));
    this.state = {
      kind,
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
      blendLift: liftFor(hop),
      fromPos: this.camera.position.clone(),
      fromLook: this.camera.position.clone().addScaledVector(look, 60),
    };
    this.cameraManager.controls.enabled = false;
    this.emit();
  }

  stop(flyOverview = false) {
    if (!this.state) return;
    const { i, u, speed, kind } = this.state;
    this.resume = flyOverview ? null : { kind, i, u, speed };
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
    const look = s.ct ? s.ct.getPointAt(e) : this.ahead(s, e, pos);
    if (st.blend < 1) {
      st.blend = Math.min(1, st.blend + sdt / st.blendDur);
      const k = st.blend * st.blend * (3 - 2 * st.blend);
      pos.lerpVectors(st.fromPos, pos, k);
      look.lerpVectors(st.fromLook, look, k);
      // Longer hops arc up and over instead of cutting through buildings at eye level
      pos.y += Math.sin(Math.PI * k) * (st.blendLift ?? 0);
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
        st.blendLift = liftFor(hop);
        this.emit();
      }
    }
  }

  /** Walking gaze: a point `lookAhead` metres further along the route, half-levelled to eye height. */
  ahead(s, e, pos) {
    const du = s.lookAhead / s.len;
    const u2 = Math.min(1, e + du);
    const p = s.cp.getPointAt(u2);
    if (e + du > 1) p.addScaledVector(s.cp.getTangentAt(1), (e + du - 1) * s.len);
    p.y = pos.y + (p.y - pos.y) * 0.5;
    return p;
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
        kind: null,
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
      kind: this.state.kind,
    });
  }
}
