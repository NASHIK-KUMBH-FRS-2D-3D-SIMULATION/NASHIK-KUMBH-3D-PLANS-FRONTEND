/**
 * Pure camera ID and point assignment functions.
 */

import { STATION_ID } from '../data/station.js';

/** Ends and far side in each station's words (Nashik Road: Devlali end, PF-4 side). */
const NK = STATION_ID === 'nashik';
const UP = NK ? 'Devlali' : 'Mumbai';
const FAR = NK ? 'PF-4 side' : 'far side';
const DIR_LABELS = Object.freeze({
  0: `towards ${UP}`,
  180: 'towards Manmad',
  90: 'towards station side',
  270: `towards ${FAR}`,
  45: `${UP} / station side`,
  135: 'Manmad / station side',
  225: `Manmad / ${FAR}`,
  315: `${UP} / ${FAR}`,
});

/**
 * Human-readable direction label for a bullet camera heading in degrees.
 * @param {number | null | undefined} dir
 * @returns {string}
 */
export function dirName(dir) {
  if (dir == null) return '';
  return DIR_LABELS[dir] || `${dir}°`;
}

/**
 * Short summary of cameras mounted at a point (e.g. "2 bullet + 1 PTZ").
 * @param {{ bullets: number[], domes: number, ptz: number, frs?: number[] }} point
 * @returns {string}
 */
export function camSummary(point) {
  return [
    point.bullets.length ? `${point.bullets.length} bullet` : '',
    point.domes ? `${point.domes} dome` : '',
    point.ptz ? `${point.ptz} PTZ` : '',
    point.frs?.length ? `${point.frs.length} 4K face-recognition` : '',
  ]
    .filter(Boolean)
    .join(' + ');
}

/**
 * Assign deterministic point IDs (`P001`…) and camera IDs (`NK-<ZONE>-<NN><B|D|P|F>`).
 * @param {ReturnType<import('../data/points.js').buildPoints>} rawPoints
 * @returns {{ points: import('../data/types.js').CameraPoint[], cameras: import('../data/types.js').Camera[] }}
 */
export function assignCameras(rawPoints) {
  /** @type {import('../data/types.js').Camera[]} */
  const cameras = [];
  /** @type {Record<string, number>} */
  const zoneSeq = {};

  /** @type {import('../data/types.js').CameraPoint[]} */
  const points = rawPoints.map((raw, index) => {
    const pointId = 'P' + String(index + 1).padStart(3, '0');
    const src = raw.line[0];
    /** @type {import('../data/types.js').Camera[]} */
    const pointCameras = [];

    /**
     * @param {'B'|'D'|'P'|'F'} type
     * @param {number | null} dir
     */
    const addCam = (type, dir) => {
      zoneSeq[raw.zone] = (zoneSeq[raw.zone] || 0) + 1;
      const cam = {
        id: `NK-${raw.zone}-${String(zoneSeq[raw.zone]).padStart(2, '0')}${type}`,
        type,
        dir,
        pointId,
      };
      cameras.push(cam);
      pointCameras.push(cam);
    };

    for (const dir of raw.bullets) addCam('B', dir);
    for (let k = 0; k < raw.domes; k++) addCam('D', null);
    for (let k = 0; k < raw.ptz; k++) addCam('P', null);
    for (const dir of raw.frs ?? []) addCam('F', dir);

    return {
      ...raw,
      id: pointId,
      src,
      cameras: pointCameras,
      jbId: '',
      routeId: '',
    };
  });

  return { points, cameras };
}
