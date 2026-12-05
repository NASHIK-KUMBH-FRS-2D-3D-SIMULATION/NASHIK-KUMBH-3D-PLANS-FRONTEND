import * as THREE from 'three';
import { createTextures } from './Textures.js';

/** Cache key for material options: textures by uuid (never serialised), everything else as JSON. */
const keyOf = (opts) =>
  Object.keys(opts)
    .sort()
    .map((k) => {
      const v = opts[k];
      return `${k}=${v && v.isTexture ? `tex:${v.uuid}` : JSON.stringify(v)}`;
    })
    .join('|');

/**
 * Shared material and procedural canvas texture cache with centralized disposal.
 */
export class MaterialManager {
  constructor() {
    /** @type {Map<string, THREE.Material>} */
    this.materials = new Map();
    /** @type {THREE.Texture[]} */
    this.textures = [];
    /**
     * Surface relief for colour textures: texture source → photographed normal + roughness maps
     * (Poly Haven, CC0) and their scale relative to the colour texture's tiling.
     * @type {Map<THREE.Source, { dir: string, k: number, scale: number, normal?: THREE.Texture, rough?: THREE.Texture }>}
     */
    this.pbr = new Map();
    /** Tiled copies of the relief maps, one per distinct tiling. @type {Map<string, THREE.Texture>} */
    this.pbrTiled = new Map();
    /** Shared procedural textures (ballast, concrete, roofs, liveries…), drawn on first use. */
    this.tex = createTextures(this);
  }

  /**
   * Return a shared MeshStandardMaterial cached by color and option flags.
   * @param {number} color
   * @param {Record<string, unknown>} [opts]
   * @returns {THREE.MeshStandardMaterial}
   */
  standard(color, opts = {}) {
    const key = `std:${color}:${keyOf(opts)}`;
    if (!this.materials.has(key)) {
      this.materials.set(
        key,
        new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...opts })
      );
    }
    return /** @type {THREE.MeshStandardMaterial} */ (this.materials.get(key));
  }

  /**
   * Return a shared MeshBasicMaterial cached by key.
   * @param {number} color
   * @param {Record<string, unknown>} [opts]
   * @returns {THREE.MeshBasicMaterial}
   */
  basic(color, opts = {}) {
    const key = `basic:${color}:${keyOf(opts)}`;
    if (!this.materials.has(key)) {
      this.materials.set(key, new THREE.MeshBasicMaterial({ color, ...opts }));
    }
    return /** @type {THREE.MeshBasicMaterial} */ (this.materials.get(key));
  }

  /**
   * Return a shared MeshPhysicalMaterial cached by key.
   * @param {number} color
   * @param {Record<string, unknown>} [opts]
   * @returns {THREE.MeshPhysicalMaterial}
   */
  physical(color, opts = {}) {
    const key = `phys:${color}:${keyOf(opts)}`;
    if (!this.materials.has(key)) {
      this.materials.set(key, new THREE.MeshPhysicalMaterial({ color, ...opts }));
    }
    return /** @type {THREE.MeshPhysicalMaterial} */ (this.materials.get(key));
  }

  /**
   * Track a custom non-cached material for disposal.
   * @template {THREE.Material} T
   * @param {T} mat
   * @returns {T}
   */
  trackMaterial(mat) {
    this.materials.set(`custom:${this.materials.size}`, mat);
    return mat;
  }

  /**
   * Generate and track a procedural sRGB CanvasTexture.
   * @param {number} width
   * @param {number} height
   * @param {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} draw
   * @returns {THREE.CanvasTexture}
   */
  canvasTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.textures.push(tex);
    return tex;
  }

  /**
   * A photographed colour texture from /public (sRGB, repeating), tracked for disposal.
   * @param {string} url
   * @returns {THREE.Texture}
   */
  imageTexture(url) {
    const tex = this._loaded(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    this.textures.push(tex);
    return tex;
  }

  /**
   * A texture showing a flat 1×1 placeholder until the image at `url` has loaded (its clones
   * share the image, so they update too).
   * @param {string} url
   * @param {string} [fill] placeholder colour
   */
  _loaded(url, fill = '#d8d6d0') {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = fill;
      g.fillRect(0, 0, 1, 1);
    }
    const tex = new THREE.Texture(c);
    tex.needsUpdate = true;
    new THREE.ImageLoader().load(url, (img) => {
      tex.image = img;
      tex.needsUpdate = true;
    });
    return tex;
  }

  /**
   * Give every material coloured by `tex` (and its clones) surface relief from a photographed
   * texture set in /public/textures/pbr/<dir>/ (nor.jpg, rough.jpg).
   * @param {THREE.Texture} tex
   * @param {string} dir
   * @param {number} k relief repeats per colour-texture repeat (real-world scale match)
   * @param {number} scale normal map strength
   */
  registerPbr(tex, dir, k, scale) {
    if (!this.pbr.has(tex.source)) this.pbr.set(tex.source, { dir, k, scale });
    return tex;
  }

  /** The relief map `kind` of an entry, tiled like the colour map `map`. */
  _pbrMap(e, kind, map) {
    if (!e[kind]) {
      const t = this._loaded(`/textures/pbr/${e.dir}/${kind === 'normal' ? 'nor' : 'rough'}.jpg`, kind === 'normal' ? '#8080ff' : '#e6e6e6');
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      this.textures.push(t);
      e[kind] = t;
    }
    const rx = map.repeat.x * e.k;
    const ry = map.repeat.y * e.k;
    const key = `${e.dir}:${kind}:${rx.toFixed(4)}:${ry.toFixed(4)}:${map.offset.x.toFixed(3)}:${map.offset.y.toFixed(3)}:${map.rotation.toFixed(3)}`;
    if (!this.pbrTiled.has(key)) {
      const t = e[kind].clone();
      t.repeat.set(rx, ry);
      t.offset.copy(map.offset);
      t.rotation = map.rotation;
      t.center.copy(map.center);
      this.textures.push(t);
      this.pbrTiled.set(key, t);
    }
    return this.pbrTiled.get(key);
  }

  /**
   * Add the registered surface relief (normal + roughness maps) to every standard material under
   * `root` coloured by a registered texture. Colours stay as they are; only how light plays on the
   * surface changes. Safe to call again after more of the scene is built.
   * @param {THREE.Object3D} root
   */
  applyPbr(root) {
    if (!this.pbr.size || typeof document === 'undefined') return;
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m?.isMeshStandardMaterial || !m.map || m.normalMap || m.bumpMap) continue;
        const e = this.pbr.get(m.map.source);
        if (!e) continue;
        m.normalMap = this._pbrMap(e, 'normal', m.map);
        m.normalScale.set(e.scale, e.scale);
        m.roughnessMap = this._pbrMap(e, 'rough', m.map);
        m.needsUpdate = true;
      }
    });
  }

  /**
   * Track an externally cloned texture for disposal.
   * @template {THREE.Texture} T
   * @param {T} tex
   * @returns {T}
   */
  trackTexture(tex) {
    this.textures.push(tex);
    return tex;
  }

  dispose() {
    for (const mat of this.materials.values()) mat.dispose();
    this.materials.clear();
    for (const tex of this.textures) tex.dispose();
    this.textures.length = 0;
    this.pbr.clear();
    this.pbrTiled.clear();
  }
}
