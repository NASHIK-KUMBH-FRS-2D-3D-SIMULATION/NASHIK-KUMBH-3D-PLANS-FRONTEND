import { useEffect } from 'react';
import { LoginScreen } from '../features/login/LoginScreen.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { App } from './App.jsx';
import { isSignedIn } from './auth.js';
import { modeForPath, navigate, normalizePath, PROTECTED, ROUTES, usePathname } from './router.js';

/**
 * Station panel behind sign-in. The URL drives the view mode, and the 2D / 3D switch
 * (or Follow, which opens 3D) updates the URL.
 * @param {{ path: string }} props
 */
function PanelRoute({ path }) {
  // URL → mode (entry, back / forward)
  useEffect(() => {
    const want = modeForPath(path);
    if (useAppStore.getState().mode !== want) useAppStore.getState().setMode(want);
  }, [path]);

  // mode → URL: reacts only to real store changes (2D / 3D switch, Follow opening 3D)
  useEffect(
    () =>
      useAppStore.subscribe((s, prev) => {
        if (s.mode === prev.mode) return;
        const here = normalizePath(window.location.pathname);
        if (s.mode === '3d') navigate(ROUTES.plan3d);
        else if (here === ROUTES.plan3d) navigate(ROUTES.plan2d);
      }),
    []
  );

  return <App />;
}

/**
 * Top-level routes:
 *   /                 Login (always)
 *   /panel /2d /3d    Station panel (signed in only; otherwise back to /)
 *   anything else     /panel when signed in, otherwise /
 */
export function Root() {
  const path = usePathname();
  const signedIn = isSignedIn();
  const isProtected = PROTECTED.includes(path);
  const known = path === ROUTES.login || isProtected;
  const redirect = !known
    ? signedIn
      ? ROUTES.panel
      : ROUTES.login
    : isProtected && !signedIn
      ? ROUTES.login
      : null;

  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [redirect]);

  if (redirect) return null;
  if (path === ROUTES.login) return <LoginScreen />;
  return <PanelRoute path={path} />;
}

export default Root;
