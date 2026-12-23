// What the leaders know about the player, what they think of it, and what that opens or closes. Pure. The truth is in C.truth, and only news() reads it: everything else reads C.news, so nobody reacts to what no witness told.
//   deed(C, war, { kind, to, for, site, size, left, hid, near, family })   the player did something. to: a faction it was done to. for: a faction in whose favour. left: false = nobody of them is left. hid: under a false name. near: [ids of leaders who stood there]
//   post(C, war)                       one day: reports that come home. open(C, f, what), stance(C, f), opinion(C, id), priceOf(C, f), bounty(C, f)
// Ways of the news, as in intel-run.js: station and probe (spot() of intel.js, the same day), a fleet of anybody at the place (its way home), survivors (their way home), pod, last message, a caught pod, sharing by the Navy and the UIC, allies, and the Spacers, who sell what they know.
import { spot, dice, hash, might } from './intel.js';
import { STYLE, HOPDAYS } from './intel-data.js';
import { FACTION, DEEDS, GATES, CUTS, WORDS, GOOD, BAD, BOUNTY, HUNT, PROMISE } from './leaders-data.js';
import { rnd, clamp, sum, best, leaders, head, say, isMe, tell, relation } from './leaders.js';

// ---- the truth, and who saw it
export function deed(C, war, d) {
  const D = DEEDS[d.kind]; if (!D) throw new Error(`No deed "${d.kind}" in leaders-data.js.`); const same = C.truth.filter((x) => x.d === C.day && x.kind === d.kind && x.to === (d.to ?? null) && x.site === (d.site ?? null)).length, t = { key: `${C.day}/${d.kind}/${d.to ?? '-'}/${d.site ?? '-'}/${same}`, d: C.day, kind: d.kind, to: d.to ?? null, for: d.for ?? null, site: d.site ?? null, size: d.size ?? 1, left: d.left ?? true, hid: !!d.hid, near: d.near || [], family: d.family ?? null, power: C.me.power, body: C.me.body, robots: C.me.robots, sworn: C.me.sworn };
  if (d.kind === 'discover') C.me.found = (C.me.found || 0) + 1; C.truth.push(t); if (C.truth.length > 2000) C.truth.splice(0, 500); news(C, war, t); return t.key;
}
const way = (war, site, f) => { const h = war.F[f] && site != null ? war.hops(site, war.F[f].home) : 0; return h ? HOPDAYS * (h - 1) + 1 : 0; };
function news(C, war, t) {
  const D = DEEDS[t.kind], k = t.key, send = (f, src, conf, due, more = {}) => { if (C.fs.includes(f)) C.mail.push({ f, src, conf: t.hid && src !== 'told' ? conf * .3 : conf, due: C.day + due, note: { key: k, d: t.d, kind: t.kind, to: t.to, for: t.for, size: t.size, family: t.family, power: t.power, body: t.body, robots: t.robots, sworn: t.sworn, site: t.site }, ...more }); };
  for (const id of t.near) if (C.L[id]) send(C.L[id].f, 'told', 1, 0, { who: id });
  if (D.open_to_all) { for (const f of C.fs) send(f, 'public', .9, way(war, t.site ?? war.F[f]?.home, f) + 1); return; }
  const foeAt = (f) => war.fleets.find((m) => m.at === t.site && m.f !== 'xft' && war.foes[f]?.has(m.f));
  if (t.to && !D.hush) { const go = way(war, t.site, t.to); if (t.left) send(t.to, 'ship', .95, go); else { if (rnd(C, k, 'relay') < (STYLE[t.to]?.relay ?? 0)) send(t.to, 'message', .55, 1); if (rnd(C, k, 'pod') < .35) { const by = foeAt(t.to); if (by && rnd(C, k, 'caught') < .35) send(by.f, 'caught', .6, way(war, t.site, by.f)); else send(t.to, 'pod', .7, 8 + go); } } }
  if (t.for && t.for !== t.to) send(t.for, 'ship', .9, way(war, t.site, t.for)); // the player reports what was done for them
  if (!D.seen || t.site == null) return; const r = dice(hash(`${C.seed}/${k}/eye`)), a = r() * 6.283, far = 5000 + r() * 65000, at = [Math.cos(a) * far, Math.sin(a) * far], fleet = { ships: C.me.fleet, mask: t.hid ? 'less' : null };
  war.eyes.forEach((e, i) => { if (e.site !== t.site) return; const q = spot(war.sites[t.site], fleet, e, at, dice(hash(`${C.seed}/${k}/eye/${i}`))); if (q) send(e.f, e.what === 'station' ? 'station' : 'probe', q.near ? q.conf : q.conf * .6, 0); });
  for (const f of new Set(war.fleets.filter((m) => m.at === t.site && m.task !== 'home' && m.f !== 'xft' && m.f !== t.to).map((m) => m.f))) send(f, 'fleet', .8, way(war, t.site, f));
}
// one day: what is due comes home. Then those who share send it on, and the Spacers sell
export function post(C, war) {
  const due = C.mail.filter((m) => m.due <= C.day); C.mail = C.mail.filter((m) => m.due > C.day); for (const m of due) arrive(C, war, m);
  if (C.day % 9 === 0 && C.news.spc) for (const f of C.fs) { if (!STYLE[f].pays || war.foes.spc?.has(f)) continue; const n = Object.values(C.news.spc).filter((q) => q.kind !== 'kept' && q.kind !== 'broke' && C.day - q.d < 20 && !C.news[f][q.key]).sort((a, b) => b.size - a.size || (a.key < b.key ? -1 : 1))[0]; if (n) arrive(C, war, { f, src: 'bought', conf: n.conf * .8, note: n }); }
}
// what the faction now believes about the player. A weak report says that it was somebody, not who
function learn(C, m, n) {
  if (m.conf < .3) return; const { kind, to, d, power, body, robots, sworn } = n, s = C.sees[m.f]; if (!(s.d > d)) Object.assign(s, { d, power, body, robots, sworn }); if (kind === 'demi') { if (s.gave && d > s.gave.on) { delete s.gave; s.demi = C.day; } else s.demi ??= C.day; } if (kind === 'hand') { s.demi ??= C.day; s.gave = { to, d: C.day, on: d }; } if (kind === 'salvage') s.xeno = Math.max(s.xeno ?? 0, d); 
}
const pass = { ship: 1, message: 1, pod: 1, station: 1, probe: 1, fleet: 1, told: 1 }; // only news of one's own goes on to others
function arrive(C, war, m) {
  const N = C.news[m.f], n = m.note, was = N[n.key]; if (was) { if (m.conf > was.conf) { was.conf = m.conf; was.src = m.src; learn(C, m, n); } if (m.who) knows(C, m, was); return; }
  const { key, d, kind, to, size, family, power, body, robots, sworn, site } = n, x = N[key] = { key, d, kind, to, for: n.for, size, family, power, body, robots, sworn, site, conf: m.conf, src: m.src, home: C.day }; knows(C, m, x);
  learn(C, m, n);
  const l = Object.values(N); if (l.length > 120) { const o = l.sort((a, b) => a.d - b.d || (a.key < b.key ? -1 : 1))[0]; delete N[o.key]; for (const L of leaders(C, m.f)) delete L.knows[o.key]; }
  if (!pass[m.src] || !war) return; if (STYLE[m.f].shares) for (const g of C.fs) if (g !== m.f && !war.foes[m.f]?.has(g)) C.mail.push({ f: g, src: 'shared', conf: m.conf * .9, due: C.day + 1, note: { ...n } });
  for (const g of C.fs) if (g !== m.f && C.ties[pair(m.f, g)]?.kind === 'alliance') C.mail.push({ f: g, src: 'ally', conf: m.conf * .9, due: C.day + 2, note: { ...n } });
}
export const pair = (a, b) => [a, b].sort().join('|');
// when each leader of that faction hears it. The other families hear it later than the one that was there; a board hears no small things; the Emperor hears what the court lets through
function knows(C, m, n) {
  const F = FACTION[m.f]; for (const L of leaders(C, m.f)) { if (L.id === m.who) { L.knows[n.key] = C.day; continue; } if (m.who && L.knows[n.key] == null && m.src === 'told') { L.knows[n.key] = C.day + 3; continue; } if (F.least && n.size < F.least) continue; let lag = F.lag?.[L.seat] ?? 0; if (F.lag?.other && !(m.f === 'spc' ? !n.family || L.family === n.family : L.id === liaison(C)?.id)) lag = F.lag.other; L.knows[n.key] = Math.min(L.knows[n.key] ?? Infinity, C.day + lag); }
}
// a new leader reads the files of the house on the first day
export function brief(C) { for (const L of Object.values(C.L)) if (!L.read) { L.read = true; if (!C.news[L.f]) continue; for (const k in C.news[L.f]) L.knows[k] ??= C.day; } }
// news that needs no witness, because the one who hears it was a party to it: a promise that was kept or broken
export function direct(C, f, kind, size, key, who = null) { const n = { key: `${C.day}/${kind}/${f}/${key}`, d: C.day, kind, to: f, for: null, size, family: C.L[who]?.family ?? null, power: C.sees[f].power, body: C.sees[f].body, robots: C.sees[f].robots, sworn: C.sees[f].sworn, site: null }; arrive(C, null, { f, src: 'party', conf: 1, note: n, who: who || undefined }); }
export const liaison = (C) => best(leaders(C, 'jsn').filter((L) => !isMe(L)), (L) => L.since + (L.id === C.liaison ? 1e6 : 0) - L.n * .1); // the youngest member of the Council gets the player

// ---- the opinion of one leader, with its reasons
const HALF = 150; // days after which a deed counts half. A leader with much sense of law or kin forgets more slowly
const gave = (C, f) => HUNT.ends && C.sees[f].gave;
export function hates(C, f) { return C.sees[f].demi != null && !gave(C, f); }
export function worth(L, n, k) { // what one known deed is worth to this leader. k: how many of the same kind came before it, because repeating brings less
  const D = DEEDS[n.kind], f = L.f, fam = L.family && n.family && n.family !== L.family ? .35 : 1; let v = 0; if (n.to === f) v += D.to * 1.25 * fam; else if (n.to) v += D.to * clamp(L.toward[n.to] ?? 0, -1, 1) * .6; if (n.for === f) v += .5 * fam; else if (n.for) v += .3 * (L.toward[n.for] ?? 0);
  for (const a in L.values) if (D[a]) v += D[a] * L.values[a] * .55; return v * (f === 'asi' ? 8 : 20) * Math.min(2.5, n.size) * n.conf / (1 + .22 * k);
}
export function memory(C, L) { const N = C.news[L.f], o = []; for (const k in L.knows) if (L.knows[k] <= C.day && N[k]) o.push(N[k]); return o.sort((a, b) => a.d - b.d || (a.key < b.key ? -1 : 1)); }
// power that they know of, against their own: respect, fear and envy, each 0 to 1
export function feelings(C, L, base = null) { const F = FACTION[L.f], p = clamp((C.sees[L.f].power || 0) / (C.might?.[L.f] || 8), 0, 1.3), [r, f, e] = F.feels[(base ?? 0) > 10 || C.me.sworn === L.f ? 'friend' : 'other']; return { respect: p * r * (1 + .4 * L.values.might), fear: p * f * (1 - .4 * L.values.might), envy: p * e * (1 + .5 * L.values.profit) }; }
export function opinion(C, id) {
  const L = typeof id === 'string' ? C.L[id] : id, f = L.f, F = FACTION[f], why = [], add = (v, text, key) => { if (Math.abs(v) >= .5) why.push({ v: Math.round(v * 10) / 10, text, key }); return v; }; if (isMe(L)) return { value: 100, why, respect: 0, fear: 0, envy: 0 };
  let v = add(F.start + L.nature, 'First impression'); const s = C.sees[f], of = C.me.of === f ? f : s.sworn; if (C.me.of === f) v += add(22, 'One of ours'); if (of && of !== f && s.d != null) v += add((L.toward[of] ?? 0) * 22, `Serves ${of}`);
  const M = memory(C, L), sold = M.findLast((m) => m.kind === 'betray' && m.to === f)?.d ?? -1, n = {}, half = HALF * (1 + .6 * Math.max(0, L.values.law, L.values.kin)); for (const m of M) { const g = `${m.kind}|${m.to}`, k = n[g] = (n[g] ?? -1) + 1, old = C.day - m.d, bad = L.pardon != null && m.d <= L.pardon && BAD.includes(m.kind) ? .2 : 1, w = worth(L, m, k) * (m.d <= sold && !BAD.includes(m.kind) ? .3 : 1); /* after a betrayal the old deeds look like a trick */ v += add(w * 2 ** (-old / half) * bad, m.kind, m.key); }
  if (F.values.machine < -.4 && s.robots) v += add(12 * L.values.machine, 'Uses robots'); if (s.body === 'tissue' && f !== 'mma') v += add(f === 'uic' ? -10 : -70, 'Belongs to the Reach'); if (f === 'mma' && s.body && s.body !== 'tissue') v += add(-15, 'Still in the old flesh'); if (f === 'cng' && s.body === 'body') v += add(12, 'One of us');
  const x = feelings(C, L, v); v += add(x.respect * 26, 'Respect for power') + add(-x.fear * 26, 'Fear of power') + add(-x.envy * 24, 'Envy of power'); if (C.harm[f]) v += add(-C.harm[f], 'A rival speaks against the player'); if (L.owes) v += add(L.owes, 'Has reason to be grateful'); if (hates(C, f)) v += add(-HUNT.hate, 'Has a thing of the Demiurges');
  if (f === 'asi') { const S = C.sees.asi; v += add(((S.power || 0) > (C.might?.asi || 8) ? 45 : 0) + (S.xeno > C.day - 60 ? 40 : 0) /* its way to think: use, not thanks */, 'You are useful'); }
  return { value: Math.round(100 * Math.tanh(v / 75) * 10) / 10, why: why.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), ...x };
}
// ---- the stance of a faction: the opinions of its leaders by its form of rule
export const word = (f, v) => { const c = FACTION[f].cuts || CUTS; let i = 0; while (i < 4 && v >= c[i]) i++; return WORDS[i]; };
export function stance(C, f, { family = null } = {}) {
  const l = say(C, f).filter(([L]) => !isMe(L)).map(([L, w]) => [L, w, opinion(C, L).value]); if (!l.length) return { value: C.office?.f === f ? 100 : 0, word: 'neutral', low: 0, high: 0 }; const all = sum(l, (x) => x[1]) || 1, mean = sum(l, (x) => x[1] * x[2]) / all, low = Math.min(...l.map((x) => x[2])), high = Math.max(...l.map((x) => x[2])); let v = mean;
  if (family) { const h = l.find((x) => x[0].family === family); v = h ? h[2] : mean; } else if (FACTION[f].rule === 'all') v = mean - .4 * (mean - low); return { value: Math.round(v * 10) / 10, word: word(f, v), low, high };
}
// one closes or opens a thing. by: the leader who decides
export function open(C, f, what) {
  if (what === 'bounty') { const b = bounty(C, f); return { ok: !!b, why: b ? `A price of ${b.sum} cr` : 'No price', by: b?.by ?? null }; } const F = FACTION[f], at = F && what in F.gates ? F.gates[what] : GATES[what]; if (!F) return { ok: false, why: 'Nobody can speak with them.', by: null }; if (at === undefined) throw new Error(`No gate "${what}".`);
  const fam = F.families && Object.keys(F.families).find((k) => F.families[k][1] === what), by = (fam ? leaders(C, f).find((L) => L.family === fam) : null) || head(C, f), no = (why) => ({ ok: false, why, by: by?.id ?? null }), yes = (why) => ({ ok: true, why, by: by?.id ?? null }); if (C.office?.f === f) return yes('You decide.');
  if (at === null) return no('This faction does not do that.'); if (F.need?.[what] && C.me.body !== F.need[what]) return no('Not for your kind of body.'); if (hates(C, f)) return no('You have a thing of the Demiurges.'); const g = C.grants[`${f}|${what}`]; if (g?.until > C.day) return yes('A leader gave you leave.');
  if (f === 'spc' && what !== 'protection') { const l = fam ? [stance(C, f, { family: fam }).value * .75 + stance(C, f).value * .25] : leaders(C, f).filter((L) => !isMe(L)).map((L) => opinion(C, L).value), v = Math.max(...l); return v >= at ? yes('A family likes you.') : no('No family that decides this likes you enough.'); } const v = stance(C, f).value; return v >= at ? yes(`They think well enough of you (${v}).`) : no(`They do not think well enough of you (${v}, it needs ${at}).`);
}
export const priceOf = (C, f) => { const v = stance(C, f).value; return Math.round((v >= 0 ? 1 - .15 * v / 100 : 1 - .4 * v / 100) * 1000) / 1000; };
export function bounty(C, f) { const s = stance(C, f), guilty = Object.values(C.news[f] || {}).some((n) => BAD.includes(n.kind) && n.to === f && n.conf >= .3); return guilty && s.value < BOUNTY.from && !['uic', 'cng'].includes(f) ? { sum: Math.round((BOUNTY.from - s.value) * BOUNTY.per / 100 + 1) * 100 * 5, by: head(C, f)?.id ?? null } : null; }
// for the mood of a crew: how a deed fits the values of a faction, -1 to 1
export const fits = (C, f, kind) => { const D = DEEDS[kind], V = FACTION[f].values; return clamp(sum(Object.keys(V), (a) => (D[a] || 0) * V[a]) * 1.2, -1, 1); };
export const known = (C, f, test, least = .3) => Object.values(C.news[f] || {}).filter((n) => n.conf >= least && test(n));
export const good = (C, f, family = null) => known(C, f, (n) => GOOD.includes(n.kind) && (n.to === f || n.for === f) && n.kind !== 'trade' && (!family || !n.family || n.family === family)).length + Math.floor(known(C, f, (n) => n.kind === 'trade' && n.to === f && (!family || !n.family || n.family === family)).length / 3);
// how strong each faction is, in large Union ships, by its own count
export function count(C, war) { C.might = {}; for (const f of C.fs) C.might[f] = Math.max(1.5, sum(war.fleets.filter((m) => m.f === f), (m) => sum(m.ships, (s) => might(f, s)))); }

// ---- promises. do: a deed that the player owes, not: a deed that the player will not do. The leader learns of a broken "not" only when the news comes home
export function promise(C, id, p) { const L = C.L[id], q = { id: `${C.day}-${id}-${C.promises.length}`, who: id, f: L.f, made: C.day, by: C.day + (p.days ?? 60), do: p.do || null, not: p.not || null, to: p.to ?? null, for: p.for ?? null, done: null }; C.promises.push(q); return q; }
export function oaths(C) {
  for (const p of C.promises) { if (p.done) continue; const hit = Object.values(C.news[p.f]).find((n) => n.kind === (p.do || p.not) && n.d >= p.made && n.d <= p.by && (!p.to || n.to === p.to) && (!p.for || n.for === p.for) && n.conf >= .5), end = (done) => { p.done = done; direct(C, p.f, done, 1.4, p.id, C.L[p.who] ? p.who : null); tell(C, p.f, done, done === 'kept' ? 'A promise is kept.' : 'A promise is broken.', p.who); };
    if (p.do) { if (hit) end('kept'); else if (C.day > p.by + PROMISE.grace) end('broke'); } else if (hit) end('broke'); else if (C.day > p.by + PROMISE.grace) end('kept'); }
}
export const trust = (C, L) => clamp(1 - PROMISE.trust * memory(C, L).filter((n) => n.kind === 'broke').length, 0, 1);
export { relation };
