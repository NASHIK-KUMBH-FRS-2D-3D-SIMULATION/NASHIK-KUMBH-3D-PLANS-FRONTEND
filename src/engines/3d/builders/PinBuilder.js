import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FOBS } from '../../../data/fobs.js';
import { PIN, ZM } from '../../../data/zones.js';
import { PLAN } from '../../../domain/plan.js';
import { baseAt, DT, toXZ } from './helpers3d.js';

const FONT = 'Plus Jakarta Sans,Segoe UI,Arial,sans-serif';
const FOB_COL = '#7c3aed';

/**
 * Google-Maps-style droplet: a round head flowing in smooth curves to the point that marks the
 * spot, in the region's dashboard colour with a white edge, and a white disc carrying the camera
 * count in the region colour. A soft shadow sits under the point; an accent outline shows when
 * the region is selected. Vector, so it stays crisp at any screen density.
 */
const DROP =
  'M16 42.2c-1.15-5.05-3.95-9.05-6.85-12.7C6.25 25.85 3.6 22.45 3.6 16.6a12.4 12.4 0 0 1 24.8 0' +
  'c0 5.85-2.65 9.25-5.55 12.9-2.9 3.65-5.7 7.65-6.85 12.7z';
const regionMarker = (col, n) =>
  `<svg class="pin3-mk" viewBox="0 0 32 46" width="32" height="46" aria-hidden="true">` +
  `<ellipse cx="16" cy="43" rx="4.6" ry="1.5" fill="rgba(15,23,42,0.25)"/>` +
  `<path class="pin3-halo" d="${DROP}" fill="none" stroke-linejoin="round"/>` +
  `<path d="${DROP}" fill="${col}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>` +
  `<circle cx="16" cy="16.4" r="7.8" fill="#fff"/>` +
  `<text x="16" y="16.4" dy="0.36em" text-anchor="middle" font-size="${n > 99 ? 8 : 9.6}" font-weight="800" fill="${col}" font-family="${FONT}">${n}</text></svg>`;

/** Dashboard-style name card beside a marker: colour dot, name, camera count. */
const card = (col, name, n) => `<span class="pin3-lb"><i style="background:${col}"></i>${name}<em>${n} cams</em></span>`;

/**
 * Builds the region markers (one per region, in the dashboard's region colours) and the purple FOB
 * tags in 3D space.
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
      div.innerHTML = `<div class="pin3-in">${regionMarker(ZM[z].col, n)}${card(ZM[z].col, ZM[z].name, n)}</div>`;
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
      const name = f.id.replace('FOB', 'FOB-');
      div.innerHTML =
        `<div class="pin3-in fob-in"><b>${name}</b>` +
        `<svg viewBox="0 0 12 18" width="12" height="18" aria-hidden="true"><line x1="6" y1="0" x2="6" y2="13.6" stroke="${FOB_COL}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<circle cx="6" cy="14.6" r="2.5" fill="#fff" stroke="${FOB_COL}" stroke-width="1.6"/></svg>` +
        `${card(FOB_COL, `${name} · ${ZM[f.id].sub}`, n)}</div>`;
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
