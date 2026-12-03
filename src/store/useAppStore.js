import { create } from 'zustand';

/**
 * @typedef {Object} LayerVisibility
 * @property {boolean} fov
 * @property {boolean} ofc
 * @property {boolean} jb
 * @property {boolean} cat6
 * @property {boolean} walk
 * @property {boolean} labels
 */

/**
 * Shared UI, 2D/3D synchronization, BIM cutaway, and CCTV engineering state store.
 */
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
    ofc: true,
    joints: false,
    jb: true,
    cat6: true,
    walk: true,
    labels: true,
  },
  detailsOpen: false,
  menuOpen: false,
  /** @type {'bom' | 'region' | 'ofc' | 'list'} */
  detailsTab: 'bom',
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
  followState: { partName: '', partIndex: 0, totalParts: 6, speed: 1, paused: false, regionId: null },
  postProcessing: false,
  rapierEnabled: false,
  headingText: 'Looking north (Manmad)',
  compassAngleDeg: 0,

  /** @param {'2d' | '3d'} mode */
  /** Leaving 3D ends the fly-through. */
  setMode: (mode) => set((s) => ({ mode, followActive: mode === '3d' ? s.followActive : false })),
  /** @param {'light' | 'dark'} theme */
  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  /** @param {string | null} regionId */
  setCurrentRegion: (regionId) => set({ currentRegion: regionId }),
  /** @param {string | null} pointId */
  setSelectedPointId: (pointId) => set({ selectedPointId: pointId }),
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
  setFollowActive: (followActive) =>
    set((s) => ({ followActive, mode: followActive ? '3d' : s.mode, currentRegion: followActive ? null : s.currentRegion })),
  /** One control for Follow: 'off', 'inside' or 'outside'. */
  setFollow: (choice) =>
    set(choice === 'off' ? { followActive: false } : { followActive: true, followKind: choice, mode: '3d', currentRegion: null }),
  setFollowState: (followState) => set({ followState }),
  /** Fly-through command from the footer controls, consumed by the 3D viewer. */
  followCommand: { action: '', seq: 0 },
  /** @param {'pause' | 'slower' | 'faster'} action */
  sendFollowCommand: (action) => set((s) => ({ followCommand: { action, seq: s.followCommand.seq + 1 } })),
  togglePostProcessing: () => set((s) => ({ postProcessing: !s.postProcessing })),
  toggleRapierEnabled: () => set((s) => ({ rapierEnabled: !s.rapierEnabled })),
  /** Crowd scenario (SIMULATED): panel open, running state, user's numbers, latest snapshot. */
  scenario: { running: false, paused: false, preset: 'moderate', focus: [], custom: {}, drawer: null, seenAlerts: 0 },
  /** @type {any} */
  scenarioSnap: null,
  setScenario: (patch) => set((s) => ({ scenario: { ...s.scenario, ...patch } })),
  setScenarioSnap: (scenarioSnap) => set({ scenarioSnap }),
  /** @param {string} headingText @param {number} compassAngleDeg */
  setCompassHud: (headingText, compassAngleDeg) => set({ headingText, compassAngleDeg }),
}));
