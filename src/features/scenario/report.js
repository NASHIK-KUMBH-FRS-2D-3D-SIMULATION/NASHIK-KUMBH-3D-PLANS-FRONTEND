import { STATION } from '../../data/station.js';
import { ASSUMPTIONS, EVENTS, levelOf, WATCH } from '../../domain/crowdScenario.js';
import { snrXLlogo } from '../../resources/images.js';

/**
 * Crowd report (tender Ch. IV item 7: "unified 3D reporting"): one printable page of the running
 * simulation — the situation, how full every area is and was at its busiest, waiting times, flow,
 * the holding areas, and every alert with its suggested action. Goes straight to the browser's
 * print window (Print, or Save as PDF); nothing is sent anywhere.
 */

const fmt = (n) => Math.round(n ?? 0).toLocaleString('en-IN');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mins = (m) => (m == null ? '—' : m < 1 ? 'under 1 min' : `${m} min`);
const LEVEL = { normal: 'Normal', busy: 'Busy', crowded: 'Crowded', critical: 'Over capacity' };
const pct = (p) => `<span class="pc lv-${levelOf(p)}">${p}%</span>`;

/** The report's HTML (a complete document). */
export function reportHtml(v, now = new Date()) {
  const P = v.params ?? {};
  const events = EVENTS.filter((e) => P.events?.[e.id]).map((e) => e.label);
  const focus = (P.focus ?? []).map((id) => v.areas.find((a) => a.id === id)?.name ?? id);
  const logo = new URL(snrXLlogo, window.location.href).href;
  const b = v.flow.bridges;
  const h = v.holding;
  const alerts = [...v.alerts].reverse();

  const rows = v.areas
    .map(
      (a) => `<tr><td>${esc(a.name)}${a.edgePeak?.n >= WATCH.edgePeople ? `<small>Most too close to the edge: ${fmt(a.edgePeak.n)} at ${esc(a.edgePeak.clock)}</small>` : ''}</td><td class="n">${fmt(a.cap)}</td><td class="n">${fmt(a.people)}${a.edge >= WATCH.edgePeople ? `<small class="edge">${fmt(a.edge)} too close to the edge</small>` : ''}</td><td class="n">${pct(a.pct)}</td>
      <td class="n">${mins(a.avgMin)}${a.longestMin ? `<small>longest ${a.longestMin} min</small>` : ''}</td>
      <td class="n">${a.peak ? `${pct(a.peak.pct)}<small>at ${esc(a.peak.clock)}</small>` : '—'}</td></tr>`
    )
    .join('');

  const gates = v.flow.gates
    .map((g) => {
      const total = v.entries.find((e) => e.id === g.id)?.count;
      const out = v.exits.find((e) => e.id === g.id)?.count;
      return `<tr><td>${esc(g.name)}<small>${esc(g.side)}</small></td><td class="n">${g.use === 'out' ? '—' : fmt(g.inPerMin)}</td><td class="n">${g.use === 'in' ? '—' : fmt(g.outPerMin)}</td>
      <td class="n">${total == null ? '—' : fmt(total)}</td><td class="n">${out == null ? '—' : fmt(out)}</td></tr>`;
    })
    .join('');

  const alertRows = alerts.length
    ? alerts
        .map(
          (a) => `<tr class="lv-${esc(a.level)}"><td class="tm">${esc(a.clock)}</td><td><b>${esc(a.type)}</b><small>${esc(a.location)}${a.note ? ` · ${esc(a.note)}` : ''}</small></td>
          <td class="n">${a.pct == null ? '—' : `${pct(a.pct)}${a.projected ? `<small>${a.projected}% after train</small>` : ''}`}</td><td>${esc(a.action)}</td></tr>`
        )
        .join('')
    : '<tr><td colspan="4" class="empty">No alerts in this run.</td></tr>';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(STATION.en)} · Crowd report ${esc(v.clock)}</title>
<style>
  :root { --ink:#0f172a; --ink2:#475569; --muted:#94a3b8; --line:#dbe1e8; --paper:#f4f6f8; --accent:#1d4ed8;
          --normal:#16a34a; --busy:#d97706; --crowded:#ea580c; --critical:#dc2626; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font: 13px/1.5 'Segoe UI', Roboto, Arial, sans-serif; font-variant-numeric: tabular-nums; }
  .page { max-width: 900px; margin: 24px auto; padding: 32px 36px; background: #fff; border: 1px solid var(--line); border-radius: 12px; }
  .bar { position: sticky; top: 0; display: flex; justify-content: center; gap: 8px; padding: 12px; background: var(--ink); }
  .bar button { height: 36px; padding: 0 18px; border: 0; border-radius: 8px; font: inherit; font-weight: 600; cursor: pointer; }
  .bar .go { background: #fff; color: var(--ink); }
  .bar .x { background: transparent; color: #cbd5e1; border: 1px solid #334155; }
  header { display: flex; align-items: center; gap: 18px; padding-bottom: 16px; border-bottom: 2px solid var(--ink); }
  header img { height: 40px; }
  header h1 { margin: 0; font-size: 20px; }
  header p { margin: 2px 0 0; color: var(--ink2); }
  .sim { margin-left: auto; padding: 4px 10px; border-radius: 999px; background: #fef3c7; color: #92400e; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; }
  h2 { margin: 26px 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: .05em; color: var(--ink2); }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .kpi { padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; }
  .kpi b { display: block; font-size: 20px; }
  .kpi small { color: var(--ink2); }
  .status { display: flex; gap: 12px; align-items: center; margin-top: 18px; padding: 12px 16px; border-radius: 10px; border-left: 5px solid var(--lv); background: color-mix(in srgb, var(--lv) 8%, #fff); }
  .status b { font-size: 15px; }
  dl { display: grid; grid-template-columns: 200px 1fr; gap: 4px 16px; margin: 0; }
  dt { color: var(--ink2); }
  dd { margin: 0; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 7px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
  th { font-size: 10.5px; text-transform: uppercase; letter-spacing: .04em; color: var(--ink2); background: var(--paper); }
  .n { text-align: right; white-space: nowrap; }
  td small { display: block; color: var(--ink2); font-size: 11px; font-weight: 400; }
  .tm { white-space: nowrap; color: var(--ink2); }
  .pc { font-weight: 700; color: var(--lv); }
  .lv-normal { --lv: var(--normal); } .lv-busy { --lv: var(--busy); } .lv-crowded { --lv: var(--crowded); } .lv-critical { --lv: var(--critical); } .lv-info { --lv: var(--muted); }
  tr[class^="lv-"] td:first-child { box-shadow: inset 4px 0 0 var(--lv); }
  .empty { color: var(--ink2); text-align: center; }
  td small.edge { color: var(--critical); font-weight: 600; }
  ul { margin: 0; padding-left: 20px; }
  li { margin: 3px 0; }
  .note { margin-top: 26px; padding-top: 12px; border-top: 1px solid var(--line); color: var(--ink2); font-size: 11.5px; }
  @media (max-width: 640px) { .page { margin: 0; padding: 18px; border-radius: 0; } .kpis { grid-template-columns: 1fr 1fr; } dl { grid-template-columns: 1fr; } }
  @media print {
    body { background: #fff; }
    .bar { display: none; }
    .page { margin: 0; padding: 0; border: 0; max-width: none; }
    h2 { break-after: avoid; }
    tr { break-inside: avoid; }
    .status, .kpi, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style></head>
<body>
<div class="bar"><button class="go" onclick="window.print()">Print / Save as PDF</button><button class="x" onclick="window.close()">Close</button></div>
<main class="page">
  <header>
    <img src="${esc(logo)}" alt="SNR EDatas">
    <div><h1>${esc(STATION.en)} Railway Station · Crowd report</h1>
    <p>Nashik Simhastha Kumbh Mela 2027 · Simulated time ${esc(v.clock)} · Printed ${esc(now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</p></div>
    <span class="sim">Simulated</span>
  </header>

  <div class="status lv-${esc(v.level)}"><b>${esc(LEVEL[v.level] ?? v.level)}</b>
    <span>${v.hotspot ? `Busiest: ${esc(v.hotspot.name)} at ${v.hotspot.pct}%.` : 'All areas within capacity.'} Station ${v.pct}% full.${v.next ? ` Next train: ${esc(v.next.name)} ${v.next.inMin ? `in ${v.next.inMin} min` : 'arriving'}, ${fmt(v.next.alight)} getting off.` : ''}</span></div>

  <h2>At a glance</h2>
  <div class="kpis">
    <div class="kpi"><b>${fmt(v.inside)}</b><small>inside now · ${v.pct}% of ${fmt(v.capacity)}</small></div>
    <div class="kpi"><b>${v.peak ? `${v.peak.pct}%` : '—'}</b><small>busiest${v.peak ? ` at ${esc(v.peak.clock)} (${fmt(v.peak.people)} people)` : ''}</small></div>
    <div class="kpi"><b>${fmt(v.entered)} / ${fmt(v.exited)}</b><small>entered / left so far</small></div>
    <div class="kpi"><b>${v.trainsArrived} / ${v.trainsDeparted}</b><small>trains in / out · ${fmt(v.offTrains)} got off, ${fmt(v.onTrains)} boarded</small></div>
  </div>

  <h2>Situation simulated</h2>
  <dl>
    <dt>Crowd level</dt><dd>${esc(P.label ?? '—')}${P.hint ? ` (${esc(P.hint)})` : ''}</dd>
    <dt>Area</dt><dd>${focus.length ? esc(focus.join(', ')) : 'Entire station'}</dd>
    <dt>Trains per hour</dt><dd>${fmt(P.trainsArrive)} arriving · ${fmt(P.trainsDepart)} departing</dd>
    <dt>People entering</dt><dd>${fmt(P.entryPerMin)} per minute</dd>
    <dt>Getting off each train</dt><dd>${fmt(P.alightPerTrain)}</dd>
    <dt>Station capacity</dt><dd>${fmt(P.capacity)} (${ASSUMPTIONS.personsPerM2} person per m²)</dd>
    <dt>Events</dt><dd>${events.length ? esc(events.join('; ')) : 'None'}${v.holdEntry ? ' · entry held at the gates now' : ''}</dd>
  </dl>

  <h2>Areas</h2>
  <table><thead><tr><th>Area</th><th class="n">Capacity</th><th class="n">Now</th><th class="n">Occupancy</th><th class="n">Time here</th><th class="n">Busiest</th></tr></thead>
  <tbody>${rows}</tbody></table>

  ${
    h
      ? `<h2>Holding areas (outside the station)</h2>
  <dl>
    <dt>Status</dt><dd>${h.mode === 'hold' ? 'Holding people arriving from the road' : h.mode === 'release' ? `Letting people through · empty in about ${h.clearMin} min` : 'Not in use'}</dd>
    <dt>People held</dt><dd>${fmt(h.people)} of ${fmt(h.cap)} (${h.pct}%)</dd>
    <dt>Waiting time</dt><dd>${h.people ? `average ${mins(h.avgMin)}, longest ${mins(h.longestMin)}` : '—'}</dd>
    <dt>Busiest</dt><dd>${h.peak ? `${h.peak.pct}% at ${esc(h.peak.clock)}` : '—'}</dd>
  </dl>`
      : ''
  }

  <h2>Flow now (people per minute)</h2>
  <dl>
    <dt>${esc(b.name)}</dt><dd>${fmt(b.toPlatforms)} towards the platforms · ${fmt(b.toExits)} leaving · ${b.pct}% of ${fmt(b.capPerMin)}${b.twoWay ? ' · <span class="pc lv-crowded">two-way crowding</span>' : ''}${b.closed ? ' · one bridge closed' : ''}</dd>
  </dl>
  <table style="margin-top:10px"><thead><tr><th>Entry / exit</th><th class="n">In / min</th><th class="n">Out / min</th><th class="n">Entered</th><th class="n">Left</th></tr></thead>
  <tbody>${gates}</tbody></table>

  ${
    v.evac
      ? `<h2>Evacuation</h2>
  <dl>
    <dt>Area</dt><dd>${esc(v.evac.name)} · started ${esc(v.evac.clock)}${v.evac.active ? '' : ' · ended'}</dd>
    <dt>People to move</dt><dd>${fmt(v.evac.start)}${v.evac.cleared ? '' : ` · ${fmt(v.evac.people)} still to leave`}</dd>
    <dt>Cleared</dt><dd>${v.evac.cleared ? `${esc(v.evac.clearedClock)} — took ${v.evac.tookMin} min` : 'Not yet'}</dd>
    <dt>Exit routes</dt><dd>${esc(v.evac.exits.join('; '))}</dd>
    <dt>Trains held outside</dt><dd>${v.evac.heldTrains}</dd>
  </dl>`
      : ''
  }

  <h2>Breakdowns and blockages (${v.incidents.length})</h2>
  ${
    v.incidents.length
      ? `<table><thead><tr><th>Spotted</th><th>What</th><th class="n">Put right</th><th class="n">Took</th><th>Way round</th></tr></thead><tbody>${v.incidents
          .map(
            (i) => `<tr class="lv-${i.open ? 'crowded' : 'info'}"><td class="tm">${esc(i.clock)}</td><td><b>${esc(i.typeLabel)}</b><small>${esc(i.name)} · camera ${esc(i.camera ?? '—')}</small></td>
          <td class="n">${i.open ? '<span class="pc lv-crowded">Still open</span>' : esc(i.fixedClock)}</td><td class="n">${i.mins} min</td><td>${i.diverted ? `<b>Diverted to ${esc(i.to.name)}</b> at ${esc(i.divertedClock)}` : esc(i.reroute.replace(/\.$/, ''))}</td></tr>`
          )
          .join('')}</tbody></table>`
      : '<p>None in this run.</p>'
  }

  <h2>AI video analytics alerts (${v.ai.events.length}) <small style="text-transform:none;letter-spacing:0">— simulated demo events</small></h2>
  ${
    v.ai.events.length
      ? `<table><thead><tr><th>Time</th><th>Alert</th><th>Camera</th><th class="n">Sure</th><th>Status</th></tr></thead><tbody>${[...v.ai.events]
          .reverse()
          .map(
            (e) => `<tr class="lv-${esc(e.level)}"><td class="tm">${esc(e.clock)}</td><td><b>${esc(e.label)}</b><small>${esc(e.place)} · ${esc(e.action)}</small></td><td>${esc(e.camId)}</td><td class="n">${e.conf}%</td>
          <td>${e.status === 'open' ? '<span class="pc lv-crowded">Open</span>' : `Done ${esc(e.doneClock)}`}</td></tr>`
          )
          .join('')}</tbody></table>`
      : '<p>None in this run.</p>'
  }

  <h2>What to do now</h2>
  <ul>${v.advice.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>

  <h2>Alerts and suggested actions (${alerts.length})</h2>
  <table><thead><tr><th>Time</th><th>Alert</th><th class="n">Occupancy</th><th>Suggested action</th></tr></thead>
  <tbody>${alertRows}</tbody></table>

  <p class="note">SIMULATED — a planning model of the station, not live CCTV or analytics data. Capacity ${ASSUMPTIONS.personsPerM2} person per m² of walkable area; crowd levels ${ASSUMPTIONS.levels.join(' / ')}% of capacity;
  long wait = ${WATCH.longWaitPeople}+ people waiting over ${WATCH.longWaitMin} min; sudden rise = up ${WATCH.surgePts}% of capacity within ${Math.round(WATCH.surgeWindowS / 60)} min. ${esc(ASSUMPTIONS.note)}. Suggested actions are operational suggestions, not a standard.</p>
</main>
</body></html>`;
}

/**
 * Print the report: it is laid out in a hidden frame and the browser's print window opens straight
 * away (where it can also be saved as PDF). Nothing opens in a new tab.
 * @param {any} v scenario snapshot
 */
export function printReport(v) {
  if (!v) return;
  const frame = document.createElement('iframe');
  frame.title = 'Crowd report';
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', visibility: 'hidden' });
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  win.document.open();
  win.document.write(reportHtml(v));
  win.document.close();
  const done = () => frame.remove();
  const go = () => {
    win.addEventListener('afterprint', () => setTimeout(done, 500));
    win.focus();
    win.print();
    // Some browsers do not report the end of printing: tidy up later anyway
    setTimeout(done, 120000);
  };
  // Print once the logo has loaded, so it is on the page
  const img = win.document.querySelector('img');
  if (img && !img.complete) img.onload = img.onerror = go;
  else setTimeout(go, 50);
}
