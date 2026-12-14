import * as THREE from 'three';
import { createTextures } from './Textures.js';
import { addWeathering } from './weathering.js';

/** Photographed texture images, loaded before the scene is built (see preloadTextureImages). */
const IMAGES = new Map();

/** Every photographed texture file the station uses (public/textures/pbr, Poly Haven CC0). */
const TEXTURE_FILES = [
  ...['asphalt_02', 'corrugated_iron_02', 'white_plaster_rough_02', 'box_profile_metal_sheet', 'plastered_wall_02'].flatMap((d) => [`${d}/nor`, `${d}/rough`]),
  ...['gravel_floor_02', 'interlocking_concrete_pavers'].flatMap((d) => [`${d}/diff`, `${d}/nor`, `${d}/rough`]),
  // Platform and FOB structure: worn concrete floor, weathered cast concrete, worn painted steel
  ...['concrete_floor_worn_001', 'concrete_wall_008', 'rusty_painted_metal'].flatMap((d) => [`${d}/diff`, `${d}/nor`, `${d}/rough`, `${d}/ao`]),
].map((f) => `/textures/pbr/${f}.jpg`);

/**
 * Load the photographed textures before the 3D scene is built, so every texture starts with its
 * real image (a texture whose image is swapped after its first upload can stay stale on the GPU).
 * Never rejects; resolves after `timeoutMs` at the latest (late images then arrive in place).
 * @param {number} [timeoutMs]
 * @returns {Promise<void>}
 */
export function preloadTextureImages(timeoutMs = 6000) {
  if (typeof document === 'undefined') return Promise.resolve();
  const loader = new THREE.ImageLoader();
  const all = TEXTURE_FILES.filter((u) => !IMAGES.has(u)).map(
    (u) =>
      new Promise((resolve) => {
        loader.load(
          u,
          (img) => {
            IMAGES.set(u, img);
            resolve();
          },
          undefined,
          () => resolve()
        );
      })
  );
  return Promise.race([Promise.all(all).then(() => undefined), new Promise((r) => setTimeout(r, timeoutMs))]);
}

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
     * @type {Map<THREE.Source, { dir: string | null, k: number, scale: number, weather: number, sheets: number, normal?: THREE.Texture, rough?: THREE.Texture }>}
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
   * A photographed image from /public already loaded by preloadTextureImages, or null (not listed,
   * still loading or failed): for re-colouring that combines two maps of a set (e.g. ambient
   * occlusion baked into a colour map).
   * @param {string} url
   * @returns {HTMLImageElement | null}
   */
  loadedImage(url) {
    return IMAGES.get(url) ?? null;
  }

  /**
   * A photographed colour texture from /public (sRGB, repeating), tracked for disposal.
   * @param {string} url
   * @param {(img: HTMLImageElement) => HTMLCanvasElement} [process] re-colour the photo once loaded
   * @returns {THREE.Texture}
   */
  imageTexture(url, process) {
    const tex = this._loaded(url, undefined, process);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    this.textures.push(tex);
    return tex;
  }

  /**
   * A texture showing a flat placeholder until the image at `url` has loaded (its clones share the
   * image, so they update too). The placeholder is the photo's own size (all sets are 1k): WebGL2
   * fixes a texture's size at its first upload, so a smaller stand-in would never be replaced.
   * @param {string} url
   * @param {string} [fill] placeholder colour
   * @param {(img: HTMLImageElement) => HTMLCanvasElement} [process]
   * @param {number} [size] the photo's width and height (px)
   */
  _loaded(url, fill = '#d8d6d0', process, size = 1024) {
    const ready = IMAGES.get(url);
    if (ready) {
      const t = new THREE.Texture(process ? process(ready) : ready);
      t.needsUpdate = true;
      return t;
    }
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = fill;
      g.fillRect(0, 0, size, size);
    }
    const tex = new THREE.Texture(c);
    tex.needsUpdate = true;
    new THREE.ImageLoader().load(url, (img) => {
      tex.image = process ? process(img) : img;
      tex.needsUpdate = true;
    });
    return tex;
  }

  /**
   * Give every material coloured by `tex` (and its clones) surface relief from a photographed
   * texture set in /public/textures/pbr/<dir>/ (nor.jpg, rough.jpg).
   * @param {THREE.Texture} tex
   * @param {string | null} dir relief set (null: weathering only)
   * @param {number | [number, number]} k relief repeats per colour-texture repeat (real-world scale
   *   match), or [across, up] for a colour repeat that is not square
   * @param {number} scale normal map strength
   * @param {number} [weather] large-scale weathering strength (see weathering.js), 0 for none
   * @param {number} [sheets] tone difference between roof sheets (one texture repeat each)
   */
  registerPbr(tex, dir, k, scale, weather = 0, sheets = 0) {
    if (!this.pbr.has(tex.source)) this.pbr.set(tex.source, { dir, k, scale, weather, sheets });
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
    // k: one number, or [across, up] when a colour repeat is not square (e.g. a 9 m × 3.6 m facade)
    const rx = map.repeat.x * (Array.isArray(e.k) ? e.k[0] : e.k);
    const ry = map.repeat.y * (Array.isArray(e.k) ? e.k[1] : e.k);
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
        if (!m?.isMeshStandardMaterial || !m.map) continue;
        const e = this.pbr.get(m.map.source);
        if (!e) continue;
        if (e.weather) addWeathering(m, e.weather, 38, e.sheets ?? 0);
        if (!e.dir || m.normalMap || m.bumpMap) continue;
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
