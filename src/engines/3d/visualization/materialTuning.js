import * as THREE from 'three';

/**
 * Outdoor material calibration: how the station's surfaces answer real sunlight and sky
 * reflections. Each kind is recognised from what the material already is (its photographed relief
 * set, or its metal / glass settings), never from its colour alone, and only these numbers change;
 * colours (bar a slight toning-down of the blue roof sheets), textures and the material objects
 * themselves stay, so selection, highlighting and picking work as before. `restore()` puts every
 * value back exactly.
 *
 *   painted metal roof sheets (blue canopies, FOB cladding): metalness 0.3, roughness 0.42, sky
 *     reflection 1.1, blue toned very slightly towards painted corrugated metal. (Paint over steel
 *     reflects like paint: at the 0.55 first tried, the sheets mirrored the bright sky and lost
 *     their blue under AgX tone mapping, looking pale cyan from the air and at eye level.)
 *   concrete, paving, roads, ballast, plaster: metalness 0, roughness 0.85–0.95 (no plastic shine)
 *   steel rails, gantries, frames (metalness ≥ 0.6): metalness 0.85, roughness 0.3
 *   glass (see-through or dark, very smooth): roughness 0.08, metalness 0.1, sky reflection 1.5
 */

/** Relief sets (public/textures/pbr) by kind. */
const ROOF_SETS = new Set(['box_profile_metal_sheet', 'corrugated_iron_02']);
const MINERAL_SETS = new Set(['concrete_floor_02', 'asphalt_02', 'gravel_floor_02', 'interlocking_concrete_pavers', 'white_plaster_rough_02']);

/** Blue roof sheets: share of a step towards painted-metal grey. */
const ROOF_TONE = 0.06;
const GREY = new THREE.Color(0x8d99a6);

/**
 * What kind of surface a material is, or null to leave it alone.
 * @param {THREE.Material} m
 * @param {(m: THREE.MeshStandardMaterial) => string | null} reliefOf name of the material's relief set
 * @returns {'roof' | 'mineral' | 'steel' | 'glass' | null}
 */
export function surfaceKind(m, reliefOf) {
  if (!m?.isMeshStandardMaterial || m.name === 'outdoor-earth') return null;
  const set = m.map ? reliefOf(m) : null;
  if (set && ROOF_SETS.has(set)) return 'roof';
  if (set && MINERAL_SETS.has(set)) return 'mineral';
  const glassy = m.roughness <= 0.15 && ((m.transparent && m.opacity < 0.9) || m.transmission > 0 || (m.metalness >= 0.2 && m.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.2));
  if (glassy) return 'glass';
  if (m.metalness >= 0.6 && !m.map) return 'steel';
  return null;
}

/** The calibrated values for a kind (and the colour to use, for roofs). */
function target(kind, m) {
  switch (kind) {
    case 'roof':
      return { metalness: 0.3, roughness: 0.42, envMapIntensity: 1.1, color: m.color.clone().lerp(GREY, ROOF_TONE) };
    case 'mineral':
      return { metalness: 0, roughness: THREE.MathUtils.clamp(m.roughness, 0.85, 0.95) };
    case 'steel':
      return { metalness: 0.85, roughness: 0.3 };
    case 'glass':
      return { metalness: 0.1, roughness: 0.08, envMapIntensity: 1.5 };
    default:
      return null;
  }
}

export class MaterialTuning {
  /** @param {(m: THREE.MeshStandardMaterial) => string | null} reliefOf */
  constructor(reliefOf) {
    this.reliefOf = reliefOf;
    /** Original values of every tuned material. @type {Map<THREE.MeshStandardMaterial, Record<string, any>>} */
    this.saved = new Map();
    this.on = false;
    /** Count by kind, for checking. @type {Record<string, number>} */
    this.counts = {};
  }

  /**
   * Calibrate every material under `root` (again safe: already tuned materials are skipped).
   * @param {THREE.Object3D} root
   */
  apply(root) {
    this.on = true;
    root.traverse((o) => {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m || this.saved.has(m)) continue;
        const kind = surfaceKind(m, this.reliefOf);
        const t = kind && target(kind, m);
        if (!t) continue;
        this.saved.set(m, { metalness: m.metalness, roughness: m.roughness, envMapIntensity: m.envMapIntensity, color: m.color.clone() });
        m.metalness = t.metalness;
        m.roughness = t.roughness;
        if (t.envMapIntensity != null) m.envMapIntensity = t.envMapIntensity;
        if (t.color) m.color.copy(t.color);
        this.counts[kind] = (this.counts[kind] ?? 0) + 1;
      }
    });
  }

  /** Put every tuned material back as it was. */
  restore() {
    for (const [m, v] of this.saved) {
      m.metalness = v.metalness;
      m.roughness = v.roughness;
      m.envMapIntensity = v.envMapIntensity;
      m.color.copy(v.color);
    }
    this.saved.clear();
    this.counts = {};
    this.on = false;
  }
}
