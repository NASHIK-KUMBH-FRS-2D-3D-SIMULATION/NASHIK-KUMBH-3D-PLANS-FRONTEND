import * as THREE from 'three';
import { CR } from '../../../data/ofc.js';
import { BLDS } from '../../../data/site.js';
import { addBox, ZS } from './helpers3d.js';
import { titleCase } from './LabelBuilder.js';

/**
 * Builds the 20 station buildings, indoor waiting hall partitions, CCTV Control Room,
 * and internal BIM-style MEP infrastructure (42U racks, VMS/Core switches, cable trays,
 * HVAC ducts, vertical risers) with cutaway / transparent-wall toggle support.
 */
export function buildBuildings({ groups, materials, labels }) {
  // Plastered facade with framed windows (shared procedural texture)
  const winTex = materials.tex.facade();

  const roofCapMat = materials.standard(0xf3f4f6);
  const partMat = materials.standard(0xd6d3d1);

  /** @type {{ mesh: THREE.Mesh, isIndoor: boolean, roofCap?: THREE.Mesh }[]} */
  const buildingMeshes = [];

  // Godavari hall, lobby, waiting halls, booking, medical, 2nd entry hall and the main building
  // are rooms of ONE station building on the PF-1 side: drawn as one continuous block.
  const inStation = (b) => (b.z === 'STN' || b.z === 'ENT2') && b.y0 === 282 && b.y1 === 330;
  const station = BLDS.filter(inStation).sort((a, b) => a.x0 - b.x0);
  const joinedX1 = new Map(
    station.map((b, i) => {
      const next = station[i + 1];
      return [b, next && next.x0 - b.x1 < 4 ? next.x0 : b.x1];
    })
  );

  for (const b of BLDS) {
    // The New Station Building is drawn by BimBuilder as a multi-storey cutaway
    if (b.z === 'NBLD') continue;
    const h = b.h;
    const x1 = joinedX1.get(b) ?? b.x1;
    const w = x1 - b.x0;
    const d = (b.y1 - b.y0) * ZS;
    const mk = (rep) => {
      const t = materials.trackTexture(winTex.clone());
      t.needsUpdate = true;
      t.repeat.set(Math.max(1, rep / 9), Math.max(1, Math.round(h / 3.6)));
      return t;
    };
    const glass = !!b.indoor;
    const matOpts = {
      transparent: glass,
      opacity: glass ? 0.5 : 1,
      depthWrite: !glass,
      roughness: 0.85,
    };
    // Weathered concrete roof slab, tiled to the building's footprint
    const roofTex = materials.trackTexture(materials.tex.concrete().clone());
    roofTex.needsUpdate = true;
    roofTex.repeat.set(Math.max(1, w / 6), Math.max(1, d / 6));
    const roofMat = materials.standard(0xdcd6cc, { map: roofTex, roughness: 0.95 });
    const mats = [
      materials.trackMaterial(new THREE.MeshStandardMaterial({ map: mk(d), ...matOpts })),
      materials.trackMaterial(new THREE.MeshStandardMaterial({ map: mk(d), ...matOpts })),
      roofMat,
      roofCapMat,
      materials.trackMaterial(new THREE.MeshStandardMaterial({ map: mk(w), ...matOpts })),
      materials.trackMaterial(new THREE.MeshStandardMaterial({ map: mk(w), ...matOpts })),
    ];

    const m = addBox(b.x0, b.y0, x1, b.y1, 0, h, mats, groups.struct);
    if (glass) m.castShadow = false;
    buildingMeshes.push({ mesh: m, isIndoor: glass });

    if (b.rooms) {
      for (let i = 1; i < b.rooms; i++) {
        const x = b.x0 + (w * i) / b.rooms;
        addBox(x - 0.1, b.y0, x + 0.1, b.y1, 0, h, partMat, groups.struct, false);
      }
    }

    // Internal MEP infrastructure inside main station / waiting halls / new building
    if (b.z === 'STN' || b.z === 'NBLD' || b.z === 'ENT2') {
      const trayMat = materials.standard(0x94a3b8, { metalness: 0.5, roughness: 0.4 });
      const hvacMat = materials.standard(0x64748b, { metalness: 0.4, roughness: 0.5 });
      const trayY = Math.min(h - 0.7, 3.6);
      const midY = (b.y0 + b.y1) / 2;
      // Overhead telecom cable tray + HVAC duct
      addBox(b.x0 + 1, midY - 1.2, b.x1 - 1, midY + 1.2, trayY, trayY + 0.14, trayMat, groups.mep, false);
      addBox(b.x0 + 1, midY - 4.5, b.x1 - 1, midY - 2.0, trayY + 0.25, trayY + 0.65, hvacMat, groups.mep, false);
    }

    const name = titleCase(b.n.split(' · ')[0]);
    if (inStation(b)) {
      // Room inside the station building: small label, close-up only
      labels.add(name, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, h + 1.2, 'lk', b.z);
    } else {
      labels.add(name, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, h + 1.6, 'lb', b.z);
    }
  }

  // CCTV Control Room + Internal 42U Server / Core Switch / VMS Racks (BIM cutaway visible)
  // The CCTV control room is a room inside the main station building (no separate block)
  if (station.length) {
    const sx0 = station[0].x0;
    const sx1 = station[station.length - 1].x1;
    labels.add('Station Building', (sx0 + sx1) / 2, 306, Math.max(...station.map((b) => b.h)) + 2.4, 'lb', ['STN', 'ENT2', 'PF1']);
  }

  // Control room internal 42U racks, VMS NVR, L3 Core Switch, Operator Consoles
  const rackMat = materials.standard(0x0f172a, { metalness: 0.6, roughness: 0.35 });
  const ledCyan = materials.standard(0x06b6d4, { emissive: 0x06b6d4, emissiveIntensity: 0.7 });
  const busbarMat = materials.standard(0xea580c, { metalness: 0.4, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const rx = CR.x + 4 + i * 5;
    addBox(rx, CR.y + 4, rx + 2.2, CR.y + 8, 0.2, 2.5, rackMat, groups.mep, false);
    addBox(rx + 0.2, CR.y + 8.05, rx + 2.0, CR.y + 8.15, 0.8, 2.3, ledCyan, groups.mep, false);
  }
  // Overhead ODF/busway tray connecting Control Room racks to OFC egress
  addBox(CR.x + 2, CR.y + 9, CR.x + CR.w - 2, CR.y + 11, 2.8, 3.0, busbarMat, groups.mep, false);

  labels.add('CCTV Control Room', CR.x + CR.w / 2, CR.y + CR.h / 2, 10.2, 'lk', 'STN');

  /**
   * Toggle BIM cutaway / transparent-wall inspection mode so internal racks,
   * MEP trays, HVAC ducts, and indoor waiting hall domes are clearly visible.
   */
  const setCutaway = (cutaway, transparentWalls) => {
    for (const item of buildingMeshes) {
      const mats = Array.isArray(item.mesh.material) ? item.mesh.material : [item.mesh.material];
      mats.forEach((mat, idx) => {
        if (cutaway) {
          // Hide roof face (index 2 on BoxGeometry) and make walls translucent
          if (idx === 2 && mats.length === 6) {
            mat.visible = false;
          }
          mat.transparent = true;
          mat.opacity = item.isControlRoom ? 0.24 : transparentWalls ? 0.26 : 0.6;
          mat.depthWrite = false;
        } else {
          // Solid, enclosed building: opaque walls and roof
          if (idx === 2 && mats.length === 6) {
            mat.visible = true;
          }
          mat.transparent = false;
          mat.opacity = 1;
          mat.depthWrite = true;
        }
        mat.needsUpdate = true;
      });
    }
  };

  return { setCutaway };
}
