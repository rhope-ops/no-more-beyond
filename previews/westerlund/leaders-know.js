// What the leaders know about the player, what they think of it, and what that opens or closes. Pure. The truth is in C.truth, and only news() reads it: everything else reads C.news, so nobody reacts to what no witness told.
//   deed(C, war, { kind, to, for, site, size, left, hid, near, family })   the player did something. to: a faction it was done to. for: a faction in whose favour. left: false = nobody of them is left. hid: under a false name. near: [ids of leaders who stood there]
//   post(C, war)                       one day: reports that come home. open(C, f, what), stance(C, f), opinion(C, id), priceOf(C, f), bounty(C, f)
// Ways of the news, as in intel-run.js: station and probe (spot() of intel.js, the same day), a fleet of anybody at the place (its way home), survivors (their way home), pod, last message, a caught pod, sharing by the Navy and the UIC, allies, and the Spacers, who sell what they know.
import { spot, dice, hash, might } from './intel.js';
import { STYLE, HOPDAYS } from './intel-data.js';
import { NEWS, FACTION, DEEDS, GATES, CUTS, WORDS, GOOD, BAD, BOUNTY, HUNT, PROMISE, KEEP, NAMES } from './leaders-data.js';
import { heard, feels, link } from './leaders-sides.js';
import { hold, shares, hides } from './leaders-news.js';
import { rnd, clamp, sum, best, leaders, head, say, isMe, tell, source } from './leaders.js';

// ---- the truth, and who saw it
// a short name for a report: the save holds it many times. The long name throws the dice, so that no other deed can move them
const brief = (d, long) => `${d.toString(36)}.${(hash(long) % 2176782336).toString(36)}`;
export function deed(C, war, d) {
  const D = DEEDS[d.kind]; if (!D) throw new Error(`No deed "${d.kind}" in leaders-data.js.`); const name = `${d.kind}/${d.to ?? '-'}/${d.site ?? '-'}`; if (!C.today) { C.today = { d: C.day, n: {} }; for (const x of C.truth) if (x.d === C.day) { const k = `${x.kind}/${x.to ?? '-'}/${x.site ?? '-'}`; C.today.n[k] = (C.today.n[k] ?? 0) + 1; } } /* an old save */ if (C.today.d !== C.day) C.today = { d: C.day, n: {} }; const same = C.today.n[name] ?? 0, long = `${C.day}/${name}/${same}`; C.today.n[name] = same + 1; const t = { key: brief(C.day, long), d: C.day, kind: d.kind, to: d.to ?? null, for: d.for ?? null, site: d.site ?? null, size: Math.round((d.size ?? 1) * 100) / 100, left: d.left ?? true, hid: !!d.hid, near: d.near || [], family: d.family ?? null, power: Math.round(C.me.power * 100) / 100, body: C.me.body, robots: C.me.robots, sworn: C.me.sworn };
  if (Object.hasOwn(NEWS.deeds, d.kind)) { const [kind, part] = NEWS.deeds[d.kind]; hold(C, { kind, about: t.to ?? (d.kind === 'xenokill' ? 'xft' : null), ref: t.key, place: t.site, size: t.size * part, note: noteOf(t) }); } if (C.out && t.to) C.out.push(['player.deed', { to: t.to, deed: t.kind, size: t.size }]); C.truth.push(t); if (C.truth.length > KEEP.truth) C.truth.splice(0, C.truth.length - KEEP.truth); news(C, war, t, long); return t.key;
}
const second = (src) => ['bought', 'sold', 'crew', 'leak'].includes(src); // somebody else told it: it says nothing about the player's strength, and it does not go on to others. An own witness comes after it and knows more
// the same news on two ways to the same faction: only the way that is better or sooner stays
const queue = (C, m) => { if (!m.who) { const old = C.news[m.f]?.[m.note.key]; if (old && old.conf >= m.conf && !(second(old.src) && !second(m.src)) || C.mail.some((q) => q.f === m.f && q.note.key === m.note.key && q.conf >= m.conf && q.due <= m.due && second(q.src) === second(m.src))) return; } C.mail.push(m); };
const way = (war, site, f) => { const h = war.F[f] && site != null ? war.hops(site, war.F[f].home) : 0; return h ? HOPDAYS * (h - 1) + 1 : 0; };
const noteOf = (t) => ({ key: t.key, d: t.d, kind: t.kind, to: t.to, for: t.for, size: t.size, family: t.family, power: t.power, body: t.body, robots: t.robots, sworn: t.sworn, site: t.site });
// what the player did for a faction is not known there until its own people see it or the player tells it (leaders-news.js)
function news(C, war, t, long) {
  const D = DEEDS[t.kind], k = t.key, send = (f, src, conf, due, more = {}) => { if (C.fs.includes(f)) queue(C, { f, src, conf: t.hid && src !== 'told' ? conf * .3 : conf, due: C.day + due, note: noteOf(t), ...more }); };
  for (const id of t.near) if (C.L[id]) send(C.L[id].f, 'told', 1, 0, { who: id });
  if (D.open_to_all) { for (const f of C.fs) send(f, 'public', .9, way(war, t.site ?? war.F[f]?.home, f) + 1); return; }
  const foeAt = (f) => war.fleets.find((m) => m.at === t.site && m.f !== 'xft' && war.foes[f]?.has(m.f));
  if (t.to && !D.hush) { const go = way(war, t.site, t.to); if (t.left) send(t.to, 'ship', .95, go); else { if (rnd(C, long, 'relay') < (STYLE[t.to]?.relay ?? 0)) send(t.to, 'message', .55, 1); if (rnd(C, long, 'pod') < .35) { const by = foeAt(t.to); if (by && rnd(C, long, 'caught') < .35) send(by.f, 'caught', .6, way(war, t.site, by.f)); else send(t.to, 'pod', .7, 8 + go); } } }
  if (!D.seen || t.site == null) return; const r = dice(hash(`${C.seed}/${long}/eye`)), a = r() * 6.283, far = 5000 + r() * 65000, at = [Math.cos(a) * far, Math.sin(a) * far], fleet = { ships: C.me.fleet, mask: t.hid ? 'less' : null };
  (war.eyesAt?.(t.site) ?? war.eyes).forEach((e, i) => { if (e.site !== t.site) return; const q = spot(war.sites[t.site], fleet, e, at, dice(hash(`${C.seed}/${long}/eye/${i}`))); if (q) send(e.f, e.what, q.near ? q.conf : q.conf * .6, 0); });
  for (const f of new Set(war.fleets.filter((m) => m.at === t.site && m.task !== 'home' && m.f !== 'xft' && m.f !== t.to).map((m) => m.f))) send(f, 'fleet', .8, way(war, t.site, f));
}
// one day: what is due comes home. Then those who share send it on, and the Spacers sell
export function post(C, war) {
  const due = C.mail.filter((m) => m.due <= C.day); C.mail = C.mail.filter((m) => m.due > C.day); for (const m of due) arrive(C, m.only ? null : war, m);
  if (C.day % 9 === 0 && C.news.spc && !C.great?.ended?.includes('spc')) for (const f of C.fs) { if (C.great?.ended?.includes(f) || !STYLE[f].pays || war.foes.spc?.has(f)) continue; const n = Object.values(C.news.spc).filter((q) => !['party', 'sold', 'crew', 'leak'].includes(q.src) && C.day - q.d < 20 && !C.news[f][q.key]).sort((a, b) => b.size - a.size || (a.key < b.key ? -1 : 1))[0]; if (n) arrive(C, war, { f, src: 'bought', conf: n.conf * .8, note: n }); }
}
// single reports are forgotten, but not that they were there: C.book[f] counts what this faction has heard, by kind, victim, friend and family
function note(C, f, n) { if (n.size >= (n.kind === 'trade' ? .15 : .4)) { const k = [n.kind, n.to === f ? 'us' : n.to ? 'them' : '', n.for === f ? 'us' : '', n.family || ''].join('|'); C.book[f][k] = (C.book[f][k] || 0) + 1; } }
export const tally = (C, f, test) => sum(Object.entries(C.book[f] || {}), ([k, n]) => (test(...k.split('|')) ? n : 0));
// what the faction now believes about the player. A weak report says that it was somebody, not who
function learn(C, m, n) {
  if (m.conf >= .5) for (const p of C.promises) if (!p.done && p.f === m.f && p.hit == null && n.kind === (p.do || p.not) && n.d >= p.made && n.d <= p.by && (!p.to || n.to === p.to) && (!p.for || n.for === p.for) && !p.skip?.includes(n.key) && !(n.day0 && n.d <= p.made)) p.hit = n.d; // here, and not later: the news itself can be forgotten
  if (m.conf < .3) return; const { kind, to, d, power, body, robots, sworn } = n, s = C.sees[m.f]; if (!(s.d > d) && power != null) Object.assign(s, { d, power, body, robots, sworn }); /* a sold report says what was done, not how strong the player is */ if (kind === 'demi') { if (s.gave && d > s.gave.on) { delete s.gave; s.demi = C.day; } else s.demi ??= C.day; } if (kind === 'hand') { s.demi ??= C.day; s.gave = { to, d: C.day, on: d }; } if (kind === 'salvage') s.xeno = Math.max(s.xeno ?? 0, d); 
}
const pass = { ship: 1, message: 1, pod: 1, station: 1, probe: 1, trader: 1, fleet: 1, told: 1 }; // only news of one's own goes on to others
const mark = (n) => `${n.d}:${(hash(n.key) % 60466176).toString(36)}`; // a short name for a forgotten report. With it stands how sure it was: 0 it was somebody, 1 it was the player, 2 sure enough for a promise. Only a surer report of the same deed is news again
const sure = (conf) => (conf >= .5 ? 2 : conf >= .3 ? 1 : 0);
export function arrive(C, war, m) {
  if (m.conf >= .3 && C.hand.length) { const it = C.hand.find((q) => q.note && q.ref === m.note.key); if (it && !it.seen?.includes(m.f)) (it.seen ??= []).push(m.f); } /* so that it is no news for them later, also when they have forgotten it. The view does not show it */
  let had = -1; if (!C.news[m.f][m.note.key]) { const k = `${mark(m.note)}/`, i = C.past[m.f].findIndex((q) => q.startsWith(k)); if (i >= 0) { had = +C.past[m.f][i].at(-1); if (sure(m.conf) <= had) return; C.past[m.f].splice(i, 1); } } const N = C.news[m.f], n = m.note, was = N[n.key]; if (was) { const was0 = was.src; if (was.conf < .3 && m.conf >= .3) note(C, m.f, n); if (m.conf > was.conf) { was.conf = m.conf; was.src = m.src; learn(C, m, n); } else if (second(was0) && !second(m.src)) { was.src = m.src; learn(C, m, n); } /* an own witness knows more than the seller */ if (m.who) knows(C, m, was); if (second(was0) && !second(m.src)) spread(C, war, m, n); return; }
  const { key, d, kind, to, size, family, site } = n, x = N[key] = { key, d, kind, to, for: n.for, size, family, site, day0: n.day0, law: n.law, conf: Math.round(m.conf * 1000) / 1000, src: m.src, home: C.day }; for (const q in x) if (x[q] == null || x[q] === false) delete x[q]; /* a small save */ knows(C, m, x); if (m.conf >= .3 && had < 1) note(C, m.f, n); if (n.what) Object.assign(x, { side: n.side, other: n.other, what: n.what }); heard(C, m.f, x);
  learn(C, m, n);
  const l = Object.values(N); if (l.length > KEEP.news) { const w = (q) => q.size * q.conf * 2 ** ((q.d - C.day) / HALF) * (q.to === m.f || q.for === m.f || ['demi', 'hand'].includes(q.kind) ? 3 : 1), o = l.sort((a, b) => w(a) - w(b) || (a.key < b.key ? -1 : 1))[0]; /* the least important one is forgotten */ delete N[o.key]; C.past[m.f] = C.past[m.f].filter((q) => C.day - parseInt(q, 10) < 45); if (C.day - o.d < 45) C.past[m.f].push(`${mark(o)}/${sure(o.conf)}`); for (const L of leaders(C, m.f)) delete L.knows[o.key]; }
  spread(C, war, m, n);
}
function spread(C, war, m, n) {
  if (!pass[m.src] || !war) return; if (STYLE[m.f].shares) for (const g of C.fs) if (g !== m.f && !C.great?.ended?.includes(g) && !war.foes[m.f]?.has(g) && !hides(C, m.f, g, n)) queue(C, { f: g, src: 'shared', conf: m.conf * .9, due: C.day + 1, note: { ...n } });
  for (const g of C.fs) if (g !== m.f && !C.great?.ended?.includes(g) && C.ties[pair(m.f, g)]?.kind === 'alliance' && shares(C, m.f, g, n)) queue(C, { f: g, src: 'ally', conf: m.conf * .9, due: C.day + 2, note: { ...n } });
}
export const pair = (a, b) => [a, b].sort().join('|');
// when each leader of that faction hears it. L.knows holds only what differs from the day it came home (-1: never), so a new leader has read all files of the house.
// The other families hear it later than the one that was there; a board hears no small things; the Emperor hears what the court lets through
function knows(C, m, n) {
  const F = FACTION[m.f], put = (L, d) => { const was = L.knows[n.key] ?? (n.home === C.day && !(n.key in L.knows) ? Infinity : n.home); if (was === -1 || d < was) { if (d === n.home) delete L.knows[n.key]; else L.knows[n.key] = d; } }; for (const L of leaders(C, m.f)) { if (L.id === m.who) { put(L, C.day); continue; } if (m.who && m.src === 'told') { put(L, C.day + 3); continue; } if (F.least && n.size < F.least) { L.knows[n.key] ??= -1; continue; } let lag = F.lag?.[L.seat] ?? 0; if (F.lag?.other && !(m.f === 'spc' ? !n.family || L.family === n.family : L.id === liaison(C)?.id)) lag = F.lag.other; put(L, C.day + lag); }
}
// news that needs no witness, because the one who hears it was a party to it: a promise that was kept or broken
link.told = (C, f, kind, size, key, more) => direct(C, f, kind, size, key, null, more);
export function direct(C, f, kind, size, key, who = null, more = {}) { const n = { key: brief(C.day, `${C.day}/${kind}/${f}/${key}`), d: C.day, kind, to: f, for: null, size, family: C.L[who]?.family ?? null, power: C.sees[f].power, body: C.sees[f].body, robots: C.sees[f].robots, sworn: C.sees[f].sworn, site: null, ...more }; arrive(C, null, { f, src: 'party', conf: 1, note: n, who: who || undefined }); }
export const liaison = (C) => best(leaders(C, 'jsn').filter((L) => !isMe(L)), (L) => L.since + (L.id === C.liaison ? 1e6 : 0) - L.n * .1); // the youngest member of the Council gets the player

// ---- the opinion of one leader, with its reasons
const HALF = 150; // days after which a deed counts half. A leader with much sense of law or kin forgets more slowly
const gave = (C, f) => HUNT.ends && C.sees[f].gave;
export function hates(C, f) { return C.sees[f].demi != null && !gave(C, f); }
export function worth(L, n, k) { // what one known deed is worth to this leader. k: how many of the same kind came before it, because repeating brings less
  if (n.what) return 22 * feels(L, n) * n.size / (1 + .22 * k); const D = DEEDS[n.kind], f = L.f, fam = L.family && n.family && n.family !== L.family ? .35 : 1; let v = 0; if (n.to === f) v += D.to * 1.25 * fam; else if (n.to) v += D.to * clamp(L.toward[n.to] ?? 0, -1, 1) * .6; if (n.for === f) v += .5 * fam; else if (n.for) v += .3 * (L.toward[n.for] ?? 0);
  for (const a in L.values) if (D[a]) v += D[a] * L.values[a] * .55; return v * (f === 'asi' ? 8 : 20 * (FACTION[f].zeal || 1)) * Math.min(2.5, n.size) * n.conf / (1 + .22 * k);
}
// all news of a faction in order, as [name, news]. One list does for all its leaders
const files = (C, f) => { const N = C.news[f], o = []; for (const k in N) if (N[k].conf >= .3) o.push([k, N[k]]); /* a weaker report says that it was somebody, not who */ return o.sort(([, a], [, b]) => a.d - b.d || (a.key < b.key ? -1 : 1)); };
export function memory(C, L, all = files(C, L.f)) { const o = []; for (const [k, n] of all) { const d = L.knows[k] ?? n.home; if (d !== -1 && d <= C.day) o.push(n); } return o; }
// frozen(C, fn): nothing in fn changes C, so each opinion and each stance is worked out one time, however often somebody asks. For view() and for other code that only reads
let still = null; export function frozen(C, fn) { const was = still; still = was?.C === C ? was : { C, minds: new Map(), stances: new Map(), files: new Map() }; try { return fn(); } finally { still = was; } }
const once = (C, box, key, fn) => { if (still?.C !== C) return fn(); const m = still[box]; let v = m.get(key); if (v === undefined) m.set(key, v = fn()); return v; };
// power that they know of, against their own: respect, fear and envy, each 0 to 1
export function feelings(C, L, base = null) { const F = FACTION[L.f], p = clamp((C.sees[L.f].power || 0) / (C.might?.[L.f] || 8), 0, 1.3), [r, f, e] = F.feels[(base ?? 0) > 10 || C.me.of === L.f || C.sees[L.f].sworn === L.f ? 'friend' : 'other']; return { respect: p * r * (1 + .4 * L.values.might), fear: p * f * (1 - .4 * L.values.might), envy: p * e * (1 + .5 * L.values.profit) }; }
export const opinion = (C, id) => { const L = typeof id === 'string' ? C.L[id] : id; return once(C, 'minds', L, () => mind(C, L)); };
// all: the news of its faction, when the caller has it. bare: without the reasons, for those who only want the number
function mind(C, L, all, bare = false) {
  const f = L.f, F = FACTION[f], why = [], add = (v, text, key) => { if (!bare && Math.abs(v) >= .5) why.push({ v: Math.round(v * 10) / 10, text, key }); return v; }; if (isMe(L)) return { value: 100, why, respect: 0, fear: 0, envy: 0 };
  let v = add(F.start + L.nature + 10 * ((C.start[f] || 0) + (C.start[`${f}/${(L.family || L.seat).toLowerCase()}`] || 0)), 'First impression'); const s = C.sees[f], ours = C.me.of === f && (!s.sworn || s.sworn === f), of = ours ? f : s.sworn; if (ours) v += add(22, 'One of ours'); if (of && of !== f && s.d != null) v += add((L.toward[of] ?? 0) * 22, `Serves ${of}`);
  const M = memory(C, L, all), sold = M.findLast((m) => m.kind === 'betray' && m.to === f)?.d ?? -1, both = new Set(M.filter((m) => m.what === 'back').map((m) => m.side)).size > 1, n = {}, half = HALF * (1 + .6 * Math.max(0, L.values.law, L.values.kin)); for (const m of M) { const g = `${m.kind}|${m.to}`, k = m.what ? 0 : n[g] = (n[g] ?? -1) + 1, old = C.day - m.d, bad = L.pardon != null && m.d <= L.pardon && BAD.includes(m.kind) || m.law && L.settled != null && m.d <= L.settled /* only what the law held against them, never a deed of war */ ? .2 : 1, w = (both && m.what === 'back' ? Math.min(worth(L, m, k), -.5 * worth(L, m, k)) : worth(L, m, k)) /* who pays two sides has no friend */ * (m.d <= sold && !BAD.includes(m.kind) ? .3 : 1); /* after a betrayal the old deeds look like a trick */ v += add(w * 2 ** (-old / half) * bad, m.kind, m.key); }
  if (F.values.machine < -.4 && s.robots) v += add(12 * L.values.machine, 'Uses robots'); if (s.body === 'tissue' && f !== 'mma') v += add(f === 'uic' ? -10 : -70, 'Belongs to the Reach'); if (f === 'mma' && s.body && s.body !== 'tissue') v += add(-15, 'Still in the old flesh'); if (f === 'cng' && s.body === 'body') v += add(12, 'One of us');
  const x = feelings(C, L, v); v += add(x.respect * 26, 'Respect for power') + add(-x.fear * 26, 'Fear of power') + add(-x.envy * 24, 'Envy of power'); if (C.harm[f]) v += add(-C.harm[f], 'A rival speaks against the player'); if (hates(C, f)) v += add(-HUNT.hate, 'Has a thing of the Demiurges');
  if (f === 'asi') { const S = C.sees.asi; v += add(((S.power || 0) > (C.might?.asi || 8) ? 45 : 0) + (S.xeno > C.day - 60 ? 40 : 0) /* its way to think: use, not thanks */, 'You are useful'); }
  return { value: Math.round(100 * Math.tanh(v / 75) * 10) / 10, why: why.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), ...x };
}
// ---- the stance of a faction: the opinions of its leaders by its form of rule
export const word = (f, v) => { const c = FACTION[f].cuts || CUTS; let i = 0; while (i < 4 && v >= c[i]) i++; return WORDS[i]; };
export const stance = (C, f, { family = null } = {}) => once(C, 'stances', `${f}/${family}`, () => stands(C, f, family));
function stands(C, f, family) {
  const all = files(C, f);
  const l = say(C, f).filter(([L]) => !isMe(L)).map(([L, w]) => [L, w, (still?.C === C && still.minds.get(L) || mind(C, L, all, true)).value]); if (!l.length) return { value: C.office?.f === f ? 100 : 0, word: 'neutral', low: 0, high: 0 }; const votes = sum(l, (x) => x[1]) || 1, mean = sum(l, (x) => x[1] * x[2]) / votes, low = Math.min(...l.map((x) => x[2])), high = Math.max(...l.map((x) => x[2])); let v = mean;
  if (family) { const h = l.find((x) => x[0].family === family); v = h ? h[2] : mean; } else if (FACTION[f].rule === 'all') v = mean - .4 * (mean - low); return { value: Math.round(v * 10) / 10, word: word(f, v), low, high };
}
// one closes or opens a thing. by: the leader who decides
export function open(C, f, what) {
  if (what === 'bounty') { const b = bounty(C, f); return { ok: !!b, why: b ? `A price of ${b.sum} cr` : 'No price', by: b?.by ?? null }; } const F = FACTION[f], at = F && what in F.gates ? F.gates[what] : GATES[what]; if (!F) return { ok: false, why: 'Nobody can speak with them.', by: null }; if (!C.news[f]) return { ok: false, why: 'They are not in this system.', by: null }; if (at === undefined) throw new Error(`No gate "${what}".`);
  const fam = F.families && Object.keys(F.families).find((k) => F.families[k][1] === what), by = (fam ? leaders(C, f).find((L) => L.family === fam) : null) || head(C, f), no = (why) => ({ ok: false, why, by: by?.id ?? null }), yes = (why) => ({ ok: true, why, by: by?.id ?? null }); if (C.office?.f === f) return yes('You decide.');
  if (at === null) return no('This faction does not do that.'); if (F.need?.[what] && C.me.body !== F.need[what]) return no('Not for your kind of body.'); if (hates(C, f)) return no('You have a thing of the Demiurges.'); const g = C.grants[`${f}|${what}`]; if (g?.until > C.day) return yes('A leader gave you leave.');
  if (f === 'spc' && what !== 'protection') { const l = fam ? [stance(C, f, { family: fam }).value * .75 + stance(C, f).value * .25] : leaders(C, f).filter((L) => !isMe(L)).map((L) => opinion(C, L).value), v = Math.max(...l); return v >= at ? yes('A family likes you.') : no('No family that decides this likes you enough.'); } const v = stance(C, f).value; return v >= at ? yes(`They think well enough of you (${v}).`) : no(`They do not think well enough of you (${v}, it needs ${at}).`);
}
export const stand = (C, f) => stance(C, f).value / 100;
export const priceOf = (C, f) => { const v = stance(C, f).value; return Math.round((v >= 0 ? 1 - .15 * v / 100 : 1 - .4 * v / 100) * 1000) / 1000; };
// the law of the pirates session owns the price on the player: source.wanted(f) -> { sum } | null. This is the stand-in
export function bounty(C, f) { if (source.wanted) { const w = source.wanted(f); return w && { ...w, by: head(C, f)?.id ?? null }; } const s = stance(C, f), guilty = Object.values(C.news[f] || {}).some((n) => BAD.includes(n.kind) && n.to === f && n.conf >= .3); return guilty && s.value < BOUNTY.from && !['uic', 'cng'].includes(f) ? { sum: Math.round((BOUNTY.from - s.value) * BOUNTY.per / 100 + 1) * 100 * 5, by: head(C, f)?.id ?? null } : null; }
// for the mood of a crew: how a deed fits the values of a faction, -1 to 1
export const fits = (C, f, kind) => { const D = DEEDS[kind], V = FACTION[f].values; return clamp(sum(Object.keys(V), (a) => (D[a] || 0) * V[a]) * 1.2, -1, 1); };
export const known = (C, f, test, least = .3) => Object.values(C.news[f] || {}).filter((n) => n.conf >= least && test(n));
export const good = (C, f, family = null) => { const mine = (k, to, us, fam) => (to === 'us' || us === 'us') && (!family || !fam || fam === family); return tally(C, f, (k, ...o) => k !== 'trade' && GOOD.includes(k) && mine(k, ...o)) + Math.floor(tally(C, f, (k, ...o) => k === 'trade' && o[0] === 'us' && mine(k, ...o)) / 3); };
// how strong each faction is, in large Union ships, by its own count
export function count(C, war) { C.might = {}; for (const f of C.fs) C.might[f] = Math.max(1.5, sum(war.fleets.filter((m) => m.f === f), (m) => sum(m.ships, (s) => might(f, s)))); }

// ---- promises. do: a deed that the player owes, not: a deed that the player will not do. The leader learns of a broken "not" only when the news comes home
// null: not a promise that anybody would take
export function promise(C, id, p) { const L = C.L[id], days = Math.round(p.days ?? 60), open = C.promises.filter((x) => !x.done && x.f === L.f); if (!!p.do === !!p.not || (p.do ? !PROMISE.do.includes(p.do) : !PROMISE.not.includes(p.not)) || [p.to, p.for].some((g) => g != null && !C.fs.includes(g)) || !(days >= PROMISE.days[0] && days <= PROMISE.days[1]) || open.length >= PROMISE.open || open.some((x) => x.who === id || x.do === (p.do || null) && x.not === (p.not || null))) return null; const q = { id: `${C.day}-${id}-${C.promises.length}`, who: id, f: L.f, made: C.day, by: C.day + days, do: p.do || null, not: p.not || null, to: p.to ?? null, for: p.for ?? null, done: null, hit: null }, old = C.truth.filter((t) => t.d === C.day && t.kind === (p.do || p.not)).map((t) => t.key); if (old.length) q.skip = old; /* what was done before the word was given */ C.promises.push(q); return q; }
export function oaths(C) {
  for (const f in C.debts) if (C.day > C.debts[f].by) { direct(C, f, 'broke', 1.6, 'debt', C.L[C.debts[f].who] ? C.debts[f].who : null); tell(C, f, 'broke', 'A loan is not paid back.'); delete C.debts[f]; } for (const f in C.tolls) if (C.day > C.tolls[f].by) { direct(C, f, 'broke', 1.6, 'toll', C.L[C.tolls[f].who] ? C.tolls[f].who : null); tell(C, f, 'broke', 'A debt at their gates is not paid.'); delete C.tolls[f]; } C.promises = C.promises.filter((p) => !p.done || C.day - p.by < KEEP.promises); if (C.promises.length > KEEP.oaths) { const done = C.promises.filter((p) => p.done); C.promises = C.promises.filter((p) => !p.done || done.indexOf(p) >= done.length - KEEP.oaths); }
  for (const p of C.promises) { if (p.done) continue; const hit = p.hit != null, end = (done) => { p.done = done; direct(C, p.f, done, done === 'broke' ? 1.4 : PROMISE.worth[p.do ? 'do' : 'not'], p.id, C.L[p.who] ? p.who : null); tell(C, p.f, done, done === 'kept' ? 'A promise is kept.' : 'A promise is broken.', p.who); };
    if (p.do) { if (hit) end('kept'); else if (C.day > p.by + PROMISE.grace) end('broke'); } else if (hit) end('broke'); else if (C.day > p.by + PROMISE.grace) end('kept'); }
}
export const trust = (C, L) => clamp(1 - PROMISE.trust * memory(C, L).filter((n) => n.kind === 'broke').length, 0, 1);
// facts from a session that has its own witnesses (rescue, law). Take this or deed(), never both for one thing. The names are in NAMES
//   rescue: { do, of, who: number of people, day, site, seen: [factions], to }     law: { f, who: 'player', crime, grave, victim, site, day, known, sure }
export function report(C, war, e) {
  const crime = e.crime != null; if (crime && e.who !== 'player') return null; const kind = NAMES[e.do ?? e.crime] ?? (DEEDS[e.do ?? e.crime] ? e.do ?? e.crime : NAMES.other), of = crime ? e.victim ?? null : e.of ?? null, size = crime ? .4 + 1.6 * clamp(Number.isFinite(e.grave) ? e.grave : .5, 0, 1) : clamp(.6 + Math.log10(Math.max(1, Number.isFinite(e.who) ? e.who : 1)) * .7, .4, 2.5), to = C.news[of] ? of : null, seen = crime ? [e.f] : e.seen; if (!seen) return deed(C, war, { kind, to, site: e.site, size });
  const fine = (v, or) => (Number.isFinite(v) ? v : or), d = Math.min(C.day, fine(e.day, C.day)), note = { day0: true, key: brief(d, `r/${d}/${kind}/${to ?? '-'}/${e.site ?? '-'}/${e.do ?? e.crime}`), d, kind, to, for: e.to ?? null, size, family: null, power: C.me.power, body: C.me.body, robots: C.me.robots, sworn: C.me.sworn, site: e.site ?? null, ...(crime && { law: true }) }; for (const f of seen) if (C.news[f]) queue(C, { f, src: 'report', conf: Number.isFinite(e.sure) ? clamp(e.sure, 0, 1) : .9, due: Math.max(C.day, fine(e.known, d)), only: true, note }); return note.key;
}
