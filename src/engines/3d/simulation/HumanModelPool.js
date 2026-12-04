import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { getAssetEntry } from '../assets/AssetRegistry.js';

/**
 * Pool of lifelike rigged 3D GLB human characters (`Thanh.glb`, `Tham.glb`, `ThamColor.glb`)
 * sourced from the local human-model GLB assets and driven by real-time skeletal posing.
 *
 * Nearest visible passengers (walking, waiting, or seated on benches) automatically claim
 * lifelike rigged GLB instances from the pool, while distant passengers stay on fast instanced
 * procedural figures — keeping close-up Street View / Follow mode lifelike at 60 fps.
 */

const POOL_COUNTS = {
  man: 16,
  womanA: 10,
  womanB: 10,
};

/** Subtle natural outfit tint multipliers (including pure white for the original GLB outfit). */
const TOP_TINTS = [0xffffff, 0xffffff, 0xe8eff8, 0xf7eae4, 0xe5f0e8, 0xf5f0de, 0xebe6f4, 0xdce6f0];
const BOTTOM_TINTS = [0xffffff, 0xffffff, 0xd8dce2, 0xc8cfd8, 0xe6dfd6, 0x3b4252];

const BONE_NAMES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
];

/**
 * Precompute each bone's rest local transform and its local axes corresponding to body-space
 * X (left), Y (up), and Z (forward) so skeletal animation rotates identically across rigs.
 */
function buildRestMeta(root) {
  root.updateMatrixWorld(true);
  const meta = {};
  const qW = new THREE.Quaternion();
  const invW = new THREE.Quaternion();
  root.traverse((obj) => {
    if (!obj.isBone || !BONE_NAMES.includes(obj.name)) return;
    obj.getWorldQuaternion(qW);
    invW.copy(qW).invert();
    meta[obj.name] = {
      restQ: obj.quaternion.clone(),
      restPos: obj.position.clone(),
      axX: new THREE.Vector3(1, 0, 0).applyQuaternion(invW).normalize(),
      axY: new THREE.Vector3(0, 1, 0).applyQuaternion(invW).normalize(),
      axZ: new THREE.Vector3(0, 0, 1).applyQuaternion(invW).normalize(),
    };
  });
  return meta;
}

export class HumanModelPool {
  /**
   * @param {Record<string, THREE.Group>} groups
   * @param {THREE.WebGLRenderer | null} renderer
   */
  constructor(groups, renderer = null) {
    this.groups = groups;
    this.container = new THREE.Group();
    this.container.name = 'LifelikeHumans';
    groups.people.add(this.container);

    this.ready = false;
    this.disposed = false;
    this.maxActive = POOL_COUNTS.man + POOL_COUNTS.womanA + POOL_COUNTS.womanB;

    /** @type {{ man: any[], womanA: any[], womanB: any[] }} */
    this.slots = { man: [], womanA: [], womanB: [] };
    /** Sticky slot lookup so a person keeps the same outfit tint between frames. @type {Map<string, any>} */
    this.sticky = new Map();
    this.usedThisFrame = new Set();

    // Scratch quaternions (zero per-frame allocations)
    this._q1 = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();

    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/wasm/basis/');
    if (renderer) this.ktx2Loader.detectSupport(renderer);
    this.loader.setKTX2Loader(this.ktx2Loader);
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/wasm/draco/');
    this.loader.setDRACOLoader(this.dracoLoader);

    this._loadAll();
  }

  async _loadAll() {
    const entries = {
      man: getAssetEntry('human_thanh'),
      womanA: getAssetEntry('human_tham'),
      womanB: getAssetEntry('human_tham_color'),
    };
    if (!entries.man || !entries.womanA || !entries.womanB) return;

    try {
      const results = await Promise.all(
        Object.entries(entries).map(async ([key, entry]) => {
          const gltf = await this.loader.loadAsync(entry.url);
          const scene = gltf.scene || gltf.scenes?.[0];
          return [key, scene];
        })
      );
      if (this.disposed) return;

      for (const [key, template] of results) {
        if (!template) continue;
        // Normalize feet to y = 0 and extract rest-pose bone metadata
        const box = new THREE.Box3().setFromObject(template);
        if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.002) {
          template.position.y -= box.min.y;
        }
        template.traverse((node) => {
          if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
            node.frustumCulled = false;
            if (node.material) node.material.depthWrite = !node.material.transparent;
          }
        });
        const restMeta = buildRestMeta(template);
        const armTuck = key === 'man' ? -0.44 : -0.5;
        const count = POOL_COUNTS[key];

        for (let i = 0; i < count; i++) {
          const clone = SkeletonUtils.clone(template);
          clone.visible = false;
          const bones = {};
          let topMat = null;
          let bottomMat = null;
          clone.traverse((node) => {
            if (node.isBone && restMeta[node.name]) bones[node.name] = node;
            if (node.isMesh && node.material) {
              if (node.name === 'Wolf3D_Outfit_Top') {
                node.material = node.material.clone();
                topMat = node.material;
              } else if (node.name === 'Wolf3D_Outfit_Bottom') {
                node.material = node.material.clone();
                bottomMat = node.material;
              }
            }
          });
          this.container.add(clone);
          this.slots[key].push({ key, root: clone, bones, restMeta, armTuck, topMat, bottomMat, ownerId: null });
        }
      }
      this.ready = this.slots.man.length > 0;
    } catch {
      // Headless / offline test environments without model files keep procedural fallbacks active
      this.ready = false;
    }
  }

  /** Cap total active lifelike slots on reduced-quality GPUs. */
  setQualityBudget(reduced) {
    this.maxActive = reduced ? 16 : POOL_COUNTS.man + POOL_COUNTS.womanA + POOL_COUNTS.womanB;
  }

  /** Call once at the start of each frame before claiming people. */
  beginFrame() {
    this.usedThisFrame.clear();
  }

  /**
   * Claim a lifelike rigged GLB human for a person near the camera.
   * @param {{ id: string, kind: 'man' | 'saree' | 'kurta', hash: number, pos: THREE.Vector3, yaw: number, scale: number, phase: number, mode: 'walk' | 'stand' | 'sit', time: number }} p
   * @returns {boolean} true if a lifelike model was assigned this frame
   */
  claim(p) {
    if (!this.ready || this.disposed || !this.groups.people.visible) return false;
    if (this.usedThisFrame.size >= this.maxActive) return false;

    const primaryKey = p.kind === 'man' ? 'man' : p.hash % 2 === 0 ? 'womanA' : 'womanB';
    const altKey = primaryKey === 'womanA' ? 'womanB' : primaryKey === 'womanB' ? 'womanA' : null;

    let slot = this.sticky.get(p.id);
    if (slot && this.usedThisFrame.has(slot)) slot = null;
    if (!slot || (slot.key !== primaryKey && slot.key !== altKey)) {
      slot = this.slots[primaryKey].find((s) => !this.usedThisFrame.has(s) && !s.ownerId)
        || this.slots[primaryKey].find((s) => !this.usedThisFrame.has(s))
        || (altKey && (this.slots[altKey].find((s) => !this.usedThisFrame.has(s) && !s.ownerId) || this.slots[altKey].find((s) => !this.usedThisFrame.has(s))));
    }
    if (!slot) return false;

    if (slot.ownerId !== p.id) {
      if (slot.ownerId && this.sticky.get(slot.ownerId) === slot) this.sticky.delete(slot.ownerId);
      slot.ownerId = p.id;
      this.sticky.set(p.id, slot);
      if (slot.topMat) slot.topMat.color.setHex(TOP_TINTS[p.hash % TOP_TINTS.length]);
      if (slot.bottomMat) slot.bottomMat.color.setHex(BOTTOM_TINTS[(p.hash >> 3) % BOTTOM_TINTS.length]);
    }

    this.usedThisFrame.add(slot);
    slot.root.visible = true;
    slot.root.position.copy(p.pos);
    slot.root.rotation.set(0, p.yaw, 0);
    slot.root.scale.setScalar(p.scale);
    this._poseSlot(slot, p.phase, p.mode, p.time, p.hash);
    return true;
  }

  /** Hide any pool slots not claimed this frame. */
  endFrame() {
    if (!this.ready) return;
    for (const group of Object.values(this.slots)) {
      for (const s of group) {
        if (!this.usedThisFrame.has(s) && s.root.visible) {
          s.root.visible = false;
        }
      }
    }
  }

  /** Rotate bone `name` relative to rest pose by `aX` around body +X, `aY` around +Y, `aZ` around +Z. */
  _rot(slot, name, aX, aY, aZ) {
    const bone = slot.bones[name];
    const m = slot.restMeta[name];
    if (!bone || !m) return;
    bone.quaternion.copy(m.restQ);
    if (aZ) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axZ, aZ));
    if (aY) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axY, aY));
    if (aX) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axX, aX));
  }

  _poseSlot(slot, ph, mode, t, hash) {
    const { Hips } = slot.bones;
    const hMeta = slot.restMeta.Hips;
    const tuck = slot.armTuck;

    if (mode === 'sit') {
      if (Hips && hMeta) {
        Hips.position.set(hMeta.restPos.x, hMeta.restPos.y - 0.48, hMeta.restPos.z - 0.06);
      }
      const look = 0.14 * Math.sin(t * 0.45 + hash);
      this._rot(slot, 'Hips', 0, 0, 0);
      this._rot(slot, 'Spine', -0.06, 0, 0);
      this._rot(slot, 'Spine1', -0.04, 0, 0);
      this._rot(slot, 'Head', 0.04, look, 0);
      // Thighs forward ~85 deg, knees bent ~85 deg down
      this._rot(slot, 'LeftUpLeg', -1.46, 0.06, 0);
      this._rot(slot, 'RightUpLeg', -1.46, -0.06, 0);
      this._rot(slot, 'LeftLeg', 1.46, 0, 0);
      this._rot(slot, 'RightLeg', 1.46, 0, 0);
      this._rot(slot, 'LeftFoot', 0.05, 0, 0);
      this._rot(slot, 'RightFoot', 0.05, 0, 0);
      // Arms tucked down and resting lightly forward on lap
      this._rot(slot, 'LeftArm', -0.32, 0, tuck * 0.92);
      this._rot(slot, 'RightArm', -0.32, 0, -tuck * 0.92);
      this._rot(slot, 'LeftForeArm', -0.58, 0, 0);
      this._rot(slot, 'RightForeArm', -0.58, 0, 0);
      return;
    }

    if (mode === 'stand') {
      const sway = Math.sin(t * 0.8 + hash) * 0.012;
      const look = 0.22 * Math.sin(t * 0.4 + hash * 1.7);
      if (Hips && hMeta) {
        Hips.position.set(hMeta.restPos.x + sway, hMeta.restPos.y, hMeta.restPos.z);
      }
      this._rot(slot, 'Hips', 0, 0, sway * 0.6);
      this._rot(slot, 'Spine', 0, look * 0.2, -sway * 0.4);
      this._rot(slot, 'Spine1', 0, 0, 0);
      this._rot(slot, 'Head', 0.02 * Math.sin(t * 0.7 + hash), look, 0);
      this._rot(slot, 'LeftUpLeg', 0, 0, 0.02);
      this._rot(slot, 'RightUpLeg', 0, 0, -0.02);
      this._rot(slot, 'LeftLeg', 0.04, 0, 0);
      this._rot(slot, 'RightLeg', 0.04, 0, 0);
      this._rot(slot, 'LeftFoot', 0, 0, 0);
      this._rot(slot, 'RightFoot', 0, 0, 0);
      this._rot(slot, 'LeftArm', -0.06, 0, tuck);
      this._rot(slot, 'RightArm', -0.06, 0, -tuck);
      this._rot(slot, 'LeftForeArm', -0.18 - 0.05 * Math.sin(t * 0.6 + hash), 0, 0);
      this._rot(slot, 'RightForeArm', -0.18 + 0.05 * Math.sin(t * 0.6 + hash), 0, 0);
      return;
    }

    // Walking gait synchronized with stride phase `ph`
    const sw = Math.sin(ph);
    const bob = Math.abs(Math.cos(ph)) * 0.026;
    if (Hips && hMeta) {
      Hips.position.set(hMeta.restPos.x + sw * 0.012, hMeta.restPos.y + bob, hMeta.restPos.z);
    }
    this._rot(slot, 'Hips', 0, sw * 0.06, sw * 0.02);
    this._rot(slot, 'Spine', -0.03, -sw * 0.05, 0);
    this._rot(slot, 'Spine1', 0, -sw * 0.04, 0);
    this._rot(slot, 'Head', 0.02, sw * 0.03, 0);

    // Legs: thigh swings forward (-X) and backward (+X), knee bends backward (+X) on swing-through
    const lHip = -sw * 0.44;
    const rHip = sw * 0.44;
    const lKnee = 0.08 + Math.max(0, -Math.cos(ph)) * 0.68;
    const rKnee = 0.08 + Math.max(0, Math.cos(ph)) * 0.68;
    this._rot(slot, 'LeftUpLeg', lHip, 0, 0);
    this._rot(slot, 'RightUpLeg', rHip, 0, 0);
    this._rot(slot, 'LeftLeg', lKnee, 0, 0);
    this._rot(slot, 'RightLeg', rKnee, 0, 0);
    this._rot(slot, 'LeftFoot', -lKnee * 0.35 + sw * 0.14, 0, 0);
    this._rot(slot, 'RightFoot', -rKnee * 0.35 - sw * 0.14, 0, 0);

    // Arms: relaxed alongside torso (`tuck`) and swing opposite to legs
    const lArm = sw * 0.36;
    const rArm = -sw * 0.36;
    this._rot(slot, 'LeftArm', lArm, 0, tuck);
    this._rot(slot, 'RightArm', rArm, 0, -tuck);
    this._rot(slot, 'LeftForeArm', -0.22 - Math.max(0, -sw) * 0.28, 0, 0);
    this._rot(slot, 'RightForeArm', -0.22 - Math.max(0, sw) * 0.28, 0, 0);
  }

  dispose() {
    this.disposed = true;
    for (const group of Object.values(this.slots)) {
      for (const s of group) {
        s.topMat?.dispose();
        s.bottomMat?.dispose();
        this.container.remove(s.root);
      }
      group.length = 0;
    }
    this.sticky.clear();
    this.usedThisFrame.clear();
    this.ktx2Loader.dispose();
    this.dracoLoader.dispose();
    this.container.removeFromParent();
  }
}
