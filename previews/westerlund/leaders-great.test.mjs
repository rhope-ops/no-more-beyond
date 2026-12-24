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

import { GREAT_WAR } from './game-war.js';

test('AG-D3: siege waits until year 1.5, drops capital to 0, balances loot/burn, moves home, and protects story faction', () => {
  const g = create({ seed: 3, systems: fullSystems, guard: true });
  g.days(5);
  const V = g.w.sys.war, H = V.home, C = g.w.sys.leaders.C;
  const att = 'gfd', def = 'exu', target = H[def];
  g.x('test').stand(att, def, -100 - (g.w.standing[pair(att, def)] || 0), 'test');
  const m = Object.values(V.fleets).find((f) => f.f === att && f.at);
  assert.ok(m);
  // Move attacker fleet directly to defender seat with hp=.35
  m.at = target; m.goal = target; m.route = []; m.task = 'campaign'; m.camp = 'c3'; m.until = g.w.day;
  for (const s of m.ships) g.w.ships[s].at = target;
  V.works[target].hp = 0.35;
  g.w.sys.leaders.orders[att] = { ...(g.w.sys.leaders.orders[att] || {}), great: { id: 'c3', role: 'lead', foe: def, aim: target, rally: H[att], stage: 'march' } };
  C.great = { scars: {}, last: {}, lastSys: {}, lastAll: -9999, plans: { y1: { id: 'c3', f: att, foe: def, aim: target, rally: H[att], sys: 'y1', allies: [], stage: 'march', day: 1, march: 1, marchDay: 1, sure: 0.8, seen: [], aimKnown: [], answer: null } }, n: 3, count: 1 };

  // Remove defender fleets at target so siege test is uninterrupted
  for (const fm of Object.values(V.fleets)) if (fm.f === def && fm.at === target) delete V.fleets[fm.id];
  // Before year 1.5, seat does not drop below .35
  V.works[target].last = g.w.day;
  g.days(3);
  assert.equal(V.works[target].hp, 0.35);
  assert.equal(g.ask('war', 'siege', { at: target }), null);

  // Advance clock to year 1.5 and run siege until seat.fall with a fresh heavy host
  g.w.day = GREAT_WAR.siegeDay;
  g.w.sys.leaders.C.great = { scars: {}, last: {}, lastSys: {}, lastAll: GREAT_WAR.siegeDay, plans: { y1: { id: 'c3', f: att, foe: def, aim: target, rally: H[att], sys: 'y1', allies: [], stage: 'march', day: GREAT_WAR.siegeDay, march: GREAT_WAR.siegeDay, marchDay: GREAT_WAR.siegeDay, sure: 0.8, seen: [], aimKnown: [], answer: null } }, n: 3, count: 1 };
  const fresh = Array.from({ length: 10 }, () => g.x('test').ship({ hull: 'gfd-A-ship3', own: att, at: target, crew: 20, tags: ['can:fight'] }));
  m.ships = fresh;
  m.at = target; m.goal = target; m.route = []; m.task = 'campaign'; m.camp = 'c3'; m.until = g.w.day;
  V.fleets[m.id] = m;
  for (const fm of Object.values(V.fleets)) if (fm.f !== att && fm.at === target) delete V.fleets[fm.id];
  V.works[target].last = g.w.day;
  for (const [g0, kg] of [['nevenite', 1e5], ['supplies', 1e8], ['fuel', 1e8]]) g.x('test').make(H[att], g0, kg, 'test');
  g.w.sys.leaders.orders[att] = { ...(g.w.sys.leaders.orders[att] || {}), great: { id: 'c3', role: 'lead', foe: def, aim: target, rally: H[att], stage: 'march' } };
  const falls = [];
  g.hear = (e) => { if (e.kind === 'seat.fall') falls.push(e); };
  g.days(1);
  assert.ok(g.ask('war', 'siege', { at: target }), `asks.siege should report active siege (hp=${V.works[target].hp}, task=${m.task}, ships=${m.ships.length})`);
  for (let d = 0; d < 60 && !falls.length; d++) {
    // Keep attacker supplied and target clear during the synthetic siege test
    for (const fm of Object.values(V.fleets)) {
      if (fm.f === att && fm.at === target) fm.until = g.w.day;
      if (fm.f !== att && fm.at === target) delete V.fleets[fm.id];
    }
    g.days(1);
  }
  assert.equal(falls.length, 1, `seat.fall should fire (hp=${V.works[target].hp}, task=${m.task}, siege=${JSON.stringify(g.ask('war', 'siege', { at: target }))})`);
  assert.equal(falls[0].f, def);
  assert.equal(falls[0].by, att);
  assert.equal(g.ask('war', 'siege', { at: target }), null, 'siege should clear after fall');
  assert.ok(g.balance() < 1e-9, 'loot and burn must keep books in balance');
  const Cafter = g.w.sys.leaders.C;
  assert.equal(Cafter.great.scars[def] > g.w.day, true, 'seat.fall should record revenge scar');
  assert.ok(g.ask('war', 'home', { f: def }) !== target || g.w.places[target].own === def, 'government moved or stayed as vassal');
  assert.deepEqual(Object.keys(g.w.sys.leaders.people).sort(), Object.keys(Cafter.L).sort(), 'people and C.L stay matched');
});

test('AG-D3: protected faction never ends, and extinction emits faction.end cleanly', () => {
  const g = create({ seed: 4, systems: fullSystems, guard: true });
  g.days(5);
  assert.equal(g.ask('leaders', 'protected', { f: 'nmb' }), true);
  assert.equal(g.ask('leaders', 'protected', { f: 'mma' }), false);
  const V = g.w.sys.war;
  // Force mma with zero other places, zero free places, zero allies, and zero non-seat victor stations -> faction.end
  const target = V.home.mma;
  for (const [p, P] of Object.entries(g.w.places)) {
    if (p !== target && P.kind !== 'gate' && (!P.own || P.own === 'mma' || (P.own === 'gfd' && p !== V.home.gfd))) P.own = 'exu';
  }
  const m = Object.values(V.fleets).find((f) => f.f === 'gfd' && f.at);
  assert.ok(m);
  m.at = target; m.goal = target; m.route = []; m.task = 'campaign'; m.camp = 'c8';
  for (const s of m.ships) g.w.ships[s].at = target;
  for (const fm of Object.values(V.fleets)) if (fm.f === 'mma' && fm.at === target) delete V.fleets[fm.id];
  V.works[target].hp = 0.01;
  V.works[target].last = GREAT_WAR.siegeDay + 1;
  g.w.day = GREAT_WAR.siegeDay + 1; m.until = g.w.day;
  g.w.sys.leaders.orders.gfd = { ...(g.w.sys.leaders.orders.gfd || {}), great: { id: 'c8', role: 'lead', foe: 'mma', aim: target, rally: V.home.gfd, stage: 'march' } };
  const ends = [];
  g.hear = (e) => { if (e.kind === 'faction.end') ends.push(e); };
  g.days(1);
  const Cafter = g.w.sys.leaders.C;
  assert.equal(ends.length, 1, 'faction.end should fire when no continuation exists');
  assert.equal(ends[0].f, 'mma');
  assert.equal(g.ask('war', 'home', { f: 'mma' }), null);
  assert.ok(Cafter.great.ended.includes('mma'));
  assert.equal(Object.values(Cafter.L).filter((L) => L.f === 'mma').length, 0);
  assert.deepEqual(Object.keys(g.w.sys.leaders.people).sort(), Object.keys(Cafter.L).sort());
  assert.ok(g.balance() < 1e-9);
});

import { questStep, seat } from './leaders-rise.js';
import { CAMPAIGN } from './leaders-data.js';
import { run as runLeaders } from './join-leaders.js';

test('AG-D3 regression: protected fallback never steals another faction capital or player holding', () => {
  const g = create({ seed: 5, systems: fullSystems, guard: true });
  g.days(5);
  const V = g.w.sys.war, target = V.home.nmb;
  // Make every non-gate place either another faction's capital or owned by 'me'
  const otherHomes = new Map(Object.entries(V.home).filter(([f]) => f !== 'nmb').map(([f, h]) => [f, h]));
  for (const [p, P] of Object.entries(g.w.places)) {
    if (p !== target && P.kind !== 'gate' && ![...otherHomes.values()].includes(p)) P.own = 'me';
  }
  const m = Object.values(V.fleets).find((f) => f.f === 'mma' && f.at);
  assert.ok(m);
  m.at = target; m.goal = target; m.route = []; m.task = 'campaign'; m.camp = 'c9';
  for (const s of m.ships) g.w.ships[s].at = target;
  for (const fm of Object.values(V.fleets)) if (fm.f !== 'mma' && fm.at === target) delete V.fleets[fm.id];
  V.works[target].hp = 0.01;
  V.works[target].last = GREAT_WAR.siegeDay + 1;
  g.w.day = GREAT_WAR.siegeDay + 1; m.until = g.w.day;
  g.w.sys.leaders.orders.mma = { ...(g.w.sys.leaders.orders.mma || {}), great: { id: 'c9', role: 'lead', foe: 'nmb', aim: target, rally: V.home.mma, stage: 'march' } };
  g.days(1);
  // Every other faction's home stays untouched and no player holding was stolen
  for (const [f, h] of otherHomes) assert.equal(V.home[f], h, `${f} home must not be stolen`);
  assert.equal(g.ask('war', 'home', { f: 'nmb' }), target, 'protected nmb keeps its own seat when no safe non-home site exists');
  assert.equal(Object.values(g.w.places).some((P) => P.own === 'me'), true, 'player holdings untouched');
});

test('AG-D4: player sees plan news, warns enemy, joins, supplies with balanced books, and starts campaign from office', () => {
  const g = create({ seed: 6, systems: fullSystems, guard: true, options: { mode: 'campaign' } });
  g.days(5);
  const V = g.w.sys.war, H = V.home;
  // Seed an active muster of exu against gfd and put the player at exu's rally
  const C0 = g.w.sys.leaders.C;
  C0.great = { scars: {}, last: {}, lastSys: {}, lastAll: g.w.day, plans: { y1: { id: 'c1', f: 'exu', foe: 'gfd', aim: H.gfd, rally: H.exu, sys: 'y1', allies: [], stage: 'muster', day: g.w.day, march: g.w.day + 60, sure: 0.72, seen: [], aimKnown: [], answer: null } }, n: 1, count: 1 };
  g.w.sys.leaders.orders.exu = { ...(g.w.sys.leaders.orders.exu || {}), great: { id: 'c1', role: 'lead', foe: 'gfd', aim: H.gfd, rally: H.exu, stage: 'muster' } };
  // Before seeing, greatView is empty and hides sure/aim
  assert.deepEqual(g.view().leaders.great, []);
  // Player spots the muster
  g.x('test').say('great.seen', { id: 'c1', f: 'exu', by: 'me', place: H.exu, ships: 12 });
  g.days(1);
  const gv = g.view().leaders.great;
  assert.equal(gv.length, 1);
  assert.equal(gv[0].aim, null, 'unrevealed enemy aim stays hidden');
  assert.equal('sure' in gv[0], false, 'sure never leaks in view');
  const planItem = g.view().leaders.hand.find((q) => q.kind === 'plan');
  assert.ok(planItem, 'player receives plan news when seeing a muster');

  // Warn enemy (gfd) without knowing aim: gfd learns muster, not aim
  g.w.me.at = H.gfd; g.w.ships[g.w.me.ship].at = H.gfd;
  g.x('test').stand('me', 'gfd', 50 - (g.w.standing[pair('me', 'gfd')] || 0), 'test');
  const res = g.act('leaders', 'give', { id: planItem.id, to: 'gfd' });
  assert.ok(res.ok, res.why);
  assert.ok(g.w.sys.leaders.C.great.plans.y1.seen.includes('gfd'), 'warning adds gfd to seen');
  assert.ok(!g.w.sys.leaders.C.great.plans.y1.aimKnown.includes('gfd'), 'warning without knowing aim does not reveal aim');

  // Visit an ally port to learn the aim (G5)
  g.w.sys.leaders.C.great.plans.y1.allies = ['jsn'];
  g.w.me.at = H.jsn; g.w.ships[g.w.me.ship].at = H.jsn;
  g.x('test').say('dock', { ship: g.w.me.ship, at: H.jsn });
  g.drain();
  assert.ok(g.w.sys.leaders.C.great.plans.y1.aimKnown.includes('me'), 'ally port visit reveals aim to player');
  assert.equal(g.view().leaders.great[0].aim, H.gfd, 'player view now shows the aim');

  // Join and supply at rally (G4) with balanced books
  const far = g.act('leaders', 'join', { side: 'exu' });
  assert.equal(far.ok, false, 'a player at another port cannot join');
  assert.match(far.why, /First fly to the place where the host gathers/);
  g.w.me.at = H.exu; g.w.ships[g.w.me.ship].at = H.exu;
  const jr = g.act('leaders', 'join', { side: 'exu' });
  assert.ok(jr.ok && jr.side === 'exu', jr.why);
  g.x('test').make(g.w.me.ship, 'supplies', 2000, 'test');
  const sr = g.act('leaders', 'supply', { id: 'c1', good: 'supplies', kg: 1500 });
  assert.ok(sr.ok && sr.kg === 1500, sr.why);
  assert.ok(g.balance() < 1e-9);

  // Office decree 'great'
  const g2 = create({ seed: 7, systems: fullSystems, guard: true, options: { mode: 'campaign' } });
  g2.days(3);
  for (const k of CAMPAIGN.gfd) assert.ok(runLeaders(g2.w, g2.w.sys.leaders, g2.x('leaders'), 'gfd', (C) => questStep(C, 'gfd', { binds: k, choice: 'yes' })));
  assert.ok(runLeaders(g2.w, g2.w.sys.leaders, g2.x('leaders'), 'gfd', (C, war) => seat(C, war, 'gfd')).ok);
  const H2 = g2.w.sys.war.home;
  g2.x('test').stand('gfd', 'exu', -100 - (g2.w.standing[pair('gfd', 'exu')] || 0), 'test');
  g2.x('test').make(H2.gfd, 'plate', 1e9, 'test');
  g2.days(1);
  const dr = g2.act('leaders', 'decree', { kind: 'great', with: 'exu' });
  assert.ok(dr.ok, dr.why);
  assert.equal(g2.view().leaders.great.length, 1);
  assert.equal(g2.view().leaders.great[0].f, 'gfd');
  assert.ok(g2.balance() < 1e-9);
});
