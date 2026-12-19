import { lazy, Suspense, useEffect, useState } from 'react';
import { CommandDashboard } from '../features/dashboard/CommandDashboard.jsx';
import { StationWindow } from '../features/network/StationWindow.jsx';
import { DetailsModal } from '../features/details/DetailsModal.jsx';
import { RegionBar } from '../features/navigation/RegionBar.jsx';
import { FocusSummary } from '../features/navigation/FocusSummary.jsx';
import { FullscreenButton } from '../features/navigation/FullscreenButton.jsx';
import { MapFooter } from '../features/navigation/MapFooter.jsx';
import { ProfileMenu } from '../features/navigation/ProfileMenu.jsx';
import { SideMenu } from '../features/navigation/SideMenu.jsx';
import { StationLine } from '../features/navigation/StationLine.jsx';
import { StationTitle } from '../features/navigation/StationTitle.jsx';
import { Plan2D } from '../features/plan2d/Plan2D.jsx';
import { SurveyPlanCard } from '../features/plan2d/SurveyPlanCard.jsx';
import { RailPlan2D } from '../features/railplan/RailPlan2D.jsx';
import { RAIL } from '../data/railPlan.js';
import { SURVEY_DRAWING } from '../data/surveyPlan.js';
import { SimDrawer } from '../features/scenario/SimDrawer.jsx';
import { AlertsBell, SimStats } from '../features/scenario/SimHeader.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { Brand } from '../ui/Brand.jsx';
import { Icon } from '../ui/icons.jsx';
import { SceneSkeleton } from '../ui/SceneSkeleton.jsx';
import { SegmentSwitch, TextSwitch } from '../ui/Switch.jsx';
import { Layout } from './Layout.jsx';

const Viewer3D = lazy(() =>
  import('../features/viewer3d/Viewer3D.jsx').then((m) => ({ default: m.Viewer3D }))
);

/**
 * Root CCTV Plan & Digital Twin Application (Nashik Road and the tender's other stations).
 */
export function App() {
  const [jumpRequest, setJumpRequest] = useState(null);

  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const menuOpen = useAppStore((s) => s.menuOpen);
  const followActive = useAppStore((s) => s.followActive);
  const followKind = useAppStore((s) => s.followKind);
  const setFollow = useAppStore((s) => s.setFollow);
  const setMenuOpen = useAppStore((s) => s.setMenuOpen);
  const currentRegion = useAppStore((s) => s.currentRegion);
  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const selectedPointId = useAppStore((s) => s.selectedPointId);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const detailsOpen = useAppStore((s) => s.detailsOpen);
  const openDetails = useAppStore((s) => s.openDetails);
  const tourActive = useAppStore((s) => s.tourActive);
  const setTourActive = useAppStore((s) => s.setTourActive);
  const planSource = useAppStore((s) => s.planSource);
  const setPlanSource = useAppStore((s) => s.setPlanSource);
  /** The railway's plan is on screen (2D, at a station that has one, and it is the plan chosen). */
  const railPlanShown = !!RAIL && planSource !== 'survey';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) {
        setMenuOpen(false);
      } else if (tourActive) {
        setTourActive(false);
      } else if (detailsOpen) {
        openDetails(false);
      } else if (selectedPointId) {
        setSelectedPointId(null);
      } else if (currentRegion && mode === '2d') {
        setCurrentRegion(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    currentRegion,
    detailsOpen,
    menuOpen,
    mode,
    openDetails,
    selectedPointId,
    setCurrentRegion,
    setMenuOpen,
    setSelectedPointId,
    setTourActive,
    tourActive,
  ]);

  const header = (
    <>
      <button
        type="button"
        className="ibtn menu-btn"
        title="Menu: search, overview, details, crowd summary, regions, entries & exits, sign out"
        aria-label="Open menu"
        aria-expanded={menuOpen}
        aria-controls="sidemenu"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <Icon name="menu" />
      </button>
      <Brand />
      <span className="brand-sep" aria-hidden="true" />
      <StationTitle />
      {/* Crowd simulation lives in the 3D view only */}
      <div className="hdr-center">{mode === '3d' ? <SimStats /> : null}</div>
      {/* View controls in one bordered group of cells: Follow (3D) or Plan (2D, stations with a railway plan) · 2D / 3D · light / dark */}
      <div className="hdr-ctl" role="group" aria-label="View">
        {mode === '2d' && RAIL ? (
          <SegmentSwitch
            className="seg-follow seg-plan"
            ariaLabel="2D plan"
            icon="layers"
            caption="Plan"
            value={planSource}
            onChange={setPlanSource}
            options={[
              { value: 'railway', label: 'Railways Plan', title: 'Railways Plan: the plan issued by the railway officials, with the CCTV layout on it (current plan)' },
              { value: 'survey', label: 'SNR Internal Survey Plan', title: `SNR Internal Survey Plan: the plan drawn from SNR’s own site survey${SURVEY_DRAWING ? ` (drawing: ${SURVEY_DRAWING.dxfName.replace(/\.dxf$/, '')}.dxf / .pdf)` : ''}` },
            ]}
          />
        ) : null}
        {mode === '3d' ? (
          <SegmentSwitch
            className="seg-follow"
            ariaLabel="Follow fly-through"
            icon="follow"
            caption="Follow"
            value={followActive ? followKind : 'off'}
            onChange={setFollow}
            options={[
              { value: 'off', label: 'Off', title: 'Follow off' },
              { value: 'inside', label: 'Inside', title: 'Walk inside at eye level: main entrance → platforms → FOBs, end to end' },
              { value: 'outside', label: 'Outside', title: 'Aerial fly-through: whole station from the Manmad end to the Mumbai end, then the regions' },
            ]}
          />
        ) : null}
        <span className="hdr-cell">
          <TextSwitch
            ariaLabel="3D view"
            title="Switch between the 2D plan and the 3D digital twin"
            offLabel="2D"
            onLabel="3D"
            checked={mode === '3d'}
            onChange={(on) => setMode(on ? '3d' : '2d')}
          />
        </span>
        <span className="hdr-cell">
          <TextSwitch
            className="tsw-theme"
            ariaLabel="Dark theme"
            title="Light or dark theme"
            offLabel="Light"
            onLabel="Dark"
            offIcon="sun"
            onIcon="moon"
            checked={theme === 'dark'}
            onChange={(on) => setTheme(on ? 'dark' : 'light')}
          />
        </span>
      </div>
      <span className="hdr-div" aria-hidden="true" />
      {/* Right end, equal tiles: full screen · alerts (3D) · account */}
      <FullscreenButton />
      {mode === '3d' ? <AlertsBell /> : null}
      <ProfileMenu />
    </>
  );

  return (
    <>
      <Layout header={header} line={<StationLine />} footer={<MapFooter />}>
        {mode === '2d' ? (
          // Stations with a railway plan (Nasik Road, Devlali, Odha, Kasbe Sukene): the railway's plan or the
          // SNR internal survey plan (header switch); Kherwadi: the survey plan until the railway sends its own
          railPlanShown ? (
            <RailPlan2D jumpRequest={jumpRequest} />
          ) : (
            <>
              <Plan2D jumpRequest={jumpRequest} />
              {RAIL ? <SurveyPlanCard /> : null}
            </>
          )
        ) : (
          <Suspense fallback={<SceneSkeleton />}>
            <Viewer3D />
          </Suspense>
        )}
        <RegionBar />
        <FocusSummary />
      </Layout>

      <SimDrawer />
      {mode === '3d' ? <CommandDashboard /> : null}
      {mode === '3d' ? <StationWindow /> : null}

      <SideMenu onJumpToPoint={(pointId) => setJumpRequest({ pointId, seq: Date.now() })} />
      <DetailsModal />
    </>
  );
}

export default App;
