import * as THREE from 'three';
import { computeCameraCoveragePolygon, getObstructionBoxes } from '../../../domain/coverageEngine.js';
import { PLAN } from '../../../domain/plan.js';
import { BLDS } from '../../../data/site.js';
import { FRONTAGE_CANOPY, shelterSegments } from '../../../data/structures.js';
import { addBox, baseAt, DT, isDeckAt, shelterProfile, toXZ, ZS } from './helpers3d.js';

/**
 * Builds realistic 3D camera hardware (Bullet, Dome, PTZ), instanced octagonal GI poles,
 * obstruction-clipped 3D FOV polygons matching 2D, raycast picking targets, and LOD controls.
 */
export function buildCameras({ groups, materials }) {
  const housMat = materials.standard(0xf1f5f9, { roughness: 0.35, metalness: 0.1 });
  const hoodMat = materials.standard(0xd1d5db, { roughness: 0.4, metalness: 0.2 });
  const lensMat = materials.standard(0x0b1220, { roughness: 0.15, metalness: 0.7 });
  const smokeMat = materials.standard(0x1e293b, {
    roughness: 0.08,
    metalness: 0.4,
    transparent: true,
    opacity: 0.88,
  });
  const poleMat = materials.standard(0x8b95a3, { metalness: 0.6, roughness: 0.45 });
  const brMat = materials.standard(0x475569, { metalness: 0.5, roughness: 0.4 });
  const accB = materials.standard(0xdc2626, { roughness: 0.4 });
  const accD = materials.standard(0x2563eb, { roughness: 0.4 });
  const accP = materials.standard(0x7c3aed, { roughness: 0.4 });

  const fovB = materials.basic(0xef4444, {
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fovD = materials.basic(0x3b82f6, {
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fovP = materials.basic(0x8b5cf6, {
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const addRingMat = materials.basic(0xd97706, {
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const CG = {
    body: new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16).rotateZ(Math.PI / 2),
    hood: new THREE.BoxGeometry(0.42, 0.018, 0.2),
    lens: new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16).rotateZ(Math.PI / 2),
    ring: new THREE.CylinderGeometry(0.079, 0.079, 0.035, 16).rotateZ(Math.PI / 2),
    arm: new THREE.BoxGeometry(0.24, 0.045, 0.045),
    knuckle: new THREE.SphereGeometry(0.04, 10, 8),
    dBase: new THREE.CylinderGeometry(0.15, 0.15, 0.05, 24),
    dRing: new THREE.CylinderGeometry(0.156, 0.156, 0.016, 24),
    dBub: new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    pPipe: new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10),
    pHous: new THREE.CylinderGeometry(0.12, 0.15, 0.16, 24),
    pRing: new THREE.CylinderGeometry(0.152, 0.152, 0.03, 24),
    pBub: new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    plate: new THREE.BoxGeometry(0.5, 0.08, 0.5),
    cap: new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8),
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

  const buildDomeModel = (parent, x, z, hasArm) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    parent.add(g);
    if (hasArm) {
      const a = new THREE.Mesh(CG.arm, brMat);
      a.position.set(-x / 2, 0.12, -z / 2);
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

  const buildPtzModel = (parent, x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    parent.add(g);
    const a = new THREE.Mesh(CG.arm, brMat);
    a.position.set(-x / 2, 0.36, -z / 2);
    a.rotation.y = Math.atan2(-z, x);
    a.scale.x = Math.max(0.3, Math.hypot(x, z) / 0.24);
    g.add(a);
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
      steps: cam.type === 'B' ? 12 : 24,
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
    const seg = segs.find((g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1);
    if (seg) return shelterProfile(seg).underside(y * ZS);
    return x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1 ? c.z0 : null;
  };

  for (const p of PLAN.points) {
    const [X, Z] = toXZ(p.x, p.y);
    const deck = isDeckAt(p.x, p.y);
    const indoor = /indoor|ceiling/i.test(p.mount);
    const lw = /lift wall/i.test(p.mount);
    const base = deck ? DT : baseAt(p.x, p.y);
    const roof = !deck && !indoor && !lw ? roofAt(p.x, p.y) : null;
    // Under a shelter or canopy the camera hangs from the roof on a drop rod (never through it)
    const h = roof != null
      ? roof - 0.45
      : lw
        ? base + 2.9
        : deck
          ? DT + 3.1
          : indoor
            ? base + (p.mount.includes('Canopy') ? 4.1 : 3.2)
            : p.pole
              ? base + 5.6
              : base + 4.3;

    ptPos.set(p.id, [X, h, Z, base]);

    if (lw) {
      // Lift-entry dome: white wall plate on the lift shaft so the camera reads clearly
      addBox(p.x - 0.08, p.y - 1.4, p.x + 0.08, p.y + 1.4, h - 0.2, h + 0.55, housMat, groups.cam, false);
      addBox(p.x - 0.1, p.y - 1.5, p.x + 0.1, p.y + 1.5, h + 0.55, h + 0.62, accD, groups.cam, false);
    }

    // Ceiling-mounted cameras (FOB deck, indoor halls, frontage canopy): a drop rod up to the
    // member or ceiling above, so no camera hangs in the air
    const bld = indoor ? BLDS.find((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1) : null;
    const ceiling = deck && !lw ? DT + 3.3 : indoor ? (roofAt(p.x, p.y) ?? bld?.h ?? null) : null;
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
      const len = h - base + 0.25;
      dummy.position.set(X, base + len / 2, Z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(p.pole ? 1 : 0.7, len, p.pole ? 1 : 0.7);
      dummy.updateMatrix();
      poleMatrices.push(dummy.matrix.clone());

      if (p.pole) {
        dummy.position.set(X, base + 0.04, Z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        plateMatrices.push(dummy.matrix.clone());

        dummy.position.set(X, base + len, Z);
        dummy.updateMatrix();
        capMatrices.push(dummy.matrix.clone());
      }
    }

    const g = new THREE.Group();
    g.position.set(X, h, Z);
    g.scale.setScalar(lw ? SC * 1.6 : SC);
    groups.cam.add(g);
    lodModels.push({ grp: g, pos: new THREE.Vector3(X, h, Z) });

    const bulletCams = p.cameras.filter((c) => c.type === 'B');
    const domeCams = p.cameras.filter((c) => c.type === 'D');
    const ptzCams = p.cameras.filter((c) => c.type === 'P');

    for (const cam of bulletCams) {
      const yaw = (-(cam.dir ?? 0) * Math.PI) / 180;
      const modelGroup = buildBulletModel(g, yaw);
      const groundY = (deck ? DT : base) + 0.07;
      const fovMesh = new THREE.Mesh(buildFovGeo(p, cam), fovB);
      fovMesh.position.y = groundY;
      groups.fov.add(fovMesh);
      bulletHandles.set(cam.id, { group: modelGroup, fovMesh, point: p, cam, groundY });
    }

    const others = domeCams.length + ptzCams.length;
    const mounted = !deck && !indoor && !lw && roof == null;
    let k = 0;
    const slot = (i) => {
      if (!mounted && others === 1) return [0, 0];
      const a = (bulletCams.length ? Math.PI / 4 : 0) + (i * 2 * Math.PI) / Math.max(1, others);
      const R = mounted ? 0.28 : 0.3 * Math.min(1, others - 1);
      return [Math.cos(a) * R, Math.sin(a) * R];
    };

    for (const cam of domeCams) {
      const [ox, oz] = slot(k++);
      buildDomeModel(g, ox, oz, mounted);
      const groundY = (deck ? DT : indoor ? 0.08 : base) + 0.08;
      const fovMesh = new THREE.Mesh(buildFovGeo(p, cam), fovD);
      fovMesh.position.y = groundY;
      groups.fov.add(fovMesh);
    }

    for (const cam of ptzCams) {
      const [ox, oz] = slot(k++);
      buildPtzModel(g, ox || 0.3, oz);
      const fovMesh = new THREE.Mesh(buildFovGeo(p, cam), fovP);
      fovMesh.position.y = base + 0.07;
      groups.fov.add(fovMesh);
    }

    if (p.src !== 'S') {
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
  }

  // Instanced octagonal GI poles, base plates & caps
  if (poleMatrices.length) {
    const poleGeo = new THREE.CylinderGeometry(0.085, 0.14, 1, 8);
    const poleIM = new THREE.InstancedMesh(poleGeo, poleMat, poleMatrices.length);
    poleMatrices.forEach((m, i) => poleIM.setMatrixAt(i, m));
    poleIM.castShadow = true;
    poleIM.receiveShadow = true;
    groups.cam.add(poleIM);
  }
  if (plateMatrices.length) {
    const plateIM = new THREE.InstancedMesh(CG.plate, brMat, plateMatrices.length);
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
    materials.basic(0x1d4ed8)
  );
  markRing.rotation.x = Math.PI / 2;
  markRing.visible = false;
  groups.mark.add(markRing);

  /** Update bullet orientations and 3D FOV polygons when pan overrides change. */
  const applyDirOverrides = (overrides) => {
    for (const [camId, handle] of bulletHandles) {
      const effDir = overrides[camId] ?? handle.cam.dir ?? 0;
      handle.group.rotation.y = (-effDir * Math.PI) / 180;
      const nextGeo = buildFovGeo(handle.point, handle.cam, effDir);
      handle.fovMesh.geometry.dispose();
      handle.fovMesh.geometry = nextGeo;
    }
  };

  /** Hide detailed camera housings beyond 300 m for frame-rate budget. */
  const updateLOD = (camPos) => {
    for (const item of lodModels) {
      item.grp.visible = camPos.distanceTo(item.pos) < 320;
    }
  };

  return {
    picks,
    ptPos,
    markRing,
    addedMarkers,
    applyDirOverrides,
    updateLOD,
  };
}
