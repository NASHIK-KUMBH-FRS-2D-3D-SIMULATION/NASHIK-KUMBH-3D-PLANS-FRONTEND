import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FOBS } from '../../../data/fobs.js';
import { GATES } from '../../../data/gates.js';
import { PLATS } from '../../../data/site.js';
import { APPROACHES } from '../../../domain/approaches.js';
import { DT, ZS } from '../builders/helpers3d.js';

/**
 * Directional flow (tender Ch. II / IV: "directional flow detection", "conflict situation"), shown
 * with the "Flow" layer while a crowd simulation runs (SIMULATED, not camera analytics):
 *   - every entry / exit: green arrows walking in, blue arrows walking out, with a tag of people per
 *     minute each way;
 *   - every foot over bridge deck: green arrows from both stair ends towards the platforms, blue
 *     arrows from the platforms out towards the ends; the tag turns red when the two directions
 *     crowd each other (two-way crowding);
 *   - routes to the station (item 1, "en routes to stations"): green arrows along each road of the
 *     plan from both of its ends to the entries on it, then into each entry, tagged with people
 *     per minute arriving from that end (domain/approaches.js).
 * Arrows grow and move faster with more people; a direction with nobody on it shows no arrows.
 */

const IN_COL = 0x16a34a;
const OUT_COL = 0x2563eb;
const CLASH_COL = 0xdc2626;
/** Arrows per lane, and lane length (m) at a gate. */
const PER_LANE = 6;
const GATE_LANE_M = 22;

/** Flat arrow lying on the floor, pointing along +Z. */
function arrowGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 1.1);
  s.lineTo(0.95, -0.2);
  s.lineTo(0.38, -0.2);
  s.lineTo(0.38, -1);
  s.lineTo(-0.38, -1);
  s.lineTo(-0.38, -0.2);
  s.lineTo(-0.95, -0.2);
  s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);
}

/** Floor tag: people per minute each way. */
function tag() {
  const div = document.createElement('div');
  div.className = 'l3 flowchip';
  const obj = new CSS2DObject(div);
  obj.visible = false;
  return obj;
}

/** @param {{ groups: Record<string, THREE.Group> }} deps */
export function buildFlowLayer({ groups }) {
  const root = new THREE.Group();
  root.name = 'flow-layer';
  root.visible = false;
  (groups.walk.parent ?? groups.people).add(root);

  const geo = arrowGeometry();
  const mat = (col) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mats = { in: mat(IN_COL), out: mat(OUT_COL), clash: mat(CLASH_COL) };

  /**
   * A lane: arrows moving from `a` to `b` (world points), drawn `h` m up.
   * @returns {{ a: THREE.Vector3, b: THREE.Vector3, meshes: THREE.Mesh[], kind: 'in' | 'out' }}
   */
  const lane = (a, b, kind, count = PER_LANE, big = 1) => {
    const meshes = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mats[kind]);
      m.renderOrder = 7;
      m.visible = false;
      root.add(m);
      meshes.push(m);
    }
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    for (const m of meshes) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    return { a, b, meshes, kind, len: a.distanceTo(b), big };
  };

  // Middle of the platforms: "in" at a gate points towards it
  const cx = PLATS.reduce((s, p) => s + (p.x0 + p.x1) / 2, 0) / Math.max(1, PLATS.length);
  const cy = PLATS.reduce((s, p) => s + (p.y0 + p.y1) / 2, 0) / Math.max(1, PLATS.length);
  const centre = new THREE.Vector3(cx, 0, cy * ZS);

  const gates = GATES.map((g) => {
    const at = new THREE.Vector3(g.x, 0.25, g.y * ZS);
    const inward = new THREE.Vector3().subVectors(centre, at).setY(0).normalize();
    const side = new THREE.Vector3(-inward.z, 0, inward.x).multiplyScalar(1.6);
    const from = at.clone().addScaledVector(inward, -GATE_LANE_M * 0.6);
    const to = at.clone().addScaledVector(inward, GATE_LANE_M * 0.4);
    const label = tag();
    label.position.copy(at).addScaledVector(inward, -GATE_LANE_M * 0.75).setY(1.2);
    root.add(label);
    return {
      id: g.id,
      use: g.use,
      label,
      lanes: [
        ...(g.use !== 'out' ? [lane(from.clone().add(side), to.clone().add(side), 'in')] : []),
        ...(g.use !== 'in' ? [lane(to.clone().sub(side), from.clone().sub(side), 'out')] : []),
      ],
    };
  });

  const bridges = FOBS.map((f) => {
    const h = DT + 0.3;
    const top = new THREE.Vector3(f.x, h, (f.top + 3) * ZS);
    const bot = new THREE.Vector3(f.x, h, (f.bot - 3) * ZS);
    const mid = top.clone().lerp(bot, 0.5);
    const L = new THREE.Vector3(-1.3, 0, 0);
    const R = new THREE.Vector3(1.3, 0, 0);
    const label = tag();
    label.position.copy(mid).setY(h + 2.2);
    root.add(label);
    return {
      label,
      lanes: [
        // Towards the platforms: in from both ends; leaving: out from the middle to both ends
        lane(top.clone().add(L), mid.clone().add(L), 'in'),
        lane(bot.clone().add(L), mid.clone().add(L), 'in'),
        lane(mid.clone().add(R), top.clone().add(R), 'out'),
        lane(mid.clone().add(R), bot.clone().add(R), 'out'),
      ],
    };
  });

  // Roads to the station: from each end of the road to its entries, then into each entry
  const v = (x, y) => new THREE.Vector3(x, 0.3, y * ZS);
  const roads = APPROACHES.map((a) => ({
    a,
    ends: a.ends.map((e) => {
      const label = tag();
      label.position.copy(v(e.from, a.y)).setY(2.4);
      root.add(label);
      return { e, label, lane: lane(v(e.from, a.y), v(e.to, a.y), 'in', Math.max(6, Math.round(Math.abs(e.to - e.from) / 25)), 2.2) };
    }),
    legs: a.legs.map((l) => ({ gate: l.gate, lane: lane(v(l.x, a.y), v(l.x, l.y), 'in', 4, 1.6) })),
  }));
  const roadLanes = roads.flatMap((r) => [...r.ends.map((e) => e.lane), ...r.legs.map((l) => l.lane)]);
  const roadLabels = roads.flatMap((r) => r.ends.map((e) => e.label));

  let visible = false;
  let clock = 0;
  let shown = null;

  /** Place a lane's arrows for a flow of `perMin` people a minute. */
  const drawLane = (ln, perMin, clash) => {
    const on = perMin >= 1;
    const size = (0.9 + Math.min(1.6, perMin / 120)) * ln.big;
    const speed = 2 + Math.min(6, perMin / 40);
    for (let i = 0; i < ln.meshes.length; i++) {
      const m = ln.meshes[i];
      m.visible = on;
      if (!on) continue;
      const u = (((clock * speed) / ln.len + i / ln.meshes.length) % 1 + 1) % 1;
      m.position.lerpVectors(ln.a, ln.b, u);
      m.scale.setScalar(size);
      m.material = clash && ln.kind === 'in' ? mats.clash : mats[ln.kind];
    }
  };

  const setTag = (label, html, cls) => {
    if (label.userData.html !== html) {
      label.element.innerHTML = html;
      label.userData.html = html;
    }
    label.element.className = `l3 flowchip ${cls}`;
  };

  /**
   * Each frame while shown.
   * @param {number} dt
   * @param {{ gates: Record<string, { in: number, out: number }>, toPlatforms: number, toExits: number, twoWay: boolean } | null} flow
   * @param {THREE.Vector3} camPos
   */
  const update = (dt, flow, camPos) => {
    if (!visible) return;
    clock += Math.min(dt, 0.1);
    const running = !!flow;
    if (running !== shown) {
      shown = running;
      if (!running) {
        for (const g of [...gates, ...bridges]) {
          g.label.visible = false;
          for (const ln of g.lanes) for (const m of ln.meshes) m.visible = false;
        }
        for (const ln of roadLanes) for (const m of ln.meshes) m.visible = false;
        for (const l of roadLabels) l.visible = false;
      }
    }
    if (!running) return;
    const near = (p) => camPos.distanceTo(p) < 520;
    for (const g of gates) {
      const f = flow.gates[g.id] ?? { in: 0, out: 0 };
      for (const ln of g.lanes) drawLane(ln, ln.kind === 'in' ? f.in : f.out, false);
      g.label.visible = near(g.label.position);
      const parts = [];
      if (g.use !== 'out') parts.push(`<i class="in">▲</i>${Math.round(f.in)}`);
      if (g.use !== 'in') parts.push(`<i class="out">▼</i>${Math.round(f.out)}`);
      setTag(g.label, `${parts.join(' ')}<small>/min</small>`, '');
    }
    const n = Math.max(1, bridges.length);
    for (const b of bridges) {
      const up = flow.toPlatforms / n;
      const out = flow.toExits / n;
      for (const ln of b.lanes) drawLane(ln, (ln.kind === 'in' ? up : out) / 2, flow.twoWay);
      b.label.visible = near(b.label.position);
      setTag(
        b.label,
        `<i class="in">▲</i>${Math.round(up)} <i class="out">▼</i>${Math.round(out)}<small>/min</small>${flow.twoWay ? '<em>Two-way crowding</em>' : ''}`,
        flow.twoWay ? 'clash' : ''
      );
    }
    for (const r of roads) {
      const total = r.a.gates.reduce((sum, id) => sum + (flow.gates[id]?.in ?? 0), 0);
      for (const e of r.ends) {
        drawLane(e.lane, total / 2, false);
        e.label.visible = near(e.label.position);
        setTag(e.label, `${r.a.road} · from ${e.e.end} <i class="in">▲</i>${Math.round(total / 2)}<small>/min</small>`, 'road');
      }
      for (const l of r.legs) drawLane(l.lane, flow.gates[l.gate]?.in ?? 0, false);
    }
  };

  const setVisible = (on) => {
    visible = !!on;
    root.visible = visible;
    shown = null;
    if (!visible) for (const l of [...gates.map((g) => g.label), ...bridges.map((b) => b.label), ...roadLabels]) l.visible = false;
  };

  return { update, setVisible };
}
