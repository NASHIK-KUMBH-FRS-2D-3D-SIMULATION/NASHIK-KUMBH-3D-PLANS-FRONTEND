import { useEffect, useMemo, useRef, useState } from 'react';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';

/**
 * Search box across cameras (NK-...), points (P001), labels, regions, and junction boxes (JB-...).
 * @param {{ onJumpToPoint?: (pointId: string) => void, onPicked?: () => void }} props
 */
export function Search({ onJumpToPoint, onPicked }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const setTourActive = useAppStore((s) => s.setTourActive);

  useEffect(() => {
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const zoneHits = PLAN.zones
      .filter((z) => `${z.name} ${z.id}`.toLowerCase().includes(q))
      .map((z) => ({ kind: 'zone', zone: z }));

    const pointHits = PLAN.points
      .filter((p) => {
        const camIds = p.cameras.map((c) => c.id).join(' ');
        return `${p.label} ${p.id} ${camIds} ${p.jbId}`.toLowerCase().includes(q);
      })
      .map((p) => ({ kind: 'point', point: p }));

    return [...zoneHits, ...pointHits].slice(0, 40);
  }, [query]);

  const handleSelect = (hit) => {
    setOpen(false);
    setTourActive(false);
    if (hit.kind === 'zone') {
      setSelectedPointId(null);
      setCurrentRegion(hit.zone.id);
    } else {
      setCurrentRegion(hit.point.zone);
      setSelectedPointId(hit.point.id);
      onJumpToPoint?.(hit.point.id);
    }
    setQuery('');
    onPicked?.();
  };

  return (
    <div className="dd" ref={rootRef}>
      <input
        id="q"
        className="search-input"
        type="search"
        placeholder="Find camera, point or place…"
        aria-label="Search cameras, points, regions or junction boxes"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(e.target.value.trim().length >= 2);
        }}
        onFocus={() => {
          if (query.trim().length >= 2) setOpen(true);
        }}
      />
      {open && query.trim().length >= 2 ? (
        <div id="results" role="listbox" aria-label="Search results">
          {hits.length ? (
            hits.map((hit) =>
              hit.kind === 'zone' ? (
                <button
                  key={`z-${hit.zone.id}`}
                  type="button"
                  className="search-hit"
                  onClick={() => handleSelect(hit)}
                >
                  <b>{hit.zone.name}</b>
                  <br />
                  <small>Region · {hit.zone.id}</small>
                </button>
              ) : (
                <button
                  key={`p-${hit.point.id}`}
                  type="button"
                  className="search-hit"
                  onClick={() => handleSelect(hit)}
                >
                  <span>{hit.point.label}</span>
                  <br />
                  <small>
                    {hit.point.cameras.map((c) => c.id).join(', ')} · {hit.point.jbId} ·{' '}
                    {PLAN.zoneById[hit.point.zone].name}
                  </small>
                </button>
              )
            )
          ) : (
            <div className="search-empty">
              <small>No match</small>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
