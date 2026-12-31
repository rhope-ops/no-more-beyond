// The word before a choice: it must be what happens. Each act is really done in the game with its true dice, all who can hear it are told, and the leaders are asked. Run: node --test foresee.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { create, open } from './game-systems.js'; import { run } from './join-leaders.js'; 
import { arrive, stance } from './leaders-know.js'; import { DEEDS } from './leaders-data.js';
import { force as strength } from './game-me.js';
import { counts } from './law.js'; import { DAYS } from './kilo-data.js'; import { renew } from './leaders.js';
import { HULLS } from './intel-data.js'; import { foresee, say } from './foresee.js'; import { judged } from './foresee-acts.js';
const begin = (seed) => { const g = create({ seed }); for (let i = 0; g.w.day < 60 && i < 400; i++) { g.days(1); g.w.sys.me.meet = null; g.w.fight = null; } g.w.sys.me.meet = null; g.w.fight = null; g.w.money.me = 1e6; return g.save(); }, start = begin(7);
const world = (fn, from = start) => { const g = open(from); fn?.(g); g.drain(); return g; }, put = (g, good, kg) => g.x('test').make(g.w.me.ship, good, kg, 'test');
const dock = (g, f) => { const at = Object.keys(g.w.places).find((p) => g.w.places[p].own === f && g.w.places[p].kind === 'capital') ?? Object.keys(g.w.places).find((p) => g.w.places[p].own === f && g.w.places[p].kind !== 'gate'); g.w.ships[g.w.me.ship].at = at; g.w.me.at = at; return at; };
// a ship of a faction in the port of the player: the world of day 60 has one only by chance
const guest = (g, f) => { const id = g.x('test').ship({ hull: Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0], own: f, at: g.w.me.at, crew: 20 }); assert.ok(id); g.drain(); return id; };
const like = (g, f, n) => { const C = g.w.sys.leaders.C; C.start[f] = n; g.w.standing[f < 'me' ? `${f}|me` : `me|${f}`] = n * 6; };
// the true game: with the act and without it. Each faction hears each deed of the act, and what a report has on its way arrives
function truly(text, act) {
  const [a, b] = [open(text), open(text)], had = new Set(a.w.sys.leaders.C.truth.map((t) => t.key)), way = new Set(a.w.sys.leaders.C.mail.map((m) => m.note.key)), r = act(a);
  const read = (g, all) => { const s = {}; run(g.w, g.w.sys.leaders, g.x('leaders'), null, (C) => { if (all) { for (const t of C.truth.filter((q) => !had.has(q.key))) for (const f of C.fs) if (DEEDS[t.kind].seen || DEEDS[t.kind].open_to_all || t.to === f && !DEEDS[t.kind].hush) arrive(C, null, { f, src: 'ship', conf: .9, note: structuredClone(t) }); for (const m of C.mail.filter((q) => !way.has(q.note.key) && !C.truth.some((t) => t.key === q.note.key))) arrive(C, null, structuredClone(m)); } const day = C.day; C.day += 40; for (const f of C.fs) s[f] = stance(C, f).value; C.day = day; }); return s; };
  const A = read(a, true), B = read(b, false); return { r, change: Object.fromEntries(Object.keys(A).map((f) => [f, A[f] - B[f]])) };
}
// what a word says about one way in which the act went (kind: won, not, calm), against the true change. Only what is a full unit counts: LEAST of foresee.js
function holds(q, kind, d, what) {
  const got = Math.abs(d) < .5 ? 0 : Math.sign(d), text = `${what}, ${kind}: ${q.faction} ${d.toFixed(2)} ${JSON.stringify(q)}`;
  if (q.won) { if (kind === 'won') assert.equal(got, q.won.sign, text); else if (kind === 'not' || !q.not.if.startsWith('if you fight')) assert.equal(got, q.not.sign, text); return; }
  if (/^if you win/.test(q.if)) assert.equal(got, kind === 'won' ? q.sign : 0, text); else if (/^if you (fight and )?do not win/.test(q.if)) assert.equal(got, kind === 'won' || kind === 'calm' && q.if.startsWith('if you fight') ? 0 : q.sign, text);
  else if (q.can || /^if they catch you/.test(q.if)) assert.notEqual(got, -q.sign, text); else assert.equal(got, q.sign, text);
}
function same(g, system, act, args, { play = null, least = 1, win = true } = {}) {
  const text = g.save(), said = foresee(g, system, act, args); assert.equal(g.save(), text, 'the game did not change'); assert.ok(said.length >= least, `${system}.${act} says something`);
  const { r, change } = truly(text, (h) => { const a = h.act(system, act, args); play?.(h); return a; }); assert.ok(r.ok, r.why);
  for (const q of said) if (q.faction !== 'pir') holds(q, !play ? 'calm' : win ? 'won' : 'not', change[q.faction], `${system}.${act}`);
  return said;
}
const of = (l, f) => l.find((q) => q.faction === f);

test('trade: the port hears it, its enemy needs a witness', () => {
  const g = world((h) => { dock(h, 'spc'); like(h, 'spc', 3); put(h, 'food', 250000); put(h, 'xenotech', 5000); }); const l = same(g, 'trade', 'sell', { good: 'food', kg: 250000 }), s = of(l, 'spc'); assert.equal(s?.sign, 1); assert.equal(s.if, null);
  const m = of(l, 'mma'); assert.equal(m?.sign, -1); assert.match(m.why, /their enemy/); assert.equal(m.if, 'if they hear of it');
  assert.deepEqual(foresee(g, 'trade', 'sell', { good: 'food', kg: 1 }), [], 'a small load is not worth a word');
});
test('a Xenoform piece for the port, and one for the Intelligence', () => {
  same(world((h) => put(h, 'xenotech', 3000)), 'research', 'bring', { good: 'xenotech', to: 'faction' });
});
test('a thing of the Demiurges to one of them', () => {
  const g = world(); g.x('test').say('demi.taken', { id: 'demi-test' }); g.drain(); const l = same(g, 'run', 'give', { to: 'uic', thing: 'demi-test' }); assert.equal(of(l, 'uic')?.sign, 1);
});
test('attack: only what is sure, whoever wins', () => {
  const g = world((h) => { like(h, 'uic', 2); guest(h, 'uic'); }), q = g.view().me.here.ships.find((k) => k.own === 'uic' && !k.wreck); assert.ok(q);
  for (const win of [true, false]) { const l = same(g, 'me', 'attack', { ship: q.id }, { win, play: (h) => { for (let i = 0; i < 3; i++) { if (h.w.fight) { const [a, b] = h.w.fight.sides.map((k) => k[0]); h.end(win ? { won: 0, lost: [b] } : { won: 1, fled: [a] }); } else if (h.w.sys.me.meet?.yields) h.act('me', 'leave'); else if (h.w.sys.me.meet?.began) h.act('me', 'fight'); } } }), v = of(l, 'uic'); assert.equal(v?.sign, -1); assert.equal(v.size, 3); assert.ok(!v.if, 'their own people tell it'); }
});
test('attack: each word is true for each end that a fight can have, and when there is no fight', () => {
  const ENDS = { won: [(a, b) => ({ won: 0, lost: [b] }), (a, b) => ({ won: 0, taken: [b] })], not: [(a, b) => ({ won: 0, fled: [b] }), () => ({ won: null }), (a) => ({ won: 1, fled: [a] }), (a) => ({ won: 1, lost: [a] })] }, seen = { won: 0, not: 0, calm: 0 }, table = []; let turned = 0, only = 0;
  const g = world(), at = g.w.ships[g.w.me.ship].at, mine = strength(g.w.ships[g.w.me.ship]), near = (own, r) => Object.keys(g.w.ships).filter((k) => g.w.ships[k].own === own && g.w.ships[k].state === 'fit').sort((a, b) => Math.abs(strength(g.w.ships[a]) / mine - r) - Math.abs(strength(g.w.ships[b]) / mine - r))[0];
  for (const id of new Set(['uic', 'exu', 'spc', 'jsn', 'gfd', 'cng'].flatMap((own) => [near(own, 1), near(own, 4), near(own, .2)]).filter(Boolean))) {
    const h0 = open(g.save()); h0.w.ships[id].at = at; const own = h0.w.ships[id].own, text = h0.save(), said = foresee(h0, 'me', 'attack', { ship: id }), row = {}; if (!said.length) continue;
    const go = (end, dice) => { let kind = 'calm'; const { r, change } = truly(text, (h) => { h.x('me').r = () => dice; const crimes = []; h.hear = (e) => { if (e.kind === 'crime' && e.by === 'me') crimes.push(e); }; const a = h.act('me', 'attack', { ship: id }); for (let i = 0; i < 3; i++) { if (h.w.fight) { const [p, q] = h.w.fight.sides.map((k) => k[0]); kind = 'fight'; h.end(end(p, q)); } else if (h.w.sys.me.meet?.yields) h.act('me', 'leave'); else if (h.w.sys.me.meet?.began) h.act('me', 'fight'); }
      for (const e of crimes) for (const f of h.w.sys.leaders.C.fs) { const owner = h.w.places[e.at]?.own ?? null, n = [e.victim, owner].includes(f) && counts(f, { crime: e.crime, victim: e.victim, owner }); if (n) h.x('pirates').say('crime.known', { f, who: 'player', crime: e.crime, grave: n / 3, victim: e.victim, site: e.at, known: h.w.day, on: h.w.day, sure: .9 }); } h.drain(); return a; }); /* the law: the victim and the owner of the port can hear it without a witness ship (law.js) */ assert.ok(r.ok, r.why); return [kind, change]; };
    for (const dice of [.1, .9]) for (const k of ['won', 'not']) for (const end of ENDS[k]) { const [kind, change] = go(end, dice), was = kind === 'calm' ? 'calm' : k; seen[was]++; for (const q of said) if (q.faction !== 'pir') holds(q, was, change[q.faction], `attack on ${own} ${id}`); for (const f of ['spc', 'uic', 'cng']) (row[`${f} ${was}`] ??= new Set()).add(Math.abs(change[f]) < .5 ? '0' : change[f] > 0 ? '+' : '-'); }
    turned += said.filter((q) => q.won).length; only += said.filter((q) => /win/.test(q.if) && !q.won).length; table.push(`${own} ${id}: ${Object.entries(row).map(([k, v]) => `${k} ${[...v].join('')}`).join(', ')}`);
  }
  console.log(table.join('\n')); assert.ok(seen.won && seen.not && seen.calm, JSON.stringify(seen)); assert.ok(turned && only, `${turned} ${only}`);
});
test('the words: both halves when the sign turns, "can" when only luck brings it, and one line for many powers', () => {
  const both = { faction: 'spc', sign: 0, size: 2, won: { sign: -1, size: 2 }, not: { sign: 1, size: 1, if: 'if you do not win' }, why: '', if: null }; assert.equal(say([both])[0].text, 'We think this will displease the Spacers Guild if you win, and please them a little if you do not win.'); assert.deepEqual(say([{ ...both, size: 1, won: { sign: -1, size: 1 } }]), [], 'small: no half of it alone');
  assert.match(say([{ faction: 'uic', sign: -1, size: 2, can: true, why: '', if: null }])[0].text, /^We think this can displease /);
  const l = ['uic', 'jsn', 'gfd', 'cng'].map((faction) => ({ faction, sign: -1, size: 2, why: 'x', if: 'if they catch you' })), one = say(l); assert.equal(one.length, 1); assert.match(one[0].text, /^We think this will displease [^:]* and [^:]*, if they catch you\.$/); assert.equal(one[0].more.length, 3); assert.equal(say(l.slice(1)).length, 3, 'three keep their lines');
  const P = { id: [1], name: ['Ada'], kind: ['person'], home: ['jsn'], bed: [0], role: [0], rank: [0] }, two = say(l, P); assert.equal(two.length, 2); assert.equal(two.find((q) => q.who).who, 'Ada'); assert.equal(say([...l.slice(1), { ...l[0], sign: 1 }]).length, 4, 'another sign is another line');
});
test('rob a ship that gave up, or let it go', () => {
  const g = world((h) => { const id = guest(h, 'uic'); h.w.sys.me.meet = { ship: id, f: 'uic', n: 1, foe: false, yields: true, at: h.w.me.at, size: 1 }; put(h, 'food', 1); h.x('test').make(id, 'food', 3000, 'test'); });
  const crime = (h) => { const w = h.w; h.x('test').say('crime.known', { f: 'uic', who: 'player', crime: 'robbery', grave: 1 / 3, victim: 'uic', site: w.me.at, known: w.day, on: w.day, sure: .9 }); h.drain(); }; const text = g.save(), l = foresee(g, 'me', 'rob', {}), { change } = truly(text, (h) => { const a = h.act('me', 'rob', {}); crime(h); return a; }); assert.equal(of(l, 'uic')?.sign, -1); assert.ok(change.uic < 0);
});
test('help: nobody knows yet whose people they are', () => { const l = foresee(world((h) => { h.w.sys.me.find = 'signal'; }), 'me', 'help', {}); assert.equal(l.length, 1); assert.equal(l[0].faction, null); assert.equal(l[0].sign, 1); assert.match(say(l)[0].text, /people that you save/); });
test('a mission: when it is done. To drop one costs something only when its load is gone', () => {
  // each offer has a word, except one in which no faction is named
  const g = world(), giver = (q) => Object.values(q.cast).find((c) => c.faction)?.faction; for (const q of g.w.sys.quests.offers) assert.equal(foresee(g, 'quests', 'take', { key: q.key }).length > 0, g.w.sys.leaders.C.fs.includes(giver(q)) /* a free port has no leader who could think something */, `${q.key} of ${giver(q)}`); const o = g.w.sys.quests.offers.find((q) => foresee(g, 'quests', 'take', { key: q.key }).length); assert.ok(o, 'an offer from a faction'); const l = foresee(g, 'quests', 'take', { key: o.key }); assert.equal(l[0].sign, 1); assert.equal(l[0].if, 'when it is done');
  const { change } = truly(g.save(), (h) => { h.act('quests', 'take', { key: o.key }); h.x('quests').say('quest.done', { quest: o.id, how: 'done', faction: l[0].faction, pay: o.pay }); h.drain(); return { ok: true }; }); assert.ok(change[l[0].faction] > 0);
  g.act('quests', 'take', { key: o.key }); assert.deepEqual(foresee(g, 'quests', 'drop', { key: o.key }), []); Object.assign(g.w.sys.quests.run.at(-1), { loaded: { from: g.w.me.at, good: 'food', kg: 9000 } }); const d = same(g, 'quests', 'drop', { key: o.key }); assert.ok(d.some((q) => q.sign < 0));
});
test('news: told, sold or given. It never tells that they know it already', () => {
  const g = world((h) => { dock(h, 'nmb'); h.x('test').say('news.new', { what: 'kill', about: 'mma', ref: 'ship-x', place: h.w.me.at, size: 3 }); }), it = g.w.sys.leaders.C.hand.at(-1), to = 'nmb'; assert.ok(it);
  for (const how of ['report', 'give']) { const l = same(g, 'leaders', how, { id: it.id, to }); assert.equal(of(l, to)?.sign, 1, how); const h = open(g.save()), C = h.w.sys.leaders.C; const k = C.hand.at(-1); (k.seen ??= []).push(to); assert.deepEqual(foresee(h, 'leaders', how, { id: it.id, to }), l); }
});
test('gifts, and a prisoner who goes home', () => {
  const l = same(world((h) => like(h, 'gfd', 1)), 'leaders', 'gift', { f: 'gfd', money: 200000 }); assert.equal(of(l, 'gfd')?.sign, 1);
  const g = world(); g.w.sys.crew.cells = [{ person: { home: 'jsn' } }]; assert.equal(of(same(g, 'crew', 'free', { n: 0 }), 'jsn')?.sign, 1);
});
test('the news travels by itself: a sale to the port, some days later', () => {
  const g = world((h) => { dock(h, 'spc'); like(h, 'spc', 3); put(h, 'food', 250000); }), args = { good: 'food', kg: 250000 }, l = foresee(g, 'trade', 'sell', args), text = g.save(), [a, b] = [open(text), open(text)]; assert.ok(a.act('trade', 'sell', args).ok);
  for (const h of [a, b]) for (let i = 0; h.w.day < 75 && i < 90; i++) { h.w.sys.me.meet = null; h.w.fight = null; h.days(1); } assert.equal(Math.sign(a.ask('leaders', 'stance', { f: 'spc' }).value - b.ask('leaders', 'stance', { f: 'spc' }).value), of(l, 'spc').sign);
});
test('luck stays a secret: other dice in the game, the same word', () => { const g = world(), q = g.view().me.here.ships.find((k) => !k.wreck), one = foresee(g, 'me', 'attack', { ship: q.id }); for (let i = 0; i < 5; i++) { g.w.dice.me = (g.w.dice.me || 0) + 1; g.w.dice.leaders = i; assert.deepEqual(foresee(g, 'me', 'attack', { ship: q.id }), one); } });
test('nobody judges these today', () => { for (const [s, a] of [['crew', 'hire'], ['crew', 'turn'], ['run', 'refuse'], ['supply', 'fill'], ['me', 'work']]) assert.equal(judged(s, a), false); assert.deepEqual(foresee(world(), 'crew', 'hire', { n: 0 }), []); assert.deepEqual(foresee(world(), 'no', 'constructor'), []); });
test('somebody of the crew says it, or it is a guess', () => {
  const l = [{ faction: 'exu', sign: 1, size: 2, why: 'you help them', if: null }, { faction: 'uic', sign: -1, size: 3, why: '', if: 'if they hear of it' }, { faction: 'cng', sign: -1, size: 1, why: '', if: null }], P = { id: [1, 2, 3, 4], name: ['Ada', 'Ben', 'Cor', 'Unit 7'], kind: ['person', 'xeno', 'person', 'machine'], home: ['exu', 'exu', 'nmb', 'exu'], bed: [4, 0, 0, 0], role: [0, 2, 1, 0], rank: [3, 1, 1, 3] };
  assert.deepEqual(say(l, P), [{ faction: 'exu', sign: 1, who: 'Ben', text: 'This will please them: you help them.' }, { faction: 'uic', sign: -1, who: null, text: 'We think this will displease the Ultramarine Interstellar Combine very much, if they hear of it.' }]); // Ada is in bed, a machine has no loyalty. The Congress: a small thing, and nobody knows them
});
test('Xenoform finds are no goods of a market: only research.bring sells them', () => { for (const f of ['nmb', 'uic', 'spc', 'free']) { const g = world((h) => { if (Object.values(h.w.places).some((p) => p.own === f && p.kind !== 'gate')) dock(h, f); put(h, 'xenotech', 5000); }); assert.equal(open(g.save()).act('trade', 'sell', { good: 'xenotech', kg: 5000 }).ok, false, f); assert.deepEqual(foresee(g, 'trade', 'sell', { good: 'xenotech', kg: 5000 }), [], f); } });
test('news for money: the buyer is a little pleased, and it is true', () => {
  for (const [f, about] of [['uic', 'exu'], ['spc', 'mma'], ['gfd', 'jsn']]) { const g = world((h) => { dock(h, f); like(h, f, 1); h.x('test').say('news.new', { what: 'kill', about, ref: 'ship-x', place: h.w.me.at, size: 3 }); }), l = same(g, 'leaders', 'sell', { id: g.w.sys.leaders.C.hand.at(-1).id, to: f }); assert.equal(of(l, f)?.sign, 1, f); assert.equal(of(l, f).size, 1); assert.equal(of(l, f).if, 'if it is news to them'); }
});
test('help: whoever is saved likes it', () => {
  let n = 0; for (let d = 0; d < 6; d++) { const g = world((h) => { h.days(d); h.w.sys.me.meet = null; h.w.fight = null; h.w.sys.me.find = 'signal'; }), was = g.w.sys.leaders.C.truth.length, text = g.save(), h = open(text); if (!h.act('me', 'help', {}).ok) continue; h.drain(); const f = h.w.sys.leaders.C.truth.slice(was).find((q) => q.to && q.kind !== 'trade')?.to; if (!f) continue; /* a trap */ n++;
    assert.equal(foresee(g, 'me', 'help', {})[0]?.sign, 1); assert.ok(truly(text, (k) => k.act('me', 'help', {})).change[f] > 0, f); }
  assert.ok(n > 0);
});
// one act with many true dice. dice: whose rolls. It gives how often f thinks worse, better or the same
const often = (text, id, name, o, f, dice = id) => { const n = { worse: 0, better: 0, same: 0 }; for (let i = 0; i < 16; i++) { const { r, change } = truly(text, (h) => { h.w.dice[dice] = i; const a = h.run(h.by.get(id), h.by.get(id).acts[name], o); h.drain(); return a; }); assert.ok(r.ok, r.why); n[change[f] <= -.5 ? 'worse' : change[f] >= .5 ? 'better' : 'same']++; } return n; };
test('structures: sabotage, theft and spying say the risk, and not whether it happens', () => {
  const g = create({ seed: 7 }); for (const f in g.w.sys.kilo.next) g.w.sys.kilo.next[f] = 0; const calm = () => { g.w.sys.me.meet = null; g.w.fight = null; }; for (let i = 0; i < 60 && g.w.day < 60; i++) { g.days(5); calm(); }
  const k = Object.values(g.w.sys.kilo.ks).find((q) => ['uic', 'jsn', 'gfd'].includes(q.f)); assert.ok(k); const H = g.w.places[g.w.sys.war.home[k.f]].hex, [field, at] = H.split(':'); Object.assign(k, { state: 'run', stage: DAYS.length, days: 0, rest: 0, need: 400, hex: k.hex || `${field}:${at.split(',').map((n, i) => +n + (i ? 2 : 0)).join(',')}`, leads: [{ n: 0, sure: .6, real: false, at: g.w.sys.war.home[k.f], day: 1 }] });
  const S = g.w.ships[g.w.me.ship]; S.at = g.w.me.at = k.hex; delete S.to; delete S.due; g.w.sys.me.trip = null; g.w.sys.kilo.known[k.id] = { day: g.w.day, stage: k.stage, state: 'run', way: null, lacks: null, hull: 1, from: 'you' }; g.drain(); const text = g.save();
  for (const act of ['sabotage', 'steal', 'spy']) { const l = foresee(open(text), 'kilo', act, { id: k.id }), v = of(l, k.f); assert.equal(v?.sign, -1, act); assert.equal(v.if, 'if they catch you'); assert.match(say([v], { id: [1], name: ['Ada'], kind: ['person'], home: [k.f], bed: [0], role: [0], rank: [0] })[0].text, /displease them.*, if they catch you/); const n = often(text, 'kilo', act, { id: k.id }, k.f); assert.equal(n.better, 0, act); assert.ok(n.worse && n.same, `${act}: both ways are possible ${JSON.stringify(n)}`); const h = open(text); h.w.dice.kilo = 77; assert.deepEqual(foresee(h, 'kilo', act, { id: k.id }), l, 'other dice, the same word'); }
});
test('to slip through a gate of people who have not met the player: the word has the sign of what happens, also when they like what they learn', () => {
  const seen = {}; for (const from of [start, begin(9)] /* two worlds, because one does not always have people of both kinds */) for (const G of Object.keys(world(null, from).w.places)) { const g = world(null, from), w = g.w, P = w.places, L = P[G].link, by = L && P[L].own, C = w.sys.leaders.C; if (P[G].kind !== 'gate' || !C.fs.includes(by) || by === w.me.faction || seen[by]) continue; C.sees[by] = {}; w.ships[w.me.ship].at = w.me.at = G; w.sys.me.gate = { from: G, to: L, by, ok: false, toll: 500, why: '' }; w.sys.me.trip = { to: L, from: G, toll: false, day0: w.day, due: w.day + 3, n: 0, kg: 0, stops: [{ at: L, what: 'gate', gate: G, day: w.day + 3 }] };
    const v = of(foresee(g, 'me', 'gate', { how: 'slip' }), by), n = often(g.save(), 'me', 'gate', { how: 'slip' }, by); seen[by] = v?.sign ?? 0; const text = `${by}: ${JSON.stringify(v)} ${JSON.stringify(n)}`; if (v?.sign > 0) assert.ok(n.better && !n.worse, text); else if (v?.sign < 0) assert.ok(n.worse && !n.better, text); else assert.ok(!n.better && !n.worse, text); if (v) assert.equal(v.if, 'if they catch you'); }
  assert.ok(Object.values(seen).some((s) => s < 0) && Object.values(seen).some((s) => s > 0), `both kinds: ${JSON.stringify(seen)}`);
});
test('to slip through a gate is a risk', () => {
  const g = world(), P = g.w.places, G = Object.keys(P).find((p) => P[p].kind === 'gate' && P[p].link && P[P[p].link].own && P[P[p].link].own !== g.w.me.faction), L = P[G].link, by = P[L].own; g.w.ships[g.w.me.ship].at = g.w.me.at = G; g.w.sys.me.gate = { from: G, to: L, by, ok: false, toll: 500, why: '' }; g.w.sys.me.trip = { to: L, from: G, toll: false, day0: g.w.day, due: g.w.day + 3, n: 0, kg: 0, stops: [{ at: L, what: 'gate', gate: G, day: g.w.day + 3 }] };
  const C = g.w.sys.leaders.C, { power, body, robots, sworn } = C.me; Object.assign(C.sees[by], { d: C.day, power, body, robots, sworn }); // they have met the player: only the deed counts. A stranger can also win by it, when they like the faction that they then see
  const l = foresee(g, 'me', 'gate', { how: 'slip' }); assert.equal(of(l, by)?.sign, -1); assert.equal(of(l, by).if, 'if they catch you'); assert.match(say(l)[0]?.text || '', /^We think this will displease .*, if they catch you/, 'also when nobody on board comes from there'); const n = often(g.save(), 'me', 'gate', { how: 'slip' }, by); assert.equal(n.better, 0); assert.ok(n.worse && n.same, JSON.stringify(n));
});
test('a mission against a ship names its owner only when the player reads whose ship it is', () => {
  let shown = 0, hidden = 0; const g = create({ seed: 7 }), calm = () => { g.w.sys.me.meet = null; g.w.fight = null; };
  for (let i = 0; i < 40 && !(shown && hidden); i++) { g.days(5); calm(); for (const o of g.w.sys.quests.offers) { const n = o.steps.findIndex((s) => ['destroy', 'disable'].includes(s.do)); if (n < 0) continue; const c = o.cast[o.steps[n].role], f = g.w.ships[c.id]?.own, giver = Object.values(o.cast).find((q) => q.faction)?.faction; if (!g.w.sys.leaders.C.fs.includes(f) || !g.w.ships[c.id].at || f === giver) continue;
    const l = foresee(g, 'quests', 'take', { key: o.key }); if (n === 0) { shown++; const q = of(l, f); assert.equal(q?.sign, -1, `${o.id} ${f} ${JSON.stringify(l)}`); assert.match(q.if, /^when it is done/); } else { hidden++; assert.doesNotMatch(JSON.stringify(l), /attack|destroy/, `${o.id}: a later step is a secret`); } } }
  assert.ok(shown && hidden, `${shown} ${hidden}`);
});
test('who hears of the player for the first time is not blamed on the act', () => {
  const g = world((h) => { h.w.sys.leaders.C.sees.asi = {}; }), C = g.w.sys.leaders.C, at = Object.keys(g.w.places).find((p) => g.w.places[p].own === 'gfd' && g.w.places[p].kind === 'capital'); g.w.ships[g.w.me.ship].at = at; const l = foresee(g, 'leaders', 'take', { f: 'gfd', route: 'marriage', confirm: 'oath' }); assert.ok(of(l, 'gfd')); assert.equal(of(l, 'asi'), undefined);
  const hear = (kind, to, sworn, size) => { const c = renew(structuredClone(C)); arrive(c, null, { f: 'asi', src: 'ship', conf: .9, note: { key: `z${kind}`, d: c.day, kind, to, for: null, size, family: null, power: C.me.power, body: C.me.body, robots: false, sworn, site: null } }); return stance(c, 'asi').value; }; assert.ok(Math.abs(hear('oath', 'gfd', 'gfd', 1) - hear('trade', 'spc', C.me.sworn, .01)) < 2, 'a tiny sale moves it as much as the oath');
});
