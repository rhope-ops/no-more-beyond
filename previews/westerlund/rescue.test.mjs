// Tests of the rescue: pods, limits, who hears, who comes, the way on, the calls of others. No three.js. Run: node --test rescue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from './rescue-data.js';
import { player, boats, pod, limits, seen, sky, hears, drift, onward, take, start, begin, mine, owed, settle, calls, listen, scan, answer, fate, terms, reach } from './rescue.js';
import { SHIPS } from './battle-ships.js';
import { Battle, auto, look } from './battle.js';

const SEEDS = 400, all = (x) => Object.fromEntries(D.FLEETS.map((f) => [f, x])), kinds = Object.keys(D.BODY), of = { person: 'exu', xeno: 'nmb', cyborg: 'jsn', machine: 'asi', body: 'cng', tissue: 'mma' };
const group = (kind = 'xeno', n = 6) => ({ fleet: of[kind], n, dead: [], boats: Array.from({ length: Math.ceil(n / 3) }, (_, k) => ({ ...pod(`p${k}`, of[kind], 3, Array.from({ length: Math.min(3, n - k * 3) }, (_, i) => ({ i: k * 3 + i, kind, hurt: i === 2 }))), me: k === 0 })) });
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, tally = (l) => l.reduce((o, x) => ({ ...o, [x]: (o[x] || 0) + 1 }), {});
const run = (st, o = {}) => Array.from({ length: o.n || SEEDS }, (_, s) => drift(sky(s, o.sky), group(o.kind), player({ kind: o.kind || 'xeno', faction: of[o.kind || 'xeno'], stand: st }), o));

test('nobody is stuck: every kind of player, 0 cr, every standing, called or silent, comes to a ship in bounded time, by each way on', () => {
  const ends = new Set(); let most = 0;
  for (const kind of kinds) for (const x of [.6, 0, -.6, -1]) for (const mode of ['call', 'quiet']) for (let s = 0; s < SEEDS / 4; s++) {
    let P = player({ kind, faction: of[kind], stand: all(x), losses: s % 9 }); const r = drift(sky(s, { winner: s % 3 ? null : D.FLEETS[s % 9] }), group(kind), P, { plan: [{ day: 0, mode }], choose: () => s % 5 > 0 });
    assert.notEqual(r.end, 'dead'); const l = onward(P, r); assert.ok(l.some((o) => o.sure && !o.cr), `${r.end} ${r.by}`); ends.add(r.end);
    for (const o of l) { let Q = take(P, r, o.id); assert.ok(D.site(Q.site), Q.site); if (!Q.ship) Q = begin(Q, 'work'); assert.ok(Q.ship && Q.cr >= 0 && Number.isFinite(Q.day)); most = Math.max(most, Q.day); }
  }
  assert.deepEqual([...ends].sort(), ['convert', 'favor', 'fee', 'free', 'prison', 'robbed']); assert.ok(most < 500, `${most} days`);
});
test('the promise that the player is found is needed seldom, and without it people die', () => {
  const l = [...run(all(0)), ...run(all(-.6)), ...run(all(0), { plan: [{ day: 0, mode: 'quiet' }] })], used = l.filter((r) => r.saved).length / l.length; console.log(`# the promise was needed in ${(used * 100).toFixed(1)}%`); assert.ok(used < .1, `${used}`);
  const off = run(all(0), { plan: [{ day: 0, mode: 'quiet' }], rule: false, sky: { n: 1 } }).filter((r) => r.end === 'dead').length; assert.ok(off > SEEDS * .02 && off < SEEDS * .7, `${off} of ${SEEDS}`);
});
test('standing decides: friends come free, neutrals want something, foes are hard', () => {
  const [a, b, c] = [.6, 0, -.6].map((x) => { const l = run(all(x)); return { end: tally(l.map((r) => r.end)), cr: mean(l.map((r) => r.cr)), taken: mean(l.map((r) => r.fates.filter((f) => f === 'taken').length)) }; });
  assert.ok((a.end.free || 0) > SEEDS * .8, JSON.stringify(a)); assert.ok((b.end.free || 0) < SEEDS * .5 && (b.end.fee || 0) + (b.end.favor || 0) > SEEDS * .3, JSON.stringify(b)); assert.ok((c.end.prison || 0) > SEEDS * .35 && !(b.end.prison), JSON.stringify(c)); assert.ok(c.taken > b.taken && b.taken > a.taken && b.cr > a.cr);
});
test('place decides: far, dusty and empty places take longer, and the owner of the place comes most often', () => {
  const at = (site) => run(all(0), { sky: { site } }), days = (l) => mean(l.map((r) => r.day)); const by = (l) => Object.entries(tally(l.map((r) => r.by))).sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(by(at('Calder')), 'exu'); assert.equal(by(at('Ostrava')), 'gfd'); assert.equal(by(at('Lantern')), 'mma'); assert.ok(days(at('The Narrows')) > days(at('Calder')) * 1.3, `${days(at('The Narrows'))} ${days(at('Calder'))}`);
});
test('silence hides a pod from everybody who is far away, but not from the winner of the fight, and it costs days', () => {
  for (let s = 0; s < 100; s++) { const w = sky(s, { winner: 'gfd' }), b = group().boats[0]; for (const e of w.ears) assert.equal(hears(w, e, b, 'quiet') != null, !!e.winner); }
  const loud = run(all(-.6)), still = run(all(-.6), { plan: [{ day: 0, mode: 'quiet' }] }); assert.ok(mean(still.map((r) => r.day)) > 3 * mean(loud.map((r) => r.day)));
  // a friend can be called by name: enemies hear it seldom
  const st = { ...all(-.6), exu: .6 }, aim = run(st, { sky: { site: 'Calder' }, plan: [{ day: 0, mode: 'exu' }] }), open = run(st, { sky: { site: 'Calder' } }), free = (l) => l.filter((r) => r.by === 'exu').length; assert.ok(free(aim) > free(open), `${free(aim)} ${free(open)}`);
});
test('law: air, power, heat and range follow from mass, energy and light', () => {
  const b = { ...pod('x', 'exu', 3, [{ i: 0, kind: 'person' }, { i: 1, kind: 'person' }]) }, at = { sun: 100, fall: 0 }, L = limits(b, at); assert.ok(Math.abs(L.air - b.o2 / (2 * .84)) < 1e-9); assert.ok(Math.abs(limits(b, at, { mode: 'quiet' }).power / L.power - (120 + 100) / 120) < .01);
  assert.equal(limits(pod('m', 'asi', 3, [{ i: 0, kind: 'machine' }]), at).air, Infinity); assert.ok(limits(b, at, { sleep: true }).air > L.air * 9.9); assert.equal(L.heat, Infinity); assert.ok(limits(b, { sun: 60000, fall: 0 }).heat < 2); assert.equal(limits(b, { sun: 100, fall: 9, climb: 400 }).fall, 9); assert.equal(limits(b, { sun: 100, fall: 9, climb: 200 }).fall, Infinity);
  assert.ok(Math.abs(seen(3e8, 90000) - 9e7) < 1); assert.ok(seen(L.glow, 90000) < 2e5 && seen(L.glow, 1400000) < 3e6);
});
test('pods come out of real fights: everybody is counted once, seats hold, and nobody rises from the dead', () => {
  let lost = 0, away = 0; for (let i = 0; i < 16; i++) { const b = new Battle([SHIPS[(i * 7) % 8], SHIPS[(i * 11 + 3) % 8]], { seed: i, record: false }); while (!b.over && b.turns < 25) b.turn([0, 1].map((k) => auto(look(b, k), b.mind[k]))); const S = b.sides[b.over.winner === 0 ? 1 : 0], dead = S.crew.filter((m) => m.state === 'dead').length;
    for (const leave of [i % 2 === 0]) { const g = boats(S, { seed: i, leave }), l = [...g.dead, ...g.boats.flatMap((x) => x.who.map((q) => q.i))].sort((a, b) => a - b); assert.deepEqual(l, S.crew.map((_, k) => k)); assert.ok(g.dead.length >= dead); assert.equal(g.boats.filter((x) => x.me).length, 1); for (const x of g.boats) assert.ok(x.who.length <= x.seats); lost += g.dead.length - dead; away += g.boats.filter((x) => x.kind === 'pod').length; const r = drift(sky(i), g, player({ stand: all(0) })); assert.equal(r.fates.length, S.crew.length); for (const k of g.dead) assert.equal(r.fates[k], 'dead'); } }
  assert.ok(away > 10, `${away} pods, ${lost} lost with a pod`);
});
test('the Reach takes the crew and never lets it go, the Navy keeps nobody, and its own come home free', () => {
  const w = sky(1), ear = (f) => ({ id: 'e', f, what: 'ship', cls: 1, sees: 1400000, d: 1e9 }), P = player({ stand: all(-.8) }), one = (f, q = P) => { for (let s = 0; ; s++) { const x = sky(s); x.ears = [ear(f)]; const r = drift(x, group(), q); if (r.by === f && r.day < 3) return r; } };
  assert.ok(one('mma').fates.every((x) => x === 'taken')); assert.deepEqual(onward(P, one('mma')).map((o) => o.id), ['become', 'breakout']); assert.ok(one('jsn').fates.every((x) => x === 'home')); assert.equal(one('uic').end, 'free');
  const R = player({ kind: 'tissue', faction: 'mma', stand: { ...all(-1), mma: .6 } }); assert.equal(terms(w, R, ear('mma'), 3).end, 'free'); const Q = take(P, one('mma'), 'become'); assert.equal(Q.faction, 'mma'); assert.ok(Q.ship); assert.equal(P.faction, 'nmb');
});
test('debts stay, grow and can be paid. A ship on loan is never the property of the player, and each loss makes the work longer', () => {
  let P = player({ stand: all(0) }), r; for (let s = 0; !r; s++) { const q = drift(sky(s), group(), P); if (q.end === 'fee') r = q; } const Q = take(P, r, 'owe'); assert.ok(Q.debts[0].cr > r.cr && owed(Q, Q.day + 365) > Q.debts[0].cr * 1.09); assert.equal(settle(Q), Q); const Z = settle({ ...Q, cr: 1e6 }); assert.equal(Z.debts.length, 0); assert.ok(Z.cr < 1e6);
  let last = 0, day = P.day; for (let k = 0; k < 8; k++) { P = begin(take({ ...P, ship: null }, r, 'owe'), 'work'); assert.ok(P.ship.lent && !mine(P)); const d = P.day - day - r.days; assert.ok(d >= last - 1e-6 && d <= D.WORK.most + 1e-6); last = d; day = P.day; } assert.equal(P.cr, 0);
  assert.ok(start({ ...Q, cr: 1e6 }).some((o) => o.id === 'buy')); assert.ok(mine(begin({ ...Q, cr: 1e6 }, 'buy')));
});
test('calls of others: some are traps, signs help and never prove it, and each answer has its price', () => {
  const l = Array.from({ length: 300 }, (_, s) => calls(sky(s), { n: 3, day: 0 })).flat(), traps = l.filter((c) => c.trap); assert.ok(traps.length > l.length * .05 && traps.length < l.length * .3, `${traps.length} of ${l.length}`); assert.ok(!l.some((c) => c.trap && c.f === 'uic' && !c.pirates));
  const seen2 = l.map((c) => scan(listen(c))), odds = (q) => mean(q.map((c) => c.odds)); assert.ok(odds(seen2.filter((c) => c.trap)) > 2.5 * odds(seen2.filter((c) => !c.trap))); assert.ok(seen2.every((c) => c.odds < 1)); assert.ok(seen2.filter((c) => c.trap).some((c) => c.odds < .2) && seen2.some((c) => !c.trap && c.odds > .3));
  // Bayes is honest: of the calls that look like x, about x are traps
  for (const [a, b] of [[0, .1], [.1, .3], [.3, 1]]) { const q = seen2.filter((c) => c.odds >= a && c.odds < b); assert.ok(Math.abs(odds(q) - q.filter((c) => c.trap).length / q.length) < .12, `${a} ${odds(q)} ${q.filter((c) => c.trap).length / q.length}`); }
  const P = player(), real = l.filter((c) => !c.trap && reach(c) < 1), go = (how) => real.filter((c) => how !== `hand:${c.f}`).map((c) => ({ c, a: answer(P, c, how) })).filter((q) => q.a.saved), up = (q) => (q.a.P.stand[q.c.f] ?? 0) - (q.c.f === 'nmb' ? .6 : 0);
  assert.ok(go('free').every((q) => up(q) > 0 && !q.a.cr)); assert.ok(go('fee').every((q) => q.a.cr > 0)); assert.ok(go('rob').every((q) => up(q) < 0)); assert.ok(go('hand:mma').every((q) => up(q) < 0)); assert.ok(go('free').some((q) => q.a.hire.length)); assert.ok(answer(P, traps[0], 'free').trap.ships > 0); assert.throws(() => answer(P, real[0], 'sing'));
});
test('who is not helped lives or dies by the same rules', () => {
  const l = Array.from({ length: 200 }, (_, s) => { const w = sky(s); return calls(w, { n: 1, day: 0 }).filter((c) => !c.trap).map((c) => fate(w, c)); }).flat(), ends = tally(l.map((r) => r.end)); assert.ok(ends.dead > 0 && ends.free > 0 && Object.keys(ends).length >= 4, JSON.stringify(ends));
});
test('a call can be answered one time, and a stolen ship lies about who it is', () => { const c = calls(sky(3), { n: 9, day: 0 }).find((x) => !x.trap && x.f !== 'mma'), a = answer(player(), c, 'hand:mma'), b = answer(a.P, c, 'hand:mma'); assert.ok(b.used && b.P === a.P && !b.cr);
  // and nothing in the offer of a stolen ship differs from the offer of a real one
  for (const x of [.6, 0, -.6]) for (let k = 0; k < SEEDS; k++) { const w = sky(k), P = player({ stand: all(x) }); for (const e of w.ears) { const [y, z] = [true, false].map((pirate) => terms(w, P, { ...e, pirate }, 4)); assert.deepEqual([y.shown, y.ask, y.says], [z.shown, z.ask, z.says]); assert.equal(y.end, 'robbed'); } }
  const heard = []; drift(sky(7), group(), player({ stand: all(0) }), { choose: (o) => (heard.push(...Object.keys(o)), true) }); assert.ok(!heard.includes('pirate')); });
test('a call ends with its boat, and two places never share a call', () => { assert.throws(() => calls(sky(1))); const c = calls(sky(3), { n: 9, day: 0 }).find((x) => !x.trap); let P = answer(player(), c, 'fee').P; for (let k = 0; k < 260; k++) P = answer(P, { ...c, id: `other${k}` }, 'leave').P; assert.ok(answer(P, c, 'fee').used); const late = answer({ ...P, day: c.until + 1 }, c, 'fee'); assert.ok(late.old && !late.cr); assert.notEqual(calls(sky(5, { site: 'Tern' }), { day: 0 })[0].id, calls(sky(5, { site: 'Calder' }), { day: 0 })[0].id); });
test('an empty place: the finder comes at the limit, not at once, and the promise is counted', () => { for (const x of [{ sky: { site: 'The Narrows', n: 0 } }, { choose: () => false, sky: { site: 'The Narrows', n: 2 } }]) for (const r of run(all(0), { ...x, n: 60 })) if (r.asleep) assert.ok(r.saved && (r.day > 25 || r.why || r.day > 0), `${r.day}`); const l = run(all(0), { sky: { site: 'The Narrows', n: 0 }, n: 60 }); assert.ok(l.every((r) => r.saved && r.asleep) && mean(l.map((r) => r.day)) > 60, `${mean(l.map((r) => r.day))}`); });
test('money: to lose ship after ship brings nothing', () => { let P = player({ kind: 'person', faction: 'spc', stand: all(0) }); for (let k = 0; k < 30; k++) { const r = drift(sky(k), group('person'), P), l = onward(P, r).filter((o) => o.sure && !o.cr); P = take(P, r, l[k % l.length].id); if (P.kind !== 'person') P = { ...P, kind: 'person', faction: 'spc' }; P = begin(P, P.ship ? 'fly' : 'work'); assert.ok(P.ship.lent); P = { ...P, ship: null }; } assert.equal(P.cr, 0); });
test('a robot of the Federation lives in the hulls of people, a splinter of the ASI in its own', () => { assert.ok(D.lives({ kind: 'machine', faction: 'gfd' }, 'gfd') && !D.lives({ kind: 'machine', faction: 'gfd' }, 'asi') && D.lives({ kind: 'machine', faction: 'asi' }, 'asi')); for (const kind of kinds) { const P = begin(player({ kind, faction: of[kind], site: 'Calder' }), 'work'); assert.ok(D.lives(P, P.ship.id.slice(0, 3)), kind); assert.ok(start({ ...P, ship: null, cr: 1e8 })[0].cr >= 4e5); } });
test('to answer calls is no trade: a year of the best paid answers brings less than a trader earns', () => { let P = player(), day = 0, k = 0; while (P.day < 365) { const w = sky(k++), c = calls(w, { n: 3, day: P.day }).filter((x) => !x.trap).sort((a, b) => b.people * D.REWARD.hand / (reach(b) + D.HOPDAYS) - a.people * D.REWARD.hand / (reach(a) + D.HOPDAYS))[0]; if (c) { const a = answer(P, c, c.f === 'mma' ? 'fee' : 'hand:mma'); assert.ok(!a.old && !a.used); P = a.P; } P = { ...P, day: P.day + D.HOPDAYS }; } assert.ok(P.cr < 8e5 && P.cr > 2e5, `${P.cr}`); });
test('the same seed gives the same drift, and nothing that it gets is changed', () => { const w = sky(5), g = group(), P = player({ stand: all(0) }), was = JSON.stringify([w, g, P]); assert.deepEqual(drift(w, g, P), drift(w, g, P)); assert.equal(JSON.stringify([w, g, P]), was); });
