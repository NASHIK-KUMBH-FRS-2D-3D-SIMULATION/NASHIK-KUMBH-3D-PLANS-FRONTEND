import { useAppStore } from '../../store/useAppStore.js';
import { useStations } from './useStations.js';
import { fmt, LEVEL_WORD, needs, PLACE_WORD } from './words.js';

const ORDER = ['normal', 'busy', 'crowded', 'critical'];
/**
 * Which station needs attention first: the worst situation anywhere — how bad, then people too
 * close to a platform edge (the most dangerous place to be crowded), then how full its worst spot is.
 */
const rank = (s) => ORDER.indexOf(s.level) * 1e7 + (s.edge > 0 ? 1e6 + s.edge : 0) + (s.hotspot?.pct ?? s.pct);

/**
 * All five stations at a glance (tender Ch. IV item 2), in everyday words: how full each station
 * is, its most crowded place and what needs action. A row opens the station window (the station
 * end to end). `compact` (the read-only summary page) shows the same rows without opening anything.
 * @param {{ from?: { snap: any, network: any }, compact?: boolean }} props
 */
export function AllStations({ from, compact = false }) {
  const rows = useStations(from);
  const open = useAppStore((s) => s.setStationDetail);
  if (!rows.length) return null;
  const worst = rows.filter((r) => r.s).sort((a, b) => rank(b.s) - rank(a.s))[0];
  const first = worst?.s;
  return (
    <div className={`all-stn ${compact ? 'compact' : ''}`}>
      {first && first.level !== 'normal' ? (
        <p className={`all-head lv-${first.level}`}>
          Look first at <b>{worst.station.en}</b>:{' '}
          {first.edge > 0 ? `${fmt(first.edge)} people too close to the platform edge` : first.hotspot ? `${first.hotspot.name} is ${PLACE_WORD[first.hotspot.level]}` : LEVEL_WORD[first.level].toLowerCase()}
        </p>
      ) : first ? (
        <p className="all-head lv-normal">All five stations have room.</p>
      ) : null}
      <table className="dt stn-t">
        <thead>
          <tr>
            <th>Station</th>
            <th>How it is</th>
            <th>Busiest place</th>
            {compact ? null : <th>Needs action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ station, current, s }) => {
            const f = s ? needs(s) : [];
            const clickable = !compact && !!s;
            const go = () => open(station.id);
            return (
              <tr
                key={station.id}
                className={`${clickable ? 'link-row' : ''} ${current ? 'cur' : ''}`}
                tabIndex={clickable ? 0 : undefined}
                title={clickable ? `${station.en}: open the station window` : undefined}
                onClick={clickable ? go : undefined}
                onKeyDown={clickable ? (e) => e.key === 'Enter' && go() : undefined}
              >
                <td>
                  <b>{station.en}</b>
                  {current ? <small>shown now</small> : null}
                </td>
                {s ? (
                  <>
                    <td className="occ">
                      <b className={`word lv-${s.level}`}>{LEVEL_WORD[s.level]}</b>
                      <small>{fmt(s.inside)} people inside</small>
                    </td>
                    <td>
                      {s.hotspot ? (
                        <>
                          {s.hotspot.name} <small className={`word lv-${s.hotspot.level}`}>{PLACE_WORD[s.hotspot.level]}</small>
                        </>
                      ) : (
                        'Room everywhere'
                      )}
                    </td>
                    {compact ? null : (
                      <td className="act-on">
                        {f.length ? (
                          f.map(([k, t]) => (
                            <span key={t} className={`need ${k}`}>
                              {t}
                            </span>
                          ))
                        ) : (
                          <span className="need ok">Nothing</span>
                        )}
                      </td>
                    )}
                  </>
                ) : (
                  <td colSpan={compact ? 2 : 3} className="muted">
                    Starting…
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="dr-foot">The same crowd is simulated at all five stations, each on its own plan.{compact ? '' : ' Click a station to see it end to end.'}</p>
    </div>
  );
}
