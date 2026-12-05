import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

/**
 * Green arched arrow from one point to another, drawn over roofs, with arrow heads walking along it
 * and an optional tag at the top — used for diversions and evacuation routes. Points are world
 * positions relative to `group`.
 */
const tubeMat = new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false });
const headGeo = new THREE.ConeGeometry(3.2, 7, 16).rotateX(Math.PI / 2);
const headMat = new THREE.MeshBasicMaterial({ color: 0x15803d, depthTest: false, toneMapped: false });

/**
 * @param {THREE.Group} group
 * @param {THREE.Vector3} a start (in group space)
 * @param {THREE.Vector3} b end (in group space)
 * @param {{ label?: string, cls?: string, heads?: number, labelAt?: 'top' | 'end' }} [opts] tag at the top of the arc (default) or at its end
 * @returns {{ curve: THREE.QuadraticBezierCurve3, heads: THREE.Mesh[], dispose: () => void }}
 */
export function addRouteArc(group, a, b, opts = {}) {
  const lift = 10 + a.distanceTo(b) * 0.3;
  const mid = a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + lift);
  const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
  const geo = new THREE.TubeGeometry(curve, 64, 1.5, 10, false);
  const tube = new THREE.Mesh(geo, tubeMat);
  tube.renderOrder = 20;
  group.add(tube);
  const heads = Array.from({ length: opts.heads ?? 5 }, () => {
    const h = new THREE.Mesh(headGeo, headMat);
    h.renderOrder = 21;
    group.add(h);
    return h;
  });
  let tag = null;
  if (opts.label) {
    const div = document.createElement('div');
    div.className = `l3 ${opts.cls ?? 'divchip'}`;
    div.textContent = opts.label;
    tag = new CSS2DObject(div);
    tag.position.copy(curve.getPoint(opts.labelAt === 'end' ? 1 : 0.5)).add(new THREE.Vector3(0, opts.labelAt === 'end' ? 4 : 2.5, 0));
    group.add(tag);
  }
  return {
    curve,
    heads,
    dispose() {
      tube.removeFromParent();
      geo.dispose();
      for (const h of heads) h.removeFromParent();
      if (tag) {
        tag.element.remove();
        tag.removeFromParent();
      }
    },
  };
}

const tmp = new THREE.Vector3();
/**
 * Walk the arrow heads along the arc (call each frame); `scale` grows them with distance.
 * @param {{ curve: THREE.QuadraticBezierCurve3, heads: THREE.Mesh[] }} arc
 * @param {THREE.Group} group
 * @param {number} clock seconds
 * @param {number} [scale]
 */
export function animateRouteArc(arc, group, clock, scale = 1) {
  arc.heads.forEach((h, i) => {
    const u = (clock * 0.25 + i / arc.heads.length) % 1;
    arc.curve.getPoint(u, h.position);
    arc.curve.getTangent(u, tmp);
    h.scale.setScalar(scale);
    // lookAt takes a world point; the arc is drawn in the group's own frame
    h.lookAt(group.localToWorld(h.position.clone().add(tmp)));
  });
}
