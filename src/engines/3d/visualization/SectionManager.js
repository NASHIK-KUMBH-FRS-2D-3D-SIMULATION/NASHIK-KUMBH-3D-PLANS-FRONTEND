import * as THREE from 'three';

/**
 * BIM Section / Clipping plane manager for horizontal floor-cut and vertical elevation slicing.
 */
export class SectionManager {
  /** @param {THREE.WebGLRenderer} renderer */
  constructor(renderer) {
    this.renderer = renderer;
    this.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
    this.enabled = false;
    this.height = 4.5;
  }

  /** @param {boolean} enabled @param {number} [height] */
  setSection(enabled, height = this.height) {
    this.enabled = enabled;
    this.height = height;
    this.renderer.localClippingEnabled = enabled;
    if (enabled) {
      this.plane.constant = height;
      this.renderer.clippingPlanes = [this.plane];
    } else {
      this.renderer.clippingPlanes = [];
    }
  }

  dispose() {
    this.renderer.clippingPlanes = [];
    this.renderer.localClippingEnabled = false;
  }
}
