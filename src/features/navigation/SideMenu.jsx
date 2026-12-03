import { useEffect, useRef, useState } from 'react';
import { GATES } from '../../data/gates.js';
import { PLAN } from '../../domain/plan.js';
import { signOut } from '../../app/auth.js';
import { navigate, ROUTES } from '../../app/router.js';
import { BRAND } from '../../resources/brand.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Brand } from '../../ui/Brand.jsx';
import { Search } from '../search/Search.jsx';
import { Icon } from '../../ui/icons.jsx';

/** Region tree groups (tour order kept inside each group). */
const REGION_GROUPS = [
  { id: 'stn', name: 'Station building & entries', zones: ['STN', 'NBLD', 'ENT2', 'ENT1', 'EXPK', 'PCL'] },
  { id: 'pf', name: 'Platforms', zones: ['PF1', 'PF23', 'PF4', 'PF4B'] },
  { id: 'fob', name: 'Foot over bridges', zones: ['FOB1', 'FOB2', 'FOB3', 'FOB4', 'FOB5'] },
  { id: 'ha', name: 'Holding areas', zones: ['HOP', 'HA1', 'HA2'] },
  { id: 'yd', name: 'Yards & approaches', zones: ['YD1', 'YD2', 'YD3', 'YD4', 'GDS', 'LCR'] },
];

const ROW_BY_ZONE = Object.fromEntries(PLAN.regionRows.map((r) => [r.zone.id, r]));
const groupOf = (zoneId) => REGION_GROUPS.find((g) => g.zones.includes(zoneId))?.id ?? null;

/**
 * Collapsible region tree: group rows, child regions under a guide line.
 * @param {{ currentRegion: string | null, onPick: (zoneId: string) => void }} props
 */
function RegionTree({ currentRegion, onPick }) {
  const [openGroups, setOpenGroups] = useState(() => new Set([groupOf(currentRegion) ?? 'stn']));

  // Expand the group of a newly focused region (state adjusted during render, no effect)
  const [seenRegion, setSeenRegion] = useState(currentRegion);
  if (currentRegion !== seenRegion) {
    setSeenRegion(currentRegion);
    const g = groupOf(currentRegion);
    if (g && !openGroups.has(g)) setOpenGroups(new Set(openGroups).add(g));
  }

  const toggle = (id) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ul className="rtree" role="tree" aria-label="Station regions">
      {REGION_GROUPS.map((g) => {
        const open = openGroups.has(g.id);
        const hasCurrent = g.zones.includes(currentRegion ?? '');
        return (
          <li key={g.id} role="treeitem" aria-expanded={open} className={hasCurrent ? 'cur' : ''}>
            <button type="button" className="rtree-group" onClick={() => toggle(g.id)}>
              <Icon name={open ? 'chevD' : 'chevR'} size="sm" />
              <span>{g.name}</span>
            </button>
            {open ? (
              <ul role="group">
                {g.zones.map((z) => {
                  const r = ROW_BY_ZONE[z];
                  if (!r) return null;
                  const on = currentRegion === z;
                  return (
                    <li key={z} role="treeitem" aria-selected={on}>
                      <button
                        type="button"
                        className={on ? 'on' : ''}
                        aria-current={on ? 'true' : undefined}
                        title={r.zone.sub}
                        onClick={() => onPick(z)}
                      >
                        <i style={{ background: r.zone.col }} aria-hidden="true" />
                        <span>{r.zone.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Left slide-out menu holding every secondary control so the plan keeps the full screen.
 * @param {{ onJumpToPoint?: (pointId: string) => void }} props
 */
export function SideMenu({ onJumpToPoint }) {
  const open = useAppStore((s) => s.menuOpen);
  const setMenuOpen = useAppStore((s) => s.setMenuOpen);
  const currentRegion = useAppStore((s) => s.currentRegion);
  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const setTourActive = useAppStore((s) => s.setTourActive);
  const openDetails = useAppStore((s) => s.openDetails);

  const panelRef = useRef(null);
  const close = () => setMenuOpen(false);

  useEffect(() => {
    if (open) panelRef.current?.querySelector('button')?.focus();
  }, [open]);

  const goRegion = (id) => {
    setTourActive(false);
    setCurrentRegion(currentRegion === id ? null : id);
    close();
  };

  return (
    <>
      <div className={`sm-scrim ${open ? 'open' : ''}`} onClick={close} aria-hidden="true" />
      <aside
        id="sidemenu"
        ref={panelRef}
        className={open ? 'open' : ''}
        aria-label="Menu"
        aria-hidden={!open}
        inert={!open || undefined}
      >
        <div className="sm-head">
          <Brand variant="compact" />
          <div className="sm-title">
            <b>{BRAND.short}</b>
            <small>{BRAND.product}</small>
          </div>
          <button type="button" className="ibtn" title="Close menu" aria-label="Close menu" onClick={close}>
            <Icon name="x" />
          </button>
        </div>

        <div className="sm-body">
          <div className="sm-search">
            <Search onJumpToPoint={onJumpToPoint} onPicked={close} />
          </div>

          <nav className="sm-nav" aria-label="Main">
            <button
              type="button"
              className="sm-item"
              title="Top view of the whole station"
              onClick={() => {
                setTourActive(false);
                setSelectedPointId(null);
                setCurrentRegion(null);
                close();
              }}
            >
              <Icon name="home" />
              <span>Overview</span>
            </button>
            <button
              type="button"
              className="sm-item"
              title="Materials and quantities, region-wise quantities, OFC cable, camera list"
              onClick={() => {
                openDetails(true, currentRegion ? 'region' : 'bom');
                close();
              }}
            >
              <Icon name="list" />
              <span>Details</span>
              <Icon name="chevR" size="sm" />
            </button>
            <button
              type="button"
              className="sm-item"
              title="Sign out and return to the login screen"
              onClick={() => {
                close();
                signOut();
                navigate(ROUTES.login);
              }}
            >
              <Icon name="logout" />
              <span>Sign out</span>
            </button>
          </nav>

          <section className="sm-sec" aria-label="Regions">
            <h3>Regions</h3>
            <RegionTree currentRegion={currentRegion} onPick={goRegion} />
          </section>

          <section className="sm-sec" aria-label="Entries and exits">
            <h3>
              Entries &amp; exits <small>{GATES.length}</small>
            </h3>
            <ul className="gate-list">
              {GATES.map((g) => (
                <li key={g.id}>
                  <button type="button" title={`${g.side} · go to ${g.zone}`} onClick={() => {
                      setTourActive(false);
                      setCurrentRegion(g.zone);
                      close();
                    }}>
                    <span>{g.name}</span>
                    <em className={`use use-${g.use}`}>{g.use === 'both' ? 'In · Out' : g.use === 'in' ? 'In' : 'Out'}</em>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="sm-foot">
          <small>{BRAND.company}</small>
          <small>Tender BSL-N-SNT-20-2026-27</small>
        </div>
      </aside>
    </>
  );
}
