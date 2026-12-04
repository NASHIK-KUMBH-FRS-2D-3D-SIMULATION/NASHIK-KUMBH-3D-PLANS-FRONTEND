import { STATIONS } from '../../data/station.js';
import { BRAND } from '../../resources/brand.js';

const YEAR = new Date().getFullYear();
/** Sleepers of the track along the foot of the panel. */
const SLEEPERS = Array.from({ length: 41 }, (_, i) => i * 20);

/**
 * Left half of the login screen: a deep railway-blue panel with a faint drafting grid and a
 * railway track along its foot; the project line, a short description, the five stations as a
 * route (Manmad end → Mumbai end, as on the station line in the app) and the copyright.
 */
export function LoginArt() {
  return (
    <section className="login-art" aria-label="Kumbh railway stations CCTV project">
      <svg className="login-scene" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="la-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#13285c" />
            <stop offset="1" stopColor="#0b1838" />
          </linearGradient>
          <radialGradient id="la-glow" cx="0.85" cy="0.1" r="0.7">
            <stop offset="0" stopColor="#3b5bdb" stopOpacity="0.35" />
            <stop offset="1" stopColor="#3b5bdb" stopOpacity="0" />
          </radialGradient>
          <pattern id="la-grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="#ffffff" fillOpacity="0.07" />
          </pattern>
        </defs>
        <rect width="800" height="1000" fill="url(#la-bg)" />
        <rect width="800" height="1000" fill="url(#la-glow)" />
        <rect width="800" height="1000" fill="url(#la-grid)" />
        {/* Railway track along the foot: sleepers and two rails */}
        <g opacity="0.16">
          {SLEEPERS.map((x) => (
            <rect key={x} x={x} y="930" width="8" height="30" rx="1" fill="#ffffff" />
          ))}
          <rect x="0" y="936" width="800" height="3" fill="#ffffff" />
          <rect x="0" y="951" width="800" height="3" fill="#ffffff" />
        </g>
      </svg>

      <div className="login-art-inner">
        <div className="login-art-text">
          <span className="login-eyebrow">Nashik Simhastha Kumbh Mela 2027</span>
          <h2>
            CCTV system for the
            <br />
            Kumbh railway stations
          </h2>
          <p>
            2D and 3D plans of every camera, junction box and fibre route at the five stations of
            the tender, on the Bhusawal Division of Central Railway.
          </p>
          {/* The five stations as a route, Manmad end → Mumbai end */}
          <ol className="login-route" aria-label="Stations, Manmad end to Mumbai end">
            {[...STATIONS].reverse().map((s) => (
              <li key={s.id}>
                <i aria-hidden="true" />
                <span>{s.en}</span>
                <b>{s.code}</b>
              </li>
            ))}
          </ol>
          <dl className="login-facts">
            <div>
              <dt>Division</dt>
              <dd>Bhusawal · Central Railway</dd>
            </div>
          </dl>
        </div>

        <small className="login-copy">
          © {YEAR} {BRAND.company}. All rights reserved.
        </small>
      </div>
    </section>
  );
}
