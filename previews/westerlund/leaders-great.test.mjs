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

import { GREAT as G2, mustering, onSeen, onDone } from './leaders-great.js';
import { own as kiloOwn } from './leaders-kilo.js';
import { pair } from './game-core.js';

test('AG-D2: campaign muster lifecycle, kilo drop, visibility, enemy answer, and abort face loss', () => {
  const C = court({ seed: 2 });
  const war = {
    day: 30, fs: C.fs,
    sites: [
      { i: 'p1', system: 'y1', own: 'exu', metal: 20, nev: 0.5 },
      { i: 'p2', system: 'y1', own: 'gfd', metal: 20, nev: 0.5 },
    ],
    foes: Object.fromEntries(C.fs.map((f) => [f, new Set(f === 'exu' ? ['gfd'] : f === 'gfd' ? ['exu'] : [])])),
    F: Object.fromEntries(C.fs.map((f) => [f, { home: f === 'exu' ? 'p1' : f === 'gfd' ? 'p2' : `h_${f}`, ships: 12, power: 20, hp: 1, plate: 1e9, food: 1e9, orders: {}, K: { fleets: new Map() } }])),
  };
  C.day = 30;
  // Force favourable conditions for exu -> gfd
  const baseKilo = kiloOwn(C, 'exu');
  C.great = { scars: {}, last: { exu: 30 }, lastSys: { y1: 30 }, lastAll: 30, plans: { y1: { id: 'c1', f: 'exu', foe: 'gfd', aim: 'p2', rally: 'p1', sys: 'y1', allies: [], stage: 'muster', day: 30, march: 30 + G2.musterMin, sure: 0.8, seen: [], aimKnown: [], answer: null } }, n: 1, count: 1 };
  assert.equal(mustering(C, 'exu'), true);
  assert.ok(kiloOwn(C, 'exu') < baseKilo, 'kilo works should drop while mustering');

  // Visibility triggers enemy answer (gfd counter-musters or strikes)
  onSeen(C, { f: 'exu', by: 'gfd', place: 'p1' });
  greatStep(C, war);
  assert.ok(C.great.plans.y1.seen.includes('gfd'));
  assert.ok(['defend', 'muster', 'strike', 'peace'].includes(C.great.plans.y1.answer));
  assert.equal(war.F.exu.orders.great.id, 'c1');
  assert.equal(war.F.exu.orders.great.role, 'lead');

  // Abort when believed odds drop below threshold: head's side loses face
  const H = head(C, 'exu'), sideBefore = C.sides.exu[H.side];
  war.F.exu.power = 1;
  war.F.exu.K.fleets = new Map([['k1', { about: 'gfd', d: 30, conf: 0.9, ships: Array(10).fill({ hull: 'gfd-A-ship3', packs: [] }) }]]);
  C.day = war.day = 30 + G2.musterMin;
  greatStep(C, war);
  assert.equal(C.great.plans.y1, undefined, 'campaign should break off');
  assert.ok(C.sides.exu[H.side] < sideBefore, 'head side should lose face on abort');
  assert.equal(war.F.exu.orders.great, undefined, 'stale great order should be cleared');
});

test('AG-D2: campaign daily cost turns host back when stores empty, and multi-fleet battle groups allies', () => {
  const g = create({ seed: 1, systems: fullSystems, guard: true });
  g.days(5);
  const C = g.w.sys.leaders.C, V = g.w.sys.war, H = V.home;
  const f = 'exu', foe = 'gfd';
  // Ensure war between exu and gfd, and alliance exu+jsn
  g.x('test').stand(f, foe, -100 - (g.w.standing[pair(f, foe)] || 0), 'test');
  g.x('test').stand(f, 'jsn', 100 - (g.w.standing[pair(f, 'jsn')] || 0), 'test');
  g.x('test').stand('jsn', foe, -100 - (g.w.standing[pair('jsn', foe)] || 0), 'test');
  const fA = Object.values(V.fleets).find((m) => m.f === f && m.at);
  const fJ = Object.values(V.fleets).find((m) => m.f === 'jsn' && m.at);
  const fB = Object.values(V.fleets).find((m) => m.f === foe && m.at);
  assert.ok(fA && fJ && fB);
  const target = H[foe];
  // Put ally + lead + defender at the target and verify ONE combined fight
  for (const m of [fA, fJ, fB]) { m.at = target; m.route = []; m.fresh = true; m.fought = -1; m.task = m.f === f ? 'campaign' : 'defend'; m.camp = 'c9'; for (const s of m.ships) g.w.ships[s].at = target; }
  g.w.sys.leaders.orders[f] = { ...(g.w.sys.leaders.orders[f] || {}), great: { id: 'c9', role: 'lead', foe, aim: target, rally: H[f], stage: 'march' } };
  g.w.sys.leaders.orders.jsn = { ...(g.w.sys.leaders.orders.jsn || {}), great: { id: 'c9', role: 'ally', lead: f, foe, aim: target, rally: H[f], stage: 'march' } };
  g.w.sys.leaders.orders[foe] = { ...(g.w.sys.leaders.orders[foe] || {}), great: { id: 'c9', role: 'defend', foe: f, aim: target, rally: H[foe], stage: 'march' } };
  C.great = { scars: {}, last: {}, lastSys: {}, lastAll: -9999, plans: { y1: { id: 'c9', f, foe, aim: target, rally: H[f], sys: 'y1', allies: ['jsn'], stage: 'march', day: 1, march: 1, marchDay: 1, sure: 0.7, seen: [foe], aimKnown: [foe], answer: 'defend' } }, n: 9, count: 1 };
  const fights = [];
  g.hear = (e) => { if (e.kind === 'fight.end') fights.push(e); };
  g.days(1);
  const big = fights.find((e) => e.place === target);
  assert.ok(big, 'combined fight should happen at target');
  const side0Owners = new Set(big.sides[0].map((s) => g.w.ships[s]?.own));
  const side1Owners = new Set(big.sides[1].map((s) => g.w.ships[s]?.own));
  assert.ok((side0Owners.has(f) && side0Owners.has('jsn')) || (side1Owners.has(f) && side1Owners.has('jsn')), 'exu and jsn allies should fight on ONE side');

  // Emptying supplies turns remaining campaign fleet back with great.done(won:false)
  const doneEvents = [];
  g.hear = (e) => { if (e.kind === 'great.done') doneEvents.push(e); };
  const g2 = create({ seed: 2, systems: fullSystems, guard: true });
  g2.days(5);
  const C2 = g2.w.sys.leaders.C, V2 = g2.w.sys.war, H2 = g2.w.sys.war.home;
  const fM = Object.values(V2.fleets).find((m) => m.f === 'exu' && m.at);
  assert.ok(fM);
  const away = H2.gfd;
  fM.at = away; fM.route = []; fM.task = 'campaign'; fM.camp = 'c7'; fM.goal = away; fM.until = g2.w.day;
  for (const s of fM.ships) g2.w.ships[s].at = away;
  g2.w.sys.leaders.orders.exu = { ...(g2.w.sys.leaders.orders.exu || {}), great: { id: 'c7', role: 'lead', foe: 'gfd', aim: away, rally: H2.exu, stage: 'march' } };
  C2.great = { scars: {}, last: {}, lastSys: {}, lastAll: -9999, plans: { y1: { id: 'c7', f: 'exu', foe: 'gfd', aim: away, rally: H2.exu, sys: 'y1', allies: [], stage: 'march', day: 1, march: 1, marchDay: 1, sure: 0.7, seen: [], aimKnown: [], answer: null } }, n: 7, count: 1 };
  // Drain supplies at home through x.use so books stay balanced
  g2.x('test').use(H2.exu, 'supplies', g2.w.places[H2.exu].store.supplies || 0, 'test drain');
  g2.hear = (e) => { if (e.kind === 'great.done') doneEvents.push(e); };
  g2.days(1);
  assert.equal(fM.task, 'back', 'empty store should turn campaign host back');
  assert.equal(fM.camp, undefined, 'm.camp should be cleared on turn back');
  assert.ok(doneEvents.some((e) => e.id === 'c7' && e.won === false), 'great.done(won:false) should fire');
  assert.ok(g2.balance() < 1e-9);
  onDone(C2, { id: 'c7', won: false, f: 'exu' });
  assert.equal(C2.great.plans.y1, undefined);
});
