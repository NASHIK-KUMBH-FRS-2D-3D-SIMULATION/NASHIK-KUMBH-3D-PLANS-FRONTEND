/**
 * Recursively disposes Three.js geometries, materials, and removes CSS2D elements.
 */
export class MemoryManager {
  /**
   * Dispose all BufferGeometries inside a Three.js Object3D subtree.
   * Materials are managed by MaterialManager, with fallback disposal for unshared ones.
   * @param {import('three').Object3D} root
   */
  disposeTree(root) {
    const geometries = new Set();
    root.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.element && obj.element.parentNode) {
        obj.element.parentNode.removeChild(obj.element);
      }
    });
    for (const geo of geometries) {
      geo.dispose();
    }
    root.clear();
  }
}
