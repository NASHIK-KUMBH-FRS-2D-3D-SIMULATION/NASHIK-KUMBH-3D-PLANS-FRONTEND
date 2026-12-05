/**
 * Platform edges shared by the 3D model and the crowd simulation.
 *
 * TRACK_FACES: which long faces of each platform slot adjoin a running line (plan y of the face).
 * SAFETY_LINE_M: the yellow line along every track face, 1.8 m from the platform edge
 * (IRWM-26 413(3)(d)(v)) — VERIFIED. Nobody should stand between it and the edge.
 */
export const TRACK_FACES = Object.freeze({ PF4: ['y1'], PF23: ['y0', 'y1'], PF1: ['y0'] });
export const SAFETY_LINE_M = 1.8;
