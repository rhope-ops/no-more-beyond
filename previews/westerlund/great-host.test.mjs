// Block G of docs/tasks/westerlund-takeover.md: the great war on the real modules. Run: node --test great-host.test.mjs
import { markHot, ensureDeals } from './pirates-deals.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { finite, pair } from './game-core.js';
import { run } from './join-leaders.js';
import { questStep, seat } from './leaders-rise.js';
import { CAMPAIGN } from './leaders-data.js';
import * as great from './leaders-great.js';

// a campaign of the Union (exu) against the Federation (gfd), as tryStart() of leaders-great.js writes it. at: where the player is
const setup = (seed, { stage = 'muster', at = 'rally', plan = {}, ...o } = {}) => {
  const g = create({ seed, guard: true, ...o }); g.days(5);
  const w = g.w, V = w.sys.war, H = V.home, x = g.x('test'), C = () => w.sys.leaders.C, rally = H.exu, aim = H.gfd;
  x.stand('exu', 'gfd', -100 - (w.standing[pair('exu', 'gfd')] || 0), 'test'); g.drain();
  C().great = { scars: {}, last: { exu: w.day }, lastSys: { y1: w.day }, lastAll: w.day, n: 7, count: 1, plans: { y1: { id: 'c7', f: 'exu', foe: 'gfd', aim, rally, sys: 'y1', allies: [], stage, day: w.day, march: stage === 'march' ? w.day : w.day + 90, ...(stage === 'march' && { marchDay: w.day }), sure: .7, seen: ['me'], aimKnown: [], answer: null, ...plan } } };
  const put = (p) => { x.halt(w.me.ship, p); g.drain(); }, ev = [];
  put({ rally, aim }[at] ?? at);
  g.hear = (e) => ev.push(e);
  return { g, w, V, H, x, C, rally, aim, put, ev, of: (kind) => ev.filter((e) => e.kind === kind), plan: () => C().great.plans.y1, text: () => C().log.map((e) => e.text).join('\n') };
};
const until = (o, test, most = 40) => { for (let n = 0; n < most && !test(); n++) { if (o.w.sys.me.meet) o.x.say('meet.end', { ship: o.w.sys.me.meet.ship }); o.g.days(1); } return test(); };

// ---- G2: each end of a plan
const ENDS = {
  peace: (o) => { o.x.stand('exu', 'gfd', 150, 'peace'); o.g.drain(); },
  break: (o) => { o.plan().march = o.w.day; for (const m of Object.values(o.V.fleets)) if (m.f === 'exu') { for (const s of m.ships) o.x.scrap(s); delete o.V.fleets[m.id]; } },
  timeout: (o) => { Object.assign(o.plan(), { stage: 'march', marchDay: o.w.day - 130 }); },
  defeat: (o) => { o.x.say('great.done', { id: 'c7', f: 'exu', won: false }); },
};
for (const [how, end] of Object.entries(ENDS)) test(`G2: a plan that ends by ${how} says it one time, frees the player and is news`, () => {
  const o = setup(1), r = o.g.act('leaders', 'join', { side: 'exu' }); assert.ok(r.ok, r.why); assert.equal(o.V.joined.id, 'c7');
  end(o); assert.ok(until(o, () => !o.plan(), 7), 'the plan ends'); o.g.days(1);
  assert.equal(o.of('great.done').filter((e) => e.id === 'c7').length, 1, 'great.done is said one time');
  assert.equal(o.V.joined, undefined, 'the war forgets the player'); assert.equal(o.C().great.joined, undefined, 'the leaders forget the player');
  assert.match(o.text(), /campaign against/); assert.match(o.text(), /You no longer fly with the host/);
});
test('G2: the player can leave the host, and a save whose plan is long gone frees the player', () => {
  const o = setup(1); assert.equal(o.g.act('leaders', 'leave').ok, false); assert.ok(o.g.act('leaders', 'join', { side: 'exu' }).ok);
  const r = o.g.act('leaders', 'leave'); assert.ok(r.ok, r.why); assert.equal(o.V.joined, undefined); assert.equal(o.g.view().leaders.great[0].joined, null); assert.ok(o.plan(), 'the campaign goes on');
  o.V.joined = { id: 'c3', side: 'exu', role: 'lead', place: o.rally, day: 1 }; const g = open(o.g.save(), { guard: true }); g.days(1); assert.equal(g.w.sys.war.joined, undefined); finite(g.w);
});

// ---- G1: one battle, one result, and nobody jumps
// both fleets stand at a place: the host of the campaign and those who hold it
const stage = (o, { at = o.aim, day = null } = {}) => {
  const { w, V, H, x } = o, L = w.sys.leaders, G = { id: 'c7', foe: 'gfd', aim: o.aim, rally: o.rally, stage: 'march', sys: 'y1' };
  L.orders.exu = { ...L.orders.exu, great: { ...G, role: 'lead' } }; L.orders.gfd = { ...L.orders.gfd, great: { ...G, role: 'defend', foe: 'exu', rally: o.aim } };
  for (const [g, kg] of [['nevenite', 1e5], ['supplies', 1e8], ['fuel', 1e8]]) x.make(H.exu, g, kg, 'test');
  const a = Object.values(V.fleets).find((m) => m.f === 'exu' && m.at), b = Object.values(V.fleets).find((m) => m.f === 'gfd' && m.at);
  for (const m of [a, b]) { Object.assign(m, { at, goal: at, route: [], task: m === a ? 'campaign' : 'defend', camp: 'c7', fresh: true, fought: -1, until: w.day + 2 }); for (const s of m.ships) w.ships[s].at = at; }
  if (day) while (w.day < day - 1) { for (const m of [a, b]) { m.fought = w.day + 1; m.until = w.day + 3; } o.g.days(1); }
  for (const m of [a, b]) Object.assign(m, { fought: -1, fresh: true });
  return { a, b };
};
const results = (o) => o.of('fight.end').filter((e) => !e.mine && e.place === o.aim && e.sides.flat().some((s) => o.w.ships[s]?.hull.startsWith('exu')) && e.sides.flat().some((s) => o.w.ships[s]?.hull.startsWith('gfd')));

test('G1: a battle with the player is fought one time: first the fight of the player, then one result for all', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const o = setup(seed, { stage: 'march', at: 'aim' }), { a, b } = stage(o), { w, g } = o; assert.ok(g.act('leaders', 'join', { side: 'exu' }).ok); o.ev.length = 0;
    g.days(1); assert.equal(w.fight?.why, 'campaign'); assert.equal(w.fight.place, o.aim); assert.equal(results(o).length, 0, `seed ${seed}: the battle waits for the fight of the player`);
    assert.deepEqual([a.fought, b.fought], [w.day, w.day], 'both fleets count as fought'); const foe = w.fight.sides[1][0]; assert.equal(w.ships[foe].own, 'gfd');
    const t = g.save(); assert.equal(open(t).save(), t); g.end({ won: 0, lost: [foe] }); assert.equal(results(o).length, 1, `seed ${seed}: one result`); assert.equal(o.V.campBattle, undefined); assert.ok(!Object.values(o.V.fleets).some((m) => m.ships.includes(foe)), 'the dead ship is in no fleet'); assert.ok(g.balance() < 1e-9); finite(w);
  }
});
test('G1: the fight of the player moves the result, and only a little', () => {
  const o = setup(2, { stage: 'march', at: 'aim' }); stage(o); assert.ok(o.g.act('leaders', 'join', { side: 'exu' }).ok); o.g.days(1); assert.ok(o.w.fight); const w0 = JSON.parse(o.g.save()), n = { win: 0, lose: 0 }, N = 120;
  for (let k = 0; k < N; k++) for (const how of ['win', 'lose']) { const g = open(JSON.stringify({ ...w0, seed: 1000 + k })), me = g.w.me.ship; g.hear = (e) => { if (e.kind === 'fight.end' && !e.mine && e.won != null && g.w.ships[e.sides[e.won][0]].own === 'exu') n[how]++; }; g.end(how === 'win' ? { won: 0 } : { won: 1, fled: [me] }); }
  assert.ok(n.win > n.lose, `${n.win} against ${n.lose}`); assert.ok(n.win - n.lose < N * .4, `${n.win} against ${n.lose}`);
});
test('G1: who breaks the last ship of the other side ends the battle, with one result', () => {
  const o = setup(1, { stage: 'march', at: 'aim' }), { b } = stage(o); b.ships.length = 1; assert.ok(o.g.act('leaders', 'join', { side: 'exu' }).ok); for (const m of Object.values(o.V.fleets)) if (m.f === 'gfd' && m !== b) for (const s of m.ships) o.x.scrap(s); for (const s in o.w.ships) if (o.w.ships[s].own === 'gfd' && !b.ships.includes(s)) o.x.scrap(s); o.ev.length = 0;
  o.g.days(1); assert.ok(o.w.fight); o.g.end({ won: 0, lost: [o.w.fight.sides[1][0]] }); assert.equal(results(o).length, 1); assert.equal(o.V.fleets[b.id], undefined); assert.ok(o.g.balance() < 1e-9);
});
test('G1: nobody jumps: the player joins where the host is, flies with it for days and nevenite, and fights where it fights', () => {
  const o = setup(2, { stage: 'march', at: 'jsn' }), { g, w, V, x } = o; o.put(o.H.jsn); const { a } = stage(o); Object.assign(a, { at: o.rally, goal: o.rally, task: 'muster' }); for (const s of a.ships) w.ships[s].at = o.rally;
  const no = g.act('leaders', 'join', { side: 'exu' }); assert.equal(no.ok, false, 'not from another place'); assert.match(no.why, /host/); assert.equal(w.me.at, o.H.jsn);
  o.put(o.rally); x.make(w.me.ship, 'nevenite', 1000); const r = g.act('leaders', 'join', { side: 'exu' }); assert.ok(r.ok, r.why); assert.equal(r.place, o.rally); const nev = () => w.ships[w.me.ship].hold.nevenite, first = nev(), day = w.day, way = [];
  for (let n = 0; n < 40 && !w.fight; n++) { const me = w.sys.me; if (me.meet) { x.say('meet.end', { ship: me.meet.ship }); g.drain(); } g.days(1); if (w.me.at && way.at(-1) !== w.me.at) way.push(w.me.at); if (!w.me.at) assert.equal(w.ships[w.me.ship].to, V.fleets[V.joined.fleet].next, 'on the way with its fleet'); }
  assert.ok(w.fight, `a fight opens (${way})`); assert.equal(w.fight.place, w.me.at); assert.equal(w.sys.me.meet, null, 'no other ship asks for an answer in the battle'); assert.ok(V.fleets[V.joined.fleet].at === w.me.at); assert.ok(way.length > 1 && w.day - day > 1, 'it needs days'); assert.ok(nev() < first, 'it needs nevenite'); assert.ok(g.balance() < 1e-9);
});
test('G1: without nevenite the host flies on alone, and the player knows it', () => {
  const o = setup(2, { stage: 'march' }), { g, w, V, x } = o, { a } = stage(o); Object.assign(a, { at: o.rally, goal: o.rally, task: 'muster' }); for (const s of a.ships) w.ships[s].at = o.rally; x.use(w.me.ship, 'nevenite', w.ships[w.me.ship].hold.nevenite); assert.ok(g.act('leaders', 'join', { side: 'exu' }).ok);
  assert.ok(until(o, () => !V.joined, 12)); assert.equal(w.me.at, o.rally); assert.equal(o.C().great.joined, undefined); assert.match(o.text(), /needs [\d.]+ kg of nevenite\. You no longer fly with the host/);
});
test('G1: another trip ends first, and who flies another way leaves the host', () => {
  const o = setup(1), { g, w, V, x } = o; x.make(w.me.ship, 'nevenite', 1000); w.sys.me.trip = { to: o.aim, from: o.rally, toll: false, day0: w.day, due: w.day + 9, kg: 0, n: 0, stops: [{ at: o.aim, day: w.day + 9, what: 'hop' }] };
  const r = g.act('leaders', 'join', { side: 'exu' }); assert.equal(r.ok, false); assert.match(r.why, /trip/); assert.ok(g.act('me', 'stop').ok); assert.ok(g.act('leaders', 'join', { side: 'exu' }).ok);
  assert.ok(g.act('me', 'go', { to: o.H.jsn }).ok); assert.equal(V.joined, undefined); assert.equal(o.C().great.joined, undefined);
});
test('G1: a campaign that is over never opens a fight for the player', () => {
  const o = setup(2), { g, w, V, x } = o; assert.ok(g.act('leaders', 'join', { side: 'exu' }).ok); ENDS.peace(o); assert.ok(until(o, () => !o.plan(), 7)); x.stand('exu', 'gfd', -200, 'war again'); g.drain();
  const { a, b } = stage(o, { at: o.rally }); for (const m of [a, b]) delete m.camp; a.task = 'home'; b.task = 'raid'; for (const f of ['exu', 'gfd']) delete w.sys.leaders.orders[f].great; o.ev.length = 0; g.days(1); assert.ok(o.of('fight.end').some((e) => !e.mine && e.place === o.rally), 'there is a battle'); assert.notEqual(w.fight?.why, 'campaign'); assert.equal(V.campBattle, undefined);
});
test('G1: a plan that ends on the day when the fight opens first settles the battle', () => {
  const o = setup(3, { stage: 'march', at: 'aim' }), { g, w, V } = o; assert.equal(w.day, 5); const { a, b } = stage(o, { day: 10 }); assert.ok(g.act('leaders', 'join', { side: 'exu' }).ok); o.plan().marchDay = -200; o.ev.length = 0; g.days(1);
  assert.equal(w.day, 10); assert.ok(w.fight); assert.equal(o.plan(), undefined, 'the plan is over'); assert.equal(o.of('great.done').length, 1); assert.equal(results(o).length, 0); const n = a.ships.length + b.ships.length;
  const foe = w.fight.sides[1][0]; g.end({ won: 0, lost: [foe] }); assert.equal(results(o).length, 1, 'the battle has its result'); assert.ok(a.ships.length + b.ships.length < n); assert.equal(V.campBattle, undefined); assert.equal(V.joined, undefined); assert.equal(o.of('great.done').length, 1);
});
test('G1: a defender joins at the place under attack, and fights the host', () => {
  const o = setup(1, { stage: 'march', plan: { aimKnown: ['me'] } }), { g, w } = o; stage(o); const no = g.act('leaders', 'join', { side: 'gfd' }); assert.equal(no.ok, false); assert.match(no.why, /under attack/); o.put(o.aim); const r = g.act('leaders', 'join', { side: 'gfd' }); assert.ok(r.ok, r.why); assert.equal(r.role, 'defend');
  g.days(1); assert.ok(w.fight); assert.equal(w.ships[w.fight.sides[1][0]].own, 'exu'); g.end({ won: 0, lost: [w.fight.sides[1][0]] }); assert.equal(results(o).length, 1);
});
test('G1: a save of the version before, with a battle that waits, opens and goes on', () => {
  const o = setup(1, { stage: 'march', at: 'aim' }); stage(o); assert.ok(o.g.act('leaders', 'join', { side: 'exu' }).ok); o.g.days(1); const w = JSON.parse(o.g.save()); assert.ok(w.sys.war.campBattle); delete w.sys.war.joined; const g = open(JSON.stringify(w), { guard: true }); g.end({ won: 1, fled: [g.w.me.ship] }); assert.equal(g.w.sys.war.campBattle, undefined);
  const v = JSON.parse(JSON.stringify(w)); v.fight = null; v.sys.war.joined = { id: 'c7', side: 'exu', role: 'lead', place: o.aim, day: 5 }; const h = open(JSON.stringify(v), { guard: true }); h.days(3); assert.equal(h.w.sys.war.campBattle?.id ?? null, h.w.fight?.why === 'campaign' ? 'c7' : null); finite(h.w);
});

// ---- G3: supply
const deliver = (o, good, kg) => o.g.act('leaders', 'supply', { id: 'c7', good, kg }), liked = (o) => o.g.view().leaders.factions.exu.value;
test('G3: no goods without pay, and the pay is the price of the port', () => {
  const o = setup(1), { g, w, x } = o; x.make(w.me.ship, 'supplies', 1e5); const S = w.ships[w.me.ship], kg = S.hold.supplies, m = w.money.me, purse = w.money.exu; assert.ok(x.pay('exu', null, purse - 3, 'test'));
  const r = deliver(o, 'supplies', 9e4); assert.equal(r.ok, false, 'an empty purse gets nothing'); assert.match(r.why, /pay|money/); assert.equal(S.hold.supplies, kg); assert.equal(w.money.me, m); assert.ok(x.pay(null, 'exu', 1e6, 'test'));
  const price = g.ask('trade', 'quote', { at: o.rally, good: 'supplies', kg: -9e4 }), y = deliver(o, 'supplies', 9e4); assert.ok(y.ok, y.why); assert.ok(price > 0); assert.equal(y.pay, price); assert.equal(w.money.me, m + price); assert.equal(S.hold.supplies, kg - 9e4); assert.ok(g.balance() < 1e-9); assert.equal(deliver(o, 'supplies', 1e9).ok, false);
});
test('G3: stolen cargo is no gift: the port asks for papers, and clean cargo beside it is taken', () => {
  const o = setup(1), { g, w, x } = o, s = w.me.ship; x.use(s, 'supplies', w.ships[s].hold.supplies || 0, 'test'); x.make(s, 'supplies', 6e4, 'test'); markHot(ensureDeals(w.sys.pirates), s, 'supplies', 'exu', 5e4); const m = w.money.me, r = deliver(o, 'supplies', 2e4); assert.equal(r.ok, false); assert.match(r.why, /stolen/); assert.equal(w.money.me, m); assert.equal(w.ships[s].hold.supplies, 6e4);
  const y = deliver(o, 'supplies', 5000); assert.ok(y.ok, y.why);
});
test('G3: small loads inside the limit of the port are paid and buy no trust', () => {
  const o = setup(1), { g, w, x } = o; x.make(w.me.ship, 'supplies', 2e5); const s0 = liked(o), m = w.money.me; let pay = 0; assert.ok(g.ask('trade', 'lot', { at: o.rally, good: 'supplies' }) > 30 * 5000);
  for (let i = 0; i < 30; i++) { const r = deliver(o, 'supplies', 5000); assert.ok(r.ok, r.why); assert.ok(r.pay > 0, 'each load is paid'); pay += r.pay; } assert.equal(w.money.me, m + pay); g.days(1); assert.ok(liked(o) - s0 < 2, `30 small loads give ${liked(o) - s0}`);
});
test('G3: what a host paid for has a limit of trust for a day, and each further day is worth less', () => {
  const gain = (loads, credits) => { const o = setup(1), { w, x } = o, out = []; for (const n of loads) { const v = liked(o); for (let i = 0; i < n; i++) run(w, w.sys.leaders, o.g.x('leaders'), null, (C, war) => great.fed(C, war, { f: 'exu', at: o.rally, good: 'nevenite', credits })); o.g.days(1); if (w.sys.me.meet) x.say('meet.end', { ship: w.sys.me.meet.ship }); o.g.drain(); out.push(liked(o) - v); } return out; };
  const [one] = gain([1], 60000), [ten, second, third] = gain([10, 10, 10], 60000), [parts] = gain([10], 6000); assert.ok(one > 2, `a dear load helps: ${one}`); assert.ok(Math.abs(ten - one) < .5, `ten on one day give no more: ${ten} and ${one}`); assert.ok(parts > 0 && parts <= one + .5, `the same pay in ten parts brings no more: ${parts} and ${one}`); assert.ok(second < ten && third < second, `${ten}, ${second}, ${third}`);
});

// ---- G4: the aim
test('G4: who joins does not learn the target', () => {
  const o = setup(2, { stage: 'march' }), { g, w } = o, { a } = stage(o); Object.assign(a, { at: o.rally, goal: o.rally, task: 'muster' }); for (const s of a.ships) w.ships[s].at = o.rally;
  const r = g.act('leaders', 'join', { side: 'exu' }); assert.ok(r.ok, r.why); assert.ok(!JSON.stringify(r).includes(`"${o.aim}"`), JSON.stringify(r)); assert.equal(g.view().leaders.great[0].aim, null); assert.ok(g.act('leaders', 'leave').ok);
  const said = [o.H.jsn, o.H.spc, o.aim].map((p) => { o.put(p); if (p === o.aim) o.w.sys.war.fleets = Object.fromEntries(Object.entries(o.V.fleets).filter(([, m]) => m !== a)); return g.act('leaders', 'join', { side: 'gfd' }).why; }); assert.equal(new Set(said).size, 1, said.join(' / '));
});

// ---- G5: an offer of peace
const offer = (o, will) => { const { C, V, x, w } = o; for (const m of Object.values(V.fleets)) if (m.f === 'gfd') { for (const s of m.ships.splice(1)) x.scrap(s); } o.plan().seen.push('gfd'); for (const L of Object.values(C().L)) if (L.f === 'exu') { L.toward.gfd = will; L.values.might = 0; } C().weary.exu = 0; C().push = {}; V.K.gfd.fleets = [['t1', { id: 't1', about: 'exu', d: w.day, conf: .9, site: o.rally, to: null, ships: Array(60).fill({ hull: Object.values(w.ships).find((s) => s.own === 'exu').hull, packs: [] }) }]]; };
test('G5: an offer of peace has an answer: yes ends the campaign, no makes them defend themselves', () => {
  const yes = setup(1); offer(yes, 1); assert.ok(until(yes, () => !yes.plan(), 6)); assert.notEqual(yes.g.ask('leaders', 'treaty', { a: 'exu', b: 'gfd' }), null); assert.match(yes.text(), /makes peace/); assert.equal(yes.of('great.done').length, 1);
  const no = setup(1); offer(no, -1); assert.ok(until(no, () => no.plan()?.answer, 6)); assert.equal(no.plan().answer, 'peace', 'on the day of the refusal they still seek peace'); assert.ok(until(no, () => no.plan()?.answer !== 'peace', 6)); const p = no.plan(); assert.equal(p.peaceOffer.answer, 'no'); assert.ok(['strike', 'muster', 'defend'].includes(p.answer), p.answer); assert.match(no.text(), /refuses the peace/); assert.equal(no.g.ask('leaders', 'orders', { f: 'gfd' }).great.role, p.answer);
});
test('G5: the player who leads the campaign answers the offer: yes, no, and no word for 20 days', () => {
  for (const how of ['yes', 'no', 'wait']) {
    const o = setup(1, { options: { mode: 'campaign' } }), rules = (fn) => run(o.w, o.w.sys.leaders, o.g.x('leaders'), 'exu', fn); for (const k of CAMPAIGN.exu) assert.ok(rules((C) => questStep(C, 'exu', { binds: k, choice: 'yes' }))); assert.ok(rules((C, war) => seat(C, war, 'exu')).ok); offer(o, how === 'yes' ? 1 : -1); assert.ok(until(o, () => o.plan()?.answer === 'peace', 6), how); const i = () => o.C().offers.findIndex((q) => q.f === 'gfd' && q.kind === 'peace'); assert.ok(i() >= 0); assert.equal(o.g.view().leaders.offers[i()].f, 'gfd');
    if (how === 'yes') { const r = o.g.act('leaders', 'accept', { i: i() }); assert.ok(r.ok, r.why); assert.ok(until(o, () => !o.plan(), 6)); assert.equal(o.of('great.done').length, 1); continue; }
    if (how === 'no') { assert.equal(o.g.act('leaders', 'refuse', { i: 99 }).ok, false); const r = o.g.act('leaders', 'refuse', { i: i() }); assert.ok(r.ok, r.why); assert.equal(i(), -1); }
    assert.ok(until(o, () => o.plan()?.answer !== 'peace', how === 'no' ? 6 : 30), how); if (o.plan()) { assert.equal(o.plan().peaceOffer.answer, 'no'); assert.match(o.text(), /refuses the peace/); }
  }
});

// ---- G6: a government without a home
test('G6: guests go home only to a station of the victor or to a free one, never to a third faction', () => {
  for (const spare of [true, false]) {
    const o = setup(4), { g, w, V, H, x } = o, target = H.mma, homes = new Set(Object.values(H)); x.stand('mma', 'uic', 200, 'test'); x.stand('mma', 'gfd', -200, 'test'); g.drain();
    const rest = Object.keys(w.places).filter((p) => w.places[p].site != null && !homes.has(p)); assert.ok(rest.length > 2); for (const p of rest) w.places[p].own = 'exu'; const own = rest.at(-1); if (spare) w.places[own].own = 'gfd';
    const m = Object.values(V.fleets).find((q) => q.f === 'gfd' && q.at); for (const q of Object.values(V.fleets)) if (q !== m && q.at === target) delete V.fleets[q.id]; Object.assign(m, { at: target, goal: target, route: [], task: 'campaign', camp: 'c8' }); for (const s of m.ships) w.ships[s].at = target;
    for (const [k, kg] of [['nevenite', 1e5], ['supplies', 1e8], ['fuel', 1e8]]) x.make(H.gfd, k, kg); w.day = 560; m.until = w.day; Object.assign(V.works[target], { hp: .004, last: w.day }); w.sys.leaders.orders.gfd = { great: { id: 'c8', role: 'lead', foe: 'mma', aim: target, rally: H.gfd, stage: 'march' } }; if (spare) w.places[own].own = 'exu';
    o.ev.length = 0; g.days(1); assert.equal(o.of('seat.fall').length, 1); assert.equal(o.of('seat.moved')[0].mode, 'guest'); if (spare) w.places[own].own = 'gfd';
    w.places[target].own = 'exu'; V.home.gfd = o.aim; V.home.uic = null; (V.ended ??= {}).uic = w.day; for (const f of ['exu', 'jsn', 'nmb', 'spc', 'cng', 'asi']) x.stand('mma', f, -200, 'test'); g.drain(); const t = JSON.parse(g.save()), was = Object.fromEntries(Object.keys(w.places).map((p) => [p, w.places[p].own])); g.days(1);
    const now = Object.keys(w.places).filter((p) => w.places[p].own === 'mma'); assert.deepEqual(now, spare ? [own] : [], `took ${now} of ${now.map((p) => was[p])}`); if (spare) { assert.equal(V.home.mma, own); assert.equal(V.guest, undefined); } else assert.equal(V.guest.mma, 'uic', 'it waits');
    delete t.sys.war.victor; const h = open(JSON.stringify(t), { guard: true }); h.days(3); assert.ok(!Object.values(h.w.places).some((p) => p.own === 'mma')); finite(h.w); // an old save does not know the victor
  }
});

// ---- the flight with the host, by orders of the player only. It needs the handler host.leg of game-me.js
// one fleet of the host at the rally, that leaves for jsn in k days. Nobody else flies
const leaves = (seed, k) => { const o = setup(seed, { stage: 'march' }), { w, V, x } = o, { a } = stage(o); Object.assign(a, { at: o.rally, goal: o.H.jsn, task: 'campaign', route: [o.H.jsn], until: w.day + k }); for (const s of a.ships) w.ships[s].at = o.rally; for (const m of Object.values(V.fleets)) if (m !== a) delete V.fleets[m.id]; for (const s in w.ships) if (w.ships[s].own !== 'me' && !a.ships.includes(s)) x.scrap(s); x.make(w.me.ship, 'nevenite', 1000); w.sys.me.meet = null; o.g.drain(); const r = o.g.act('leaders', 'join', { side: 'exu' }); assert.ok(r.ok, r.why); return o; };
// what a player does: answer, fly on, work or wait. Gives false when no order moves the clock
const live = (g, how = 'work') => { const { w } = g, d = w.day; if (w.fight) { g.end({ won: 0 }); return true; } if (w.sys.me.meet) { for (const n of ['leave', 'talk', 'pay', 'fight']) if (g.act('me', n).ok) return true; return false; } if (g.view().life?.ask) return g.act('life', 'choose', { what: 'on' }).ok; for (const [n, q] of [['on', {}], ...(how === 'work' ? [['work', {}]] : []), ['wait', { days: 1 }]]) if (g.act('me', n, q).ok) return w.day > d || !!w.fight || !!w.sys.me.meet; return false; };
test('FLIGHT: the player is never stuck with the host, whatever the day when it leaves, also after a load', () => {
  let air = 0; for (const load of [false, true]) for (const how of ['work', 'wait']) for (let k = 1; k <= 12; k++) {
    let { g, H } = leaves(2, k), was = air; for (let n = 0; n < 20 && g.w.me.at !== H.jsn; n++) {
      if (load) g = open(g.save(), { guard: true }); if (g.w.me.at == null) { air++; const t = g.view().me.trip; assert.ok(t?.host, 'a flight with the host is a trip'); assert.equal(t.stops[0].at, H.jsn); assert.ok(t.stops[0].hex && t.stops[0].pos); assert.equal(g.act('me', 'go', { to: H.gfd }).ok, false); assert.equal(g.act('me', 'wait', { days: 1 }).ok, false); }
      assert.ok(live(g, how), `day ${g.w.day}, leaves in ${k}: no order moves the clock`); }
    assert.equal(g.w.me.at, H.jsn, `leaves in ${k}`); assert.equal(g.w.sys.me.trip, null); if (how === 'wait') assert.equal(air, was + 1, 'one day at a time: the clock stops in flight'); assert.ok(live(g, how)); assert.ok(g.balance() < 1e-9);
  } assert.ok(air > 0, 'the clock stopped in flight at least one time');
});
test('FLIGHT: who leaves the host in flight comes to the next stop and is free there', () => {
  let n = 0; for (let k = 1; k <= 12; k++) { let { g, H } = leaves(2, k); for (let i = 0; i < 20 && g.w.me.at != null; i++) live(g, 'wait'); assert.equal(g.w.me.at, null); n++; g = open(g.save(), { guard: true });
    assert.ok(g.act('leaders', 'leave').ok); assert.equal(g.w.me.at, null); assert.ok(g.act('me', 'on').ok); assert.equal(g.w.me.at, H.jsn); assert.equal(g.w.sys.war.joined, undefined); while (g.w.sys.me.meet || g.w.fight) live(g); assert.equal(g.w.sys.me.trip, null); assert.ok(g.act('me', 'go', { to: H.exu }).ok); }
  assert.equal(n, 12);
});

// ---- a defender stays
test('DEFEND: when the faction answers with a strike, the player who defends stays at the place under attack', () => {
  const o = setup(1, { stage: 'muster', at: 'aim', plan: { aimKnown: ['me'], answer: 'strike' } }), { g, w, V, x } = o, { b } = stage(o); x.make(w.me.ship, 'nevenite', 1000); w.sys.leaders.orders.gfd.great.role = 'strike';
  const r = g.act('leaders', 'join', { side: 'gfd' }); assert.ok(r.ok, r.why); assert.equal(r.role, 'defend'); const kg = w.ships[w.me.ship].hold.nevenite;
  for (const m of Object.values(V.fleets)) if (m.f === 'exu') { m.at = o.rally; for (const s of m.ships) w.ships[s].at = o.rally; } Object.assign(b, { task: 'campaign', camp: 'c7', route: [o.rally], until: 0, goal: o.rally });
  g.days(1); assert.equal(b.next, o.rally, 'the strike host flies'); assert.equal(w.me.at, o.aim); assert.equal(w.ships[w.me.ship].hold.nevenite, kg); assert.ok(V.joined, 'the player still defends');
});

// ---- supply: only a rally of their side, and the limit of the trade
test('SUPPLY: a rally that somebody else holds gets nothing and pays nothing, one of an ally does', () => {
  const o = setup(1), { g, w, x } = o; x.make(w.me.ship, 'supplies', 1e5); const S = w.ships[w.me.ship], kg = S.hold.supplies, m = w.money.exu, me = w.money.me;
  for (const own of ['gfd', 'free', null]) { w.places[o.rally].own = own; const r = deliver(o, 'supplies', 4e4); assert.equal(r.ok, false, `${own}`); assert.match(r.why, /do not hold/); assert.equal(S.hold.supplies, kg); assert.equal(w.money.exu, m); assert.equal(w.money.me, me); }
  o.plan().allies = ['jsn']; w.places[o.rally].own = 'jsn'; const r = deliver(o, 'supplies', 4e4); assert.ok(r.ok, r.why);
});
test('SUPPLY: the host takes no more in one day than the port deals, together with what the player sells there', () => {
  const o = setup(1), { g, w, x } = o, good = 'nevenite', at = o.rally, lot = () => g.ask('trade', 'lot', { at, good }); x.pay(null, 'exu', 1e9, 'test'); x.make(w.me.ship, good, 2e5); const all = lot(), S = w.ships[w.me.ship]; assert.ok(all > 10 && all < 1e5);
  const have = S.hold[good], big = deliver(o, good, Math.ceil(all) + 10); assert.equal(big.ok, false); assert.match(big.why, /today/); assert.equal(S.hold[good], have);
  const half = Math.floor(all / 2), price = g.ask('trade', 'quote', { at, good, kg: -100 }); assert.ok(deliver(o, good, half).ok); assert.ok(Math.abs(lot() - (all - half)) < 1); assert.ok(g.ask('trade', 'quote', { at, good, kg: -100 }) < price, 'the price falls');
  const sold = g.act('trade', 'sell', { good, kg: 1e5 }); assert.ok(sold.ok && sold.kg <= all - half); const no = deliver(o, good, 100); assert.equal(no.ok, false); assert.match(no.why, /today/); assert.ok(g.balance() < 1e-9);
  g.days(1); if (w.sys.me.meet) x.say('meet.end', { ship: w.sys.me.meet.ship }); g.drain(); assert.ok(deliver(o, good, half).ok, 'the next day has its own limit');
});

// ---- which campaign
test('ID: with two campaigns of one faction the player joins the one of the button', () => {
  const o = setup(1), { g, C, H } = o, p = { ...o.plan(), id: 'c8', f: 'gfd', foe: 'jsn', aim: H.jsn, rally: o.aim, sys: 'y2', aimKnown: [] }; C().great.plans = { y2: p, y1: { ...o.plan(), aimKnown: ['me'] } }; o.put(o.aim);
  const lead = g.act('leaders', 'join', { side: 'gfd', id: 'c8' }); assert.ok(lead.ok, lead.why); assert.equal(lead.role, 'lead'); assert.ok(g.act('leaders', 'leave').ok);
  const def = g.act('leaders', 'join', { side: 'gfd', id: 'c7' }); assert.ok(def.ok, def.why); assert.equal(def.id, 'c7'); assert.equal(def.role, 'defend'); assert.equal(g.w.sys.war.joined.id, 'c7'); assert.ok(g.act('leaders', 'leave').ok);
  for (const q of [{ side: 'jsn', id: 'c7' }, { side: 'gfd', id: 'c99' }]) assert.equal(g.act('leaders', 'join', q).ok, false); assert.equal(g.act('leaders', 'join', { side: 'gfd' }).id, 'c8', 'without an id: as before');
});

// ---- the own ships fight beside the player
test('BESIDE: the own escorts are in the campaign fight, on the side of the player, and nobody else comes in by it', () => {
  const o = setup(1, { stage: 'march', at: 'aim' }), { g, w, x } = o; stage(o); const own = (at) => x.ship({ hull: 'yard:small', own: 'me', at, crew: 5, tags: ['can:fight'] }), a = own(o.aim), b = own(o.aim), far = own(o.rally), yard = own(o.aim); x.set(yard, { state: 'yard' }); g.drain();
  assert.ok(g.act('leaders', 'join', { side: 'exu' }).ok); g.days(1); assert.ok(w.fight); const [mine, foes] = w.fight.sides; assert.deepEqual([...mine].sort(), [w.me.ship, a, b].sort()); assert.equal(mine[0], w.me.ship); assert.equal(foes.length, 1); assert.ok(!mine.includes(far)); assert.equal(w.fight.late, undefined);
  g.end({ won: 0, lost: [foes[0], b] }); assert.equal(results(o).length, 1); assert.equal(w.ships[b].state, 'wreck'); assert.equal(w.ships[a].own, 'me'); assert.equal(w.sys.war.campBattle, undefined); assert.ok(g.balance() < 1e-9);
});
