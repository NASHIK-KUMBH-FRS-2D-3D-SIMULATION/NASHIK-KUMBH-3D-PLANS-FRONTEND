import * as THREE from 'three';
import { EYE, DT, PH, RL, ZS } from '../builders/helpers3d.js';
import { LCS, TRACK_BAND, WORLD, X_LIMITS } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { CROSS_WALKS, PLATS, WALKS } from '../../../data/site.js';
import { STATION_ID } from '../../../data/station.js';
import { ENTRANCE } from '../../../data/structures.js';
import { LANES } from '../simulation/platformLanes.js';
import { avoidObstacles } from './walkAvoid.js';

export const FOLLOW_SPEEDS = [0.25, 0.5, 1, 1.5, 2];

/** Inside walk: field of view at eye level (as in Street View). */
const EYE_FOV = 62;
/** Free look while touring: how far the head may turn (rad) and the pause before it turns back (s). */
const LOOK_YAW = 1.6;
const LOOK_PITCH = 0.7;
const LOOK_HOLD = 2.2;
/**
 * Inside walk: moves longer than this (m) are not walked: the view fades out, a card names the next
 * part, and it fades in on the new place. The outside fly-through always glides on (no fades).
 */
const CUT_OVER_M = 30;
/**
 * Outside fly-through: steepest downward look (rad). With the 40° lens the horizon then sits about
 * three-quarters up the picture, so a band of sky always shows above the station.
 */
const SKY_PITCH = (11 * Math.PI) / 180;
/** Fade out, title card, fade in (s). */
const FADE = { out: 0.35, hold: 0.85, in: 0.5 };

/**
 * Inside walk-through at eye height: main entrance → booking hall → Platform 1 → FOB-1 stairs →
 * Platform 2 / 3 → FOB-3 stairs → Platform 4 → Devlali end. Uses the real stair links of the FOBs;
 * the line is then steered round whatever stands in the scene (see walkAvoid.js).
 * @param {Array<{ fob: string, kind: string, foot: number[], top: number[] }>} links
 */
function buildInsideSegments(links) {
  const V = (x, y, h) => new THREE.Vector3(x, h + EYE, y * ZS);
  const stair = (fob, y) => links.find((l) => l.fob === fob && l.kind === 'Stairs' && Math.abs(l.foot[1] - y) < 6);
  const a = stair('FOB1', 251);
  const b = stair('FOB1', 179);
  const c = stair('FOB3', 160.5);
  const d = stair('FOB3', 92);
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
      n: 'Platform 1 towards FOB-1',
      p: [V(-36, 251, PH), V(-62, 251, PH), P(a, 'foot')],
      sp: 3,
      ...walk,
    },
    {
      n: 'Up FOB-1, across the bridge, down to Platform 2 / 3',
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
      n: 'Up FOB-3, across the bridge, down to Platform 4',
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
      n: 'Up FOB-1: across the deck from PF-1 to PF-4',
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

/** Platforms from the station side outwards, each with its walking line (plan y) and band. */
function platformOrder() {
  const order = [
    ['PF1', 'PF1'],
    ['PF23', 'ISL'],
    ['PF4', 'PF4'],
  ];
  return order
    .map(([z, band]) => {
      const p = PLATS.find((q) => q.z === z);
      if (!p) return null;
      const lanes = LANES[band] ?? [];
      // Walk on the lane nearest the station side
      const ln = lanes.length ? lanes[lanes.length - 1] : [p.y0, p.y1];
      return { p, band, y: (ln[0] + ln[1]) / 2 };
    })
    .filter(Boolean);
}

/**
 * Inside walk for the stations other than Nashik Road: forecourt → main entrance → concourse →
 * onto the first platform, then over each FOB (stairs up, deck, stairs down) or across each foot
 * crossing to the next platform, and along the last one.
 */
function genericInside(links) {
  const V = (x, y, h) => new THREE.Vector3(x, h + EYE, y * ZS);
  const walk = { curve: 'centripetal', lookAhead: 9 };
  const plats = platformOrder();
  if (!ENTRANCE || !ENTRANCE.path.length || !plats.length) return [];
  const first = plats[0];
  const segs = [];
  // The station's own way in (porch and concourse, entry gate, or lane to the foot crossing)
  const lvl = { g: 0.1, f: 0.45, p: PH };
  const path = ENTRANCE.path;
  const end = path[path.length - 1];
  const inPts = path.map(([x, y, l]) => V(x, y, lvl[l]));
  const name = (q) => q.p.lab.split(' · ')[0].toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase());
  const how = { heritage: 'porch → booking hall', porch: 'porch → concourse', gateway: 'forecourt → entry gate', halt: 'lane → booking window' }[ENTRANCE.style];
  let at; // current [x, y]
  let onGround = end[2] !== 'p';
  if (!onGround) {
    inPts.push(V(end[0] - 4, first.y, PH));
    at = [end[0] - 4, first.y];
    segs.push({ n: `Main entrance: ${how} → ${name(first)}`, p: inPts, sp: 2.2, ...walk });
  } else {
    segs.push({ n: `Main entrance: ${how}`, p: inPts, sp: 2.2, ...walk });
    at = [end[0], end[1]];
  }
  for (let i = onGround ? 0 : 1; i < plats.length; i++) {
    const to = plats[i];
    const from = onGround ? null : plats[i - 1];
    const fobLink = (q) => links.find((l) => l.kind === 'Stairs' && l.foot[1] >= q.p.y0 && l.foot[1] <= q.p.y1);
    const a = from && fobLink(from);
    const b = a && links.find((l) => l.fob === a.fob && l.kind === 'Stairs' && l.foot[1] >= to.p.y0 && l.foot[1] <= to.p.y1);
    if (a && b) {
      const f = FOBS.find((q) => q.id === a.fob);
      const P = (l, end) => V(l[end][0], l[end][1], l[end][2]);
      segs.push({ n: `${name(from)} towards ${f.id.replace('FOB', 'FOB-')}`, p: [V(at[0], at[1], PH), V((at[0] + a.foot[0]) / 2, from.y, PH), P(a, 'foot')], sp: 3, ...walk });
      segs.push({ n: `Up ${f.id.replace('FOB', 'FOB-')}, across the bridge, down to ${name(to)}`, p: [P(a, 'foot'), P(a, 'top'), V(f.x, a.top[1], DT), V(f.x, b.top[1], DT), P(b, 'top'), P(b, 'foot')], sp: 2.4, ...walk });
      at = [b.foot[0], b.foot[1]];
    } else {
      // Foot crossing at track level between the platforms (or from the ground to the first one):
      // down the ramp in the platform face, over the rail-level deck, up the ramp on the other side
      const lv = { g: 0.1, d: RL + 0.02, p: PH };
      const cw = CROSS_WALKS.find((c) => c.notches.some((n) => n.z === to.p.z) && (from ? c.notches.some((n) => n.z === from.p.z) : c.pts[0][2] === 'g' || c.pts[c.pts.length - 1][2] === 'g'));
      let pts;
      let x = at[0];
      if (cw) {
        const onTo = (q) => q[2] === 'p' && q[1] >= to.p.y0 - 1 && q[1] <= to.p.y1 + 1;
        const path = onTo(cw.pts[0]) ? [...cw.pts].reverse() : cw.pts;
        const a0 = path[0];
        const zEnd = path[path.length - 1];
        pts = from ? [V(at[0], at[1], PH), V(a0[0], from.y, PH)] : [V(at[0], at[1], 0.1)];
        pts.push(...path.map(([px, py, l]) => V(px, py, lv[l])));
        pts.push(V(zEnd[0], to.y, PH));
        x = zEnd[0];
      } else {
        const w = WALKS.find((q) => q.pts.some(([, y]) => y >= to.p.y0 - 2 && y <= to.p.y1 + 2)) ?? null;
        x = w ? w.pts[0][0] : at[0];
        pts = from ? [V(at[0], at[1], PH), V(x, from.y, PH), V(x, from.p.y0 + 1, PH), V(x, from.p.y0 - 3, 0.3)] : [V(at[0], at[1], 0.1), V(x, at[1], 0.1)];
        pts.push(V(x, to.p.y1 + 3, 0.3), V(x, to.p.y1 - 1, PH), V(x, to.y, PH));
      }
      segs.push({ n: `${from ? name(from) : 'Ground'} → foot crossing → ${name(to)}`, p: pts, sp: 2.2, ...walk });
      at = [x, to.y];
    }
    onGround = false;
  }
  const last = plats[plats.length - 1];
  segs.push({ n: `${name(last)} to the Mumbai end`, p: [V(at[0], at[1], PH), V((at[0] + last.p.x1) / 2, last.y, PH), V(last.p.x1 - 15, last.y, PH)], sp: 3.4, ...walk });
  return segs;
}

/** Outside fly-through for the stations other than Nashik Road, from their own layout. */
function genericFollow() {
  const V = (x, y, h) => new THREE.Vector3(x, h, y * ZS);
  const [x0, x1] = X_LIMITS;
  const mid = (TRACK_BAND[0] + TRACK_BAND[1]) / 2;
  const near = WORLD[3] + 20;
  const far = TRACK_BAND[0] - 60;
  const px0 = Math.min(...PLATS.map((p) => p.x0));
  const px1 = Math.max(...PLATS.map((p) => p.x1));
  const segs = [
    {
      n: 'Whole station, Manmad end → Mumbai end',
      p: [V(x0 + 20, near, 70), V(px0, near, 60), V((px0 + px1) / 2, near, 55), V(px1, near, 60), V(x1 - 20, near, 70)],
      t: [V(x0 + 140, mid, 0), V(px0 + 40, mid, 0), V((px0 + px1) / 2 + 40, mid, 0), V(px1 + 40, mid, 0), V(x1 - 60, mid, 0)],
      sp: 16,
    },
    {
      n: 'Back along the far side',
      p: [V(px1 + 120, far, 26), V(px1, far, 22), V((px0 + px1) / 2, far, 20), V(px0, far, 22), V(px0 - 120, far, 26)],
      t: [V(px1 + 40, mid, 2), V(px1 - 80, mid, 2), V((px0 + px1) / 2 - 80, mid, 2), V(px0 - 80, mid, 2), V(px0 - 160, mid, 2)],
      sp: 14,
    },
  ];
  for (const q of platformOrder()) {
    const y = q.y;
    segs.push({
      n: `${q.p.lab.split(' · ')[0].toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase())} at eye level (Manmad → Mumbai)`,
      p: [V(q.p.x0 + 10, y, PH + EYE), V(q.p.x0 + (q.p.x1 - q.p.x0) * 0.35, y, PH + EYE), V(q.p.x0 + (q.p.x1 - q.p.x0) * 0.7, y, PH + EYE), V(q.p.x1 - 10, y, PH + EYE)],
      t: [V(q.p.x0 + 50, y - 4, PH + EYE), V(q.p.x0 + (q.p.x1 - q.p.x0) * 0.35 + 40, y - 4, PH + EYE), V(q.p.x0 + (q.p.x1 - q.p.x0) * 0.7 + 40, y - 4, PH + EYE), V(q.p.x1 + 30, y - 4, PH + EYE)],
      sp: 5.5,
    });
  }
  for (const f of FOBS) {
    segs.push({
      n: `Across ${f.id.replace('FOB', 'FOB-')} deck`,
      p: [V(f.x - 30, f.bot + 10, DT + 6), V(f.x, f.bot - 4, DT + EYE), V(f.x, (f.top + f.bot) / 2, DT + EYE), V(f.x, f.top + 4, DT + EYE)],
      t: [V(f.x, f.bot - 4, DT), V(f.x, (f.top + f.bot) / 2, DT + EYE), V(f.x, f.top + 4, DT + EYE), V(f.x, f.top - 30, DT)],
      sp: 3,
    });
  }
  for (const l of LCS) {
    segs.push({
      n: `${l.name}`,
      p: [V(l.x - 80, near, 30), V(l.x - 30, TRACK_BAND[1] + 40, 18), V(l.x + 30, TRACK_BAND[1] + 30, 14)],
      t: [V(l.x - 20, mid, 0), V(l.x, mid, 0), V(l.x + 10, mid, 0)],
      sp: 10,
    });
  }
  return segs;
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
 * While it plays the viewer can look around (drag; the view turns back to the route shortly after
 * letting go), pause / resume (Space), step back / on (← / →) or go straight to any part. Moving to
 * a distant part is a clean cut — fade, a card naming the part, fade in — instead of a long sweep.
 * The Inside walk is seen at eye level with a wider lens and a steady, level view.
 */
export class FollowMode {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('../core/CameraManager.js').CameraManager} cameraManager
   * @param {(state: { active: boolean, partName: string, partIndex: number, totalParts: number, speed: number, paused: boolean, regionId: string | null }) => void} onUpdate
   */
  constructor(camera, cameraManager, onUpdate, links = [], obstacleRoots = () => [], dom = null) {
    this.links = links;
    this.dom = dom;
    // Cut card over the 3D view (under the controls)
    this.card = null;
    if (dom && typeof document !== 'undefined') {
      const c = document.createElement('div');
      c.className = 'fol-cut';
      c.setAttribute('aria-hidden', 'true');
      c.innerHTML = '<div class="fol-cut-card"><small></small><b></b><span></span></div>';
      (dom.parentElement ?? document.body).appendChild(c);
      this.card = c;
    }
    this.freeLook = { yaw: 0, pitch: 0, idle: 0, drag: null };
    this._onDown = (e) => {
      if (!this.state || e.button !== 0) return;
      this.freeLook.drag = { x: e.clientX, y: e.clientY };
    };
    this._onMove = (e) => {
      const d = this.freeLook.drag;
      if (!this.state || !d) return;
      const k = 0.0042 * (60 / this.camera.fov);
      this.freeLook.yaw = THREE.MathUtils.clamp(this.freeLook.yaw - (e.clientX - d.x) * k, -LOOK_YAW, LOOK_YAW);
      this.freeLook.pitch = THREE.MathUtils.clamp(this.freeLook.pitch - (e.clientY - d.y) * k, -LOOK_PITCH, LOOK_PITCH);
      this.freeLook.idle = 0;
      d.x = e.clientX;
      d.y = e.clientY;
    };
    this._onUp = () => {
      this.freeLook.drag = null;
    };
    this._onKey = (e) => {
      if (!this.state || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.code === 'Space') this.togglePause();
      else if (e.key === 'ArrowRight') this.jump(1);
      else if (e.key === 'ArrowLeft') this.jump(-1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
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
    const NK = STATION_ID === 'nashik';
    let route = kind === 'inside' ? (NK ? buildInsideSegments(this.links) : genericInside(this.links)) : NK ? buildFollowSegments() : genericFollow();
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
      // Fine arc-length table (~10 cm) so the speed along a long, bent part does not ripple
      const chord = s.p.reduce((a, q, k) => (k ? a + q.distanceTo(s.p[k - 1]) : 0), 0);
      cp.arcLengthDivisions = Math.max(200, Math.ceil(chord * 10));
      if (ct) ct.arcLengthDivisions = cp.arcLengthDivisions;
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
      fade: null,
    };
    // From far away: fade into the first part instead of flying a long arc to it (inside walk
    // only; the outside fly-through glides there, with no blink)
    if (hop > CUT_OVER_M && kind === 'inside') this._cut(this.state.i, this.state.u);
    this.cameraManager.controls.enabled = false;
    // Eye level: a wider lens, as people see; aerial keeps the camera's own
    this.savedFov = this.camera.fov;
    if (kind === 'inside') {
      this.camera.fov = EYE_FOV;
      this.camera.updateProjectionMatrix();
    }
    Object.assign(this.freeLook, { yaw: 0, pitch: 0, idle: 0, drag: null });
    this._listen(true);
    this.emit();
  }

  /** Free look and keyboard while touring. */
  _listen(on) {
    const f = on ? 'addEventListener' : 'removeEventListener';
    this.dom?.[f]('pointerdown', this._onDown);
    window[f]('pointermove', this._onMove);
    window[f]('pointerup', this._onUp);
    window[f]('keydown', this._onKey, true);
  }

  /**
   * Step on (+1) or back (−1), like a media player: back restarts the current part unless it has
   * only just begun.
   */
  jump(dir) {
    const st = this.state;
    if (!st) return;
    if (dir < 0 && st.u > 0.12) return this.goTo(st.i);
    this.goTo(st.i + dir);
  }

  /** Go to the start of part `i` (a glide when close by, otherwise a cut). */
  goTo(i) {
    const st = this.state;
    if (!st) return;
    i = THREE.MathUtils.clamp(Math.round(i), 0, st.segments.length - 1);
    const from = st.smoothPos ?? this.camera.position;
    const hop = from.distanceTo(st.segments[i].cp.getPointAt(0));
    if ((hop > CUT_OVER_M && st.kind === 'inside') || i === st.i) {
      this._cut(i, 0);
      return;
    }
    st.i = i;
    st.u = 0;
    st.fromPos = from.clone();
    st.fromLook = st.look.clone();
    st.blend = 0;
    st.blendDur = st.kind === 'inside' ? THREE.MathUtils.clamp(hop / 12, 0.8, 2.2) : THREE.MathUtils.clamp(hop / 45, 1.2, 5);
    st.blendLift = st.kind === 'inside' ? 0 : liftFor(hop);
    this.emit();
  }

  /** Fade out here, show the card for part `i`, then fade in at its point `u`. */
  _cut(i, u) {
    const st = this.state;
    st.fade = { phase: 'out', t: 0, to: i, u };
    this.emit();
  }

  /** Card text for part `i`. */
  _title(i) {
    if (!this.card) return;
    const st = this.state;
    const [small, b, span] = this.card.firstElementChild.children;
    small.textContent = st.kind === 'inside' ? 'Follow · Inside walk' : 'Follow · Outside fly-through';
    b.textContent = st.segments[i].n;
    span.textContent = `Part ${i + 1} of ${st.segments.length}`;
  }

  /** Advance a cut; returns true while the camera should hold still. */
  _fadeStep(sdt) {
    const st = this.state;
    const f = st.fade;
    if (!f) return false;
    f.t += sdt;
    if (f.phase === 'out') {
      this._opacity(Math.min(1, f.t / FADE.out));
      if (f.t >= FADE.out) {
        // Under cover: move to the new part at once, facing along it
        st.i = f.to;
        st.u = f.u;
        st.blend = 1;
        st.smoothed = false;
        this._title(f.to);
        this.card?.classList.add('show');
        Object.assign(f, { phase: 'hold', t: 0 });
        this.emit();
      }
      return true;
    }
    if (f.phase === 'hold') {
      this._opacity(1);
      if (f.t >= FADE.hold) Object.assign(f, { phase: 'in', t: 0 });
      return false; // place the camera (it does not advance while held)
    }
    this._opacity(1 - Math.min(1, f.t / FADE.in));
    if (f.t >= FADE.in) {
      st.fade = null;
      this.card?.classList.remove('show');
      this._opacity(0);
    }
    return false;
  }

  _opacity(v) {
    if (this.card) this.card.style.opacity = String(v);
  }

  stop(flyOverview = false) {
    if (!this.state) return;
    this._listen(false);
    this._opacity(0);
    this.card?.classList.remove('show');
    if (this.savedFov && this.camera.fov !== this.savedFov) {
      this.camera.fov = this.savedFov;
      this.camera.updateProjectionMatrix();
    }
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

    // A cut in progress: hold still while fading out; no progress while its card shows
    if (this._fadeStep(sdt)) return;
    const holding = st.fade?.phase === 'hold';
    const s = st.segments[st.i];
    const du = st.paused || holding ? 0 : Math.min(1 - st.u, (sdt * 1000 * st.speed) / s.dur);
    st.u += du;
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
    // Steady eye: no step bob or sway (at eye level it reads as the view shaking)
    this.camera.position.copy(st.smoothPos);
    // Free look: turn the head from the route's view; it eases back after a short pause
    const fl = this.freeLook;
    if (!fl.drag) {
      fl.idle += sdt;
      if (fl.idle > LOOK_HOLD) {
        const k = 1 - Math.exp(-sdt * 1.8);
        fl.yaw -= fl.yaw * k;
        fl.pitch -= fl.pitch * k;
      }
    }
    // Outside fly-through: the aerial view looks down no steeper than SKY_PITCH, so the horizon
    // and the sky stay in the top of the picture while the station fills the rest
    const gaze = st.kind === 'outside' ? this._skyGaze(st.look) : st.look;
    if (Math.abs(fl.yaw) > 1e-4 || Math.abs(fl.pitch) > 1e-4) {
      const dir = (this._tmpD ?? (this._tmpD = new THREE.Vector3())).subVectors(gaze, this.camera.position);
      const dist = dir.length();
      dir.normalize();
      dir.applyAxisAngle(this._up ?? (this._up = new THREE.Vector3(0, 1, 0)), fl.yaw);
      const right = (this._tmpR ?? (this._tmpR = new THREE.Vector3())).crossVectors(dir, this._up).normalize();
      dir.applyAxisAngle(right, fl.pitch);
      this.camera.lookAt(this.camera.position.clone().addScaledVector(dir, dist));
    } else {
      this.camera.lookAt(gaze);
    }

    if (u >= 1 && !st.fade) {
      if (st.i + 1 >= st.segments.length) {
        this.stop(true);
        return;
      }
      const next = st.segments[st.i + 1];
      const hop = st.smoothPos.distanceTo(next.cp.getPointAt(0));
      if (hop > CUT_OVER_M && st.kind === 'inside') {
        // Walking: a different place is a cut (fade, card, fade in) rather than a walk through walls
        this._cut(st.i + 1, 0);
      } else {
        // Carry straight on: a continuous walk, or for the outside fly-through a smooth glide
        // over to the next part, arcing up over the roofs on a long hop (no fade, no blink)
        const fly = st.kind !== 'inside';
        st.i++;
        st.u = 0;
        st.fromPos = st.smoothPos.clone();
        st.fromLook = st.look.clone();
        st.blend = 0;
        st.blendDur = fly ? THREE.MathUtils.clamp(hop / 45, 1.2, 5) : THREE.MathUtils.clamp(hop / 12, 0.8, 2.2);
        st.blendLift = fly ? liftFor(hop) : 0;
        this.emit();
      }
    }
  }

  /**
   * The route's look point raised, where needed, so the view looks down no steeper than SKY_PITCH
   * (same compass heading and distance): the sky stays in view over the station.
   * @param {THREE.Vector3} look
   */
  _skyGaze(look) {
    const pos = this.camera.position;
    const g = (this._gaze ?? (this._gaze = new THREE.Vector3())).copy(look);
    const dx = g.x - pos.x;
    const dz = g.z - pos.z;
    const flat = Math.hypot(dx, dz);
    if (flat < 1e-3) return g;
    const minY = pos.y - flat * Math.tan(SKY_PITCH);
    if (g.y < minY) g.y = minY;
    return g;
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
        parts: [],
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
      parts: this.state.segments.map((x) => x.n),
    });
  }
}
