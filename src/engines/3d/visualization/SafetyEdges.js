import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SAFETY_LINE_M, TRACK_FACES } from '../../../data/platformEdges.js';
import { PLATS } from '../../../data/site.js';
import { WATCH } from '../../../domain/crowdScenario.js';
import { PH, ZS } from '../builders/helpers3d.js';

/**
 * Yellow-line monitoring in 3D (tender Ch. IV item 3, "platform safety line monitoring"), while a
 * crowd simulation runs: on a platform with people standing between the yellow line and the edge,
 * that strip glows red along every track face, pulsing faster while a train is coming in, with a
 * tag saying how many people are beyond the line. Nothing shows while the platforms are clear.
 */
export function buildSafetyEdges({ groups }) {
  const root = new THREE.Group();
  root.name = 'safety-edges';
  (groups.walk.parent ?? groups.people).add(root);

  const mat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  const strip = SAFETY_LINE_M / ZS; // plan units

  /** @type {Record<string, { meshes: THREE.Mesh[], tag: CSS2DObject }>} */
  const areas = {};
  for (const p of PLATS) {
    const faces = TRACK_FACES[p.z];
    if (p.ext || !faces) continue;
    const meshes = faces.map((k) => {
      const y = p[k];
      const [y0, y1] = k === 'y0' ? [y, y + strip] : [y - strip, y];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, (y1 - y0) * ZS), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((p.x0 + p.x1) / 2, PH + 0.06, ((y0 + y1) / 2) * ZS);
      m.renderOrder = 6;
      m.visible = false;
      root.add(m);
      return m;
    });
    const div = document.createElement('div');
    div.className = 'l3 edgechip';
    const tag = new CSS2DObject(div);
    tag.position.set((p.x0 + p.x1) / 2, PH + 2.6, meshes[0].position.z);
    tag.visible = false;
    root.add(tag);
    areas[p.z] = { meshes, tag };
  }

  let clock = 0;
  /**
   * @param {number} dt
   * @param {Record<string, { n: number, train: boolean }> | null} edge people beyond the line per platform area
   */
  const update = (dt, edge) => {
    clock += Math.min(dt, 0.1);
    let anyTrain = false;
    for (const [z, a] of Object.entries(areas)) {
      const e = edge?.[z];
      const on = !!e && e.n >= WATCH.edgePeople;
      for (const m of a.meshes) m.visible = on;
      a.tag.visible = on;
      if (!on) continue;
      anyTrain ||= e.train;
      const text = `⚠ ${Math.round(e.n).toLocaleString('en-IN')} too close to the edge${e.train ? ' · train coming in' : ''}`;
      if (a.tag.element.textContent !== text) a.tag.element.textContent = text;
      a.tag.element.classList.toggle('train', e.train);
    }
    // Pulse: faster and stronger while a train is coming in
    mat.opacity = anyTrain ? 0.45 + 0.35 * Math.abs(Math.sin(clock * 5)) : 0.32 + 0.18 * Math.abs(Math.sin(clock * 2));
  };

  return { update };
}
