import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { PH, ZS } from '../builders/helpers3d.js';
import { addRouteArc, animateRouteArc } from './routeArc.js';

/**
 * Evacuation on the model (tender Ch. IV item 3, "evacuation options"): while an area is being
 * cleared, green arched exit routes run from it to the nearest open exits (arrows walking along
 * them, each exit named where the route ends), with a tag over the area: people left and the time
 * to clear — or "clear" once it is empty.
 */
export function buildEvacRoutes({ groups }) {
  const root = new THREE.Group();
  root.name = 'evac-routes';
  (groups.walk.parent ?? groups.people).add(root);

  let current = null; // { key, group, arcs, tag }
  let clock = 0;

  const clear = () => {
    if (!current) return;
    for (const a of current.arcs) a.dispose();
    current.tag.element.remove();
    current.group.removeFromParent();
    current = null;
  };

  const build = (ev) => {
    const group = new THREE.Group();
    group.position.set(ev.from.x, PH + 1, ev.from.y * ZS);
    root.add(group);
    const arcs = ev.exits.map((g) =>
      addRouteArc(group, new THREE.Vector3(), new THREE.Vector3(g.x - ev.from.x, 0.5 - (PH + 1), (g.y - ev.from.y) * ZS), { label: `Exit · ${g.name}`, cls: 'divchip', heads: 6, labelAt: 'end' })
    );
    const div = document.createElement('div');
    div.className = 'l3 evacchip';
    const tag = new CSS2DObject(div);
    tag.position.set(0, 6, 0);
    group.add(tag);
    current = { key: `${ev.area}:${ev.exits.map((g) => g.id).join(',')}`, group, arcs, tag };
  };

  /**
   * @param {number} dt
   * @param {{ area: string, name: string, from: { x: number, y: number }, exits: Array<{ id: string, name: string, x: number, y: number }>, people: number, etaMin: number, cleared: boolean } | null} ev
   * @param {THREE.Vector3} [camPos]
   */
  const update = (dt, ev, camPos) => {
    clock += Math.min(dt, 0.1);
    const key = ev ? `${ev.area}:${ev.exits.map((g) => g.id).join(',')}` : null;
    if (current && current.key !== key) clear();
    if (!ev) return;
    if (!current) build(ev);
    const text = ev.cleared ? `✓ ${ev.name} clear` : `EVACUATING ${ev.name} · ${ev.people.toLocaleString('en-IN')} left · clear in about ${ev.etaMin} min`;
    if (current.tag.element.textContent !== text) current.tag.element.textContent = text;
    current.tag.element.classList.toggle('done', ev.cleared);
    const far = camPos ? Math.min(5, Math.max(1, camPos.distanceTo(current.group.position) / 140)) : 1;
    for (const a of current.arcs) animateRouteArc(a, current.group, clock, far);
  };

  return { update };
}
