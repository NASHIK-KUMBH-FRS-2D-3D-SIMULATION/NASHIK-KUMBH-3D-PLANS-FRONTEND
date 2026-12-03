import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ZS } from './helpers3d.js';
import { CONTACT_H, RAIL_OFFSET, RAIL_TOP } from './TrackBuilder.js';

/**
 * Moving trains for context (SIMULATED — not a timetable): passenger rakes that brake into the
 * platform, dwell, and pull out, plus a freight train passing through on the PF-4 line.
 * Motion is along the straight main lines only (plan y = 116, 128, 212, 224).
 */

const COACH_L = 22.5;
const GAP = 1.1;
const LOCO_L = 20;

/** Train runs: line (plan y), direction, coaches, platform stop chainage, timing offset (s). */
/** `pf`: the platform this run serves when the crowd scenario drives the trains. */
const RUNS = [
  { y: 224, dir: 1, coaches: 16, stopX: -60, kind: 'mail', phase: 0, pf: 'PF1' },
  { y: 212, dir: -1, coaches: 14, stopX: 40, kind: 'express', phase: 55, pf: 'PF2' },
  { y: 128, dir: 1, coaches: 12, stopX: 70, kind: 'emu', phase: 105, pf: 'PF3' },
  { y: 116, dir: -1, coaches: 30, stopX: null, kind: 'freight', phase: 30 },
  // Scenario only: passenger train at Platform 4 (the freight is held while a scenario runs)
  { y: 116, dir: -1, coaches: 16, stopX: 170, kind: 'mail', phase: 0, pf: 'PF4', scenarioOnly: true },
];

const APPROACH_M = 700; // braking distance shown on screen
const APPROACH_S = 55;
const DWELL_S = 22;
const DEPART_S = 50;
const REST_S = 18;
const CYCLE_S = APPROACH_S + DWELL_S + DEPART_S + REST_S;
const FREIGHT_SPEED = 14; // m/s
const SPAN = [-900, 1500];

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager }} deps
 */
export function buildTrains({ groups, materials }) {
  const tex = materials.tex;
  const liveries = {
    mail: materials.standard(0xffffff, { map: tex.coachSide('red'), roughness: 0.45, metalness: 0.15 }),
    express: materials.standard(0xffffff, { map: tex.coachSide('blue'), roughness: 0.45, metalness: 0.15 }),
    emu: materials.standard(0xffffff, { map: tex.coachSide('white'), roughness: 0.4, metalness: 0.15 }),
  };
  const locoMat = materials.standard(0xffffff, { map: tex.locoSide(), roughness: 0.45, metalness: 0.15 });
  const roofMat = materials.standard(0x9aa1a9, { metalness: 0.55, roughness: 0.45 });
  const darkMat = materials.standard(0x22262b, { metalness: 0.5, roughness: 0.6 });
  const steelMat = materials.standard(0xb8bec5, { metalness: 0.85, roughness: 0.3 });
  const glassMat = materials.standard(0x0f172a, { metalness: 0.7, roughness: 0.12 });
  const lampMat = materials.standard(0xfff7d6, { emissive: 0xfff1b8, emissiveIntensity: 1.2 });
  const wagonMat = materials.standard(0x7a3b22, { roughness: 0.85, metalness: 0.2 });

  /** Box with its long sides textured and ends / top / bottom sampling the body colour. */
  const bodyGeo = (L, H, W) => {
    const g = new THREE.BoxGeometry(L, H, W);
    const uv = g.attributes.uv;
    for (let face = 0; face < 4; face++) {
      for (let k = 0; k < 4; k++) uv.setXY(face * 4 + k, 0.02, 0.97);
    }
    uv.needsUpdate = true;
    return g;
  };
  const at = (geo, x, y, z = 0) => geo.translate(x, y, z);
  const wheelGeo = () => new THREE.CylinderGeometry(0.46, 0.46, 0.12, 14).rotateX(Math.PI / 2);

  /** Bogie: frame, springs and two wheelsets, centred at local x. */
  const bogie = (dark, steel, x) => {
    dark.push(at(new THREE.BoxGeometry(2.9, 0.42, 2.2), x, 0.62));
    for (const wx of [-1.25, 1.25]) {
      for (const wz of [-RAIL_OFFSET, RAIL_OFFSET]) steel.push(at(wheelGeo(), x + wx, 0.46, wz));
      dark.push(at(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 8).rotateX(Math.PI / 2), x + wx, 0.46));
    }
  };

  const trains = RUNS.map((run) => {
    const g = new THREE.Group();
    g.position.set(0, RAIL_TOP, run.y * ZS);
    groups.struct.add(g);

    const parts = { body: [], loco: [], roof: [], dark: [], steel: [], glass: [], lamp: [], wagon: [] };

    // --- WAP-7 style locomotive at the head (x = 0 is the front, rake trails to -x) ---
    parts.loco.push(at(bodyGeo(LOCO_L, 3.0, 3.1), -LOCO_L / 2, 2.55));
    parts.roof.push(at(new THREE.BoxGeometry(LOCO_L - 1.2, 0.35, 2.7), -LOCO_L / 2, 4.2));
    // Roof equipment: resistor / cooling hatches, line insulators and the lowered front pantograph
    for (const rx of [-7, -9.5, -12]) parts.roof.push(at(new THREE.BoxGeometry(2, 0.22, 1.9), rx, 4.48));
    parts.dark.push(at(new THREE.BoxGeometry(1.6, 0.18, 1.4), -4.5, 4.46));
    parts.steel.push(at(new THREE.BoxGeometry(2.2, 0.06, 1.6), -4.5, 4.62));
    parts.steel.push(at(new THREE.BoxGeometry(0.1, 0.06, 1.8), -4.5, 4.7));
    parts.glass.push(at(new THREE.BoxGeometry(0.08, 0.95, 2.5), 0.02, 3.3));
    parts.glass.push(at(new THREE.BoxGeometry(0.08, 0.95, 2.5), -LOCO_L - 0.02, 3.3));
    for (const z of [-0.95, 0.95]) parts.lamp.push(at(new THREE.BoxGeometry(0.06, 0.18, 0.28), 0.04, 1.75, z));
    parts.dark.push(at(new THREE.BoxGeometry(LOCO_L - 2, 0.5, 2.6), -LOCO_L / 2, 1.0));
    for (const bx of [-3.4, -LOCO_L + 3.4]) bogie(parts.dark, parts.steel, bx);
    // Pantograph raised to the 25 kV contact wire
    const panX = -LOCO_L + 4.5;
    const top = 4.38;
    const head = CONTACT_H - RAIL_TOP;
    for (const z of [-0.6, 0.6]) {
      parts.steel.push(at(new THREE.CylinderGeometry(0.04, 0.04, head - top, 6), panX - 0.6, (top + head) / 2, z));
      parts.steel.push(at(new THREE.CylinderGeometry(0.04, 0.04, head - top, 6), panX + 0.6, (top + head) / 2, z));
    }
    parts.steel.push(at(new THREE.BoxGeometry(0.12, 0.06, 1.8), panX, head, 0));
    parts.dark.push(at(new THREE.BoxGeometry(1.6, 0.18, 1.4), panX, top, 0));

    let x = -LOCO_L - GAP;
    if (run.kind === 'freight') {
      // BOXN open wagons with side stiffeners
      for (let i = 0; i < run.coaches; i++) {
        parts.wagon.push(at(new THREE.BoxGeometry(14, 2.4, 3.0), x - 7, 2.1));
        for (let k = 1; k < 8; k++) parts.dark.push(at(new THREE.BoxGeometry(0.12, 2.2, 3.06), x - (14 * k) / 8, 2.1));
        parts.dark.push(at(new THREE.BoxGeometry(13.4, 0.08, 2.6), x - 7, 3.25));
        for (const bx of [-2.4, -11.6]) bogie(parts.dark, parts.steel, x + bx);
        x -= 14 + GAP;
      }
    } else {
      for (let i = 0; i < run.coaches; i++) {
        const cx = x - COACH_L / 2;
        parts.body.push(at(bodyGeo(COACH_L, 2.9, 3.1), cx, 2.45));
        // Rounded LHB roof
        parts.roof.push(
          at(new THREE.CylinderGeometry(1.55, 1.55, COACH_L, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.34, 1), cx, 3.9)
        );
        // Roof-mounted AC package units and exhaust vents
        for (const vx of [-COACH_L / 2 + 3, COACH_L / 2 - 3]) parts.roof.push(at(new THREE.BoxGeometry(2.4, 0.32, 1.6), cx + vx, 4.42));
        for (const vx of [-5, -1.5, 1.5, 5]) parts.roof.push(at(new THREE.BoxGeometry(0.7, 0.14, 0.7), cx + vx, 4.4));
        parts.dark.push(at(new THREE.BoxGeometry(COACH_L - 3, 0.55, 2.5), cx, 0.95));
        for (const bx of [-2.8, -COACH_L + 2.8]) bogie(parts.dark, parts.steel, x + bx);
        // Gangway bellows to the next vehicle
        parts.dark.push(at(new THREE.BoxGeometry(GAP + 0.3, 2.3, 1.6), x + GAP / 2, 2.45));
        x -= COACH_L + GAP;
      }
    }

    const mats = {
      body: liveries[run.kind] ?? liveries.mail,
      loco: locoMat,
      roof: roofMat,
      dark: darkMat,
      steel: steelMat,
      glass: glassMat,
      lamp: lampMat,
      wagon: wagonMat,
    };
    for (const [k, list] of Object.entries(parts)) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      for (const geo of list) geo.dispose();
      const m = new THREE.Mesh(merged, mats[k]);
      m.castShadow = k !== 'lamp' && k !== 'glass';
      g.add(m);
    }

    const length = -x;
    // Turn (not mirror) trains running towards -x so liveries and lettering read correctly
    g.rotation.y = run.dir < 0 ? Math.PI : 0;
    return { run, g, length };
  });

  /** Head position for a stopping train at a stage of its call. */
  const headAt = (run, length, stage, u) => {
    const d = run.dir;
    const headStop = run.stopX + (d * length) / 2;
    if (stage === 'approach') return headStop - d * APPROACH_M * (1 - u) * (1 - u); // braking
    if (stage === 'dwell') return headStop;
    return headStop + d * (APPROACH_M + length) * u * u; // accelerating away
  };

  /**
   * Position every train for the current time.
   * @param {number} elapsed seconds since start
   * @param {Record<string, { stage: 'approach' | 'dwell' | 'depart', u: number }> | null} [scripted]
   *   crowd scenario trains per platform (SIMULATED); null for the ambient loop
   */
  const update = (elapsed, scripted = null) => {
    for (const { run, g, length } of trains) {
      const d = run.dir;
      if (scripted) {
        const st = run.pf && scripted[run.pf];
        g.visible = !!st;
        if (st) g.position.x = headAt(run, length, st.stage, st.u);
        continue;
      }
      if (run.scenarioOnly) {
        g.visible = false;
        continue;
      }
      if (run.stopX == null) {
        // Freight: constant speed through the station, then wraps round
        const travel = SPAN[1] - SPAN[0] + length;
        const s = ((elapsed + run.phase) * FREIGHT_SPEED) % travel;
        g.position.x = d > 0 ? SPAN[0] + s : SPAN[1] - s;
        g.visible = true;
        continue;
      }
      // Head stops so the rake sits centred on the platform
      const t = (elapsed + run.phase) % CYCLE_S;
      let head;
      if (t < APPROACH_S) head = headAt(run, length, 'approach', t / APPROACH_S);
      else if (t < APPROACH_S + DWELL_S) head = headAt(run, length, 'dwell', 0);
      else if (t < APPROACH_S + DWELL_S + DEPART_S) head = headAt(run, length, 'depart', (t - APPROACH_S - DWELL_S) / DEPART_S);
      else {
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.x = head;
    }
  };
  update(0);

  return { update };
}
