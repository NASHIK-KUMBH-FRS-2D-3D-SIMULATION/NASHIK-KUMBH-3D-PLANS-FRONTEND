import * as THREE from 'three';
import { FOBS } from '../../../data/fobs.js';
import { AREAS, BLDS, PLATS } from '../../../data/site.js';
import { DT, PH, ZS } from '../builders/helpers3d.js';

/**
 * Crowd heat map (tender Chapter II / IV, ICCC: "crowd heat map … density monitoring"): every
 * walkable floor — platforms, FOB decks, halls, forecourts and holding areas — coloured by crowd
 * density in persons per m², from the simulated crowd (SIMULATED, not camera analytics).
 *
 * People are counted on a 1.5 m grid and smoothed. While a crowd simulation runs, each area's
 * figures are scaled so the area's mean matches the scenario's modelled persons/m²; otherwise each
 * figure counts as one person. Bands (planning assumption after Fruin's levels of service —
 * ENGINEERING REFERENCE REQUIRED – NOT VERIFIED): < 0.5 free flow, 0.5–1 busy, 1–2 crowded,
 * 2–4 congested, ≥ 4 critical.
 */

export const HEAT_BANDS = Object.freeze([
  { upTo: 0.5, label: 'Free flow', color: '#22c55e' },
  { upTo: 1, label: 'Busy', color: '#eab308' },
  { upTo: 2, label: 'Crowded', color: '#f97316' },
  { upTo: 4, label: 'Congested', color: '#dc2626' },
  { upTo: Infinity, label: 'Critical', color: '#7f1d1d' },
]);

const CELL = 1.5; // m
const STOPS = [
  [0, [34, 197, 94]],
  [0.5, [234, 179, 8]],
  [1, [249, 115, 22]],
  [2, [220, 38, 38]],
  [4, [127, 29, 29]],
];

/** Colour (0–255) for a density, interpolated between the band colours. */
function rampColor(d, out) {
  let i = 0;
  while (i < STOPS.length - 1 && d > STOPS[i + 1][0]) i++;
  const [d0, c0] = STOPS[i];
  const [d1, c1] = STOPS[Math.min(i + 1, STOPS.length - 1)];
  const u = d1 > d0 ? Math.min(1, Math.max(0, (d - d0) / (d1 - d0))) : 0;
  for (let k = 0; k < 3; k++) out[k] = c0[k] + (c1[k] - c0[k]) * u;
  return out;
}

/** Walkable floors: plan rectangle, floor height and the crowd-model area it belongs to. */
function floors() {
  const out = [];
  const slotArea = { PF1: 'PF1', PF23: 'PF23', PF4: 'PF4' };
  for (const p of PLATS) {
    if (p.ext || !slotArea[p.z]) continue;
    out.push({ area: slotArea[p.z], x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, h: PH + 0.03 });
  }
  for (const f of FOBS) out.push({ area: 'FOB', x0: f.x - 3.5, x1: f.x + 3.5, y0: f.top, y1: f.bot, h: DT + 0.04 });
  for (const [id, x0, y0, x1, y1, kind] of AREAS) {
    if (kind === 'pave' || kind === 'sand') out.push({ area: id.startsWith('HA') ? 'HOLD' : 'HALL', x0, x1, y0, y1, h: kind === 'sand' ? 0.12 : 0.11 });
  }
  for (const b of BLDS) if (b.indoor) out.push({ area: 'HALL', x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, h: 0.07 });
  return out;
}

/**
 * @param {{ groups: Record<string, THREE.Group> }} deps
 */
export function buildHeatMap({ groups }) {
  const root = new THREE.Group();
  root.name = 'heatmap';
  root.visible = false;
  (groups.walk.parent ?? groups.people).add(root);

  const regions = floors().map((f) => {
    const w = f.x1 - f.x0;
    const d = (f.y1 - f.y0) * ZS;
    const nx = Math.max(2, Math.round(w / CELL));
    const ny = Math.max(2, Math.round(d / CELL));
    const data = new Uint8Array(nx * ny * 4);
    const tex = new THREE.DataTexture(data, nx, ny, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((f.x0 + f.x1) / 2, f.h, ((f.y0 + f.y1) / 2) * ZS);
    mesh.renderOrder = 5;
    root.add(mesh);
    return { ...f, mesh, z0: f.y0 * ZS, z1: f.y1 * ZS, nx, ny, counts: new Float32Array(nx * ny), smooth: new Float32Array(nx * ny), data, tex };
  });

  /** Region holding a world point: one of the person's own area first, the smallest otherwise. */
  const regionAt = (x, z, area) => {
    let best = null;
    for (const r of regions) {
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      const better = !best || (r.area === area) > (best.area === area) || ((r.area === area) === (best.area === area) && (r.x1 - r.x0) * (r.z1 - r.z0) < (best.x1 - best.x0) * (best.z1 - best.z0));
      if (better) best = r;
    }
    return best;
  };

  let visible = false;
  let acc = 0;
  /** Latest per-area mean density (persons/m²) shown, for the legend. */
  const summary = {};
  const col = [0, 0, 0];

  /**
   * Recount and recolour (twice a second while shown).
   * @param {number} dt
   * @param {Array<{ eachPerson: (fn: (x: number, z: number, area: string) => void) => void }>} sources
   * @param {Record<string, number> | null} density modelled persons/m² per area (scenario), or null
   */
  let lifted = null;
  const update = (dt, sources, density, camY = 0) => {
    if (!visible) return;
    // From above the colours float just over the passengers' heads, so the crowd does not hide
    // them; at eye level they lie on the floor
    const lift = camY > 14;
    if (lift !== lifted) {
      lifted = lift;
      for (const r of regions) r.mesh.position.y = r.h + (lift ? 1.95 : 0);
    }
    acc += dt;
    if (acc < 0.5) return;
    acc = 0;
    for (const r of regions) r.counts.fill(0);
    const seen = {};
    for (const src of sources) {
      src?.eachPerson((x, z, area) => {
        const r = regionAt(x, z, area);
        if (!r) return;
        const i = Math.min(r.nx - 1, Math.floor(((x - r.x0) / (r.x1 - r.x0)) * r.nx));
        // Texture row 0 is the plane's bottom edge (+z after the flat rotation)
        const j = Math.min(r.ny - 1, Math.floor(((r.z1 - z) / (r.z1 - r.z0)) * r.ny));
        r.counts[j * r.nx + i] += 1;
        seen[r.area] = (seen[r.area] ?? 0) + 1;
      });
    }
    // Scale each area's figures to the scenario's modelled crowd (figures ≈ 1 person otherwise)
    const areaM2 = {};
    for (const r of regions) areaM2[r.area] = (areaM2[r.area] ?? 0) + (r.x1 - r.x0) * (r.z1 - r.z0);
    const scale = {};
    for (const a of Object.keys(areaM2)) {
      scale[a] = density && seen[a] ? (density[a] ?? 0) * areaM2[a] / seen[a] : 1;
      summary[a] = density ? (density[a] ?? 0) : (seen[a] ?? 0) / areaM2[a];
    }
    const cellM2 = CELL * CELL;
    for (const r of regions) {
      const { nx, ny, counts, smooth, data } = r;
      const k = scale[r.area] / cellM2;
      // 3 × 3 smoothing, then colour; empty floor stays clear
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          let s = 0;
          let w = 0;
          for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
              const ii = i + di;
              const jj = j + dj;
              if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
              const wt = di || dj ? 0.6 : 1;
              s += counts[jj * nx + ii] * wt;
              w += wt;
            }
          }
          smooth[j * nx + i] = (s / w) * k;
        }
      }
      for (let c = 0; c < nx * ny; c++) {
        const d = smooth[c];
        rampColor(d, col);
        const o = c * 4;
        data[o] = col[0];
        data[o + 1] = col[1];
        data[o + 2] = col[2];
        data[o + 3] = d < 0.04 ? 0 : Math.round(255 * Math.min(0.82, 0.4 + d * 0.22));
      }
      r.tex.needsUpdate = true;
    }
  };

  const setVisible = (on) => {
    visible = !!on;
    root.visible = visible;
    acc = 1;
  };

  return { update, setVisible, summary };
}
