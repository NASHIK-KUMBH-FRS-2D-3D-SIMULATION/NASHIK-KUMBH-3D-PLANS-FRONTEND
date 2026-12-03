import Stats from 'stats.js';

/**
 * Optional dev-only FPS / renderer memory monitor powered by stats.js.
 */
export class PerformanceMonitor {
  /** @param {HTMLElement | null} container */
  constructor(container) {
    this.stats = null;
    if (import.meta.env.DEV && container) {
      const stats = new Stats();
      stats.showPanel(0);
      stats.dom.style.position = 'absolute';
      stats.dom.style.top = '12px';
      stats.dom.style.right = '14px';
      stats.dom.style.left = 'auto';
      stats.dom.style.zIndex = '16';
      container.appendChild(stats.dom);
      this.stats = stats;
    }
  }

  begin() {
    this.stats?.begin();
  }

  end() {
    this.stats?.end();
  }

  /** @param {import('three').WebGLRenderer} renderer */
  getInfo(renderer) {
    return {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    };
  }

  dispose() {
    if (this.stats?.dom?.parentNode) {
      this.stats.dom.parentNode.removeChild(this.stats.dom);
    }
    this.stats = null;
  }
}
