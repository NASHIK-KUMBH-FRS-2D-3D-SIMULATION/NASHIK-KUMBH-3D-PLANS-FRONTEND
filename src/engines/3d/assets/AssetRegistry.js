/**
 * Registry mapping logical asset IDs to future GLB / IFC models with scale, pivot, LOD,
 * source/licence metadata, and procedural fallback flags.
 */

/**
 * @typedef {Object} AssetEntry
 * @property {string} id
 * @property {string} url
 * @property {number} scale
 * @property {[number, number, number]} pivot
 * @property {{ high: number, medium?: number, low?: number }} lodDistances
 * @property {string} source
 * @property {string} license
 * @property {boolean} fallbackProcedural
 */

/** @type {Record<string, AssetEntry>} */
export const ASSET_REGISTRY = Object.freeze({
  bullet_camera: Object.freeze({
    id: 'bullet_camera',
    url: '/models/bullet_camera.glb',
    scale: 1,
    pivot: [0, 0, 0],
    lodDistances: { high: 60, medium: 180, low: 320 },
    source: 'Internal Blender procedural / future OEM GLB',
    license: 'Project Internal',
    fallbackProcedural: true,
  }),
  dome_camera: Object.freeze({
    id: 'dome_camera',
    url: '/models/dome_camera.glb',
    scale: 1,
    pivot: [0, 0, 0],
    lodDistances: { high: 60, medium: 180, low: 320 },
    source: 'Internal Blender procedural / future OEM GLB',
    license: 'Project Internal',
    fallbackProcedural: true,
  }),
  ptz_camera: Object.freeze({
    id: 'ptz_camera',
    url: '/models/ptz_camera.glb',
    scale: 1,
    pivot: [0, 0, 0],
    lodDistances: { high: 80, medium: 220, low: 360 },
    source: 'Internal Blender procedural / future OEM GLB',
    license: 'Project Internal',
    fallbackProcedural: true,
  }),
  junction_box_9u: Object.freeze({
    id: 'junction_box_9u',
    url: '/models/junction_box_9u.glb',
    scale: 1,
    pivot: [0, 0, 0],
    lodDistances: { high: 80, medium: 220, low: 360 },
    source: 'Internal Blender procedural / future OEM GLB',
    license: 'Project Internal',
    fallbackProcedural: true,
  }),
});

/**
 * Look up an asset descriptor by ID.
 * @param {string} id
 * @returns {AssetEntry | null}
 */
export function getAssetEntry(id) {
  return ASSET_REGISTRY[id] || null;
}
