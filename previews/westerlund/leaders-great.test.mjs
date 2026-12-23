// Tests for leaders-great.js (Step A: risk / dare, and war ask `home`). Run: node --test previews/westerlund/leaders-great.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { finite } from './game-core.js';
import { court, head } from './leaders.js';
import { GREAT, risk, noteLoss, noteSeat, step as greatStep } from './leaders-great.js';

const warSystems = SYSTEMS.filter((s) => ['map', 'war', 'gates'].includes(s.id));
const fullSystems = SYSTEMS.filter((s) => ['map', 'war', 'gates', 'leaders', 'me'].includes(s.id));

test('risk() applies each factor in GREAT and keeps values exact', () => {
  const C = court({ seed: 1 }), f = 'gfd', H = head(C, f);
  H.values.might = 0; H.values.mercy = 0; C.weary[f] = 0;
  const war = { F: { [f]: { ships: 10, hp: 1, plate: 1e9, food: 1e9, needPlate: 1e6, needFood: 1e4, orders: {} } } };
  assert.equal(risk(C, war, f).dare, 0);

  // pride (might > 0 up to +.1)
  H.values.might = 0.8;
  assert.equal(risk(C, war, f).dare, 0.08);
  H.values.might = -0.5;
  assert.equal(risk(C, war, f).dare, 0);
  H.values.might = 0;

  // mercy (mercy > 0 up to -.1)
  H.values.mercy = 0.6;
  assert.equal(risk(C, war, f).dare, -0.06);
  H.values.mercy = 0;

  // weary (up to -.15)
  C.weary[f] = 1;
  assert.equal(risk(C, war, f).dare, -0.15);
  C.weary[f] = 0;

  // revenge (great defeat and lost seat, expires after 365 days)
  noteLoss(C, f, 2, 0);
  assert.equal(risk(C, war, f).dare, 0);
  noteLoss(C, f, 3, 3);
  assert.equal(risk(C, war, f).dare, 0);
  noteLoss(C, f, 3, 1);
  assert.equal(risk(C, war, f).dare, GREAT.revenge);
  C.day += GREAT.revengeDays;
  assert.equal(risk(C, war, f).dare, 0);
  noteSeat(C, f);
  assert.equal(risk(C, war, f).dare, GREAT.revenge);
  greatStep(C, war);
  assert.equal(war.F[f].orders.dare, GREAT.revenge);

  // last chance (<= 3 ships or hp < .5)
  delete C.great.scars[f];
  war.F[f].ships = 3;
  assert.equal(risk(C, war, f).dare, GREAT.lastChance);
  war.F[f].ships = 10;
  war.F[f].hp = 0.49;
  assert.equal(risk(C, war, f).dare, GREAT.lastChance);
  war.F[f].hp = 1;

  // hunger (plate or food under 30 days)
  war.F[f].plate = 29 * 1e6;
  assert.equal(risk(C, war, f).dare, GREAT.hunger);
  war.F[f].plate = 1e9;
  war.F[f].food = 29 * 1e4;
  assert.equal(risk(C, war, f).dare, GREAT.hunger);
  war.F[f].food = 1e9;

  // kilo >= 2 stages ahead (only publicly visible >= 3 or told)
  C.kilo.all.exu = { f: 'exu', holder: 'exu', stage: 2, told: {} };
  assert.equal(risk(C, war, f).dare, 0); // secret stage 2 is invisible
  C.kilo.all.exu = { f: 'exu', holder: 'exu', stage: 3, told: {} };
  assert.equal(risk(C, war, f).dare, GREAT.kiloBehind);

  // scar expiry cleanup
  C.great.scars[f] = C.day - 1;
  greatStep(C, war);
  assert.equal(C.great.scars[f], undefined);
});

test('war ask home { f } returns current home and follows moves', () => {
  const g = create({ seed: 1, systems: warSystems, guard: true });
  const h = g.ask('war', 'home', { f: 'exu' });
  assert.ok(h && g.w.places[h].own === 'exu');
  assert.equal(g.ask('war', 'home', { f: 'zzz' }), null);
  const other = Object.keys(g.w.places).find((p) => p !== h && g.w.places[p].own === 'exu') || h;
  g.w.sys.war.home.exu = other;
  assert.equal(g.ask('war', 'home', { f: 'exu' }), other);
});

test('without leaders, and with mute leaders, the war is byte-for-byte identical', () => {
  const mute = { id: 'leaders', v: 1, every: 0, start: () => ({}), asks: {} };
  const a = create({ seed: 2, systems: warSystems });
  const b = create({ seed: 2, systems: [...warSystems, mute] });
  a.days(200);
  b.days(200);
  assert.equal(JSON.stringify(a.w.sys.war), JSON.stringify(b.w.sys.war));
});

test('leaders publish orders.dare every 5 days without leaking secrets into view', () => {
  const g = create({ seed: 1, systems: fullSystems, guard: true });
  g.days(6);
  const o = g.ask('leaders', 'orders', { f: 'gfd' });
  assert.equal(typeof o.dare, 'number');
  assert.ok(Number.isFinite(o.dare));
  assert.ok(o.dare >= -.25 && o.dare <= .7, `dare out of range: ${o.dare}`);
  assert.ok(!/"dare"|"scars"/.test(JSON.stringify(g.view().leaders)));
  const saveBytes = JSON.stringify(g.w.sys.leaders.C.great || {}).length;
  assert.ok(saveBytes < 4096, `C.great too large: ${saveBytes}`);
  const s = g.save(), h = open(s, { systems: fullSystems, guard: true });
  g.days(30); h.days(30);
  assert.equal(g.save(), h.save());
  assert.ok(g.balance() < 1e-9);
  finite(g.w);
});
