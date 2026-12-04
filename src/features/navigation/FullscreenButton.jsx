import { useEffect, useState } from 'react';
import { Icon } from '../../ui/icons.jsx';

const doc = () => globalThis.document;
const fsElement = () => doc()?.fullscreenElement ?? doc()?.webkitFullscreenElement ?? null;
const fsEnabled = () => !!(doc()?.fullscreenEnabled ?? doc()?.webkitFullscreenEnabled);

/** Header button: full screen on / off for the whole app (Esc also leaves full screen). */
export function FullscreenButton() {
  const [on, setOn] = useState(() => !!fsElement());

  useEffect(() => {
    const sync = () => setOn(!!fsElement());
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  if (!fsEnabled()) return null;

  const toggle = () => {
    const d = document;
    if (fsElement()) {
      (d.exitFullscreen ?? d.webkitExitFullscreen)?.call(d);
    } else {
      const el = d.documentElement;
      const req = el.requestFullscreen ?? el.webkitRequestFullscreen;
      Promise.resolve(req?.call(el)).catch(() => {
        // refused by the browser (e.g. not from a click): nothing to undo
      });
    }
  };

  const label = on ? 'Exit full screen' : 'Full screen';
  return (
    <button type="button" className={`ibtn fs-btn ${on ? 'on' : ''}`} title={label} aria-label={label} aria-pressed={on} onClick={toggle}>
      <Icon name={on ? 'collapse' : 'expand'} />
    </button>
  );
}
