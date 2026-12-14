import * as THREE from 'three';
import { LCS } from '../../../data/frame.js';
import { FB } from '../../../data/fobs.js';
import { CR } from '../../../data/ofc.js';
import { BLDS, PLATS } from '../../../data/site.js';
import { OFC_JOINTS } from '../../../domain/ofcJoints.js';
import { PLAN } from '../../../domain/plan.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { shelterSegments } from '../../../data/structures.js';
import { addBox, addMesh, baseAt, DT, isDeckAt, onPlat, PH, RL, ROOF, shelterProfile, toXZ, ZS } from './helpers3d.js';

/**
 * Builds 3D OFC backbone routes (ground, platform trench, LC crossing, FOB risers + under-deck trays),
 * 103 field Junction Boxes (IP enclosure + rain hood + orange band), fibre taps, and per-region Cat-6E drops.
 */
export function buildNetwork({ groups, materials, labels, ptPos }) {
  const ofcS = materials.standard(0xea580c, { emissive: 0x7c2d12, emissiveIntensity: 0.4 });
  const ofcE = materials.standard(0xf59e0b, { emissive: 0x78350f, emissiveIntensity: 0.3 });
  const ofcHighlight = materials.standard(0x22d3ee, { emissive: 0x0891b2, emissiveIntensity: 0.7 });
  const trayMat = materials.standard(0x94a3b8, { metalness: 0.5, roughness: 0.4 });

  const inBld = (x, y) =>
    BLDS.some((b) => x > b.x0 + 0.5 && x < b.x1 - 0.5 && y > b.y0 + 0.5 && y < b.y1 - 0.5) ||
    (x > CR.x && x < CR.x + CR.w && y > CR.y && y < CR.y + CR.h);
  const atLC = (x, vert) => vert && LCS.some((l) => Math.abs(x - l.x) < 7);
  const stateAt = (x, y, vert) => {
    const f = vert && isDeckAt(x, y);
    if (f) return `deck:${f.id}`;
    if (inBld(x, y)) return 'bld';
    if (atLC(x, vert)) return 'lc';
    return onPlat(x, y) ? 'plat' : 'gnd';
  };
  const hOf = (st) => (st === 'lc' ? RL + 0.15 : st === 'plat' ? PH_LEVEL : 0.12);
  const PH_LEVEL = PH + 0.005;

  const trays = {};
  /** @type {Map<string, { baseMat: THREE.Material, meshes: THREE.Mesh[] }>} */
  const routeMeshes = new Map();

  for (const r of PLAN.ofcRoutes) {
    const baseMat = r.basis === 'survey' ? ofcS : ofcE;
    const meshes = [];
    routeMeshes.set(r.id, { baseMat, meshes });

    for (const seg of r.segments) {
      for (let i = 1; i < seg.length; i++) {
        const [ax, ay] = seg[i - 1];
        const [bx, by] = seg[i];
        const vert = ax === bx;
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * ZS)));
        let s0 = 0;
        let st0 = stateAt(ax, ay, vert);

        const flush = (u0, u1, st) => {
          const x0 = ax + (bx - ax) * u0;
          const y0 = ay + (by - ay) * u0;
          const x1 = ax + (bx - ax) * u1;
          const y1 = ay + (by - ay) * u1;
          if (st.startsWith('deck:')) {
            const id = st.slice(5);
            const t = trays[id] || (trays[id] = { y0: 1e9, y1: -1e9, m: baseMat });
            t.y0 = Math.min(t.y0, y0, y1);
            t.y1 = Math.max(t.y1, y0, y1);
            if (r.basis === 'survey') t.m = ofcS;
            return;
          }
          if (st === 'bld') return;
          const h = hOf(st);
          const m = addBox(
            Math.min(x0, x1) - 0.1,
            Math.min(y0, y1) - 0.1 / ZS,
            Math.max(x0, x1) + 0.1,
            Math.max(y0, y1) + 0.1 / ZS,
            h,
            h + 0.05,
            baseMat,
            groups.ofc,
            false
          );
          meshes.push(m);
        };

        for (let j = 1; j <= n; j++) {
          const u = j / n;
          const x = ax + (bx - ax) * u;
          const y = ay + (by - ay) * u;
          const st = j < n ? stateAt(x, y, vert) : st0;
          if (st !== st0 || j === n) {
            flush(s0, u, st0);
            if (
              st !== st0 &&
              (st.startsWith('deck:') || st0.startsWith('deck:')) &&
              st !== 'bld' &&
              st0 !== 'bld'
            ) {
              const f = FB[(st.startsWith('deck:') ? st : st0).slice(5)];
              const lo = hOf(st.startsWith('deck:') ? st0 : st);
              const [X, Z] = toXZ(f.x + 4.5, y);
              const riser = addMesh(
                new THREE.BoxGeometry(0.22, DT - 1 - lo, 0.22),
                baseMat,
                X,
                lo + (DT - 1 - lo) / 2,
                Z,
                groups.ofc,
                false
              );
              meshes.push(riser);
            }
            s0 = u;
            st0 = st;
          }
        }
      }
    }
  }

  for (const [id, t] of Object.entries(trays)) {
    const f = FB[id];
    addBox(f.x + 4.25, t.y0, f.x + 4.85, t.y1, DT - 1.15, DT - 0.95, trayMat, groups.ofc, false);
    addBox(f.x + 4.3, t.y0, f.x + 4.8, t.y1, DT - 0.95, DT - 0.85, t.m, groups.ofc, false);
  }

  // 103 field JBs + fibre taps + Cat-6E drops
  const jbBody = materials.standard(0xdfe3e8, { roughness: 0.5, metalness: 0.3 });
  const jbDoor = materials.standard(0xc7ccd3, { roughness: 0.45, metalness: 0.3 });
  const jbBand = materials.standard(0xd97706, { roughness: 0.5 });
  const jbMountMat = materials.standard(0x8b95a3, { metalness: 0.6, roughness: 0.4 });
  const jbPlateMat = materials.standard(0x64748b);
  // Cat-6E drops: teal cables in conduit, clearly different from the orange OFC
  const c6Mat = materials.standard(0x0d9488, { roughness: 0.5, emissive: 0x115e59, emissiveIntensity: 0.25 });
  const c6ActiveMat = materials.standard(0x22d3ee, { emissive: 0x0891b2, emissiveIntensity: 0.7 });

  // 9U wall-mount rack enclosure, drawn slightly oversized so it reads at station scale
  const jbBodyGeo = new THREE.BoxGeometry(0.9, 1.0, 0.55);
  const jbDoorGeo = new THREE.BoxGeometry(0.82, 0.88, 0.02);
  const jbBandGeo = new THREE.BoxGeometry(0.9, 0.1, 0.56);
  const jbHoodGeo = new THREE.BoxGeometry(1.0, 0.05, 0.66);
  const jbPlateGeo = new THREE.BoxGeometry(0.35, 0.05, 0.35);

  /** @type {Array<{ grp: THREE.Group, zone: string, jbId: string, lines: THREE.Mesh[] }>} */
  const c6Groups = [];

  // Cables under the pitched shelter roofs follow the sloped underside (12 cm below the sheets)
  const shelters = shelterSegments().map((g) => ({ g, pr: shelterProfile(g) }));
  const underAt = (x, z) => {
    const y = z / ZS;
    const hit = shelters.find(({ g }) => x >= g.x0 - 1 && x <= g.x1 + 1 && y >= g.y0 && y <= g.y1);
    return (hit ? hit.pr.underside(z) : ROOF) - 0.12;
  };
  /** Points along z at constant x, tracking the roof underside. */
  const alongRoof = (x, za, zb) =>
    Array.from({ length: 7 }, (_, k) => {
      const z = za + ((zb - za) * k) / 6;
      return new THREE.Vector3(x, underAt(x, z), z);
    });

  /** Junction-box positions (legend highlight): [X, top, Z, base]. */
  const jbPos = [];
  for (const j of PLAN.jbs) {
    const d = isDeckAt(j.x, j.y);
    const b = d ? DT : baseAt(j.x, j.y);
    const [X, Zm] = toXZ(j.x, j.y);
    // Platform boxes fixed to a shelter column or a camera pole (j.mount) hang on its side facing
    // the platform's middle (away from the track), on two steel straps; no pole of their own
    const mounted = !d && j.mount && j.mount.kind !== 'own pole';
    const pl = PLATS.find((q) => j.x >= q.x0 && j.x <= q.x1 && j.y >= q.y0 && j.y <= q.y1);
    const side = pl && (pl.y0 + pl.y1) / 2 < j.y ? -1 : 1;
    const off = mounted ? (j.mount.kind === 'shelter column' ? 0.5 : 0.38) * side : 0;
    const Z = Zm + off;
    // FOB boxes hang under the FOB roof. A box fixed to a column or camera pole in the passenger
    // area keeps 2.05 m clear under it (IRWM Jan 2026 410(2)(a): ≥ 2000 mm under hanging items);
    // a box on its own pole stands over that pole's foot, at 2.5 m under a roof or 2.1 m in the open
    const top = d ? DT + 3.0 : mounted ? b + 3.05 : b + (j.underRoof ? 2.5 : 2.1);
    /** Height of the under-roof cable run (null = drops run at ground / platform level). */
    const runH = d ? DT + 3.22 : j.underRoof ? underAt(X, Z) : null;

    if (d) {
      // Hanger rods to the roof sheet
      for (const dx of [-0.3, 0.3]) {
        addMesh(new THREE.CylinderGeometry(0.025, 0.025, DT + 3.3 - (top + 0.28), 6), jbMountMat, X + dx, (top + 0.28 + DT + 3.3) / 2, Z, groups.jb, false);
      }
      // Fibre rises from the under-deck tray, up the deck-edge post, into the box
      const [ex] = toXZ(d.x + 4.55, j.y);
      const riser = [
        addMesh(new THREE.BoxGeometry(0.14, top - 0.2 - (DT - 0.95), 0.14), ofcS, ex, (DT - 0.95 + top - 0.2) / 2, Z, groups.ofc, false),
        addMesh(new THREE.BoxGeometry(Math.abs(ex - X) + 0.14, 0.14, 0.14), ofcS, (ex + X) / 2, top - 0.2, Z, groups.ofc, false),
      ];
      routeMeshes.get(j.routeId)?.meshes.push(...riser);
    }

    if (j.tap && !d) {
      // Fibre tap from the route to the foot of the box's mount: across the platform, then along it
      const legs = [
        [j.tap.x, j.tap.y, j.tap.x, j.y],
        [j.tap.x, j.y, j.x, j.y],
      ].filter(([ax, ay, bx, by]) => Math.abs(ax - bx) > 0.01 || Math.abs(ay - by) > 0.01);
      for (const [ax, ay, bx, by] of legs) {
        const tapMesh = addBox(Math.min(ax, bx) - 0.12, Math.min(ay, by) - 0.3, Math.max(ax, bx) + 0.12, Math.max(ay, by) + 0.3, b + 0.04, b + 0.16, ofcS, groups.ofc, false);
        routeMeshes.get(j.routeId)?.meshes.push(tapMesh);
      }
    }

    if (mounted) {
      // Two steel straps round the column / pole, holding the box at its back
      for (const h of [top - 0.6, top + 0.05]) addMesh(new THREE.BoxGeometry(0.34, 0.05, Math.abs(off) + 0.12), jbMountMat, X, h, Zm + off / 2, groups.jb, false);
    } else if (!d) {
      const poleH = (j.underRoof ? underAt(X, Z) + 0.12 : top - 0.55) - b;
      addMesh(
        new THREE.CylinderGeometry(j.underRoof ? 0.16 : 0.06, j.underRoof ? 0.16 : 0.08, poleH, j.underRoof ? 10 : 8),
        jbMountMat,
        X,
        b + poleH / 2,
        Z,
        groups.jb
      );
      addMesh(jbPlateGeo, jbPlateMat, X, b + 0.03, Z, groups.jb);
    }

    addMesh(jbBodyGeo, jbBody, X, top - 0.25, Z, groups.jb);
    addMesh(jbDoorGeo, jbDoor, X, top - 0.25, Z + (mounted ? side : 1) * 0.285, groups.jb, false);
    addMesh(jbBandGeo, jbBand, X, top + 0.2, Z, groups.jb, false);
    addMesh(jbHoodGeo, trayMat, X, top + 0.28, Z, groups.jb, false);

    labels.add(j.id, j.x, j.y, top + 1.1, 'ljb', j.zone);
    jbPos.push([X, top, Z, b]);

    const grp = new THREE.Group();
    grp.userData.z = j.zone;
    grp.userData.jbId = j.id;
    groups.cat6.add(grp);

    const lines = [];
    for (const pid of j.pointIds) {
      const q = ptPos.get(pid);
      if (!q) continue;
      const [cx, ch, cz, cb] = q;
      let pts;
      const [ex0] = d ? toXZ(d.x - 4.4, 0) : [0];
      const [ex1] = d ? toXZ(d.x + 4.4, 0) : [0];
      if (d && (cx < ex0 || cx > ex1)) {
        // Camera off the bridge: across under the FOB roof, down the deck-edge post, then along
        // under the platform shelter roof (or at ground level) to the camera
        const ex = cx < ex0 ? ex0 : ex1;
        const low = ch < ROOF + 1.2 && cb >= PH - 0.1 ? underAt(cx, cz) : cb + 0.08;
        pts = [
          new THREE.Vector3(X, top + 0.3, Z),
          new THREE.Vector3(X, runH, Z),
          new THREE.Vector3(X, runH, cz),
          new THREE.Vector3(ex, runH, cz),
          new THREE.Vector3(ex, low, cz),
          new THREE.Vector3(cx, low, cz),
          new THREE.Vector3(cx, low > ch ? ch + 0.15 : ch - 0.25, cz),
        ];
      } else if (runH != null) {
        // Up out of the box, along under the roof, then down to the camera bracket
        pts = [
          new THREE.Vector3(X, top + 0.3, Z),
          new THREE.Vector3(X, runH, Z),
          new THREE.Vector3(cx, runH, Z),
          ...(d ? [new THREE.Vector3(cx, runH, cz)] : alongRoof(cx, Z, cz).slice(1)),
          new THREE.Vector3(cx, Math.min(d ? runH : underAt(cx, cz), ch + 0.15), cz),
        ];
      } else {
        const gy = Math.max(b, cb) + 0.08;
        pts = [
          new THREE.Vector3(X, top - 0.55, Z),
          new THREE.Vector3(X, gy, Z),
          new THREE.Vector3(cx, gy, Z),
          new THREE.Vector3(cx, gy, cz),
          new THREE.Vector3(cx, ch - 0.25, cz),
        ];
      }
      const path = new THREE.CurvePath();
      for (let k = 1; k < pts.length; k++) path.add(new THREE.LineCurve3(pts[k - 1], pts[k]));
      const line = new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.07, 6, false), c6Mat);
      line.userData.pointId = pid;
      grp.add(line);
      lines.push(line);
    }
    c6Groups.push({ grp, zone: j.zone, jbId: j.id, lines });
  }

  /**
   * Cat-6E layer on: every camera drop is shown, station-wide. Off: only the selected camera's JB.
   * The selected camera's drop and its OFC route are highlighted in cyan.
   */
  const updateVisibilityAndTrace = (curZone, showCat6Layer, selectedPoint) => {
    const selJbId = selectedPoint?.jbId ?? null;
    const selRouteId = selectedPoint?.routeId ?? null;

    for (const g of c6Groups) {
      g.grp.visible = showCat6Layer || g.jbId === selJbId;
      for (const line of g.lines) {
        line.material = selectedPoint && line.userData.pointId === selectedPoint.id ? c6ActiveMat : c6Mat;
      }
    }

    for (const [routeId, entry] of routeMeshes) {
      const mat = routeId === selRouteId ? ofcHighlight : entry.baseMat;
      for (const m of entry.meshes) m.material = mat;
    }
  };

  // ---- OFC joints (derived from the route geometry; see domain/ofcJoints.js) ----
  // Route joints: joint chamber cover, joint closure and an orange route-marker post (visible with
  // the OFC layer). Highlight (OFC joints chip): amber rings on every joint and splice + ID chips.
  const chamberMat = materials.standard(0xb8b4ac, { roughness: 0.95 });
  const closureMat = materials.standard(0x1f2328, { roughness: 0.5, metalness: 0.2 });
  const bandMat = materials.standard(0xea580c, { roughness: 0.5 });
  const capMat = materials.standard(0xf8fafc, { roughness: 0.5 });
  const ringMat = materials.basic(0xf59e0b, { transparent: true, opacity: 0.95, depthTest: false });
  const ringBig = new THREE.RingGeometry(0.95, 1.3, 32).rotateX(-Math.PI / 2);
  const ringSmall = new THREE.RingGeometry(0.45, 0.65, 24).rotateX(-Math.PI / 2);
  const jointChips = [];
  /** Joint positions (legend highlight): [X, top, Z, floor]. */
  const jointPos = [];
  groups.joints.visible = false;
  for (const j of OFC_JOINTS) {
    const [X, Z] = toXZ(j.x, j.y);
    const st = stateAt(j.x, j.y, false);
    const floor = st === 'plat' ? PH : st === 'lc' ? RL + 0.11 : 0.02;
    if (j.kind !== 'splice') {
      addMesh(new THREE.BoxGeometry(1.1, 0.06, 1.1), chamberMat, X, floor + 0.03, Z, groups.ofc, false);
      addMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 12), closureMat, X, floor + 0.36, Z, groups.ofc);
      addMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12), bandMat, X, floor + 0.5, Z, groups.ofc, false);
      addMesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), bandMat, X + 0.75, floor + 0.55, Z, groups.ofc);
      addMesh(new THREE.BoxGeometry(0.16, 0.12, 0.04), capMat, X + 0.75, floor + 1.1, Z, groups.ofc, false);
    }
    jointPos.push([X, floor + (j.kind === 'splice' ? 0.5 : 1.2), Z, floor]);
    const ring = new THREE.Mesh(j.kind === 'splice' ? ringSmall : ringBig, ringMat);
    ring.position.set(X, floor + 0.12, Z);
    ring.renderOrder = 9;
    groups.joints.add(ring);
    if (j.kind !== 'splice') {
      const div = document.createElement('div');
      div.className = 'l3 jchip';
      div.innerHTML = `<b>${j.id}</b> ${j.kind === 'branch' ? 'Branch' : 'Through'}`;
      div.title = `${j.id} · ${j.label}`;
      const chip = new CSS2DObject(div);
      chip.position.set(X, floor + 2.6, Z);
      chip.visible = false;
      groups.joints.add(chip);
      jointChips.push(chip);
    }
  }
  /** OFC joints chip: show the rings and ID chips. */
  const setJointsVisible = (on) => {
    groups.joints.visible = on;
    for (const c of jointChips) c.visible = on;
  };

  return { updateVisibilityAndTrace, setJointsVisible, jbPos, jointPos };
}
