import * as THREE from 'three';
import { KY } from '../../data/frame.js';
import { regionAt } from '../../data/zones.js';
import { PLAN } from '../../domain/plan.js';
import { buildBim } from './builders/BimBuilder.js';
import { buildBuildings } from './builders/BuildingBuilder.js';
import { buildCameras } from './builders/CameraBuilder.js';
import { buildFobs } from './builders/FobBuilder.js';
import { LabelBuilder } from './builders/LabelBuilder.js';
import { buildNetwork } from './builders/NetworkBuilder.js';
import { buildParking } from './builders/ParkingBuilder.js';
import { PinBuilder } from './builders/PinBuilder.js';
import { buildPlatforms } from './builders/PlatformBuilder.js';
import { buildGoodsSheds, buildParcelPassage } from './builders/ShedBuilder.js';
import { buildSite } from './builders/SiteBuilder.js';
import { buildCity } from './builders/CityBuilder.js';
import { buildStationDetail } from './builders/StationDetailBuilder.js';
import { buildStationIdentity } from './builders/StationIdentityBuilder.js';
import { buildTracks } from './builders/TrackBuilder.js';
import { buildTrains } from './builders/TrainBuilder.js';
import { AnimationManager } from './core/AnimationManager.js';
import { CameraManager } from './core/CameraManager.js';
import { bearingDeg, needleDeg } from './core/heading.js';
import { RendererManager } from './core/RendererManager.js';
import { SceneManager } from './core/SceneManager.js';
import { FollowMode } from './modes/FollowMode.js';
import { StreetViewMode } from './modes/StreetViewMode.js';
import { MemoryManager } from './optimization/MemoryManager.js';
import { buildCrowd } from './simulation/CrowdSimulation.js';
import { buildDenseCrowd } from './simulation/DenseCrowd.js';
import { buildFlowLayer } from './simulation/FlowLayer.js';
import { HumanModelPool } from './simulation/HumanModelPool.js';
import { LifelikeCrowd } from './simulation/LifelikeCrowd.js';
import { buildAiMarks } from './visualization/AiMarks.js';
import { buildCctvView } from './visualization/CctvView.js';
import { buildEvacRoutes } from './visualization/EvacRoutes.js';
import { buildHeatMap } from './visualization/HeatMap.js';
import { buildIncidentMarks } from './visualization/IncidentMarks.js';
import { LightingManager } from './visualization/LightingManager.js';
import { MaterialManager } from './visualization/MaterialManager.js';
import { buildSafetyEdges } from './visualization/SafetyEdges.js';
import { SectionManager } from './visualization/SectionManager.js';
import { SkyManager } from './visualization/SkyManager.js';

/**
 * Public 3D Engine API — the only module React imports.
 * One renderer, one scene, one animation loop.
 */
export class Engine {
  /**
   * @param {HTMLElement} container
   * @param {{ onSelect?: (pointId: string | null) => void, onRegion?: (zoneId: string | null) => void, onHeading?: (bearingDeg: number, needleDeg: number) => void, onFollow?: (state: object) => void }} [events]
   */
  constructor(container, events = {}) {
    this.container = container;
    this.events = events;
    this.disposed = false;

    this.sceneMgr = new SceneManager();
    this.scene = this.sceneMgr.scene;
    this.rendererMgr = new RendererManager(container);
    this.renderer = this.rendererMgr.renderer;
    this.cameraMgr = new CameraManager(this.renderer.domElement, container);
    this.camera = this.cameraMgr.camera;
    this.lighting = new LightingManager(this.scene);
    this.materials = new MaterialManager();
    this.labels = new LabelBuilder(this.scene);
    this.section = new SectionManager(this.renderer);
    this.memory = new MemoryManager();
    this.anim = new AnimationManager();

    // Daylight sky: the real sky photo by day (background and light), plain navy at night
    const sunDir = this.lighting.sun.position.clone().sub(this.lighting.sun.target.position).normalize();
    this.sky = new SkyManager(this.scene, this.renderer, sunDir);
    this.scene.environment = this.sky.environment;
    this.scene.environmentIntensity = 0.75;

    const groups = this.sceneMgr.groups;
    const deps = { groups, materials: this.materials, labels: this.labels };
    this.humans = new HumanModelPool(groups, this.renderer);
    // Every other passenger: the same humans baked into instanced lifelike figures
    this.lifelike = new LifelikeCrowd(groups, this.humans);
    this.site = buildSite(deps);
    // The built-up town round the station (Nasik Road), beyond Station Road and the PF-4 side
    this.city = buildCity(deps);
    buildTracks(deps);
    this.parking = buildParking(deps);
    buildGoodsSheds(deps);
    buildParcelPassage(deps);
    buildPlatforms(deps);
    this.buildings = buildBuildings(deps);
    this.fobs = buildFobs(deps);
    this.cams = buildCameras(deps);
    this.net = buildNetwork({ ...deps, ptPos: this.cams.ptPos });
    this.bim = buildBim(deps);
    this.trains = buildTrains(deps);
    this.detail = buildStationDetail({ ...deps, humans: this.humans, lifelike: this.lifelike });
    this.identity = buildStationIdentity(deps);

    // Walking passengers on every platform, FOB, forecourt and holding area (instanced + lifelike GLB pool)
    this.crowd = buildCrowd({ ...deps, fobJourneys: this.fobs.journeys, humans: this.humans, lifelike: this.lifelike });
    this.dense = buildDenseCrowd({ ...deps, lifelike: this.lifelike });
    // Crowd heat map (persons/m² on every walkable floor), shown with the "Heat map" layer
    this.heat = buildHeatMap(deps);
    // People per minute each way at the entries / exits and on the bridges, shown with the "Flow" layer
    this.flowLayer = buildFlowLayer(deps);
    // Yellow-line monitoring: red strips where people stand beyond the line (always shown while a simulation runs)
    this.safetyEdges = buildSafetyEdges(deps);
    // Breakdowns and blockages: red rings and tags on what is out of order or blocked
    this.incidentMarks = buildIncidentMarks(deps);
    // Evacuation: green exit routes from the area being cleared, with people left and time to clear
    this.evacRoutes = buildEvacRoutes(deps);
    // VMS / AI analytics alerts: purple markers at the cameras that raised them (scripted demo)
    this.aiMarks = buildAiMarks({ ...deps, ptPos: this.cams.ptPos });
    // CCTV view: what a camera sees, rendered from the model at its mount (simulated view)
    this.cctv = buildCctvView({ renderer: this.renderer, scene: this.scene, groups, ptPos: this.cams.ptPos });
    // Pins do not interrupt the fly-through; only the Follow switch stops it
    this.pins = new PinBuilder(this.scene, (z) => {
      if (!this.follow.active) this.events.onRegion?.(z);
    });
    this.follow = new FollowMode(
      this.camera,
      this.cameraMgr,
      (st) => {
        // Inside walk: draw buildings from inside too; restore when it ends
        this.buildings.setInside(st.active ? st.kind === 'inside' : !!this.street?.active);
        // Switching Inside ↔ Outside stops then restarts; the brief stop is not reported
        if (!st.active && this.switchingFollow) return;
        this.events.onFollow?.(st);
      },
      this.fobs.links,
      () => ['struct', 'fob', 'cam', 'mep', 'bim', 'jb'].map((k) => this.sceneMgr.groups[k]).filter(Boolean),
      this.renderer.domElement
    );
    // Street View (pegman): eye-level walk-through of platforms, FOB decks, buildings and areas
    this.street = new StreetViewMode({
      scene: this.scene,
      camera: this.camera,
      cameraMgr: this.cameraMgr,
      dom: this.renderer.domElement,
      links: this.fobs.links,
      extraZones: this.identity.zones,
      cameraAt: (cx, cy) => {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        return this.raycaster.intersectObjects(this.cams.picks, false).length > 0;
      },
      buildings: this.buildings,
      onChange: (st) => this.events.onStreet?.(st),
    });

    /** @type {string | null} */
    this.region = null;
    /** @type {string | null} */
    this.selectedPointId = null;
    this.layers = { cat6: false, fov: false, labels: true };
    /** Held pad / key actions, applied every frame (hold-to-repeat). @type {Set<string>} */
    this.held = new Set();
    /**
     * 360° dial (control pad): how far it is pushed, x right / y down, each -1…1 (0 = at rest).
     * Turns and tilts at a steady speed per second while it is held away from the centre.
     */
    this.stick = { x: 0, y: 0 };
    this.heading = 0;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.downAt = null;
    this.onPointerDown = (e) => {
      this.downAt = [e.clientX, e.clientY];
    };
    this.onPointerUp = (e) => {
      if (!this.downAt) return;
      const moved = Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]);
      this.downAt = null;
      if (moved > 5) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.cams.picks, false)[0];
      // In Street View a click on the floor walks; it keeps the selected camera's coverage shown
      if (!hit && this.street?.active) return;
      this.events.onSelect?.(hit ? hit.object.userData.pt.id : null);
    };
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    // Surface relief (photographed normal + roughness maps) on concrete, roads, roof sheets and
    // yard gravel; again shortly after, for anything built late
    this.materials.applyPbr(this.scene);
    this.pbrTimer = setTimeout(() => this.materials.applyPbr(this.scene), 3000);
    /** "Realistic" look: 'auto' (on unless the GPU proves slow), 'on' or 'off'. */
    this.realismPref = 'auto';
    /** Plain background colour behind the station (night), or null where the open sky shows (day). */
    this.bgHex = null;
    this.setRealism('auto');

    this.cameraMgr.flyToRegion(null, true);

    this.tmpTarget = new THREE.Vector3();
    this.tmpLook = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();
    this.lastHeading = '';
    this.anim.add((dt, elapsed) => this.tick(dt, elapsed));
    this.anim.start();
  }

  resize() {
    this.rendererMgr.resize(this.camera);
  }

  /**
   * One-time quality check: time ~90 visible frames after start; on slow GPUs lower the render
   * resolution, drop grass cards and halve the shadow map. Capable GPUs keep full quality.
   */
  checkQuality(dt) {
    if (this.qualityChecked || document.visibilityState !== 'visible') return;
    this.qualitySamples = this.qualitySamples ?? [];
    this.qualitySamples.push(dt);
    this.qualityStart ??= performance.now();
    // 90 frames, or 8 s on a GPU too slow to reach them (frame times are capped at 0.05 s, so
    // wall-clock time tells the slow ones apart)
    const spent = (performance.now() - this.qualityStart) / 1000;
    const n = this.qualitySamples.length;
    if (n < 90 && !(spent > 8 && n >= 10)) return;
    this.qualityChecked = true;
    const avg = n < 90 ? spent / n : this.qualitySamples.slice(20).reduce((a, b) => a + b, 0) / (n - 20);
    if (avg < 0.045) return;
    this.quality = 'reduced';
    this.humans.setQualityBudget(true);
    this.lifelike.setQuality(true);
    if (this.realismPref === 'auto') this.setRealism('auto');
    this.renderer.setPixelRatio(Math.max(0.6, this.renderer.getPixelRatio() * 0.75));
    this.resize();
    const sh = this.lighting.sun.shadow;
    sh.mapSize.set(2048, 2048);
    sh.map?.dispose();
    sh.map = null;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Keep the depth buffer's precision where the view needs it, so coplanar-close surfaces (lines
   * painted on the platform, lettering and boards on coaches and buildings, roof sheets on their
   * purlins) do not shimmer or flicker as the view zooms out. The near clip plane follows the
   * orbit distance and the camera's height (it never clips what is in view: it stays well under
   * both); the eye-level views (street view, inside walk) keep the close 0.3 m near plane.
   * @param {boolean} walking
   */
  fitNearPlane(walking) {
    const cam = this.camera;
    let near = 0.3;
    if (!walking) {
      // Orbit: the orbit distance and the height; outside fly-through: the height alone
      const dist = this.follow.active ? Infinity : this.cameraMgr.controls.distance;
      const reach = Math.min(dist, Math.max(1, cam.position.y));
      near = Math.min(8, Math.max(0.3, reach * 0.02));
    }
    if (Math.abs(near - cam.near) > 0.02 * cam.near) {
      cam.near = near;
      cam.updateProjectionMatrix();
    }
  }

  tick(dt, elapsed) {
    this.checkQuality(dt);
    // Refresh shadows every 4th frame (moving trains, lifts and people); halves GPU cost
    this.frame = (this.frame ?? -1) + 1;
    if (this.frame % 4 === 0) this.renderer.shadowMap.needsUpdate = true;
    const following = this.follow.active;
    if (following) {
      this.follow.update(dt);
    } else if (this.street.active) {
      this.street.applyHeld(this.held, Math.min(dt, 0.1), this.stick);
    } else {
      this.applyHeld(Math.min(dt, 0.1));
      this.cameraMgr.update(dt);
    }
    this.street.update(Math.min(dt, 0.1), this.follow.active);
    this.fitNearPlane(this.street.active || (following && this.follow.kind === 'inside'));
    this.bim.update(dt);
    this.fobs.update(elapsed);
    // Crowd scenario (SIMULATED): trains and crowd follow the model while it runs
    const live = this.scenarioSource?.() ?? null;
    this.trains.update(elapsed, live?.trains ?? null);
    if (live ? this.frame % 10 === 0 : this.crowdLoaded) {
      this.crowd.setLoad(live?.load ?? null);
      // Bridges, stairs, escalators and lifts out of use: nobody walks there
      this.crowd.setClosed(live?.closed ?? null);
      this.dense.setClosed(live?.closed ?? null);
      this.dense.setCover(live?.cover ?? null);
      this.dense.setEdge(live?.edge ?? null);
    }
    this.crowdLoaded = !!live;
    this.humans.beginFrame();
    this.lifelike.begin();
    this.crowd.setTrains(this.trains.spans());
    this.crowd.update(dt, this.camera.position);
    this.dense.update(elapsed, this.camera.position);
    this.heat.update(dt, [this.crowd, live ? this.dense : null], live?.density ?? null, this.camera.position.y);
    this.flowLayer.update(dt, live?.flow ?? null, this.camera.position);
    this.safetyEdges.update(dt, live?.edge ?? null);
    this.incidentMarks.update(dt, live?.incidents ?? null, this.camera.position);
    this.evacRoutes.update(dt, live?.evac ?? null, this.camera.position);
    this.aiMarks.update(dt, live?.ai ?? null, this.camera.position);
    for (const car of this.fobs.lifts) {
      const { lo, hi, ph } = car.userData.lift;
      const s = (Math.sin(elapsed * 0.35 + ph) + 1) / 2;
      car.position.y = lo + 1.3 + (hi - lo) * s;
    }

    const camPos = this.camera.position;
    const target = this.cameraMgr.controls.getTarget(this.tmpTarget);
    const dist = camPos.distanceTo(target);
    let cur = this.region || (dist < 420 ? regionAt(target.x, target.z / KY) : null);
    if (this.follow.active) {
      cur = this.pins.nearestRegion(this.follow.state.look);
      this.follow.setRegion(cur);
    }
    this.curZone = cur;

    // In Street View only nearby names show (no far-away labels through walls)
    const eyeLevel = this.street.active || this.follow.kind === 'inside';
    this.labels.updateVisibility(camPos, cur, this.layers.labels !== false, eyeLevel ? 45 : Infinity);
    this.pins.update(cur, !!cur || dist < 360, this.follow.active);
    if (this.focusKey) this.pins.pins.forEach((p) => (p.visible = false));
    if (this.street.active) this.pins.pins.forEach((p) => (p.visible = false));
    this.cams.updateLOD(camPos);
    this.detail.update(camPos, elapsed);
    this.parking.update(this.lifelike, camPos);
    this.humans.endFrame();
    this.lifelike.end();

    // Plan convention (survey HTML): north = Manmad = −X, east = PF-4 side = −Z
    const f = this.camera.getWorldDirection(this.tmpDir);
    f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    const bearing = bearingDeg(f.x, f.z);
    const needle = needleDeg(f.x, f.z);
    if (Math.abs(bearing - this.heading) >= 1 || this.lastHeading === '') {
      this.lastHeading = 'set';
      this.heading = bearing;
      this.events.onHeading?.(bearing, needle);
    }

    // What is being looked at: the orbit target, or a point just ahead at eye level
    const eye = this.street.active || (this.follow.active && this.follow.kind === 'inside');
    const look = eye ? this.camera.getWorldDirection(this.tmpLook).multiplyScalar(10).add(camPos) : target;
    const viewDist = eye ? 10 : Math.min(dist, camPos.y * 1.5 + 10);
    if (this.renderer.shadowMap.needsUpdate) this.lighting.follow(look, viewDist);
    if (this.rendererMgr.realismOn) this.rendererMgr.realism.update(viewDist);
    this.rendererMgr.render(this.scene, this.camera, dt);
  }

  /**
   * The "Realistic" look: ambient occlusion, highlight bloom, tone mapping / grade and edge
   * smoothing. 'auto' keeps it on unless the start-up check finds the GPU slow.
   * @param {'auto' | 'on' | 'off'} pref
   * @returns {boolean} whether it is on
   */
  setRealism(pref) {
    this.realismPref = pref;
    const want = pref === 'on' || (pref === 'auto' && this.quality !== 'reduced');
    const on = this.rendererMgr.setRealism(want, this.scene, this.camera);
    this.rendererMgr.realism?.setBackdrop(this.bgHex);
    this.applyLight();
    this.events.onRealism?.(on);
    return on;
  }

  /** Light balance for the theme and look (see LightingManager.setBalance). */
  applyLight() {
    const dark = !!this.dark;
    const real = this.rendererMgr.realismOn;
    this.lighting.setBalance(dark, real);
    this.scene.environmentIntensity = dark ? 0.35 : real ? 0.5 : 0.75;
    this.renderer.toneMappingExposure = !dark && real ? 1.05 : 1.12;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** @param {string | null} zoneId */
  focusRegion(zoneId, instant = false) {
    if (this.follow.active) this.follow.stop();
    this.street.exit();
    this.region = zoneId;
    this.cams.setCoverageZone(zoneId);
    this.cameraMgr.flyToRegion(zoneId, instant);
    this.refreshNetwork();
  }

  /**
   * Crowd simulation start: take the view to the chosen regions. 'inside' stands at eye level in
   * the first region (Street View) when it has a walkable floor; otherwise, and for 'outside',
   * the regions are seen from above, framed together (none = whole station).
   * @param {string[]} zoneIds
   * @param {'inside' | 'outside'} kind
   */
  viewCrowd(zoneIds, kind) {
    if (this.follow.active) this.follow.stop();
    const zone = kind === 'inside' && zoneIds.length ? this.street.zoneFor(zoneIds[0]) : null;
    if (zone) {
      this.street.enterZone(zone);
      return;
    }
    this.street.exit();
    this.cameraMgr.flyToRegions(zoneIds);
  }

  /**
   * How fast people walk in the 3D view (crowd simulation setting).
   * @param {'slow' | 'normal' | 'fast'} pace
   */
  setPeopleSpeed(pace) {
    const k = { slow: 0.55, normal: 1, fast: 1.6 }[pace] ?? 1;
    this.crowd.setSpeed(k);
    this.dense.setSpeed(k);
  }

  /** @param {'top' | 'angled' | 'eye'} preset */
  setView(preset) {
    this.cameraMgr.flyToRegion(this.region, false, preset === 'angled' ? 'ang' : preset);
  }

  /**
   * Crowd scenario feed: called every frame, returns `{ trains, load }` while a scenario runs.
   * @param {(() => ({ trains: Record<string, any>, load: Record<string, number> } | null)) | null} fn
   */
  /**
   * Legend focus: dim the whole scene and highlight the chosen kinds (several at once) — camera
   * types (B bullet, D dome, P PTZ, F 4K analytics, pole) and junction boxes / OFC joints
   * with a coloured beacon each; network layers (jb, cat6, ofc, joint) drawn solid in front of the
   * dimmed model. An empty list restores everything.
   * @param {string[] | string | null} keys
   */
  setFocus(keys) {
    const list = Array.isArray(keys) ? keys : keys ? [keys] : [];
    const sig = list.join(',');
    if (!this.dimmed) this.dimmed = new Map();
    if (sig === (this.focusSig ?? '')) return;
    // Restore what was dimmed or brought forward before (roofs back to their heat-map state)
    for (const [m, o] of this.dimmed) Object.assign(m, o, { needsUpdate: true });
    this.dimmed.clear();
    for (const [o, r] of this.raised ?? []) o.renderOrder = r;
    this.raised = new Map();
    if (this.focusBeacons) {
      // Free the old markers (their textures are cached and kept; sprites share one geometry)
      const seen = new Set();
      this.focusBeacons.traverse((o) => {
        for (const r of [o.isSprite ? null : o.geometry, o.material]) {
          if (r && !seen.has(r)) {
            seen.add(r);
            r.dispose();
          }
        }
      });
      this.focusBeacons.removeFromParent();
    }
    this.focusBeacons = null;
    this.focusSig = sig;
    this.focusKey = list.length ? sig : null;
    if (!list.length) {
      this.setRoofsSeeThrough(!!(this.layers.heat || this.layers.flow));
      this.net.setJointsVisible(!!this.layers.joints);
      return;
    }
    const G = this.sceneMgr.groups;
    const keepNames = { jb: ['jb'], cat6: ['cat6'], ofc: ['ofc'], joint: ['joints', 'ofc'] };
    const keepGroups = new Set(list.flatMap((k) => keepNames[k] ?? []).map((n) => G[n]).filter(Boolean));
    const inKept = (o) => {
      for (let p = o; p; p = p.parent) if (keepGroups.has(p)) return true;
      return false;
    };
    this.scene.traverse((o) => {
      if (!o.isMesh && !o.isLine && !o.isPoints) return;
      const kept = inKept(o);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || this.dimmed.has(m) || m === this.site.groundMat) continue;
        this.dimmed.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, depthTest: m.depthTest });
        if (kept) {
          // Highlighted network: solid, drawn over the dimmed model so it reads end to end
          m.depthTest = false;
          m.transparent = true;
          m.opacity = 1;
        } else {
          // Dimmed, but still legible as context behind the highlighted items
          m.transparent = true;
          m.opacity = Math.min(m.opacity, 0.16);
          m.depthWrite = false;
        }
        m.needsUpdate = true;
      }
      if (kept) {
        this.raised.set(o, o.renderOrder);
        o.renderOrder = 900;
      }
    });
    for (const g of keepGroups) g.visible = true;
    if (list.includes('joint')) this.net.setJointsVisible(true);

    // Markers: a fine map pin per item — a small dot in the legend colour with a white ring and a
    // soft shadow (constant size on screen), a hairline stem down to a small ring on the ground
    const COL = { B: 0xdc2626, D: 0x2563eb, P: 0x7c3aed, F: 0xdb2777, pole: 0x15803d, jb: 0xd97706, joint: 0xea580c };
    const has = {
      B: (p) => p.bullets.length > 0,
      D: (p) => p.domes > 0,
      P: (p) => p.ptz > 0,
      F: (p) => (p.frs?.length ?? 0) > 0,
      pole: (p) => !!p.pole,
    };
    /** Marker in the legend's shape: round (cameras), square (junction box), diamond (joint). */
    this.focusTex ??= {};
    const markTex = (shape, color) =>
      (this.focusTex[`${shape}:${color}`] ??= (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const path = (r) => {
          g.beginPath();
          if (shape === 'square') g.roundRect(32 - r, 32 - r, 2 * r, 2 * r, r * 0.22);
          else if (shape === 'diamond') {
            g.moveTo(32, 32 - r * 1.3);
            g.lineTo(32 + r * 1.3, 32);
            g.lineTo(32, 32 + r * 1.3);
            g.lineTo(32 - r * 1.3, 32);
            g.closePath();
          } else g.arc(32, 32, r, 0, Math.PI * 2);
        };
        // White ring with a soft shadow, then the colour inside
        g.shadowColor = 'rgba(15,23,42,0.45)';
        g.shadowBlur = 5;
        g.shadowOffsetY = 1.5;
        g.fillStyle = '#ffffff';
        path(shape === 'square' ? 19 : 21);
        g.fill();
        g.shadowColor = 'transparent';
        g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
        path(shape === 'square' ? 13.5 : 15);
        g.fill();
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      })());
    const grp = new THREE.Group();
    grp.name = 'focusBeacons';
    const ring = new THREE.RingGeometry(0.45, 0.7, 24).rotateX(-Math.PI / 2);
    const mats = new Map();
    const matsFor = (color) => {
      if (!mats.has(color)) {
        mats.set(color, {
          stem: new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.5, toneMapped: false }),
          ring: new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.45, toneMapped: false }),
        });
      }
      return mats.get(color);
    };
    const beacon = (color, X, h, Z, base, size, shape = 'round') => {
      const m = matsFor(color);
      const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex(shape, color), depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false }));
      dot.position.set(X, h, Z);
      dot.scale.setScalar(size);
      const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(X, base + 0.05, Z), new THREE.Vector3(X, h, Z)]), m.stem);
      const r = new THREE.Mesh(ring, m.ring);
      r.position.set(X, base + 0.05, Z);
      const b = new THREE.Group();
      for (const o of [stem, r, dot]) {
        o.renderOrder = 1000;
        b.add(o);
      }
      grp.add(b);
    };
    for (const key of list) {
      if (has[key]) {
        for (const p of PLAN.points) {
          if (!has[key](p)) continue;
          const at = this.cams.ptPos.get(p.id);
          if (at) beacon(COL[key], at[0], at[1], at[2], at[3], 0.016);
        }
      } else if (key === 'jb') {
        for (const [X, top, Z, base] of this.net.jbPos ?? []) beacon(COL.jb, X, top + 0.6, Z, base, 0.016, 'square');
      } else if (key === 'joint') {
        for (const [X, top, Z, base] of this.net.jointPos ?? []) beacon(COL.joint, X, top, Z, base, 0.016, 'diamond');
      }
    }
    if (grp.children.length) {
      this.scene.add(grp);
      this.focusBeacons = grp;
    }
  }

  /**
   * Roof sheets (shelters, FOBs, goods sheds, passages) see-through or solid: see-through while
   * the crowd heat map or the flow arrows are shown, so the floors and decks under them read from above.
   */
  setRoofsSeeThrough(on) {
    if (!this.roofMats) {
      const set = new Set();
      this.scene.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.userData?.roof) set.add(m);
      });
      this.roofMats = [...set];
    }
    for (const m of this.roofMats) {
      m.transparent = !!on;
      m.opacity = on ? 0.18 : 1;
      m.depthWrite = !on;
      m.needsUpdate = true;
    }
  }

  setScenarioSource(fn) {
    this.scenarioSource = fn;
  }

  /**
   * Render a camera's view (simulated, from the model) into a 2D canvas.
   * @param {string} pointId
   * @param {string} camId
   * @param {HTMLCanvasElement} canvas
   * @returns {{ id: string, type: string, sweeping: boolean } | null}
   */
  renderCctv(pointId, camId, canvas) {
    if (this.disposed) return null;
    return this.cctv.render(pointId, camId, canvas, performance.now() / 1000);
  }

  /** @param {{ fov?: boolean, ofc?: boolean, jb?: boolean, cat6?: boolean, labels?: boolean, walk?: boolean }} layers */
  setLayers(layers) {
    const g = this.sceneMgr.groups;
    if (layers.fov !== undefined) g.fov.visible = layers.fov;
    if (layers.heat !== undefined) this.heat.setVisible(layers.heat);
    if (layers.flow !== undefined) this.flowLayer.setVisible(layers.flow);
    // Heat map and flow arrows lie on floors and bridge decks: roofs turn see-through for either
    if (layers.heat !== undefined || layers.flow !== undefined) this.setRoofsSeeThrough(!!((layers.heat ?? this.layers.heat) || (layers.flow ?? this.layers.flow)));
    if (layers.joints !== undefined) this.net.setJointsVisible(layers.joints);
    if (layers.ofc !== undefined) g.ofc.visible = layers.ofc;
    if (layers.jb !== undefined) g.jb.visible = layers.jb;
    if (layers.walk !== undefined) {
      g.walk.visible = layers.walk;
      g.people.visible = layers.walk;
    }
    Object.assign(this.layers, layers);
    this.refreshNetwork();
  }

  /** @param {string | null} pointId */
  select(pointId) {
    this.selectedPointId = pointId;
    this.cams.showCoverageFor(pointId);
    const ring = this.cams.markRing;
    const pos = pointId ? this.cams.ptPos.get(pointId) : null;
    if (pos) {
      ring.position.set(pos[0], pos[3] + 0.12, pos[2]);
      ring.visible = true;
      this.cameraMgr.focusPoint([pos[0], pos[1], pos[2], pos[3]]);
    } else {
      ring.visible = false;
    }
    this.refreshNetwork();
  }

  refreshNetwork() {
    const pt = this.selectedPointId ? PLAN.pointById[this.selectedPointId] : null;
    this.net.updateVisibilityAndTrace(this.region, !!this.layers.cat6, pt);
  }

  /** @param {Record<string, number>} overrides */
  setDirOverrides(overrides) {
    this.cams.applyDirOverrides(overrides);
  }

  /** @param {boolean} dark */
  setTheme(dark) {
    this.sceneMgr.setTheme(dark);
    this.dark = dark;
    this.applyLight();
    this.sky.setTheme(dark);
    this.cams.setNight(dark);
    this.city?.setNight(dark);
    // By day the station stands on open land under the sky; at night on the plain navy ground
    const outdoors = !dark && !!this.site.terrainMat;
    this.site.ground.material = outdoors ? this.site.terrainMat : this.site.groundMat;
    // The lit land takes the sun's shadows itself; the soft shadow sheet is for the plain ground
    this.site.ground.receiveShadow = outdoors;
    this.site.shade.visible = !outdoors;
    this.site.groundMat.color.setHex(dark ? 0x0f172a : 0xffffff);
    this.bgHex = outdoors ? null : dark ? 0x0f172a : 0xffffff;
    this.rendererMgr.realism?.setBackdrop(this.bgHex);
    this.container.classList.toggle('dk', dark);
  }

  /** @param {'move' | 'turn'} mode what a left-drag does */
  setDragMode(mode) {
    this.cameraMgr.setDragMode(mode);
  }

  /** Start / stop a held action: up, down, left, right, rotL, rotR, tiltUp, tiltDn, zin, zout. */
  hold(action, on) {
    if (on) this.held.add(action);
    else this.held.delete(action);
  }

  /**
   * 360° dial: push it any way to turn (left / right, all the way round) and look up / down, like a
   * PTZ joystick; the further from the centre, the faster. Both values -1…1; (0, 0) stops.
   * @param {number} x right +
   * @param {number} y down +
   */
  setStick(x, y) {
    const c = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
    this.stick = { x: c(x), y: c(y) };
  }

  /** Move camera and target together across the ground, relative to the view direction. */
  moveHorizontal(dx, dz) {
    const c = this.cameraMgr.controls;
    const step = Math.max(0.6, c.distance * 0.008);
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const off = dir.multiplyScalar(dz * step).add(right.multiplyScalar(dx * step));
    const t = c.getTarget(new THREE.Vector3()).add(off);
    const p = c.getPosition(new THREE.Vector3()).add(off);
    c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false);
  }

  /** @param {number} [dt] seconds since the last frame (the 360° dial turns at a steady speed) */
  applyHeld(dt = 1 / 60) {
    const { x: sx, y: sy } = this.stick;
    // 360° dial: right turns right (as the turn-right button), up looks up towards the horizon
    if (sx || sy) this.cameraMgr.turn(-sx * 1.6 * dt, -sy * 0.7 * dt);
    if (!this.held.size) return;
    const h = this.held;
    if (h.has('up')) this.moveHorizontal(0, 1);
    if (h.has('down')) this.moveHorizontal(0, -1);
    if (h.has('left')) this.moveHorizontal(-1, 0);
    if (h.has('right')) this.moveHorizontal(1, 0);
    if (h.has('rotL')) this.cameraMgr.turn(0.025, 0);
    if (h.has('rotR')) this.cameraMgr.turn(-0.025, 0);
    if (h.has('tiltUp')) this.cameraMgr.turn(0, -0.015);
    if (h.has('tiltDn')) this.cameraMgr.turn(0, 0.015);
    if (h.has('zin')) this.cameraMgr.controls.dolly(this.cameraMgr.controls.distance * 0.03, false);
    if (h.has('zout')) this.cameraMgr.controls.dolly(-this.cameraMgr.controls.distance * 0.03, false);
  }

  /**
   * Start Follow: 'outside' is the six-part aerial fly-through (Manmad end → Devlali end, then the
   * regions); 'inside' walks at eye height from the main entrance through the station end to end.
   * @param {'inside' | 'outside'} [kind]
   */
  startFollow(kind = 'outside') {
    if (this.follow.active && this.follow.kind === kind) return;
    if (this.follow.active) {
      this.switchingFollow = true;
      this.follow.stop();
      this.switchingFollow = false;
    }
    this.street.exit();
    this.region = null;
    this.held.clear();
    this.stick = { x: 0, y: 0 };
    this.follow.start(kind);
  }

  /** @param {boolean} [flyOverview] */
  stopFollow(flyOverview = false) {
    this.follow.stop(flyOverview);
  }

  followPause() {
    this.follow.togglePause();
  }

  followSlower() {
    this.follow.slower();
  }

  followFaster() {
    this.follow.faster();
  }

  /** Step back (−1; restarts the current part first) or on (+1) in the tour. */
  followStep(dir) {
    this.follow.jump(dir);
  }

  /** Go straight to part `i` (0-based) of the tour. */
  followGoto(i) {
    this.follow.goTo(i);
  }

  /** Standard orientation: Manmad left, Devlali right. */
  standard() {
    this.cameraMgr.standard();
  }

  /** Default whole-station view (footer "Reset"): leaves Street View and any region. */
  resetHome() {
    if (this.street.active) this.street.exit();
    this.region = null;
    this.select(null);
    this.cameraMgr.flyToRegion(null);
    this.refreshNetwork();
  }

  /** Reset to the current region (or whole station); also leaves Street View. */
  resetView() {
    if (this.street.active) {
      this.street.exit();
      return;
    }
    this.cameraMgr.flyToRegion(this.region);
  }

  /** @param {{ isolate?: number | null, exploded?: boolean, cutaway?: boolean, infraOnly?: boolean, visible?: boolean }} opts */
  setBim(opts) {
    this.bim.setOptions(opts);
  }

  /** Building cutaway / transparent walls on the other station buildings. */
  setBuildingCutaway(cutaway, transparent) {
    this.buildings.setCutaway(cutaway, transparent);
  }

  /** Horizontal section cut (m above ground) or null to clear. */
  setSection(height) {
    this.section.setSection(height != null, height ?? undefined);
  }

  /** Fly to the reference-style elevated corner view of the BIM building. */
  focusBim() {
    const vp = this.bim.viewpoint();
    if (!vp) return;
    this.region = 'NBLD';
    const { position: p, target: t } = vp;
    this.cameraMgr.controls.setLookAt(p[0], p[1], p[2], t[0], t[1], t[2], true);
    this.refreshNetwork();
  }

  /** Street View: show / hide the blue walkable areas while the pegman is dragged. */
  streetHighlight(on) {
    this.street.setHighlight(on);
  }

  /** Street View: walkable place under a screen point (moves the ground ring), or null. */
  streetHover(clientX, clientY) {
    return this.street.hover(clientX, clientY)?.name ?? null;
  }

  /** Street View: drop the pegman at a screen point; true when it entered Street View. */
  streetDrop(clientX, clientY) {
    if (this.follow.active) this.follow.stop();
    return this.street.dropAt(clientX, clientY);
  }

  streetExit() {
    this.street.exit();
  }

  dolly(factor) {
    this.cameraMgr.dollyFactor(factor);
  }

  turn(dAz, dPol) {
    this.cameraMgr.turn(dAz, dPol);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.pbrTimer);
    this.cctv?.dispose();
    this.anim.dispose();
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.street.dispose();
    this.humans.dispose();
    this.lifelike.dispose();
    this.memory.disposeTree(this.scene);
    this.materials.dispose();
    this.sky.dispose();
    this.section.dispose();
    this.lighting.dispose();
    this.cameraMgr.dispose();
    this.rendererMgr.dispose();
  }
}
