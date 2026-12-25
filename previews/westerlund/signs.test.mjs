// Signs of life near the player (signs.js, game-life.js, clear.js). The limits stood in docs/tasks/westerlund-life.md before the code. Run: node --test signs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { create, open } from './game-systems.js';
import { play } from './game-bot.js';
import { hexAt } from './game-hex.js';
import { rel } from './game-core.js';
import { SIGN, HEAR, lag, note, signs, offer } from './signs.js';
import { way } from './game-map.js';
import { welcome } from './game-me.js';
import life from './game-life.js';
import { clear } from './clear.js';
const DAYS = 60, SEEDS = [1, 2, 3, 4], rnd = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const EARS = ['fight.end', 'raid', 'place.taken', 'crime', 'visit', 'dock'], asked = (g) => g.w.sys.life.ask;
// one play of the bot. leave: the careful player, who leaves each sign and takes the safest way past each danger
function run(seed, b, leave = false) {
  const g = create({ seed }), w = g.w, v0 = g.view.bind(g), a0 = g.act.bind(g), out = { asks: [], fights: 0, free: true }; let last = '', id = null;
  g.act = (s, n, o) => { last = `${s}.${n}${o?.do ? `:${o.do}` : ''}`; return a0(s, n, o); };
  g.hear = (e) => { if (e.kind === 'fight.start' && !/me\.(fight|attack|patrol)|life\.choose:call|answer:(refuse|shoot)/.test(last)) out.fights++; };
  g.view = () => { for (let i = 0; i < 5; i++) { const q = asked(g); if (!q) break; if (q.id !== id) { id = q.id; out.asks.push({ kind: q.sign || (q.foe ? 'danger' : q.kind), fight: q.foe && q.choices.some((c) => c.do === 'call') }); } if (!leave) break; const l = q.choices.filter((c) => c.ok), best = q.foe && !q.sign ? [...l].sort((x, y) => (y.chance ?? 0) - (x.chance ?? 0))[0] : l.find((c) => c.do === 'on'), was = JSON.stringify([w.day, w.money.me, w.ships[w.me.ship].hold]); a0('life', 'choose', { do: best.do }); if (q.sign && (was !== JSON.stringify([w.day, w.money.me, w.ships[w.me.ship].hold]) || w.fight || w.sys.me.meet)) out.free = false; } return v0(); };
  play(g, DAYS, { r: rnd(seed * 7 + 1 + b * 1000) }); out.worth = w.money.me + Object.values(w.ships[w.me.ship].hold).reduce((n, k) => n + k, 0); return out;
}
// the first question about a sign that the bot meets
function until(want, seeds = [1, 2, 3, 4, 5, 6], days = DAYS) {
  for (const seed of seeds) for (const b of [0, 1]) { const g = create({ seed }), v0 = g.view.bind(g); let text = null; g.view = () => { if (!text && asked(g)?.sign && want(asked(g), g)) text = g.save(); return v0(); }; play(g, days, { r: rnd(seed * 7 + 1 + b * 1000) }); if (text) return text; } return null;
}

test('one hour in each of four worlds: 3 or more things to act on, of 3 or more kinds, and a fight on offer. At most 1 fight is forced', () => {
  for (const seed of SEEDS) { const l = [0, 1].map((b) => run(seed, b)); for (const q of l) { assert.ok(q.asks.length >= 3, `seed ${seed}: ${q.asks.length} asks`); assert.ok(new Set(q.asks.map((a) => a.kind)).size >= 3, `seed ${seed}: ${q.asks.map((a) => a.kind)}`); assert.ok(q.asks.some((a) => SIGN[a.kind]), 'a sign'); assert.ok(q.fights <= 1, `seed ${seed}: ${q.fights} forced`); } assert.ok(l.some((q) => q.asks.some((a) => a.fight)), `seed ${seed}: no fight offered`); }
});

test('a careful player leaves each sign: no fight, no day, no credit, and the same income as without signs (at most 10 % apart)', () => {
  let n = 0; for (const seed of SEEDS) { const a = run(seed, 0, true); n += a.asks.filter((q) => SIGN[q.kind]).length; assert.ok(a.free, `seed ${seed}: to leave costs something`); assert.equal(a.fights, 0); const keep = {}; for (const k in SIGN) { keep[k] = SIGN[k].ask; SIGN[k].ask = false; } let b; try { b = run(seed, 0, true); } finally { for (const k in SIGN) SIGN[k].ask = keep[k]; } assert.ok(!b.asks.some((q) => SIGN[q.kind])); assert.ok(Math.abs(a.worth / b.worth - 1) <= .1, `seed ${seed}: ${a.worth} and ${b.worth}`); } assert.ok(n >= 8, `${n} signs left`);
});

test('a parked player: no ear and no sign changes the world, and all of them cost at most 0.2 ms for a day', () => {
  const rest = (g) => { const w = JSON.parse(g.save()); delete w.sys.life; delete w.parts?.life; return JSON.stringify(w); }, go = (g) => { for (let d = 0; d < DAYS; d++) { g.w.sys.life.ask = null; g.days(1); if (g.w.fight) g.auto(); } return g; };
  let ms = 0, days = 0, notes = 0; const keep = {};
  for (const seed of [1, 2]) {
    for (const k of EARS) { keep[k] = life.on[k]; const f = keep[k]; life.on[k] = (...a) => { const t = performance.now(); try { return f(...a); } finally { ms += performance.now() - t; } }; } let a, b; try { a = go(create({ seed })); days += DAYS; notes += Object.keys(a.w.sys.life.signs).length; for (const k of EARS) life.on[k] = () => {}; b = go(create({ seed })); } finally { for (const k of EARS) life.on[k] = keep[k]; }
    assert.equal(rest(a), rest(b), `seed ${seed}`);
  } assert.ok(notes > 5, 'the book is empty'); assert.ok(ms / days <= .2, `${(ms / days).toFixed(3)} ms a day`);
});

test('in play too, with docks and arrivals, the new work of life costs at most 0.2 ms for a day', () => {
  let ms = 0, days = 0, docks = 0; const keep = {}, ears = ['dock', 'arrive', 'fight.end', 'raid', 'place.taken', 'crime', 'visit'];
  for (const k of ears) { const f = keep[k] = life.on[k]; life.on[k] = (w, my, x, e) => { if (k === 'arrive' && e.ship === w.me.ship) return f(w, my, x, e); /* that ear is old */ if (k === 'dock') docks++; const t = performance.now(); try { return f(w, my, x, e); } finally { ms += performance.now() - t; } }; }
  try { for (const seed of SEEDS) { run(seed, 0); days += DAYS; } } finally { for (const k of ears) life.on[k] = keep[k]; } assert.ok(docks > 12, `${docks} docks`); assert.ok(ms / days <= .2, `${(ms / days).toFixed(3)} ms a day`);
});

test('who listens to each sign and sells the news is not richer by more than a tenth, and the news sells', () => {
  const go = (seed, sells, k) => { const g = create({ seed }), w = g.w, v0 = g.view.bind(g); let paid = 0; g.view = () => { for (let i = 0; i < 5 && asked(g); i++) { const q = asked(g), wait = q.sign && q.choices.find((c) => c.do === 'wait'), r = g.act('life', 'choose', { do: (wait || (q.foe && !q.sign ? [...q.choices].sort((x, y) => (y.chance ?? 0) - (x.chance ?? 0))[0] : q.choices.find((c) => c.do === 'on'))).do }); if (r.days && !w.fight && wait) g.days(r.days); }
    const v = v0(), own = w.places[w.me.at]?.own; if (sells && own) for (const n of v.leaders.hand || []) if (String(n.ref).startsWith('sign/')) { const was = w.money.me; if (g.act('leaders', 'sell', { id: n.id, to: own }).ok) paid += w.money.me - was; } return v; }; play(g, DAYS, { r: rnd(seed * 7 + 1 + k * 1000) }); return { money: w.money.me, paid }; };
  let a = 0, b = 0, paid = 0; for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) for (const k of [0, 1, 2]) { /* both players wait at each sign, and only one sells what it heard: 24 plays. The one who flies on is no measure: this player buys more than it sells, so 3 days of waiting are .7 trades less and 7 % more cash (96 plays) */ a += go(seed, false, k).money; const l = go(seed, true, k); b += l.money; paid += l.paid; } assert.ok(paid > 0, 'nobody buys it'); assert.ok(paid / a <= .1, `${paid} of ${a}`); assert.ok(b / a <= 1.1, `${b} and ${a}`);
});

test('pirates as the subject of a piece of news: it can be held, shown and saved', () => {
  const g = create({ seed: 1 }), w = g.w, my = w.sys.life; note(w, my, 'pirates', w.me.at, { a: 'pir', b: 'exu' }); const id = `pirates/${w.places[w.me.at].hex}`; my.ask = { id: 'x', sign: 'pirates', ref: id, src: null, kind: 'sign', own: 'pir', foe: false, hunts: false, hex: w.places[w.me.at].hex, at: w.places[w.me.at].hex, looks: 'x', d: 0, sure: 0, area: null, choices: [{ do: 'wait', ok: true, days: 1 }] };
  assert.ok(g.act('life', 'choose', { do: 'wait' }).ok); g.drain(); const n = g.view().leaders.hand.find((q) => q.ref.startsWith(`sign/${id}/`)); assert.equal(n?.about, 'pir'); assert.equal(open(g.save()).save(), g.save()); g.act('leaders', 'sell', { id: n.id, to: w.places[w.me.at].own });
});

test('a new fight at an old place is new: nobody has told of it, and it can be asked about again', () => {
  const g = create({ seed: 1 }), w = g.w, my = w.sys.life, p = Object.keys(w.places)[3]; note(w, my, 'battle', p, { a: 'cng', b: 'mma' }); const id = Object.keys(my.signs)[0]; (my.knew ??= {})[id] = w.day; (my.told ??= {})[id] = w.day; note(w, my, 'battle', p, { a: 'cng', b: 'mma' }); assert.ok(id in my.knew, 'the same fight goes on'); note(w, my, 'battle', p, { a: 'jsn', b: 'mma' }); assert.ok(!(id in my.knew), 'others fight now'); my.knew[id] = w.day; my.signs[id].day -= 20; note(w, my, 'battle', p, { a: 'jsn', b: 'mma' }); assert.ok(!(id in my.knew) && !(id in my.told), 'a later fight');
});

test('nobody is sent on a way without a way back: the hold covers it, or a port that sells to the player waits there', () => {
  let n = 0; for (const seed of [1, 2]) { const g = create({ seed }), w = g.w, me = w.ships[w.me.ship], hex = w.places[w.me.at].hex; for (const s of Object.keys(w.ships)) if (s !== w.me.ship && w.ships[s].own === 'me') w.ships[s].at = 'far'; for (const p in w.places) { if (w.places[p].hex === hex || w.places[p].tags.includes('state:hidden')) continue; const q = way(w, me, p); if (q.no || !q.kg || q.gates?.length) continue; me.hold.nevenite = q.kg * 1.5; const has = offer(w, w.sys.life, { k: 'battle', id: 'x', hex: w.places[p].hex, at: p }, hex).l.some((c) => c.do === 'aside'); assert.equal(has, welcome(w, p), w.places[p].name); n++; } } assert.ok(n > 6);
});

test('a fleet that comes: the told day is the real one, at most one day off, for 9 of 10 of those that arrive (four seeds)', () => {
  let n = 0, good = 0, all = 0, late = 0; for (const seed of SEEDS) { const g = create({ seed }), w = g.w, my = w.sys.life, told = []; for (let d = 0; d < 100; d++) { my.ask = null; g.days(1); if (w.fight) g.auto(); for (const p in w.places) if (w.places[p].own) for (const s of signs(w, my, w.places[p].hex, p)) if (s.k === 'fleet') { assert.match(s.says, /about/); told.push({ p, id: s.id.slice(6), day: w.day, due: w.day + s.days }); } for (const t of told) if (t.real == null && w.sys.war.fleets[t.id]?.at === t.p) t.real = w.day; } for (const t of told) if (t.day <= 85) { all++; late += t.real == null || t.real - t.day > 12; } for (const t of told) if (t.real != null && t.real - t.day <= 12) { n++; if (Math.abs(t.real - t.due) <= 1) good++; } }
  assert.ok(n >= 20, `${n} fleets`); assert.ok(good / n >= .9, `${good} of ${n}`); assert.ok(late / all <= .1, `${late} of ${all} never come, or come after 12 days`);
});

test('of a fleet one hears only what the staff saw: the true fleet changes nothing in the text. Without a next place there is no goal and no day', () => {
  const g = create({ seed: 1 }), w = g.w, my = w.sys.life, at = w.me.at, own = w.places[at].own, hex = w.places[at].hex, V = w.sys.war, site = Object.keys(w.places).find((p) => p !== at && w.places[p].hex !== hex && hexAt(w, p).startsWith('y1.') && !w.places[p].tags.includes('state:hidden')); w.day = 50;
  const f = ['cng', 'mma', 'jsn', 'gfd', 'exu', 'asi', 'uic', 'spc'].find((q) => rel(w, q, own) === 'war'); assert.ok(f, 'no enemy'); const see = (to) => { V.K[own].fleets = [['f999', { id: 'f999', site, to, about: f, d: 49, conf: .9, src: 'look', ships: [{}, {}, {}] }]]; return signs(w, my, hex, at).filter((s) => ['fleet', 'seen'].includes(s.k)).map((s) => s.says).join(); };
  const all = (m) => { if (m) V.fleets.f999 = m; else delete V.fleets.f999; return [see(at), see(null)]; }, a = all({ id: 'f999', f, ships: ['a'], at: site, route: [at], next: null, task: 'raid', goal: at, until: 50 }); for (const m of [null, { id: 'f999', f, ships: ['a', 'b', 'c', 'd', 'e'], at: 'p1', route: ['p2', 'p3', 'p4'], next: null, task: 'back', goal: 'p9', until: 70 }]) assert.deepEqual(all(m), a);
  assert.match(a[0], /3 ships.*towards this port, yesterday.*about 1 day/); assert.match(a[1], /3 ships.*yesterday.*course is not known/); assert.ok(!/this port|about/.test(a[1]), a[1]);
});

test('a raid that is over is told as past, and nobody can fly out to a raider that has left', () => {
  const g = create({ seed: 2 }), w = g.w, my = w.sys.life, at = w.me.at, hex = w.places[at].hex, own = w.places[at].own, f = ['jsn', 'gfd', 'exu', 'cng'].find((q) => q !== own), s = Object.keys(w.ships).find((q) => w.ships[q].own === f && w.ships[q].state === 'fit' && w.ships[q].at), far = Object.keys(w.places).find((p) => w.places[p].hex !== hex && w.places[p].own); for (const q in w.ships) if (q !== s && w.ships[q].own === f && w.ships[q].at === at) w.ships[q].at = far; w.ships[s].at = at; my.ask = null; my.told = {}; g.x('test').say('raid', { place: at, by: f, own, left: .9 }); g.drain(); assert.equal(asked(g)?.sign, 'raid'); assert.equal(asked(g).src, s);
  const text = () => signs(w, my, hex, at).find((q) => q.k === 'raid'); assert.match(text().says, / fire on this port/); const held = g.save(); for (const place of [far, null]) { const h = open(held); h.w.ships[s].at = place; h.act('life', 'choose', { do: 'call' }); h.drain(); assert.ok(!h.w.sys.me.meet, `a meeting with a ship at ${place}`); }
  w.ships[s].at = far; w.day++; assert.match(text().says, / fired on this port/); assert.equal(text().foe, false); assert.ok(!clear(g.view()).some((l) => l.says === 'War over this port')); assert.ok(!offer(w, my, text(), hex).l.some((c) => c.do === 'call'));
});

test('a long raid far away is heard while it goes on, as it stood on the day that can be known', () => {
  const g = create({ seed: 1 }), w = g.w, b = {}, at = w.me.at, h = w.places[at].hex, p = Object.keys(w.places).find((q) => w.places[q].own && lag(w, h, w.places[q].hex) >= 2), wait = lag(w, h, w.places[p].hex), day = w.day; for (let i = 1; i <= 20; i++) { w.day = day + i; note(w, b, 'raid', p, { a: 'jsn', b: 'mma' }); const s = signs(w, b, h, at).find((q) => q.k === 'raid'); assert.equal(!!s, i > wait, `day ${i}`); if (s) { assert.equal(s.day, w.day - wait); assert.equal(s.n, i - wait, 'it tells what nobody can know yet'); } } assert.ok(Object.values(b.signs)[0].h.length <= HEAR.late + 1);
});

test('a later fight at the same place is other news. The same news sells one time to a faction', () => {
  const g = create({ seed: 1 }), w = g.w, my = w.sys.life, at = w.me.at, hex = w.places[at].hex, own = w.places[at].own, hear = () => { const s = signs(w, my, hex, at).find((q) => q.k === 'battle'); my.ask = { id: 'x', sign: 'battle', ref: s.id, src: null, kind: 'sign', own: 'exu', foe: false, hunts: false, hex, at: hex, looks: 'x', d: 0, sure: 0, area: null, choices: [{ do: 'wait', ok: true, days: 1 }] }; assert.ok(g.act('life', 'choose', { do: 'wait' }).ok); g.drain(); }, refs = () => g.view().leaders.hand.map((q) => [q.ref, q.id]), sell = () => { const n = g.view().leaders.hand.filter((q) => q.ref.startsWith('sign/')).map((q) => g.act('leaders', 'sell', { id: q.id, to: own }).ok); return n.filter(Boolean).length; };
  note(w, my, 'battle', at, { a: 'exu', b: 'cng' }); hear(); assert.equal(sell(), 1); hear(); assert.equal(sell(), 0, 'sold two times'); const one = refs(); w.day = Object.values(my.signs).find((q) => q.k === 'battle').day + HEAR.cold + 1; my.ask = null; note(w, my, 'battle', at, { a: 'exu', b: 'cng' }); hear(); assert.ok(refs().length > one.length || refs().some(([r]) => !one.some(([q]) => q === r)), 'the later fight is no news'); assert.equal(sell(), 1);
});

test('a ship in the yard goes nowhere: the nevenite and the question stay', () => {
  const g = open(until((q) => q.choices.some((c) => c.do === 'aside'))), w = g.w, me = w.ships[w.me.ship], had = me.hold.nevenite; me.state = 'yard'; assert.equal(g.act('life', 'choose', { do: 'aside' }).ok, false); assert.ok(!w.sys.me.trip); assert.equal(me.hold.nevenite, had); assert.ok(asked(g)); assert.ok(g.act('life', 'choose', { do: 'on' }).ok);
});

test('each sign is true: it names an event of that day and place or a ship that is there, and it is never heard before its time', () => {
  let n = 0, late = 0; const of = { battle: 'fight.end', xeno: null, raid: 'raid', fall: 'place.taken' };
  for (const seed of [1, 2]) { const g = create({ seed }), w = g.w, my = w.sys.life, log = new Set(); g.hear = (e) => { if (e.place != null) log.add(`${e.kind}/${hexAt(w, e.place)}/${w.day}`); };
    for (let d = 0; d < 45; d++) { my.ask = null; g.days(1); if (w.fight) g.auto(); assert.ok(Object.keys(my.signs || {}).length <= HEAR.most);
      for (const p in w.places) { if (!w.places[p].own) continue; const hex = w.places[p].hex; for (const s of signs(w, my, hex, p)) { n++; assert.ok(!/undefined|null|NaN|\by\d+\./.test(s.says), s.says); if (of[s.k]) { assert.ok(log.has(`${of[s.k]}/${s.hex}/${s.day}`), `${s.k} at ${s.hex} on day ${s.day}`); const wait = lag(w, hex, s.hex); if (wait) late++; assert.ok(w.day - s.day >= wait, 'told too early'); } if (s.src) assert.equal(w.ships[s.src]?.state, 'fit'); if (s.k === 'wrecks') assert.ok(Object.values(w.ships).some((S) => S.state === 'wreck')); if (s.k === 'fleet') assert.equal(w.sys.war.K[w.places[p].own].fleets.find(([q]) => q === s.id.slice(6))[1].to, p); } } } }
  assert.ok(n > 200 && late > 20, `${n} signs, ${late} from far`);
});

test('from afar nobody says who fought, and the page gets no ship, hex or name of a side. Who listens learns it, and can sell it', () => {
  const g = create({ seed: 1 }), w = g.w, my = w.sys.life, at = w.me.at, hex = w.places[at].hex, own = w.places[at].own, p = Object.keys(w.places).find((q) => w.places[q].hex !== hex && lag(w, hex, w.places[q].hex) > 0 && w.places[q].own && w.places[q].own !== own), [a, b] = ['cng', 'mma', 'jsn', 'gfd'].filter((f) => f !== own);
  my.ask = null; note(w, my, 'battle', p, { a, b, won: a, lost: 2 }); const id = Object.keys(my.signs)[0], find = () => signs(w, my, hex, at).find((s) => s.id === id); assert.equal(find(), undefined, 'the light needs days'); my.signs[id].day -= HEAR.late; my.signs[id].h[0].day -= HEAR.late; const s = find(); assert.ok(s); assert.ok(!/against/.test(s.says), s.says);
  const v = g.view().life.signs.find((q) => q.kind === 'battle'); assert.deepEqual(Object.keys(v).sort(), ['day', 'days', 'far', 'foe', 'here', 'id', 'kind', 'place', 'says']); assert.ok(!v.id.includes(hexAt(w, p))); const b2 = {}; b2.signs = {}; for (const h of Object.values(w.places)) for (const k of ['raid', 'fall', 'xeno', 'hurt']) note(w, b2, k, h.hex); assert.equal(Object.keys(b2.signs).length, HEAR.most, 'the book has no end');
  my.told = {}; for (const q of signs(w, my, hex, at)) if (q.id !== id) my.told[q.id] = w.day; my.asked = my.bold = undefined; g.x('test').say('dock', { ship: w.me.ship, at }); g.drain(); assert.equal(asked(g)?.sign, 'battle'); assert.equal(g.view().life.ask.choices.at(-1).do, 'on');
  const hand = () => (g.view().leaders.hand || []).length, had = hand(), r = g.act('life', 'choose', { do: 'wait' }); assert.ok(r.ok, r.why); assert.match(r.said, /fought at/); assert.match(find().says, /against/); g.drain(); assert.equal(hand(), had + 1, 'there is no news to sell');
});

test('to go there costs what the question says, and brings the player there', () => {
  const text = until((q) => q.choices.some((c) => c.do === 'aside' && c.burn)); assert.ok(text, 'nobody was asked'); const g = open(text), w = g.w, q = asked(g), c = q.choices.find((k) => k.do === 'aside'), had = w.ships[w.me.ship].hold.nevenite, day = w.day, r = g.act('life', 'choose', { do: 'aside' }); assert.ok(r.ok, r.why); assert.ok(Math.abs(had - w.ships[w.me.ship].hold.nevenite - c.burn) < .2, 'nevenite');
  for (let i = 0; i < 60 && w.sys.me.trip; i++) { if (asked(g)) g.act('life', 'choose', { do: asked(g).choices.at(-1).do }); if (w.fight) g.auto(); if (w.sys.me.meet) break; g.days(1); } if (!w.sys.me.meet) { assert.equal(hexAt(w, w.me.ship), q.hex); assert.ok(w.day - day >= c.days - 1); }
});

test('an enemy near the port: to fly out opens the meeting with that ship, to leave it opens nothing', () => {
  const text = until((q) => q.sign === 'foe'); assert.ok(text, 'nobody was asked'); let g = open(text); const src = asked(g).src; assert.ok(asked(g).choices.some((c) => c.do === 'call')); assert.ok(g.act('life', 'choose', { do: 'call' }).ok); g.drain(); assert.ok(g.w.sys.me.meet || g.w.sys.pirates.talk, 'nothing happens'); if (g.w.sys.me.meet) assert.equal(g.w.sys.me.meet.ship, src);
  g = open(text); assert.ok(g.act('life', 'choose', { do: 'on' }).ok); g.drain(); assert.ok(!g.w.sys.me.meet && !g.w.fight && !asked(g)); assert.equal(open(text).save(), text, 'the question is in the save');
});

test('an old save without a book opens and plays on. The departure of another ship does not close a question', () => {
  const g = create({ seed: 3 }); g.days(8); const w = JSON.parse(g.save()); for (const k of ['signs', 'told', 'knew', 'asked', 'bold', 'kind', 'goes']) delete w.sys.life[k]; const h = open(JSON.stringify(w)); if (h.w.fight) h.auto(); h.view(); h.days(10); assert.ok(h.w.sys.life.signs);
  const q = open(until((k) => k.sign)), other = Object.keys(q.w.ships).find((s) => q.w.ships[s].own !== 'me' && q.w.ships[s].at); q.x('test').say('leave', { ship: other, at: q.w.ships[other].at, to: q.w.me.at }); q.drain(); assert.ok(asked(q), 'the question is gone');
});

test('the desk says it: a fleet that comes stands before other news, a high price has its number', () => {
  const s = (kind, more) => ({ id: kind, kind, says: `text of ${kind}`, place: 'X', day: 8, far: null, foe: false, here: false, days: null, ...more }), l = clear({ day: 10, life: { signs: [s('fleet', { days: 3 }), s('battle')] }, trade: { goods: [{ id: 'food', name: 'Food', price: 30, usual: 10 }, { id: 'ore', name: 'Ore', price: 60, usual: 10 }] } });
  assert.deepEqual(l.map((q) => [q.id, q.number, q.unit]), [['sign:comes:fleet', 3, 'days'], ['sign:near:battle', 2, 'days ago'], ['price:food', 30, 'credits']]);
});

test('a new event far away does not take away the last one before anybody can hear the new one', () => {
  const g = create({ seed: 1 }), w = g.w, b = {}, at = w.me.at, h = w.places[at].hex, p = Object.keys(w.places).find((q) => w.places[q].own && lag(w, h, w.places[q].hex) >= 2), wait = lag(w, h, w.places[p].hex); w.day = 50;
  note(w, b, 'pirates', p, { a: 'jsn', b: 'mma' }); w.day += HEAR.cold + 1; const old = signs(w, b, h, at).filter((q) => q.k === 'pirates').length; assert.equal(old, 1); note(w, b, 'pirates', p, { a: 'exu', b: 'mma' }); const l = signs(w, b, h, at).filter((q) => q.k === 'pirates'); assert.equal(l.length, old, 'the old sign stays as it was'); if (l[0]) assert.equal(l[0].a, 'jsn'); w.day += wait; assert.equal(signs(w, b, h, at).find((q) => q.k === 'pirates').a, 'exu');
});
