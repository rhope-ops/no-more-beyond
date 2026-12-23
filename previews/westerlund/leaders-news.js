// The news in the hands of the player: a faction knows what its own people saw, or what somebody tells it. To report, sell, give or keep is a choice, and each has a price. Pure. Table: NEWS in leaders-data.js.
//   hold(C, { kind, about, ref, from, place, size, secret, note })   the player learns something. note: the report of a deed, for the files of a faction. The same thing is news only one time
//   price(C, war, it, f, base)                what f would pay, from what the PLAYER can know. base: another price for a drawing, in credits
//   pass(C, war, { id, to, how, at, base, purse })   how: report | sell | give. purse: what the buyer has
//   kept(C, f), told(C, war, { f, id, sure })  what crew could tell f, and what follows when somebody does
//   leaks(C, war)                             each day: a buyer talks
// C.hand: [{ id, d, kind, about, ref, from, place, size, secret, note, told: { f: day }, out: { f: day } }]. told: by the player. out: they heard it from crew or from a buyer, and the view does not show that. C.had: things that were news already. C.visits[f]: [the visit before, the last one]. C.bought[f]: [[day, credits]] of the last month. C.wrecks: which module came from which wreck. C.thanks: trust for one wreck
// C.out: what the world must hear, when there is a world (join-leaders.js empties it).
import { NEWS } from './leaders-data.js';
import { STYLE } from './intel-data.js';
import { hash } from './intel.js';
import { rnd, clamp, policy, tell } from './leaders.js';
import { arrive, direct, open, pair } from './leaders-know.js';
const no = (why) => ({ ok: false, why }), say = (C, kind, data) => { if (C.out) C.out.push([kind, data]); }, foes = (war, a, b) => !!war.foes[a]?.has(b);
export const serves = (C, f) => (C.me.sworn ?? C.me.of) === f || C.office?.f === f && C.office.how !== 'apart'; // the faction that can ask why the player said nothing
const subject = (q) => [q.kind, q.kind === 'module' && q.from != null ? `${q.from}/${q.part ?? ''}` : q.ref ?? `${q.about ?? ''}@${q.place ?? ''}`].join('/');
const fresh = (C, it) => 2 ** ((it.d - C.day) / NEWS.half[it.kind]), others = (it, f) => Object.keys(it.told).filter((g) => g !== f).length;
// a small save: what the item says itself is not written two times
const short = ({ key, d, site, to, ...n }) => { for (const k in n) if (n[k] == null || n[k] === false) delete n[k]; return n; }, long = (it) => ({ key: it.ref, d: it.d, site: it.place, to: it.about === 'xft' ? null : it.about, for: null, family: null, robots: false, ...it.note });
const name = (s) => (hash(s) % 2176782336).toString(36);
export function old(C) { for (const f in C.bought) if (typeof C.bought[f][0] === 'number') C.bought[f] = [C.bought[f]]; C.had = C.had.map(([s, d]) => [s.includes('/') ? name(s) : s, d]); } // a save of the first days of this part
export function hold(C, q) {
  if (!Object.hasOwn(NEWS.base, q.kind ?? '')) return null; if (q.kind === 'module' && q.from != null && q.ref != null) C.wrecks = [...C.wrecks.filter(([k]) => k !== q.ref), [q.ref, q.from]].slice(-NEWS.wrecks); /* also when it is no news: the limit for one wreck needs it */ const s = name(subject(q)), had = !q.note && C.had.find(([k, d]) => k === s && (!NEWS.again[q.kind] || C.day - d < NEWS.again[q.kind])); if (had) return null; /* each deed is another one */ if (!q.note) C.had = [...C.had.filter(([k]) => k !== s), [s, C.day]].slice(-NEWS.had);
  const it = { id: `n${C.items = (C.items || 0) + 1}`, d: C.day, kind: q.kind, about: q.about ?? null, ref: q.ref ?? null, place: q.place ?? null, size: Math.round(clamp(Number.isFinite(q.size) ? q.size : 1, 0, 4) * 100) / 100, told: {}, ...(q.from != null && { from: q.from }), ...(q.secret && { secret: true }), ...(q.note && { note: short(q.note) }) };
  C.hand.push(it); if (C.hand.length > NEWS.most) { const w = (x) => NEWS.base[x.kind] * x.size * fresh(C, x) / (1 + others(x, null)); C.hand.splice(C.hand.indexOf([...C.hand].sort((a, b) => w(a) - w(b) || a.d - b.d)[0]), 1); } return it.id;
}
// how much this faction wants to know it: a kill or a fleet of its enemy more, of a friend less. A thing of nature: all the same, but who dislikes the Xenoforms wants to know of them
function want(C, war, it, f) {
  const a = it.about; if (it.kind === 'xeno') return clamp(1 - .5 * policy(C, f).values.xeno, .5, 1.5); if (['find', 'place', 'drawing'].includes(it.kind)) return 1; if (a === f) return NEWS.own[it.kind] ?? .5; if (a == null || !C.fs.includes(a)) return NEWS.wild;
  return foes(war, f, a) ? NEWS.foe : ['alliance', 'vassal'].includes(C.ties[pair(f, a)]?.kind) ? NEWS.friend : 1;
}
const round = (n) => Math.max(0, Math.round(n / 100) * 100);
const full = (C, war, it, f, base = null) => (base ?? NEWS.base[it.kind]) * it.size * fresh(C, it) * want(C, war, it, f);
export const price = (C, war, it, f, base = null) => round(full(C, war, it, f, base) * NEWS.next ** others(it, f));
export const matters = (C, war, it, f, base = null) => Math.round(clamp(full(C, war, it, f, base) / NEWS.big, 0, 1) * 100) / 100; // 0 to 1
const knows = (C, it, f) => it.out?.[f] != null || !!it.note && (C.news[f]?.[it.ref]?.conf >= .5 || !!it.seen?.includes(f));
// a deed goes into the files as itself, so its enemy is glad and its friend is not
function file(C, war, it, f, src, conf) { if (!it.note) return; const { power, body, robots, sworn, ...n } = long(it), more = ['told'].includes(src) ? { power, body, robots, sworn } : {}, us = src === 'told' && n.to !== f && it.kind === 'kill' && foes(war, f, it.about); arrive(C, war, { f, src, conf, note: { ...n, ...more, ...(us && { for: f }) } }); }
const passed = (C, it, to, how, credits) => say(C, 'news.passed', { id: it.id, kind: it.kind, ref: it.ref, about: it.about, place: it.place, to, how, credits }); // the world gives `kind` another name when it needs one

export const HOW = ['report', 'sell', 'give'];
// why not, or null. It is asked before anybody gives a price
export function bar(C, war, { id, to: f, how, at = null } = {}) {
  const it = C.hand.find((x) => x.id === id); if (!it) return no('You have no such news.'); if (!C.fs.includes(f) || !HOW.includes(how)) return no('To whom, and how?'); if (it.told[f] != null) return no('You told them that already.'); if (how === 'report' && !serves(C, f)) return no('You report only to your own people. Sell it or give it.');
  const here = at != null && war.sites?.[at]?.own === f, talk = Object.entries(C.talks).some(([k, T]) => C.L[k]?.f === f && T.open && T.d === C.day); if (!here && !talk) return no('Nobody of them is here to hear it.'); if (how === 'sell' && C.office?.f === f) return no('You lead them. Report it.'); if (how === 'sell' && !open(C, f, 'dock').ok) return no('They do not let you in to trade.'); return null;
}
export function pass(C, war, { id, to: f, how, at = null, base = null, purse = Infinity } = {}) {
  const stop = bar(C, war, { id, to: f, how, at }); if (stop) return stop; const it = C.hand.find((x) => x.id === id);
  if (knows(C, it, f)) { it.told[f] = C.day; return { ok: true, paid: 0, news: false, why: 'They know that already.' }; }
  const B = (C.bought[f] || []).filter(([d]) => C.day - d < NEWS.window), ask = Math.round(price(C, war, it, f, base) * NEWS.pays[how]), left = NEWS.cap - B.reduce((n, [, cr]) => n + cr, 0), paid = C.office?.f === f ? 0 : how === 'sell' ? ask : Math.max(0, Math.min(ask, left, Math.floor(purse)));
  if (how === 'sell') { if (paid < 100) return no('That is worth nothing to them.'); if (paid > left) return no('They buy no more news this month.'); if (paid > purse) return no('They cannot pay for it now.'); }
  const m = matters(C, war, it, f, base) * NEWS.next ** others(it, f); it.told[f] = C.day; C.me.money += paid; if (paid) C.bought[f] = [...B, [C.day, paid]]; file(C, war, it, f, how === 'sell' ? 'sold' : 'told', .9);
  const n = Math.round(NEWS.trust[how] * m * (it.note ? .5 : 1) * 100) / 100; if (n >= .05) thanks(C, f, it.from ?? it.id, 'serve', n, `${it.id}/${how}`); passed(C, it, f, how, paid); return { ok: true, paid, news: true, why: how === 'sell' ? 'They pay.' : 'They thank you.' };
}
// trust for the things of one wreck has a limit, so many small parts are not many favours
export function thanks(C, f, from, kind, size, key) { const k = `${from}|${f}`, had = C.thanks.find((q) => q[0] === k), n = Math.min(size, NEWS.wreck - (had?.[1] ?? 0)); if (n < .05) return 0; C.thanks = [...C.thanks.filter((q) => q !== had), [k, Math.round(((had?.[1] ?? 0) + n) * 100) / 100]].slice(-NEWS.wrecks); direct(C, f, kind, Math.round(n * 100) / 100, key); return n; }
// the thing itself goes away. how: sell | give | back | destroy | open | fit. worth: credits
export function gone(C, { ref, how, to = null, worth = 0 }) { const it = C.hand.find((x) => x.kind === 'module' && x.ref === ref); if (it) C.hand.splice(C.hand.indexOf(it), 1); if (to && C.fs.includes(to) && ['give', 'back'].includes(how)) thanks(C, to, it?.from ?? C.wrecks.find(([k]) => k === ref)?.[1] ?? ref, 'gift', clamp((Number.isFinite(worth) ? worth : 0) / NEWS.gift, 0, 1) * (how === 'back' ? 2 : 1), `${ref}/${how}`); return true; }

// ---- what is kept back, and how it comes out
export function visit(C, f) { const v = C.visits[f]; if (v?.[1] === C.day) return; C.visits[f] = [v?.[1] ?? -1, C.day]; }
const before = (C, f) => { const v = C.visits[f]; return !v ? -1 : v[1] === C.day ? v[0] : v[1]; }; // a visit of today counts from tomorrow on: first the player can speak
const heard = (it, f) => it.told[f] ?? it.out?.[f], silent = (C, it, f) => heard(it, f) == null && it.d < before(C, f);
export const kept = (C, war, f) => C.hand.filter((it) => silent(C, it, f)).map((it) => ({ id: it.id, kind: it.kind, d: it.d, matters: matters(C, war, it, f), ...(it.secret && { secret: true }) })).filter((q) => q.matters >= NEWS.small);
// they learn it, and that the player had it. A rival that got it first makes it a sale to the enemy
function blame(C, war, it, f) { if (!serves(C, f)) return; const m = matters(C, war, it, f); if (m < NEWS.small) return; const rival = Object.keys(it.told).some((g) => foes(war, f, g)); direct(C, f, rival ? 'sell' : 'withheld', Math.round((rival ? 2 : 1.2) * m * 100) / 100, it.id); tell(C, f, 'withheld', rival ? 'They know that you gave news to their enemy, and not to them.' : 'They know that you kept something from them.'); }
export function told(C, war, { f, id, sure = .8 }) { const it = C.hand.find((x) => x.id === id); if (!it || !C.fs.includes(f) || heard(it, f) != null) return false; if (knows(C, it, f)) { (it.out ??= {})[f] = C.day; return false; } /* they saw it themselves: nothing new, and no blame */ const late = silent(C, it, f); file(C, war, it, f, 'crew', .5 + .45 * clamp(Number.isFinite(sure) ? sure : .8, 0, 1)); if (late) blame(C, war, it, f); (it.out ??= {})[f] = C.day; passed(C, it, f, 'leak', 0); return true; }
export function leaks(C, war) {
  if (C.day % NEWS.each) return; C.hand = C.hand.filter((it) => fresh(C, it) > NEWS.old); for (const f of C.fs) if (serves(C, f)) for (const it of C.hand) for (const g of Object.keys(it.told)) { if (g === f || heard(it, f) != null || knows(C, it, f)) continue; const p = ['alliance', 'vassal'].includes(C.ties[pair(f, g)]?.kind) || STYLE[g]?.price ? NEWS.friendly : NEWS.leak; if (rnd(C, 'talks', C.day, it.id, g) < p) { const late = silent(C, it, f); file(C, war, it, f, 'leak', .7); if (late) blame(C, war, it, f); (it.out ??= {})[f] = C.day; passed(C, it, f, 'leak', 0); } }
}
// the player sees: what, how old, who was told, and a rough price at a faction that is here. Never what a faction knows by itself
export const list = (C, war, f = null) => C.hand.map((it) => ({ id: it.id, d: it.d, kind: it.kind, about: it.about, ref: it.ref, place: it.place, size: it.size, told: { ...it.told }, ...(f && C.fs.includes(f) && it.told[f] == null && { price: price(C, war, it, f) }) }));
