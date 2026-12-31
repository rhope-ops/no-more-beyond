// Repairs of the review of AG-G6, G10 and X1 (docs/reviews/2026-12-23-antigravity-handoff/ROUND-3.md). Run: node --test previews/westerlund/ag-war-fix.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { HULLS } from './intel-data.js';
import { rel } from './game-core.js';
import { hexAt, fieldOf } from './game-hex.js';
import { REACH_MIND } from './rivals.js';
import { SIGN, learned } from './signs.js';
import { asked } from './game-panels.js';

const quiet = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; if (g.w.sys.life?.ask) g.w.sys.life.ask = null; };
const far = (w, own) => Object.keys(w.places).find((p) => w.places[p].hex && w.places[p].kind !== 'gate' && (own ? w.places[p].own === own : w.places[p].own && w.places[p].own !== w.me.faction) && fieldOf(w.places[p].hex) !== fieldOf(hexAt(w, w.me.at)));
const xeno = (g, at, intent, more = {}) => { const s = g.x('test').ship({ hull: 'xft-B-ship2', own: 'xft', at, tags: ['can:fight'] }); g.w.sys.war.fleets.xfT = { id: 'xfT', f: 'xft', ships: [s], at, spot: [0, 0], route: [], until: g.w.day + 5, task: 'visit', intent, provoked: intent === 'strike', acted: true, mask: null, goal: null, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0, ...more }; return s; };

test('fault 0: a report to the law carries its reward, and the game can be saved after it', () => {
  let n = 0; for (let seed = 1; seed <= 12 && n < 2; seed++) {
    const g = create({ seed }), w = g.w; for (let d = 0; d < 45; d++) { quiet(g); g.day(); } quiet(g);
    const P = Object.keys(w.ships).find((k) => w.ships[k].own === 'pir' && w.ships[k].state === 'fit'), at = w.me.at; if (!P || !at) continue;
    w.ships[P].at = at; w.sys.me.meet = { ship: P, f: 'pir', n: 1, foe: true, at, size: 0 }; g.x('test').say('meet', { ship: P, at }); g.drain();
    if (!g.view().pirates.met?.choices?.find((q) => q.do === 'inform')?.ok) continue;
    const said = []; g.hear = (e) => { if (e.kind === 'crime.reward') said.push(e.sum); }; if (!g.act('pirates', 'inform', {}).ok || !said.length) continue; n++;
    assert.ok(said.every(Number.isFinite), `the reward is ${said}`); assert.doesNotThrow(() => open(g.save()));
  } assert.ok(n, 'no report was tried');
});
test('fault 0: a departure whose trip is over before the word is heard leaves no NaN', () => {
  const g = create({ seed: 1 }), w = g.w, me = w.me.ship; g.x('test').make(me, 'nevenite', 3000, 'test'); const said = []; g.hear = (e) => { if (e.kind === 'prey') said.push(e.days); };
  for (let i = 0; i < 300; i++) { w.sys.life.prey = null; w.sys.life.last = -99; delete w.ships[me].due; g.x('test').say('leave', { ship: me, at: w.me.at, to: Object.keys(w.places)[1] }); g.drain(); }
  assert.deepEqual(said, []); assert.doesNotThrow(() => g.save());
});
test('fault 1: a Sovereign and a Xenoform at one capital do not fight, and nobody gathers against it', () => {
  const g = create({ seed: 3 }), w = g.w, V = w.sys.war, H = V.home.exu, sov = Object.values(V.fleets).find((m) => m.f === 'exu' && m.sov); assert.ok(sov); const xs = xeno(g, H, 'strike'); let fights = 0;
  g.hear = (e) => { if (e.kind === 'fight.end' && e.sides.flat().includes(xs)) { fights++; assert.ok(!e.sides.flat().includes(sov.ships[0]), 'the Sovereign fought it'); const other = e.sides.find((l) => !l.includes(xs)); assert.equal(Object.values(V.fleets).filter((m) => m.ships.some((s) => other.includes(s))).length <= 1, true, 'fleets gathered'); } };
  for (let d = 0; d < 3; d++) { quiet(g); g.day(); } assert.ok(fights > 0);
});
test('fault 2: the view has the signs that the player or a source of the player could see, and no other', () => {
  let all = 0, shown = 0; for (let seed = 1; seed <= 4; seed++) { const g = create({ seed }), w = g.w; for (let d = 0; d < 250; d++) { quiet(g); g.day(); const X = w.sys.war.xeno, v = g.view().war, here = fieldOf(hexAt(w, w.me.at) || '-:');
    const ok = (p) => w.places[p]?.own === 'me' || w.places[p]?.own === w.me.faction || w.places[p]?.hex && fieldOf(w.places[p].hex) === here || Object.values(w.ships).some((s) => s.own === 'me' && s.at === p);
    for (const s of X.signs) if (s.day === w.day) { all++; const has = v.xenoSigns.some((q) => q.place === s.place && q.day === s.day); assert.equal(has, ok(s.place), `seed ${seed} day ${w.day}`); shown += has; } } }
  assert.ok(all > 8 && shown < all, `${shown} of ${all}`);
});
test('fault 2: a trace waits for who comes later: hidden far away, shown when the player arrives', () => {
  const g = create({ seed: 2 }), w = g.w, X = w.sys.war.xeno, p = far(w); X.traces = [{ day: 0, place: p, what: 'scar', text: 'T' }]; assert.equal(g.view().war.xenoTraces.length, 0); assert.ok(g.x('test').go(w.me.ship, p, 1)); for (let d = 0; d < 3 && w.me.at !== p; d++) { quiet(g); g.day(); } assert.equal(w.me.at, p); assert.ok(g.view().war.xenoTraces.some((t) => t.text === 'T'));
});
test('fault 3: watch, harvest and strike look the same: one flag, one list of choices, one chance', () => {
  const see = (intent) => { const g = create({ seed: 5 }), w = g.w, p = Object.keys(w.places).find((q) => w.places[q].own === 'exu' && w.places[q].kind !== 'gate' && w.places[q].hex); xeno(g, p, intent, { acted: false }); const [f, xy] = w.places[p].hex.split(':'), [a, b] = xy.split(',').map(Number), hex = `${f}:${a + 1},${b}`; w.ships[w.me.ship].at = hex; w.me.at = hex; w.sys.life.ask = null; w.sys.life.last = -99; w.sys.life.heard = Object.fromEntries(g.ask('life', 'near', { hex }).filter((c) => c.own !== 'xft').map((c) => [c.id, w.day])); g.x('test').say('contact.now', { hex }); g.drain(); assert.ok(w.sys.life.ask, 'no question'); const v = g.view().life; return { near: v.near, ask: v.ask, page: asked(g.view()) }; };
  const a = see('watch'); assert.deepEqual(see('harvest'), a); assert.deepEqual(see('strike'), a); assert.ok(a.ask.choices.length <= 3); const call = a.ask.choices.find((c) => c.do === 'call'); assert.match(call.say, /nevenite/); assert.match(call.say, /% of the hull/);
});
test('minor: to call a Xenoform can break a worn ship, with and without the nevenite to tear away', () => {
  for (const kg of [0, 200]) { const g = create({ seed: 5 }), w = g.w, me = w.me.ship, p = Object.keys(w.places).find((q) => w.places[q].own === 'exu' && w.places[q].kind !== 'gate' && w.places[q].hex), s = xeno(g, p, 'watch'), x = g.x('test'); x.use(me, 'nevenite', w.ships[me].hold.nevenite || 0, 'test'); if (kg) x.make(me, 'nevenite', kg, 'test'); w.ships[me].wear = .97; w.sys.life.ask = { id: 'q', src: s, kind: 'ship', own: 'xft', foe: true, hex: w.places[p].hex, at: hexAt(w, me), looks: '', d: 1, sure: 2, choices: [{ do: 'call', ok: true, say: '' }] };
    let lost = false; g.hear = (e) => { if (e.kind === 'ship.lost' && e.ship === me) lost = true; }; assert.ok(g.act('life', 'choose', { do: 'call' }).ok); g.drain(); assert.ok(lost, `${kg} kg: the ship flies with no hull left`); }
});
test('fault 4: a Sovereign that sails in secret stays at its last known state, with its age and without news', () => {
  for (const known of [false, true]) { const g = create({ seed: 2 }), w = g.w, V = w.sys.war, C = w.sys.leaders.C, f = V.fs.find((q) => q !== w.me.faction && V.home[q] && !g.x('test').ask('war', 'berth', { f: q }) && Object.values(V.fleets).some((m) => m.sov && m.f === q) && fieldOf(w.places[V.home[q]].hex) !== fieldOf(hexAt(w, w.me.at))), foe = V.fs.find((q) => q !== f && V.home[q]), m = Object.values(V.fleets).find((q) => q.sov && q.f === f), aim = V.home[foe], sys = w.places[aim].system;
    C.great = { scars: {}, last: {}, lastSys: {}, lastAll: -9999, plans: { [sys]: { id: 'cT', f, foe, aim, rally: V.home[f], sys, allies: [], stage: 'march', day: w.day, march: w.day, marchDay: w.day, sure: .8, seen: known ? ['me'] : [], aimKnown: [] } } };
    m.at = null; w.ships[m.ships[0]].at = null; m.task = 'campaign'; m.camp = 'cT'; g.x('war').say('sovereign.sail', { f, ship: m.ships[0], at: V.home[f], to: aim, camp: 'cT' }); g.drain(); w.day += 4; const q = g.view().war.sovereigns[f], news = C.log.some((n) => /Sovereign sails/.test(n.text));
    assert.equal(q.state, known ? 'war' : 'home'); assert.ok(q.age >= 4, `age ${q.age}`); assert.equal(news, known); }
});
test('minor: an empty ship that is robbed does not count', () => {
  for (const full of [false, true]) { const g = create({ seed: 4 }), w = g.w, x = g.x('test'), s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 4 }); if (full) x.make(s, 'parts', 3000, 'test'); g.drain(); w.sys.me.meet = { ship: s, f: 'exu', n: 1, foe: true, at: w.me.at, size: 0, yields: true }; assert.ok(g.act('me', 'rob', {}).ok); assert.equal(w.ships[w.me.ship].robbed || 0, full ? 1 : 0); }
});
test('minor: a faction refuses a second Sovereign, and the ship stays with the player', () => {
  const g = create({ seed: 1 }), w = g.w, x = g.x('test'), f = w.places[w.me.at].own, hull = Object.keys(HULLS).find((h) => HULLS[h].cls === 3 && HULLS[h].fleet === 'exu'), s = x.ship({ hull, own: 'me', at: w.me.at, crew: 50 }); x.pay(null, f, 1e9); g.drain(); quiet(g); const a = g.act('trade', 'ship', { ship: s }); assert.equal(a.ok, false); assert.match(a.why, /Sovereign/); assert.equal(w.ships[s].own, 'me');
});
test('minor: a mind of the Reach waits until the Reach can pay for the body', () => {
  const g = create({ seed: 2 }), w = g.w, R = w.sys.rivals, mk = () => ({ id: 'rT', name: 'Echo', from: 'mma', state: 'returning', readyDay: w.day, first: w.day, last: w.day, returns: 0, level: 1, feel: { grudge: 2, debt: 0, fear: 0, respect: 0 }, past: [], ship: null, person: null }); R.list = [mk()]; const r = R.list[0];
  const set = (n) => { const d = n - w.money.mma; if (d > 0) g.x('test').pay(null, 'mma', d); else g.x('test').pay('mma', null, -d); }; for (let i = 0; i < 11; i++) { set(100); quiet(g); g.day(); } assert.equal(r.state, 'returning'); for (let i = 0; i < 11 && r.state === 'returning'; i++) { set(REACH_MIND.credits * 3); quiet(g); g.day(); } assert.equal(r.state, 'live'); assert.ok(w.money.mma <= REACH_MIND.credits * 2.2, `the Reach still has ${w.money.mma}`);
});
test('minor: a strike on a capital takes one fort or one miner, and never the last one', () => {
  const g = create({ seed: 6 }), w = g.w, V = w.sys.war, H = V.home.exu, W = V.works[H]; for (const m of Object.values(V.fleets)) if (m.f === 'exu') { for (const s of m.ships) g.x('test').scrap(s); delete V.fleets[m.id]; }
  const hit = () => { const was = [W.fort, W.miners]; xeno(g, H, 'strike', { acted: false }); quiet(g); g.day(); assert.equal(V.fleets.xfT?.acted ?? true, true); for (const s of V.fleets.xfT?.ships || []) g.x('test').scrap(s); delete V.fleets.xfT; return was; };
  W.fort = 2; V.jobs.exu = []; hit(); assert.equal(W.fort, 1); W.fort = 1; W.miners = 1; V.jobs.exu = []; hit(); assert.ok(W.fort >= 1 && W.miners >= 1);
});
test('minor: what a player learns after a visit links the sign to the arrival, and says that a quiet station draws less', () => { assert.ok(SIGN.xeno); const w = create({ seed: 1 }).w, t = learned(w, { k: 'xeno', place: 'Aster', a: 'xft', b: null }); assert.match(t, /sign/); assert.match(t, /quiet one draws less/); });
test('presence: a strike on the port of the player asks the player: stay and fight, fly out, or hide', () => {
  const seen = {}; for (const how of ['stand', 'launch', 'hide']) for (let seed = 1; seed <= 6; seed++) {
    const g = create({ seed }), w = g.w, me = w.me.ship, at = w.me.at; quiet(g); const s = xeno(g, at, 'strike'); g.x('war').say('xeno.strike', { place: at, hex: w.places[at].hex, by: 'xft', ship: s }); g.drain(); const v = g.view(), q = v.life.ask; assert.ok(q, 'no question'); assert.deepEqual(q.choices.map((c) => c.do), ['stand', 'launch', 'hide']); assert.doesNotMatch(asked(v), /undefined|NaN/); assert.match(asked(v), /Stay and fight/);
    const c = q.choices.find((k) => k.do === how); if (!c.ok) continue; assert.ok(c.chance >= 0 && c.chance <= 1); let fought = false; g.hear = (e) => { if (e.kind === 'fight.end' && e.sides.flat().includes(me)) fought = true; }; const h = open(g.save()); assert.deepEqual(h.view().life.ask, q); const a = g.act('life', 'choose', { do: how }); g.drain(); assert.ok(a.ok, a.why); assert.ok(a.said); assert.equal(fought, how === 'stand'); if (how === 'launch' && w.me.ship === me) assert.notEqual(w.me.at, at, 'it left the port'); assert.ok(g.balance() < 1e-9); assert.doesNotThrow(() => g.save()); (seen[how] ??= []).push(a.said);
  } assert.ok(seen.launch && seen.hide, 'each way was tried');
  const g = create({ seed: 1 }), w = g.w, p = far(w); g.x('war').say('xeno.strike', { place: p, hex: w.places[p].hex, by: 'xft', ship: xeno(g, p, 'strike') }); g.drain(); assert.equal(w.sys.life.ask, null, 'a strike far away asks nothing');
});
test('supply: a Sovereign that lies at its capital needs less gas than one that sails', () => {
  const need = (sails) => { const g = create({ seed: 8 }), w = g.w, s = Object.keys(w.ships).find((k) => w.ships[k].own === 'mma' && HULLS[w.ships[k].hull]?.cls === 3); assert.ok(s); if (sails) g.x('test').go(s, w.sys.war.home.nmb, 60); w.sys.war.fleets = {}; for (let i = 0; i < 40; i++) { quiet(g); g.day(); } return w.sys.trade.need.mma.gas; }, home = need(false), out = need(true);
  assert.ok(home < out - 60, `${home} at the berth, ${out} under way`);
});
test('news: a war and a peace hold long enough to use them, and still wars start and end', () => {
  let all = 0, asi = 0; for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = create({ seed }), w = g.w, fs = w.sys.war.fs, was = {}, since = {}; let n = 0, starts = 0, ends = 0, days = 0; const broke = new Set(), old = g.hear; g.hear = (e) => { old?.(e); if (e.kind === 'betrayal') broke.add([e.a, e.b].sort().join('|')); };
    for (let d = 0; d < 730; d++) { broke.clear(); quiet(g); g.day(); let on = 0; for (const [i, a] of fs.entries()) for (const b of fs.slice(i + 1)) { if (a === 'mma' || b === 'mma') continue; const k = [a, b].sort().join('|'), war = rel(w, a, b) === 'war', mine = /asi/.test(k); if (war) on++; if (k in was && was[k] !== war) { n++; if (mine) asi++; war ? starts++ : ends++; if (mine && since[k] != null) assert.ok(d - since[k] >= 15 || broke.has(k), `seed ${seed} day ${d} ${k} after ${d - since[k]} days`); since[k] = d; } was[k] = war; } if (on) days++; }
    assert.ok(n >= 30 && n <= 70, `seed ${seed}: ${n} changes`); assert.ok(starts > 3 && ends > 3 && days > 365, `seed ${seed}: ${starts} ${ends} ${days}`); all += n; }
  assert.ok(asi <= all * .5, `${asi} of ${all} by the ASI`); assert.ok(all / 6 >= 35, `${all} changes`);
});
test('supply: convoys arrive at a home port that has a farm and no ore of its own, and it has more in store with them than without', () => {
  // The same six worlds two times. lost: each load of supplies on its way to the port is gone, as if somebody had shot it down. Counted: loads that arrive, and the lowest store of the days 40 to 200, in days of need.
  // This says nothing about ports being safe: a port may run out, and without the convoys most of these do. Until 2026-12-31 the test wanted 25% of the need by convoy in the worlds 3 and 6, but a port with much in store buys little
  const run = (seed, lost) => { const g = create({ seed }), w = g.w, T = w.sys.trade, H = T.home.uic, way = new Map(); assert.ok(T.src.some((q) => q.farm && q.p === H)); w.places[H].rock.ore = 0; g.x('test').use(H, 'supplies', w.places[H].store.supplies || 0, 'test'); let came = 0, least = Infinity;
    const old = g.hear; g.hear = (e) => { old?.(e); if (e.kind !== 'convoy' || e.to !== H || e.good !== 'supplies') return; if (lost) assert.ok(g.x('test').use(e.ship, 'supplies', w.ships[e.ship].hold.supplies, 'test')); else way.set(e.ship, w.ships[e.ship].hold.supplies); };
    for (let i = 0; i < 200; i++) { quiet(g); g.day(); for (const [s, kg] of way) { const S = w.ships[s], left = S?.hold.supplies || 0; if (T.way.some((q) => q.s === s)) { if (left < kg * .01) way.delete(s); /* robbed on the way */ continue; } way.delete(s); if (S && S.state !== 'wreck' && S.at === H && left < kg * .01) came++; } if (i >= 40) least = Math.min(least, (w.places[H].store.supplies || 0) / T.need.uic.supplies); } return { came, least }; };
  for (const seed of [1, 2, 3, 4, 5, 6]) { const a = run(seed), b = run(seed, true); if (process.env.SHOW) console.log(`# world ${seed}: ${a.came} loads arrive, lowest store ${a.least.toFixed(1)} days, without them ${b.least.toFixed(1)}`); assert.ok(a.came > 0, `world ${seed}: no load arrives`); assert.ok(a.least > b.least + 2, `world ${seed}: lowest store ${a.least.toFixed(1)} days with convoys, ${b.least.toFixed(1)} without`); }
});
test('supply: ships that have no gas to sail with burn none', () => {
  const g = create({ seed: 8 }), w = g.w, T = w.sys.trade, H = T.home.mma, burn = (lit) => { T.state.mma.lit = lit; T.src = T.src.filter((q) => q.g !== 'gas'); T.core.mma.gas = 0; g.x('test').make(H, 'gas', 5000, 'test'); let n = 0; const s = w.places[H].store.gas; g.day(); n = s - w.places[H].store.gas; return n; }, dark = burn(.1), full = burn(1); assert.ok(dark < full * .95, `${dark} ${full}`);
});
