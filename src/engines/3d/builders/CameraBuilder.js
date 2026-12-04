import * as THREE from "three";
import { BLDS } from "../../../data/site.js";
import { FRONTAGE_CANOPY, shelterSegments } from "../../../data/structures.js";
import {
  computeCameraCoveragePolygon,
  getObstructionBoxes,
} from "../../../domain/coverageEngine.js";
import { PLAN } from "../../../domain/plan.js";
import {
  addBox,
  baseAt,
  DT,
  isDeckAt,
  shelterProfile,
  toXZ,
  ZS,
} from "./helpers3d.js";
import { underSteel } from "./roofKit.js";
import { verandahRoofAt } from "./EntranceBuilder.js";

/**
 * Builds realistic 3D camera hardware (Bullet, Dome, PTZ, 4K analytics), instanced octagonal GI poles,
 * obstruction-clipped 3D FOV polygons matching 2D, raycast picking targets, and LOD controls.
 */
export function buildCameras({ groups, materials }) {
  const housMat = materials.standard(0xf1f5f9, {
    roughness: 0.35,
    metalness: 0.1,
  });
  const hoodMat = materials.standard(0xd1d5db, {
    roughness: 0.4,
    metalness: 0.2,
  });
  const lensMat = materials.standard(0x0b1220, {
    roughness: 0.15,
    metalness: 0.7,
  });
  const smokeMat = materials.standard(0x1e293b, {
    roughness: 0.08,
    metalness: 0.4,
    transparent: true,
    opacity: 0.88,
  });
  const poleMat = materials.standard(0x8b95a3, {
    metalness: 0.6,
    roughness: 0.45,
  });
  const brMat = materials.standard(0x475569, {
    metalness: 0.5,
    roughness: 0.4,
  });
  const accB = materials.standard(0xdc2626, { roughness: 0.4 });
  const accD = materials.standard(0x2563eb, { roughness: 0.4 });
  const accP = materials.standard(0x7c3aed, { roughness: 0.4 });
  const accF = materials.standard(0xdb2777, { roughness: 0.4 });

  // Coverage overlay: drawn over every surface (holding areas, yards, track ballast, decks) so it is
  // never hidden under them, with a darker outline per camera
  // One light, even wash per camera type: a stencil bit per type lets each pixel be tinted only
  // once by that type, so overlapping fans never stack into dark blotches (bullet, dome and PTZ
  // still mix where different types overlap)
  const fovMat = (color, opacity, bit) =>
    materials.basic(color, {
      transparent: true,
      opacity,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      stencilWrite: true,
      stencilRef: bit,
      stencilFuncMask: bit,
      stencilWriteMask: bit,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
  const fovB = fovMat(0xef4444, 0.12, 1);
  const fovD = fovMat(0x3b82f6, 0.12, 2);
  const fovP = fovMat(0x8b5cf6, 0.08, 4);
  const fovF = fovMat(0xec4899, 0.2, 32);
  const edge = {
    B: new THREE.LineBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.3,
      depthTest: false,
    }),
    D: new THREE.LineBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.3,
      depthTest: false,
    }),
    P: new THREE.LineBasicMaterial({
      color: 0x7c3aed,
      transparent: true,
      opacity: 0.22,
      depthTest: false,
    }),
    F: new THREE.LineBasicMaterial({
      color: 0xdb2777,
      transparent: true,
      opacity: 0.4,
      depthTest: false,
    }),
  };
  Object.values(edge).forEach((m) => materials.trackMaterial(m));
  /** Coverage mesh for one camera: filled polygon plus outline, on top of everything. */
  const fovMeshFor = (geo, mat, type, pointId) => {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 6;
    m.userData.coverage = { type, pointId };
    const line = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 1),
      edge[type],
    );
    line.renderOrder = 7;
    m.add(line);
    return m;
  };
  const markerMat = materials.basic(0x0f172a, {
    transparent: true,
    opacity: 0.85,
    depthTest: false,
  });
  const markerGeo = new THREE.CircleGeometry(0.32, 16).rotateX(-Math.PI / 2);
  const stemMat = materials.trackMaterial(
    new THREE.LineBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.7,
      depthTest: false,
    }),
  );
  const addRingMat = materials.basic(0xd97706, {
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const CG = {
    body: new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16).rotateZ(
      Math.PI / 2,
    ),
    hood: new THREE.BoxGeometry(0.42, 0.018, 0.2),
    lens: new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16).rotateZ(Math.PI / 2),
    ring: new THREE.CylinderGeometry(0.079, 0.079, 0.035, 16).rotateZ(
      Math.PI / 2,
    ),
    arm: new THREE.BoxGeometry(0.24, 0.045, 0.045),
    knuckle: new THREE.SphereGeometry(0.04, 10, 8),
    dBase: new THREE.CylinderGeometry(0.15, 0.15, 0.05, 24),
    dRing: new THREE.CylinderGeometry(0.156, 0.156, 0.016, 24),
    dBub: new THREE.SphereGeometry(
      0.12,
      20,
      12,
      0,
      Math.PI * 2,
      Math.PI / 2,
      Math.PI / 2,
    ),
    pPipe: new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10),
    pHous: new THREE.CylinderGeometry(0.12, 0.15, 0.16, 24),
    pRing: new THREE.CylinderGeometry(0.152, 0.152, 0.03, 24),
    pBub: new THREE.SphereGeometry(
      0.14,
      20,
      12,
      0,
      Math.PI * 2,
      Math.PI / 2,
      Math.PI / 2,
    ),
    plate: new THREE.BoxGeometry(0.5, 0.08, 0.5),
    cap: new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8),
    fBox: new THREE.BoxGeometry(0.34, 0.13, 0.16),
    fFace: new THREE.BoxGeometry(0.012, 0.11, 0.14),
    fLens: new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16).rotateZ(
      Math.PI / 2,
    ),
    fStrip: new THREE.BoxGeometry(0.3, 0.014, 0.165),
    fHood: new THREE.BoxGeometry(0.4, 0.016, 0.2),
  };

  const SC = 2.2;
  const boxes = getObstructionBoxes();
  const picks = [];
  const ptPos = new Map();
  const addedMarkers = [];
  /** @type {Map<string, { group: THREE.Group, fovMesh: THREE.Mesh, point: any, cam: any, groundY: number }>} */
  const bulletHandles = new Map();
  /** @type {Array<{ grp: THREE.Group, pos: THREE.Vector3 }>} */
  const lodModels = [];

  const poleMatrices = [];
  const plateMatrices = [];
  const capMatrices = [];
  const dummy = new THREE.Object3D();

  const buildBulletModel = (parent, yaw) => {
    const r = new THREE.Group();
    r.rotation.y = yaw;
    parent.add(r);
    const a = new THREE.Mesh(CG.arm, brMat);
    a.position.x = 0.12;
    r.add(a);
    const k = new THREE.Mesh(CG.knuckle, brMat);
    k.position.x = 0.24;
    r.add(k);
    const t = new THREE.Group();
    t.position.x = 0.24;
    t.rotation.z = -0.2;
    r.add(t);
    for (const [g, m, x, y] of [
      [CG.body, housMat, 0.2, 0],
      [CG.hood, hoodMat, 0.22, 0.09],
      [CG.lens, lensMat, 0.375, 0],
      [CG.ring, accB, 0.06, 0],
    ]) {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, 0);
      o.castShadow = true;
      t.add(o);
    }
    return r;
  };

  /** 4K analytics camera (FRS, left object, crowd): box housing with a wide glass front, tilted down at faces. */
  const buildFaceModel = (parent, yaw) => {
    const r = new THREE.Group();
    r.rotation.y = yaw;
    parent.add(r);
    const a = new THREE.Mesh(CG.arm, brMat);
    a.position.x = 0.12;
    r.add(a);
    const t = new THREE.Group();
    t.position.x = 0.24;
    t.rotation.z = -0.32;
    r.add(t);
    for (const [g, m, x, y] of [
      [CG.fBox, housMat, 0.17, 0],
      [CG.fHood, hoodMat, 0.2, 0.075],
      [CG.fStrip, accF, 0.15, -0.058],
      [CG.fFace, smokeMat, 0.345, 0],
      [CG.fLens, lensMat, 0.352, 0],
    ]) {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, 0);
      o.castShadow = true;
      t.add(o);
    }
    return r;
  };

  const buildDomeModel = (parent, x, z, hasArm) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    parent.add(g);
    if (hasArm) {
      const a = new THREE.Mesh(CG.arm, brMat);
      // Arm resting on the dome base (base top at 0.075), so the dome hangs from it with no gap
      a.position.set(-x / 2, 0.098, -z / 2);
      a.rotation.y = Math.atan2(-z, x);
      a.scale.x = Math.hypot(x, z) / 0.24;
      g.add(a);
    }
    for (const [geo, m, y] of [
      [CG.dBase, housMat, 0.05],
      [CG.dRing, accD, 0.02],
      [CG.dBub, smokeMat, 0],
    ]) {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.castShadow = true;
      g.add(o);
    }
  };

  /**
   * PTZ on its pendant pipe. On a pole it hangs from an arm off the pole (the pole is taken up past
   * the arm); hung from a roof or ceiling (`hung`) it sits lower so the pipe meets the drop rod, with
   * an arm only when it is set off the rod.
   */
  const buildPtzModel = (parent, x, z, hung) => {
    const g = new THREE.Group();
    g.position.set(x, hung ? -0.16 : 0, z);
    parent.add(g);
    if (!hung || Math.hypot(x, z) > 0.01) {
      const a = new THREE.Mesh(CG.arm, brMat);
      a.position.set(-x / 2, 0.36, -z / 2);
      a.rotation.y = Math.atan2(-z, x);
      a.scale.x = Math.max(0.3, Math.hypot(x, z) / 0.24);
      g.add(a);
    }
    for (const [geo, m, y] of [
      [CG.pPipe, brMat, 0.26],
      [CG.pHous, housMat, 0.1],
      [CG.pRing, accP, 0.03],
      [CG.pBub, smokeMat, 0.02],
    ]) {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.castShadow = true;
      g.add(o);
    }
  };

  const buildFovGeo = (point, cam, dirOverride) => {
    const res = computeCameraCoveragePolygon(point, cam, boxes, {
      dirOverride,
      steps: cam.type === "B" || cam.type === "F" ? 12 : 24,
    });
    const shape = new THREE.Shape();
    res.polygon.forEach(([px, py], idx) => {
      // Shape is in XY plane, then rotated -PI/2 around X so Shape +Y maps to -Z
      const sx = px;
      const sy = -py * ZS;
      if (idx === 0) shape.moveTo(sx, sy);
      else shape.lineTo(sx, sy);
    });
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    return geo;
  };

  const hitMat = materials.basic(0xffffff, { visible: false });
  const hitGeo = new THREE.SphereGeometry(2.2, 8, 6);
  const addRingGeo = new THREE.RingGeometry(1.6, 2.1, 24).rotateX(-Math.PI / 2);

  // Underside of the roof a camera point stands under (platform shelter or frontage canopy)
  const segs = shelterSegments();
  const c = FRONTAGE_CANOPY;
  const roofAt = (x, y) => {
    const seg = segs.find(
      (g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1,
    );
    // Under a shelter cameras hang from the roof steel (the lattice girders / spine girder)
    if (seg) return underSteel(shelterProfile(seg), y * ZS);
    // Under a heritage verandah (Devlali), below its tiled roof
    const v = verandahRoofAt(x, y);
    if (v != null) return v;
    return c && x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1 ? c.z0 : null;
  };

  /** Camera head positions (night lens glow). */
  const nightPts = [];

  for (const p of PLAN.points) {
    const [X, Z] = toXZ(p.x, p.y);
    const deck = isDeckAt(p.x, p.y);
    const indoor = /indoor|ceiling/i.test(p.mount);
    const lw = /lift wall/i.test(p.mount);
    const base = deck ? DT : baseAt(p.x, p.y);
    const roof = !deck && !indoor && !lw ? roofAt(p.x, p.y) : null;
    // Indoor / canopy ceiling cameras: dome fixed to the ceiling (as installed), not floating below it
    const bld = indoor
      ? BLDS.find(
          (b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1,
        )
      : null;
    const ceilingIn = indoor ? (roofAt(p.x, p.y) ?? bld?.h ?? null) : null;
    // Under a shelter or canopy the camera hangs from the roof on a drop rod (never through it);
    // 4K analytics cameras sit low (≈3 m) so they see faces, not the tops of heads
    const face = p.src === "F";
    const h = face
      ? (deck ? DT : base) + 2.9
      : ceilingIn != null && ceilingIn <= 6.5
        ? ceilingIn - 0.3
        : roof != null
          ? roof - 0.45
          : lw
            ? base + 2.9
            : deck
              ? DT + 3.1
              : indoor
                ? base + (p.mount.includes("Canopy") ? 4.1 : 3.2)
                : p.pole
                  ? base + 5.6
                  : base + 4.3;

    ptPos.set(p.id, [X, h, Z, base]);

    if (lw) {
      // Lift-entry dome: white wall plate on the lift shaft so the camera reads clearly
      addBox(
        p.x - 0.08,
        p.y - 1.4,
        p.x + 0.08,
        p.y + 1.4,
        h - 0.2,
        h + 0.55,
        housMat,
        groups.cam,
        false,
      );
      addBox(
        p.x - 0.1,
        p.y - 1.5,
        p.x + 0.1,
        p.y + 1.5,
        h + 0.55,
        h + 0.62,
        accD,
        groups.cam,
        false,
      );
    }

    // Ceiling-mounted cameras (FOB deck, indoor halls, frontage canopy): a drop rod up to the
    // member or ceiling above, so no camera hangs in the air
    const ceiling = deck && !lw ? DT + 3.3 : ceilingIn;
    if (ceiling != null && ceiling > h + 0.05) {
      dummy.position.set(X, (h + ceiling) / 2, Z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.4, ceiling - h, 0.4);
      dummy.updateMatrix();
      poleMatrices.push(dummy.matrix.clone());
    }

    if (roof != null) {
      dummy.position.set(X, (h + roof) / 2, Z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.45, roof - h, 0.45);
      dummy.updateMatrix();
      poleMatrices.push(dummy.matrix.clone());
    } else if (!deck && !indoor && !lw) {
      // The pole runs up past the highest bracket: the PTZ arm (0.36 above the camera group, scaled)
      const len = h - base + (p.ptz ? 0.36 * SC + 0.07 : 0.25);
      dummy.position.set(X, base + len / 2, Z);
      dummy.rotation.set(0, 0, 0);
      // Free-standing cameras (open platform ends, stair feet, open areas: no wall or column within
      // reach) stand on a proper GI pole with base plate and cap
      dummy.scale.set(1, len, 1);
      dummy.updateMatrix();
      poleMatrices.push(dummy.matrix.clone());
      dummy.position.set(X, base + 0.04, Z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      plateMatrices.push(dummy.matrix.clone());
      dummy.position.set(X, base + len, Z);
      dummy.updateMatrix();
      capMatrices.push(dummy.matrix.clone());
    }

    const g = new THREE.Group();
    g.position.set(X, h, Z);
    g.scale.setScalar(lw ? SC * 1.6 : SC);
    groups.cam.add(g);
    lodModels.push({ grp: g, pos: new THREE.Vector3(X, h, Z) });

    // Coverage layer: a dark dot on the floor under the camera and a thin line up to it, so each
    // coverage fan clearly starts from its camera
    const floorY = (indoor && bld ? 0.05 : base) + 0.03;
    const fovStart = groups.fov.children.length;
    const dot = new THREE.Mesh(markerGeo, markerMat);
    dot.position.set(X, floorY, Z);
    dot.renderOrder = 8;
    groups.fov.add(dot);
    const stem = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(X, floorY, Z),
        new THREE.Vector3(X, h, Z),
      ]),
      stemMat,
    );
    stem.renderOrder = 8;
    groups.fov.add(stem);

    const bulletCams = p.cameras.filter((c) => c.type === "B");
    const domeCams = p.cameras.filter((c) => c.type === "D");
    const ptzCams = p.cameras.filter((c) => c.type === "P");
    const faceCams = p.cameras.filter((c) => c.type === "F");

    for (const cam of faceCams) {
      buildFaceModel(g, (-(cam.dir ?? 0) * Math.PI) / 180);
      const fovMesh = fovMeshFor(buildFovGeo(p, cam), fovF, "F", p.id);
      fovMesh.position.y = (deck ? DT : base) + 0.07;
      groups.fov.add(fovMesh);
    }

    for (const cam of bulletCams) {
      const yaw = (-(cam.dir ?? 0) * Math.PI) / 180;
      const modelGroup = buildBulletModel(g, yaw);
      const groundY = (deck ? DT : base) + 0.07;
      const fovMesh = fovMeshFor(buildFovGeo(p, cam), fovB, "B", p.id);
      fovMesh.position.y = groundY;
      groups.fov.add(fovMesh);
      bulletHandles.set(cam.id, {
        group: modelGroup,
        fovMesh,
        point: p,
        cam,
        groundY,
      });
    }

    const others = domeCams.length + ptzCams.length;
    const mounted = !deck && !indoor && !lw && roof == null;
    let k = 0;
    const slot = (i) => {
      if (!mounted && others === 1) return [0, 0];
      const a =
        (bulletCams.length ? Math.PI / 4 : 0) +
        (i * 2 * Math.PI) / Math.max(1, others);
      const R = mounted ? 0.28 : 0.3 * Math.min(1, others - 1);
      return [Math.cos(a) * R, Math.sin(a) * R];
    };

    for (const cam of domeCams) {
      const [ox, oz] = slot(k++);
      buildDomeModel(g, ox, oz, mounted);
      const groundY = (deck ? DT : indoor ? 0.08 : base) + 0.08;
      const fovMesh = fovMeshFor(buildFovGeo(p, cam), fovD, "D", p.id);
      fovMesh.position.y = groundY;
      groups.fov.add(fovMesh);
    }

    for (const cam of ptzCams) {
      const [ox, oz] = slot(k++);
      buildPtzModel(g, mounted ? ox || 0.3 : ox, oz, !mounted);
      const fovMesh = fovMeshFor(buildFovGeo(p, cam), fovP, "P", p.id);
      fovMesh.position.y = base + 0.07;
      groups.fov.add(fovMesh);
    }

    for (let i = fovStart; i < groups.fov.children.length; i++)
      groups.fov.children[i].userData.z = p.zone;

    if (p.src === "A") {
      const r = new THREE.Mesh(addRingGeo, addRingMat);
      r.position.set(X, base + 0.1, Z);
      groups.cam.add(r);
      addedMarkers.push(r);
    }

    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.set(X, h, Z);
    hit.userData.pt = p;
    groups.cam.add(hit);
    picks.push(hit);
    // Clicking anywhere on the pole / drop rod selects the camera set too
    if (h - base > 1.5) {
      const poleHit = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, h - base, 1.2),
        hitMat,
      );
      poleHit.position.set(X, (base + h) / 2, Z);
      poleHit.userData.pt = p;
      groups.cam.add(poleHit);
      picks.push(poleHit);
    }
    nightPts.push(X, h + 0.05, Z);
  }

  // Instanced octagonal GI poles, base plates & caps
  if (poleMatrices.length) {
    const poleGeo = new THREE.CylinderGeometry(0.085, 0.14, 1, 8);
    const poleIM = new THREE.InstancedMesh(
      poleGeo,
      poleMat,
      poleMatrices.length,
    );
    poleMatrices.forEach((m, i) => poleIM.setMatrixAt(i, m));
    poleIM.castShadow = true;
    poleIM.receiveShadow = true;
    groups.cam.add(poleIM);
  }
  if (plateMatrices.length) {
    const plateIM = new THREE.InstancedMesh(
      CG.plate,
      brMat,
      plateMatrices.length,
    );
    plateMatrices.forEach((m, i) => plateIM.setMatrixAt(i, m));
    groups.cam.add(plateIM);
  }
  if (capMatrices.length) {
    const capIM = new THREE.InstancedMesh(CG.cap, brMat, capMatrices.length);
    capMatrices.forEach((m, i) => capIM.setMatrixAt(i, m));
    groups.cam.add(capIM);
  }

  const markRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.12, 8, 32),
    materials.basic(0x1d4ed8),
  );
  markRing.rotation.x = Math.PI / 2;
  markRing.visible = false;
  groups.mark.add(markRing);

  // ---- Selected camera: its own coverage, always shown (with or without the Coverage layer) ----
  const selGroup = new THREE.Group();
  groups.mark.add(selGroup);
  const selFill = {
    B: materials.basic(0xef4444, {
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
    D: materials.basic(0x3b82f6, {
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
    P: materials.basic(0x8b5cf6, {
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
    F: materials.basic(0xec4899, {
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  };
  const selLine = {
    B: materials.trackMaterial(
      new THREE.LineBasicMaterial({ color: 0xb91c1c, depthTest: false }),
    ),
    D: materials.trackMaterial(
      new THREE.LineBasicMaterial({ color: 0x1d4ed8, depthTest: false }),
    ),
    P: materials.trackMaterial(
      new THREE.LineBasicMaterial({ color: 0x6d28d9, depthTest: false }),
    ),
    F: materials.trackMaterial(
      new THREE.LineBasicMaterial({ color: 0xbe185d, depthTest: false }),
    ),
  };
  /** Show the coverage of one camera set (point), or clear it with null. */
  let selectedId = null;
  const showCoverageFor = (pointId) => {
    selectedId = pointId;
    for (const o of [...selGroup.children]) {
      selGroup.remove(o);
      o.children.forEach((c) => c.geometry.dispose());
    }
    if (!pointId) return;
    for (const m of groups.fov.children) {
      const c = m.userData.coverage;
      if (!c || c.pointId !== pointId) continue;
      const f = new THREE.Mesh(m.geometry, selFill[c.type]);
      f.position.copy(m.position);
      f.renderOrder = 10;
      const l = new THREE.LineSegments(
        new THREE.EdgesGeometry(m.geometry, 1),
        selLine[c.type],
      );
      l.renderOrder = 11;
      f.add(l);
      selGroup.add(f);
    }
  };

  // ---- Night view (dark theme): every camera shows its lit lens and lights its coverage ----
  const glowTex = materials.canvasTexture(64, 64, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,236,200,0.85)");
    r.addColorStop(1, "rgba(255,220,170,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  });
  const nightGeo = new THREE.BufferGeometry();
  nightGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(nightPts, 3),
  );
  const nightDots = new THREE.Points(
    nightGeo,
    materials.trackMaterial(
      new THREE.PointsMaterial({
        map: glowTex,
        size: 4,
        sizeAttenuation: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xfff1d6,
      }),
    ),
  );
  // Flashlight beams: from every camera, a soft warm beam down to its exact coverage area, and that
  // area lit on the ground (vertex colours fade from the lens to the edge; additive light)
  const beamPos = [];
  const beamCol = [];
  const floorPos = [];
  const rimPos = [];
  const v = new THREE.Vector3();
  for (const m of groups.fov.children) {
    const c = m.userData.coverage;
    const at = c && ptPos.get(c.pointId);
    if (!at) continue;
    const pos = m.geometry.attributes.position;
    const pts = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      pts.push([v.x, m.position.y + 0.03, v.z]);
    }
    const [cx, cy, cz] = at;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (
        Math.hypot(a[0] - cx, a[2] - cz) < 0.5 ||
        Math.hypot(b[0] - cx, b[2] - cz) < 0.5
      )
        continue; // bullet apex
      beamPos.push(cx, cy, cz, ...a, ...b);
      rimPos.push(...a, ...b);
      beamCol.push(0.3, 0.25, 0.17, 0.02, 0.016, 0.01, 0.02, 0.016, 0.01);
    }
    const idx = m.geometry.index;
    const tri = idx ? idx.array : [...Array(pos.count).keys()];
    for (const k of tri) floorPos.push(...pts[k]);
  }
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(beamPos, 3),
  );
  beamGeo.setAttribute("color", new THREE.Float32BufferAttribute(beamCol, 3));
  const beams = new THREE.Mesh(
    beamGeo,
    materials.trackMaterial(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    ),
  );
  const floorGeo = new THREE.BufferGeometry();
  floorGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(floorPos, 3),
  );
  const lit = new THREE.Mesh(
    floorGeo,
    materials.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xffd9a0,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    ),
  );
  // Stencil: each pixel is lit once however many beams / areas overlap (no white wash where
  // cameras overlap); bits 8 and 16, clear of the coverage wash bits 1, 2, 4
  const once = (mat, bit) =>
    Object.assign(mat, {
      stencilWrite: true,
      stencilRef: bit,
      stencilFuncMask: bit,
      stencilWriteMask: bit,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
  once(beams.material, 16);
  once(lit.material, 8);
  lit.material.opacity = 0.2;
  beams.renderOrder = lit.renderOrder = 5;

  const night = new THREE.Group();
  // Warm rim along the far edge of each lit area: where each camera's view ends
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute("position", new THREE.Float32BufferAttribute(rimPos, 3));
  const rim = new THREE.LineSegments(
    rimGeo,
    materials.trackMaterial(
      new THREE.LineBasicMaterial({
        color: 0xffc27a,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  rim.renderOrder = 6;
  night.add(nightDots, beams, lit, rim);
  night.visible = false;
  groups.cam.add(night);
  /** Dark theme: light up the cameras. */
  const setNight = (on) => {
    night.visible = on;
  };

  /** Coverage for one region only (its cameras), or the whole station when `zone` is null. */
  const setCoverageZone = (zone) => {
    for (const o of groups.fov.children)
      o.visible = !zone || !o.userData.z || o.userData.z === zone;
    // Outlines: faint across the whole station (calm), clearer within one region
    // Outlines only inside a focused region; the whole-station view is fills only (no line web)
    edge.B.opacity = edge.D.opacity = zone ? 0.45 : 0;
    edge.P.opacity = zone ? 0.35 : 0;
    edge.F.opacity = zone ? 0.55 : 0;
    for (const o of groups.fov.children)
      for (const c of o.children) c.visible = !!zone;
  };

  /** Update bullet orientations and 3D FOV polygons when pan overrides change. */
  const applyDirOverrides = (overrides) => {
    for (const [camId, handle] of bulletHandles) {
      const effDir = overrides[camId] ?? handle.cam.dir ?? 0;
      handle.group.rotation.y = (-effDir * Math.PI) / 180;
      const nextGeo = buildFovGeo(handle.point, handle.cam, effDir);
      handle.fovMesh.geometry.dispose();
      handle.fovMesh.geometry = nextGeo;
      const line = handle.fovMesh.children[0];
      line.geometry.dispose();
      line.geometry = new THREE.EdgesGeometry(nextGeo, 1);
    }
    if (selectedId) showCoverageFor(selectedId); // follow the new pan direction
  };

  /** Hide detailed camera housings beyond 300 m for frame-rate budget. */
  const updateLOD = (camPos) => {
    for (const item of lodModels) {
      item.grp.visible = camPos.distanceTo(item.pos) < 320;
    }
  };

  setCoverageZone(null);

  return {
    setCoverageZone,
    showCoverageFor,
    setNight,
    picks,
    ptPos,
    markRing,
    addedMarkers,
    applyDirOverrides,
    updateLOD,
  };
}
