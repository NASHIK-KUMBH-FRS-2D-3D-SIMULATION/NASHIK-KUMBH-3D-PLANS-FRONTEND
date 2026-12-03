import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

/**
 * Owns the single WebGLRenderer and CSS2DRenderer mounted inside the 3D container.
 */
export class RendererManager {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.container = container;
    // Stencil buffer: the coverage layer uses it to tint each pixel once per camera type
    this.renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    // Hard-edged PCF shadows read crisper than soft shadows at station scale
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // The sun is fixed: shadows are refreshed every few frames by the engine, not every frame
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Khronos PBR Neutral tone mapping: filmic highlights without greying whites or shifting colours
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.className = 'l3wrap';
    container.appendChild(this.labelRenderer.domElement);
  }

  /**
   * Resize both renderers and update perspective camera aspect ratio.
   * @param {THREE.PerspectiveCamera} camera
   */
  resize(camera) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight - 106);
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   */
  render(scene, camera) {
    this.renderer.render(scene, camera);
    this.labelRenderer.render(scene, camera);
  }

  dispose() {
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.labelRenderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.labelRenderer.domElement);
    }
  }
}
