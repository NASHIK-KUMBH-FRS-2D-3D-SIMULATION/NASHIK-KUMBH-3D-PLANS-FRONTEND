import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FOBS } from '../../../data/fobs.js';
import { AREAS, BLDS, PLATS, WALKS } from '../../../data/site.js';
import { DT, EYE, PH, ZS } from '../builders/helpers3d.js';
import { titleCase } from '../builders/LabelBuilder.js';
import { STATION_ID } from '../../../data/station.js';
import { LANES } from '../simulation/platformLanes.js';

/** Plan-y of the walking lane used as the entry point on each platform. */
const PF_ENTRY_Y =
  STATION_ID === 'nashik'
    ? { PF4: 92, PF23: 152, PF1: 248 }
    : Object.fromEntries(
        Object.entries({ PF4: 'PF4', PF23: 'ISL', PF1: 'PF1' })
          .filter(([, b]) => LANES[b]?.length)
          .map(([z, b]) => [z, (LANES[b][0][0] + LANES[b][0][1]) / 2])
      );
const AREA_NAMES = { HA1: 'Holding Area 1', HA2: 'Holding Area 2' };
/** Camera yaw that looks along +x (towards the Devlali end) and along +z. */
const YAW_X = -Math.PI / 2;
const YAW_Z = Math.PI;

const PEG_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="5" r="3.2" fill="#f9ab00"/><path d="M7.5 10.5c0-1.4 1.1-2.5 2.5-2.5h4c1.4 0 2.5 1.1 2.5 2.5V15h-1.8l-.7 7h-4l-.7-7H7.5z" fill="#f9ab00"/></svg>';

/**
 * Walkable zones in world metres. Every zone is a level rectangle: platforms, FOB decks, building
 * floors, forecourts / holding areas and walkways, with a name, floor level, main axis and an
 * entry point. Built from the existing plan data only (nothing is moved).
 */
export function buildWalkZones() {
  const zones = [];
  const add = (z) => zones.push({ ...z, area: (z.x1 - z.x0) * (z.z1 - z.z0) });
  for (const p of PLATS) {
    const name = p.lab ? titleCase(p.lab.split(' · ')[0].toLowerCase()) : 'Parcel Platform';
    const ey = PF_ENTRY_Y[p.z] ?? (p.y0 + p.y1) / 2;
    add({ id: `PF:${p.z}`, kind: 'platform', name, x0: p.x0, x1: p.x1, z0: p.y0 * ZS, z1: p.y1 * ZS, h: PH, axis: 'x', entry: [(p.x0 + p.x1) / 2, ey * ZS], yaw: YAW_X });
  }
  for (const f of FOBS) {
    const name = `${f.id.replace('FOB', 'FOB-')} · bridge deck`;
    add({ id: `FOB:${f.id}`, kind: 'fob', name, x0: f.x - 3.6, x1: f.x + 3.6, z0: f.top * ZS, z1: f.bot * ZS, h: DT, axis: 'z', entry: [f.x, ((f.top + f.bot) / 2) * ZS], yaw: YAW_Z });
  }
  for (const b of BLDS) {
    const name = titleCase(b.n.split(' · ')[0]);
    add({ id: `BLD:${b.z}:${b.x0}`, kind: 'building', name, top: b.h, x0: b.x0, x1: b.x1, z0: b.y0 * ZS, z1: b.y1 * ZS, h: 0.05, axis: 'x', entry: [(b.x0 + b.x1) / 2, ((b.y0 + b.y1) / 2) * ZS], yaw: YAW_X });
  }
  for (const [id, x0, y0, x1, y1, k, lab] of AREAS) {
    if (k === 'yard') continue;
    const name = AREA_NAMES[id] ?? titleCase((lab || id).split(' · ')[0].toLowerCase());
    add({ id: `AREA:${id}`, kind: 'area', name, x0, x1, z0: y0 * ZS, z1: y1 * ZS, h: 0.1, axis: 'x', entry: [(x0 + x1) / 2, ((y0 + y1) / 2) * ZS], yaw: YAW_X });
  }
  WALKS.forEach((w, wi) => {
    for (let i = 1; i < w.pts.length; i++) {
      const [ax, ay] = w.pts[i - 1];
      const [bx, by] = w.pts[i];
      const along = ax === bx ? 'z' : 'x';
      add({
        id: `WALK:${wi}:${i}`,
        kind: 'walk',
        name: w.k === 'in' ? 'Entry walkway' : w.k === 'out' ? 'Exit walkway' : 'Walkway',
        x0: Math.min(ax, bx) - 2,
        x1: Math.max(ax, bx) + 2,
        z0: Math.min(ay, by) * ZS - 2,
        z1: Math.max(ay, by) * ZS + 2,
        h: 0.16,
        axis: along,
        entry: [(ax + bx) / 2, ((ay + by) / 2) * ZS],
        yaw: along === 'x' ? YAW_X : YAW_Z,
      });
    }
  });
  return zones;
}

/** Flat chevron pointing along +z (rotated into place per arrow). */
function chevronGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.55);
  s.lineTo(0.5, 0.05);
  s.lineTo(0.32, -0.12);
  s.lineTo(0, 0.2);
  s.lineTo(-0.32, -0.12);
  s.lineTo(-0.5, 0.05);
  s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI);
}

/**
 * Street View: Google-style "pegman" mode. Drag the person icon onto any blue (walkable) area,
 * or click a place's entry icon, to stand there at eye level. Drag to look around, click the
 * floor or an arrow to walk, take the stair / escalator chips between decks and platforms,
 * and exit back to the 3D map. Building walls are drawn from inside while active.
 */
export class StreetViewMode {
  /**
   * @param {{ scene: THREE.Scene, camera: THREE.PerspectiveCamera, cameraMgr: any, dom: HTMLElement,
   *   links: Array<{ fob: string, kind: string, foot: number[], top: number[] }>,
   *   buildings: { setInside?: (on: boolean) => void }, onChange: (state: object) => void }} deps
   */
  constructor({ scene, camera, cameraMgr, dom, links, buildings, onChange, extraZones = [], cameraAt = () => false }) {
    /** True when a camera device is under the pointer (the click selects it instead of walking). */
    this.cameraAt = cameraAt;
    this.scene = scene;
    this.camera = camera;
    this.cameraMgr = cameraMgr;
    this.dom = dom;
    this.buildings = buildings;
    this.onChange = onChange;
    this.active = false;
    this.zones = [...buildWalkZones(), ...extraZones.map((z) => ({ ...z, area: (z.x1 - z.x0) * (z.z1 - z.z0) }))];
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.zone = null;
    this.glide = null;
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    // Blue walkable-area overlay (also the pick surface; ray picking ignores visibility)
    this.group = new THREE.Group();
    this.group.visible = false;
    // Drawn through roofs and walls so every walkable floor shows while dragging
    const blue = new THREE.MeshBasicMaterial({ color: 0x1a73e8, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false });
    this.blue = blue;
    this.pickMeshes = this.zones.map((z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(z.x1 - z.x0, 0.04, z.z1 - z.z0), blue);
      m.position.set((z.x0 + z.x1) / 2, z.h + 0.05, (z.z0 + z.z1) / 2);
      m.renderOrder = 2;
      m.userData.zone = z;
      this.group.add(m);
      return m;
    });
    scene.add(this.group);

    // Ground cursor (white ring) under the pointer / dragged pegman
    this.cursor = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.5, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })
    );
    this.cursor.add(
      new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false })
      )
    );
    this.cursor.renderOrder = 3;
    this.cursor.visible = false;
    scene.add(this.cursor);

    // Walking arrows on the floor
    this.arrowGeo = chevronGeometry();
    this.arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
    this.arrowShadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
    this.arrows = [0, 1, 2, 3].map(() => {
      const a = new THREE.Mesh(this.arrowGeo, this.arrowMat);
      const sh = new THREE.Mesh(this.arrowGeo, this.arrowShadow);
      sh.scale.setScalar(1.18);
      a.scale.setScalar(1.25);
      sh.position.y = -0.01;
      a.add(sh);
      a.renderOrder = 4;
      a.visible = false;
      scene.add(a);
      return a;
    });

    // Stair / escalator chips between a deck and the level below
    this.portals = [];
    for (const l of links) {
      const [fx, fy, fh] = l.foot;
      const [tx, ty, th] = l.top;
      const below = this.zoneAt(fx, fy * ZS, fh);
      const deck = this.zones.find((z) => z.id === `FOB:${l.fob}`);
      const fob = l.fob.replace('FOB', 'FOB-');
      const toTop = { x: tx, z: ty * ZS, h: th, zone: deck, yaw: YAW_Z };
      const toFoot = { x: fx, z: fy * ZS, h: fh, zone: below, yaw: fx > tx ? YAW_X : -YAW_X };
      this.portals.push(this.chip(`↑ ${fob} · ${l.kind}`, fx, fh + 2.2, fy * ZS, toTop));
      this.portals.push(this.chip(`↓ ${below?.name ?? 'Ground'} · ${l.kind}`, tx, th + 2.2, ty * ZS, toFoot));
    }

    // "Go inside" entry icons on each place (map mode)
    this.icons = this.zones
      .filter((z) => z.kind !== 'walk' && z.area > 60)
      .map((z) => {
        const div = document.createElement('button');
        div.type = 'button';
        div.className = 'sv-entry';
        div.title = `Go inside: ${z.name}`;
        div.setAttribute('aria-label', `Street View inside ${z.name}`);
        div.innerHTML = `${PEG_SVG}<span>${z.name}</span>`;
        div.addEventListener('pointerdown', (e) => e.stopPropagation());
        div.addEventListener('click', (e) => {
          e.stopPropagation();
          this.enterZone(z);
        });
        const o = new CSS2DObject(div);
        // Buildings: icon on the roof; floors: a little above head height
        o.position.set(z.entry[0], z.kind === 'building' ? (z.top ?? 4) + 1.4 : z.h + 2.4, z.entry[1]);
        o.visible = false;
        scene.add(o);
        return o;
      });

    this.drag = null;
    this.onDown = (e) => {
      if (!this.active || e.button !== 0) return;
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 };
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        /* no capture: looking still works while the pointer stays on the canvas */
      }
    };
    this.onMove = (e) => {
      if (!this.active) return;
      if (this.drag) {
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        const k = (this.camera.fov / 70) * 0.0045;
        this.yaw += dx * k;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * k, -1.2, 1.2);
        this.cursor.visible = false;
        return;
      }
      this.hover(e.clientX, e.clientY);
    };
    this.onUp = (e) => {
      if (!this.active || !this.drag) return;
      const click = this.drag.moved < 6;
      this.drag = null;
      if (click) this.clickAt(e.clientX, e.clientY);
    };
    this.onWheel = (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.camera.fov = THREE.MathUtils.clamp(this.camera.fov + Math.sign(e.deltaY) * 5, 30, 90);
      this.camera.updateProjectionMatrix();
    };
    dom.addEventListener('pointerdown', this.onDown);
    dom.addEventListener('pointermove', this.onMove);
    dom.addEventListener('pointerup', this.onUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  /** Clickable chip in 3D space that jumps to `target`. */
  chip(text, x, y, z, target) {
    const div = document.createElement('button');
    div.type = 'button';
    div.className = 'sv-chip';
    div.textContent = text;
    div.addEventListener('pointerdown', (e) => e.stopPropagation());
    div.addEventListener('click', (e) => {
      e.stopPropagation();
      if (target.zone) this.goTo(new THREE.Vector3(target.x, target.h, target.z), target.zone, target.yaw);
    });
    const o = new CSS2DObject(div);
    o.position.set(x, y, z);
    o.userData.floor = y - 2.2; // the level the chip stands on
    o.visible = false;
    this.scene.add(o);
    return o;
  }

  /** Smallest zone containing world (x, z) whose floor is near `y` (any floor when y is null). */
  zoneAt(x, z, y = null) {
    let best = null;
    for (const zn of this.zones) {
      if (x < zn.x0 || x > zn.x1 || z < zn.z0 || z > zn.z1) continue;
      if (y != null && Math.abs(zn.h - y) > 1.2) continue;
      if (!best || zn.area < best.area) best = zn;
    }
    return best;
  }

  /** Floor hit under a screen point: `{ point, zone }` or null. */
  pick(clientX, clientY) {
    const r = this.dom.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickMeshes, false)[0];
    if (!hit) return null;
    const point = hit.point.clone();
    const zone = this.zoneAt(point.x, point.z, hit.object.userData.zone.h) ?? hit.object.userData.zone;
    point.y = zone.h;
    return { point, zone };
  }

  /** Move the ground ring under the pointer; returns the zone there (or null). */
  hover(clientX, clientY) {
    const hit = this.pick(clientX, clientY);
    this.cursor.visible = !!hit;
    if (hit) this.cursor.position.set(hit.point.x, hit.point.y + 0.07, hit.point.z);
    return hit?.zone ?? null;
  }

  /** Show / hide the blue walkable overlay (pegman drag or button press). */
  setHighlight(on) {
    this.highlight = on;
    this.group.visible = on;
    if (!on && !this.active) this.cursor.visible = false;
  }

  /** Drop the pegman at a screen point: enters Street View when it lands on a walkable area. */
  dropAt(clientX, clientY) {
    const hit = this.pick(clientX, clientY);
    this.setHighlight(false);
    this.cursor.visible = false;
    if (!hit) return false;
    const view = this.camera.getWorldDirection(new THREE.Vector3());
    this.enter(hit.point, hit.zone, Math.atan2(-view.x, -view.z));
    return true;
  }

  /**
   * Walkable zone standing for a plan region: its platform, bridge deck, open area or largest
   * building floor (null when the region has none).
   * @param {string} regionId
   */
  zoneFor(regionId) {
    const ids = [`PF:${regionId}`, `FOB:${regionId}`, `AREA:${regionId}`];
    const own = this.zones.filter((z) => ids.includes(z.id) || z.id.startsWith(`BLD:${regionId}:`));
    return own.sort((x, y) => y.area - x.area)[0] ?? null;
  }

  enterZone(zone) {
    this.enter(new THREE.Vector3(zone.entry[0], zone.h, zone.entry[1]), zone, zone.yaw);
  }

  /** Stand at `floorPoint` in `zone`, looking along `yaw`. */
  enter(floorPoint, zone, yaw) {
    if (!this.active) {
      const c = this.cameraMgr.controls;
      this.saved = { pos: c.getPosition(new THREE.Vector3()), target: c.getTarget(new THREE.Vector3()), fov: this.camera.fov };
      this.active = true;
      c.enabled = false;
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
      this.buildings.setInside?.(true);
      this.pos.copy(floorPoint).setY(floorPoint.y + EYE);
      this.yaw = yaw;
      this.pitch = -0.12; // slightly down, so the walking arrows are in view
      this.zone = zone;
    } else {
      this.goTo(floorPoint, zone, yaw);
    }
    this.emit();
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.glide = null;
    this.cursor.visible = false;
    this.arrows.forEach((a) => (a.visible = false));
    this.portals.forEach((p) => (p.visible = false));
    this.buildings.setInside?.(false);
    const c = this.cameraMgr.controls;
    this.camera.fov = this.saved?.fov ?? 40;
    this.camera.updateProjectionMatrix();
    c.enabled = true;
    // Back to an aerial view over where the user was standing, facing the same way
    const d = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const tgt = this.pos.clone().addScaledVector(d, 25).setY(0);
    const p = this.pos.clone().addScaledVector(d, -45).setY(this.pos.y + 38);
    c.setLookAt(p.x, p.y, p.z, tgt.x, tgt.y, tgt.z, false);
    this.emit();
  }

  /** Glide to a floor point (walk, or jump to another level / area). */
  goTo(floorPoint, zone, yaw = null) {
    const to = floorPoint.clone().setY(floorPoint.y + EYE);
    const d = to.distanceTo(this.pos);
    this.glide = { from: this.pos.clone(), to, t: 0, dur: THREE.MathUtils.clamp(d / 7, 0.35, 1.6), yawFrom: this.yaw, yawTo: yaw ?? this.yaw };
    if (yaw != null) {
      let dy = yaw - this.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.glide.yawTo = this.yaw + dy;
    }
    this.zone = zone;
    this.emit();
  }

  /** Click in Street View: arrows walk one step; the floor walks to that point. */
  clickAt(clientX, clientY) {
    if (this.cameraAt(clientX, clientY)) return;
    const r = this.dom.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const arrow = this.raycaster.intersectObjects(this.arrows.filter((a) => a.visible), false)[0];
    if (arrow) {
      this.step(arrow.object.userData.dir, 8);
      return;
    }
    const hit = this.pick(clientX, clientY);
    if (hit) this.goTo(hit.point, hit.zone);
  }

  /** Walk `dist` metres along a world direction, staying inside the current walkable zone. */
  step(dir, dist) {
    const z = this.zone;
    if (!z) return;
    const p = this.pos.clone().addScaledVector(dir, dist);
    p.x = THREE.MathUtils.clamp(p.x, z.x0 + 0.6, z.x1 - 0.6);
    p.z = THREE.MathUtils.clamp(p.z, z.z0 + 0.6, z.z1 - 0.6);
    // Walked off this zone's edge onto a neighbouring one at the same level (e.g. walkway → area)
    const ahead = this.pos.clone().addScaledVector(dir, dist);
    const next = this.zoneAt(ahead.x, ahead.z, z.h);
    if (next && next !== z) {
      p.copy(ahead);
      this.zone = next;
    }
    p.y = this.zone.h;
    this.goTo(p, this.zone);
  }

  /**
   * Pad / keyboard: forward / back walk, left / right turn, zoom changes the field of view; the 360°
   * dial (`stick`, each -1…1) turns and looks up / down.
   */
  applyHeld(held, dt, stick = { x: 0, y: 0 }) {
    if (this.glide) return;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const walk = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
    if (walk && this.zone) {
      const p = this.pos.clone().addScaledVector(fwd, walk * 3.2 * dt);
      const z = this.zoneAt(p.x, p.z, this.zone.h);
      if (z) {
        this.pos.x = p.x;
        this.pos.z = p.z;
        if (z !== this.zone) {
          this.zone = z;
          this.emit();
        }
      }
    }
    const turn = (held.has('left') || held.has('rotL') ? 1 : 0) - (held.has('right') || held.has('rotR') ? 1 : 0);
    this.yaw += (turn - stick.x) * 1.6 * dt;
    const tilt = (held.has('tiltUp') ? 1 : 0) - (held.has('tiltDn') ? 1 : 0) - stick.y;
    this.pitch = THREE.MathUtils.clamp(this.pitch + tilt * dt, -1.2, 1.2);
    const zoom = (held.has('zout') ? 1 : 0) - (held.has('zin') ? 1 : 0);
    if (zoom) {
      this.camera.fov = THREE.MathUtils.clamp(this.camera.fov + zoom * 40 * dt, 30, 90);
      this.camera.updateProjectionMatrix();
    }
  }

  /** Per frame: map icons outside Street View; camera, arrows and chips inside it. */
  /** @param {number} dt @param {boolean} [busy] another camera mode (Follow) is running: no map icons */
  update(dt, busy = false) {
    if (!this.active) {
      const cam = this.camera.position;
      for (const o of this.icons) {
        const d = cam.distanceTo(o.position);
        o.visible = !busy && (this.highlight || (d > 18 && d < 150));
      }
      return;
    }
    for (const o of this.icons) o.visible = false;
    if (this.glide) {
      const g = this.glide;
      g.t = Math.min(1, g.t + dt / g.dur);
      const k = g.t * g.t * (3 - 2 * g.t);
      this.pos.lerpVectors(g.from, g.to, k);
      this.yaw = g.yawFrom + (g.yawTo - g.yawFrom) * k;
      if (g.t >= 1) {
        this.glide = null;
        this.emit();
      }
    }
    this.camera.position.copy(this.pos);
    // Grab-to-look like Street View: dragging right turns left, dragging down looks up
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld();

    // Arrows along the walkable directions of this zone (two along a platform / deck, four in open areas)
    const z = this.zone;
    const dirs = !z
      ? []
      : z.kind === 'platform' || z.kind === 'fob' || z.kind === 'walk'
        ? z.axis === 'x'
          ? [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0)]
          : [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)]
        : [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
    this.arrows.forEach((a, i) => {
      const d = dirs[i];
      a.visible = !!d && !this.glide;
      if (!d) return;
      a.userData.dir = d;
      a.position.set(this.pos.x + d.x * 4.2, z.h + 0.06, this.pos.z + d.z * 4.2);
      a.rotation.set(0, Math.atan2(d.x, d.z), 0);
    });
    // Only the chips that start on the level the user is standing on
    const floor = this.pos.y - EYE;
    for (const p of this.portals) p.visible = Math.abs(p.userData.floor - floor) < 1.5 && p.position.distanceTo(this.pos) < 32;
  }

  emit() {
    this.onChange({
      active: this.active,
      place: this.zone?.name ?? '',
      kind: this.zone?.kind ?? '',
      level: this.zone ? (this.zone.kind === 'fob' ? 'Bridge deck' : this.zone.kind === 'platform' ? 'Platform level' : 'Ground level') : '',
    });
  }

  dispose() {
    this.dom.removeEventListener('pointerdown', this.onDown);
    this.dom.removeEventListener('pointermove', this.onMove);
    this.dom.removeEventListener('pointerup', this.onUp);
    this.dom.removeEventListener('wheel', this.onWheel);
    this.arrowGeo.dispose();
  }
}
