/**
 * Shared placement for a station's railway line diagram (Devlali, Odha, Kasbe Sukene): the same
 * method as Nasik Road's (data/stations/nashik/railPlan.js), made from a station's own tables.
 *
 * The railway's line diagrams are SCHEMATICS, NOT TO SCALE. The CCTV plan stays in true chainage
 * (plan x = metres along the line, + towards Mumbai / CSMT; plan y = 0.4 m units, + towards the
 * station building). It is placed on the drawing by matching what each item belongs to — the same
 * platform, FOB, building, area and end — between reference points read off the drawing:
 *
 * - along the line, one table per band across the line (each platform is drawn with its own ends),
 *   blended between the bands;
 * - across the line, one table (platform edges, tracks, the station building, the road);
 * - areas the railway draws in their own place and shape (the holding areas): everything of that
 *   region is placed inside the area as drawn.
 *
 * Between two reference points the placement is linear; beyond the ends it carries the end slope on.
 */

/** Linear interpolation in a sorted [[from, to], …] table, carrying the end slopes on beyond it. */
export function lerpTable(tab, v) {
  let i = 0;
  if (v >= tab[tab.length - 1][0]) i = tab.length - 2;
  else if (v > tab[0][0]) while (i < tab.length - 2 && v > tab[i + 1][0]) i++;
  const [a0, b0] = tab[i];
  const [a1, b1] = tab[i + 1];
  return b0 + ((b1 - b0) * (v - a0)) / (a1 - a0);
}

/** A table sorted by its first column, frozen. */
export const sorted = (rows) => Object.freeze([...rows].sort((a, b) => a[0] - b[0]).map((r) => Object.freeze([...r])));

/**
 * The placement functions for one drawing.
 * @param {{
 *   bands: ReadonlyArray<{ id: string, y: readonly [number, number], x: ReadonlyArray<readonly [number, number]> }>,
 *   y: ReadonlyArray<readonly [number, number]>,
 *   areas?: Record<string, { plan: readonly number[], rail: readonly number[] }>,
 *   zoneY?: Record<string, ReadonlyArray<readonly [number, number]>>,
 * }} def bands: plan-y range each along-the-line table applies to (bottom band first), blended in the
 *   gaps between them; y: plan y → drawing y; areas: plan box → drawing box, by region; zoneY: a
 *   region's own plan y → drawing y (e.g. approaches kept clear of the drawing's end labels).
 */
export function makeRail(def) {
  const bands = [...def.bands].sort((a, b) => a.y[0] - b.y[0]);
  const areas = def.areas ?? {};
  const zoneY = def.zoneY ?? {};

  /** Drawing x for plan (x, y): the band tables, blended between the bands. */
  function railX(x, y) {
    if (y <= bands[0].y[1]) return lerpTable(bands[0].x, x);
    for (let i = 1; i < bands.length; i++) {
      const lo = bands[i - 1];
      const hi = bands[i];
      if (y < hi.y[0]) {
        const a = lerpTable(lo.x, x);
        const b = lerpTable(hi.x, x);
        return a + ((b - a) * (y - lo.y[1])) / (hi.y[0] - lo.y[1]);
      }
      if (y <= hi.y[1] || i === bands.length - 1) return lerpTable(hi.x, x);
    }
    return lerpTable(bands[bands.length - 1].x, x);
  }

  /**
   * Place a plan point on the railway's drawing.
   * @param {number} x plan x (m, + towards Mumbai / CSMT)
   * @param {number} y plan y (0.4 m units, + towards the station building)
   * @param {string | null} [zone] the plan region the item belongs to (areas drawn in their own place)
   * @returns {[number, number]}
   */
  function toRail(x, y, zone = null) {
    const fit = zone ? areas[zone] : null;
    if (fit) {
      const [px0, py0, px1, py1] = fit.plan;
      const [rx0, ry0, rx1, ry1] = fit.rail;
      const u = Math.min(1, Math.max(0, (x - px0) / (px1 - px0)));
      const v = Math.min(1, Math.max(0, (y - py0) / (py1 - py0)));
      return [rx0 + (rx1 - rx0) * u, ry0 + (ry1 - ry0) * v];
    }
    return [railX(x, y), lerpTable((zone && zoneY[zone]) || def.y, y)];
  }

  /**
   * Place a plan polyline on the drawing, following the drawing's bends (long runs are divided into
   * ≈ 2 m steps first, so a cable keeps to its platform or road on the drawing).
   */
  function railPolyline(pts, zone = null) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay) * 0.4) / 2));
      for (let k = 0; k < n; k++) out.push(toRail(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, zone));
    }
    if (pts.length) out.push(toRail(pts[pts.length - 1][0], pts[pts.length - 1][1], zone));
    return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.05 || i === out.length - 1);
  }

  /**
   * Camera heading on the drawing (degrees, SVG convention: 0 = right, 90 = down). The drawings have
   * the CSMT end on the left and the station building at the top: the plan turned round, so a plan
   * heading turns by 180°.
   */
  const railHeading = (dir) => (dir + 180) % 360;

  return { toRail, railPolyline, railHeading };
}

/** The caution note for a station's railway-plan view and export: plain words, about this place. */
export const cautionFor = (station) =>
  Object.freeze({
    title: 'Caution',
    lines: Object.freeze([
      `Quantities and positions are as per the site survey and the CCTV plan. They may vary with the actual ground conditions at ${station} station: final pole positions, cable routes and road / track crossings, existing services, obstructions and the railway’s approvals.`,
      'The base is the railway’s line diagram, which is not to scale: CCTV items are shown at their place (platform, FOB, building, area), not at measured distances. Confirm every position at the joint site survey before execution.',
    ]),
  });
