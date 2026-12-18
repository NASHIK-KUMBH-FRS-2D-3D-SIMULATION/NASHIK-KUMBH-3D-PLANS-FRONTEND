import CameraControls from 'camera-controls';
import * as THREE from 'three';
import { KY, WORLD } from '../../../data/frame.js';
import { AREAS, BLDS, PLATS } from '../../../data/site.js';
import { STATION_ID } from '../../../data/station.js';
import { ZM } from '../../../data/zones.js';
import { PH } from '../builders/helpers3d.js';

CameraControls.install({ THREE });

const EYE = 1.7;

/**
 * Whole station, end to end and side to side, in metres: x along track, z across. Nashik Road: parcel
 * area to the far yards, PF-4 back-side road to the bus stand across Station Road. The other stations:
 * their platforms, buildings and areas (forecourts, parking, holding area) with a margin, so the view
 * opens on the station itself and not on kilometres of approach track.
 */
const OVERVIEW = (() => {
  if (STATION_ID === 'nashik') return { x0: -470, x1: 980, z0: -10, z1: 197, h: 12 };
  const boxes = [...PLATS.map((p) => [p.x0, p.y0, p.x1, p.y1]), ...BLDS.map((b) => [b.x0, b.y0, b.x1, b.y1]), ...AREAS.map((a) => [a[1], a[2], a[3], a[4]])];
  const x0 = Math.min(...boxes.map((q) => q[0])) - 40;
  const x1 = Math.max(...boxes.map((q) => q[2])) + 40;
  return { x0, x1, z0: Math.min(...boxes.map((q) => q[1])) * KY - 10, z1: Math.max(...boxes.map((q) => q[3])) * KY + 10, h: 12 };
})();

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
    // Tilt up to just short of level: the sky can be brought into view over the station
    this.controls.maxPolarAngle = (84 * Math.PI) / 180;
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
   * @param {number[]} [box] plan box to frame instead of the region's own
   */
  flyToRegion(zoneId, instant = false, preset, box) {
    const b = box ?? (zoneId && ZM[zoneId] ? ZM[zoneId].box : WORLD);
    const zoned = !!(box || (zoneId && ZM[zoneId]));
    const cx = (b[0] + b[2]) / 2;
    const cz = ((b[1] + b[3]) / 2) * KY;
    const w = b[2] - b[0];
    const d = (b[3] - b[1]) * KY;
    const aspect = (this.container.clientWidth || 1200) / Math.max(1, this.container.clientHeight || 700);
    const th = Math.tan((20 * Math.PI) / 180);
    const dist = zoned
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

    if (zoned && !preset && w > 2.5 * d) {
      // Long regions (platforms, several side by side) read best in a three-quarter view down
      // their length, from above the Manmad end on the road side
      this.controls.setLookAt(cx - 0.42 * w, 3 + 0.34 * w, cz + 0.42 * w + d / 2, cx + 0.06 * w, 3, cz, !instant);
      return;
    }

    if ((box || !zoned) && !preset) {
      // Whole station (or several regions together): try a range of viewing angles; for each, find the closest distance that
      // keeps every end of the station on screen, and keep the angle whose view the station fills
      // most (largest projected footprint). Wide windows get a flatter, side-on view; narrow ones a
      // more diagonal one — the station runs edge to edge either way.
      const o = box ? { x0: b[0], x1: b[2], z0: b[1] * KY, z1: b[3] * KY, h: 12 } : OVERVIEW;
      const target = new THREE.Vector3((o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2);
      const probe = new THREE.PerspectiveCamera(this.camera.fov, aspect, 1, 20000);
      const corners = [];
      for (const x of [o.x0, o.x1]) for (const z of [o.z0, o.z1]) for (const y of [0, o.h]) corners.push(new THREE.Vector3(x, y, z));
      const ground = [
        new THREE.Vector3(o.x0, 0, o.z0),
        new THREE.Vector3(o.x1, 0, o.z0),
        new THREE.Vector3(o.x1, 0, o.z1),
        new THREE.Vector3(o.x0, 0, o.z1),
      ];
      const place = (dir, dist) => {
        probe.position.copy(target).addScaledVector(dir, dist);
        probe.lookAt(target);
        probe.updateMatrixWorld();
      };
      // Room at the top of the screen for the region pins
      const fits = (dir, dist) => {
        place(dir, dist);
        return corners.every((c) => {
          const v = c.clone().project(probe);
          return Math.abs(v.x) <= 0.985 && v.y <= 0.8 && v.y >= -0.94;
        });
      };
      let best = null;
      // Low three-quarter angles only (10°–12° below level with the 40° lens): the horizon then
      // sits about three-quarters up the screen, so a calm band of sky shows over the town
      for (let polDeg = 78; polDeg <= 80; polDeg += 1) {
        for (let azDeg = -50; azDeg <= 10; azDeg += 5) {
          const pol = (polDeg * Math.PI) / 180;
          const az = (azDeg * Math.PI) / 180;
          const dir = new THREE.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az));
          let lo = 100;
          let hi = 6000;
          for (let i = 0; i < 22; i++) {
            const mid = (lo + hi) / 2;
            if (fits(dir, mid)) hi = mid;
            else lo = mid;
          }
          place(dir, hi);
          const q = ground.map((c) => c.clone().project(probe));
          let area = 0;
          for (let i = 0; i < 4; i++) area += q[i].x * q[(i + 1) % 4].y - q[(i + 1) % 4].x * q[i].y;
          area = Math.abs(area) / 2;
          if (!best || area > best.area) best = { area, dir, dist: hi };
        }
      }
      const p = target.clone().addScaledVector(best.dir, best.dist);
      this.controls.setLookAt(p.x, p.y, p.z, target.x, target.y, target.z, !instant);
      return;
    }

    const polDeg = preset === 'top' ? 3 : preset === 'ang' ? 58 : zoned ? 50 : 54;
    const pol = (polDeg * Math.PI) / 180;
    const ty = zoned ? 3 : 0;
    const px = cx;
    const py = ty + dist * Math.cos(pol);
    const pz = cz + dist * Math.sin(pol);
    this.controls.setLookAt(px, py, pz, cx, ty, cz, !instant);
  }

  /**
   * Fly to several regions framed together (one region or none: as `flyToRegion`).
   * @param {string[]} zoneIds
   */
  flyToRegions(zoneIds) {
    const boxes = zoneIds.filter((z) => ZM[z]).map((z) => ZM[z].box);
    if (boxes.length < 2) return this.flyToRegion(zoneIds.find((z) => ZM[z]) ?? null);
    const box = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i])));
    return this.flyToRegion(null, false, undefined, box);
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
