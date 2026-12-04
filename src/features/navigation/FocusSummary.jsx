import { OFC_JOINTS } from '../../domain/ofcJoints.js';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const km = (m) => `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`;

/** What each legend kind is, its colour token and how much of it this station's plan has. */
const KINDS = {
  B: { name: 'Bullet cameras', color: 'var(--bullet)', count: () => PLAN.totals.all.B },
  D: { name: 'Dome cameras', color: 'var(--dome)', count: () => PLAN.totals.all.D },
  P: { name: 'PTZ cameras', color: 'var(--ptz)', count: () => PLAN.totals.all.P },
  F: { name: '4K analytics cameras', color: 'var(--frs)', count: () => PLAN.totals.all.F },
  pole: { name: 'GI poles', color: 'var(--pole)', count: () => PLAN.totals.poles },
  jb: { name: 'Junction boxes', color: 'var(--jb)', count: () => PLAN.totals.jbs },
  cat6: { name: 'Cat-6E', color: 'var(--cat6)', count: () => km(PLAN.totals.cat6RegionSumM) },
  ofc: { name: 'OFC', color: 'var(--ofc)', count: () => km(PLAN.totals.ofc.total) },
  joint: { name: 'OFC joints', color: '#ea580c', count: () => OFC_JOINTS.length },
};

/**
 * While legend items are highlighted: a slim bar naming each one with its count in this station's
 * plan (each removable), and "Show all".
 */
export function FocusSummary() {
  const focus = useAppStore((s) => s.legendFocus);
  const toggle = useAppStore((s) => s.setLegendFocus);
  const clear = useAppStore((s) => s.clearLegendFocus);
  if (!focus.length) return null;
  return (
    <div className="focus-sum" role="status" aria-label="Highlighted in the plan">
      <span className="fs-cap">Highlighted</span>
      {focus.map((k) =>
        KINDS[k] ? (
          <button key={k} type="button" className="fs-chip" title={`Stop highlighting ${KINDS[k].name}`} onClick={() => toggle(k)}>
            <i style={{ background: KINDS[k].color }} aria-hidden="true" />
            {KINDS[k].name}
            <b>{KINDS[k].count()}</b>
            <Icon name="x" size="sm" />
          </button>
        ) : null
      )}
      <button type="button" className="fs-all" onClick={clear}>
        Show all
      </button>
    </div>
  );
}
