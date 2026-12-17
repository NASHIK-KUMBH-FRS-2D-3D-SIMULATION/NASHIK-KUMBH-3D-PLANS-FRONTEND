import { AI_KINDS, camerasFor } from './analytics.js';
import { ASSETS } from './assets.js';
import { describe, expect, it } from 'vitest';
import { addSurgeTrain, aiMarks, closedWays, EVENTS, MAINTENANCE_FOB, closeAiEvent, createScenario, sendAiEvent, setAiAuto, defaultCapacity, DIVERT_RECOVERY, divertIncident, endEvacuation, EVAC_AREAS, evacMark, startEvacuation, EDGE_SHARE, edgeCounts, fixIncident, HOLDING, incidentMarks, randomIncident, reportIncident, levelOf, PRESETS, run, setHolding, snapshot, stationAreas, updateParams, WATCH } from './crowdScenario.js';

describe('crowd scenario (simulated)', () => {
  it('measures walkable areas from the plan and derives a capacity', () => {
    const areas = stationAreas();
    expect(areas.map((a) => a.id)).toEqual(['HALL', 'FOB', 'PF1', 'PF23', 'PF4']);
    for (const a of areas) expect(a.m2).toBeGreaterThan(500);
    expect(defaultCapacity(areas)).toBeGreaterThan(10000);
  });

  it('keeps people conserved: inside = already inside + entered − exited', () => {
    const s = run(createScenario(PRESETS.moderate), 3600);
    const v = snapshot(s);
    expect(Math.abs(v.inside - (s.initial + v.entered - v.exited))).toBeLessThanOrEqual(2);
    expect(v.trainsArrived).toBeGreaterThanOrEqual(9);
    expect(v.trainsDeparted).toBeGreaterThanOrEqual(v.trainsArrived - 1);
  });

  it('heavy crowd fills the station far more than light', () => {
    const light = snapshot(run(createScenario(PRESETS.light), 3600));
    const heavy = snapshot(run(createScenario(PRESETS.heavy), 3600));
    expect(heavy.inside).toBeGreaterThan(light.inside * 4);
    expect(light.level).toBe('normal');
  });

  it('holding entry stops people coming in at the gates', () => {
    const s = run(createScenario(PRESETS.moderate), 600);
    s.holdEntry = true;
    const before = s.entered;
    const off = s.offTrains;
    run(s, 120);
    // only train passengers add to "entered" while the gates are held
    expect(s.entered - before).toBeCloseTo(s.offTrains - off, 0);
  });

  it('a crowded extra train is forecast and raises the platform level', () => {
    const s = run(createScenario({ ...PRESETS.heavy, capacity: 20000 }), 600);
    addSurgeTrain(s, 'PF1');
    const v = snapshot(s);
    expect(v.next.extra || s.trains.some((t) => t.extra)).toBe(true);
    run(s, 300);
    const after = snapshot(s);
    expect(after.areas.find((a) => a.id === 'PF1').pct).toBeGreaterThan(0);
    expect(after.advice.length).toBeGreaterThan(0);
  });

  it('changing trains per hour reschedules future trains', () => {
    const s = createScenario(PRESETS.light);
    run(s, 60);
    updateParams(s, { trainsPerHour: 20 });
    const future = s.trains.filter((t) => t.tArr > s.t && t.tArr < s.t + 3600);
    expect(future.length).toBeGreaterThanOrEqual(19);
  });

  it('grades levels by percentage of capacity', () => {
    expect([levelOf(10), levelOf(70), levelOf(90), levelOf(120)]).toEqual(['normal', 'busy', 'crowded', 'critical']);
  });
});

describe('entries, exits, focus and alerts', () => {
  it('splits gate counts by entry / exit and keeps totals consistent', async () => {
    const { GATES } = await import('../data/gates.js');
    const inSum = GATES.reduce((a, g) => a + g.inShare, 0);
    const outSum = GATES.reduce((a, g) => a + g.outShare, 0);
    expect(inSum).toBeCloseTo(1, 5);
    expect(outSum).toBeCloseTo(1, 5);
    const v = snapshot(run(createScenario(PRESETS.moderate), 1800));
    const gatesIn = v.entries.reduce((a, e) => a + e.count, 0);
    expect(Math.abs(gatesIn + v.offTrains - v.entered)).toBeLessThanOrEqual(GATES.length);
    const gatesOut = v.exits.reduce((a, e) => a + e.count, 0);
    expect(Math.abs(gatesOut + v.onTrains - v.exited)).toBeLessThanOrEqual(GATES.length);
  });

  it('a focused heavy crowd loads the chosen platform, not the others', () => {
    const v = snapshot(run(createScenario({ ...PRESETS.heavy, focus: ['PF1'] }), 1800));
    const pct = Object.fromEntries(v.areas.map((a) => [a.id, a.pct]));
    expect(pct.PF1).toBeGreaterThan(pct.PF4 * 2);
    expect(pct.PF1).toBeGreaterThan(pct.PF23 * 2);
  });

  it('raises crush / stampede alerts in a heavy crowd and none in a light one', () => {
    const heavy = snapshot(run(createScenario(PRESETS.heavy), 1800));
    expect(heavy.alerts.some((a) => a.level === 'critical')).toBe(true);
    expect(heavy.alerts[0].clock).toMatch(/^\d\d:\d\d$/);
    const light = snapshot(run(createScenario(PRESETS.light), 1800));
    expect(light.alerts.filter((a) => a.level === 'critical' || a.level === 'crowded')).toHaveLength(0);
  });
});

describe('trains', () => {
  it('a Kumbh-peak hour is mostly Kumbh Mela specials, a normal day has none', () => {
    const heavy = run(createScenario(PRESETS.heavy), 60).trains;
    const light = run(createScenario(PRESETS.light), 60).trains;
    expect(heavy.filter((t) => t.kind === 'KMS').length / heavy.length).toBeGreaterThan(0.4);
    expect(light.some((t) => t.kind === 'KMS')).toBe(false);
    for (const t of heavy) {
      expect(t.onboard).toBeGreaterThanOrEqual(t.alight);
      expect(t.code).toMatch(/^[A-Z]+-\d\d$/);
    }
  });
});

describe('real-life use cases', () => {
  it('a late train leaves its platform waiting, then arrives', () => {
    const s = createScenario({ ...PRESETS.moderate, events: { delay: 'PF4' } });
    run(s, 2400);
    const v = snapshot(s);
    const pf4 = v.areas.find((a) => a.id === 'PF4');
    expect(s.trains.filter((t) => t.platform === 'PF4' && t.done)).toHaveLength(0);
    expect(pf4.pct).toBeGreaterThan(v.areas.find((a) => a.id === 'PF1').pct);
    run(s, 600);
    expect(s.trains.some((t) => t.delayed && t.done)).toBe(true);
  });

  it('two trains together and crowd control raise and handle alerts', () => {
    const s = run(createScenario({ ...PRESETS.heavy, events: { bunch: true, autoHold: true } }), 1500);
    const v = snapshot(s);
    expect(v.alerts.some((a) => a.type === 'Two trains together')).toBe(true);
    expect(v.alerts.some((a) => a.type === 'Entry held')).toBe(true);
  });

  it('every stampede forecast ends with a yes / no outcome once its train has come', () => {
    const s = run(createScenario(PRESETS.heavy), 3000);
    const v = snapshot(s);
    const forecasts = v.alerts.filter((a) => a.type === 'Stampede risk');
    expect(forecasts.length).toBeGreaterThan(0);
    // forecasts are made at most 5 minutes before the train
    for (const a of forecasts.filter((q) => q.t < s.t - 600)) expect(['yes', 'no']).toContain(a.crossed);
    for (const a of v.alerts) expect(a.location).toBeTruthy();
  });

  it('names the bridge shut for maintenance and tells the 3D crowd what is out of use', () => {
    // Nasik Road: the bridge with the fewest ways on and off (FOB-2, stairs into the new building)
    expect(MAINTENANCE_FOB).toBe('FOB2');
    expect(EVENTS.find((e) => e.id === 'fobClosed').hint).toMatch(/^FOB-2 under maintenance/);
    const s = createScenario({ ...PRESETS.moderate, events: { fobClosed: true } });
    expect(closedWays(s)).toEqual({ fobs: ['FOB2'], assets: [] });
    // A broken-down escalator and a blocked bridge
    const esc = ASSETS.find((a) => a.kind === 'esc');
    reportIncident(s, esc.id, 'breakdown');
    reportIncident(s, 'FOB3', 'blockage');
    expect(closedWays(s)).toEqual({ fobs: ['FOB2', 'FOB3'], assets: [esc.id] });
    expect(closedWays(createScenario(PRESETS.moderate))).toEqual({ fobs: [], assets: [] });
  });

  it('never produces NaN in counts or trains', () => {
    const v = snapshot(run(createScenario({ ...PRESETS.moderate, events: { delay: 'PF1', bunch: true, fobClosed: true } }), 3600));
    const nums = [v.entered, v.exited, v.inside, ...v.trainList.flatMap((t) => [t.onboard, t.off, t.on]), ...v.areas.map((a) => a.pct)];
    for (const n of nums) expect(Number.isFinite(n)).toBe(true);
  });
});

describe('trains arriving and departing', () => {
  it('honours separate arriving and departing counts per hour', () => {
    const s = createScenario({ ...PRESETS.heavy, trainsArrive: 12, trainsDepart: 4 });
    run(s, 3600);
    const hour = s.trains.filter((t) => t.tArr > 3600 && t.tArr <= 7200);
    expect(hour.filter((t) => t.brings)).toHaveLength(12);
    expect(hour.filter((t) => t.takes)).toHaveLength(4);
    for (const t of hour.filter((q) => !q.brings)) expect(t.alight).toBe(0);
  });
});

describe('time spent, flow and sudden rises (tender Ch. IV items 3 and 4)', () => {
  it('gives the time spent in each area and waiting times on the platforms', () => {
    const v = snapshot(run(createScenario(PRESETS.moderate), 3600));
    for (const a of v.areas) {
      expect(a.avgMin).not.toBeNull();
      expect(Number.isFinite(a.avgMin)).toBe(true);
    }
    const pf = v.areas.filter((a) => a.id.startsWith('PF'));
    for (const a of pf) expect(a.longestMin).toBeGreaterThanOrEqual(a.avgMin);
    // halls and bridges are walked through in minutes
    expect(v.areas.find((a) => a.id === 'FOB').avgMin).toBeLessThan(WATCH.slowMin.FOB);
  });

  it('a late train raises a long-wait alert on its platform', () => {
    const v = snapshot(run(createScenario({ ...PRESETS.moderate, events: { delay: 'PF4' } }), 2700));
    expect(v.alerts.some((a) => a.type === 'Long wait' && a.location === 'Platform 4')).toBe(true);
  });

  it('measures people per minute at the gates and both ways on the bridges', () => {
    const v = snapshot(run(createScenario(PRESETS.moderate), 1800));
    // everyone coming in passes a gate: the gate rates add up to the entry rate
    expect(v.flow.inPerMin).toBeGreaterThan(PRESETS.moderate.entryPerMin * 0.9);
    expect(v.flow.inPerMin).toBeLessThan(PRESETS.moderate.entryPerMin * 1.1);
    expect(v.flow.bridges.toPlatforms).toBeGreaterThan(0);
    expect(v.flow.bridges.capPerMin).toBeGreaterThan(v.flow.bridges.toPlatforms);
    expect(v.flow.gates.filter((g) => g.use === 'out').every((g) => g.inPerMin === 0)).toBe(true);
  });

  it('flags two-way crowding on the bridges at the Kumbh peak, not on a normal day', () => {
    const heavy = snapshot(run(createScenario(PRESETS.heavy), 3600));
    expect(heavy.alerts.some((a) => a.type === 'Two-way crowding')).toBe(true);
    const light = snapshot(run(createScenario(PRESETS.light), 3600));
    expect(light.alerts.some((a) => a.type === 'Two-way crowding')).toBe(false);
    expect(light.flow.bridges.twoWay).toBe(false);
  });

  it('flags a sudden rise when a packed extra train arrives, and nothing on a light day', () => {
    const s = run(createScenario(PRESETS.moderate), 900);
    addSurgeTrain(s, 'PF1');
    run(s, 600);
    expect(snapshot(s).alerts.some((a) => a.type === 'Sudden rise')).toBe(true);
    const light = snapshot(run(createScenario(PRESETS.light), 7200));
    expect(light.alerts.filter((a) => a.type === 'Sudden rise' || a.type === 'Long wait')).toHaveLength(0);
  });

  it('records the busiest moment of the station and each area', () => {
    const v = snapshot(run(createScenario(PRESETS.heavy), 1800));
    expect(v.peak.pct).toBeGreaterThanOrEqual(v.pct);
    for (const a of v.areas) expect(a.peak.pct).toBeGreaterThanOrEqual(a.pct);
  });
});

describe('holding areas (tender Ch. IV item 1: holding-area mobilisation)', () => {
  it('holds people arriving outside the station, then lets them through in batches', () => {
    expect(HOLDING).not.toBeNull();
    const s = run(createScenario(PRESETS.heavy), 300);
    expect(snapshot(s).holding.mode).toBe('off');
    setHolding(s, 'hold');
    const enteredBefore = s.entered;
    const offBefore = s.offTrains;
    run(s, 300);
    let v = snapshot(s);
    expect(v.holding.mode).toBe('hold');
    expect(v.holding.people).toBeGreaterThan(PRESETS.heavy.entryPerMin * 4);
    // while held, only train passengers come into the station
    expect(s.entered - enteredBefore).toBeCloseTo(s.offTrains - offBefore, 0);
    expect(v.alerts.some((a) => a.type === 'Holding areas in use')).toBe(true);

    setHolding(s, 'release');
    v = snapshot(s);
    expect(v.holding.mode).toBe('release');
    expect(v.holding.clearMin).toBeGreaterThan(0);
    run(s, 1800);
    v = snapshot(s);
    expect(v.holding.mode).toBe('off');
    expect(v.holding.people).toBe(0);
    expect(v.alerts.some((a) => a.type === 'Holding areas empty')).toBe(true);
    // people stay conserved: those held were not inside, those let through were counted in
    expect(Math.abs(v.inside - (s.initial + v.entered - v.exited))).toBeLessThanOrEqual(2);
  });

  it('warns when the holding areas are full', () => {
    const s = createScenario(PRESETS.heavy);
    setHolding(s, 'hold');
    run(s, 1800);
    const v = snapshot(s);
    expect(v.holding.pct).toBeGreaterThanOrEqual(98);
    expect(v.alerts.some((a) => a.type === 'Holding areas full')).toBe(true);
  });

  it('suggests using the holding areas when the station is crowded', () => {
    const v = snapshot(run(createScenario(PRESETS.heavy), 1800));
    expect(v.advice.some((a) => /holding areas/i.test(a))).toBe(true);
  });
});

describe('yellow line (tender Ch. IV item 3: platform safety line monitoring)', () => {
  it('treats the strip between the edge and the 1.8 m yellow line as no standing room', () => {
    for (const share of Object.values(EDGE_SHARE)) {
      expect(share).toBeGreaterThan(0.05);
      expect(share).toBeLessThan(0.3);
    }
    // the island platform has two track faces, so a bigger share of it is beyond the line
    expect(EDGE_SHARE.PF23).toBeGreaterThan(EDGE_SHARE.PF1);
  });

  it('nobody beyond the line on a light day; many at the Kumbh peak, with a warning', () => {
    const light = snapshot(run(createScenario(PRESETS.light), 3600));
    for (const a of light.areas.filter((q) => q.id.startsWith('PF'))) expect(a.edge).toBe(0);
    expect(light.alerts.some((a) => a.type === 'Past the yellow line')).toBe(false);

    const s = run(createScenario(PRESETS.heavy), 3600);
    const heavy = snapshot(s);
    const over = heavy.areas.filter((a) => a.edge >= WATCH.edgePeople);
    expect(over.length).toBeGreaterThan(0);
    // people beyond the line are exactly those the space behind it cannot take
    for (const a of over) expect(a.edge).toBe(Math.round(a.people - a.cap * (1 - EDGE_SHARE[a.id])));
    const warn = heavy.alerts.filter((a) => a.type === 'Past the yellow line');
    expect(warn.length).toBeGreaterThan(0);
    expect(heavy.advice[0]).toMatch(/too close to the edge/);
    expect(Object.keys(edgeCounts(s)).sort()).toEqual(['PF1', 'PF23', 'PF4']);
  });

  it('is critical while a train is coming in, and does not repeat every few minutes', () => {
    const v = snapshot(run(createScenario(PRESETS.heavy), 7200));
    const warn = v.alerts.filter((a) => a.type === 'Past the yellow line');
    expect(warn.some((a) => a.level === 'critical' && /train coming in/.test(a.note))).toBe(true);
    // at most one plain repeat every 15 min per platform (+ one per incoming train)
    for (const pf of ['Platform 1', 'Platform 2 / 3', 'Platform 4']) {
      const plain = warn.filter((a) => a.location === pf && a.level !== 'critical');
      expect(plain.length).toBeLessThanOrEqual(9);
    }
  });
});

describe('breakdowns and blockages (tender Ch. IV item 5)', () => {
  it('knows every bridge, its stairs, lifts and escalators, and every gate, each with a camera', () => {
    expect(ASSETS.filter((a) => a.kind === 'deck')).toHaveLength(3);
    expect(ASSETS.some((a) => a.kind === 'lift')).toBe(true);
    expect(ASSETS.some((a) => a.kind === 'esc')).toBe(true);
    expect(ASSETS.filter((a) => a.kind === 'gate').length).toBeGreaterThan(3);
    for (const a of ASSETS) expect(a.camera).toMatch(/^NK-/);
    // a bridge and all its parts add up to that bridge's share
    const fob1 = ASSETS.filter((a) => a.fob === 'FOB1' && a.kind !== 'deck').reduce((t, a) => t + a.capShare, 0);
    expect(fob1).toBeCloseTo(ASSETS.find((a) => a.id === 'FOB1').capShare, 5);
  });

  it('a blocked bridge cuts the bridges\' capacity and says which bridge to use instead', () => {
    const s = run(createScenario(PRESETS.moderate), 300);
    const before = snapshot(s).flow.bridges.capPerMin;
    reportIncident(s, 'FOB2', 'blockage');
    const v = snapshot(s);
    expect(v.flow.bridges.capPerMin).toBeLessThan(before * 0.7);
    const a = v.alerts.find((q) => q.type === 'Blockage');
    expect(a.text).toMatch(/camera NK-/);
    expect(a.text).toMatch(/send people to FOB-/);
    expect(v.incidents[0]).toMatchObject({ open: true, name: 'FOB-2 (whole bridge)', typeLabel: 'Blockage' });
    expect(v.advice.some((t) => /Blockage at FOB-2/.test(t))).toBe(true);
    expect(incidentMarks(s)).toHaveLength(1);
  });

  it('a stopped escalator points to the stairs on the same bridge; a closed gate sends people to the next gate', () => {
    const s = run(createScenario(PRESETS.moderate), 300);
    reportIncident(s, 'FOB1:esc:PF1', 'breakdown');
    reportIncident(s, 'G1', 'blockage');
    run(s, 600);
    const v = snapshot(s);
    expect(v.incidents.find((i) => i.asset === 'FOB1:esc:PF1').reroute).toMatch(/use the stairs next to it/);
    expect(v.incidents.find((i) => i.asset === 'G1').reroute).toMatch(/send people to Second entry/);
    expect(v.flow.gates.find((g) => g.id === 'G1').inPerMin).toBe(0);
    // nobody is lost: everyone still comes in by the other gates
    expect(v.flow.inPerMin).toBeGreaterThan(PRESETS.moderate.entryPerMin * 0.9);
    expect(Math.abs(v.inside - (s.initial + v.entered - v.exited))).toBeLessThanOrEqual(2);
  });

  it('putting it right restores capacity and records how long it took', () => {
    const s = run(createScenario(PRESETS.moderate), 300);
    const before = snapshot(s).flow.bridges.capPerMin;
    const inc = reportIncident(s, 'FOB3', 'breakdown');
    expect(reportIncident(s, 'FOB3', 'blockage')).toBeNull(); // already reported
    run(s, 900);
    fixIncident(s, inc.id);
    const v = snapshot(s);
    expect(v.flow.bridges.capPerMin).toBe(before);
    expect(v.incidents[0]).toMatchObject({ open: false, mins: 15 });
    expect(v.alerts.some((a) => a.type === 'Back in service' && /15 min/.test(a.text))).toBe(true);
    expect(incidentMarks(s)).toHaveLength(0);
  });

  it('the demo picks something different each time', () => {
    const s = run(createScenario(PRESETS.light), 60);
    const a = randomIncident(s);
    const b = randomIncident(s);
    expect(a.asset).not.toBe(b.asset);
  });
});

describe('route / path diversion (tender Ch. IV item 3)', () => {
  it('diverting round a blocked bridge gets much of its flow back, and says where people go', () => {
    const s = run(createScenario(PRESETS.moderate), 300);
    const full = snapshot(s).flow.bridges.capPerMin;
    const inc = reportIncident(s, 'FOB2', 'blockage');
    const blocked = snapshot(s).flow.bridges.capPerMin;
    divertIncident(s, inc.id);
    const v = snapshot(s);
    expect(v.flow.bridges.capPerMin).toBeGreaterThan(blocked);
    expect(v.flow.bridges.capPerMin).toBeLessThan(full);
    expect(v.flow.bridges.capPerMin).toBeCloseTo(blocked + (full - blocked) * DIVERT_RECOVERY, -1);
    expect(v.incidents[0]).toMatchObject({ diverted: true, to: { name: 'FOB-3 (whole bridge)' } });
    expect(v.alerts.some((a) => a.type === 'Diversion in place' && /to FOB-3/.test(a.text))).toBe(true);
    expect(v.advice.some((t) => /^Diversion in place: FOB-2/.test(t))).toBe(true);
    expect(incidentMarks(s)[0]).toMatchObject({ diverted: true, to: { id: 'FOB3' } });
  });

  it('suggests a diversion until one is in place; only once', () => {
    const s = run(createScenario(PRESETS.moderate), 300);
    const inc = reportIncident(s, 'G2', 'breakdown');
    expect(snapshot(s).advice.some((t) => /divert people — send people to/.test(t))).toBe(true);
    divertIncident(s, inc.id);
    divertIncident(s, inc.id);
    expect(snapshot(s).alerts.filter((a) => a.type === 'Diversion in place')).toHaveLength(1);
  });
});

describe('evacuation (tender Ch. IV item 3: evacuation options)', () => {
  it('offers the whole station, every platform, the bridges and the halls', () => {
    expect(EVAC_AREAS.map((a) => a.id)).toEqual(['STATION', 'PF1', 'PF23', 'PF4', 'FOB', 'HALL']);
  });

  for (const area of ['PF23', 'FOB', 'HALL', 'STATION']) {
    it(`clears ${area}, keeps everyone counted, and lets life return to normal after`, () => {
      const s = run(createScenario(PRESETS.heavy), 900);
      startEvacuation(s, area);
      let v = snapshot(s);
      expect(v.evac).toMatchObject({ area, active: true, cleared: false });
      expect(v.evac.start).toBeGreaterThan(100);
      expect(v.evac.exits.length).toBeGreaterThan(0);
      expect(v.advice[0]).toMatch(/^Evacuating/);
      expect(v.alerts.find((a) => a.type === 'Evacuation started').text).toMatch(/Estimated time to clear: \d+–\d+ min/);
      expect(evacMark(s).exits.length).toBe(v.evac.exits.length);
      run(s, 30 * 60);
      v = snapshot(s);
      expect(v.evac.cleared).toBe(true);
      expect(v.alerts.some((a) => a.type === 'Area clear')).toBe(true);
      expect(Math.abs(v.inside - (s.initial + v.entered - v.exited))).toBeLessThanOrEqual(2);
      endEvacuation(s);
      const trains = s.trainsArrived;
      run(s, 1200);
      v = snapshot(s);
      expect(v.evac.active).toBe(false);
      expect(v.holdEntry).toBe(false);
      expect(s.trainsArrived).toBeGreaterThan(trains);
      expect(evacMark(s)).toBeNull();
    });
  }

  it('holds the evacuated platform\'s trains outside', () => {
    const s = run(createScenario(PRESETS.heavy), 600);
    startEvacuation(s, 'PF1');
    run(s, 1800);
    const pf1 = s.trains.filter((t) => t.platform === 'PF1' && t.done && t.tArr > 600);
    expect(pf1).toHaveLength(0);
    expect(snapshot(s).evac.heldTrains).toBeGreaterThan(0);
  });
});

describe('VMS / AI analytics alerts (tender Ch. IV items 6, 8, 9; scripted demo)', () => {
  it('has a camera for every analytic the tender names, of a type that runs it', () => {
    for (const [kind, k] of Object.entries(AI_KINDS)) {
      const cams = camerasFor(kind);
      expect(cams.length).toBeGreaterThan(0);
      for (const c of cams) expect(k.types).toContain(c.type);
    }
    expect(camerasFor('intrusion').every((c) => /^(PF|STB|YD|LCR)/.test(c.zone))).toBe(true);
    expect(camerasFor('face').every((c) => c.type === 'F')).toBe(true);
  });

  it('an alert goes into the alerts and onto the model, and leaves the model when done', () => {
    const s = run(createScenario(PRESETS.moderate), 120);
    const ev = sendAiEvent(s, 'fallen');
    let v = snapshot(s);
    expect(v.ai.open).toBe(1);
    const a = v.alerts.find((q) => q.type === 'AI · Fallen person');
    expect(a.level).toBe('critical');
    expect(a.text).toMatch(new RegExp(`Camera ${ev.camId}`));
    expect(a.action).toBe(AI_KINDS.fallen.action);
    expect(aiMarks(s)).toHaveLength(1);
    closeAiEvent(s, ev.id);
    v = snapshot(s);
    expect(v.ai.open).toBe(0);
    expect(v.ai.events[0].status).toBe('done');
    expect(aiMarks(s)).toHaveLength(0);
  });

  it('the automatic stream sends a mix every few minutes, the same each run', () => {
    const go = () => {
      const s = createScenario(PRESETS.light);
      setAiAuto(s, true);
      run(s, 3600);
      return snapshot(s).ai.events.map((e) => `${e.kind}@${e.camId}`);
    };
    const a = go();
    expect(a.length).toBeGreaterThanOrEqual(8);
    expect(a.length).toBeLessThanOrEqual(25);
    expect(new Set(a.map((x) => x.split('@')[0])).size).toBeGreaterThan(3);
    expect(go()).toEqual(a);
  });

  it('a watchlist match names a generated demo profile, never a person', () => {
    const s = createScenario(PRESETS.light);
    const ev = sendAiEvent(s, 'face');
    expect(ev.text).toMatch(/demo profile, generated/);
    expect(ev.text).toMatch(/profile W-\d{4}/);
  });
});
