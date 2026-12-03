import * as THREE from 'three';

/**
 * Interactive 3D metric distance measurement tool between two picked world points.
 */
export class MeasurementManager {
  /** @param {THREE.Group} group */
  constructor(group) {
    this.group = group;
    this.active = false;
    /** @type {THREE.Vector3 | null} */
    this.startPoint = null;
    this.line = null;
    this.mat = new THREE.LineBasicMaterial({ color: 0x06b6d4 });
    this.dotMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    this.dotGeo = new THREE.SphereGeometry(0.35, 10, 8);
  }

  /** @param {boolean} active */
  setActive(active) {
    this.active = active;
    if (!active) this.clear();
  }

  clear() {
    this.startPoint = null;
    for (const child of [...this.group.children]) {
      child.geometry?.dispose?.();
    }
    this.group.clear();
    this.line = null;
  }

  /**
   * Record a measurement click point; returns `{ distanceM }` once two points are picked.
   * @param {THREE.Vector3} pt
   * @returns {{ pending: boolean, distanceM: number | null }}
   */
  addPoint(pt) {
    if (!this.startPoint) {
      this.clear();
      this.startPoint = pt.clone();
      const m = new THREE.Mesh(this.dotGeo, this.dotMat);
      m.position.copy(pt);
      this.group.add(m);
      return { pending: true, distanceM: null };
    }

    const end = pt.clone();
    const m = new THREE.Mesh(this.dotGeo, this.dotMat);
    m.position.copy(end);
    this.group.add(m);

    const geo = new THREE.BufferGeometry().setFromPoints([this.startPoint, end]);
    this.line = new THREE.Line(geo, this.mat);
    this.group.add(this.line);

    const distanceM = +this.startPoint.distanceTo(end).toFixed(2);
    this.startPoint = null;
    return { pending: false, distanceM };
  }

  dispose() {
    this.clear();
    this.mat.dispose();
    this.dotMat.dispose();
    this.dotGeo.dispose();
  }
}
