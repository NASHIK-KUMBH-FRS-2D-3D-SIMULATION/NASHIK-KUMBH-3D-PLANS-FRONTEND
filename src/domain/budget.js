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
  for (const c of cameras) {
    if (c.type === 'B') B++;
    else if (c.type === 'D') D++;
    else if (c.type === 'P') P++;
  }
  return { B, D, P, n: B + D + P };
}

/**
 * Verify every survey line's drawn counts against its plan counts and check the 347–350 budget.
 * @param {readonly import('../data/types.js').CameraPoint[]} points
 * @param {readonly import('../data/types.js').Camera[]} cameras
 * @param {readonly import('../data/types.js').SurveyLine[]} surveyLines
 * @param {readonly [number, number]} budget
 */
export function computeBudgetAndSurvey(points, cameras, surveyLines, budget) {
  const pointSrc = new Map(points.map((p) => [p.id, p.src]));
  const pointLine = new Map(points.map((p) => [p.id, p.line]));

  const all = countTypes(cameras);
  const bySource = {
    S: countTypes(cameras.filter((c) => pointSrc.get(c.pointId) === 'S')),
    A: countTypes(cameras.filter((c) => pointSrc.get(c.pointId) === 'A')),
  };

  const surveyTotals = { B: 0, D: 0, P: 0, n: 0 };
  const lineChecks = surveyLines.map((line) => {
    surveyTotals.B += line.survey.B || 0;
    surveyTotals.D += line.survey.D || 0;
    surveyTotals.P += line.survey.P || 0;

    const lineCams = cameras.filter((c) => pointLine.get(c.pointId) === line.id);
    const got = countTypes(lineCams);
    const ok =
      (line.plan.B || 0) === got.B &&
      (line.plan.D || 0) === got.D &&
      (line.plan.P || 0) === got.P;

    return {
      id: line.id,
      plan: line.plan,
      got: { B: got.B, D: got.D, P: got.P },
      ok,
    };
  });
  surveyTotals.n = surveyTotals.B + surveyTotals.D + surveyTotals.P;

  const surveyCheckOk = lineChecks.every((c) => c.ok);
  const inBudget = all.n >= budget[0] && all.n <= budget[1];

  return {
    all,
    bySource,
    surveyTotals,
    lineChecks,
    surveyCheckOk,
    inBudget,
  };
}
