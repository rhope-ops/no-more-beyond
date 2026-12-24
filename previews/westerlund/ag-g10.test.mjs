// Tests for AG-G10: Minds of the Reach. Run: node --test previews/westerlund/ag-g10.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { finite } from './game-core.js';
import { REACH_MIND, TRICKS, reachReturn, returnLine } from './rivals.js';

const totalPeople = (w) => Object.values(w.ships).reduce((n, s) => n + (s.crew || 0), 0) + Object.keys(w.people).length;

test('AG-G10: reachReturn is probabilistic, fades with prior returns, caps at maxReturns, and takes time', () => {
  assert.ok(REACH_MIND.chance > 0 && REACH_MIND.chance < 1);
  assert.ok(REACH_MIND.minDays >= 7 && REACH_MIND.maxDays >= REACH_MIND.minDays);
  let s = 1337;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let ok0 = 0, ok2 = 0;
  for (let i = 0; i < 200; i++) {
    const a = reachReturn({ from: 'mma', returns: 0 }, 10, r);
    if (a.ok) { ok0++; assert.ok(a.days >= REACH_MIND.minDays && a.days <= REACH_MIND.maxDays); assert.equal(a.readyDay, 10 + a.days); }
    const b = reachReturn({ from: 'mma', returns: 2 }, 10, r);
    if (b.ok) ok2++;
  }
  assert.ok(ok0 > 80 && ok0 < 170, `first-return rate should be probabilistic (~65%), got ${ok0}/200`);
  assert.ok(ok2 < ok0, `later returns should fade (${ok2} < ${ok0})`);
  assert.equal(reachReturn({ from: 'mma', returns: REACH_MIND.maxReturns }, 10, () => 0).ok, false, 'capped at maxReturns');
  assert.equal(reachReturn({ from: 'exu', returns: 0 }, 10, () => 0).ok, false, 'non-Reach pilot never returns');
  assert.match(returnLine({ name: 'Mara Voss', trick: 'missiles', returns: 1 }), /body.*missile|missile.*body/i);
  assert.ok(Object.keys(TRICKS).includes('board') && Object.keys(TRICKS).includes('missiles'));
});

test('AG-G10: named Reach pilot dies, returns in another body after time, remembers last trick and says so, and people count closes', () => {
  // Find a seed where upload succeeds AND another seed where upload fails
  let returnedCase = null, failedCase = false;
  for (let seed = 1; seed <= 25 && (!returnedCase || !failedCase); seed++) {
    const g = create({ seed, guard: true });
    const w = g.w, x = g.x('test');
    const mmaShip = x.ship({ hull: 'mma-P-ship2', own: 'mma', at: w.me.at, crew: 12, tags: ['can:fight'] });
    const hostShip = x.ship({ hull: 'mma-P-ship2', own: 'mma', at: w.me.at, crew: 10, tags: ['can:fight'] });
    g.drain();
    // Simulate a player fight against mmaShip using missiles, destroying mmaShip
    x.say('fight.end', {
      mine: true, place: w.me.at, sides: [[w.me.ship], [mmaShip]], won: 0,
      lost: [mmaShip], hurt: {}, fled: [], taken: [], dead: { [mmaShip]: 12 }, trick: 'missiles',
    });
    x.lose(mmaShip, 'a fight', { by: 'me', pods: true });
    g.drain();
    const r = w.sys.rivals.list.find((q) => q.from === 'mma');
    const deadLog = w.sys.rivals.log.findLast((l) => l.end === 'dead');
    assert.ok(r || deadLog, 'Reach rival should be created on fight');
    if (!r && deadLog) { failedCase = true; continue; }
    assert.equal(r.person, null, 'dead Reach pilot must be removed from w.people on death');
    assert.equal(Object.values(w.people).some((p) => p.name === r.name), false, 'dead body must not remain in w.people');
    if (r.state === 'returning' && !returnedCase) {
      returnedCase = { g, r, oldShip: mmaShip, hostShip, oldName: r.name, readyDay: r.readyDay };
    }
  }
  assert.ok(failedCase, 'Reach mind return must fail in some cases (probabilistic)');
  assert.ok(returnedCase, 'Reach mind return must succeed in some cases');

  const { g, r, oldShip, oldName, readyDay } = returnedCase;
  const w = g.w;
  assert.ok(readyDay >= w.day + REACH_MIND.minDays, `return must take at least ${REACH_MIND.minDays} days`);
  // Still not live before readyDay
  g.w.sys.me.meet = null;
  g.days(Math.min(10, REACH_MIND.minDays - 1));
  if (w.fight) g.auto();
  assert.equal(r.state, 'returning', 'pilot must not return early');

  let returnEv = null;
  const stepDay = Math.ceil(readyDay / 5) * 5;
  while (w.day < stepDay - 1) {
    w.sys.me.meet = null;
    g.day();
    if (w.fight) g.auto();
  }
  assert.equal(r.state, 'returning', 'still returning right before step day');
  const mmaFits = Object.entries(w.ships).filter(([, s]) => s.own === 'mma' && s.state === 'fit' && s.crew >= 1);
  assert.ok(mmaFits.length > 0, 'Reach needs a fit ship with crew to supply a body');
  g.hear = (e) => { if (e.kind === 'reach.return') returnEv = e; };
  const snapHost = Object.fromEntries(mmaFits.map(([id, s]) => [id, s.crew]));
  while (r.state === 'returning' && w.day <= stepDay + 10) {
    w.sys.me.meet = null;
    g.day();
    if (w.fight) g.auto();
  }
  assert.ok(returnEv, 'reach.return event should fire');
  assert.equal(r.state, 'live', 'Reach pilot should be live again');
  assert.equal(r.name, oldName, 'returned pilot keeps their name');
  assert.notEqual(r.ship, oldShip, 'returned pilot flies a different ship');
  assert.equal(r.returns, 1, 'returns counter increments');
  assert.ok(r.person && w.people[r.person], 'returned pilot has a real person entry in w.people');
  assert.equal(w.people[r.person].kind, 'tissue');
  if (snapHost[r.ship] != null) {
    assert.equal(w.ships[r.ship].crew, snapHost[r.ship] - 1, `host ship ${r.ship} must give up 1 body`);
  }

  // Verify the returned Reach pilot opens a scene that states they returned in a new body and remembers the player's last trick ('missiles')
  g.w.sys.rivals.lastScene = -100;
  g.w.sys.rivals.scene = null;
  g.w.sys.rivals.list = g.w.sys.rivals.list.filter((q) => q.id === r.id);
  for (let i = 0; i < 15 && !g.view().rivals.scene; i++) {
    w.sys.me.meet = null;
    g.day();
    if (w.fight) g.auto();
  }
  const sc = g.view().rivals.scene;
  assert.ok(sc, 'returned Reach pilot should open a scene');
  assert.equal(sc.name, oldName);
  assert.match(sc.line, /new body/i, `scene line must mention new body: ${sc.line}`);
  assert.match(sc.line, /missile/i, `scene line must name the player's last trick (missiles): ${sc.line}`);
  assert.match(sc.why, /on day \d+\.$/);

  // Save/load determinism and closed books
  const h = open(g.save(), { guard: true });
  assert.deepEqual(h.view().rivals.scene, sc);
  assert.ok(g.act('rivals', 'answer', { do: sc.choices[0] }).ok);
  assert.ok(g.balance() < 1e-9);
  finite(w);
});

test('AG-G10: exact people-count conservation across recordDeed, return, hire, friend, end, and no duplicate wreck rival', () => {
  const iso = SYSTEMS.filter((s) => ['map', 'me', 'rivals', 'pirates', 'crew'].includes(s.id));
  const g = create({ seed: 3, systems: iso, guard: true });
  const w = g.w, x = g.x('test');
  const host = x.ship({ hull: 'mma-P-ship2', own: 'mma', at: w.me.at, crew: 5, tags: ['can:fight'] });
  const exu = x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 4, tags: ['can:fight'] });
  g.drain();

  // recordDeed moves 1 crew into w.people: total people unchanged
  const t0 = totalPeople(w);
  x.say('met.deed', { what: 'spared', ship: exu, with: 'exu', at: w.me.at });
  g.drain();
  assert.equal(totalPeople(w), t0, 'recordDeed conserves total people');

  // friend returns captain to ship crew: total people unchanged
  const exuR = w.sys.rivals.list.find((q) => q.ship === exu);
  w.sys.rivals.scene = { id: 'sc_f', rival: exuR.id, name: exuR.name, ship: exu, mood: 'even', kind: 'even', line: '', why: '', choices: ['friend', 'end'] };
  assert.ok(g.act('rivals', 'answer', { do: 'friend' }).ok);
  assert.equal(totalPeople(w), t0, 'friend conserves total people');

  // Real fight end via g.end() on a Reach ship must NOT spawn a duplicate ghost rival on the wreck
  const victim = x.ship({ hull: 'mma-P-ship2', own: 'mma', at: w.me.at, crew: 6, tags: ['can:fight'] });
  g.drain();
  assert.ok(x.fight({ sides: [[w.me.ship], [victim]], place: w.me.at, why: 'test' }));
  g.end({ won: 0, lost: [victim], hurt: {}, fled: [], taken: [], dead: { [victim]: 6 }, trick: 'railguns' });
  const onWreck = w.sys.rivals.list.filter((q) => q.ship === victim);
  assert.equal(onWreck.length, 0, 'no duplicate ghost rival may remain on wrecked Reach ship');

  // Zero-body guard & exact conservation on Reach return
  x.set(host, { crew: 0 });
  w.sys.rivals.list.push({
    id: 'rv99', person: null, fromCrew: false, name: 'Sola Tarn', ship: null, kind: 'war', from: 'mma',
    traits: ['proud', 'bold'], feel: { debt: 0, grudge: 3, respect: 1 },
    past: [{ day: 0, what: 'beat', at: w.me.at }], trick: 'board',
    level: 1, scar: 0, due: null, last: 0, first: 0, state: 'returning', readyDay: 5, diedDay: 0, returns: 0,
  });
  const isoNoWar = SYSTEMS.filter((s) => ['map', 'me', 'rivals'].includes(s.id));
  const g2 = create({ seed: 3, systems: isoNoWar, guard: true });
  const w2 = g2.w, x2 = g2.x('test');
  const h2 = x2.ship({ hull: 'mma-P-ship2', own: 'mma', at: w2.me.at, crew: 0, tags: ['can:fight'] });
  g2.drain();
  w2.sys.rivals.list.push({
    id: 'rv99', person: null, fromCrew: false, name: 'Sola Tarn', ship: null, kind: 'war', from: 'mma',
    traits: ['proud', 'bold'], feel: { debt: 0, grudge: 3, respect: 1 },
    past: [{ day: 0, what: 'beat', at: w2.me.at }], trick: 'board',
    level: 1, scar: 0, due: null, last: 0, first: 0, state: 'returning', readyDay: 5, diedDay: 0, returns: 0,
  });
  g2.days(10);
  const rv = w2.sys.rivals.list.find((q) => q.id === 'rv99');
  assert.equal(rv.state, 'returning', 'must not return when Reach has no available body (crew === 0)');
  assert.equal(rv.person, null);

  x2.set(h2, { crew: 5 });
  const beforeTotal = totalPeople(w2);
  g2.days(5);
  assert.equal(rv.state, 'live', 'returns once a body is available');
  assert.equal(rv.ship, h2);
  assert.equal(w2.ships[h2].crew, 4, 'cost 1 real body from host ship crew');
  assert.equal(totalPeople(w2), beforeTotal, 'total people count closes exactly');
});
