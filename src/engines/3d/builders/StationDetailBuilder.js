import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHELTER_ROOF_DEPTH_M, shelterSegments } from '../../../data/structures.js';
import { PLAN } from '../../../domain/plan.js';
import { HAIR, KURTA, SAREE, SHIRT, SHOE, SKIN, TROUSER } from '../simulation/peoplePalette.js';
import { PH, ROOF, ZS } from './helpers3d.js';

/**
 * Everyday station detail that makes an Indian platform read as real (SIMULATED furniture and
 * crowd, not surveyed): blue steel shelter frames, benches, yellow platform-number boards,
 * LED train indicator boards, and passengers seated on the benches.
 */

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Bake a flat colour into a geometry (vertex colours) so many parts merge into one mesh. */
function tint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(cols, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo.index ? geo.toNonIndexed() : geo;
}


/**
 * One baked passenger (≈1.6 m): man in shirt and trousers, woman in a sari, or woman in a
 * salwar-kurta; standing or seated.
 */
function personGeometry(r, seated) {
  const kind = r() < 0.45 ? 'man' : r() < 0.55 ? 'saree' : 'kurta';
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const skin = pick(SKIN);
  const top = kind === 'man' ? pick(SHIRT) : kind === 'saree' ? pick(SAREE) : pick(KURTA);
  const lower = kind === 'man' ? pick(TROUSER) : kind === 'saree' ? top : pick(SAREE);
  const parts = [];
  const add = (geo, hex) => parts.push(tint(geo, hex));
  const lathe = (pts, seg = 8) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  /** Rounded limb from a to b. */
  const limb = (rad, a, b, hex) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const g = new THREE.CapsuleGeometry(rad, Math.max(0.01, A.distanceTo(B) - rad), 2, 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    add(g, hex);
  };
  const hip = seated ? 0.47 : 0.9;

  // Legs and feet (seated: thighs forward on the bench, shins down)
  const legHex = kind === 'saree' ? top : lower;
  for (const x of [-0.085, 0.085]) {
    if (seated) {
      limb(0.064, [x, hip, 0], [x, hip, 0.42], lower);
      limb(0.05, [x, hip, 0.42], [x, 0.08, 0.46], legHex);
      add(new THREE.SphereGeometry(0.06, 5, 3).scale(0.85, 0.5, 1.9).translate(x, 0.035, 0.52), SHOE);
    } else {
      if (kind !== 'saree') limb(0.06, [x, hip, 0], [x, 0.08, 0.01], lower);
      add(new THREE.SphereGeometry(0.06, 5, 3).scale(0.85, 0.5, 1.9).translate(x, 0.035, 0.05), SHOE);
    }
  }
  // Hips and lower garment
  add(new THREE.SphereGeometry(0.145, 8, 5).scale(1, 0.62, 0.8).translate(0, hip, seated ? 0.04 : 0), lower);
  if (kind === 'saree' && !seated) add(lathe([[0.14, hip + 0.02], [0.2, hip - 0.25], [0.25, 0.25], [0.27, 0.04], [0, 0.04]]), lower);
  if (kind === 'kurta' && !seated) add(lathe([[0.19, hip + 0.1], [0.215, hip - 0.12], [0.23, hip - 0.36], [0, hip - 0.36]]), top);

  // Torso: waist, chest, shoulders
  const t0 = hip + 0.05;
  add(
    lathe([[0, t0], [0.135, t0], [0.145, t0 + 0.12], [0.14, t0 + 0.26], [0.16, t0 + 0.4], [0.17, t0 + 0.5], [0.12, t0 + 0.57], [0, t0 + 0.59]]).scale(1, 1, 0.7),
    top
  );
  if (kind === 'saree') add(new THREE.BoxGeometry(0.035, 0.58, 0.26).rotateZ(0.42).translate(0.06, t0 + 0.3, 0.1), top); // pallu across the chest
  const sh = t0 + 0.5;

  // Arms: shoulder, elbow, wrist; seated hands rest on the knees
  for (const sx of [-1, 1]) {
    const elbow = [sx * 0.205, sh - 0.28, seated ? 0.08 : 0.02];
    const wrist = seated ? [sx * 0.14, hip + 0.06, 0.32] : [sx * 0.21, sh - 0.54, 0.05];
    limb(0.046, [sx * 0.18, sh, 0], elbow, kind === 'man' && r() < 0.6 ? skin : top);
    limb(0.037, elbow, wrist, skin);
    add(new THREE.SphereGeometry(0.045, 5, 3).scale(0.8, 1.15, 0.6).translate(wrist[0], wrist[1] - 0.05, wrist[2]), skin);
  }

  // Neck and head with nose, ears and hair
  const hy = sh + 0.2;
  add(new THREE.CylinderGeometry(0.048, 0.056, 0.1, 6, 1, true).translate(0, sh + 0.06, 0), skin);
  add(new THREE.SphereGeometry(0.097, 10, 7).scale(0.88, 1.1, 0.98).translate(0, hy, 0.01), skin);
  add(new THREE.ConeGeometry(0.018, 0.04, 5).rotateX(Math.PI / 2).translate(0, hy - 0.01, 0.1), skin);
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.022, 4, 2).scale(0.5, 1, 0.8).translate(sx * 0.085, hy, 0), skin);
  add(new THREE.SphereGeometry(0.103, 10, 4, 0, Math.PI * 2, 0, Math.PI * (kind === 'man' ? 0.48 : 0.6)).scale(0.92, 1.08, 1).translate(0, hy + 0.02, -0.008), HAIR);
  if (kind !== 'man') add(new THREE.SphereGeometry(0.058, 5, 3).translate(0, hy - 0.03, -0.1), HAIR); // bun / plait

  // Some carry a bag
  if (!seated && r() < 0.35) add(new THREE.BoxGeometry(0.28, 0.34, 0.13).translate(0, t0 + 0.28, -0.2), pick([0x3d3d45, 0x6d4c41, 0x1e3a5f]));

  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  g.userData.top = top;
  return g;
}

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager }} deps
 */
export function buildStationDetail({ groups, materials }) {
  const r = rng(404);
  const dummy = new THREE.Object3D();
  const unit = new THREE.BoxGeometry(1, 1, 1);

  // Keep furniture and crowds clear of camera points (2D plan units → metres)
  const nearCamera = (x, y, m) => PLAN.points.some((p) => Math.abs(p.x - x) < m && Math.abs(p.y - y) * ZS < m);

  const beams = [];
  const beam = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    dummy.scale.set(a.distanceTo(b), t, t);
    dummy.updateMatrix();
    beams.push(dummy.matrix.clone());
    dummy.quaternion.identity();
  };

  // ---- Blue steel shelter frames: rafters across, knee braces, purlins along ----
  const segs = shelterSegments();
  const benches = [];
  const boards = [];
  for (const seg of segs) {
    const z0 = seg.y0 * ZS;
    const z1 = seg.y1 * ZS;
    const zc = seg.yc * ZS;
    const y = ROOF - 0.08;
    const yTop = ROOF + SHELTER_ROOF_DEPTH_M * 0.5 + 0.08;
    for (let x = seg.x0 + 4; x <= seg.x1 - 3; x += 7.5) {
      beam(x, y, z0, x, y, z1, 0.16);
      beam(x, yTop, z0 - 0.3, x, yTop, z1 + 0.3, 0.16); // frame visible on top of the sheets
      const onCol = Math.abs((x - seg.x0 - 4) % 15) < 0.01;
      if (onCol) {
        beam(x, ROOF - 1.3, zc, x, y, zc - (zc - z0) * 0.45, 0.09);
        beam(x, ROOF - 1.3, zc, x, y, zc + (z1 - zc) * 0.45, 0.09);
      }
    }
    for (const t of [0.15, 0.5, 0.85]) {
      const z = z0 + (z1 - z0) * t;
      beam(seg.x0, ROOF - 0.02, z, seg.x1, ROOF - 0.02, z, 0.1);
    }
    // Benches between the columns, platform-number boards every ~120 m
    for (let x = seg.x0 + 11.5; x <= seg.x1 - 6; x += 15) {
      if (!nearCamera(x, seg.yc, 4)) benches.push([x, zc + (r() < 0.5 ? -1.6 : 1.6)]);
    }
    for (let x = seg.x0 + 30; x < seg.x1 - 20; x += 120) boards.push({ x, z: zc, band: seg.band });
  }
  const frameMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });
  const frames = new THREE.InstancedMesh(unit, frameMat, beams.length);
  beams.forEach((m, i) => frames.setMatrixAt(i, m));
  frames.castShadow = true;
  groups.struct.add(frames);

  // ---- Benches (steel frame, maroon slats) ----
  const benchGeo = mergeGeometries(
    [
      tint(new THREE.BoxGeometry(1.8, 0.05, 0.42).translate(0, 0.45, 0), 0x8e2a2a),
      tint(new THREE.BoxGeometry(1.8, 0.4, 0.05).rotateX(-0.12).translate(0, 0.72, -0.2), 0x8e2a2a),
      ...[-0.8, 0.8].flatMap((x) => [
        tint(new THREE.BoxGeometry(0.05, 0.45, 0.4).translate(x, 0.22, 0), 0x6b7280),
        tint(new THREE.BoxGeometry(0.05, 0.4, 0.05).translate(x, 0.65, -0.2), 0x6b7280),
      ]),
    ],
    false
  );
  const benchMat = materials.standard(0xffffff, { vertexColors: true, metalness: 0.3, roughness: 0.6 });
  const benchIM = new THREE.InstancedMesh(benchGeo, benchMat, benches.length * 2);
  benches.forEach(([x, z], i) => {
    for (const k of [0, 1]) {
      dummy.position.set(x, PH, z);
      dummy.rotation.set(0, k ? 0 : Math.PI, 0); // backrests meet in the middle
      dummy.position.z += k ? 0.45 : -0.45;
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchIM.setMatrixAt(i * 2 + k, dummy.matrix);
    }
  });
  benchIM.castShadow = true;
  groups.struct.add(benchIM);

  // ---- Platform-number boards (yellow, black lettering, Hindi + English) and LED indicators ----
  const boardTex = (label) =>
    materials.canvasTexture(512, 128, (g, w, h) => {
      g.fillStyle = '#f7c600';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#111';
      g.lineWidth = 6;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#111';
      g.textAlign = 'center';
      g.font = 'bold 40px sans-serif';
      g.fillText(`प्लेटफार्म ${label}`, w / 2, 54);
      g.font = 'bold 38px sans-serif';
      g.fillText(`PLATFORM ${label}`, w / 2, 102);
    });
  const ledTex = materials.canvasTexture(512, 96, (g, w, h) => {
    g.fillStyle = '#0b0f14';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb020';
    const rr = rng(9);
    for (let row = 0; row < 3; row++) {
      for (let x = 14; x < w - 14; x += 6) if (rr() < 0.45) g.fillRect(x, 16 + row * 26, 4, 14);
    }
  });
  const ledMat = materials.standard(0x222222, { map: ledTex, emissive: 0xffffff, emissiveMap: ledTex, emissiveIntensity: 0.6 });
  const rodMat = materials.standard(0x4b5563, { metalness: 0.6, roughness: 0.4 });
  const labelFor = { PF4: ['4'], ISL: ['2', '3'], PF1: ['1'] };
  const boardMats = {};
  for (const bd of boards) {
    const nums = labelFor[bd.band];
    nums.forEach((n, k) => {
      boardMats[n] = boardMats[n] ?? materials.standard(0xffffff, { map: boardTex(n), roughness: 0.6 });
      const off = nums.length > 1 ? (k ? 3.5 : -3.5) : 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.06), boardMats[n]);
      m.position.set(bd.x, ROOF - 0.9, bd.z + off);
      m.rotation.y = Math.PI / 2;
      groups.struct.add(m);
      for (const dz of [-0.9, 0.9]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 5), rodMat);
        rod.position.set(bd.x, ROOF - 0.29, bd.z + off + dz);
        groups.struct.add(rod);
      }
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 0.12), ledMat);
    led.position.set(bd.x + 8, ROOF - 0.85, bd.z);
    led.rotation.y = Math.PI / 2;
    groups.struct.add(led);
  }

  // ---- Passengers seated on the benches (everyone else walks: see CrowdSimulation) ----
  const seated = Array.from({ length: 6 }, () => personGeometry(r, true));
  const crowdMat = materials.standard(0xffffff, { vertexColors: true, roughness: 0.82 });
  const spots = { sit: [] };
  for (const [x, z] of benches) {
    for (const k of [-0.55, 0, 0.55]) {
      if (r() < 0.45) spots.sit.push([x + k, z - 0.5, PH, Math.PI]);
      if (r() < 0.45) spots.sit.push([x + k, z + 0.5, PH, 0]);
    }
  }
  const crowdMeshes = [];
  const place = (variants, list) => {
    variants.forEach((geo, v) => {
      const mine = list.filter((_, i) => i % variants.length === v);
      if (!mine.length) return;
      const im = new THREE.InstancedMesh(geo, crowdMat, mine.length);
      mine.forEach(([x, z, y, rot], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.setScalar(0.92 + r() * 0.14);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.computeBoundingSphere();
      groups.people.add(im);
      crowdMeshes.push(im);
    });
  };
  place(seated, spots.sit);

  // Far stand-in: one light figure per person, coloured by clothing, drawn in a single call
  const farGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.17, 0.2, 1.45, 5).translate(0, 0.72, 0),
    new THREE.SphereGeometry(0.11, 5, 3).translate(0, 1.55, 0),
  ]);
  const all = [
    ...spots.sit.map((s, i) => [s, seated[i % seated.length].userData.top, 0.75]),
  ];
  const far = new THREE.InstancedMesh(farGeo, materials.standard(0xffffff, { roughness: 0.85 }), all.length);
  const col = new THREE.Color();
  all.forEach(([[x, z, y, rot], top, h], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    far.setMatrixAt(i, dummy.matrix);
    far.setColorAt(i, col.setHex(top));
  });
  far.visible = false;
  groups.people.add(far);

  let near = true;
  /** Detailed figures near the ground; the light stand-ins from high above. */
  const update = (camPos) => {
    const n = camPos.y < 140;
    if (n === near) return;
    near = n;
    for (const m of crowdMeshes) m.visible = n;
    far.visible = !n;
  };

  return { crowdMeshes, update };
}
