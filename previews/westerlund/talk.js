// A talk with a people: one grammar over the rules that exist, in the one world of all systems. Pure, no picture. It reads the leaders and the goods, and it changes the world only by the acts of its systems (trade, leaders).
//   const R = await room({ seed })          a world for the previews: all systems, two months old. Only this function changes things by hand
//   const T = begin(R, 'cng', 'frames')     a talk. T.door: { ok, cost, why }. enter(T) pays the door: nobody shows what he thinks before that
//   give(T), want(T)                        rows: { id, name, n, step, max, unit, one: only 0 or 1 }
//   put(T, id, n), pick(T, id, n)           what lies on my side, what I want
//   hear(T)                                 { near 0 to 1, over, feel -1 to 1, parts: [{ id, name, seat, near, weight, yes, feel }], can, why, line, sums: [[words, number]] }. It changes nothing: each answer comes from a copy of the world
//   fair(T)                                 fills up with credits until they agree, or as far as it goes
//   close(T)                                the deal, all of it or nothing: { ok, why, said }
//   again(T), leave(T)                      the last deal of this kind lies on the table again; the end without a deal
// Goods: quote, buy and sell of join-economy.js. Everything else: call, ask, passage and gift of join-leaders.js. Its own rules are samples: STILL (the Forms), GRUDGE (the families), HOUSE (the Congress), and one subject without a home, ransom
import { create, open as load } from './game-systems.js';
import { rel } from './game-core.js';
import { head, say as deciders, leaders, rnd, source } from './leaders.js';
import { opinion, liaison, stance } from './leaders-know.js';
import { reach, ask, value, leaveTalk } from './leaders-talk.js';
import { ASKS, FACTION, GIFT } from './leaders-data.js';
import { SUBJECT, PEOPLE, CARE, GRUDGE, HOUSE, STILL, BID } from './talk-data.js';
const PART = 1000; // kg of one Xenoform part (join-leaders.js)
const clip = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), nice = (n) => { const p = 10 ** Math.floor(Math.log10(n)), q = n / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; };
const copy = (o) => JSON.parse(JSON.stringify(o)), no = (why) => ({ ok: false, why }), purse = (R) => R.g.w.money.me || 0;

const OLD = new Map(); // a world of that age is made one time
export function room({ seed = 7, credits = 260000, like = {}, days = 60 } = {}) {
  const k = `${seed}/${days}`; if (!OLD.has(k)) { const n = create({ seed }); while (n.w.day < days) { n.days(days - n.w.day); if (n.w.fight) n.auto(); } OLD.set(k, n.save()); } const g = load(OLD.get(k)), x = g.x('leaders'); const R = { seed, g, last: {}, told: [], get C() { return g.w.sys.leaders.C; } }, { C } = R, s = g.w.me.ship; x.pay(...(credits > purse(R) ? [null, 'me', credits - purse(R)] : ['me', null, purse(R) - credits]), 'for the preview');
  for (const [good, kg] of [['parts', 40000], ['electronics', 9000], ['food', 60000], ['rare', 6000], ['xenotech', 3 * PART]]) x.make(s, good, kg, 'for the preview'); C.invites.gfd = C.day + 60; C.sees.asi.xeno = C.day;
  if (like.mma != null) for (let i = 0; i < 3; i++) C.news.mma[`p${i}`] = { key: `p${i}`, d: C.day, kind: i ? 'attack' : 'xenospare', to: i ? 'gfd' : null, size: 1, conf: 1, src: 'told', home: C.day }; /* the Reach comes only to somebody whom it has seen fight */
  for (const f in like) { for (const L of leaders(C, f)) L.nature += like[f]; x.stand('me', f, stance(C, f).value - (g.w.standing[pair('me', f)] || 0), 'for the preview'); } return R;
}
const pair = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), held = (R) => Math.floor((R.g.w.ships[R.g.w.me.ship]?.hold.xenotech || 0) / PART), warOf = (R) => ({ day: R.g.w.day, F: Object.fromEntries(Object.keys(FACTION).map((f) => [f, { home: home(R, f) ?? null }])) });
const home = (R, f) => Object.keys(R.g.w.places).find((p) => R.g.w.places[p].kind === 'capital' && R.g.w.places[p].own === f);
// for the preview only, which has no way between the ports: the ship is there. Call it before begin()
export function visit(R, who) { const { w } = R.g, p = home(R, who); if (p) w.ships[w.me.ship].at = w.me.at = p; }
export function begin(R, who, topic = PEOPLE[who].subjects[0]) {
  const S = SUBJECT[topic], T = { R, who, topic, S, at: null, mine: {}, theirs: {}, want: null, state: 'talk', door: { ok: true, cost: 0 }, tries: 0 };
  if (S.kind === 'still') { T.taste = tastes(R.seed); T.want = STILL.want[0][0]; return T; }
  if (S.kind === 'bid') { T.silent = 0; T.end = 2 + Math.floor(rnd(R.C, 'bid', R.C.day) * (BID.most - 1)); T.theirs.credits = 1; if (!held(R)) T.door = no('You have no Xenoform parts.'); else T.mine.xenotech = 1; return T; } if (S.kind === 'goods') { const p = home(R, who), w = R.g.w; if (!p) return { ...T, door: no('They have no port in this star system.') }; if (w.me.at !== p) return { ...T, door: no('You are not at their port.') }; T.at = p; if (!R.g.view().trade.goods) T.door = no(PEOPLE[who].voice.no); return T; }
  if (S.kind === 'pass') { const q = way(T); if (!q.ok && q.price == null) { T.door = no(q.why); T.calm = true; } T.want = 'it'; T.theirs.it = 1; return T; }
  T.with = chair(R, who, S); T.want = 'it'; T.theirs.it = 1; if (topic === 'peace') { T.foe = foe(R, who); if (!T.foe) return { ...T, calm: true, door: no('They have no war that you could end.') }; } const A = R.C.talks[T.with]; if (A?.open && A.d === R.C.day) { T.inside = true; return T; } /* the same audience, another subject */ const q = reach(R.C, warOf(R), T.with, { at: R.g.w.me.at }); T.door = q.ok ? { ok: true, cost: q.cost, how: q.how } : q; return T;
}
// the one who answers for them: who rules alone, the family that has the thing, or the one who likes you best
function chair(R, f, S) { const { C } = R, F = FACTION[f]; if (f === 'jsn') return liaison(C).id; if (F.rule === 'sole') return head(C, f).id; const fam = F.families && Object.keys(F.families).find((k) => F.families[k][1] === S.gate), l = leaders(C, f); return (l.find((L) => fam && L.family === fam) || l.reduce((a, b) => (opinion(C, b).value > opinion(C, a).value ? b : a))).id; }
export function enter(T) { if (!T.door.ok) return T.door; if (['goods', 'still', 'bid', 'pass'].includes(T.S.kind)) return { ok: true }; const a = T.R.g.act('leaders', 'call', { id: T.with }); T.inside = a.ok; if (a.ok) T.door = { ok: true, cost: 0 }; return a; }

// ---------- what can lie on the table
const WORD = (f) => [['peaceful', 'My word: I do not attack you, 60 days', { not: 'attack', to: f, days: 60 }], ['help', 'My word: I help you one time, 90 days', { do: 'help', to: f, days: 90 }], ['clean', 'My word: I do not smuggle, 60 days', { not: 'smuggle', to: f, days: 60 }]];
// a word that you gave already is worth nothing a second time, and nobody takes more than two (PROMISE in leaders-data.js)
const promises = (T) => { const L = T.R.C.promises.filter((p) => !p.done && p.f === T.who); return L.length > 1 || L.some((p) => p.who === T.with) ? [] : WORD(T.who).filter(([, , q]) => !L.some((p) => (q.do && p.do === q.do) || (q.not && p.not === q.not))); };
export function give(T) {
  const { R } = T, w = R.g.w, n = (id) => T.mine[id] || 0; if (T.S.kind === 'still') return STILL.give.map(([id, name]) => ({ id, name, n: n(id), step: 1, max: 1, one: true }));
  if (T.S.kind === 'bid') return [{ id: 'xenotech', name: 'Xenoform parts', n: n('xenotech'), step: 1, max: held(R), unit: '' }];
  const cash = { id: 'credits', name: 'Credits', n: n('credits'), step: T.S.kind === 'goods' ? 500 : 10000, max: purse(R), unit: 'cr' };
  if (T.S.kind === 'goods') return [...goods(T, w.ships[w.me.ship].hold, T.mine), cash]; if (T.S.kind === 'pass') return [cash];
  return [cash, ...(held(R) ? [{ id: 'xenotech', name: 'Xenoform parts', n: n('xenotech'), step: 1, max: held(R), unit: '' }] : []), ...promises(T).map(([id, name]) => ({ id, name, n: n(id), step: 1, max: 1, one: true, word: true }))];
}
const goods = (T, H, side) => T.R.g.view().trade.goods.filter((q) => (H[q.id] || 0) >= 1).map((q) => ({ id: q.id, name: q.name, n: side[q.id] || 0, step: Math.max(1, nice(2500 / (q.price / 1000))), max: Math.floor(H[q.id]), unit: q.id === 'nevenite' ? 'kg' : 't', price: q.price / 1000, usual: q.usual / 1000 }));
export function want(T) {
  if (T.S.kind === 'still') return STILL.want.map(([id, name]) => ({ id, name, n: +(T.want === id), step: 1, max: 1, one: true })); if (T.S.kind === 'bid') return [{ id: 'credits', name: 'Credits', n: bid(T), step: 0, max: Infinity, unit: 'cr', fixed: true }]; if (T.S.kind === 'goods') return [...goods(T, T.R.g.w.places[T.at].store, T.theirs), { id: 'credits', name: 'Credits', n: T.theirs.credits || 0, step: 500, max: 1e7, unit: 'cr' }]; return [{ id: 'it', name: T.foe ? `They speak for peace with ${PEOPLE[T.foe].short}` : T.S.get, n: 1, step: 1, max: 1, one: true }];
}
const set = (T, side, rows, id, n) => { const q = rows.find((r) => r.id === id); if (!q || T.state !== 'talk') return false; T.short = ''; n = clip(Math.round(n), 0, q.max); if (n) side[id] = n; else delete side[id]; return q; };
export function put(T, id, n) { const had = T.mine[id] || 0, q = set(T, T.mine, give(T), id, n); if (!q) return false; if (q.word && T.mine[id]) for (const [k] of promises(T)) if (k !== id) delete T.mine[k]; /* one word at a time */ if (T.S.kind === 'still' && had && !T.mine[id]) T.tries++; /* it feels what you take away again */ if (id === 'credits') delete T.theirs.credits; return trim(T); }
export function pick(T, id, n = 1) { if (T.S.kind === 'still') { if (!STILL.want.some((q) => q[0] === id) || T.state !== 'talk') return false; T.want = id; return true; } if (T.S.kind !== 'goods') return false; const ok = !!set(T, T.theirs, want(T), id, n); if (ok && id === 'credits') delete T.mine.credits; return ok && trim(T); }
// nobody deals more than a certain amount in one day, and a hold has an end: the table shows what is really possible
function trim(T) { if (T.S.kind === 'goods') for (let i = 0; i < 6; i++) { const q = trial(T); if (!q.cap) break; const side = q.cap.mine ? T.mine : T.theirs; if (q.cap.kg > 0) side[q.cap.id] = q.cap.kg; else { delete side[q.cap.id]; T.short = q.why; return true; } T.short = q.why; } return true; }

const bid = (T) => Math.round(BID.first * (1 + BID.up) ** T.silent / 1000) * 1000 * (T.mine.xenotech || 0);
// silence: the offer grows, or it stops to want the thing
export function silent(T) { if (T.S.kind !== 'bid' || T.state !== 'talk') return false; if (++T.silent >= T.end) { T.state = 'left'; return false; } return true; }

// ---------- how near
export function tastes(seed) { const C = { seed }, l = STILL.give, bad = l[1 + Math.floor(rnd(C, 'form', 'hates') * (l.length - 1))][0]; return Object.fromEntries(l.map(([id, , pull]) => [id, id === bad ? -pull * .6 : pull * (.7 + .9 * rnd(C, 'form', id))])); }
const offer = (T) => { const p = promises(T).find(([id]) => T.mine[id]); return { ...(T.mine.credits && { money: T.mine.credits }), ...(T.mine.xenotech && { xenotech: T.mine.xenotech }), ...(p && { promise: p[2] }) }; };
// one leader, asked in a copy of the court. near: how much of the way
function one(T, L, base) { const { R, S } = T, o = offer(T), O = opinion(R.C, L), feel = clip(O.value / 60, -1, 1), out = (near, yes, why) => ({ id: L.id, name: L.name, seat: L.family ? `${L.family} family` : FACTION[L.f].seats.find((s) => s[0] === L.seat)?.[1] || L.seat, family: L.family || null, near: clip(near), yes, why, feel });
  if (S.kind === 'plain') { const have = O.value * .7 + value(R.C, L, o); const poor = (o.money || 0) > purse(R) || (o.xenotech || 0) > held(R); return out(poor ? Math.min(.99, have / S.cost) : have / S.cost, have >= S.cost && !poor, poor ? 'You do not have what you offer.' : ''); }
  const C = JSON.parse(base), law = source.pardon; source.pardon = null; /* the copy must not reach the law of the real world */ C.talks[L.id] = { d: C.day, open: true, left: 9 }; const a = ask(C, warOf(R), L.id, S.what, { with: T.foe || null, gate: S.gate, offer: o }); source.pardon = law; return out(a.yes ? 1 : a.short != null ? 1 - a.short / ASKS[S.what].cost : 0, a.yes, a.yes || a.short != null ? '' : a.why); }
const foe = (R, f) => Object.keys(FACTION).find((g) => g !== 'mma' && g !== f && rel(R.g.w, f, g) === 'war') || null;
export function hear(T) {
  const V = PEOPLE[T.who].voice, end = (o) => ({ over: 0, feel: 0, parts: [], sums: [], why: '', ...o, line: T.state === 'talk' && o.say ? o.say : o.closed ? 'Nobody speaks before you are inside.' : T.state === 'done' ? V.done : T.state === 'left' ? V.bye : !T.door.ok ? (T.calm ? 'There is nothing to decide here.' : V.no) : o.near >= 1 && o.can ? (o.over > .35 ? V.much : V.yes) : o.near > .72 ? V.almost : o.near > .4 ? V.near : o.near > .08 ? V.some : V.far }); if (!T.door.ok) return end({ near: 0, can: false, why: T.door.why, feel: -1 });
  if (T.S.kind === 'still') { const parts = STILL.give.map(([id, name]) => ({ id, name, near: T.mine[id] ? T.taste[id] : 0, weight: T.taste[id], feel: 0, yes: !!T.mine[id] })), s = sum(parts, (p) => p.near) - T.tries * .35, cost = STILL.want.find((q) => q[0] === T.want)[2]; return end({ near: clip(s / cost), over: Math.max(0, s / cost - 1), feel: clip(s / cost * 1.4 - .4 - T.tries * .12, -1, 1), parts, can: s >= cost, sums: [['It feels', s], ['It wants', cost]] }); }
  if (T.S.kind === 'bid') { const n = T.mine.xenotech || 0, k = (T.silent + 1) / T.end; return end({ near: n ? clip(.3 + .7 * k, 0, .999) : 0, can: n > 0 && n <= held(T.R), feel: 1 - 2 * k, line: '', parts: [], sums: [['For one part, cr', n ? bid(T) / n : 0]], ...(T.state === 'talk' && n && { say: [V.near, V.almost, V.yes, V.much][Math.min(3, T.silent)] }) }); }
  if (T.S.kind === 'pass') { const q = way(T), c = T.mine.credits || 0; return end({ near: q.price ? clip(c / q.price) : +q.ok, can: q.ok, over: q.ok && q.price ? Math.max(0, c / q.price - 1) : 0, why: q.price || q.ok ? '' : q.why, feel: clip(stance(T.R.C, T.who).value / 60, -1, 1), parts: leaders(T.R.C, T.who).map((L) => ({ id: L.id, name: L.name, family: L.family || null, seat: L.seat, near: q.price ? clip(c / q.price) : +q.ok, yes: q.ok, feel: clip(opinion(T.R.C, L).value / 60, -1, 1), weight: 1 / leaders(T.R.C, T.who).length })), sums: q.price ? [['The passage costs, cr', q.price]] : [] }); }
  if (T.S.kind === 'goods') return end(trial(T)); if (!T.inside) return end({ near: 0, can: false, why: '', closed: true, parts: leaders(T.R.C, T.who).map((L) => ({ id: L.id, name: L.name, family: L.family || null, seat: L.family ? `${L.family} family` : L.seat, near: 0, yes: false, feel: 0, weight: 1 / leaders(T.R.C, T.who).length })) }); /* they sit there, and show nothing */
  const { R } = T, base = JSON.stringify({ ...R.C, me: { ...R.C.me, money: purse(R), xenotech: held(R) } }), W = deciders(R.C, T.who), all = sum(W, (q) => q[1]), F = FACTION[T.who], parts = leaders(R.C, T.who).map((L) => ({ ...one(T, L, base), weight: (W.find(([q]) => q === L)?.[1] || 0) / all, chair: L.id === T.with })), main = parts.find((p) => p.chair), house = F.rule !== 'sole' && (T.S.all || HOUSE.includes(T.who)), over = !house && main.yes && T.mine.credits > 20000 && one({ ...T, mine: { ...T.mine, credits: T.mine.credits * .6 } }, R.C.L[T.with], base).yes ? .5 : 0;
  if (!house) return end({ near: main.near, over, can: main.yes, why: main.why, feel: main.feel, parts, sums: sums(T, main) });
  const yes = sum(parts, (p) => (p.yes ? p.weight : 0)), need = F.rule === 'all' ? 1 - 1e-6 : .5 + 1e-6, can = yes >= need && main.yes, soft = sum(parts, (p) => p.weight * p.near ** 3), near = can ? 1 : Math.min(.99, Math.max(yes, soft * need) / need); return end({ near, over, can, why: main.why, feel: sum(parts, (p) => p.feel * p.weight), parts, yes, need, sums: [['Weight on your side, %', Math.round(yes * 100)], ['Needed, %', F.rule === 'all' ? 100 : 51], ...sums(T, main).slice(1)] });
}
const sums = (T, p) => [['Still missing, %', Math.round(100 - p.near * 100)], ['Your credits after it', purse(T.R) - (T.mine.credits || 0)]];
// the whole deal on a copy of the world: what they pay, what they ask, and whether each part goes through
function deal(g, T) {
  let got = 0, paid = 0, cap = null; const l = [], act = (name, id, kg) => { const a = g.act('trade', name, { good: id, kg }), nm = g.view().trade.goods?.find((q) => q.id === id)?.name || id; if (!a.ok || a.kg < kg - 1) { cap = { id, mine: name === 'sell', kg: a.ok ? a.kg : 0 }; return a.ok ? `${nm}: no more of it today.` : a.why; } if (a.credits > 0) got += a.credits; else paid -= a.credits; l.push([name, id, a.credits]); return ''; };
  for (const id in T.mine) if (id !== 'credits') { const e = act('sell', id, T.mine[id]); if (e) return { why: e, got, paid, l, cap }; } for (const id in T.theirs) if (id !== 'credits') { const e = act('buy', id, T.theirs[id]); if (e) return { why: e, got, paid, l, cap }; } return { got, paid, l };
}
// the price of a passage, asked on a copy with an empty hand; then with what lies there
const way = (T) => { const g = load(T.R.g.save()), a = g.act('leaders', 'passage', { f: T.who, money: 0 }), c = T.mine.credits || 0; return { price: a.price ?? null, ok: a.ok || (a.price != null && c >= a.price && purse(T.R) >= c), why: a.why }; };
function trial(T) {
  const { R } = T, g = load(R.g.save()); g.x('leaders').pay(null, 'me', 1e9, 'copy'); /* on the copy your purse does not end, so the price of a deal that you cannot pay is true too */ const q = deal(g, T), mine = q.got + (T.mine.credits || 0), theirs = q.paid + (T.theirs.credits || 0), r = theirs ? mine / theirs : mine ? 2 : 0, cared = (id) => CARE[id] || 'Halloran', on = new Set([...Object.keys(T.mine), ...Object.keys(T.theirs)].filter((k) => k !== 'credits').map(cared));
  const F = FACTION[T.who], parts = leaders(R.C, T.who).filter((L) => !F.families || L.family).map((L) => { const v = opinion(R.C, L).value, need = on.has(L.family) ? 1 - GRUDGE * clip(v / 60, -1, 1) : 1; return { id: L.id, name: L.name, family: L.family, seat: L.family ? `${L.family} family` : L.seat, need, near: clip(r / need), yes: r >= need - 1e-9 && r > 0, feel: clip(v / 60, -1, 1), weight: on.has(L.family) ? 1 : .4 }; });
  const poor = (T.mine.credits || 0) > purse(R), can = !q.why && !poor && theirs > 0 && r >= 1 - 1e-9 && (!F.families || parts.every((p) => p.yes)); return { cap: q.cap, near: clip(can ? 1 : Math.min(...(F.families ? parts.map((p) => p.near) : [1]), r)) * (can ? 1 : .995), over: Math.max(0, r - Math.max(1, ...parts.map((p) => p.need))), can, why: q.why || T.short || (poor ? 'You do not have so many credits.' : ''), feel: parts.length ? sum(parts, (p) => p.feel) / parts.length : 0, parts, mine, theirs, sums: [['Your side is worth, cr', mine], ['Their side is worth, cr', theirs], ['The gift in it, cr', Math.max(0, mine - theirs)]] };
}
// credits until they agree: the short way for a deal that you know
export function fair(T) {
  if (T.S.kind === 'still' || T.S.kind === 'bid' || !T.door.ok || !['goods', 'pass'].includes(T.S.kind) && !T.inside) return false; if (T.S.kind === 'pass') { const q = way(T); if (q.price) put(T, 'credits', q.price); return hear(T).can; } const step = T.S.kind === 'goods' ? 1 : 10000; delete T.mine.credits; if (T.S.kind === 'goods') { delete T.theirs.credits; const q = trial(T), top = Math.max(1, ...(FACTION[T.who].families ? q.parts.map((p) => p.need) : [1])), miss = Math.ceil(q.theirs * top - q.mine); if (q.theirs && miss > 0) { T.mine.credits = Math.min(miss, purse(T.R)); } else if (q.mine / top - q.theirs >= 1) T.theirs.credits = Math.floor(q.mine / top - q.theirs); return hear(T).can; }
  const most = Math.floor(purse(T.R) / step), at = (n) => { if (n) T.mine.credits = n * step; else delete T.mine.credits; return hear(T).can; }; if (at(0)) return true; if (!at(most)) return false; let a = 0, b = most; while (b - a > 1) { const m = (a + b) >> 1; if (at(m)) b = m; else a = m; } return at(b);
}

// ---------- the end of a talk
export function close(T) {
  if (T.state !== 'talk') return no('The talk is over.'); if (!T.door.ok) return T.door; const { R } = T, { g } = R, h = hear(T), k = `${T.who}/${T.topic}`; if (!h.can) return no(h.why || h.line); const keep = { mine: copy(T.mine), theirs: copy(T.theirs), want: T.want }, done = (more = {}) => { T.state = 'done'; R.last[k] = keep; const said = { who: T.who, topic: T.topic, ...more }; R.told.push(said); return { ok: true, said }; };
  if (T.S.kind === 'still') { const x = g.x('leaders'), s = g.w.me.ship, G = STILL.give.filter(([id]) => T.mine[id]), W = STILL.want.find((q) => q[0] === T.want), has = (q) => (!q?.credits || purse(R) >= q.credits) && (!q?.nevenite || (g.w.ships[s].hold.nevenite || 0) >= q.nevenite); if (!G.every((q) => has(q[3]))) return no('You do not have what you give.'); for (const [, , , q] of G) { if (q?.credits) x.pay('me', null, q.credits, 'the Form'); if (q?.nevenite) x.use(s, 'nevenite', q.nevenite, 'the Form'); } if (W[3]?.nevenite) x.make(s, 'nevenite', W[3].nevenite, 'the Form'); const d = sum(G, (q) => q[3]?.days || 0); if (d) g.days(d); return done({ open: [...G, W].filter((q) => !q[3]).map((q) => q[1]) }); }
  if (T.S.kind === 'goods') { const q = deal(g, T); if (q.why) return no(q.why); const more = Math.floor(h.mine - h.theirs); if (more >= GIFT.least) g.act('leaders', 'gift', { f: T.who, money: more }); else if (more > 0) g.x('leaders').pay('me', T.who, more, 'talk'); return done({ credits: q.got - q.paid - Math.max(0, more), gift: Math.max(0, more) }); }
  if (T.S.kind === 'bid') { const cr = bid(T), n = T.mine.xenotech; const x = g.x('leaders'); if (!x.use(g.w.me.ship, 'xenotech', n * PART, 'talk')) return no('You do not have so many.'); x.pay((g.w.money.asi || 0) >= cr ? 'asi' : null, 'me', cr, 'talk'); return done({ credits: cr }); }
  if (T.S.kind === 'pass') { const a = g.act('leaders', 'passage', { f: T.who, money: T.mine.credits || 0 }); return a.ok ? done() : no(a.why); }
  if (T.S.kind === 'plain') { const x = g.x('leaders'); if (!x.pay('me', T.who, T.mine.credits || 0, 'talk')) return no('You do not have so many credits.'); x.use(g.w.me.ship, 'xenotech', (T.mine.xenotech || 0) * PART, 'talk'); return done({ open: [T.S.get] }); }
  const a = g.act('leaders', 'ask', { id: T.with, what: T.S.what, with: T.foe || null, gate: T.S.gate, offer: offer(T) }); if (!a.yes) return no(a.why); return done({ mission: a.mission || null });
}
export function again(T) { const l = T.R.last[`${T.who}/${T.topic}`]; if (!l || T.state !== 'talk') return false; T.want = l.want; const fit = (old, rows) => Object.fromEntries(rows.map((q) => [q.id, clip(old[q.id] || 0, 0, q.max)]).filter(([, n]) => n > 0)); T.mine = fit(l.mine, give(T)); T.theirs = fit(l.theirs, want(T)); return trim(T); } // only what you still have, and what they still have
// a word that binds: the screen asks one time more
export const binds = (T) => ['loan', 'peace', 'protection'].includes(T.topic) || promises(T).some(([id]) => T.mine[id]) || T.S.kind === 'still';
export function leave(T) { if (T.state === 'talk') T.state = 'left'; if (T.with) leaveTalk(T.R.C, T.with); return true; } // it ends the audience. For another subject with the same people: only begin() again
