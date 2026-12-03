import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { toXZ } from './helpers3d.js';

/** Distance (m) within which each label class is shown. */
const LMAX = {
  ld: 1e9, // direction arrows, whole-station view only
  lb: 140, // building names — only when you reach the building
  lc: 120, // control room
  lf: 160, // FOB names
  lz: 170, // platform and area names
  'lz lp': 140, // level crossings
  le: 110, // entries
  lx: 110, // exits
  lk: 70, // lift / escalator
  ljb: 45, // junction box IDs, right next to the box
};

/** Names always shown when near, whatever region is focused. */
const PLACE_NAMES = new Set(['lb', 'lc', 'lf', 'lz']);

const SMALL_WORDS = new Set(['of', 'and', 'to', 'the', 'at', 'in', 'on']);

/**
 * Title-case a place name while keeping acronyms and codes (SSE, IPS, PF-4) intact.
 * @param {string} s
 */
export function titleCase(s) {
  return s
    .split(' ')
    .map((w, i) =>
      i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)
    )
    .join(' ');
}

/**
 * Manages CSS2DRenderer labels and enforces region-only visibility rules.
 */
export class LabelBuilder {
  /** @param {import('three').Scene} scene */
  constructor(scene) {
    this.scene = scene;
    /** @type {CSS2DObject[]} */
    this.labels = [];
  }

  /**
   * Add a CSS2D label tied to region(s) `zones`.
   * @param {string} txt
   * @param {number} x
   * @param {number} y
   * @param {number} h
   * @param {string} cls
   * @param {string | string[] | null} [zones]
   * @param {import('three').Object3D} [parent]
   */
  add(txt, x, y, h, cls, zones = null, parent = this.scene) {
    const div = document.createElement('div');
    div.className = `l3 ${cls}`;
    div.textContent = txt;
    const obj = new CSS2DObject(div);
    obj.userData.max = LMAX[cls] ?? 400;
    obj.userData.cls = cls;
    obj.userData.z = zones ? (Array.isArray(zones) ? zones : [zones]) : null;
    const [X, Z] = toXZ(x, y);
    obj.position.set(X, h, Z);
    parent.add(obj);
    this.labels.push(obj);
    return obj;
  }

  /**
   * Place names (buildings, platforms, FOBs, areas) show whenever the camera is near them.
   * Detail labels (entries, lifts, JBs) show only near and within the focused region.
   * Direction arrows show only at the whole-station view.
   * @param {import('three').Vector3} camPos
   * @param {string | null} curZone
   * @param {boolean} [enabled] Labels layer on / off
   */
  updateVisibility(camPos, curZone, enabled = true, maxCap = Infinity) {
    for (const l of this.labels) {
      const { cls, max, z } = l.userData;
      if (!enabled) {
        l.visible = false;
        continue;
      }
      if (cls === 'ld') {
        l.visible = !curZone && maxCap === Infinity; // direction arrows: whole-station map view only
        continue;
      }
      const d = camPos.distanceTo(l.position);
      if (d > maxCap) {
        l.visible = false;
        continue;
      }
      if (PLACE_NAMES.has(cls)) {
        l.visible = d < max;
      } else {
        l.visible = d < max && (!curZone || !z || z.includes(curZone));
      }
    }
  }
}
