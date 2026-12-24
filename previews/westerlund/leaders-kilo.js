// The leaders and the kilo structures: how much a faction gives to its own, whom it spares, whose it wants, who shares, and what a structure does to trust. Pure. Table: KILO in leaders-data.js.
//   wish(C, f)            { will, spare, aim, shares, by }: a wish. The goods, the stages and the strikes stay with the system of the structures
//   heard(C, war, e, T)   a fact from that system. e.what: stage | rumour | hit | taken | fall | lead | find | lacks | ally. T: { sign, turn } of leaders-war.js
//   fear(C, a, b)         how much less a wants a new alliance with b, because b has a structure that nearly runs and a has no share in it
//   sore(C, a, b)         a quarrel (below 0) or a good trade about what a structure lacks. Only for two that have no treaty
// C.kilo: { all: { id: { f, holder, stage, told } }, ally: { b, was }, shares: { 'a|b': day }, lack: { 'a|b': { d, x } }, works: { f: part }, spare: { f: [] } }
// A faction knows of the structures of others from KILO.open on, or when it was told. Nothing here goes into the log before that: the player can read the log.
import { KILO, FACTION, SIDES, PACTS } from './leaders-data.js';
import { clamp, sum, head, policy, tell, leaders, isMe } from './leaders.js';
import { pair, deed } from './leaders-know.js';
import { push } from './leaders-sides.js';
const near = (x) => Math.round(x * 100) / 100, mine = (C, f) => C.office?.f === f && C.office.how !== 'apart', want = (f, id) => KILO.sides[f]?.[id] ?? 0;
const builds = (f) => !KILO.none.includes(f);
// what this faction knows of one structure: its stage, or 0
const sees = (who, q) => (q.holder === who || q.stage >= KILO.open ? q.stage : q.told[who] ?? 0);
const best = (C, who, of) => Math.max(0, ...Object.values(C.kilo.all).filter((q) => q.holder === of).map((q) => sees(who, q)));
export const shared = (C, a, b) => pair(a, b) in C.kilo.shares;
export const lead = (C, f, g) => best(C, f, g) - best(C, f, f); // how far g is ahead, as f knows it

// what the leaders want to give without an order: a motive of the faction, the mood of the people and the sides
export function own(C, f) {
  const P = policy(C, f), a = KILO.motive[f], H = head(C, f), S = C.sides[f] || {}, ahead = Math.max(0, ...C.fs.filter((g) => g !== f).map((g) => lead(C, f, g)));
  const muster = Object.values(C.great?.plans || {}).some((p) => p.f === f && p.stage === 'muster') ? KILO.muster : 0;
  return clamp(KILO.base + KILO.pull * (P.values[a] - (FACTION[f].values[a] || 0)) + (H?.aims || []).reduce((n, x) => n + (KILO.aims[x.what] || 0), 0) - KILO.weary * (C.weary[f] || 0) + KILO.side * sum(Object.keys(S), (id) => S[id] * want(f, id)) + (ahead >= 2 ? KILO.race : 0) - muster, KILO.least, 1);
}
export function wish(C, f) {
  if (!C.fs.includes(f)) return null; const P = policy(C, f), by = head(C, f)?.id ?? null, T = Object.values(C.ties).filter((t) => t.a === f || t.b === f), other = (t) => (t.a === f ? t.b : t.a), shares = C.fs.filter((g) => shared(C, f, g));
  const spare = f === 'asi' ? [] : [...new Set([...T.filter((t) => t.kind !== 'peace' || mine(C, f) || P.honour >= KILO.honour).map(other), ...shares, ...(C.kilo.spare[f] || [])])];
  const l = KILO.never.includes(f) ? [] : Object.values(C.kilo.all).filter((q) => q.holder !== f && C.fs.includes(q.holder) && sees(f, q) >= KILO.open && !spare.includes(q.holder)).map((q) => [q.holder, q.stage * KILO.worth - (P.toward[q.holder] ?? 0)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { will: f === 'asi' ? 1 : !builds(f) ? 0 : near(C.kilo.works[f] ?? own(C, f)), spare: spare.sort(), aim: l[0]?.[0] ?? null, shares, by, ...(f === 'spc' && { likes: Object.fromEntries(C.fs.filter((g) => g !== 'spc').map((g) => [g, near(P.toward[g] ?? 0)])) }) };
}
export function fear(C, a, b) { if (KILO.loved.includes(b) || shared(C, a, b) || C.kilo.ally && pair('spc', C.kilo.ally.b) === pair(a, b)) return 0; const n = best(C, a, b); return n >= 5 ? KILO.fear * (best(C, a, a) < 3 ? 1 : .5) : n === 4 ? KILO.fear * .25 : 0; }
export const sore = (C, a, b) => { const q = C.kilo.lack[`${a}|${b}`]; return !q || C.ties[pair(a, b)] ? 0 : q.x * KILO.sore; };

// the sides of a faction after good or bad news from its own structure
const moved = (C, f, n) => { for (const id of Object.keys(SIDES[f] || {})) push(C, f, id, n * want(f, id)); };
const blamed = (C, f) => { moved(C, f, -KILO.fall); const s = head(C, f)?.side; if (s) push(C, f, s, -KILO.blame); };
// somebody did harm to a structure, and its holder knows who. Between partners it is a betrayal
function harmed(C, war, f, by, x, T) { if (!by || by === f || !C.fs.includes(by) || !C.fs.includes(f)) return; C.push[`${f}|${by}`] = clamp((C.push[`${f}|${by}`] || 0) - x, -1.5, 1.5); if (C.ties[pair(f, by)]) T.turn(C, war, by, f); }
export function heard(C, war, e, T) {
  const K = C.kilo, id = e.id ?? e.f, q = K.all[id], f = e.f; if (e.what === 'ally') return ally(C, war, e.b ?? null, T); if (!C.fs.includes(f)) return false;
  if (e.what === 'stage') { const s = Math.max(0, Math.floor(Number(e.stage)) || 0), was = q?.stage ?? 0; if (!s) { delete K.all[id]; return true; } const holder = q?.holder ?? f; K.all[id] = { f, holder, stage: s, told: q?.told ?? {} }; if (s > was) moved(C, holder, KILO.step); if (s >= KILO.open && was < KILO.open) tell(C, holder, 'kilo', `Everybody can see the great structure of ${holder}.`); return true; }
  if (e.what === 'lacks') { for (const g of e.from || []) if (g !== f && C.fs.includes(g)) K.lack[`${f}|${g}`] = { d: C.day, x: e.sells?.includes(g) ? 1 : -1 }; return true; }
  if (!q) return false;
  if (e.what === 'rumour') { if (!C.fs.includes(e.to)) return false; q.told[e.to] = Math.min(q.stage, Math.max(1, Math.floor(Number(e.stage)) || 1)); return true; }
  if (e.what === 'hit') { if (e.known) harmed(C, war, q.holder, e.by, KILO.hit, T); return true; }
  if (e.what === 'fall') { blamed(C, q.holder); q.stage = Math.min(q.stage, Math.max(1, Math.floor(Number(e.stage)) || 2)); q.told = {}; return true; }
  if (e.what === 'taken') { if (!C.fs.includes(e.by) || e.by === q.holder) return false; const old = q.holder; blamed(C, old); q.holder = e.by; moved(C, e.by, KILO.step * 2); if (e.known !== false) harmed(C, war, old, e.by, KILO.taken, T); return true; }
  if (e.what === 'lead') { moved(C, q.holder, e.real ? KILO.step : -KILO.step); return true; } if (e.what === 'find') { moved(C, q.holder, KILO.step * 3); return true; } return false;
}
// the Spacers go with one builder. Only the tie with the mark ends when they choose anew, and what was there before comes back
function ally(C, war, b, T) {
  const K = C.kilo, old = K.ally; if (!C.fs.includes('spc') || b != null && (b === 'spc' || !C.fs.includes(b) || PACTS.signs[b] === false)) return false; if (old?.b === b) return true; const t = b && C.ties[pair('spc', b)], lord = Object.values(C.ties).some((x) => x.kind === 'vassal' && (x.b === 'spc' || x.b === b));
  if (b && (war.foes.spc?.has(b) || lord)) return false; if (b && mine(C, b)) { if (t?.kind !== 'alliance' && !(C.offers || []).some((o) => o.f === 'spc')) (C.offers ??= []).push({ d: C.day, f: 'spc', kind: 'alliance' }); return false; }
  if (mine(C, 'spc')) return false; part(C, war, T); if (!b) return true; const was = t?.kind ?? null; T.sign(C, war, 'spc', b, 'alliance'); C.ties[pair('spc', b)].kilo = true; K.ally = { b, was }; return true;
}
function part(C, war, T) { const o = C.kilo.ally; if (!o) return; C.kilo.ally = null; const t = C.ties[pair('spc', o.b)]; if (!t?.kilo) return; if (o.was === 'alliance') delete t.kilo; else T.sign(C, war, 'spc', o.b, o.was || 'free'); }

// ---- who shares with whom. It needs a treaty and ends with it
export const cut = (C, a, b) => { delete C.kilo.shares[pair(a, b)]; };
export function join(C, a, b) { C.kilo.shares[pair(a, b)] = C.day; tell(C, a, 'share', `${a} and ${b} will share what their great structures find.`, b); return { ok: true }; }
const tied = (C, a, b) => ['peace', 'alliance'].includes(C.ties[pair(a, b)]?.kind);
// would f share with g? Who is behind wants it, who is ahead does it for a friend. will: how much f wants peace with g
export const shares = (C, f, g, will) => will + KILO.behind * clamp(lead(C, f, g), -3, 3) >= KILO.share;
// each few days, for two factions that no player leads. Only when everybody can see a structure of one of them, because a share is open news
export function offer(C, a, b, x, y, luck) { if (tied(C, a, b) && !shared(C, a, b) && Math.max(best(C, null, a), best(C, null, b)) >= KILO.open && Math.abs(lead(C, a, b)) >= 2 && shares(C, a, b, x) && shares(C, b, a, y) && luck < KILO.luck) join(C, a, b); }

// ---- orders of a player in office. q: { kind: works, what: 0 to 1 } | { kind: share | spare, with, what: false to end it }
export const WORKS = ['works', 'share', 'spare'];
export function check(C, f, q) {
  if (!mine(C, f)) return 'Your part of them has no say in that.';
  if (q.kind === 'works') return !builds(f) ? 'They build no such structure.' : Number.isFinite(q.what) && q.what >= 0 && q.what <= 1 ? null : 'Name a part from 0 to 1.'; const end = q.what === false; if (q.kind === 'spare') return !!C.kilo.spare[f]?.includes(q.with) === !end ? 'That is so already.' : null;
  return shared(C, f, q.with) === !end ? 'That is so already.' : end || tied(C, f, q.with) ? null : 'First sign a peace with them.';
}
export function order(C, war, f, q) { const K = C.kilo; if (q.kind === 'works') K.works[f] = q.what; else if (q.kind === 'spare') K.spare[f] = q.what === false ? K.spare[f].filter((g) => g !== q.with) : [...(K.spare[f] || []), q.with]; else if (q.what === false) { cut(C, f, q.with); tell(C, f, 'breach', `${f} no longer shares with ${q.with}.`, q.with); deed(C, war, { kind: 'broke', to: q.with, site: war.F[f]?.home ?? null }); } }
// how far an order is from what the leaders want. The leaders of a player in office are the others at the table
export const over = (C, f, n) => n - own(C, f);
// each day. again(f, q): the sides take a standing order one more time
export function daily(C, war, again) {
  const K = C.kilo; for (const o of [K.works, K.spare]) for (const f in o) if (!mine(C, f)) delete o[f]; for (const k in K.lack) if (C.day - K.lack[k].d > KILO.sulk) delete K.lack[k]; for (const k in K.shares) if (!C.ties[k]) delete K.shares[k];
  if (K.ally && (!C.ties[pair('spc', K.ally.b)]?.kilo)) K.ally = null; const f = C.office?.f; if (f != null && K.works[f] != null && (C.day - (C.decreed['works||'] ?? C.day)) % KILO.again === KILO.again - 1) again(f, { kind: 'works', what: K.works[f] });
}
