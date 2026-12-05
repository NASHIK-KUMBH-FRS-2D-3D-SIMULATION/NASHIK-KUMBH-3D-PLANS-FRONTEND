import { useEffect, useState } from 'react';
import { Icon } from '../../ui/icons.jsx';
import { enterFullscreen, exitFullscreen, fsElement, fsEnabled } from './fullscreen.js';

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

  const toggle = () => (fsElement() ? exitFullscreen() : enterFullscreen());

  const label = on ? 'Exit full screen' : 'Full screen';
  return (
    <button type="button" className={`ibtn fs-btn ${on ? 'on' : ''}`} title={label} aria-label={label} aria-pressed={on} onClick={toggle}>
      <Icon name={on ? 'collapse' : 'expand'} />
    </button>
  );
}
