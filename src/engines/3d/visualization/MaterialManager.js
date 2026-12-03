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
  }
}
