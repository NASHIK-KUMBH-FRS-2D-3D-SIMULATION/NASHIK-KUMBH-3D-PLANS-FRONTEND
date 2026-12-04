/**
 * JSDoc type definitions for the Nashik Road CCTV digital twin data & domain model.
 */

/** @typedef {'PCL'|'STB'|'STN'|'PF1'|'PF23'|'PF4'|'PF4B'|'FOB1'|'FOB2'|'FOB3'|'ENT2'|'ENT1'|'NBLD'|'FOB4'|'EXPK'|'FOB5'|'HOP'|'HA1'|'HA2'|'YD1'|'YD2'|'YD3'|'YD4'|'GDS'|'LCR'} ZoneId */

/** @typedef {{id: ZoneId, name: string, sub: string, col: string, box: [number, number, number, number]}} Zone */

/** @typedef {{B?: number, D?: number, P?: number}} Counts */

/** @typedef {{id: string, zone: ZoneId, text: string, survey: Counts, plan: Counts, reason: string, src: string}} SurveyLine */

/** @typedef {{id: string, type: 'B'|'D'|'P'|'F', dir: number|null, pointId: string}} Camera */

/**
 * @typedef {Object} CameraPoint
 * @property {string} id        P001 …
 * @property {ZoneId} zone
 * @property {string} line      survey line id (S01 … S57)
 * @property {string} src       'S' (survey) | 'A' (added) | 'F' (4K analytics: FRS, left object, crowd — LOA Sch-A 31)
 * @property {number} x
 * @property {number} y
 * @property {string} label
 * @property {number[]} bullets directions in degrees: 0 = towards Devlali, 180 = towards Manmad, 90 = station side, 270 = PF-4 side
 * @property {number} domes
 * @property {number} ptz
 * @property {number[]} frs     4K analytics cameras: the direction each one looks (towards the faces)
 * @property {boolean} pole
 * @property {string} mount
 * @property {string} note
 * @property {Camera[]} cameras
 * @property {string} jbId
 * @property {string} routeId
 */

/** @typedef {{kind: 'lift'|'stair'|'esc'|'framp'|'slope', band?: 'PF4'|'PF3'|'PF2'|'ISL'|'PF1'|'END', side?: -1|1, y0?: number|null, y1?: number|null, length?: number}} Connector */

/** @typedef {{id: 'FOB1'|'FOB2'|'FOB3'|'FOB4'|'FOB5', x: number, top: number, bot: number, ends: [string, string], connectors: Connector[], kind: string, ofc: string}} Fob */

/** @typedef {{id: string, name: string, zones: ZoneId[], lengthM: number, drawnM: number, basis: 'survey'|'estimated'|'assumed', segments: [number, number][][]}} OfcRoute */

/** @typedef {{id: string, zone: ZoneId, x: number, y: number, tap?: {x: number, y: number}, underRoof: boolean, routeId: string, pointIds: string[], cameras: number, cat6M: number, equipment: string}} JunctionBox */

/**
 * @typedef {Object} PlanTotals
 * @property {{B: number, D: number, P: number, F: number, hd: number, n: number}} all
 * @property {{S: {B: number, D: number, P: number, n: number}, A: {B: number, D: number, P: number, n: number}}} bySource
 * @property {{B: number, D: number, P: number, n: number}} surveyTotals
 * @property {number} poles
 * @property {number} jbs
 * @property {{survey: number, estimated: number, total: number}} ofc
 * @property {number} cat6TotalM
 * @property {number} maxCat6RunM
 * @property {boolean} inBudget
 * @property {boolean} surveyCheckOk
 */

export {};
