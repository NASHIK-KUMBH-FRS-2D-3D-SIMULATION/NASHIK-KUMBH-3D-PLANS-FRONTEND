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
    // Dark theme is a night scene: cool moonlight and sky, so lit cameras stand out
    this.hemi.intensity = dark ? 0.45 : 0.35;
    if (this.daySky === undefined) this.daySky = this.hemi.color.getHex();
    this.hemi.color.setHex(dark ? 0x6b7fa8 : this.daySky);
    this.hemi.groundColor.setHex(dark ? 0x1e293b : 0xa89a7c);
    this.sun.intensity = dark ? 0.4 : 2.4;
    if (this.dayColor === undefined) this.dayColor = this.sun.color.getHex();
    this.sun.color.setHex(dark ? 0xa9bce0 : this.dayColor);
  }

  dispose() {
    this.sun.shadow.map?.dispose();
    this.scene.remove(this.hemi, this.sun, this.sun.target);
  }
}
