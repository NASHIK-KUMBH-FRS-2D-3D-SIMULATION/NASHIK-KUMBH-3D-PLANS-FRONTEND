import * as THREE from 'three';

/**
 * Station lighting setup: HemisphereLight + single 4096x4096 shadow-casting sun.
 */
export class LightingManager {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this.hemi = new THREE.HemisphereLight(0xcfe0f2, 0xa89a7c, 0.35);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    this.sun.position.set(560, 800, 560);
    this.sun.target.position.set(370, 0, 100);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    Object.assign(this.sun.shadow.camera, {
      left: -1000,
      right: 1000,
      top: 520,
      bottom: -520,
      near: 50,
      far: 2600,
    });
    this.sun.shadow.bias = -0.0004;

    scene.add(this.hemi, this.sun, this.sun.target);
  }

  /** @param {boolean} dark */
  setTheme(dark) {
    this.hemi.intensity = dark ? 0.5 : 0.35;
    this.hemi.groundColor.setHex(dark ? 0xb7bfae : 0xa89a7c);
    this.sun.intensity = dark ? 0.55 : 2.4;
  }

  dispose() {
    this.sun.shadow.map?.dispose();
    this.scene.remove(this.hemi, this.sun, this.sun.target);
  }
}
