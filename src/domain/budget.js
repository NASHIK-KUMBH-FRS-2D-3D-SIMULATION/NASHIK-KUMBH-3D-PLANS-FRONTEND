/**
 * Budget, survey-line verification, and camera count breakdown.
 */

/**
 * Count cameras by type.
 * @param {readonly import('../data/types.js').Camera[]} cameras
 */
function countTypes(cameras) {
  let B = 0;
  let D = 0;
  let P = 0;
  let F = 0;
  for (const c of cameras) {
    if (c.type === 'B') B++;
    else if (c.type === 'D') D++;
    else if (c.type === 'P') P++;
    else if (c.type === 'F') F++;
  }
  // hd: the Full HD survey cameras (Sch-A 1–3); F: 4K UHD analytics cameras (Sch-A 31)
  return { B, D, P, F, hd: B + D + P, n: B + D + P + F };
}

/**
 * Verify every line's drawn counts against its plan counts and check the station's Full HD range
 * (the budget is for the Full HD survey cameras; the 4K analytics cameras are LOA Sch-A 31).
 * @param {readonly import('../data/types.js').CameraPoint[]} points
 * @param {readonly import('../data/types.js').Camera[]} cameras
 * @param {readonly import('../data/types.js').SurveyLine[]} surveyLines
 * @param {readonly [number, number]} budget
 */
export function computeBudgetAndSurvey(points, cameras, surveyLines, budget) {
  const pointSrc = new Map(points.map((p) => [p.id, p.src]));
  const pointById = new Map(points.map((p) => [p.id, p]));
  /** A camera's line: the point's line, or the line its type is listed under on that pole. */
  const lineOf = (c) => {
    const p = pointById.get(c.pointId);
    return p?.typeLine?.[c.type] ?? p?.line;
  };

  const all = countTypes(cameras);
  const bySource = {
    S: countTypes(cameras.filter((c) => pointSrc.get(c.pointId) === 'S')),
    A: countTypes(cameras.filter((c) => pointSrc.get(c.pointId) === 'A')),
    F: countTypes(cameras.filter((c) => pointSrc.get(c.pointId) === 'F')),
  };

  const surveyTotals = { B: 0, D: 0, P: 0, n: 0 };
  const lineChecks = surveyLines.map((line) => {
    surveyTotals.B += line.survey.B || 0;
    surveyTotals.D += line.survey.D || 0;
    surveyTotals.P += line.survey.P || 0;

    const lineCams = cameras.filter((c) => lineOf(c) === line.id);
    const got = countTypes(lineCams);
    const ok =
      (line.plan.B || 0) === got.B &&
      (line.plan.D || 0) === got.D &&
      (line.plan.P || 0) === got.P &&
      (line.plan.F ?? got.F) === got.F;

    return {
      id: line.id,
      plan: line.plan,
      got: { B: got.B, D: got.D, P: got.P, F: got.F },
      ok,
    };
  });
  surveyTotals.n = surveyTotals.B + surveyTotals.D + surveyTotals.P;

  const surveyCheckOk = lineChecks.every((c) => c.ok);
  const inBudget = all.hd >= budget[0] && all.hd <= budget[1];

  return {
    all,
    bySource,
    surveyTotals,
    lineChecks,
    surveyCheckOk,
    inBudget,
  };
}
