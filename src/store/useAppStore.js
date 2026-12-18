import { create } from 'zustand';
import { DEPT_SHEET } from '../data/survey.js';

/**
 * @typedef {Object} LayerVisibility
 * @property {boolean} fov
 * @property {boolean} ofc
 * @property {boolean} jb
 * @property {boolean} cat6
 * @property {boolean} walk
 * @property {boolean} labels
 */

/** Follow choice remembered for this browser session ('off' | 'inside' | 'outside'). */
const FOLLOW_KEY = 'nk-follow';
const readFollow = () => {
  try {
    const v = window.sessionStorage.getItem(FOLLOW_KEY);
    return v === 'inside' || v === 'outside' ? v : 'off';
  } catch {
    return 'off';
  }
};
const saveFollow = (v) => {
  try {
    window.sessionStorage.setItem(FOLLOW_KEY, v);
  } catch {
    // storage blocked: the choice is still kept in memory for this page
  }
};

/**
 * Which 2D plan is shown at a station that has the railway's own plan (Nasik Road):
 * 'railway' = the railway's plan (current, the default) | 'survey' = SNR internal survey plan
 * (the plan drawn from SNR's own site survey, as in cad/plans/<Station>_CCTV_Plan.dxf / .pdf).
 * Remembered for this browser session.
 */
const PLAN_SOURCE_KEY = 'nk-plan-source';
const readPlanSource = () => {
  try {
    return window.sessionStorage.getItem(PLAN_SOURCE_KEY) === 'survey' ? 'survey' : 'railway';
  } catch {
    return 'railway';
  }
};
const savePlanSource = (v) => {
  try {
    window.sessionStorage.setItem(PLAN_SOURCE_KEY, v);
  } catch {
    // storage blocked: the choice is still kept in memory for this page
  }
};

/**
 * Shared UI, 2D/3D synchronization, BIM cutaway, and CCTV engineering state store.
 */
const DRAWER_PIN_KEY = 'nk-drawer-pinned';
/** Whether the sidebar was left pinned in this browser. */
function readDrawerPin() {
  try {
    return window.localStorage.getItem(DRAWER_PIN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Legend items that are layers: the layer each one needs to be seen. */
const LEGEND_LAYER = { jb: 'jb', cat6: 'cat6', ofc: 'ofc', joint: 'joints' };

export const useAppStore = create((set) => ({
  /** @type {'2d' | '3d'} */
  mode: '2d',
  /** @type {'light' | 'dark'} */
  /** Always opens in the light theme; dark is a per-session choice. */
  theme: 'light',
  /** @type {string | null} */
  currentRegion: null,
  /** @type {string | null} */
  selectedPointId: null,
  /** @type {LayerVisibility} */
  layers: {
    fov: false,
    // Cables start hidden (cleaner first look); switch them on in the footer Layers
    ofc: false,
    joints: false,
    jb: true,
    cat6: false,
    walk: true,
    labels: true,
    heat: false,
    flow: false,
  },
  detailsOpen: false,
  menuOpen: false,
  /** @type {'bom' | 'region' | 'ofc' | 'list'} */
  /** Details tab shown first: Camera Particulars where the department's sheet applies (Nasik Road). */
  detailsTab: DEPT_SHEET ? 'dept' : 'bom',
  tourActive: false,
  /** Non-destructive camera pan overrides (`cameraId -> deg`) for engineering optimization */
  /** @type {Record<string, number>} */
  cameraDirOverrides: {},

  // 3D & BIM viewer state
  /** @type {'move' | 'turn'} */
  dragMode: 'move',
  flowVisible: false,
  panoActive: false,
  followActive: false,
  /** Follow route: 'outside' aerial fly-through or 'inside' eye-level walk from the main entrance. */
  followKind: 'outside',
  /** Live fly-through status reported by the 3D engine. */
  followState: { partName: '', partIndex: 0, totalParts: 6, speed: 1, paused: false, regionId: null, parts: [] },
  /**
   * The 3D look is always the classic one (soft contact shadows and smooth edges on the white
   * studio background), stepping down by itself on slow graphics cards; there is no switch.
   */
  realism: 'auto',
  /** Whether the 3D view is drawing the realistic look right now (reported by the engine). */
  realismOn: false,
  rapierEnabled: false,
  headingText: 'Looking north (Manmad)',
  compassAngleDeg: 0,

  /** @param {'2d' | '3d'} mode */
  /** Last Follow choice, restored whenever 3D opens again (also after a reload in this session). */
  lastFollow: readFollow(),
  /** Leaving 3D ends the fly-through; coming back to 3D resumes the remembered Follow choice. */
  setMode: (mode) =>
    set((s) => {
      if (mode === s.mode) return {};
      if (mode === '2d') return { mode, followActive: false };
      const lf = s.lastFollow;
      return lf === 'off' ? { mode } : { mode, followActive: true, followKind: lf, currentRegion: null };
    }),
  /** @type {'railway' | 'survey'} 2D plan shown where the railway's plan exists (header switch). */
  planSource: readPlanSource(),
  /** @param {'railway' | 'survey'} src */
  setPlanSource: (src) =>
    set((s) => {
      const v = src === 'survey' ? 'survey' : 'railway';
      if (v === s.planSource) return {};
      savePlanSource(v);
      // The two plans are drawn differently: start the other one from its whole view, nothing picked
      return { planSource: v, currentRegion: null, selectedPointId: null, tourActive: false };
    }),
  /** @param {'light' | 'dark'} theme */
  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  /** @param {string | null} regionId */
  setCurrentRegion: (regionId) => set({ currentRegion: regionId }),
  /** @param {string | null} pointId */
  setSelectedPointId: (pointId) => set({ selectedPointId: pointId }),
  /**
   * Legend items in focus (any of B, D, P, F, pole, jb, cat6, ofc, joint): everything else is
   * dimmed in 2D and 3D and these kinds are highlighted. Each item toggles on its own.
   * @type {string[]}
   */
  legendFocus: [],
  /** Layers the highlight switched on itself (switched off again when it ends). @type {string[]} */
  legendLayers: [],
  /**
   * Toggle one legend item in or out of the highlight. Cables, junction boxes and joints are
   * layers: highlighting one switches its layer on if it was off, and off again afterwards.
   * @param {string} key
   */
  setLegendFocus: (key) =>
    set((state) => {
      const layer = LEGEND_LAYER[key];
      if (state.legendFocus.includes(key)) {
        const auto = layer && state.legendLayers.includes(layer);
        return {
          legendFocus: state.legendFocus.filter((k) => k !== key),
          legendLayers: auto ? state.legendLayers.filter((l) => l !== layer) : state.legendLayers,
          layers: auto ? { ...state.layers, [layer]: false } : state.layers,
        };
      }
      const auto = layer && !state.layers[layer];
      return {
        legendFocus: [...state.legendFocus, key],
        legendLayers: auto ? [...state.legendLayers, layer] : state.legendLayers,
        layers: auto ? { ...state.layers, [layer]: true } : state.layers,
      };
    }),
  /** Bumped by "Reset": the 2D plan and the 3D model go back to the whole-station view. */
  viewResetSeq: 0,
  /**
   * Reset (footer): clear every highlight, the region and the selected camera, and return to the
   * default whole-station view in 2D and 3D.
   */
  resetView: () =>
    set((state) => ({
      legendFocus: [],
      legendLayers: [],
      layers: { ...state.layers, ...Object.fromEntries(state.legendLayers.map((l) => [l, false])) },
      currentRegion: null,
      selectedPointId: null,
      viewResetSeq: state.viewResetSeq + 1,
    })),
  /** Show everything again (and switch off the layers the highlight switched on). */
  clearLegendFocus: () =>
    set((state) => ({
      legendFocus: [],
      legendLayers: [],
      layers: { ...state.layers, ...Object.fromEntries(state.legendLayers.map((l) => [l, false])) },
    })),
  /** @param {keyof LayerVisibility} layerKey */
  toggleLayer: (layerKey) =>
    set((state) => ({
      layers: { ...state.layers, [layerKey]: !state.layers[layerKey] },
    })),
  /** @param {boolean} open @param {'bom'|'region'|'ofc'|'list'} [tab] */
  openDetails: (open, tab) =>
    set((state) => ({
      detailsOpen: open,
      detailsTab: tab ?? state.detailsTab,
    })),
  /** @param {boolean} menuOpen */
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  /** @param {'bom'|'region'|'ofc'|'list'} tab */
  setDetailsTab: (tab) => set({ detailsTab: tab }),
  /** @param {boolean} active */
  setTourActive: (active) => set({ tourActive: active }),
  /** @param {string} cameraId @param {number} dirDeg */
  setCameraDirOverride: (cameraId, dirDeg) =>
    set((state) => ({
      cameraDirOverrides: { ...state.cameraDirOverrides, [cameraId]: ((dirDeg % 360) + 360) % 360 },
    })),
  resetCameraDirOverrides: () => set({ cameraDirOverrides: {} }),

  /** @param {'move' | 'turn'} dragMode */
  setDragMode: (dragMode) => set({ dragMode }),
  toggleFlowVisible: () => set((s) => ({ flowVisible: !s.flowVisible })),
  setPanoActive: (panoActive) => set({ panoActive }),
  /** Turning Follow on switches to 3D, where the fly-through runs. */
  setFollowActive: (followActive) => {
    if (!followActive) saveFollow('off');
    set((s) => ({
      followActive,
      mode: followActive ? '3d' : s.mode,
      currentRegion: followActive ? null : s.currentRegion,
      lastFollow: followActive ? s.followKind : 'off',
    }));
  },
  /** One control for Follow: 'off', 'inside' or 'outside'. */
  setFollow: (choice) => {
    saveFollow(choice);
    set(choice === 'off' ? { followActive: false, lastFollow: 'off' } : { followActive: true, followKind: choice, mode: '3d', currentRegion: null, lastFollow: choice });
  },
  setFollowState: (followState) => set({ followState }),
  /** Fly-through command from the footer controls, consumed by the 3D viewer. */
  followCommand: { action: '', seq: 0, arg: 0 },
  /** @param {'pause' | 'slower' | 'faster'} action */
  sendFollowCommand: (action, arg = 0) => set((s) => ({ followCommand: { action, seq: s.followCommand.seq + 1, arg } })),
  /** @param {'auto' | 'on' | 'off'} realism */
  setRealism: (realism) => set({ realism }),
  setRealismOn: (realismOn) => set({ realismOn }),
  toggleRapierEnabled: () => set((s) => ({ rapierEnabled: !s.rapierEnabled })),
  /** Crowd scenario (SIMULATED): panel open, running state, user's numbers, latest snapshot. */
  // view: where the 3D view goes on start ('auto' | 'inside' | 'outside'); viewReq: that request for the 3D viewer
  // walk: how fast people walk in the 3D view ('slow' | 'normal' | 'fast')
  scenario: { running: false, paused: false, preset: 'moderate', focus: [], trains: {}, custom: {}, drawer: null, seenAlerts: 0, view: 'auto', viewReq: null, walk: 'normal', pinned: readDrawerPin() },
  /** @type {any} */
  scenarioSnap: null,
  setScenario: (patch) => set((s) => ({ scenario: { ...s.scenario, ...patch } })),
  /**
   * Pin the notifications / simulation sidebar: it stays open (header buttons switch its tab
   * instead of closing it) until unpinned; remembered in this browser.
   * @param {boolean} pinned
   */
  setDrawerPinned: (pinned) => {
    try {
      window.localStorage.setItem(DRAWER_PIN_KEY, pinned ? '1' : '0');
    } catch {
      // storage blocked: pinned for this visit only
    }
    set((s) => ({ scenario: { ...s.scenario, pinned, drawer: pinned ? (s.scenario.drawer ?? 'alerts') : s.scenario.drawer } }));
  },
  setScenarioSnap: (scenarioSnap) => set({ scenarioSnap }),
  /**
   * CCTV view panel (3D): the camera being watched, or null. Opening it from the 2D plan switches
   * to 3D, where the view is rendered.
   * @type {{ pointId: string, camId: string } | null}
   */
  cctv: null,
  /**
   * The other stations' crowd figures while a simulation runs (all stations at a glance), by
   * station id: summarize() of each background run.
   * @type {Record<string, any>}
   */
  network: {},
  /** @param {string | null} id station (null clears all) @param {any} [summary] */
  setNetwork: (id, summary) => set((s) => ({ network: id == null ? {} : { ...s.network, [id]: summary } })),
  /** Station window open (all stations at a glance → one station end to end): station id, or null. */
  stationDetail: null,
  /** @param {string | null} stationDetail */
  setStationDetail: (stationDetail) => set({ stationDetail }),
  /** Command-centre dashboard (strip over the model) open. */
  dashboard: false,
  /** @param {boolean} dashboard */
  setDashboard: (dashboard) => set({ dashboard }),
  /** @param {string | null} pointId @param {string} [camId] */
  openCctv: (pointId, camId) => set((s) => (pointId ? { cctv: { pointId, camId }, mode: '3d', followActive: false } : { cctv: null, mode: s.mode })),
  /** @param {string} headingText @param {number} compassAngleDeg */
  setCompassHud: (headingText, compassAngleDeg) => set({ headingText, compassAngleDeg }),
}));
