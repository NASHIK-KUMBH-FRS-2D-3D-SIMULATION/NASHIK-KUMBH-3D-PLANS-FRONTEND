import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FOBS } from '../../../data/fobs.js';
import { PIN, ZM } from '../../../data/zones.js';
import { PLAN } from '../../../domain/plan.js';
import { baseAt, DT, toXZ } from './helpers3d.js';

/**
 * Builds the 19 Google-Maps-style region pins and 5 purple FOB tags in 3D space.
 */
export class PinBuilder {
  /**
   * @param {import('three').Scene} scene
   * @param {(zoneId: string) => void} onSelectZone
   */
  constructor(scene, onSelectZone) {
    /** @type {CSS2DObject[]} */
    this.pins = [];
    this.anchors = [
      ...Object.entries(PIN).map(([z, [x, y]]) => ({ z, x, y })),
      ...FOBS.map((f) => ({ z: f.id, x: f.x, y: (f.top + f.bot) / 2 })),
    ];

    for (const [z, [x, y]] of Object.entries(PIN)) {
      const n = PLAN.regionRows.find((r) => r.zone.id === z)?.n ?? 0;
      const div = document.createElement('div');
      div.className = 'pin3';
      div.title = `${ZM[z].name} · ${n} cameras · click to go there`;
      div.innerHTML = `<svg viewBox="-11 -27 22 28" width="30" height="38"><path d="M0 0 C-3 -6 -9 -9 -9 -15 A9 9 0 1 1 9 -15 C9 -9 3 -6 0 0 Z" fill="${ZM[z].col}" stroke="#fff" stroke-width="1.4"/><circle cx="0" cy="-15" r="6" fill="#fff"/><text x="0" y="-12.6" font-size="${n > 99 ? 6 : 7}" text-anchor="middle" font-weight="800" fill="${ZM[z].col}" font-family="Plus Jakarta Sans,Segoe UI,Arial">${n}</text></svg><span>${ZM[z].name}</span>`;
      div.addEventListener('pointerdown', (e) => e.stopPropagation());
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectZone(z);
      });
      const obj = new CSS2DObject(div);
      const [X, Z] = toXZ(x, y);
      obj.position.set(X, baseAt(x, y) + 12, Z);
      obj.userData.z = z;
      scene.add(obj);
      this.pins.push(obj);
    }

    FOBS.forEach((f, fi) => {
      const n = PLAN.regionRows.find((r) => r.zone.id === f.id)?.n ?? 0;
      const div = document.createElement('div');
      div.className = 'pin3 fob';
      div.title = `${f.id.replace('FOB', 'FOB-')} · ${n} cameras · click to go there`;
      div.innerHTML = `<b>${f.id.replace('FOB', 'FOB-')}</b><span>${f.id.replace('FOB', 'FOB-')} · ${ZM[f.id].sub}</span>`;
      div.addEventListener('pointerdown', (e) => e.stopPropagation());
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectZone(f.id);
      });
      const obj = new CSS2DObject(div);
      const [X, Z] = toXZ(f.x, (f.top + f.bot) / 2);
      obj.position.set(X, DT + 8 + (fi % 2) * 14, Z);
      obj.userData.z = f.id;
      scene.add(obj);
      this.pins.push(obj);
    });
  }

  /**
   * Nearest region ID for Follow mode drop-in marker.
   * @param {import('three').Vector3} v
   * @returns {string | null}
   */
  nearestRegion(v) {
    let best = null;
    let bestDist = 230;
    for (const a of this.anchors) {
      const d = Math.hypot(v.x - a.x, v.z - a.y * 0.4);
      if (d < bestDist) {
        bestDist = d;
        best = a.z;
      }
    }
    return best;
  }

  /**
   * Update pin visibility and drop-in animation during Follow vs normal navigation.
   * @param {string | null} curZone
   * @param {boolean} low
   * @param {boolean} isFollow
   */
  update(curZone, low, isFollow) {
    for (const o of this.pins) {
      const here = o.userData.z === curZone;
      o.element.classList.toggle('on', here);
      if (isFollow) {
        o.element.classList.toggle('pop', here);
        o.visible = here;
      } else {
        o.element.classList.remove('pop');
        o.visible = here || !low;
      }
    }
  }
}
