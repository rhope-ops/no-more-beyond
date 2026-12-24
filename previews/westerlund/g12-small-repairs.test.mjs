// 3 small great-war repairs:
// 1. "Seeks peace" answer makes a real offer of peace (even when attacker is AI-led).
// 2. great.done is emitted at most once per campaign (not once per fleet).
// 3. A government living as a guest returns to a seat when one is available.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { pair } from './game-core.js';

test('small 1: seeks peace answer makes a real offer of peace for AI-led campaign', () => {
  const g = create({ seed: 1, guard: true });
  g.days(5);
  const w = g.w, V = w.sys.war, H = V.home, C = w.sys.leaders.C;
  const att = 'gfd', def = 'exu';
  g.x('test').stand(att, def, -100 - (w.standing[pair(att, def)] || 0), 'test');
  // Make def vastly weaker and aware of att's strength so foeSure < kneelOdds (0.2)
  for (const fm of Object.values(V.fleets)) if (fm.f === def) delete V.fleets[fm.id];
  const strongShips = Array.from({ length: 12 }, () => ({ hull: 'gfd-A-ship3', packs: [] }));
  V.K[def].fleets = [['att_big', { about: att, d: w.day, conf: 0.9, ships: strongShips }]];
  C.great = {
    scars: {}, last: {}, lastSys: {}, lastAll: w.day, n: 1, count: 1,
    plans: { y1: { id: 'c1', f: att, foe: def, aim: H[def], rally: H[att], sys: 'y1', allies: [], stage: 'muster', day: w.day, march: w.day + 60, sure: 0.95, seen: [def], aimKnown: [], answer: null } },
  };
  g.days(5);
  const p = Object.values(w.sys.leaders.C.great.plans)[0];
  if (p) {
    assert.equal(p.answer, 'peace', 'def should seek peace');
    assert.ok(p.peaceOffer && p.peaceOffer.from === def && p.peaceOffer.to === att, 'real peace offer recorded on plan');
  } else {
    // AI accepted the offer and signed peace immediately
    assert.notEqual(w.standing[pair(att, def)] < -40, true, 'peace signed from seeks-peace offer');
  }
});

test('small 2: great.done is emitted once per campaign across multiple fleets', () => {
  const g = create({ seed: 2, guard: true });
  g.days(5);
  const w = g.w, V = w.sys.war, H = V.home, C = w.sys.leaders.C;
  const att = 'exu', def = 'gfd', target = H[def];
  g.x('test').stand(att, def, -100 - (w.standing[pair(att, def)] || 0), 'test');
  // Create 3 campaign fleets all sharing camp 'c99'
  const fleets = [];
  for (let i = 0; i < 3; i++) {
    const s = g.x('test').ship({ hull: 'exu-P-role1', own: att, at: target, crew: 4, tags: ['can:fight'] });
    const id = `zf${i}`;
    V.fleets[id] = { id, f: att, ships: [s], at: target, spot: [0, 0], route: [], until: w.day, task: 'campaign', mask: null, goal: target, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0, camp: 'c99' };
    fleets.push(id);
  }
  w.sys.leaders.orders[att] = { ...(w.sys.leaders.orders[att] || {}), great: { id: 'c99', role: 'lead', foe: def, aim: target, rally: H[att], stage: 'march' } };
  C.great = {
    scars: {}, last: {}, lastSys: {}, lastAll: w.day, n: 99, count: 1,
    plans: { y1: { id: 'c99', f: att, foe: def, aim: target, rally: H[att], sys: 'y1', allies: [], stage: 'march', day: w.day, march: w.day, marchDay: w.day, sure: 0.7, seen: [], aimKnown: [], answer: null } },
  };
  // Drain supplies so all 3 fleets turn back on the same day
  g.x('test').use(H[att], 'supplies', w.places[H[att]].store.supplies || 0, 'test drain');
  const doneEvents = [];
  g.hear = (e) => { if (e.kind === 'great.done' && e.id === 'c99') doneEvents.push(e); };
  g.days(1);
  assert.equal(doneEvents.length, 1, `expected great.done once for c99, got ${doneEvents.length}`);
});

test('small 3: a government living as a guest returns to a free seat', () => {
  const g = create({ seed: 1, guard: true });
  g.days(5);
  const w = g.w, V = w.sys.war;
  const f = 'exu', host = 'uic';
  const old = V.home[f];
  for (const [p, P] of Object.entries(w.places)) if (P.own === f && P.kind !== 'gate') P.own = 'gfd';
  const free = Object.keys(w.places).find((p) => !w.places[p].own && w.places[p].kind !== 'gate');
  assert.ok(free, 'there is a free non-gate place');
  V.guest = { [f]: host };
  V.home[f] = V.home[host];
  const moved = [];
  g.hear = (e) => { if (e.kind === 'seat.moved' && e.f === f) moved.push(e); };
  g.days(3);
  assert.equal(V.guest?.[f], undefined, 'guest government should leave guest status');
  assert.notEqual(V.home[f], V.home[host], 'guest government should hold its own seat again');
  assert.equal(w.places[V.home[f]].own, f, 'guest government owns its new seat');
  assert.ok(moved.some((e) => e.mode === 'returned'), 'seat.moved emitted with mode returned');
  void old;
});
