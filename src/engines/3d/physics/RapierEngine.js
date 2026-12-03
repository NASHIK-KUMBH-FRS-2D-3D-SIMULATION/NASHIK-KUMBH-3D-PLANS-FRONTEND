import { BLDS } from '../../../data/site.js';
import { ZS } from '../builders/helpers3d.js';

/**
 * Lazy-loaded Rapier3D physics engine (behind feature flag).
 * Only initialized when enabled; never touches Three.js objects directly.
 */
export class RapierEngine {
  constructor() {
    this.RAPIER = null;
    this.world = null;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    const mod = await import('@dimforge/rapier3d-compat');
    const RAPIER = mod.default || mod;
    await RAPIER.init();
    this.RAPIER = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

    // Static colliders for station buildings
    for (const b of BLDS) {
      const cx = (b.x0 + b.x1) / 2;
      const cy = b.h / 2;
      const cz = ((b.y0 + b.y1) / 2) * ZS;
      const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz);
      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(
        (b.x1 - b.x0) / 2,
        b.h / 2,
        ((b.y1 - b.y0) * ZS) / 2
      );
      this.world.createCollider(colDesc, body);
    }

    this.initialized = true;
  }

  step() {
    if (!this.initialized || !this.world) return;
    this.world.step();
  }

  /**
   * Check whether a world position is free of building colliders.
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  isPointFree(x, y, z) {
    if (!this.initialized || !this.world || !this.RAPIER) return true;
    const shape = new this.RAPIER.Ball(0.4);
    const hit = this.world.intersectionWithShape(
      { x, y: y + 0.9, z },
      { w: 1, x: 0, y: 0, z: 0 },
      shape
    );
    return !hit;
  }

  dispose() {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.RAPIER = null;
    this.initialized = false;
  }
}
