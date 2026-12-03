/**
 * Compass maths in the survey plan convention: north = Manmad end = world −X,
 * east = PF-4 side = world −Z (south = Devlali end +X, west = station building side +Z).
 */

/**
 * Bearing (0–359°, clockwise from north) of a horizontal view direction.
 * @param {number} fx world X component of the view direction
 * @param {number} fz world Z component of the view direction
 */
export function bearingDeg(fx, fz) {
  return Math.round(((Math.atan2(-fz, -fx) * 180) / Math.PI + 360) % 360) % 360;
}

/**
 * Screen rotation (deg, clockwise +) of a north-pointing needle for a view direction.
 * @param {number} fx
 * @param {number} fz
 */
export function needleDeg(fx, fz) {
  return (Math.atan2(fz, -fx) * 180) / Math.PI;
}
