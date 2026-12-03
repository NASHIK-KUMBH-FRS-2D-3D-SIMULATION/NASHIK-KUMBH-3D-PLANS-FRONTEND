import * as THREE from 'three';
import { sampleJourney } from './PedestrianSimulation.js';

/**
 * Builds slow directional flow arrows along passenger journeys, drawn only near the viewer.
 */
export function buildFlowArrows({ groups, materials, journeys }) {
  const coneGeo = new THREE.ConeGeometry(0.45, 1.4, 10).rotateX(Math.PI / 2);
  const flows = [];

  for (const j of journeys) {
    const n = Math.max(2, Math.round(j.totalLen / 16));
    const col = j.col === 0xd97706 ? 0xd97706 : j.col === 0x7c3aed ? 0x7c3aed : 0x16a34a;
    const mat = materials.basic(col);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(coneGeo, mat);
      groups.flow.add(m);
      flows.push({ mesh: m, journey: j, arc: (j.totalLen * k) / n });
    }
  }

  /** @param {number} dt @param {THREE.Vector3} camPos */
  const update = (dt, camPos) => {
    if (!groups.flow.visible) return;
    for (const f of flows) {
      f.arc += 2.5 * dt;
      const { pos, dir } = sampleJourney(f.journey, f.arc);
      const visible = camPos.distanceTo(pos) < 420;
      f.mesh.visible = visible;
      if (!visible) continue;
      f.mesh.position.set(pos.x, pos.y + 0.6, pos.z);
      if (dir.lengthSq() > 1e-6) {
        f.mesh.lookAt(pos.x + dir.x, pos.y + 0.6 + dir.y, pos.z + dir.z);
      }
    }
  };

  return { update };
}
