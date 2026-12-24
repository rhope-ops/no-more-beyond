// node --test previews/westerlund/pirates-deals.test.mjs   AG-C4: step 0 deeds/confront, hot goods ledger, dens, bait, escort, ransom, amnesty, wishes, player policy
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { ensureDeals, markHot, hotOf, stepDeals, DEALS } from './pirates-deals.js';
import { hexAt } from './game-hex.js';
import { join } from './pirates.js';

test('step 0: confront accepts foe:false and talk owner; met.deed fires on spared/robbed', () => {
  const g = create({ seed: 1 }), x = g.x('test'), deeds = [];
  g.hear = (e) => { if (e.kind === 'met.deed') deeds.push(e); };
  const s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: g.w.me.at, crew: 4 });
  g.drain();
  x.say('confront', { ship: s, at: g.w.me.at, foe: false, talk: 'rivals' });
  g.drain();
  assert.equal(g.w.sys.me.meet.foe, false);
  assert.equal(g.w.sys.me.meet.talk, 'rivals');
  g.w.sys.me.meet.yields = true;
  assert.ok(g.act('me', 'leave').ok);
  assert.ok(deeds.some((d) => d.what === 'spared' && d.ship === s));
});

test('hot goods ledger: return/fence/market close books and prevent finder-share pumping', () => {
  const g = create({ seed: 2 }), x = g.x('test');
  const D = ensureDeals(g.w.sys.pirates);
  x.make(g.w.me.ship, 'parts', 30000, 'test');
  markHot(D, g.w.me.ship, 'parts', 'exu', 30000);
  assert.equal(g.ask('pirates', 'hot', { ship: g.w.me.ship, good: 'parts' }).kg, 30000);
  const c0 = g.w.money.me;
  const r = g.act('pirates', 'dispose', { good: 'parts', kg: 10000, how: 'return' });
  assert.ok(r.ok && r.credits >= 0, r.why);
  assert.equal(g.w.money.me - c0, r.credits);
  // fence another 10000 kg safely (42-60%)
  const f = g.act('pirates', 'dispose', { good: 'parts', kg: 10000, how: 'fence' });
  assert.ok(f.ok, f.why);
  // open market for remaining 10000 kg
  const m = g.act('pirates', 'dispose', { good: 'parts', kg: 10000, how: 'market' });
  assert.ok(m.ok, m.why);
  assert.equal(g.ask('pirates', 'hot', { ship: g.w.me.ship, good: 'parts' }), null);
  assert.equal(g.act('pirates', 'dispose', { good: 'parts', kg: 10000, how: 'return' }).ok, false);
  assert.ok(g.balance() < 1e-9, `balance ${g.balance()}`);
});

test('bait: 100 waits in bad vs quiet places hit plan bands (20-60% vs <5%)', () => {
  let badHits = 0, quietHits = 0;
  for (let i = 0; i < 100; i++) {
    const g = create({ seed: 100 + i }), x = g.x('test'), my = g.w.sys.pirates, D = ensureDeals(my);
    const hx = hexAt(g.w, g.w.me.at);
    // seed 4 recent robberies near player for bad place test
    D.robLog = [1, 2, 3, 4].map((d) => ({ hex: hx, day: g.w.day - d }));
    const pir = my.P.groups.find((q) => !q.over);
    if (pir) pir.at = g.w.me.at;
    x.make(g.w.me.ship, 'parts', 20000, 'test');
    const r = g.act('pirates', 'bait', { good: 'parts', kg: 20000, days: 10 });
    assert.ok(r.ok && r.bad);
    if (x.r(`b/${i}`) < r.chance) badHits++;
  }
  for (let i = 0; i < 100; i++) {
    const g = create({ seed: 300 + i }), x = g.x('test'), D = ensureDeals(g.w.sys.pirates);
    D.robLog = [];
    x.make(g.w.me.ship, 'parts', 20000, 'test');
    const r = g.act('pirates', 'bait', { good: 'parts', kg: 20000, days: 10 });
    assert.ok(r.ok && !r.bad);
    if (x.r(`q/${i}`) < r.chance) quietHits++;
  }
  assert.ok(badHits >= 20 && badHits <= 60, `badHits ${badHits}`);
  assert.ok(quietHits <= 5, `quietHits ${quietHits}`);
});

test('escort: 100 trips hit 5-25% turn rate and >=70% warned beforehand; save/load deterministic', () => {
  let turns = 0, warned = 0;
  for (let i = 0; i < 100; i++) {
    const g = create({ seed: 500 + i }), my = g.w.sys.pirates, grp = my.P.groups.find((q) => !q.over);
    if (!grp) continue;
    const r = g.act('pirates', 'escort', { group: grp.id, days: 10 });
    assert.ok(r.ok, r.why);
    if (my.deals.escort.turnAt != null) { turns++; if (r.warn) warned++; }
  }
  assert.ok(turns >= 5 && turns <= 25, `turns ${turns}`);
  assert.ok(turns === 0 || warned / turns >= .7, `warned ${warned}/${turns}`);
  // secret check: view never exposes turnAt
  const g = create({ seed: 42 }), my = g.w.sys.pirates, grp = my.P.groups.find((q) => !q.over);
  assert.ok(g.act('pirates', 'escort', { group: grp.id, days: 10 }).ok);
  assert.equal(g.view().pirates.deals.escort.turnAt, undefined);
  assert.deepEqual(open(g.save()).view().pirates.deals, g.view().pirates.deals);
});

test('dens, protect, ransom, amnesty, wish, and player policy work with no secret leaks', () => {
  const g = create({ seed: 1 }), w = g.w, my = w.sys.pirates, calm = () => { if (w.fight) g.auto(); w.sys.me.meet = null; my.talk = null; if (w.sys.life?.ask) w.sys.life.ask = null; };
  g.days(1); calm();
  // two groups at a free port become one that is old enough for a den. The den appears in the days of the game, not by a call
  const [grp, other] = my.P.groups.filter((q) => !q.over && w.ships[q.lead]), port = Object.keys(w.places).find((p) => w.places[p].system === 'y1' && w.places[p].own === 'free');
  assert.ok(grp && other && port);
  for (const q of [grp, other]) { q.at = port; q.to = null; q.food = 60; for (const s of q.ships) Object.assign(w.ships[s.id], { at: port, to: null, from: null, due: null }); }
  join(my.P, grp, other); grp.born = w.day - DEALS.denAge;
  const had = grp.ships.map((s) => s.id), D = ensureDeals(my);
  for (let i = 0; i < 12 && !D.dens[grp.id]; i++) { g.day(); calm(); }
  const den = D.dens[grp.id];
  assert.ok(den, 'den should exist for old group with 2+ ships');
  assert.ok(had.includes(den.ship), 'the store ship is a real ship of the group');
  assert.equal(g.view().pirates.deals.dens.length, 0, 'undiscovered den must stay hidden');
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'sell' }).ok, false, 'cannot sell undiscovered den');
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'take' }).ok, false, 'cannot take undiscovered den');
  // the player is in another hex than the group and its den
  const away = Object.keys(w.places).find((p) => hexAt(w, p) !== den.hex && hexAt(w, p) !== hexAt(w, grp.lead) && w.places[p].system === 'y1');
  w.ships[w.me.ship].at = w.me.at = away;
  assert.ok(g.act('pirates', 'wish', { group: grp.id, how: 'help' }).ok);
  assert.equal(g.act('pirates', 'wish', { group: grp.id, how: 'help' }).ok, false, 'cannot repeat wish');
  assert.equal(g.view().pirates.deals.dens.length, 1, 'wish reveals den');
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'take' }).ok, false, 'cannot take den remotely');
  g.x('test').pay(null, 'me', 1e5, 'test');
  assert.ok(g.act('pirates', 'protect', { group: grp.id, how: 'pay' }).ok);
  assert.equal(g.act('pirates', 'protect', { group: grp.id, how: 'pay' }).ok, false, 'cannot stack protection');
  D.ransoms.push({ id: 'r1', group: grp.id, faction: 'exu', people: 2, cr: 1000, until: w.day + 60 });
  const pir = w.money.pir;
  assert.ok(g.act('pirates', 'ransom', { id: 'r1', how: 'pay' }).ok);
  assert.equal(w.money.pir - pir, 1000, 'the pirates have the money of the ransom');
  assert.equal(g.act('pirates', 'ransom', { id: 'r1', how: 'pay' }).ok, false, 'cannot pay the same ransom twice');
  assert.ok(g.act('pirates', 'den', { group: grp.id, how: 'sell' }).ok);
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'sell' }).ok, false, 'cannot sell a den twice');
  // refused dispose must keep hot tag intact
  g.x('test').make(w.me.ship, 'parts', 5000, 'test');
  markHot(D, w.me.ship, 'parts', 'exu', 5000);
  const wasGroup = my.me.group; my.me.group = grp.id;
  assert.equal(g.act('pirates', 'dispose', { good: 'parts', kg: 5000, how: 'return' }).ok, false);
  assert.equal(g.ask('pirates', 'hot', { ship: w.me.ship, good: 'parts' }).kg, 5000, 'hot tag must stay after refusal');
  my.me.group = wasGroup;
  // an amnesty needs a meeting, and the group ends one time
  assert.match(g.act('pirates', 'amnesty', { group: grp.id, faction: 'exu', how: 'true' }).why, /Meet with the pirate group first/);
  w.ships[w.me.ship].at = w.me.at = w.ships[grp.lead].at;
  assert.ok(g.act('pirates', 'amnesty', { group: grp.id, faction: 'exu', how: 'true' }).ok);
  assert.equal(grp.over, 'amnesty');
  assert.equal(g.act('pirates', 'amnesty', { group: grp.id, faction: 'exu', how: 'betray' }).ok, false, 'cannot pump amnesty');
  assert.ok(g.balance() < 1e-9);
});

test('the stores in the tanks of the crew are no payment for pirates, cargo above them is', () => {
  let asked = 0, cargo = 0;
  for (const extra of [0, 60000]) for (let seed = 1; seed <= 12; seed++) {
    const g = create({ seed }), w = g.w, my = w.sys.pirates, me = w.me.ship;
    g.day(); if (w.fight) g.auto(); my.talk = null; if (w.sys.life?.ask) w.sys.life.ask = null;
    const grp = my.P.groups.find((q) => !q.over && w.ships[q.lead]?.state === 'fit');
    if (!grp) continue;
    grp.food = 5; // they are hungry: supplies are what they want most
    const open = 'y1.o:3,3'; // open space, far from a port that protects both
    grp.at = open; grp.to = null; grp.rests = 0; for (const q of grp.ships) Object.assign(w.ships[q.id], { at: open, to: null, from: null, due: null });
    w.ships[me].at = w.me.at = open; w.sys.me.meet = null;
    if (extra) g.x('test').make(me, 'supplies', extra, 'test');
    const tank = g.ask('supply', 'tank', { ship: me }), was = { ...w.ships[me].hold }, had = was.supplies;
    assert.ok(tank.supplies > 0 && had > 0);
    g.x('test').say('confront', { ship: grp.lead, at: w.me.at, foe: true }); g.drain();
    if (!my.talk?.ask) continue;
    asked++;
    if (my.talk.ask.good === 'supplies') { cargo++; assert.ok(my.talk.ask.kg <= had - tank.supplies + 1e-6, `they ask for ${my.talk.ask.kg} kg of a cargo of ${had - tank.supplies}`); }
    if (!g.act('pirates', 'answer', { do: 'pay' }).ok) continue;
    for (const k of ['supplies', 'food', 'gas', 'fuel', 'parts']) assert.ok((w.ships[me].hold[k] || 0) >= Math.min(tank[k] || 0, was[k] || 0) - 1e-6, `${k}: the crew keeps its stores`);
    assert.ok(g.balance() < 1e-9);
  }
  assert.ok(asked >= 10, `${asked} demands`); assert.ok(cargo >= 3, `${cargo} times the cargo`);
});
