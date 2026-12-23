// node --test previews/westerlund/haul.test.mjs   AG-C2 hauling steps 2-5: hauls choices, buoy, cast, line, lead, AI salvager stub
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { space } from './space.js';
import { HOLD } from './game-me.js';
import { cls } from './game-map.js';

function wreckAtPlayer(g, hull = 'exu-P-role1') {
  const x = g.x('test'), at = g.w.me.at;
  const s = x.ship({ hull, own: 'exu', at, crew: 0 });
  x.lose(s, 'test', { pods: false });
  g.drain();
  return s;
}

test('hauls ask returns all 5 ways with shown values matching reality', () => {
  const g = create({ seed: 1 }), s = wreckAtPlayer(g);
  const to = Object.keys(g.w.places).find((p) => p !== g.w.me.at && g.w.places[p].own && g.w.places[p].kind !== 'gate');
  const h = g.ask('salvage', 'hauls', { ship: s, to });
  assert.deepEqual(h.map((q) => q.way), ['load', 'cut', 'tow', 'tug', 'back']);
  for (const q of h) {
    assert.equal(typeof q.ok, 'boolean');
    assert.equal(typeof q.days, 'number');
    assert.equal(typeof q.credits, 'number');
    assert.equal(typeof q.nevenite, 'number');
    assert.equal(typeof q.tonnes, 'number');
    assert.equal(typeof q.worth, 'number');
    assert.equal(typeof q.risk, 'number');
    assert.equal(typeof q.trips, 'number');
    assert.ok(q.says);
  }
  const tugOpt = h.find((q) => q.way === 'tug');
  if (tugOpt.ok) {
    g.x('test').pay(null, 'me', tugOpt.credits + 1000, 'test');
    const c0 = g.w.money.me;
    const r = g.act('salvage', 'tow', { ship: s, to, tug: true });
    assert.ok(r.ok, r.why);
    assert.equal(c0 - g.w.money.me, tugOpt.credits);
  }
});

test('buoy holds a wreck for 60 days and protects its ledger from eviction', () => {
  const g = create({ seed: 2 }), s = wreckAtPlayer(g);
  const b = g.act('salvage', 'buoy', { ship: s });
  assert.ok(b.ok && b.until === g.w.day + 60);
  assert.equal(g.ask('salvage', 'holds', { ship: s }), true);
  assert.equal(g.view().salvage.here.find((q) => q.id === s)?.buoy, b.until);
  // save and load preserves buoy
  const h = open(g.save());
  assert.equal(h.ask('salvage', 'holds', { ship: s }), true);
  assert.equal(h.view().salvage.here.find((q) => q.id === s)?.buoy, b.until);
  // even after 59 days still held
  h.w.day += 59;
  assert.equal(h.ask('salvage', 'holds', { ship: s }), true);
  h.w.day += 2;
  assert.equal(h.ask('salvage', 'holds', { ship: s }), false);
});

test('cast cuts the tow line and line ask reports towing state', () => {
  const g = create({ seed: 3 }), s = wreckAtPlayer(g);
  const to = Object.keys(g.w.places).find((p) => p !== g.w.me.at && g.w.places[p].own && g.w.places[p].kind !== 'gate' && g.w.places[p].own === g.w.me.faction) || Object.keys(g.w.places).find((p) => p !== g.w.me.at && g.w.places[p].own && g.w.places[p].kind !== 'gate');
  g.x('test').make(g.w.me.ship, 'nevenite', 200);
  assert.equal(g.ask('salvage', 'line', {}), false);
  // start a tow directly on the line before arrival completes
  const x = g.x('test');
  x.give(s, 'me');
  x.set(s, { state: 'towed' });
  g.w.sys.salvage.hauls.push(s);
  assert.equal(g.ask('salvage', 'line', {}), true);
  assert.equal(g.view().salvage.line, true);
  const c = g.act('salvage', 'cast', { ship: s });
  assert.ok(c.ok, c.why);
  assert.equal(g.ask('salvage', 'line', {}), false);
  assert.equal(g.w.ships[s].state, 'wreck');
  assert.equal(g.act('salvage', 'cast', { ship: s }).ok, false);
  void to;
});

test('lead links a second own ship at the same hex and clears on null', () => {
  const g = create({ seed: 4 }), x = g.x('test'), at = g.w.me.at;
  const s2 = x.ship({ hull: 'yard:small', own: 'me', at, crew: 6, name: 'Wing' });
  g.drain();
  assert.equal(g.ask('salvage', 'lead', {}), null);
  const l = g.act('salvage', 'lead', { ship: s2 });
  assert.ok(l.ok, l.why);
  assert.equal(g.ask('salvage', 'lead', {}), s2);
  assert.equal(open(g.save()).ask('salvage', 'lead', {}), s2);
  const off = g.act('salvage', 'lead', { ship: null });
  assert.ok(off.ok);
  assert.equal(g.ask('salvage', 'lead', {}), null);
});

test('AI salvager stub respects buoy and never creates more mass than the wreck', () => {
  const g = create({ seed: 5 }), x = g.x('test'), at = g.w.me.at;
  const s = wreckAtPlayer(g);
  const salv = x.ship({ hull: 'exu-P-role5', own: 'exu', at, crew: 12, tags: ['role:salvage'] });
  g.drain();
  // buoy protects the wreck from AI salvage
  assert.ok(g.act('salvage', 'buoy', { ship: s }).ok);
  const plate0 = g.w.ships[salv].hold.plate || 0;
  g.w.sys.me.meet = null;
  g.days(10);
  if (g.w.fight) g.auto();
  assert.equal(g.w.ships[salv].hold.plate || 0, plate0, 'AI must not salvage buoyed wreck');
  assert.equal(g.balance() < 1e-9, true);
  // measure 20-wreck space capacity sanity (warship < start ship < hauler)
  const warship = space({ hull: 'exu-P-role1', hold: {}, tags: [] }).t;
  const starter = space({ hull: 'yard:small', mods: g.w.ships[g.w.me.ship].mods, hold: {}, tags: [] }).t;
  const haulerT = space({ hull: 'exu-P-role5', hold: {}, tags: ['role:trader'] }).t;
  assert.ok(warship < starter && starter < haulerT, `${warship} < ${starter} < ${haulerT}`);
  assert.ok(warship < HOLD[cls({ hull: 'exu-P-role1' })] / 1000);
});

test('partial AI salvage reduces wreck hull ledger and caps by left(ship, plate)', () => {
  const g = create({ seed: 6 }), x = g.x('test'), at = g.w.me.at;
  const s = wreckAtPlayer(g, 'exu-P-role4');
  // give the salvager a small warship hull so its hold is smaller than the medium wreck
  const salv = x.ship({ hull: 'exu-P-role1', own: 'exu', at, crew: 10, tags: ['role:salvage'] });
  g.drain();
  const w0 = g.ask('salvage', 'hauls', { ship: s, to: at });
  const beforeRec = g.w.sys.salvage.wrecks[s]?.hull;
  assert.ok(w0.length === 5);
  // pre-fill salvager partially so left(B, 'plate') binds
  x.make(salv, 'plate', 150000, 'test');
  const plate0 = g.w.ships[salv].hold.plate || 0;
  g.w.sys.salvage.ai.push({ ship: s, by: salv, due: g.w.day + 1, left: 400000 });
  g.w.sys.me.meet = null;
  g.days(5);
  if (g.w.fight) g.auto();
  const gained = (g.w.ships[salv].hold.plate || 0) - plate0;
  assert.ok(gained > 0 && gained <= 400000, `gained ${gained}`);
  if (g.w.ships[s]) {
    const afterHull = g.w.sys.salvage.wrecks[s]?.hull;
    assert.ok(afterHull != null && afterHull <= 400000 - gained + 1, `hull not persisted: ${afterHull} vs ${400000 - gained}`);
  }
  void beforeRec;
});
