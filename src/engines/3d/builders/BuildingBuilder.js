import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CR } from "../../../data/ofc.js";
import { LINE_NAMES } from "../../../data/frame.js";
import { allTrains } from "./displayRoster.js";
import { BLDS, PLATS } from "../../../data/site.js";
import { ENTRANCE, MAIN_HALL } from "../../../data/structures.js";
import { addBox, PH, ZS } from "./helpers3d.js";
import { titleCase } from "./LabelBuilder.js";
import { STATION_ID } from "../../../data/station.js";

/**
 * Builds the 20 station buildings, indoor waiting hall partitions, CCTV Control Room,
 * and internal BIM-style MEP infrastructure (42U racks, VMS/Core switches, cable trays,
 * HVAC ducts, vertical risers) with cutaway / transparent-wall toggle support.
 */
export function buildBuildings({ groups, materials, labels }) {
  // Plastered facade with framed windows (shared procedural texture)
  // Nasik Road: pale mint-white plaster and dark windows, as in Street View
  const winTex = STATION_ID === "nashik" ? materials.tex.facadeNk() : materials.tex.facade();

  const roofCapMat = materials.standard(0xf3f4f6);
  const partMat = materials.standard(0xd6d3d1);

  /** @type {{ mesh: THREE.Mesh, isIndoor: boolean, roofCap?: THREE.Mesh }[]} */
  const buildingMeshes = [];

  // Construction details on every solid building, inside its footprint except small projections:
  // plinth band, roof parapet with coping, chhajja (sunshade) over each window row, rainwater
  // downpipes. Sizes: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (building drawings not obtained).
  const plinthMat = materials.standard(0xa8a29e, { roughness: 0.95 });
  const trimMat = materials.standard(STATION_ID === "nashik" ? 0xeef3ed : 0xe7e2d8, { roughness: 0.85 });
  const pipeMat = materials.standard(0x57534e, {
    roughness: 0.6,
    metalness: 0.2,
  });
  // Interior floor finish (seen in Street View inside the building)
  const floorTex = materials.trackTexture(materials.tex.concrete().clone());
  floorTex.needsUpdate = true;
  floorTex.repeat.set(8, 8);
  const floorMat = materials.standard(0xf1ece2, {
    map: floorTex,
    roughness: 0.7,
  });
  /** Box in world metres from plan extents (x m, y plan units) and heights. */
  const box = (x0, y0, x1, y1, h0, h1) =>
    new THREE.BoxGeometry(x1 - x0, h1 - h0, (y1 - y0) * ZS).translate(
      (x0 + x1) / 2,
      (h0 + h1) / 2,
      ((y0 + y1) / 2) * ZS,
    );
  const buildingDetails = (x0, y0, x1, y1, h, doors = [], pitched = false) => {
    const u = 1 / ZS; // metres → plan units across track
    // Plinth band round the outside (interior floors stay clear), open at doorways
    const along = (a, b) =>
      doors.reduce(
        (iv, [g0, g1]) =>
          iv.flatMap(([s, e]) =>
            g1 <= s || g0 >= e
              ? [[s, e]]
              : [
                  [s, g0],
                  [g1, e],
                ].filter(([m, n]) => n - m > 0.05),
          ),
        [[a, b]],
      );
    const plinth = [
      ...along(x0 - 0.08, x1 + 0.08).flatMap(([s, e]) => [
        box(s, y0 - 0.08 * u, e, y0 + 0.25 * u, 0, 0.6),
        box(s, y1 - 0.25 * u, e, y1 + 0.08 * u, 0, 0.6),
      ]),
      box(x0 - 0.08, y0, x0 + 0.25, y1, 0, 0.6),
      box(x1 - 0.25, y0, x1 + 0.08, y1, 0, 0.6),
    ];
    const floor = [
      box(x0 + 0.05, y0 + 0.05 * u, x1 - 0.05, y1 - 0.05 * u, 0.01, 0.04),
    ];
    const trim = [];
    // Parapet 0.9 m high, 0.2 m thick, with a projecting coping (flat roofs); a cornice band under
    // the eaves of a pitched roof
    if (!pitched) {
      trim.push(
        box(x0, y0, x1, y0 + 0.2 * u, h, h + 0.9),
        box(x0, y1 - 0.2 * u, x1, y1, h, h + 0.9),
      );
      trim.push(
        box(x0, y0, x0 + 0.2, y1, h, h + 0.9),
        box(x1 - 0.2, y0, x1, y1, h, h + 0.9),
      );
      trim.push(
        box(
          x0 - 0.05,
          y0 - 0.05 * u,
          x1 + 0.05,
          y0 + 0.25 * u,
          h + 0.9,
          h + 0.98,
        ),
      );
      trim.push(
        box(
          x0 - 0.05,
          y1 - 0.25 * u,
          x1 + 0.05,
          y1 + 0.05 * u,
          h + 0.9,
          h + 0.98,
        ),
      );
    } else {
      trim.push(
        box(
          x0 - 0.12,
          y0 - 0.12 * u,
          x1 + 0.12,
          y0 + 0.1 * u,
          h - 0.35,
          h - 0.1,
        ),
        box(
          x0 - 0.12,
          y1 - 0.1 * u,
          x1 + 0.12,
          y1 + 0.12 * u,
          h - 0.35,
          h - 0.1,
        ),
      );
      trim.push(
        box(x0 - 0.12, y0, x0 + 0.1, y1, h - 0.35, h - 0.1),
        box(x1 - 0.1, y0, x1 + 0.12, y1, h - 0.35, h - 0.1),
      );
    }
    // Chhajja 0.6 m deep over each window row (facade storeys are 3.6 m). Where a platform runs
    // along the wall (a station building right behind its platform), the openings on that side
    // start at platform level, so the chhajja sits that much higher — clear of heads at the doorway
    const onPlatform = (y) => PLATS.some((p) => p.x0 < x1 && p.x1 > x0 && Math.min(Math.abs(p.y1 - y), Math.abs(p.y0 - y)) * ZS < 2);
    const lift0 = onPlatform(y0) ? PH : 0;
    const lift1 = onPlatform(y1) ? PH : 0;
    for (let k = 0; k * 3.6 + 2.75 < h - 0.4; k++) {
      const z = k * 3.6 + 2.75;
      if (z + lift0 < h - 0.4) trim.push(box(x0 - 0.1, y0 - 0.6 * u, x1 + 0.1, y0, z + lift0, z + lift0 + 0.08));
      if (z + lift1 < h - 0.4) trim.push(box(x0 - 0.1, y1, x1 + 0.1, y1 + 0.6 * u, z + lift1, z + lift1 + 0.08));
    }
    // Downpipes at the corners and every ~15 m along the long walls
    const pipes = [];
    const n = Math.max(1, Math.round((x1 - x0) / 15));
    for (let i = 0; i <= n; i++) {
      const x = x0 + 0.25 + ((x1 - x0 - 0.5) * i) / n;
      for (const y of [y0 - 0.12 * u, y1 + 0.12 * u]) {
        pipes.push(
          new THREE.CylinderGeometry(0.06, 0.06, h + 0.4, 6).translate(
            x,
            (h + 0.4) / 2,
            y * ZS,
          ),
        );
      }
    }
    return [
      [plinth, plinthMat],
      [floor, floorMat],
      [trim, trimMat],
      [pipes, pipeMat],
    ].map(([geos, mat]) => {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = mat !== pipeMat;
      mesh.receiveShadow = true;
      groups.struct.add(mesh);
      return mesh;
    });
  };

  // Godavari hall, lobby, waiting halls, booking, medical, 2nd entry hall and the main building
  // are rooms of ONE station building on the PF-1 side: drawn as one continuous block.
  const inStation = (b) =>
    (b.z === "STN" || b.z === "ENT2") && b.y0 === 282 && b.y1 === 330;
  const station = BLDS.filter(inStation).sort((a, b) => a.x0 - b.x0);
  const joinedX1 = new Map(
    station.map((b, i) => {
      const next = station[i + 1];
      return [b, next && next.x0 - b.x1 < 4 ? next.x0 : b.x1];
    }),
  );

  /**
   * Concourse inside the Main Station Building: plastered shell with the entrance doorway (forecourt
   * side) and the platform doorway (PF-1 side), roof slab, floor, columns, benches, ceiling lights and
   * a train indicator board over the platform doorway (no invented text).
   */
  const buildConcourse = (b, h, roofMat) => {
    const H = MAIN_HALL;
    const t = 0.3 / ZS; // wall thickness in plan units
    const plaster = materials.standard(0xece6da, {
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const out = [];
    const piece = (x0, y0, x1, y1, h0, h1, mat = plaster) => {
      const m = addBox(x0, y0, x1, y1, h0, h1, mat, groups.struct);
      out.push(m);
      return m;
    };
    for (const [y0, y1] of [
      [b.y0, b.y0 + t],
      [b.y1 - t, b.y1],
    ]) {
      piece(H.x0, y0, H.door0, y1, 0, h);
      piece(H.door1, y0, H.x1, y1, 0, h);
      piece(H.door0, y0, H.door1, y1, H.doorH, h);
    }
    piece(H.x0, b.y0, H.x1, b.y1, h - 0.3, h, roofMat);
    // Columns, benches along the side walls, ceiling lights
    const colMat = materials.standard(0xd8d2c6, { roughness: 0.8 });
    for (const x of [H.x0 + 6, H.x1 - 6]) {
      for (const y of [b.y0 + 14, b.y1 - 14])
        piece(
          x - 0.35,
          y - 0.35 / ZS,
          x + 0.35,
          y + 0.35 / ZS,
          0,
          h - 0.3,
          colMat,
        );
    }
    const benchMat = materials.standard(0x8e2a2a, { roughness: 0.6 });
    for (const x of [H.x0 + 1.2, H.x1 - 1.6]) {
      for (let y = b.y0 + 8; y < b.y1 - 8; y += 9)
        piece(x, y, x + 0.45, y + 2 / ZS, 0.42, 0.48, benchMat);
    }
    const lampMat = materials.standard(0xf8fafc, {
      emissive: 0xfff8e1,
      emissiveIntensity: 0.7,
    });
    for (let x = H.x0 + 4; x < H.x1 - 2; x += 6) {
      for (const y of [b.y0 + 12, (b.y0 + b.y1) / 2, b.y1 - 12])
        piece(
          x - 0.6,
          y - 0.15 / ZS,
          x + 0.6,
          y + 0.15 / ZS,
          h - 0.38,
          h - 0.32,
          lampMat,
        );
    }
    // Train indication board (multi-line LED) over the doorway to the platforms, facing passengers
    // coming in from the entrance: number, name, time, arrival / departure and platform
    const pfs = [
      ...new Set(
        LINE_NAMES.map((n) => (n.match(/\d+/) ?? [""])[0]).filter(Boolean),
      ),
    ].sort();
    const ledTex = materials.canvasTexture(1024, 192, (g, w, hh) => {
      g.fillStyle = "#0b0f14";
      g.fillRect(0, 0, w, hh);
      g.textBaseline = "middle";
      g.shadowBlur = 6;
      const rows = allTrains(pfs).slice(0, 4);
      const lh = (hh - 40) / Math.max(1, rows.length);
      g.shadowColor = "#22c55e";
      g.fillStyle = "#4ade80";
      g.font = "bold 24px monospace";
      g.textAlign = "left";
      g.fillText("TRAIN NO", 16, 20);
      g.fillText("NAME", 180, 20);
      g.fillText("TIME", 560, 20);
      g.fillText("A/D", 690, 20);
      g.fillText("PF", 790, 20);
      g.font = "bold 30px monospace";
      rows.forEach((tr, i) => {
        const y = 40 + lh * (i + 0.5);
        g.shadowColor = "#ff8a00";
        g.fillStyle = "#ffb020";
        g.fillText(tr.no, 16, y);
        g.shadowColor = "#ff1a1a";
        g.fillStyle = "#ff3030";
        g.fillText(tr.name, 180, y, 350);
        g.fillText(tr.time, 560, y);
        g.fillText(tr.ad, 700, y);
        g.shadowColor = "#ff8a00";
        g.fillStyle = "#ffb020";
        g.fillText(tr.pf, 796, y);
      });
      g.shadowBlur = 0;
      g.fillStyle = "rgba(11, 15, 20, 0.6)";
      for (let x = 0; x < w; x += 5) g.fillRect(x, 0, 1.6, hh);
      for (let y = 0; y < hh; y += 5) g.fillRect(0, y, w, 1.6);
    });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(6, 1.1, 0.12),
      materials.standard(0x222222, {
        map: ledTex,
        emissive: 0xffffff,
        emissiveMap: ledTex,
        emissiveIntensity: 0.6,
      }),
    );
    board.position.set(
      (H.door0 + H.door1) / 2,
      H.doorH + 1.1,
      (b.y0 + t) * ZS + 0.12,
    );
    groups.struct.add(board);
    out.push(board);
    labels.add(
      "Concourse",
      (H.x0 + H.x1) / 2,
      (b.y0 + b.y1) / 2,
      3.2,
      "lk",
      "STN",
    );
    return out;
  };

  for (const b of BLDS) {
    // The New Station Building is drawn by BimBuilder as a multi-storey cutaway
    if (b.z === "NBLD") continue;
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
    // Glass only for Nashik Road's halls inside its building; elsewhere the station building is solid
    const glass = !!b.indoor && b.n !== "Main station building" && !ENTRANCE;
    const matOpts = {
      transparent: glass,
      opacity: glass ? 0.5 : 1,
      depthWrite: !glass,
      roughness: 0.85,
    };
    // Weathered concrete roof slab, tiled to the building's footprint
    const roofTex = materials.trackTexture(materials.tex.roofSlab().clone());
    roofTex.needsUpdate = true;
    roofTex.repeat.set(Math.max(1, w / 6), Math.max(1, d / 6));
    const roofMat = materials.standard(0xdcd6cc, {
      map: roofTex,
      roughness: 0.95,
    });
    /** Wall materials with the windows spaced true to size along a wall ww metres long. */
    const matsFor = (ww) => [
      materials.trackMaterial(
        new THREE.MeshStandardMaterial({ map: mk(d), ...matOpts }),
      ),
      materials.trackMaterial(
        new THREE.MeshStandardMaterial({ map: mk(d), ...matOpts }),
      ),
      roofMat,
      roofCapMat,
      materials.trackMaterial(
        new THREE.MeshStandardMaterial({ map: mk(ww), ...matOpts }),
      ),
      materials.trackMaterial(
        new THREE.MeshStandardMaterial({ map: mk(ww), ...matOpts }),
      ),
    ];
    const mats = matsFor(w);

    if (b.n === "Main station building") {
      // Wings either side of a hollow concourse that the main entrance opens into
      for (const [a, c] of [
        [b.x0, MAIN_HALL.x0],
        [MAIN_HALL.x1, x1],
      ]) {
        // Each wing's own window spacing (sharing the whole building's squeezed them 3×)
        const wing = addBox(a, b.y0, c, b.y1, 0, h, matsFor(c - a), groups.struct);
        buildingMeshes.push({ mesh: wing, isIndoor: false });
      }
      for (const mesh of buildConcourse(b, h, roofMat))
        buildingMeshes.push({ mesh, isIndoor: false });
      for (const dm of buildingDetails(
        b.x0,
        b.y0,
        x1,
        b.y1,
        h,
        [[MAIN_HALL.door0, MAIN_HALL.door1]],
        !!b.roof,
      ))
        buildingMeshes.push({ mesh: dm, isIndoor: false });
    } else {
      const m = addBox(b.x0, b.y0, x1, b.y1, 0, h, mats, groups.struct);
      if (glass) m.castShadow = false;
      buildingMeshes.push({ mesh: m, isIndoor: glass });
      if (!glass)
        for (const dm of buildingDetails(b.x0, b.y0, x1, b.y1, h, [], !!b.roof))
          buildingMeshes.push({ mesh: dm, isIndoor: false });
    }

    if (b.rooms) {
      for (let i = 1; i < b.rooms; i++) {
        const x = b.x0 + (w * i) / b.rooms;
        addBox(
          x - 0.1,
          b.y0,
          x + 0.1,
          b.y1,
          0,
          h,
          partMat,
          groups.struct,
          false,
        );
      }
    }

    // Internal MEP infrastructure inside main station / waiting halls / new building
    if (b.z === "STN" || b.z === "NBLD" || b.z === "ENT2") {
      const trayMat = materials.standard(0x94a3b8, {
        metalness: 0.5,
        roughness: 0.4,
      });
      const hvacMat = materials.standard(0x64748b, {
        metalness: 0.4,
        roughness: 0.5,
      });
      const trayY = Math.min(h - 0.7, 3.6);
      const midY = (b.y0 + b.y1) / 2;
      // Overhead telecom cable tray + HVAC duct
      addBox(
        b.x0 + 1,
        midY - 1.2,
        b.x1 - 1,
        midY + 1.2,
        trayY,
        trayY + 0.14,
        trayMat,
        groups.mep,
        false,
      );
      addBox(
        b.x0 + 1,
        midY - 4.5,
        b.x1 - 1,
        midY - 2.0,
        trayY + 0.25,
        trayY + 0.65,
        hvacMat,
        groups.mep,
        false,
      );
    }

    const name = titleCase(b.n.split(" · ")[0]);
    if (inStation(b)) {
      // Room inside the station building: small label, close-up only
      labels.add(
        name,
        (b.x0 + b.x1) / 2,
        (b.y0 + b.y1) / 2,
        h + 1.2,
        "lk",
        b.z,
      );
    } else {
      labels.add(
        name,
        (b.x0 + b.x1) / 2,
        (b.y0 + b.y1) / 2,
        h + 1.6,
        "lb",
        b.z,
      );
    }
  }

  // CCTV Control Room + Internal 42U Server / Core Switch / VMS Racks (BIM cutaway visible)
  // The CCTV control room is a room inside the main station building (no separate block)
  if (station.length) {
    const sx0 = station[0].x0;
    const sx1 = station[station.length - 1].x1;
    labels.add(
      "Station Building",
      (sx0 + sx1) / 2,
      306,
      Math.max(...station.map((b) => b.h)) + 2.4,
      "lb",
      ["STN", "ENT2", "PF1"],
    );
  }

  // Control room internal 42U racks, VMS NVR, L3 Core Switch, Operator Consoles
  const rackMat = materials.standard(0x0f172a, {
    metalness: 0.6,
    roughness: 0.35,
  });
  const ledCyan = materials.standard(0x06b6d4, {
    emissive: 0x06b6d4,
    emissiveIntensity: 0.7,
  });
  const busbarMat = materials.standard(0xea580c, {
    metalness: 0.4,
    roughness: 0.4,
  });
  // Up to four racks, 5 m apart where the room allows (Nashik Road), closer in smaller rooms
  const nRacks = Math.max(1, Math.min(4, Math.floor((CR.w - 3.5) / 2.7)));
  const rackStep = Math.min(5, (CR.w - 6.2) / Math.max(1, nRacks - 1));
  for (let i = 0; i < nRacks; i++) {
    const rx = CR.x + (CR.w >= 26 ? 4 : 1.5) + i * rackStep;
    addBox(
      rx,
      CR.y + 4,
      rx + 2.2,
      CR.y + 8,
      0.2,
      2.5,
      rackMat,
      groups.mep,
      false,
    );
    addBox(
      rx + 0.2,
      CR.y + 8.05,
      rx + 2.0,
      CR.y + 8.15,
      0.8,
      2.3,
      ledCyan,
      groups.mep,
      false,
    );
  }
  // Overhead ODF/busway tray connecting Control Room racks to OFC egress
  addBox(
    CR.x + 2,
    CR.y + 9,
    CR.x + CR.w - 2,
    CR.y + 11,
    2.8,
    3.0,
    busbarMat,
    groups.mep,
    false,
  );

  labels.add(
    "CCTV Control Room",
    CR.x + CR.w / 2,
    CR.y + CR.h / 2,
    10.2,
    "lk",
    "STN",
  );

  /**
   * Toggle BIM cutaway / transparent-wall inspection mode so internal racks,
   * MEP trays, HVAC ducts, and indoor waiting hall domes are clearly visible.
   */
  const setCutaway = (cutaway, transparentWalls) => {
    for (const item of buildingMeshes) {
      const mats = Array.isArray(item.mesh.material)
        ? item.mesh.material
        : [item.mesh.material];
      mats.forEach((mat, idx) => {
        if (cutaway) {
          // Hide roof face (index 2 on BoxGeometry) and make walls translucent
          if (idx === 2 && mats.length === 6) {
            mat.visible = false;
          }
          mat.transparent = true;
          mat.opacity = item.isControlRoom
            ? 0.24
            : transparentWalls
              ? 0.26
              : 0.6;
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

  /**
   * Viewing from inside (Street View, Inside walk): draw walls and roof from the inside too, and
   * let daylight reach the interior (buildings stop casting shadows meanwhile).
   */
  const setInside = (on) => {
    for (const item of buildingMeshes) {
      if (item.shadow === undefined) item.shadow = item.mesh.castShadow;
      item.mesh.castShadow = on ? false : item.shadow;
      const mats = Array.isArray(item.mesh.material)
        ? item.mesh.material
        : [item.mesh.material];
      for (const mat of mats) {
        mat.side = on ? THREE.DoubleSide : THREE.FrontSide;
        mat.needsUpdate = true;
      }
    }
  };

  return { setCutaway, setInside };
}
