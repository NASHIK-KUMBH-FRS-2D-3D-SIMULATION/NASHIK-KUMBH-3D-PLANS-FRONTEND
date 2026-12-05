import * as THREE from 'three';

/**
 * Motion-capture walking for the station's passengers (clips from Microsoft Rocketbox, MIT licence;
 * see public/models/rocketbox/LICENSE.md).
 *
 * A clip is captured on a 3ds Max Biped skeleton; the passengers are Ready Player Me rigs dressed
 * as Indian travellers (and a few Rocketbox people with their own Biped skeleton). The walk is
 * carried across by bone direction: in every sampled pose each limb segment of the passenger is
 * turned to point the way the captured segment points (upper arm → elbow, thigh → knee, …), the
 * pelvis takes the captured pelvis orientation, height bob and side sway (scaled to the leg
 * length). Rest-pose differences between the skeletons (T- vs A-pose) therefore do not matter,
 * and the captured rhythm, heel strike, knee give, arm swing and weight shift are kept.
 *
 * One gait cycle (left heel strike to the next) is cut from the clip and resampled into `n` poses
 * of local bone rotations, played back by phase. The clip's own walking speed gives the distance
 * covered per cycle, so feet stay planted at any crowd walking speed.
 */

/** Joint roles: [Biped name (normalised), Ready Player Me name]. */
const ROLES = {
  hips: ['pelvis', 'Hips'],
  spine: ['spine', 'Spine'],
  spine1: ['spine1', 'Spine1'],
  spine2: ['spine2', 'Spine2'],
  neck: ['neck', 'Neck'],
  head: ['head', 'Head'],
  lClav: ['lclavicle', 'LeftShoulder'],
  lArm: ['lupperarm', 'LeftArm'],
  lFore: ['lforearm', 'LeftForeArm'],
  lHand: ['lhand', 'LeftHand'],
  rClav: ['rclavicle', 'RightShoulder'],
  rArm: ['rupperarm', 'RightArm'],
  rFore: ['rforearm', 'RightForeArm'],
  rHand: ['rhand', 'RightHand'],
  lThigh: ['lthigh', 'LeftUpLeg'],
  lCalf: ['lcalf', 'LeftLeg'],
  lFoot: ['lfoot', 'LeftFoot'],
  lToe: ['ltoe0', 'LeftToeBase'],
  rThigh: ['rthigh', 'RightUpLeg'],
  rCalf: ['rcalf', 'RightLeg'],
  rFoot: ['rfoot', 'RightFoot'],
  rToe: ['rtoe0', 'RightToeBase'],
};

/** Segments turned by direction, parents before children: [joint, the joint it points to]. */
const SEGMENTS = [
  ['spine', 'spine1'],
  ['spine1', 'spine2'],
  ['spine2', 'neck'],
  ['neck', 'head'],
  ['lClav', 'lArm'],
  ['lArm', 'lFore'],
  ['lFore', 'lHand'],
  ['rClav', 'rArm'],
  ['rArm', 'rFore'],
  ['rFore', 'rHand'],
  ['lThigh', 'lCalf'],
  ['lCalf', 'lFoot'],
  ['lFoot', 'lToe'],
  ['rThigh', 'rCalf'],
  ['rCalf', 'rFoot'],
  ['rFoot', 'rToe'],
];

/** "Bip01 L UpperArm" / "Bip01_L_UpperArm" / "mixamorig:LeftArm" → comparable keys. */
const bipedKey = (name) =>
  name
    .toLowerCase()
    .replace(/^.*?bip0?\d/, '')
    .replace(/[^a-z0-9]/g, '');

/** Find the bones of a skeleton by role. `kind` 0: Biped, 1: Ready Player Me. */
export function bonesByRole(root, kind) {
  const all = {};
  root.traverse((o) => {
    if (!o.isBone && o.type !== 'Bone' && !(kind === 0 && /bip0?\d/i.test(o.name))) return;
    all[kind === 0 ? bipedKey(o.name) : o.name] = o;
  });
  const out = {};
  for (const [role, names] of Object.entries(ROLES)) {
    const b = all[names[kind]];
    if (b) out[role] = b;
  }
  return out;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();

/** World position of a bone. */
const wp = (b, out) => b.getWorldPosition(out);

/**
 * Body frame of a skeleton pose: right = hips→… from left to right thigh, up = pelvis → neck,
 * forward = right × up. Returned as a rotation (basis matrix → quaternion).
 */
function bodyFrame(B, out) {
  const l = wp(B.lThigh, new THREE.Vector3());
  const r = wp(B.rThigh, new THREE.Vector3());
  const p = wp(B.hips, new THREE.Vector3());
  const n = wp(B.neck ?? B.spine2, new THREE.Vector3());
  const right = r.sub(l).normalize();
  const up = n.sub(p);
  up.addScaledVector(right, -up.dot(right)).normalize();
  const fwd = new THREE.Vector3().crossVectors(right, up).normalize();
  return out.setFromRotationMatrix(_m1.makeBasis(right, up, fwd));
}

/**
 * A loaded clip on its own skeleton, ready to sample.
 * @param {THREE.Object3D} scene the clip's skeleton (and any mesh)
 * @param {THREE.AnimationClip} clip
 */
export function mocapSource(scene, clip) {
  scene.updateMatrixWorld(true);
  const B = bonesByRole(scene, 0);
  const missing = ['hips', 'lThigh', 'rThigh', 'lCalf', 'rCalf', 'lFoot', 'rFoot', 'lArm', 'rArm', 'lFore', 'rFore', 'spine'].filter((k) => !B[k]);
  if (missing.length) throw new Error(`mocap skeleton lacks ${missing.join(', ')}`);
  const mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(clip);
  action.play();
  const at = (t) => {
    mixer.setTime(t);
    scene.updateMatrixWorld(true);
  };
  return { scene, clip, B, mixer, at, duration: clip.duration };
}

/**
 * Find one gait cycle in a walk clip: from a left heel strike (left foot furthest forward of the
 * pelvis) to the next, and the walking speed (how fast a planted foot travels backwards).
 * @returns {{ t0: number, period: number, cycleDist: number }}
 */
export function findCycle(src) {
  const { at, B, duration } = src;
  const N = Math.max(60, Math.round(duration * 60));
  const dt = duration / N;
  // Forward axis of the walker, averaged over the clip: the way the feet point (heel → toe),
  // which cannot come out reversed (a reversed axis would make everyone walk backwards)
  const fwd = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (let i = 0; i < N; i += 3) {
    at(i * dt);
    for (const [foot, toe] of [
      [B.lFoot, B.lToe],
      [B.rFoot, B.rToe],
    ]) {
      if (foot && toe) fwd.add(wp(toe, new THREE.Vector3()).sub(wp(foot, _v1)));
    }
  }
  if (fwd.lengthSq() < 1e-8) {
    // No toe joints: the body frame's third axis (right × up) points backwards
    for (let i = 0; i < N; i += 6) {
      at(i * dt);
      bodyFrame(B, q);
      fwd.add(new THREE.Vector3(0, 0, -1).applyQuaternion(q));
    }
  }
  fwd.y = 0;
  fwd.normalize();
  const fore = [];
  const footY = [];
  for (let i = 0; i <= N; i++) {
    at(i * dt);
    const p = wp(B.hips, _v1);
    const f = wp(B.lFoot, _v2);
    fore.push(f.clone().sub(p).dot(fwd));
    footY.push(f.y);
  }
  // Local maxima of the left foot's forward reach = left heel strikes
  const peaks = [];
  for (let i = 2; i < fore.length - 2; i++) {
    if (fore[i] >= fore[i - 1] && fore[i] >= fore[i + 1] && fore[i] >= fore[i - 2] && fore[i] >= fore[i + 2]) {
      if (!peaks.length || i - peaks[peaks.length - 1] > N / (duration * 3)) peaks.push(i);
    }
  }
  let i0 = 0;
  let i1 = N;
  if (peaks.length >= 2) {
    i0 = peaks[0];
    i1 = peaks[1];
  }
  const period = Math.max(0.4, (i1 - i0) * dt);
  // Planted-foot speed: backward drift of the left foot while it is low (stance)
  const yMin = Math.min(...footY);
  const speeds = [];
  for (let i = i0 + 1; i <= i1; i++) {
    if (footY[i] < yMin + 0.03) speeds.push((fore[i - 1] - fore[i]) / dt);
  }
  speeds.sort((a, b) => a - b);
  const speed = speeds.length ? speeds[Math.floor(speeds.length / 2)] : 1.3;
  return { t0: i0 * dt, period, cycleDist: Math.max(0.6, speed * period), fwd };
}

/**
 * Resample one cycle of `src` onto a passenger rig as `n` poses of local bone rotations.
 * The rig is posed and restored; nothing is left changed on it.
 * @param {ReturnType<typeof mocapSource>} src
 * @param {ReturnType<typeof findCycle>} cyc
 * @param {THREE.Object3D} rigRoot passenger rig (at the origin, unrotated)
 * @param {0 | 1} rigKind 1: Ready Player Me names, 0: Biped (Rocketbox people)
 * @param {number} n poses per cycle
 * @returns {{ frames: Array<{ q: Record<string, THREE.Quaternion>, hips: THREE.Vector3 }>, cycleDist: number }}
 */
export function retargetCycle(src, cyc, rigRoot, rigKind, n) {
  const S = src.B;
  rigRoot.updateMatrixWorld(true);
  const R = bonesByRole(rigRoot, rigKind);
  const roles = Object.keys(R);
  const rest = {};
  for (const k of roles) rest[k] = { q: R[k].quaternion.clone(), p: R[k].position.clone() };

  // Mocap heading → passenger heading (+Z forward, +Y up)
  const toRig = new THREE.Quaternion().setFromUnitVectors(cyc.fwd, new THREE.Vector3(0, 0, 1));
  // Rest body frames and leg lengths for scaling the pelvis movement
  const rigFrame0 = bodyFrame(R, new THREE.Quaternion());
  const legLen = (B) => wp(B.lThigh, new THREE.Vector3()).distanceTo(wp(B.lCalf, _v1)) + wp(B.lCalf, new THREE.Vector3()).distanceTo(wp(B.lFoot, _v2));
  const rigLeg = legLen(R);
  // Mean pelvis position over the cycle (the bob and sway are taken about it)
  const mean = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    src.at(cyc.t0 + (cyc.period * i) / n);
    mean.add(wp(S.hips, new THREE.Vector3()));
  }
  mean.divideScalar(n);
  src.at(cyc.t0);
  const srcLeg = legLen(S);
  const k = rigLeg / Math.max(0.1, srcLeg);

  const frames = [];
  const srcFrame = new THREE.Quaternion();
  /** The passenger's own left foot over the cycle (height, forward), to measure the step length. */
  const footTrack = [];
  for (let i = 0; i < n; i++) {
    src.at(cyc.t0 + (cyc.period * i) / n);
    // Start from rest
    for (const r of roles) {
      R[r].quaternion.copy(rest[r].q);
      R[r].position.copy(rest[r].p);
    }
    rigRoot.updateMatrixWorld(true);
    // Pelvis: captured body orientation (heading normalised) and its bob / sway
    bodyFrame(S, srcFrame).premultiply(toRig);
    const hips = R.hips;
    const parentQ = hips.parent.getWorldQuaternion(_q1);
    const hipsWorld = hips.getWorldQuaternion(_q2);
    // world rotation that takes the rig's rest body frame to the captured one
    const delta = srcFrame.clone().multiply(rigFrame0.clone().invert());
    const newWorld = delta.multiply(hipsWorld);
    hips.quaternion.copy(parentQ.clone().invert().multiply(newWorld));
    const off = wp(S.hips, new THREE.Vector3()).sub(mean).applyQuaternion(toRig).multiplyScalar(k);
    off.z = 0; // in place: the crowd moves the passenger
    const parentInv = new THREE.Matrix4().copy(hips.parent.matrixWorld).invert();
    const restWorld = new THREE.Vector3().copy(rest.hips.p).applyMatrix4(hips.parent.matrixWorld);
    hips.position.copy(restWorld.add(off).applyMatrix4(parentInv));
    rigRoot.updateMatrixWorld(true);
    // Limbs and spine: point each segment the captured way
    for (const [a, b] of SEGMENTS) {
      if (!R[a] || !R[b] || !S[a] || !S[b]) continue;
      const d = wp(S[b], new THREE.Vector3()).sub(wp(S[a], _v1)).applyQuaternion(toRig).normalize();
      const c = wp(R[b], new THREE.Vector3()).sub(wp(R[a], _v2)).normalize();
      if (c.lengthSq() < 1e-8 || d.lengthSq() < 1e-8) continue;
      const turn = new THREE.Quaternion().setFromUnitVectors(c, d);
      const bone = R[a];
      const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      const wq = bone.getWorldQuaternion(new THREE.Quaternion());
      bone.quaternion.copy(pq.invert().multiply(turn.multiply(wq)));
      bone.updateMatrixWorld(true);
    }
    const q = {};
    for (const r of roles) q[R[r].name] = R[r].quaternion.clone();
    frames.push({ q, hips: hips.position.clone().sub(rest.hips.p) });
    if (R.lFoot) {
      const f = wp(R.lFoot, new THREE.Vector3());
      footTrack.push([f.y, f.z]);
    }
  }
  for (const r of roles) {
    R[r].quaternion.copy(rest[r].q);
    R[r].position.copy(rest[r].p);
  }
  rigRoot.updateMatrixWorld(true);
  // Distance covered per cycle: how far the planted foot travels back under this passenger, so
  // the feet stay planted exactly (falls back to the clip's own figure scaled to the leg length)
  let cycleDist = cyc.cycleDist * k;
  if (footTrack.length > 8) {
    const yMin = Math.min(...footTrack.map((f) => f[0]));
    let dz = 0;
    let c = 0;
    for (let i = 1; i < footTrack.length; i++) {
      if (footTrack[i][0] < yMin + 0.03 && footTrack[i - 1][0] < yMin + 0.03) {
        dz += footTrack[i - 1][1] - footTrack[i][1];
        c++;
      }
    }
    const measured = c >= 4 ? (dz / c) * footTrack.length : 0;
    if (measured > 0.6 && measured < 2.6) cycleDist = measured;
  }
  return { frames, cycleDist };
}

/**
 * Pose bones from a resampled cycle at walk phase `u` (0…1), blending the two nearest poses.
 * @param {Record<string, THREE.Bone>} bonesByName
 * @param {THREE.Bone} hips
 * @param {THREE.Vector3} hipsRest
 * @param {{ frames: Array<{ q: Record<string, THREE.Quaternion>, hips: THREE.Vector3 }> }} cycle
 * @param {number} u
 */
export function applyCycle(bonesByName, hips, hipsRest, cycle, u) {
  const n = cycle.frames.length;
  const x = (((u % 1) + 1) % 1) * n;
  const a = cycle.frames[Math.floor(x) % n];
  const b = cycle.frames[(Math.floor(x) + 1) % n];
  const t = x - Math.floor(x);
  for (const name of Object.keys(a.q)) {
    const bone = bonesByName[name];
    if (bone) bone.quaternion.slerpQuaternions(a.q[name], b.q[name], t);
  }
  if (hips) hips.position.copy(hipsRest).add(_v1.lerpVectors(a.hips, b.hips, t));
}
