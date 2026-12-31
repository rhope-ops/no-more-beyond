// Tests for Part 4: staff worth*odds/way choices, escorts flying with freighters,
// station distress calls, leader personality differences, and plain reason log.
// Run: node --test previews/westerlund/war-minds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { hexAt, apart as hexApart } from './game-hex.js';
import { MINDS } from './war-minds.js';

const days = (g, n) => {
  const to = g.w.day + n;
  while (g.w.day < to) {
    g.days(to - g.w.day);
    if (g.w.fight) g.end({ won: null });
  }
};

test('escorts detach real warships to fly WITH freighters, leave plain reason logs, and stay deterministic across save/load', () => {
  const g = create({ seed: 1, guard: true });
  const w = g.w;
  const choices = [];
  g.hear = (e) => { if (e.kind === 'staff.choice') choices.push(e); };

  let sawEscortFlying = false;
  let sawEscortNearFreighter = false;
  let sawLoadedNonCapFoodEscort = false;
  for (let d = 0; d < 60; d++) {
    days(g, 1);
    for (const m of Object.values(w.sys.war.fleets)) {
      if (m.task === 'escort' && m.protect && w.ships[m.protect]?.at == null) {
        sawEscortFlying = true;
        const fr = w.ships[m.protect];
        const fh = hexAt(w, m.protect);
        const eh = m.ships[0] && hexAt(w, m.ships[0]);
        if (fh && eh && hexApart(fh, eh) <= 1) sawEscortNearFreighter = true;
        if ((fr.hold?.food || 0) > 0 && fr.from && fr.from !== w.sys.war.home[m.f]) sawLoadedNonCapFoodEscort = true;
      }
    }
  }
  assert.ok(sawEscortFlying, 'expected real warship escorts detached to fly with freighters');
  assert.ok(sawEscortNearFreighter, 'expected escort warships to fly within 1 hex of their freighter');
  assert.ok(sawLoadedNonCapFoodEscort, 'expected a loaded food freighter leaving a non-capital food world to be escorted');
  assert.ok(choices.length > 20, `expected staff decision reason lines, got ${choices.length}`);

  // Check plain structured reason log (what, why, against what) and bounded size
  const log = g.ask('war', 'staffLog', {});
  assert.ok(log.length > 0 && log.length <= MINDS.maxLog);
  for (const row of log) {
    assert.ok(typeof row.f === 'string' && typeof row.act === 'string' && typeof row.why === 'string' && typeof row.vs === 'string');
  }

  // Save/load determinism
  const h = open(g.save());
  days(g, 15);
  days(h, 15);
  assert.equal(g.save(), h.save());
  assert.ok(g.balance() < 1e-9);
});

test('threatened station calls nearest fleet when odds/way are good, and different leaders choose differently', () => {
  const g = create({ seed: 2 });
  const w = g.w, x = g.x('test'), war = w.sys.war;

  // 1. Put a small enemy raid fleet at Meridian (owned by exu); exu idle fleet at Calder (1 hop away) should answer distress call
  const mer = Object.keys(w.places).find((p) => w.places[p].name === 'Meridian');
  assert.ok(mer && w.places[mer].own === 'exu');
  x.stand('exu', 'mma', -200, 'test');
  const mmaHull = Object.keys(w.ships).map((s) => w.ships[s]).find((s) => s.own === 'mma' && s.tags.includes('can:fight'))?.hull;
  const raiderShip = x.ship({ hull: mmaHull, own: 'mma', at: mer, crew: 10, tags: ['can:fight'] });
  const rid = `f${++war.n}`;
  war.fleets[rid] = { id: rid, f: 'mma', ships: [raiderShip], at: mer, spot: [1000, 0], route: [], until: w.day + 5, task: 'raid', mask: null, goal: mer, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0, rounds: 0 };

  let answered = false;
  g.hear = (e) => { if (e.kind === 'staff.choice' && e.f === 'exu' && e.act === 'distress' && e.target === mer) answered = true; };
  days(g, 2);
  assert.ok(answered, 'expected exu to answer distress call from Meridian');

  // 2. Different leaders choose differently: peaceful uic vs aggressive mma over 120 days
  const g2 = create({ seed: 4 });
  const acts = { uic: {}, mma: {} };
  g2.hear = (e) => {
    if (e.kind === 'staff.choice' && (e.f === 'uic' || e.f === 'mma')) {
      acts[e.f][e.act] = (acts[e.f][e.act] || 0) + 1;
    }
  };
  days(g2, 120);
  const mmaOff = (acts.mma.raid_station || 0) + (acts.mma.hunt_line || 0);
  const uicOff = (acts.uic.raid_station || 0) + (acts.uic.hunt_line || 0);
  assert.ok(mmaOff > uicOff, `expected aggressive mma (${mmaOff}) to choose more raids/hunts than peaceful uic (${uicOff}): ${JSON.stringify(acts)}`);
  assert.ok(g2.balance() < 1e-9);
});
