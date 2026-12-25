// AG-G2: Room and mood (ship.home from toShip via join-yard, validated in game-core, middle values for faction hulls, old save opens). Run: node --test previews/westerlund/ag-g2.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { Crew } from './people.js';
import { needs } from './mood.js';
import { load, put, save } from './ship-rules.js';
import { HULLS } from './intel-data.js';

function makePair(seed) {
  const gA = create({ seed });
  const gB = open(gA.save());
  // Add a habitat ring (wheel) to gB's design (clear face at section 11 or extend frame)
  const sB = gB.w.me.ship;
  let dB = load(gB.w.ships[sB].mods[0]);
  dB = { ...dB, n: dB.n + 2 };
  dB = put(dB, 'wheel');
  assert.ok(dB, 'wheel fits on extended frame');
  // Refit through yard-style set or design fit + step
  gB.x('test').fit(sB, [save(dB)]);
  // Re-run yard.step backfill by clearing t/home or doing instant refit via yard
  gB.w.ships[sB].t = null;
  gB.w.ships[sB].home = null;
  gB.day(); // yard step sets cls, t, home
  gA.day();
  // Ensure identical human crew and zero debt at port for 60 days
  for (const g of [gA, gB]) {
    const s = g.w.me.ship;
    const c = new Crew('exu', 9001, true);
    c.serve = 'exu';
    for (let i = 0; i < 8; i++) c.add('person', i % 3 === 0 ? 'engineering' : i % 3 === 1 ? 'deck' : 'command');
    g.w.sys.crew.crews[s] = c.save();
    g.w.ships[s].crew = 8;
    g.w.ships[s].at = g.w.me.at = 'y1.o:3,3';
    g.w.sys.me.meet = null;
    g.x('test').make(s, 'supplies', 50000, 'test');
    g.x('test').make(s, 'food', 50000, 'test');
    g.x('test').make(s, 'gas', 50000, 'test');
    g.x('test').make(s, 'fuel', 50000, 'test');
    g.x('test').make(s, 'parts', 50000, 'test');
  }
  return { gA, gB };
}

test('AG-G2: game-core x.set accepts valid ship.home and rejects invalid values', () => {
  const g = create({ seed: 1 }), x = g.x('test'), s = g.w.me.ship;
  assert.ok(g.w.ships[s].home, 'start ship has home from toShip');
  assert.equal(x.set(s, { home: { weight: 0.7, room: 40, green: 0.5, own: 0.2 } }), true);
  assert.equal(g.w.ships[s].home.weight, 0.7);
  // Invalid values rejected without mutating
  assert.equal(x.set(s, { home: { weight: 2, room: 40, green: 0, own: 0 } }), false);
  assert.equal(x.set(s, { home: { weight: -0.1, room: 40, green: 0, own: 0 } }), false);
  assert.equal(x.set(s, { home: { weight: 0.5, room: -5, green: 0, own: 0 } }), false);
  assert.equal(x.set(s, { home: { weight: NaN, room: 40, green: 0, own: 0 } }), false);
  assert.equal(x.set(s, { home: { weight: undefined, room: 40, green: 0, own: 0 } }), false);
  assert.equal(x.set(s, { home: { weight: 0.5, extra: 1 } }), false);
  assert.equal(x.set(s, { home: 'bad' }), false);
  assert.equal(x.set(s, { home: [1, 2] }), false);
  assert.equal(x.ship({ hull: 'yard:small', own: 'me', at: g.w.me.at, crew: 4, home: { weight: undefined } }), false);
  assert.equal(g.w.ships[s].home.weight, 0.7, 'rejected sets leave home unchanged');
  assert.ok(g.save().length > 0 && g.balance() < 1e-9);
});

test('AG-G2: same crew has higher mood with a habitat ring than without after 60 days', () => {
  const { gA, gB } = makePair(1);
  assert.equal(gA.w.ships[gA.w.me.ship].home.weight, 0, 'start ship without wheel has 0 gravity');
  assert.ok(gB.w.ships[gB.w.me.ship].home.weight > 0.5, `ship with wheel has gravity: ${gB.w.ships[gB.w.me.ship].home.weight}`);
  for (let d = 0; d < 60; d++) {
    for (const g of [gA, gB]) {
      g.w.sys.me.meet = null;
      if (g.w.fight) g.auto();
      g.day();
    }
  }
  const mA = gA.view().crew.crew.mood;
  const mB = gB.view().crew.crew.mood;
  assert.ok(mB > mA + 0.02, `mood with habitat ring (${mB.toFixed(3)}) should exceed without (${mA.toFixed(3)})`);
});

test('AG-G2: faction ship without a design gets middle values (0.5), not zero, and old saves open', () => {
  const g = create({ seed: 2 }), x = g.x('test');
  const hull = Object.keys(HULLS).find((h) => HULLS[h].cls === 0 && HULLS[h].fleet === 'exu');
  const fid = x.ship({ hull, own: 'me', at: g.w.me.at, crew: 8 });
  assert.equal(g.w.ships[fid].home, undefined, 'faction hull has no home');
  const c = new Crew('exu', 55, true);
  for (let i = 0; i < 8; i++) c.add('person', 'deck');
  const L = needs({ cls: 0, parts: [], crew: { length: 8 }, home: g.w.ships[fid].home }, c);
  assert.equal(L.weight, 0.5, 'faction ship without design gets middle weight 0.5, not 0');
  assert.equal(L.room, 0.5, 'middle room 0.5');
  assert.equal(L.own, 0.5, 'middle own 0.5');
  assert.equal(L.fun, 0.5, 'middle fun 0.5');

  // Old save without ship.home opens cleanly and backfills home
  const raw = JSON.parse(g.save());
  delete raw.ships[raw.me.ship].home;
  const restored = open(JSON.stringify(raw));
  restored.day();
  assert.ok(restored.w.ships[restored.w.me.ship].home, 'old save backfills ship.home');
  assert.ok(Number.isFinite(restored.w.ships[restored.w.me.ship].home.room));
});
