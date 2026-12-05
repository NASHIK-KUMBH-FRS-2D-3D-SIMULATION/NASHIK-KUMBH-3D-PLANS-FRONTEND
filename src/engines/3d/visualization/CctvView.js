import * as THREE from 'three';
import { getCameraOpticalProfile } from '../../../domain/cameraSpecs.js';
import { PLAN } from '../../../domain/plan.js';

/**
 * CCTV view (tender Ch. IV items 6 and 8: "single pane orchestration of all CCTV camera feeds in
 * 2D/3D modelling", "real-time simulation … in addition to the CCTV feed"): what a camera sees,
 * rendered from the digital twin at the camera's own mounting point, pan and lens — with the
 * simulated crowd moving in it. SIMULATED VIEW: in the real system this panel shows the camera's
 * live video from the VMS.
 *
 * Fixed cameras (bullet, 4K) look the way they are panned; domes and PTZs sweep round slowly (a
 * PTZ tour). Planning overlays (coverage, heat map, flow arrows, markers) and the camera's own
 * housing are hidden in the view.
 */

export const CCTV_W = 480;
export const CCTV_H = 270;
/** Nearest distance the view shows (m). */
const NEAR_M = 4.5;
/** Overlays a real camera would not see. */
const OVERLAYS = ['heatmap', 'flow-layer', 'safety-edges', 'incident-marks', 'evac-routes', 'ai-marks'];

/**
 * @param {{ renderer: THREE.WebGLRenderer, scene: THREE.Scene, groups: Record<string, THREE.Group>, ptPos: Map<string, number[]> }} deps
 */
export function buildCctvView({ renderer, scene, groups, ptPos }) {
  const rt = new THREE.WebGLRenderTarget(CCTV_W, CCTV_H);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  // Near plane a few metres out: the mount's own bracket, pole, columns and boards right next to the
  // lens are left out (the model places them approximately), so the view shows the scene beyond
  const cam = new THREE.PerspectiveCamera(50, CCTV_W / CCTV_H, NEAR_M, 3000);
  const buf = new Uint8Array(CCTV_W * CCTV_H * 4);
  const img = typeof ImageData !== 'undefined' ? new ImageData(CCTV_W, CCTV_H) : null;
  const target = new THREE.Vector3();

  /**
   * Point the view camera as the CCTV camera points.
   * @returns {{ id: string, type: string, sweeping: boolean } | null}
   */
  const aim = (pointId, camId, t) => {
    const p = PLAN.pointById[pointId];
    const at = ptPos.get(pointId);
    const c = p?.cameras.find((q) => q.id === camId) ?? p?.cameras[0];
    if (!p || !at || !c) return null;
    const [X, h, Z, base] = at;
    const prof = getCameraOpticalProfile(c.type, p.zone);
    const sweeping = c.type === 'D' || c.type === 'P' || c.dir == null;
    // Plan direction (degrees) → world: x along cos, z along sin
    const dirDeg = sweeping ? (t * 9) % 360 : c.dir;
    const a = (dirDeg * Math.PI) / 180;
    const fx = Math.cos(a);
    const fz = Math.sin(a);
    // Faces at ~12 m for 4K cameras; the ground some way out for the rest
    const dist = c.type === 'F' ? 12 : sweeping ? 22 : Math.min(45, Math.max(12, prof.rangeM * 0.4));
    const lookY = c.type === 'F' ? base + 1.6 : base + 0.5;
    cam.position.set(X + fx * 0.6, h - 0.15, Z + fz * 0.6);
    target.set(X + fx * dist, lookY, Z + fz * dist);
    cam.lookAt(target);
    const hfov = sweeping ? 75 : Math.max(20, Math.min(100, prof.instantHfovDeg));
    cam.fov = (2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / cam.aspect) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    return { id: c.id, type: c.type, sweeping };
  };

  /**
   * Render one frame of the camera's view into a 2D canvas.
   * @param {string} pointId
   * @param {string} camId
   * @param {HTMLCanvasElement} canvas
   * @param {number} t seconds (for the PTZ sweep)
   */
  const render = (pointId, camId, canvas, t) => {
    const info = aim(pointId, camId, t);
    const ctx = canvas?.getContext('2d');
    if (!info || !ctx || !img) return info;
    const hidden = [];
    for (const name of OVERLAYS) {
      const o = scene.getObjectByName(name);
      if (o?.visible) {
        o.visible = false;
        hidden.push(o);
      }
    }
    // Coverage cones, the selected camera's coverage highlight, and the camera housings
    for (const g of [groups.fov, groups.mark, groups.cam]) {
      if (g.visible) {
        g.visible = false;
        hidden.push(g);
      }
    }
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    for (const o of hidden) o.visible = true;
    renderer.readRenderTargetPixels(rt, 0, 0, CCTV_W, CCTV_H, buf);
    // WebGL rows run bottom-up; the canvas top-down
    const row = CCTV_W * 4;
    for (let y = 0; y < CCTV_H; y++) img.data.set(buf.subarray((CCTV_H - 1 - y) * row, (CCTV_H - y) * row), y * row);
    if (canvas.width !== CCTV_W) canvas.width = CCTV_W;
    if (canvas.height !== CCTV_H) canvas.height = CCTV_H;
    ctx.putImageData(img, 0, 0);
    return info;
  };

  const dispose = () => rt.dispose();
  return { render, dispose };
}
