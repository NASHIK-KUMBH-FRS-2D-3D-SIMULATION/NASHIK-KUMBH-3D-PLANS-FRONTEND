import * as THREE from 'three';

/**
 * Single requestAnimationFrame loop driving camera controls, simulations, lifts, and rendering.
 */
export class AnimationManager {
  constructor() {
    this.clock = new THREE.Clock();
    this.running = false;
    this.rafId = 0;
    /** @type {Set<(dt: number, elapsed: number) => void>} */
    this.callbacks = new Set();
  }

  /**
   * Register a per-frame update callback.
   * @param {(dt: number, elapsed: number) => void} cb
   * @returns {() => void} unsubscribe function
   */
  add(cb) {
    this.callbacks.add(cb);
    return () => this.callbacks.delete(cb);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.clock.getDelta();
    const tick = () => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;
      for (const cb of this.callbacks) {
        cb(dt, elapsed);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  dispose() {
    this.stop();
    this.callbacks.clear();
  }
}
