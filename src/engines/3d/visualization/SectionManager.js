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
    // Per-material clipping stays on: moving trains are cut off at the track ends
    renderer.localClippingEnabled = true;
  }

  /** @param {boolean} enabled @param {number} [height] */
  setSection(enabled, height = this.height) {
    this.enabled = enabled;
    this.height = height;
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
