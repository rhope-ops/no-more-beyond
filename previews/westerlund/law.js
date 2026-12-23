// Crime and law: who saw it, whose law it breaks, the case, the price, the sentence, the pardon. Pure. It never gets the truth: only tell() reads a deed, and all it makes is reports. Tests: law.test.mjs
//   const L = newLaw(seed)                plain data, a run saves it as JSON
//   tell(L, W, deed)                      deed: { id, crime, look, name, victim, site, worth, left }. look: what an eye sees, the hull and its paint. name: only when the witnesses know it. left: false = nobody of the victims can tell
//   arrive(L, day)                        reports that are due open cases -> the events of today: { f, who, crime, grave 0..1, victim, site, day, known, sure }. The leaders can read them
//   guilt(L, f, { name, looks }, day)     how much this faction holds against somebody whom it looks at now
//   reward, sentence, settle, outlaw      the rest. fromNews(L, C, owner): the player, from the news of leaders-know.js
import { dice, hash } from './intel.js';
import { STYLE } from './intel-data.js';
import { LAW, REWARD, PAY, OUTLAW, OPEN, CRIMES } from './law-data.js';

export const newLaw = (seed = 1) => ({ v: 1, seed, mail: [], cases: {}, amnesty: {} });
const rnd = (L, ...k) => dice(hash(`${L.seed}/law/${k.join('/')}`))();
// W: { day, sites: [{ own }], fleets() -> [{ f, at }], way(site, f) -> days home }
export function tell(L, W, d) {
  if (!CRIMES.includes(d.crime)) throw new Error(`No crime "${d.crime}" in law-data.js.`); const owner = W.sites[d.site]?.own ?? null, got = new Set();
  const send = (f, src, sure, days, name = null) => { if (!f || !LAW[f] || got.has(f)) return; got.add(f); L.mail.push({ f, src, sure, due: W.day + days, id: d.id, crime: d.crime, look: d.look ?? null, name, victim: d.victim ?? null, site: d.site ?? null, owner, day: W.day, worth: Math.round(d.worth || 0) }); };
  if (d.victim) { if (d.left !== false) send(d.victim, 'boats', .9, W.way(d.site, d.victim), d.name ?? null); else if (rnd(L, d.id, 'relay') < (STYLE[d.victim]?.relay ?? 0)) send(d.victim, 'message', .5, 1); }
  if (d.quiet) return got.size; // a deal between two that nobody else sees
  if (owner && rnd(L, d.id, 'station') < .45) send(owner, 'station', .6, 0);
  for (const F of W.fleets()) if (F.at === d.site && rnd(L, d.id, 'fleet', F.f) < .5) send(F.f, 'fleet', .7, W.way(d.site, F.f));
  return got.size;
}
// does this faction care?
export const counts = (f, m) => { const l = LAW[f], n = l?.grave[m.crime] || 0; return n > 0 && (m.victim === f || !l.ours?.includes(m.crime) && (m.owner === f || n === 3)) ? n : 0; };
// a case is about a look, or about a person when somebody knew the name. When a report ties the two together, both cases are one
function open(L, m) {
  const all = (L.cases[m.f] ??= []), hit = all.filter((c) => (m.name && c.name === m.name) || (m.look && c.looks.includes(m.look))); let c = hit[0]; if (!c) all.push(c = { name: null, looks: [], acts: [] });
  for (const o of hit.slice(1)) { if (o.name && c.name && o.name !== c.name) continue; c.name ??= o.name; c.looks = [...new Set([...c.looks, ...o.looks])]; c.acts.push(...o.acts.filter((a) => !c.acts.some((b) => b.id === a.id))); all.splice(all.indexOf(o), 1); }
  if (m.name) c.name ??= m.name; if (m.look && !c.looks.includes(m.look)) c.looks.push(m.look); const was = c.acts.find((a) => a.id === m.id && a.crime === m.crime); if (was) { was.sure = Math.max(was.sure, m.sure); return null; }
  c.acts.push({ id: m.id, crime: m.crime, day: m.day, site: m.site, victim: m.victim, worth: m.worth, sure: m.sure, grave: counts(m.f, m) }); if (c.acts.length > 40) c.acts.shift(); return c;
}
export function arrive(L, day) {
  const out = [], due = L.mail.filter((m) => m.due <= day); if (!due.length) return out; L.mail = L.mail.filter((m) => m.due > day);
  for (const m of due) { if (STYLE[m.f]?.shares && m.src !== 'shared') for (const g of Object.keys(LAW)) if (g !== m.f && STYLE[g].shares) L.mail.push({ ...m, f: g, src: 'shared', sure: m.sure * .9, due: day + 1 }); // the Navy and the Combine tell each other
    if (!counts(m.f, m)) continue; const c = open(L, m); if (c) out.push({ f: m.f, who: c.name ?? m.look, crime: m.crime, grave: counts(m.f, m) / 3, victim: m.victim, site: m.site, day: m.day, known: day, sure: m.sure }); }
  if (day % 60 === 0) for (const f in L.cases) L.cases[f] = L.cases[f].filter((c) => weigh(f, c, day) > .05); return out;
}
const weigh = (f, c, day) => c.acts.reduce((n, a) => n + a.grave * a.sure * 2 ** (-(day - a.day) / LAW[f].half), 0);
const about = (L, f, { name = null, looks = [] }) => (L.cases[f] || []).filter((c) => (name && c.name === name) || c.looks.some((x) => looks.includes(x)));
export const guilt = (L, f, who, day) => about(L, f, who).reduce((n, c) => n + weigh(f, c, day), 0);
export const outlaw = (L, f, who, day) => guilt(L, f, who, day) >= OUTLAW;
// cr that this faction pays for them. The guilt is what it knows, so a repaint also hides the price
export const reward = (L, f, who, day) => { const n = guilt(L, f, who, day); return n < REWARD.from ? 0 : Math.round(Math.min(REWARD.most, n * REWARD.per * PAY[f]) / 100) * 100; };
// what waits for them there: a fine, days in prison, what happens to who cannot pay, and what a pardon costs before anybody is caught
export function sentence(L, f, who, day) { const n = guilt(L, f, who, day), l = LAW[f], fine = Math.round(n * l.fine / 100) * 100; return n ? { f, guilt: n, fine, jail: Math.round(n * l.jail), end: l.end, pardon: l.price == null ? null : Math.round(fine * l.price / 100) * 100, crimes: [...new Set(about(L, f, who).flatMap((c) => c.acts.map((a) => a.crime)))] } : null; }
// it is over: paid, served or pardoned. What this faction does not know yet is not covered, and other factions do not care
export function settle(L, f, who) { const l = about(L, f, who); L.cases[f] = (L.cases[f] || []).filter((c) => !l.includes(c)); return l.length > 0; }
export const pardon = settle;
// a deserter can go home without a punishment while this is open. short: 0 to 1, how much the faction misses ships
export function mercy(L, f, short, day) { if (L.amnesty[f] > day || !LAW[f]) return false; if (rnd(L, f, day, 'mercy') >= LAW[f].mercy * Math.max(0, short - .1)) return false; L.amnesty[f] = day + OPEN; return true; }
export const forgiven = (L, f, day) => (L.amnesty[f] || 0) > day;
// how one faction looks at a crime against another one: -1 (they approve a little) to 1 (as bad as at home). war: the two fight
export const view = (f, victim, crime, war = false) => { const n = (LAW[f]?.grave[crime] || 0) / 3; return f === victim ? n : n === 1 && !LAW[f].ours?.includes(crime) ? 1 : war ? (['attack', 'robbery', 'demand'].includes(crime) ? -.3 : n * .3) : n * .5; };

// ---- the player. Who saw a deed of the player is decided one time, in leaders-know.js. Here its news becomes a case. The price on the player is bounty() there; sentence(), settle() and outlaw() are here. name: 'player'
const KIND = { rob: 'robbery', attack: 'attack', destroy: 'killing', kill: 'killing', smuggle: 'smuggling' };
export function fromNews(L, C, owner = () => null) { let n = 0; L.read ??= {}; for (const f in C.news) for (const k in C.news[f]) { const x = C.news[f][k], crime = KIND[x.kind], id = `${f}|${k}`; if (!crime || x.conf < .3 || L.read[id]) continue; L.read[id] = 1; const m = { f, id: k, crime, look: null, name: 'player', victim: x.to, site: x.site, owner: x.site == null ? null : owner(x.site), day: x.d, worth: 0, sure: x.conf }; if (counts(f, m) && open(L, m)) n++; } return n; }
