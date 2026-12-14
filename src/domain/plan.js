import { FOBS } from '../data/fobs.js';
import { CR, OFC, ZROUTE } from '../data/ofc.js';
import { buildPoints } from '../data/points.js';
import { PLATS } from '../data/site.js';
import { shelterSegments } from '../data/structures.js';
import { BUDGET, SV } from '../data/survey.js';
import { ZM, ZONES } from '../data/zones.js';
import { computeBudgetAndSurvey } from './budget.js';
import { computeCablingSummary } from './cabling.js';
import { assignCameras } from './cameras.js';
import { assignJunctionBoxes } from './junctionBoxes.js';
import { computeRegionRows } from './regions.js';

/**
 * Recursively freeze an object graph so derived plan data cannot mutate at runtime.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
}

/**
 * Build the complete deterministic Nashik Road CCTV plan model from ported source data.
 */
export function buildPlan() {
  const rawPoints = buildPoints();
  const { points, cameras } = assignCameras(rawPoints);
  const jbs = assignJunctionBoxes(points, {
    zones: ZONES,
    zroute: ZROUTE,
    fobs: FOBS,
    plats: PLATS,
    segs: shelterSegments(),
  });
  const cabling = computeCablingSummary(points, jbs, OFC);
  const budgetSummary = computeBudgetAndSurvey(points, cameras, SV, BUDGET);
  const regionRows = computeRegionRows(ZONES, points, cameras, jbs, cabling.ofcByZone);

  const pointById = Object.fromEntries(points.map((p) => [p.id, p]));
  const jbById = Object.fromEntries(jbs.map((j) => [j.id, j]));
  const routeById = Object.fromEntries(OFC.map((r) => [r.id, r]));

  return deepFreeze({
    zones: ZONES,
    zoneById: ZM,
    points,
    pointById,
    cameras,
    jbs,
    jbById,
    ofcRoutes: OFC,
    routeById,
    zroute: ZROUTE,
    controlRoom: CR,
    fobs: FOBS,
    surveyLines: SV,
    lineChecks: budgetSummary.lineChecks,
    regionRows,
    totals: {
      all: budgetSummary.all,
      bySource: budgetSummary.bySource,
      surveyTotals: budgetSummary.surveyTotals,
      poles: cabling.poles,
      jbs: jbs.length,
      ofc: cabling.ofcTotals,
      ofcByZone: cabling.ofcByZone,
      cat6TotalM: cabling.cat6TotalM,
      cat6RegionSumM: regionRows.reduce((s, r) => s + r.cat6, 0),
      maxCat6HorizontalM: cabling.maxCat6HorizontalM,
      maxCat6RunM: cabling.maxCat6RunM,
      inBudget: budgetSummary.inBudget,
      surveyCheckOk: budgetSummary.surveyCheckOk,
    },
  });
}

/** Frozen singleton derived plan model. */
export const PLAN = buildPlan();
