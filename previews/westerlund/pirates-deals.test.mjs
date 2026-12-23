// node --test previews/westerlund/pirates-deals.test.mjs   AG-C4: step 0 deeds/confront, hot goods ledger, dens, bait, escort, ransom, amnesty, wishes, player policy
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { ensureDeals, markHot, hotOf, stepDeals, DEALS } from './pirates-deals.js';
import { hexAt } from './game-hex.js';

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
  const g = create({ seed: 7 }), my = g.w.sys.pirates, D = ensureDeals(my), grp = my.P.groups.find((q) => !q.over);
  assert.ok(grp);
  // make group >= 60 days old with >= 2 ships to form a den
  grp.born = g.w.day - 70;
  if (grp.ships.length < 2) {
    const s2 = g.x('test').ship({ hull: 'exu-P-role1', own: 'pir', at: grp.at, crew: 4 });
    grp.ships.push({ id: s2, hull: 'exu-P-role1' });
  }
  stepDeals(g.w, my, g.x('test'));
  assert.ok(D.dens[grp.id], 'den should exist for old group with 2+ ships');
  assert.equal(g.view().pirates.deals.dens.length, 0, 'undiscovered den must stay hidden');
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'sell' }).ok, false, 'cannot sell undiscovered den');
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'take' }).ok, false, 'cannot take undiscovered den');
  assert.ok(g.act('pirates', 'wish', { group: grp.id, how: 'help' }).ok);
  assert.equal(g.act('pirates', 'wish', { group: grp.id, how: 'help' }).ok, false, 'cannot repeat wish');
  assert.equal(g.view().pirates.deals.dens.length, 1, 'wish reveals den');
  assert.equal(g.act('pirates', 'den', { group: grp.id, how: 'take' }).ok, false, 'cannot take den remotely');
  assert.ok(g.act('pirates', 'protect', { group: grp.id, how: 'pay' }).ok);
  assert.equal(g.act('pirates', 'protect', { group: grp.id, how: 'pay' }).ok, false, 'cannot stack protection');
  assert.ok(g.act('pirates', 'amnesty', { group: grp.id, faction: 'exu', how: 'true' }).ok);
  assert.equal(g.act('pirates', 'amnesty', { group: grp.id, faction: 'exu', how: 'betray' }).ok, false, 'cannot pump amnesty');
  D.ransoms.push({ id: 'r1', group: grp.id, faction: 'exu', people: 2, cr: 1000, until: g.w.day + 60 });
  assert.ok(g.act('pirates', 'ransom', { id: 'r1', how: 'pay' }).ok);
  assert.ok(g.act('pirates', 'den', { group: grp.id, how: 'sell' }).ok);
  // refused dispose must keep hot tag intact
  g.x('test').make(g.w.me.ship, 'parts', 5000, 'test');
  markHot(D, g.w.me.ship, 'parts', 'exu', 5000);
  const wasGroup = my.me.group; my.me.group = grp.id;
  assert.equal(g.act('pirates', 'dispose', { good: 'parts', kg: 5000, how: 'return' }).ok, false);
  assert.equal(g.ask('pirates', 'hot', { ship: g.w.me.ship, good: 'parts' }).kg, 5000, 'hot tag must stay after refusal');
  my.me.group = wasGroup;
  assert.ok(g.balance() < 1e-9);
});
