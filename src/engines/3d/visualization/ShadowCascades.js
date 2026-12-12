import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';

/** three.js light shader chunks before CSM replaces them (put back when the cascades go off). */
const CHUNKS = { lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin, lights_pars_begin: THREE.ShaderChunk.lights_pars_begin };

/**
 * Cascaded sun shadows (three.js CSM) for the outdoor look. One shadow map stretched over the
 * whole 2 km yard blurs; cascades give the part near the camera its own sharp map (FOB stairs,
 * canopy columns, coaches) while the far cascades still cover the whole station.
 *
 * CSM lights a material only when that material has been prepared for it, and a material that is
 * not prepared would add up every cascade's light. So while cascades are on, every lit material is
 * prepared the first time it is drawn (a hook run just before three.js picks its shader), and
 * whatever the material already does to its shader (weathering, etc.) is kept. Switching off puts
 * every material and the studio sun back as they were.
 */

/** Material types that receive sun light (and so need preparing). */
const isLit = (m) => !!(m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial));

export class ShadowCascades {
  /**
   * @param {{ scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.DirectionalLight }} deps
   *   sun: the studio sun, switched off while the cascades light the scene
   */
  constructor({ scene, camera, sun }) {
    this.scene = scene;
    this.camera = camera;
    this.sun = sun;
    /** @type {CSM | null} */
    this.csm = null;
    /** Materials prepared for the cascades (to undo on switch-off). @type {Set<THREE.Material>} */
    this.prepared = new Set();
    /** Their own shader hooks from before. @type {Map<THREE.Material, any>} */
    this.ownHooks = new Map();
    this.mapSize = 2048;
    this.protoHook = null;
  }

  get enabled() {
    return !!this.csm;
  }

  /**
   * Switch the cascades on (towards `sunDir`) or off.
   * @param {boolean} on
   * @param {THREE.Vector3} [sunDir] normalised direction towards the sun
   */
  setEnabled(on, sunDir) {
    if (on === this.enabled) {
      if (on && sunDir) this.csm.lightDirection.copy(sunDir).negate().normalize();
      return;
    }
    if (on) {
      const csm = new CSM({
        camera: this.camera,
        parent: this.scene,
        cascades: 3,
        // Shadows out to 2.4 km: the whole station from the opening view
        maxFar: 2400,
        mode: 'practical',
        shadowMapSize: this.mapSize,
        shadowBias: -0.0003,
        lightMargin: 300,
        lightDirection: (sunDir ?? new THREE.Vector3(0.4, 1, 0.6)).clone().negate().normalize(),
        lightIntensity: this.sun.intensity,
      });
      csm.fade = true;
      for (const l of csm.lights) {
        l.color.copy(this.sun.color);
        l.shadow.normalBias = 0.02;
        l.name = 'csm-sun';
      }
      this.csm = csm;
      this.sun.visible = false;
      this._hookMaterials(true);
      csm.updateFrustums();
    } else {
      this._hookMaterials(false);
      for (const m of this.prepared) this._release(m);
      this.prepared.clear();
      this.ownHooks.clear();
      this.csm.remove();
      for (const l of this.csm.lights) l.shadow.map?.dispose();
      // dispose() also undoes CSM's own changes to the prepared materials (already released above)
      this.csm.shaders.clear();
      this.csm = null;
      Object.assign(THREE.ShaderChunk, CHUNKS);
      this.sun.visible = true;
    }
  }

  /** Prepare one material for the cascades, keeping its own shader hook. */
  _prepare(m) {
    if (this.prepared.has(m) || !this.csm) return;
    const own = m.onBeforeCompile;
    const hasOwn = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
    this.ownHooks.set(m, hasOwn ? own : undefined);
    this.csm.setupMaterial(m);
    const csmHook = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      if (hasOwn) own.call(m, shader, renderer);
      csmHook.call(m, shader, renderer);
    };
    this.prepared.add(m);
    m.needsUpdate = true;
  }

  /** Undo `_prepare`. */
  _release(m) {
    if (m.defines) {
      delete m.defines.USE_CSM;
      delete m.defines.CSM_CASCADES;
      delete m.defines.CSM_FADE;
    }
    const own = this.ownHooks.get(m);
    if (own) m.onBeforeCompile = own;
    else delete m.onBeforeCompile;
    m.needsUpdate = true;
  }

  /**
   * While the cascades are on, prepare every lit material just before it is first drawn (three.js
   * calls Material.onBeforeRender right before choosing the shader), so nothing is ever drawn with
   * the cascades' lights added up — also materials made later (people, trains loaded after start).
   * @param {boolean} on
   */
  _hookMaterials(on) {
    const proto = THREE.Material.prototype;
    if (on && !this.protoHook) {
      const self = this;
      const original = proto.onBeforeRender;
      this.protoHook = { original };
      proto.onBeforeRender = function (...args) {
        if (isLit(this) && !self.prepared.has(this)) self._prepare(this);
        return original.apply(this, args);
      };
      // Everything already in the scene, so the first frame is right everywhere
      this.scene.traverse((o) => {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (isLit(m)) this._prepare(m);
      });
    } else if (!on && this.protoHook) {
      proto.onBeforeRender = this.protoHook.original;
      this.protoHook = null;
    }
  }

  /**
   * Sun strength and colour follow the light balance.
   * @param {number} intensity
   * @param {THREE.Color} color
   */
  setLight(intensity, color) {
    if (!this.csm) return;
    this.csm.lightIntensity = intensity;
    for (const l of this.csm.lights) {
      l.intensity = intensity;
      l.color.copy(color);
    }
  }

  /**
   * Smaller shadow maps on slow graphics cards.
   * @param {number} size
   */
  setMapSize(size) {
    this.mapSize = size;
    if (!this.csm) return;
    for (const l of this.csm.lights) {
      l.shadow.mapSize.set(size, size);
      l.shadow.map?.dispose();
      l.shadow.map = null;
    }
  }

  /** Per frame, before rendering: fit each cascade to what the camera sees. */
  update() {
    if (!this.csm) return;
    this.csm.update();
  }

  /** Call when the camera's projection changes (resize). */
  updateFrustums() {
    this.csm?.updateFrustums();
  }

  dispose() {
    if (this.csm) this.setEnabled(false);
  }
}
