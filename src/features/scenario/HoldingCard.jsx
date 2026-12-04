import { Icon } from '../../ui/icons.jsx';
import { scenarioRunner } from './scenarioRunner.js';

const fmt = (n) => Math.round(n).toLocaleString('en-IN');

/** What the holding areas are doing, in plain words. */
function holdingStatus(h) {
  if (h.mode === 'hold') return h.pct >= 98 ? 'Full: people arriving now go straight into the station' : `Holding people arriving from the road: ${fmt(h.people)} waiting`;
  if (h.mode === 'release') return `Letting people through: ${fmt(h.people)} left, empty in about ${h.clearMin} min`;
  return 'Not in use: people go straight into the station';
}

/**
 * Holding areas (tender: holding-area mobilisation): how full they are and one button for the next
 * step — start holding people, or let them through to the platforms in batches.
 * @param {{ h: any, compact?: boolean }} props
 */
export function HoldingCard({ h, compact = false }) {
  const holding = h.mode === 'hold';
  return (
    <div className={`act act-wide hold-card ${holding ? 'on-hold' : ''} ${compact ? 'compact' : ''}`}>
      <span className="act-t">
        <Icon name="building" size="sm" />
        Holding areas
        <span className={`hold-mode m-${h.mode}`}>{holding ? 'Holding' : h.mode === 'release' ? 'Letting through' : 'Not in use'}</span>
      </span>
      <small>{holdingStatus(h)}</small>
      <span className="hold-bar">
        <span className={`fill lv-${h.level}`} aria-hidden="true">
          <i style={{ width: `${Math.min(100, h.pct)}%` }} />
        </span>
        <b>
          {fmt(h.people)} / {fmt(h.cap)}
        </b>
      </span>
      <div className="row">
        {holding ? (
          <button type="button" className="btn primary" disabled={h.people < 1} onClick={() => scenarioRunner.setHolding('release')} title="People walk on to the platforms in steady batches">
            Let people through
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => scenarioRunner.setHolding('hold')} title="People arriving from the road wait in the holding areas instead of going into the station">
            {h.mode === 'release' ? 'Hold again' : 'Start holding people'}
          </button>
        )}
      </div>
    </div>
  );
}
