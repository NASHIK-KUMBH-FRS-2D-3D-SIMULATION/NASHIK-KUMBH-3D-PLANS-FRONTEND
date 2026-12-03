import { PLAN } from '../../domain/plan.js';
import { stepRegionId } from '../../domain/regions.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Button } from '../../ui/Button.jsx';

/**
 * Floating region bar displayed when a region is focused: name, counts, Details, Whole station, prev/next.
 */
export function RegionBar() {
  const currentRegion = useAppStore((s) => s.currentRegion);
  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const setTourActive = useAppStore((s) => s.setTourActive);
  const openDetails = useAppStore((s) => s.openDetails);

  if (!currentRegion) return null;
  const row = PLAN.regionRows.find((r) => r.zone.id === currentRegion);
  if (!row) return null;

  const step = (delta) => {
    setTourActive(false);
    setCurrentRegion(stepRegionId(currentRegion, delta, PLAN.zones));
  };

  return (
    <div id="focusbar" role="region" aria-label="Focused region controls">
      <Button
        className="nav"
        icon="chevL"
        title="Previous region"
        aria-label="Previous region"
        onClick={() => step(-1)}
      />
      <b>{row.zone.name}</b>
      <span className="fs">
        {row.n} cameras · {row.B} bullet · {row.D} dome · {row.P} PTZ · {row.jb} JB
      </span>
      <Button title="Open region quantities" onClick={() => openDetails(true, 'region')}>
        Details
      </Button>
      <Button
        title="Return to whole station view"
        onClick={() => {
          setTourActive(false);
          setCurrentRegion(null);
        }}
      >
        Whole station
      </Button>
      <Button
        className="nav"
        icon="chevR"
        title="Next region"
        aria-label="Next region"
        onClick={() => step(1)}
      />
    </div>
  );
}
