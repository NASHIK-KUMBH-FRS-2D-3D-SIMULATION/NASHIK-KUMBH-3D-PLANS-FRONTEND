import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { ZS } from '../builders/helpers3d.js';

/**
 * VMS / AI analytics alerts on the model (tender Ch. IV items 6, 8, 9), while a crowd simulation
 * runs: a purple pulsing ring at the camera that raised each open alert, a stem up to the camera,
 * and a tag — "Intrusion · NK-PF4-12P". SIMULATED (scripted demo events). Markers grow with distance
 * so they read from the whole-station view.
 */
export function buildAiMarks({ groups, ptPos }) {
  const root = new THREE.Group();
  root.name = 'ai-marks';
  (groups.walk.parent ?? groups.people).add(root);

  const ringGeo = new THREE.RingGeometry(4, 5.6, 4).rotateX(-Math.PI / 2).rotateY(Math.PI / 4);
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const ringMat = { critical: mat(0x9333ea, 0.95), other: mat(0x7c3aed, 0.85) };
  const stemMat = new THREE.LineBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.8, depthTest: false });

  /** @type {Map<number, { group: THREE.Group, ring: THREE.Mesh, tag: CSS2DObject }>} */
  const shown = new Map();
  let clock = 0;

  const add = (m) => {
    const at = ptPos.get(m.pointId);
    const ground = at ? at[3] : 0.2;
    const camY = at ? at[1] : ground + 4;
    const group = new THREE.Group();
    group.position.set(at ? at[0] : m.x, ground + 0.15, at ? at[2] : m.y * ZS);
    const ring = new THREE.Mesh(ringGeo, m.level === 'critical' ? ringMat.critical : ringMat.other);
    ring.renderOrder = 22;
    const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, camY - ground, 0)]), stemMat);
    stem.renderOrder = 22;
    group.add(ring, stem);
    const div = document.createElement('div');
    div.className = `l3 aichip ${m.level === 'critical' ? 'crit' : ''}`;
    div.textContent = `AI · ${m.label} · ${m.camId}`;
    const tag = new CSS2DObject(div);
    tag.position.set(0, camY - ground + 2.2, 0);
    group.add(tag);
    root.add(group);
    shown.set(m.id, { group, ring, tag, stem });
  };

  const remove = (id) => {
    const s = shown.get(id);
    if (!s) return;
    s.tag.element.remove();
    s.stem.geometry.dispose();
    s.group.removeFromParent();
    shown.delete(id);
  };

  /**
   * @param {number} dt
   * @param {Array<{ id: number, label: string, level: string, camId: string, pointId: string, x: number, y: number }> | null} marks open analytics alerts
   * @param {THREE.Vector3} [camPos]
   */
  const update = (dt, marks, camPos) => {
    clock += Math.min(dt, 0.1);
    const want = new Set((marks ?? []).map((m) => m.id));
    for (const id of [...shown.keys()]) if (!want.has(id)) remove(id);
    for (const m of marks ?? []) if (!shown.has(m.id)) add(m);
    const pulse = 1 + 0.3 * Math.abs(Math.sin(clock * 4));
    for (const { group, ring } of shown.values()) {
      const far = camPos ? Math.min(5, Math.max(1, camPos.distanceTo(group.position) / 140)) : 1;
      ring.scale.setScalar(pulse * far);
    }
  };

  return { update };
}
