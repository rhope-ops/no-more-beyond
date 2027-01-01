// Tests for Job 8: rim home systems, core richness, lasting 1-year blows,
// dynamic neighbor-roaming XFT visits with false signs, 8-choice table with prices,
// worth-driven mood() competition, priority system port needs, and dock food news.
// Run: node --test previews/westerlund/war-region.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { blowLoad, placeBlowLoad, MINDS, recordBlow, throttled, inTruce } from './war-minds.js';
import { XENO } from './game-war.js';

const days = (g, n) => {
  const to = g.w.day + n;
  while (g.w.day < to) {
    g.days(to - g.w.day);
    if (g.w.fight) g.end({ won: null });
  }
};

test('every faction starts in its own rim home system; core is richer in nevenite and unclaimed at start', () => {
  const g = create({ seed: 1, guard: true });
  const w = g.w, fs = w.sys.war.fs;
  const homeSystems = new Set();
  for (const f of fs) {
    const H = w.sys.war.home[f];
    assert.ok(H && w.places[H], `${f} has no capital`);
    const y = w.places[H].system;
    assert.equal(w.systems[y].rim, true, `${f} capital system ${y} must be on the rim`);
    assert.equal(w.systems[y].homeOf, f, `${y} homeOf must match ${f}`);
    assert.ok(!homeSystems.has(y), `${f} shares home system ${y} with another faction`);
    homeSystems.add(y);
    // No rival owns a non-gate station in f's rim home system on day 0
    for (const P of Object.values(w.places)) {
      if (P.system === y && P.own && P.own !== 'free' && P.kind !== 'gate') {
        assert.equal(P.own, f, `${P.name} in ${f} rim home belongs to ${P.own}`);
      }
    }
  }
  assert.equal(homeSystems.size, fs.length, 'each faction has its own distinct rim home system');

  // Core system (y1) starts unclaimed (except free port) and has denser nevenite than rim homes
  const coreSys = w.systems.y1;
  assert.equal(coreSys.rim, false);
  assert.ok(coreSys.coreDepth >= .95, `coreDepth ${coreSys.coreDepth}`);
  const coreSites = Object.values(w.places).filter((p) => p.system === 'y1' && p.kind === 'field');
  assert.ok(coreSites.length >= 3, 'core should hold contested fields');
  assert.ok(coreSites.every((p) => !p.own), 'core fields start unclaimed');
  const coreNev = coreSites.reduce((s, p) => s + (p.nev || 0), 0) / coreSites.length;
  const rimSites = Object.values(w.places).filter((p) => w.systems[p.system]?.rim && p.kind !== 'gate' && p.own !== 'free');
  const rimNev = rimSites.reduce((s, p) => s + (p.nev || 0), 0) / rimSites.length;
  assert.ok(coreNev > rimNev * 2, `core avg nevenite (${coreNev.toFixed(2)}) must be >2x rim avg (${rimNev.toFixed(2)})`);

  // Region ask exposes Rim/Mid/Core metadata and prioritySystem points inward
  const reg = g.ask('map', 'region', {});
  assert.ok(reg.length === fs.length + 3, `expected ${fs.length + 3} systems, got ${reg.length}`);
  const prio = g.ask('war', 'priority', { f: w.me.faction });
  assert.ok(prio && prio.system && prio.name && prio.reason, 'faction must report a key priority system');
  assert.ok(g.view().war.priority && g.view().war.priority.system === prio.system);
});

test('lasting 1-year blows decay over 365 days and reduce fleet capacity and yard slips', () => {
  const g = create({ seed: 3 });
  const w = g.w, war = w.sys.war, f = 'exu', H = war.home[f];
  const baseLoad = blowLoad(war, w.day, f);
  assert.equal(baseLoad, 0);
  recordBlow(war, w.day, f, 0.8, 'xeno', H);
  const now = blowLoad(war, w.day, f);
  assert.ok(now >= 0.79, `expected blow load ~0.8, got ${now}`);
  assert.ok(placeBlowLoad(war, w.day, H) >= 0.79);
  // Half a year later: ~50% remains
  const mid = blowLoad(war, w.day + Math.floor(MINDS.blowDays / 2), f);
  assert.ok(mid > 0.35 && mid < 0.45, `half-year decayed blow expected ~0.4, got ${mid}`);
  // After 1 year: fully decayed
  assert.equal(blowLoad(war, w.day + MINDS.blowDays + 1, f), 0);
  assert.equal(placeBlowLoad(war, w.day + MINDS.blowDays + 1, H), 0);
});

test('mood() generates worth-driven strategic conflicts instead of random quarrels', () => {
  const g = create({ seed: 4 });
  const reasons = [];
  g.hear = (e) => { if (e.kind === 'standing' && e.why) reasons.push(e.why); };
  days(g, 365);
  assert.ok(!reasons.includes('a quarrel'), 'mood() must never use random "a quarrel"');
  assert.ok(reasons.includes('competing for rich system'), 'mood() must generate worth-driven "competing for rich system" conflicts');
  assert.ok(g.balance() < 1e-9);
});

test('XFT visits roam neighbor-to-neighbor for 4-5d, emit false signs internally only, and stay secret in view()', () => {
  const g = create({ seed: 2 });
  const w = g.w, war = w.sys.war;
  let visits = 0, roamed = 0, sawFalseInternal = false;
  const visitedByFleet = new Map();
  g.hear = (e) => {
    if (e.kind === 'visit') visits++;
  };
  for (let d = 0; d < 365; d++) {
    days(g, 1);
    for (const m of Object.values(war.fleets)) {
      if (m.f === 'xft' && m.visited?.length >= 2) {
        if (!visitedByFleet.has(m.id)) { visitedByFleet.set(m.id, m.visited.length); roamed++; }
      }
    }
    if (war.xeno?.signs?.some((s) => s.real === false)) sawFalseInternal = true;
    // View must never leak internal `real`, `intent`, `provoked`, `lure`, or `pending`
    if (d % 30 === 0) {
      const txt = JSON.stringify(g.view().war);
      for (const bad of ['"real"', '"intent"', '"provoked"', '"lure"', '"pending"', '"weights"']) {
        assert.ok(!txt.includes(bad), `view().war leaked ${bad}`);
      }
    }
  }
  assert.ok(XENO.stayWatch >= 4 && XENO.stayWatch <= 5 && XENO.stayHarvest >= 4 && XENO.stayHarvest <= 5 && XENO.stayStrike >= 4 && XENO.stayStrike <= 5);
  assert.ok(visits >= 5, `expected >= 5 XFT place visits (including roams), got ${visits}`);
  assert.ok(roamed >= 1, `expected at least one neighbor-to-neighbor XFT roam, got ${roamed}`);
  assert.ok(sawFalseInternal, 'expected at least one false quiet sign inside my.xeno over 365d');
});

test('8-choice table effects (dig_less, truce, dock food news, and knownFood age) work and stay deterministic', () => {
  const g = create({ seed: 5 });
  const w = g.w, x = g.x('test'), war = w.sys.war;
  const nonFarm = Object.keys(w.places).find((p) => w.places[p].own && w.places[p].own !== 'free' && p !== war.home[w.places[p].own] && w.places[p].kind !== 'gate' && !g.ask('trade', 'foodWorld', { at: p }) && w.sys.trade.need[w.places[p].own]);
  assert.ok(nonFarm, 'expected a non-farm station');
  const nfOwn = w.places[nonFarm].own;
  w.ships[w.me.ship].at = nonFarm;
  w.me.at = nonFarm;
  x.use(nonFarm, 'food', w.places[nonFarm].store.food || 0, 'test');
  // Stop food freighters briefly so dock reports hungry
  w.sys.trade.food.ships[nfOwn] = [];
  w.sys.trade.food.next[nfOwn] = 9999;
  days(g, 3);
  const v = g.view();
  assert.ok(v.trade.food && v.trade.food.hungry, 'expected docked port to report hungry');
  assert.ok(v.trade.food.spotMult > 3, `expected high relief multiplier, got ${v.trade.food.spotMult}`);
  assert.ok(v.trade.food.lot50Mult > v.trade.food.lot200Mult, 'relief price must fall with volume');
  assert.ok(v.trade.knownFood[nonFarm] && v.trade.knownFood[nonFarm].age === 0);
  assert.ok(Array.isArray(v.trade.foodNews) && v.trade.foodNews.some((n) => n.kind === 'hungry'), 'expected hungry port in dock foodNews');

  // Direct throttle & truce expiration sanity
  war.throttle = { [nonFarm]: w.day + 2 };
  war.truces = { 'exu|gfd': w.day + 2 };
  assert.equal(throttled(war, w.day, nonFarm), true);
  assert.equal(inTruce(war, w.day, 'exu', 'gfd'), true);
  days(g, 3);
  assert.equal(throttled(war, w.day, nonFarm), false);
  assert.equal(inTruce(war, w.day, 'exu', 'gfd'), false);

  // Save/load determinism mid-run
  const h = open(g.save());
  days(g, 15);
  days(h, 15);
  assert.equal(g.save(), h.save());
  assert.ok(g.balance() < 1e-9);
});

test('review regressions: foreign knownFood uses news snapshot (no live leak) and attacker loss never strains defender yard', () => {
  const g = create({ seed: 6 }), w = g.w, x = g.x('test'), war = w.sys.war;
  const f = w.me.faction;
  const foreign = Object.keys(w.places).find((p) => w.places[p].own && w.places[p].own !== 'free' && w.places[p].own !== f && w.places[p].kind !== 'gate' && w.sys.trade.need[w.places[p].own]);
  assert.ok(foreign);
  const fOwn = w.places[foreign].own;
  // Seed a stale food snapshot in my.news[foreign]
  w.sys.trade.news[foreign] = { day: w.day, how: 'contact', p: {}, f: { name: w.places[foreign].name, own: fOwn, days: 12.5, hungry: false, emptyDays: 0, refugees: 0, selfGrow: false, spotMult: 1 } };
  // Drain live foreign food store to zero and advance 3 days
  x.use(foreign, 'food', w.places[foreign].store.food || 0, 'test');
  w.sys.trade.food.ships[fOwn] = [];
  w.sys.trade.food.next[fOwn] = 9999;
  days(g, 3);
  const kf = g.view().trade.knownFood[foreign];
  assert.ok(kf, 'foreign port with food snapshot must appear in knownFood');
  assert.equal(kf.days, 12.5, 'foreign knownFood must show snapshot days, not live 0 days');
  assert.ok(kf.age >= 3, `expected news age >= 3, got ${kf.age}`);
  // Stale foreign hungry foodNews must NOT leak past the older news snapshot day
  const fNews = g.view().trade.foodNews;
  assert.ok(!fNews.some((n) => n.kind === 'hungry' && n.place === foreign), 'fresh hungry foodNews must not bypass older foreign news snapshot');

  // Destroying an attacker at defender's capital must NOT add a place blow to defender's yard
  const H = war.home[f];
  const before = placeBlowLoad(war, w.day, H, f);
  const atk = x.ship({ hull: 'mma-B-ship1', own: 'mma', at: H, crew: 20, tags: ['can:fight'] });
  x.lose(atk, 'defence', { by: f, pods: false });
  g.drain();
  assert.equal(placeBlowLoad(war, w.day, H, f), before, 'attacker dying at defender home must not strain defender yard');
});

test('review regressions R2: faction observers track XFT signs without player sight, and 2-hop mood() triggers rich-system rivalry', () => {
  const g = create({ seed: 1 });
  const w = g.w, war = w.sys.war;
  const fOther = war.fs.find((q) => q !== w.me.faction && q !== 'mma');
  const hOther = war.home[fOther];
  assert.ok(hOther);
  const s = g.x('war').ask('war', 'systemWorth', { y: 'y1', f: fOther });
  assert.ok(s >= 72, `expected rich core worth >= 72, got ${s}`);
  // Verify XFT signs carry internal `by` observers for factions even when unseen by player, and view() never leaks `by`
  let sawUnseenByFaction = false, sawCompete = false;
  const prevHear = g.hear;
  g.hear = (e) => { if (prevHear) prevHear(e); if (e.kind === 'standing' && e.why === 'competing for rich system') sawCompete = true; };
  for (let d = 0; d < 240; d++) {
    days(g, 1);
    for (const q of war.xeno?.signs || []) {
      if (q.seen == null && Array.isArray(q.by) && q.by.length > 0) sawUnseenByFaction = true;
    }
  }
  assert.ok(sawUnseenByFaction, 'expected factions to observe signs at their own stations even when unseen by player');
  assert.ok(sawCompete, 'expected worth-driven "competing for rich system" deed via 2-hop reach into core');
  assert.ok(!JSON.stringify(g.view().war).includes('"by"'), 'view().war must never leak internal observer list "by"');
});


