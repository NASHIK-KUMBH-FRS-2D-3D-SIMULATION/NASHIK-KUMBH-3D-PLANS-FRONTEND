/**
 * Shimmering skeleton of the station shown while the 3D view loads: tracks, platforms,
 * footbridges and buildings as soft placeholder blocks.
 * @param {{ fading?: boolean }} props
 */
export function SceneSkeleton({ fading = false }) {
  return (
    <div className={`skel ${fading ? 'out' : ''}`} role="status" aria-label="Loading 3D station">
      <div className="skel-stage" aria-hidden="true">
        <span className="sk sk-bld" style={{ left: '14%', top: '16%', width: '30%', height: '11%' }} />
        <span className="sk sk-bld" style={{ left: '48%', top: '14%', width: '14%', height: '13%' }} />
        <span className="sk sk-bld" style={{ left: '66%', top: '17%', width: '18%', height: '9%' }} />
        <span className="sk sk-plat" style={{ left: '8%', top: '34%', width: '58%', height: '6%' }} />
        <span className="sk sk-track" style={{ top: '43%' }} />
        <span className="sk sk-track" style={{ top: '46%' }} />
        <span className="sk sk-plat" style={{ left: '12%', top: '50%', width: '64%', height: '9%' }} />
        <span className="sk sk-track" style={{ top: '62%' }} />
        <span className="sk sk-track" style={{ top: '65%' }} />
        <span className="sk sk-plat" style={{ left: '20%', top: '69%', width: '58%', height: '6%' }} />
        <span className="sk sk-fob" style={{ left: '22%' }} />
        <span className="sk sk-fob" style={{ left: '31%' }} />
        <span className="sk sk-fob" style={{ left: '52%' }} />
        <span className="sk sk-fob" style={{ left: '63%' }} />
        <span className="sk sk-bld" style={{ left: '70%', top: '80%', width: '20%', height: '10%' }} />
      </div>
      <div className="skel-caption">
        <span className="skel-dot" aria-hidden="true" />
        Loading 3D station…
      </div>
    </div>
  );
}
