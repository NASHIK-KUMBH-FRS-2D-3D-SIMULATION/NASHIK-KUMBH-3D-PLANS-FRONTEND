import { useEffect, useRef, useState } from 'react';
import { Engine } from '../../engines/3d/index.js';
import { preloadTextureImages } from '../../engines/3d/visualization/MaterialManager.js';
import { FONT_SANS } from '../../resources/fonts.js';
import { scenarioRunner } from '../scenario/scenarioRunner.js';
import { useAppStore } from '../../store/useAppStore.js';
import { SceneSkeleton } from '../../ui/SceneSkeleton.jsx';
import { CameraCard } from '../plan2d/CameraCard.jsx';
import { STATION_ID } from '../../data/station.js';
import { CctvPanel } from './CctvPanel.jsx';
import { FlowKey } from './FlowKey.jsx';
import { HeatLegend } from './HeatLegend.jsx';
import { Compass, NavControls3D } from './NavControls3D.jsx';
import { StreetView3D } from './StreetView3D.jsx';

/** Compass points in the survey plan convention: north = Manmad end, east = PF-4 side. */
const NK = STATION_ID === 'nashik';
const POINTS = [
  ['North', 'Manmad end'],
  ['North-east', ''],
  ['East', NK ? 'PF-4 side' : 'Far side'],
  ['South-east', ''],
  ['South', NK ? 'Devlali end' : 'Mumbai end'],
  ['South-west', ''],
  ['West', 'Station building side'],
  ['North-west', ''],
];

/** Last crowd-simulation view shown, so going back to 3D later does not jump the view again. */
let crowdViewSeen = 0;
function showCrowdView(engine, req) {
  if (!req || req.seq === crowdViewSeen) return;
  crowdViewSeen = req.seq;
  engine.viewCrowd(req.zones, req.kind);
}

/** Current viewing direction, beside the compass in the dock. */
function HeadingLabel({ bearing }) {
  const [dir, place] = POINTS[Math.round(bearing / 45) % 8];
  return (
    <div id="hud3" aria-live="polite" title="Viewing direction (plan north = Manmad end)">
      <b>Facing {dir}</b>
      <span>
        {place ? `${place} · ` : ''}
        {bearing}°
      </span>
    </div>
  );
}

/**
 * Mounts the 3D engine. Buildings are shown solid and enclosed. Creating / disposing the engine is safe to repeat
 * (React StrictMode mounts effects twice in development).
 */
export function Viewer3D() {
  const hostRef = useRef(null);
  const engineRef = useRef(null);
  const [bearing, setBearing] = useState(90);
  const [needleDeg, setNeedleDeg] = useState(-90);
  /** 'loading' → skeleton, 'fading' → skeleton fades out over the first frames, 'ready' → gone */
  const [phase, setPhase] = useState('loading');
  const [street, setStreet] = useState({ active: false, place: '', level: '' });
  /** Last slot of the bottom-right dock: the Street View button is placed there */
  const [dockSlot, setDockSlot] = useState(null);

  const theme = useAppStore((s) => s.theme);
  const realism = useAppStore((s) => s.realism);
  const currentRegion = useAppStore((s) => s.currentRegion);
  const crowdViewReq = useAppStore((s) => s.scenario.viewReq);
  const walkPace = useAppStore((s) => s.scenario.walk);
  const selectedPointId = useAppStore((s) => s.selectedPointId);
  const layers = useAppStore((s) => s.layers);
  const legendFocus = useAppStore((s) => s.legendFocus);
  const cameraDirOverrides = useAppStore((s) => s.cameraDirOverrides);
  const followActive = useAppStore((s) => s.followActive);
  const followKind = useAppStore((s) => s.followKind);
  const followCommand = useAppStore((s) => s.followCommand);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    /** @type {Engine | null} */
    let engine = null;

    const start = () => {
      if (cancelled) return;
      engine = new Engine(host, {
        onSelect: (id) => useAppStore.getState().setSelectedPointId(id),
        onRegion: (z) => useAppStore.getState().setCurrentRegion(z),
        onFollow: (fs) => {
          const store = useAppStore.getState();
          store.setFollowState(fs);
          if (!fs.active && store.followActive) store.setFollowActive(false);
        },
        onHeading: (b, n) => {
          setBearing(b);
          setNeedleDeg(n);
        },
        onStreet: (st) => setStreet(st),
        onRealism: (on) => useAppStore.getState().setRealismOn(on),
      });
      engineRef.current = engine;
      if (import.meta.env.DEV) window.__nkEngine = engine;
      const st = useAppStore.getState();
      engine.setTheme(st.theme === 'dark');
      engine.setLayers(st.layers);
      if (st.legendFocus.length) engine.setFocus(st.legendFocus);
      engine.setDragMode(st.dragMode);
      engine.setDirOverrides(st.cameraDirOverrides);
      engine.setScenarioSource(scenarioRunner.live);
      // Solid, enclosed buildings (roofs on, opaque walls)
      engine.setBim({ cutaway: false, exploded: false, isolate: null, infraOnly: false });
      engine.setBuildingCutaway(false, false);
      if (st.currentRegion) engine.focusRegion(st.currentRegion, true);
      if (st.selectedPointId) engine.select(st.selectedPointId);
      if (st.followActive) engine.startFollow(st.followKind);
      showCrowdView(engine, st.scenario.viewReq);
      engine.setPeopleSpeed(st.scenario.walk);
      engine.setRealism(st.realism);
    };

    // Canvas-drawn 3D text (name boards) needs the brand font loaded before it is painted
    const fontReady = document.fonts?.load
      ? document.fonts.load(`700 58px ${FONT_SANS}`).catch(() => undefined)
      : Promise.resolve();
    // Let the skeleton paint before the (synchronous) scene build, then fade it out after the first
    // frames; the photographed surface textures load meanwhile
    Promise.all([fontReady, preloadTextureImages()])
      .then(() => new Promise((r) => window.setTimeout(r, 60)))
      .then(() => {
        start();
        if (cancelled) return;
        window.setTimeout(() => !cancelled && setPhase('fading'), 30);
        window.setTimeout(() => !cancelled && setPhase('ready'), 650);
      });

    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => engineRef.current?.setTheme(theme === 'dark'), [theme]);
  useEffect(() => {
    engineRef.current?.setRealism(realism);
  }, [realism]);
  useEffect(() => engineRef.current?.setLayers(layers), [layers]);
  // "Reset" in the footer: back to the default whole-station view
  const viewResetSeq = useAppStore((s) => s.viewResetSeq);
  useEffect(() => {
    if (viewResetSeq) engineRef.current?.resetHome();
  }, [viewResetSeq]);
  // Legend focus: dim the model, highlight one kind (after layers, which may switch a layer on)
  useEffect(() => engineRef.current?.setFocus(legendFocus), [legendFocus, layers]);
  useEffect(() => engineRef.current?.setDirOverrides(cameraDirOverrides), [cameraDirOverrides]);
  useEffect(() => {
    const e = engineRef.current;
    if (!e || e.region === currentRegion) return;
    e.focusRegion(currentRegion);
  }, [currentRegion]);
  // After the region effect above, so the crowd view wins over the plain region fly-to
  useEffect(() => {
    if (engineRef.current) showCrowdView(engineRef.current, crowdViewReq);
  }, [crowdViewReq]);
  useEffect(() => engineRef.current?.setPeopleSpeed(walkPace), [walkPace]);
  useEffect(() => engineRef.current?.select(selectedPointId), [selectedPointId]);
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    if (followActive) e.startFollow(followKind);
    else if (e.follow.active) e.stopFollow();
  }, [followActive, followKind]);

  useEffect(() => {
    const e = engineRef.current;
    if (!e || !followCommand.seq) return;
    if (followCommand.action === 'pause') e.followPause();
    else if (followCommand.action === 'slower') e.followSlower();
    else if (followCommand.action === 'faster') e.followFaster();
    else if (followCommand.action === 'prev') e.followStep(-1);
    else if (followCommand.action === 'next') e.followStep(1);
    else if (followCommand.action === 'goto') e.followGoto(followCommand.arg);
  }, [followCommand]);

  return (
    <>
      <div id="v3" ref={hostRef} tabIndex={0} aria-label="3D digital twin" />

      {phase !== 'ready' ? <SceneSkeleton fading={phase === 'fading'} /> : null}
      <NavControls3D engineRef={engineRef} />

      {/* Direction indicator, top left: compass + the way the view faces */}
      <div className="compass3">
        <Compass engineRef={engineRef} needleDeg={needleDeg}>
          <HeadingLabel bearing={bearing} />
        </Compass>
      </div>

      {/* Bottom-right dock, one row of equal-height tiles: flow key · heat key · Street View */}
      <div className="dock3" role="group" aria-label="Flow key, heat map key and Street View">
        <FlowKey />
        <HeatLegend />
        <span className="dock-slot" ref={setDockSlot} />
      </div>
      {phase === 'ready' ? <StreetView3D engineRef={engineRef} street={street} dockSlot={dockSlot} /> : null}

      <CameraCard />
      <CctvPanel engineRef={engineRef} />
    </>
  );
}
