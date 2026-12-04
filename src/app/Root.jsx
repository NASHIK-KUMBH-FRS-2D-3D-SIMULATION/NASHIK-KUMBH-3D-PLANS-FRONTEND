import { useEffect } from 'react';
import { lastView, rememberView, STATION, STATION_ID, stationPath } from '../data/station.js';
import { LoginScreen } from '../features/login/LoginScreen.jsx';
import { SummaryView } from '../features/summary/SummaryView.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { App } from './App.jsx';
import { isSignedIn } from './auth.js';
import { navigate, parseRoute, usePathname } from './router.js';

/**
 * Station panel behind sign-in. The address drives the view mode, and the 2D / 3D switch (or
 * Follow, which opens 3D) updates the address; the view is remembered for refreshes.
 * @param {{ view: '2d' | '3d' }} props
 */
function PanelRoute({ view }) {
  // Address → mode (entry, back / forward)
  useEffect(() => {
    if (useAppStore.getState().mode !== view) useAppStore.getState().setMode(view);
    rememberView(view);
  }, [view]);

  // Mode → address: reacts only to real store changes (2D / 3D switch, Follow opening 3D)
  useEffect(
    () =>
      useAppStore.subscribe((s, prev) => {
        if (s.mode === prev.mode) return;
        rememberView(s.mode);
        navigate(stationPath(STATION_ID, s.mode));
      }),
    []
  );

  return <App />;
}

/** Where a signed-in visitor goes from / or an unknown address: the last station and view. */
const home = () => stationPath(STATION_ID, lastView());

/**
 * Top-level routes (see router.js):
 *   /                          Login, or on to the last station when signed in
 *   /<station>/2d, /<station>/3d   Station panel (signed in only; otherwise back to /)
 *   /<station>/summary         Decision-maker summary, read only (signed in only)
 *   old addresses              redirected to the new ones
 */
export function Root() {
  const path = usePathname();
  const route = parseRoute(path, typeof window !== 'undefined' ? window.location.search : '');
  const signedIn = isSignedIn();

  let redirect = null;
  let reload = false;
  if (route.kind === 'login') redirect = signedIn ? home() : null;
  else if (route.kind === 'redirect') redirect = signedIn ? route.to : '/';
  else if (route.kind === 'unknown') redirect = signedIn ? home() : '/';
  else if (!signedIn) redirect = '/';
  // Another station's address (back / forward across stations): load the app on it
  else if (route.station !== STATION_ID) reload = true;

  useEffect(() => {
    if (reload) window.location.assign(path);
    else if (redirect) navigate(redirect, { replace: true });
  }, [redirect, reload, path]);

  // Tab title: the project at sign-in, the station inside the panel
  useEffect(() => {
    document.title =
      route.kind === 'login' ? 'Kumbh Railway Stations · CCTV Plans' : route.kind === 'summary' ? `${STATION.en} · Crowd summary` : `${STATION.en} Railway Station`;
  }, [route.kind]);

  if (redirect || reload) return null;
  if (route.kind === 'login') return <LoginScreen />;
  if (route.kind === 'summary') return <SummaryView />;
  return <PanelRoute view={route.view} />;
}

export default Root;
