import * as THREE from 'three';

/** The sun's shadow over the whole site (aerial views). */
const SITE = { left: -1000, right: 1000, top: 520, bottom: -520 };

/**
 * Station lighting setup: HemisphereLight + single 4096x4096 shadow-casting sun. From the air the
 * shadow covers the whole site; closer in it tightens round what the camera looks at, so people,
 * columns and benches cast crisp, soft-edged shadows instead of blurred blotches.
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
    Object.assign(this.sun.shadow.camera, { ...SITE, near: 50, far: 2600 });
    this.sun.shadow.bias = -0.0004;
    this.sunHome = this.sun.position.clone();
    this.targetHome = this.sun.target.position.clone();
    this.sunOffset = this.sunHome.clone().sub(this.targetHome);
    this.span = Infinity;

    scene.add(this.hemi, this.sun, this.sun.target);
  }

  /**
   * Fit the sun's shadow to the view (call just before the shadow map is redrawn).
   * @param {THREE.Vector3} target what the camera looks at
   * @param {number} viewDist camera distance to it (m)
   */
  follow(target, viewDist) {
    const half = THREE.MathUtils.clamp(viewDist * 1.5, 45, 1000);
    const cam = this.sun.shadow.camera;
    if (half >= 700) {
      if (this.span === Infinity) return;
      this.span = Infinity;
      this.sun.position.copy(this.sunHome);
      this.sun.target.position.copy(this.targetHome);
      Object.assign(cam, SITE, { near: 50, far: 2600 });
      this.sun.shadow.radius = 1;
    } else {
      // Snap to whole shadow texels so edges do not crawl as the view moves
      const texel = (2 * half) / this.sun.shadow.mapSize.x;
      const tx = Math.round(target.x / texel) * texel;
      const tz = Math.round(target.z / texel) * texel;
      this.sun.target.position.set(tx, 0, tz);
      // Same sun direction, nearer the target so the depth range stays tight
      this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunOffset, 600 / this.sunOffset.length());
      Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 1300 });
      this.span = half;
      this.sun.shadow.radius = 2.5;
    }
    cam.updateProjectionMatrix();
    this.sun.target.updateMatrixWorld();
  }

  /**
   * Daylight balance. Realistic: a stronger sun against softer sky fill, so shade reads as shade
   * (about 3 : 1, as outdoors) and shadows of people, columns and canopies show. Otherwise the
   * flatter, evenly lit plan look.
   * @param {boolean} dark
   * @param {boolean} real
   */
  setBalance(dark, real) {
    this.setTheme(dark);
    if (dark || !real) return;
    this.hemi.intensity = 0.2;
    this.sun.intensity = 2.9;
    this.sun.color.setHex(0xfff8f0);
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
