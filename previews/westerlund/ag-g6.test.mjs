// Tests for AG-G6: Sovereigns in the war. Run: node --test previews/westerlund/ag-g6.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { finite, pair } from './game-core.js';
import { HULLS } from './intel-data.js';
import { price, work } from './intel.js';
import { GREAT_WAR } from './game-war.js';

const warLed = SYSTEMS.filter((s) => ['map', 'war', 'gates', 'leaders', 'me'].includes(s.id));
const warOnly = SYSTEMS.filter((s) => ['map', 'war', 'gates'].includes(s.id));
const SOV_FACTIONS = [...new Set(Object.values(HULLS).filter((h) => h.cls === 3).map((h) => h.fleet))].sort();
const sovShips = (w, f) => Object.entries(w.ships).filter(([, s]) => s.own === f && s.state !== 'wreck' && HULLS[s.hull]?.cls === 3);

test('AG-G6: at most one Sovereign per faction, kept at capital outside campaigns and capital defence', () => {
  const g = create({ seed: 1, systems: warOnly, guard: true });
  const V = g.w.sys.war;
  for (const f of V.fs) {
    const have = sovShips(g.w, f);
    if (SOV_FACTIONS.includes(f)) assert.equal(have.length, 1, `${f} should start with 1 Sovereign`);
    else assert.equal(have.length, 0, `${f} has no Sovereign hull`);
  }
  // Over 120 days with no leaders (no great campaigns), Sovereigns never leave home for routine raids/patrols/hunts/holds
  for (let d = 0; d < 120; d++) {
    g.day();
    for (const f of V.fs) {
      const have = sovShips(g.w, f);
      assert.ok(have.length <= 1, `day ${g.w.day}: ${f} has ${have.length} Sovereigns`);
      for (const [id, s] of have) {
        const fl = Object.values(V.fleets).find((m) => m.ships.includes(id));
        assert.ok(!fl || ['home', 'defend', 'back'].includes(fl.task), `day ${g.w.day}: ${f} Sovereign sent on ${fl?.task}`);
        if (fl?.task === 'home') assert.equal(s.at, V.home[f]);
      }
    }
  }
  assert.ok(g.balance() < 1e-9);
  finite(g.w);
});

test('AG-G6: Sovereign marches on great campaign, burns extra supply, is seen, and rebuilds at full cost and time', () => {
  const g = create({ seed: 2, systems: warLed, guard: true });
  g.days(5);
  const w = g.w, V = w.sys.war, C = w.sys.leaders.C;
  const f = 'exu', foe = 'gfd', H = V.home[f], aim = V.home[foe];
  g.x('test').stand(f, foe, -100 - (w.standing[pair(f, foe)] || 0), 'test');
  for (const [good, kg] of [['nevenite', 2e5], ['supplies', 2e7], ['fuel', 4e7], ['plate', 1e9], ['parts', 2e8]]) {
    g.x('test').make(H, good, kg, 'test');
  }
  const [sovId, sovShip] = sovShips(w, f)[0] || [];
  assert.ok(sovId, 'exu should have a Sovereign');
  const sovFleet = Object.values(V.fleets).find((m) => m.ships.includes(sovId));
  assert.ok(sovFleet && sovFleet.sov, 'Sovereign should be in its own Sovereign fleet');

  // Start a great campaign march for exu -> gfd
  const sailed = [];
  g.hear = (e) => { if (e.kind === 'sovereign.sail') sailed.push(e); };
  w.sys.leaders.orders[f] = { ...(w.sys.leaders.orders[f] || {}), great: { id: 'c55', role: 'lead', foe, aim, rally: H, stage: 'march' } };
  C.great = { scars: {}, last: {}, lastSys: {}, lastAll: -9999, plans: { [w.places[aim].system]: { id: 'c55', f, foe, aim, rally: H, sys: w.places[aim].system, allies: [], stage: 'march', day: w.day, march: w.day, marchDay: w.day, sure: 0.8, seen: [foe], aimKnown: [foe], answer: 'defend' } }, n: 55, count: 1 };
  g.days(3);
  assert.ok(sailed.some((e) => e.f === f && e.ship === sovId), 'Sovereign should sail with a great campaign');

  // Place Sovereign away from home on campaign and verify scaled daily supply/fuel/nevenite burn
  const away = Object.keys(w.places).find((p) => p !== H && w.places[p].site != null && w.places[p].own === f) || aim;
  sovFleet.at = away; sovFleet.next = null; sovFleet.route = []; sovFleet.task = 'campaign'; sovFleet.camp = 'c55'; sovFleet.until = w.day + 5;
  sovShip.at = away;
  const supBefore = w.places[H].store.supplies || 0;
  const fuelBefore = w.places[H].store.fuel || 0;
  const nevBefore = w.places[H].store.nevenite || 0;
  // Clear other campaign fleets so we measure Sovereign burn cleanly
  for (const m of Object.values(V.fleets)) if (m !== sovFleet && m.f === f && m.task === 'campaign') { m.task = 'home'; m.at = H; delete m.camp; for (const s of m.ships) w.ships[s].at = H; }
  // Pause miners for 1 day check by reading exact use? Instead compare against GREAT_WAR single-ship burn
  const used = { supplies: 0, fuel: 0, nevenite: 0 };
  const origSup = supBefore, origFuel = fuelBefore, origNev = nevBefore;
  // Zero miners at H temporarily via works? Better: check book delta or make sure burn > GREAT_WAR single ship
  const minersWas = V.works[H].miners;
  V.works[H].miners = 0;
  const nevRate = w.places[H].nev;
  g.day();
  V.works[H].miners = minersWas;
  used.supplies = origSup - (w.places[H].store.supplies || 0);
  used.fuel = origFuel - (w.places[H].store.fuel || 0);
  used.nevenite = origNev - (w.places[H].store.nevenite || 0) + nevRate * 520 * V.works[H].hp;
  assert.ok(used.supplies > GREAT_WAR.sup, `Sovereign supplies burn (${used.supplies}) should exceed normal ship (${GREAT_WAR.sup})`);
  assert.ok(used.fuel > GREAT_WAR.fuel, `Sovereign fuel burn (${used.fuel}) should exceed normal ship (${GREAT_WAR.fuel})`);
  assert.ok(used.nevenite > GREAT_WAR.nev, `Sovereign nevenite burn (${used.nevenite}) should exceed normal ship (${GREAT_WAR.nev})`);

  // Destroy the Sovereign and verify rebuild at full cost and full time
  const hull = sovShip.hull;
  const expectedCost = price({ hull, packs: [] });
  const expectedDays = work(f, { hull, packs: [] }, true);
  g.x('test').lose(sovId, 'a fight', { by: foe, pods: false });
  const built = [];
  g.hear = (e) => { if (e.kind === 'sovereign.built') built.push(e); };
  const loseDay = w.day;
  // Keep stores stocked so rebuild is not stalled by shortages during the unit test
  for (let d = 0; d < expectedDays + 30 && !built.length; d++) {
    for (const [good, kg] of [['plate', 5e7], ['parts', 1e7], ['supplies', 5e6], ['nevenite', 5000]]) {
      if ((w.places[H].store[good] || 0) < kg) g.x('test').make(H, good, kg, 'test stock');
    }
    g.day();
    assert.ok(sovShips(w, f).length <= 1, 'never more than 1 Sovereign while rebuilding');
  }
  assert.equal(built.length, 1, 'lost Sovereign should be rebuilt');
  assert.ok(built[0].days >= expectedDays, `rebuild took ${built[0].days} days, expected >= ${expectedDays}`);
  assert.ok(Math.abs(built[0].metal - expectedCost.metal) < 1, `rebuild paid ${built[0].metal} metal, expected ${expectedCost.metal}`);
  assert.ok(Math.abs(built[0].nev - expectedCost.nev) < 0.1, `rebuild paid ${built[0].nev} nev, expected ${expectedCost.nev}`);
  assert.equal(sovShips(w, f).length, 1, 'faction should have 1 Sovereign after rebuild');
  assert.ok(w.day - loseDay >= expectedDays);
  assert.ok(g.balance() < 1e-9);

  // Check view() exposes Sovereign info without raw faction IDs in text or leaking remote enemy wear
  const v = g.view();
  assert.ok(v.war?.sovereigns?.[f], 'war.sovereigns should expose faction Sovereign status');
  assert.equal(v.war.sovereigns[f].name, HULLS[hull].name);
  if (w.me.at !== H && w.me.faction !== f) assert.equal(v.war.sovereigns[f].wear, undefined, 'remote enemy wear stays hidden');

  // Regression: duplicate transfer to a faction that already owns a Sovereign (or has none like uic) never leaves 2 live Sovereigns
  const extra = g.x('test').ship({ hull, own: 'me', at: H, crew: 10, tags: ['can:fight'] });
  g.x('test').give(extra, f);
  g.drain();
  assert.equal(sovShips(w, f).length, 1, 'transferring duplicate Sovereign must not create 2 live Sovereigns');
  const extraUic = g.x('test').ship({ hull, own: 'me', at: H, crew: 10, tags: ['can:fight'] });
  g.x('test').give(extraUic, 'uic');
  g.drain();
  assert.equal(sovShips(w, 'uic').length, 0, 'uic must never keep a Sovereign');

  // Regression: player destroying a Sovereign emits clean news without raw "me"
  const [curSov] = sovShips(w, f)[0];
  g.x('test').lose(curSov, 'a fight', { by: 'me', pods: false });
  g.drain();
  const sovNews = g.view().leaders.news.findLast((n) => n.kind === 'sovereign');
  assert.ok(sovNews && /to you/.test(sovNews.text) && !/\bme\b/.test(sovNews.text), `clean player-kill news: ${sovNews?.text}`);

  // Regression: ended faction with a queued sovereign job does not report 'building' forever
  V.jobs[f].push({ what: 'sovereign', hull, mods: [], metal: 100, nev: 10, paidMetal: 0, paidNev: 0, days: 50, done: 0, start: w.day });
  (V.ended ??= {})[f] = w.day;
  assert.equal(g.view().war.sovereigns[f].state, 'lost', 'ended faction must not report building');
  delete V.ended[f];
  V.jobs[f] = V.jobs[f].filter((j) => j.what !== 'sovereign');

  // Save / load determinism
  const snap = g.save();
  const h = open(snap, { systems: warLed, guard: true });
  g.days(15); h.days(15);
  assert.equal(g.save(), h.save());
});

test('AG-G6: 10 years on seeds 1 to 6 — never two Sovereigns, at least one lost, books close', () => {
  let totalLost = 0, totalBuilt = 0, totalSailed = 0, maxPerFaction = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const g = create({ seed, systems: warLed });
    const w = g.w, V = w.sys.war;
    g.hear = (e) => {
      if (e.kind === 'sovereign.lost') totalLost++;
      if (e.kind === 'sovereign.built') totalBuilt++;
      if (e.kind === 'sovereign.sail') totalSailed++;
    };
    for (let d = 0; d < 3650; d++) {
      g.day();
      if (d % 10 === 0 || d === 3649) {
        for (const f of V.fs) {
          const n = sovShips(w, f).length;
          if (n > maxPerFaction) maxPerFaction = n;
          assert.ok(n <= 1, `seed ${seed} day ${w.day}: ${f} has ${n} Sovereigns`);
          const jobs = (V.jobs[f] || []).filter((j) => j.what === 'sovereign').length;
          assert.ok(n + jobs <= 1, `seed ${seed} day ${w.day}: ${f} has ${n} live + ${jobs} building Sovereigns`);
        }
      }
    }
    assert.ok(g.balance() < 1e-9, `seed ${seed}: balance ${g.balance()} not closed`);
    finite(w);
  }
  console.log(`AG-G6 6x10y: maxPerFaction=${maxPerFaction}, sailed=${totalSailed}, lost=${totalLost}, rebuilt=${totalBuilt}`);
  assert.equal(maxPerFaction, 1, 'at most one Sovereign per faction');
  assert.ok(totalLost >= 1, `expected at least 1 Sovereign lost over 6x10y, got ${totalLost}`);
});
