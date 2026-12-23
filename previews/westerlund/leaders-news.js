// The news in the hands of the player: a faction knows what its own people saw, or what somebody tells it. To report, sell, give or keep is a choice, and each has a price. Pure. Table: NEWS in leaders-data.js.
//   hold(C, { kind, about, ref, from, place, size, secret, note })   the player learns something. note: the report of a deed, for the files of a faction. The same thing is news only one time
//   price(C, war, it, f, base)                what f would pay, from what the PLAYER can know. base: another price for a drawing, in credits
//   pass(C, war, { id, to, how, at, base, purse })   how: report | sell | give. purse: what the buyer has
//   kept(C, f), told(C, war, { f, id, sure })  what crew could tell f, and what follows when somebody does
//   leaks(C, war), watch(C, war), deals(C, war)   each day: a buyer talks; lies, claims, thieves and spies; factions that sell reports to each other
//   bid(C, f), wait(C, war, { f, at }), part(C, war, { f, n, at, purse })   what the ASI pays for Xenoform parts
// C.hand: [{ id, d, kind, about, ref, from, place, size, secret, note, told: { f: day }, out: { f: day } }]. told: by the player. out: they heard it from crew or from a buyer, and the view does not show that. C.had: things that were news already. C.visits[f]: [the visit before, the last one]. C.bought[f]: [[day, credits]] of the last month. C.wrecks: which module came from which wreck. C.thanks: trust for one wreck
// C.lies: [{ f, id, ref, d, paid, m, size, about }], what the player claimed. C.claims: [{ f, id, ref, until }], what the own leaders want handed over. it.part[f]: the day on which f heard only a part.
// C.out: what the world must hear, when there is a world (join-leaders.js empties it).
import { NEWS } from './leaders-data.js';
import { STYLE } from './intel-data.js';
import { hash } from './intel.js';
import { rnd, clamp, policy, tell } from './leaders.js';
import { arrive, direct, open, pair } from './leaders-know.js';
import { TRADE } from './research.js';
const no = (why) => ({ ok: false, why }), say = (C, kind, data) => { if (C.out) C.out.push([kind, data]); }, foes = (war, a, b) => !!war.foes[a]?.has(b);
export const serves = (C, f) => (C.me.sworn ?? C.me.of) === f || C.office?.f === f && C.office.how !== 'apart'; // the faction that can ask why the player said nothing
const subject = (q) => [q.kind, q.kind === 'module' && q.from != null ? `${q.from}/${q.part ?? ''}` : q.ref ?? `${q.about ?? ''}@${q.place ?? ''}`].join('/');
const sees = (C, f, key) => (C.news[f]?.[key]?.conf ?? 0) >= .3, fresh = (C, it) => 2 ** ((it.d - C.day) / NEWS.half[it.kind]), others = (it, f) => new Set([...Object.keys(it.told), ...Object.keys(it.part || {})].filter((g) => g !== f)).size;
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
export function bar(C, war, { id, to: f, how, at = null, less = false, claim = null } = {}) {
  const it = C.hand.find((x) => x.id === id); if (!it) return no('You have no such news.'); if (!C.fs.includes(f) || !HOW.includes(how)) return no('To whom, and how?'); if (less && (!NEWS.parts.includes(it.kind) || it.part?.[f] != null)) return no('There is nothing to leave out.'); if (claim && !(it.kind === 'kill' && !less && it.about !== f && typeof claim === 'object' && (claim.about == null || C.fs.includes(claim.about) && claim.about !== f) && (claim.size == null || Number.isFinite(claim.size) && claim.size >= it.size && claim.size <= Math.max(NEWS.lie.size * it.size, it.size)))) return no('Nobody would believe that.'); if (it.told[f] != null) return no('You told them that already.'); if (how === 'report' && !serves(C, f)) return no('You report only to your own people. Sell it or give it.');
  const here = at != null && war.sites?.[at]?.own === f, talk = Object.entries(C.talks).some(([k, T]) => C.L[k]?.f === f && T.open && T.d === C.day); if (!here && !talk) return no('Nobody of them is here to hear it.'); if (how === 'sell' && C.office?.f === f) return no('You lead them. Report it.'); if (how === 'sell' && !open(C, f, 'dock').ok) return no('They do not let you in to trade.'); return null;
}
// less: true, the place and the name of the thing are left out. claim: { size, about }, a lie about a kill. A lie never enters the files: it brings only money and thanks, and C.lies waits for the truth
export function pass(C, war, { id, to: f, how, at = null, base = null, purse = Infinity, less = false, claim = null } = {}) {
  const stop = bar(C, war, { id, to: f, how, at, less, claim }); if (stop) return stop; const it = C.hand.find((x) => x.id === id), seen = sees(C, f, it.ref) || it.seen?.includes(f), said = claim ? { ...it, size: claim.size ?? it.size, about: claim.about ?? it.about } : it, part = less ? NEWS.less : it.part?.[f] != null ? 1 - NEWS.less : 1;
  if (claim && it.note && seen) { it.told[f] = C.day; caught(C, { f, id: it.id, paid: 0, m: matters(C, war, said, f) }); return { ok: true, paid: 0, news: false, why: 'They know what happened there. They know now that you lie.' }; }
  if (knows(C, it, f)) { it.told[f] = C.day; return { ok: true, paid: 0, news: false, why: 'They know that already.' }; }
  const B = (C.bought[f] || []).filter(([d]) => C.day - d < NEWS.window), ask = Math.round(price(C, war, said, f, base) * NEWS.pays[how] * part), left = NEWS.cap - B.reduce((n, [, cr]) => n + cr, 0), paid = C.office?.f === f ? 0 : how === 'sell' ? ask : Math.max(0, Math.min(ask, left, Math.floor(purse)));
  if (how === 'sell') { if (paid < 100) return no('That is worth nothing to them.'); if (paid > left) return no('They buy no more news this month.'); if (paid > purse) return no('They cannot pay for it now.'); }
  const m = matters(C, war, said, f, base) * NEWS.next ** others(it, f) * part; if (less) (it.part ??= {})[f] = C.day; else it.told[f] = C.day; C.me.money += paid; if (paid) C.bought[f] = [...B, [C.day, paid]]; if (claim) C.lies = [...C.lies, { f, id: it.id, ref: it.ref, d: C.day, paid, m: matters(C, war, said, f, base), size: said.size, about: said.about }].slice(-NEWS.lie.most); else if (!less) file(C, war, it, f, how === 'sell' ? 'sold' : 'told', .9);
  const n = Math.round(NEWS.trust[how] * m * (it.note ? .5 : 1) * 100) / 100; if (n >= .05) thanks(C, f, it.from ?? it.id, 'serve', n, `${it.id}/${how}${less ? '/less' : ''}`); passed(C, less ? { ...it, ref: null, place: null } : said, f, how, paid); if (!less) ordered(C, war, it, f, matters(C, war, it, f, base)); return { ok: true, paid, news: true, why: how === 'sell' ? 'They pay.' : 'They thank you.' };
}
// trust for the things of one wreck has a limit, so many small parts are not many favours
export function thanks(C, f, from, kind, size, key) { const k = `${from}|${f}`, had = C.thanks.find((q) => q[0] === k), n = Math.min(size, NEWS.wreck - (had?.[1] ?? 0)); if (n < .05) return 0; C.thanks = [...C.thanks.filter((q) => q !== had), [k, Math.round(((had?.[1] ?? 0) + n) * 100) / 100]].slice(-NEWS.wrecks); direct(C, f, kind, Math.round(n * 100) / 100, key); return n; }
// the thing itself goes away. how: sell | give | back | destroy | open | fit. worth: credits
export function gone(C, { ref, how, to = null, worth = 0 }) { const it = C.hand.find((x) => x.kind === 'module' && x.ref === ref), q = C.claims.find((c) => c.ref === ref); if (it) C.hand.splice(C.hand.indexOf(it), 1); if (q && how === 'lost') C.claims.splice(C.claims.indexOf(q), 1); /* nobody asks for what was taken from you */ if (q && to === q.f) { C.claims.splice(C.claims.indexOf(q), 1); direct(C, to, 'kept', NEWS.claim.kept, `claim/${ref}`); } else if (to && C.fs.includes(to) && ['give', 'back'].includes(how)) thanks(C, to, it?.from ?? C.wrecks.find(([k]) => k === ref)?.[1] ?? ref, 'gift', clamp((Number.isFinite(worth) ? worth : 0) / NEWS.gift, 0, 1) * (how === 'back' ? 2 : 1), `${ref}/${how}`); return true; }

// ---- what is kept back, and how it comes out
export function visit(C, f) { const v = C.visits[f]; if (v?.[1] === C.day) return; C.visits[f] = [v?.[1] ?? -1, C.day]; }
const before = (C, f) => { const v = C.visits[f]; return !v ? -1 : v[1] === C.day ? v[0] : v[1]; }; // a visit of today counts from tomorrow on: first the player can speak
const heard = (it, f) => it.told[f] ?? it.out?.[f], silent = (C, it, f) => heard(it, f) == null && it.d < before(C, f);
const lied = (C, it, f) => C.lies.find((q) => q.f === f && q.id === it.id);
export const kept = (C, war, f) => C.hand.filter((it) => silent(C, it, f) || lied(C, it, f)).map((it) => ({ id: it.id, kind: it.kind, d: it.d, matters: matters(C, war, it, f), ...(it.secret && { secret: true }) })).filter((q) => q.matters >= NEWS.small);
// they learn it, and that the player had it. A rival that got it first makes it a sale to the enemy
function blame(C, war, it, f) { if (!serves(C, f)) return; const m = matters(C, war, it, f) * (it.part?.[f] != null ? .5 : 1); if (m < NEWS.small) return; const rival = Object.keys(it.told).some((g) => foes(war, f, g)); direct(C, f, rival ? 'sell' : 'withheld', Math.round((rival ? 2 : 1.2) * m * 100) / 100, it.id); tell(C, f, 'withheld', rival ? 'They know that you gave news to their enemy, and not to them.' : 'They know that you kept something from them.'); }
export function told(C, war, { f, id, sure = .8 }) { const it = C.hand.find((x) => x.id === id); if (!it || !C.fs.includes(f)) return false; const lie = lied(C, it, f); if (lie) { caught(C, lie); return true; } if (heard(it, f) != null) return false; if (knows(C, it, f)) { (it.out ??= {})[f] = C.day; return false; } /* they saw it themselves: nothing new, and no blame */ const late = silent(C, it, f); file(C, war, it, f, 'crew', .5 + .45 * clamp(Number.isFinite(sure) ? sure : .8, 0, 1)); if (late) blame(C, war, it, f); (it.out ??= {})[f] = C.day; passed(C, it, f, 'leak', 0); return true; }
export function leaks(C, war) {
  if (C.day % NEWS.each) return; C.hand = C.hand.filter((it) => fresh(C, it) > NEWS.old); for (const f of C.fs) if (serves(C, f)) for (const it of C.hand) for (const g of Object.keys(it.told)) { if (g === f || heard(it, f) != null || knows(C, it, f)) continue; const p = ['alliance', 'vassal'].includes(C.ties[pair(f, g)]?.kind) || STYLE[g]?.price ? NEWS.friendly : NEWS.leak; if (rnd(C, 'talks', C.day, it.id, g) < p) { const late = silent(C, it, f); file(C, war, it, f, 'leak', .7); if (late) blame(C, war, it, f); (it.out ??= {})[f] = C.day; passed(C, it, f, 'leak', 0); } }
}
// ---- lies. q: { f, id, paid, m }. They hear the truth from somebody: a broken word, as large as the money and the news were
function caught(C, q) { C.lies = C.lies.filter((x) => x !== q); direct(C, q.f, 'broke', Math.round(Math.min(2, NEWS.lie.least + q.paid / NEWS.lie.per + (q.m || 0) * .4) * 100) / 100, `lie/${q.id}`); tell(C, q.f, 'broke', 'They know that you lied to them about a fight.'); }
// ---- a thing that the own leaders want handed over
function ordered(C, war, it, f, m) { if (it.kind !== 'module' || !serves(C, f) || C.office?.f === f || C.claims.some((q) => q.f === f) || rnd(C, 'claim', it.id, f) >= NEWS.claim.luck * m * (1 + policy(C, f).values.law)) return; const until = C.day + NEWS.claim.days; C.claims.push({ f, id: it.id, ref: it.ref, until }); say(C, 'news.claim', { f, id: it.id, ref: it.ref, until }); tell(C, f, 'claim', 'They want the module that you have told them about.'); }
// each day: a lie or a claim comes to its end. Each ten days: thieves, the own people who look, and lies that come out by chance
export function watch(C, war) {
  for (const q of [...C.lies]) if (sees(C, q.f, q.ref)) caught(C, q); else if (C.day - q.d > NEWS.lie.days) C.lies = C.lies.filter((x) => x !== q); for (const q of [...C.claims]) if (!serves(C, q.f) || C.office?.f === q.f) C.claims.splice(C.claims.indexOf(q), 1); else if (C.day > q.until) { C.claims.splice(C.claims.indexOf(q), 1); direct(C, q.f, 'broke', NEWS.claim.broke, `claim/${q.ref}`); tell(C, q.f, 'broke', 'You did not hand over what they wanted.'); }
  if (C.day % NEWS.each !== 5) return; for (const q of [...C.lies]) if (rnd(C, 'lie', C.day, q.f, q.id) < NEWS.lie.out) caught(C, q);
  for (const f of C.fs) { if (serves(C, f)) { const l = C.hand.filter((it) => silent(C, it, f) && !knows(C, it, f) && matters(C, war, it, f) >= NEWS.spy.least).sort((a, b) => matters(C, war, b, f) - matters(C, war, a, f))[0]; if (l && rnd(C, 'spy', C.day, f) < NEWS.spy.luck) { file(C, war, l, f, 'leak', .7); blame(C, war, l, f); (l.out ??= {})[f] = C.day; passed(C, l, f, 'leak', 0); } continue; }
    const l = C.hand.filter((it) => it.kind === 'drawing' && heard(it, f) == null); if (l.length && rnd(C, 'thief', C.day, f) < (TRADE[f]?.steals || 0) * NEWS.theft) { const it = l[Math.floor(rnd(C, 'which', C.day, f) * l.length)]; (it.out ??= {})[f] = C.day; passed(C, it, f, 'leak', 0); } }
}
// what one faction does with a report about the player when a friend could use it. true: it goes on. What its own man did to that friend stays in the house. A faction that lives by profit does not give, it sells (deals)
export const shares = (C, f, g, n) => !(serves(C, f) && n.to === g && ['attack', 'destroy', 'rob', 'kill', 'betray'].includes(n.kind)) && policy(C, f).values.profit < NEWS.deal.profit;
// each nine days a faction that lives by profit sells its best report to each one that pays and is no enemy: never to the enemy of its own man
export function deals(C, war) { if (C.day % NEWS.deal.each !== 4) return; for (const f of C.fs) { if (STYLE[f]?.price || policy(C, f).values.profit < NEWS.deal.profit) continue; /* the Spacers have their own rule in post() */ for (const g of C.fs) { if (g === f || foes(war, f, g) || !STYLE[g]?.pays && C.ties[pair(f, g)]?.kind !== 'alliance') continue; const n = Object.values(C.news[f]).filter((q) => ['ship', 'station', 'probe', 'fleet', 'told', 'trader'].includes(q.src) && q.conf >= .5 && C.day - q.d < 20 && !C.news[g][q.key] && !(serves(C, f) && q.to === g)).sort((a, b) => b.size - a.size || (a.key < b.key ? -1 : 1))[0]; if (!n) continue; arrive(C, war, { f: g, src: 'bought', conf: n.conf * .8, note: { ...n } }); say(C, 'news.trade', { from: f, to: g, what: n.kind, credits: NEWS.deal.price }); } } }

// ---- the ASI wants Xenoform parts, and silence is an answer too. C.bid: { d, holds, ends, left, sold }
const offer = (C) => (C.bid && C.day - C.bid.d < NEWS.bid.days ? C.bid : { d: C.day, holds: 0, ends: 2 + Math.floor(rnd(C, 'bid', C.day) * 4), left: NEWS.bid.parts });
// { each, left } what it pays now, or { each: 0, left: 0, why }. The number of silences that it bears is not told
export function bid(C, f) { if (f !== 'asi' || !C.fs.includes(f)) return null; const B = offer(C); return C.office?.f === f || !open(C, f, 'dock').ok ? { each: 0, left: 0, why: 'It does not speak with you.' } : !B.left || B.over ? { each: 0, left: 0, why: 'It wants no more of them now.' } : { each: Math.round(NEWS.bid.first * (1 + NEWS.bid.up * B.holds)), left: B.left }; }
const near = (war, f, at) => at != null && war.sites?.[at]?.own === f;
// to say nothing: it offers more, some times. Then it wants no more until NEWS.bid.days are over
export function wait(C, war, { f, at = null }) { const q = bid(C, f); if (!q?.each) return no(q?.why ?? 'They buy no such parts.'); if (!near(war, f, at)) return no('Nobody of them is here to hear it.'); const B = { ...offer(C) }; B.holds++; if (B.holds >= B.ends) B.over = true; C.bid = B; return { ok: true, ...bid(C, f) }; }
export function part(C, war, { f, n = 1, at = null, purse = Infinity }) { const q = bid(C, f); if (!q?.each) return no(q?.why ?? 'They buy no such parts.'); if (!near(war, f, at)) return no('Nobody of them is here to hear it.'); if (!Number.isInteger(n) || n < 1 || n > q.left) return no(`It wants ${q.left} at most.`); if (C.me.xenotech < n) return no('You do not have them.'); const cr = q.each * n; if (cr > purse) return no('It cannot pay for them now.'); C.bid = { ...offer(C), left: q.left - n }; C.me.xenotech -= n; C.me.money += cr; return { ok: true, paid: cr, left: C.bid.left }; }
// the player sees: what, how old, who was told, and a rough price at a faction that is here. Never what a faction knows by itself
export const list = (C, war, f = null) => C.hand.map((it) => ({ id: it.id, d: it.d, kind: it.kind, about: it.about, ref: it.ref, place: it.place, size: it.size, told: { ...it.told }, ...(it.part && { part: { ...it.part } }), ...(C.lies.some((q) => q.id === it.id) && { lies: C.lies.filter((q) => q.id === it.id).map(({ f: to, size, about }) => ({ to, size, about })) }), ...(f && C.fs.includes(f) && it.told[f] == null && { price: price(C, war, it, f) }) }));
