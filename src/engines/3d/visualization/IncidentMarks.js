import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { DT, PH, ZS } from '../builders/helpers3d.js';
import { addRouteArc, animateRouteArc } from './routeArc.js';

/**
 * Breakdowns and blockages on the model (tender Ch. IV item 5), while a crowd simulation runs: a
 * red pulsing ring and a "⛔" tag on each lift, escalator, stair, bridge or gate that is out of
 * order or blocked. With a diversion in place (item 3, "route / path diversion"), a green arched
 * arrow runs from it to the other way, with arrows moving along it and a "Divert to …" tag.
 * Markers come and go with the incidents; rings and arrow heads grow with distance so they read
 * from the whole-station view.
 */

/** Height of a marker: bridge decks up on the deck, platform stairs / lifts at platform level, gates on the ground. */
export const heightOf = (m) => (m.kind === 'deck' ? DT + 0.4 : m.kind === 'gate' ? 0.3 : PH + 0.3);
const WHAT = { breakdown: { lift: 'Lift stopped', esc: 'Escalator stopped' }, blockage: {} };

export function buildIncidentMarks({ groups }) {
  const root = new THREE.Group();
  root.name = 'incident-marks';
  (groups.walk.parent ?? groups.people).add(root);

  // Drawn over roofs and canopies (no depth test), so a fault under a shelter or bridge roof still shows
  const ringGeo = new THREE.RingGeometry(5, 7, 48).rotateX(-Math.PI / 2);
  const discGeo = new THREE.CircleGeometry(5, 48).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const discMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.25, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

  /** @type {Map<number, { group: THREE.Group, ring: THREE.Mesh, disc: THREE.Mesh, tag: CSS2DObject, diverted: boolean, arc?: ReturnType<typeof addRouteArc> }>} */
  const shown = new Map();
  let clock = 0;

  const add = (m) => {
    const group = new THREE.Group();
    group.position.set(m.x, heightOf(m), m.y * ZS);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const disc = new THREE.Mesh(discGeo, discMat);
    ring.renderOrder = disc.renderOrder = 20;
    group.add(disc, ring);
    const div = document.createElement('div');
    div.className = 'l3 incchip';
    const label = WHAT[m.type]?.[m.kind] ?? (m.type === 'blockage' ? 'Blocked' : 'Closed');
    div.textContent = `⛔ ${label} · ${m.name}`;
    const tag = new CSS2DObject(div);
    tag.position.set(0, 3.2, 0);
    group.add(tag);
    root.add(group);
    let arc;
    if (m.diverted && m.to) {
      const to = new THREE.Vector3(m.to.x - m.x, heightOf(m.to) - heightOf(m), (m.to.y - m.y) * ZS);
      arc = addRouteArc(group, new THREE.Vector3(), to, { label: `↪ Divert to ${m.to.name} · ${m.to.m} m` });
    }
    shown.set(m.id, { group, ring, disc, tag, diverted: !!m.diverted, arc });
  };

  const remove = (id) => {
    const s = shown.get(id);
    if (!s) return;
    s.arc?.dispose();
    s.tag.element.remove();
    s.group.removeFromParent();
    shown.delete(id);
  };

  /**
   * @param {number} dt
   * @param {Array<{ id: number, kind: string, type: string, name: string, x: number, y: number, diverted?: boolean, to?: any }> | null} marks open incidents
   * @param {THREE.Vector3} [camPos] rings and arrow heads grow with distance, so they read from the whole-station view
   */
  const update = (dt, marks, camPos) => {
    clock += Math.min(dt, 0.1);
    const want = new Map((marks ?? []).map((m) => [m.id, m]));
    // Gone, or diverted since it was drawn: rebuild
    for (const [id, s] of [...shown]) if (!want.has(id) || s.diverted !== !!want.get(id).diverted) remove(id);
    for (const m of marks ?? []) if (!shown.has(m.id)) add(m);
    const pulse = 1 + 0.25 * Math.abs(Math.sin(clock * 3));
    for (const { group, ring, disc, arc } of shown.values()) {
      const far = camPos ? Math.min(5, Math.max(1, camPos.distanceTo(group.position) / 140)) : 1;
      ring.scale.setScalar(pulse * far);
      disc.scale.setScalar(far);
      if (arc) animateRouteArc(arc, group, clock, far);
    }
  };

  return { update };
}
