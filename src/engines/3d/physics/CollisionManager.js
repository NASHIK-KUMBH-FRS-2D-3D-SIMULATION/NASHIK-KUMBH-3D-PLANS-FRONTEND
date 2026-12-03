import { RapierEngine } from './RapierEngine.js';

/**
 * Coordinates optional Rapier physics collision checks without mutating Three.js objects directly.
 */
export class CollisionManager {
  constructor() {
    this.enabled = false;
    this.rapier = null;
  }

  /** @param {boolean} enabled */
  async setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled && !this.rapier) {
      const engine = new RapierEngine();
      await engine.init();
      this.rapier = engine;
    }
  }

  step() {
    if (this.enabled && this.rapier) {
      this.rapier.step();
    }
  }

  /** @param {number} x @param {number} y @param {number} z */
  isClear(x, y, z) {
    if (!this.enabled || !this.rapier) return true;
    return this.rapier.isPointFree(x, y, z);
  }

  dispose() {
    this.rapier?.dispose();
    this.rapier = null;
    this.enabled = false;
  }
}
