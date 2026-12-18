import { DEPT_SHEET } from '../../data/survey.js';
import { PLAN } from '../../domain/plan.js';

const TYPES = [
  ['B', 'Bullet'],
  ['P', 'PTZ'],
  ['D', 'Dome'],
  ['F', '4K'],
];

const sumOf = (rows) => {
  const t = { B: 0, P: 0, D: 0, F: 0 };
  for (const r of rows) for (const [k] of TYPES) t[k] += r.got[k] || 0;
  return { ...t, n: t.B + t.P + t.D + t.F };
};

/**
 * Camera Particulars tab (Nasik Road): the department's "Location Wise Camera Particulars", line for
 * line and in its order, each with the cameras the plan draws for it and a check that they agree;
 * the department summary; then the SNR additional cameras and the station total against the
 * agreed maximum.
 */
export function CameraParticulars() {
  if (!DEPT_SHEET) return null;
  const check = Object.fromEntries(PLAN.lineChecks.map((c) => [c.id, c]));
  const rows = [...PLAN.surveyLines]
    .sort((a, b) => (a.sl ?? 0) - (b.sl ?? 0))
    .map((l) => ({ ...l, got: check[l.id]?.got ?? {}, ok: !!check[l.id]?.ok }));
  const dept = rows.filter((r) => r.src !== 'A');
  const added = rows.filter((r) => r.src === 'A');
  const d = sumOf(dept);
  const a = sumOf(added);
  const all = sumOf(rows);
  const S = DEPT_SHEET.summary;
  const deptOk = d.B === S.B && d.P === S.P && d.D === S.D && d.F === S.F;

  const cells = (r) =>
    TYPES.map(([k]) => (
      <td key={k} className="n">
        {r.got[k] ? <b>{r.got[k]}</b> : '–'}
      </td>
    ));
  const sumRow = (label, t, cls = 'sum') => (
    <tr className={cls}>
      <td />
      <td>{label}</td>
      {TYPES.map(([k]) => (
        <td key={k} className="n">
          {t[k]}
        </td>
      ))}
      <td className="n">{t.n}</td>
      <td />
    </tr>
  );

  return (
    <div className="pane">
      <h3>
        {DEPT_SHEET.title} <span className="unit">· {DEPT_SHEET.source}</span>
      </h3>
      <table className="t t-part">
        <thead>
          <tr>
            <th style={{ width: 44 }}>Sl.</th>
            <th>Location</th>
            {TYPES.map(([k, n]) => (
              <th key={k} className="n" style={{ width: 70 }}>
                {n}
              </th>
            ))}
            <th className="n" style={{ width: 70 }}>
              Total
            </th>
            <th className="n" style={{ width: 92 }} title="The plan draws exactly these cameras for the line">
              On the plan
            </th>
          </tr>
        </thead>
        <tbody>
          {dept.map((r) => (
            <tr key={r.id}>
              <td>{r.sl}</td>
              <td>{r.text}</td>
              {cells(r)}
              <td className="n">{TYPES.reduce((s, [k]) => s + (r.got[k] || 0), 0)}</td>
              <td className="n">{r.ok ? <span className="ok">✓ drawn</span> : <span className="bad">check</span>}</td>
            </tr>
          ))}
          {sumRow('Summary (department)', d)}
        </tbody>
      </table>
      <p>
        Department summary: Bullet Cam {S.B} Nos · PTZ Cam {S.P} Nos · Dome Cam {S.D} Nos · 4K Cam {S.F} Nos · Total Cam at NK {S.n} Nos{' '}
        {deptOk ? <span className="ok">✓ matches the plan</span> : <span className="bad">does not match the plan</span>}
      </p>

      <h3>SNR additional cameras (not on the department sheet)</h3>
      <table className="t t-part">
        <thead>
          <tr>
            <th style={{ width: 44 }}>Sl.</th>
            <th>Location</th>
            {TYPES.map(([k, n]) => (
              <th key={k} className="n" style={{ width: 70 }}>
                {n}
              </th>
            ))}
            <th className="n" style={{ width: 70 }}>
              Total
            </th>
            <th className="n" style={{ width: 92 }}>
              On the plan
            </th>
          </tr>
        </thead>
        <tbody>
          {added.map((r) => (
            <tr key={r.id}>
              <td>{r.sl}</td>
              <td>{r.text.replace(/^SNR additional:\s*/, '')}</td>
              {cells(r)}
              <td className="n">{TYPES.reduce((s, [k]) => s + (r.got[k] || 0), 0)}</td>
              <td className="n">{r.ok ? <span className="ok">✓ drawn</span> : <span className="bad">check</span>}</td>
            </tr>
          ))}
          {sumRow('SNR additional', a)}
          {sumRow(`Total at Nasik Road (maximum ${DEPT_SHEET.max})`, all, 'grp')}
        </tbody>
      </table>
    </div>
  );
}
