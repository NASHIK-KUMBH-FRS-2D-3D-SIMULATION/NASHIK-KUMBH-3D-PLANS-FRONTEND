import CameraControls from 'camera-controls';
import * as THREE from 'three';
import { KY, WORLD } from '../../../data/frame.js';
import { PLATS } from '../../../data/site.js';
import { ZM } from '../../../data/zones.js';
import { PH } from '../builders/helpers3d.js';

CameraControls.install({ THREE });

const EYE = 1.7;

/** Whole station, end to end (parcel area to the far yards), in metres: x along track, z across. */
const OVERVIEW = { x0: -470, x1: 980, z0: 26, z1: 180, h: 12 };

function baseAt(x, y) {
  return PLATS.some((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) ? PH : 0;
}

/**
 * Manages the PerspectiveCamera and camera-controls (orbit, pan, dolly, presets, fly-to-region).
 */
export class CameraManager {
  /** @param {HTMLElement} domElement @param {HTMLElement} container */
  constructor(domElement, container) {
    this.container = container;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.3, 9000);
    this.controls = new CameraControls(this.camera, domElement);
    this.controls.smoothTime = 0.25;
    this.controls.draggingSmoothTime = 0.12;
    // Stop above the horizon so the station always fills the view (no empty sky band)
    this.controls.maxPolarAngle = (64 * Math.PI) / 180;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 3200;
    this.controls.dollySpeed = 1.2;
    this.controls.verticalDragToForward = true;
    this.setDragMode('move');
  }

  /** @param {'move' | 'turn'} mode */
  setDragMode(mode) {
    if (mode === 'turn') {
      this.controls.mouseButtons.left = CameraControls.ACTION.ROTATE;
      this.controls.mouseButtons.right = CameraControls.ACTION.TRUCK;
      this.controls.touches.one = CameraControls.ACTION.TOUCH_ROTATE;
    } else {
      this.controls.mouseButtons.left = CameraControls.ACTION.TRUCK;
      this.controls.mouseButtons.right = CameraControls.ACTION.ROTATE;
      this.controls.touches.one = CameraControls.ACTION.TOUCH_TRUCK;
    }
    this.controls.mouseButtons.middle = CameraControls.ACTION.DOLLY;
    this.controls.touches.two = CameraControls.ACTION.TOUCH_DOLLY_ROTATE;
  }

  /**
   * Fly smoothly (or snap) to a region box or whole station (`z = null`).
   * @param {string | null} zoneId
   * @param {boolean} [instant]
   * @param {'top' | 'ang' | 'eye'} [preset]
   */
  flyToRegion(zoneId, instant = false, preset) {
    const b = zoneId && ZM[zoneId] ? ZM[zoneId].box : WORLD;
    const cx = (b[0] + b[2]) / 2;
    const cz = ((b[1] + b[3]) / 2) * KY;
    const w = b[2] - b[0];
    const d = (b[3] - b[1]) * KY;
    const aspect = (this.container.clientWidth || 1200) / Math.max(1, this.container.clientHeight || 700);
    const th = Math.tan((20 * Math.PI) / 180);
    const dist = zoneId
      ? Math.max(w / (2 * th * aspect), d / (2 * th)) * 1.15 + 25
      : (w / (2 * th * aspect)) * 0.86;

    if (preset === 'eye') {
      const base = baseAt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
      const tx = cx;
      const ty = base + EYE;
      const tz = cz;
      const px = cx - Math.min(60, w * 0.45);
      const py = base + EYE + 0.4;
      const pz = cz + Math.min(25, d * 0.5 + 6);
      this.controls.setLookAt(px, py, pz, tx, ty, tz, !instant);
      return;
    }

    if (!zoneId && !preset) {
      // Whole station: angled view, at the closest distance that keeps every end of the station
      // on screen, so it runs edge to edge whatever the window shape
      const pol = (56 * Math.PI) / 180;
      const az = (-40 * Math.PI) / 180;
      const dir = new THREE.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az));
      const o = OVERVIEW;
      const target = new THREE.Vector3((o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2);
      const probe = new THREE.PerspectiveCamera(this.camera.fov, aspect, 1, 20000);
      const corners = [];
      for (const x of [o.x0, o.x1]) for (const z of [o.z0, o.z1]) for (const y of [0, o.h]) corners.push(new THREE.Vector3(x, y, z));
      const fits = (dist) => {
        probe.position.copy(target).addScaledVector(dir, dist);
        probe.lookAt(target);
        probe.updateMatrixWorld();
        return corners.every((c) => {
          const v = c.clone().project(probe);
          return Math.abs(v.x) <= 0.98 && Math.abs(v.y) <= 0.86;
        });
      };
      let lo = 100;
      let hi = 6000;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid;
        else lo = mid;
      }
      const p = target.clone().addScaledVector(dir, hi);
      this.controls.setLookAt(p.x, p.y, p.z, target.x, target.y, target.z, !instant);
      return;
    }

    const polDeg = preset === 'top' ? 3 : preset === 'ang' ? 58 : zoneId ? 50 : 54;
    const pol = (polDeg * Math.PI) / 180;
    const ty = zoneId ? 3 : 0;
    const px = cx;
    const py = ty + dist * Math.cos(pol);
    const pz = cz + dist * Math.sin(pol);
    this.controls.setLookAt(px, py, pz, cx, ty, cz, !instant);
  }

  /** @param {number} factor */
  dollyFactor(factor) {
    const curDist = this.controls.distance;
    const nextDist = Math.max(4, Math.min(3200, curDist * factor));
    this.controls.dollyTo(nextDist, true);
  }

  /** @param {number} dAzimuth @param {number} dPolar */
  turn(dAzimuth, dPolar) {
    this.controls.rotate(dAzimuth, dPolar, false);
  }

  /** @param {number} dx @param {number} dz */
  pan(dx, dz) {
    const scale = Math.max(2, this.controls.distance * 0.06);
    this.controls.truck(dx * scale, -dz * scale, false);
  }

  /** Reset azimuth to standard Manmad-left / Devlali-right orientation. */
  standard() {
    this.controls.rotateAzimuthTo(0, true);
  }

  /** @param {[number, number, number]} targetPos */
  focusPoint(targetPos) {
    const pos = this.camera.position;
    const tgt = this.controls.getTarget(new THREE.Vector3());
    const off = pos.clone().sub(tgt);
    if (off.length() > 160) off.setLength(120);
    const [tx, , tz] = targetPos;
    this.controls.setLookAt(tx + off.x, off.y, tz + off.z, tx, targetPos[3] || 0, tz, true);
  }

  update(dt) {
    this.controls.update(dt);
  }

  dispose() {
    this.controls.dispose();
  }
}
