// The war between the factions reads their leaders: treaties, betrayals, vassals, and the hunt for a Demiurge thing. Pure. It changes `foes`, `keeps` and `F[f].orders` of a War of intel-run.js and nothing else of it.
//   begin(C, war); then each day: war.step(); step(C, war)
//   treaties(C, a, b)      null | 'peace' | 'alliance' | 'vassal'. will(C, war, a, b): how much a wants to be at peace with b, about -1 to 1.5
//   hunts(C)               who hunts the player for a Demiurge thing: [{ f, how, by, since, strength }]. A run turns this into ships, offers and thieves: the player has no fleet in the War
//   rule(C, war, q)        a decree of the player in office. offers(C): treaties that others offer to the faction of the player. accept(C, war, i)
import { might } from './intel.js';
import { PACTS, HUNT, FS } from './leaders-data.js';
import { rnd, clamp, sum, head, isMe, leaders, policy, tell, distrust, lives, renew } from './leaders.js';
import { post, count, oaths, hates, stance, pair, opinion } from './leaders-know.js';
import { gates } from './leaders-gates.js';
import { feed, parties } from './leaders-sides.js';
import { fear, sore, shares, join, cut, offer, daily, over } from './leaders-kilo.js';
import { leaks, watch, deals } from './leaders-news.js';
import { aims } from './leaders-aims.js';
import { invites } from './leaders-talk.js';
import { climb, duty, decree, fill, vote, stir } from './leaders-rise.js';
import { step as greatStep, noteLoss } from './leaders-great.js';
const signs = (f) => PACTS.signs[f] !== false;
export const treaties = (C, a, b) => C.ties[pair(a, b)]?.kind ?? null;
const at = (war, a, b) => !!war.foes[a]?.has(b), both = (war, a, b, on) => { for (const [x, y] of [[a, b], [b, a]]) if (war.foes[x]) war.foes[x][on ? 'add' : 'delete'](y); };
const keep = (C, war) => { war.keeps = new Set(Object.keys(C.ties)); };

// how strong a thinks that b is: the ships that its own scouts have seen in 40 days, or a guess
function seems(C, war, a, b) { const l = [...(war.F[a]?.K.fleets.values() || [])].filter((q) => q.about === b && war.day - q.d < 40 && !(q.conf < .2)); return l.length ? Math.max(sum(l, (q) => sum(q.ships, (s) => might(b, s))), 1) : C.might[a] * .8; }
const vassal = (C, f) => Object.values(C.ties).find((t) => t.kind === 'vassal' && t.b === f);
export function will(C, war, a, b) {
  if (a === 'asi') { const has = war.sites.some((s) => s.own === b && s.nev >= .6), big = seems(C, war, 'asi', b) > C.might.asi, ally = [...war.foes[b]].some((e) => e !== a && war.foes.asi.has(e)); return (has ? .45 : 0) + (big ? .5 : 0) + (ally ? .15 : 0) - .35 + (C.push[`${a}|${b}`] || 0); } // as in choose() of the war: who has something, or is stronger
  const P = policy(C, a), foes = [...war.foes[a]].filter((g) => g !== b && g !== 'mma' && war.foes[b].has(g)).length, T = C.ties[pair(a, b)]; return P.toward[b] + C.weary[a] * .6 + Math.min(.3, foes * .12) + (T ? PACTS.habit : 0) + (C.push[`${a}|${b}`] || 0) - Math.max(0, P.values.might) * .1 + sore(C, a, b) + (C.office?.f === b ? stance(C, a).value / 200 : 0);
}
// a vassal has the friends and the enemies of its lord, on each day. Only a war or a peace that has just begun holds first (firm() of game-war.js): else its war lasts one day when the lord makes peace. A treaty of its own with an enemy of the lord ends
function follow(C, war, a, b) { for (const g of FS) { if (g === a || g === b || !war.foes[b] || !war.foes[g]) continue; const w = at(war, a, g); if (at(war, b, g) !== w && war.firm?.(b, g)) continue; if (w) delete C.ties[pair(b, g)]; both(war, b, g, w); } }
export function sign(C, war, a, b, kind) {
  const k = pair(a, b), was = { war: at(war, a, b), kind: C.ties[k]?.kind }; if (kind === 'war' || kind === 'free') { delete C.ties[k]; delete C.passage[`${a}>${b}`]; delete C.passage[`${b}>${a}`]; cut(C, a, b); if (kind === 'war') both(war, a, b, true); } else { C.ties[k] = { kind, a, b, d: C.day }; both(war, a, b, false); if (kind === 'vassal') { follow(C, war, a, b); war.F[b].orders = { ...war.F[b].orders, peace: true }; } if (C.ways.jsn?.route === 'envoy' && C.day - (C.spoke[k] ?? -999) < PACTS.spoke) C.brokered = 1; }
  if (kind === 'war' || kind === 'free') for (const v of [a, b]) if (war.F[v]?.orders?.peace && !Object.values(C.ties).some((t) => t.kind === 'vassal' && t.b === v) && C.office?.f !== v) { const { peace: _, ...rest } = war.F[v].orders; war.F[v].orders = rest; }
  if (kind === 'war' ? !was.war : kind !== 'free' && was.kind !== kind) for (const f of [a, b]) feed(C, f, kind === 'war' ? 'war' : 'peace');
  keep(C, war); tell(C, a, kind === 'war' ? 'war' : 'treaty', kind === 'war' ? `War between ${a} and ${b}.` : kind === 'free' ? `The treaty of ${a} and ${b} ends.` : kind === 'vassal' ? `${b} becomes a vassal of ${a}.` : `${a} and ${b} sign: ${kind}.`, b); return { signed: kind };
}
// a treaty that one side breaks. Everybody hears of it, and the others trust that faction less
export function turn(C, war, a, b) { sign(C, war, a, b, 'war'); C.log.at(-1).kind = 'betrayal'; distrust(C, a, b); }

// every PACTS.each days. The faction that the player leads signs nothing by itself: its offers wait for the player
export function politics(C, war) {
  const l = C.fs.filter((f) => war.foes[f] && !C.great?.ended?.includes(f)), mine = C.office && C.office.how !== 'apart' ? C.office.f : null; C.offers = (C.offers || []).filter((o) => C.day - o.d < 20);
  for (let i = 0; i < l.length; i++) for (const b of l.slice(i + 1)) { const a = l[i], T = C.ties[pair(a, b)], key = [C.day, a, b], luck = (what) => rnd(C, 'pact', what, ...key); if (!signs(a) || !signs(b)) continue; const x = will(C, war, a, b), y = will(C, war, b, a), low = Math.min(x, y), close = Math.min(x - fear(C, a, b), y - fear(C, b, a)), me = [a, b].includes(mine), other = a === mine ? b : a, theirs = a === mine ? y : x;
    if (me) { if (T ? theirs < PACTS.turn && T.b !== mine && luck('turn') < .3 * (1.2 - policy(C, other).honour) : theirs < PACTS.war && !at(war, a, b) && luck('war') < .06) T ? turn(C, war, other, mine) : sign(C, war, other, mine, 'war'); else if (at(war, a, b) && theirs > PACTS.peace && luck('offer') < PACTS.chance && !C.offers.some((o) => o.f === other)) C.offers.push({ d: C.day, f: other, kind: 'peace' }); else if (!T && !at(war, a, b) && theirs - fear(C, other, mine) > PACTS.ally && luck('offer') < .1 && !C.offers.some((o) => o.f === other)) C.offers.push({ d: C.day, f: other, kind: 'alliance' }); continue; }
    if (held(C, a, b) || T?.fixed || T?.kilo) continue; const firm = war.firm?.(a, b); /* a war or a peace that has just begun holds (game-war.js) */ /* fixed: a story keeps it. kilo: the Spacers choose their ally there */ if (T?.kind !== 'vassal' && (vassal(C, a) || vassal(C, b))) continue; /* its lord decides */ if (T?.kind === 'vassal') { const v = T.b, lord = T.a; if (C.might[v] > seems(C, war, v, lord) * .8 && will(C, war, v, lord) < 0 && luck('rise') < .3) turn(C, war, v, lord); else if (C.day - T.d > PACTS.serves) sign(C, war, lord, v, 'free'); continue; }
    if (T) { const [who, w] = x < y ? [a, x] : [b, y]; if (!firm && w < PACTS.turn && luck('turn') < .5 * (1.2 - policy(C, who).honour)) turn(C, war, who, who === a ? b : a); else if (T.kind === 'peace' && close > PACTS.ally && luck('ally') < .15) sign(C, war, a, b, 'alliance'); else offer(C, a, b, x, y, luck('share')); continue; }
    if (at(war, a, b)) { const [weak, lord] = C.might[a] < C.might[b] ? [a, b] : [b, a]; if (firm) continue; if (low > PACTS.peace && luck('peace') < PACTS.tired) sign(C, war, a, b, 'peace'); else if (C.might[weak] < seems(C, war, weak, lord) * PACTS.vassal && C.weary[weak] > .35 && ![a, b].includes('asi') && !Object.values(C.ties).some((t) => t.kind === 'vassal' && [t.a, t.b].includes(weak)) && luck('kneel') < .15) sign(C, war, lord, weak, 'vassal'); } // the weak one that has had enough
    else if (a === 'asi' || b === 'asi') continue; /* choose() of the war decides for it when there is no treaty */ else if (close > PACTS.ally && luck('ally') < .1) sign(C, war, a, b, 'alliance'); else if (!firm && !busy(war, a) && !busy(war, b) && low < PACTS.foes + (bored(C, war, a) || bored(C, war, b) ? PACTS.bored : 0) && luck('war') < .06) sign(C, war, a, b, 'war'); }
  for (const k in C.spoke) if (C.day - C.spoke[k] >= PACTS.spoke) delete C.spoke[k]; for (const k in C.push) { C.push[k] *= .93; if (Math.abs(C.push[k]) < .05) delete C.push[k]; }
}
// a proud faction with no enemy but the Reach, and no losses to mourn, looks for one
// who has PACTS.busy wars, not counted the Reach and the ASI, which fight all, gets no new one: a faction with everybody against it finds no food
const busy = (war, f) => [...war.foes[f]].filter((g) => g !== 'mma' && g !== 'asi').length >= PACTS.busy;
const bored = (C, war, f) => C.weary[f] < .1 && policy(C, f).values.might > .05 && ![...war.foes[f]].some((g) => g !== 'mma' && g !== 'asi');
const held = (C, a, b) => [[a, b], [b, a]].some(([g, h]) => { const q = C.sees[g].gave; return q?.to === h && C.day - q.d < HUNT.wars; });
export const offers = (C) => C.offers || [];
export function accept(C, war, i) { const o = C.offers?.[i]; if (!o || !C.office) return { ok: false, why: 'There is no such offer.' }; const V = vote(C, C.office.f, { kind: o.kind, with: o.f }); if (!V.ok) return { ok: false, why: 'The others vote against it.' }; stir(C, C.office.f, { kind: o.kind, with: o.f }); C.offers.splice(i, 1); return { ok: true, ...sign(C, war, C.office.f, o.f, o.kind) }; }
// the player says no. Who made the offer goes on without it (leaders-great.js)
export function refuse(C, i) { if (!C.offers?.[i] || !C.office) return { ok: false, why: 'There is no such offer.' }; const [o] = C.offers.splice(i, 1); return { ok: true, f: o.f, kind: o.kind }; }
// the other side must want it too
function ties(C, war, f, g, kind) { if (kind === 'war' || kind === 'free') return sign(C, war, f, g, kind); if (kind === 'share') return shares(C, g, f, will(C, war, g, f)) ? join(C, f, g) : { ok: false, why: `${head(C, g)?.name ?? g} says no.` }; const need = { peace: PACTS.peace, alliance: PACTS.ally, vassal: !vassal(C, f) && !Object.values(C.ties).some((t) => t.kind === 'vassal' && t.a === g) && C.might[g] < seems(C, war, g, f) * PACTS.vassal && C.weary[g] > .2 ? -1 : 9 }[kind], x = will(C, war, g, f) - (kind === 'alliance' ? fear(C, g, f) : 0); return x >= need ? sign(C, war, f, g, kind) : { ok: false, why: `${head(C, g)?.name ?? g} says no.`, short: Math.round((need - x) * 100) / 100 }; }
export const rule = (C, war, q) => decree(C, war, q, ties);

// ---- the hunt. Each faction that knows, by the word of its leader. Its first step is slower when it is the player's own, or when its leader likes the player
export function hunts(C) { return Object.entries(C.hunts).filter(([, h]) => !(h.rest > C.day)).map(([f, h]) => ({ f, how: h.how, by: h.by, since: h.since, strength: h.strength })); }
function hunt(C, war) {
  for (const f of C.fs) { if (C.great?.ended?.includes(f) || !hates(C, f) || C.office?.f === f) { delete C.hunts[f]; continue; } const L = head(C, f), since = C.sees[f].demi, likes = L ? clamp((opinion(C, L).value + 60) / 100, 0, .6) : 0, days = (C.day - since) / ((C.me.of === f || C.sees[f].sworn === f ? HUNT.own : 1) * (1 + likes)), how = HUNT.how[f].filter(([d]) => days >= d).at(-1)[1], was = C.hunts[f]; if (was?.how !== how) tell(C, f, 'hunt', `${L?.name ?? f}: ${how}.`, L?.id); C.hunts[f] = { since, how, by: L?.id ?? null, strength: how === 'fleet' || how === 'seize' ? Math.round(C.might[f] * HUNT.strength * 10) / 10 : 0, rest: was?.rest ?? 0 }; }
  for (const g of C.fs) { const q = C.sees[g].gave; if (C.great?.ended?.includes(g) || !q || q.war || q.to === g || !C.fs.includes(q.to) || C.great?.ended?.includes(q.to) || C.office?.f === g && C.office.how !== 'apart') continue; q.war = true; if (!at(war, g, q.to)) { sign(C, war, g, q.to, 'war'); C.log.at(-1).text += ' It is for the thing of the Demiurges.'; } } // now they want it from the one who has it
}
// what the war itself has brought home to a faction: its losses make it tired
function losses(C, war) { for (let i = war.log.length - 1; i >= 0 && war.log[i].id > C.seen; i--) { const e = war.log[i]; if (e.kind === 'known' && C.weary[e.f] != null) { const q = war.log.find((x) => x.id === e.fight), k = q ? (q.all ? q.all.findIndex((l) => l.includes(e.f)) : [q.a, q.b].indexOf(e.f)) : -1; if (k >= 0) { const myLost = q.lostBy?.[k]?.[e.f] ?? (q.lost[k] || 0), foeLost = q.lost[1 - k] || 0, more = myLost - foeLost; feed(C, e.f, 'losses', more > 0 ? Math.min(3, more) : myLost ? .3 : 0); if (foeLost > myLost) feed(C, e.f, 'wins'); noteLoss(C, e.f, myLost, foeLost); if (myLost) { C.weary[e.f] = Math.min(1, C.weary[e.f] + myLost * PACTS.weary); const foes = q.all?.[1 - k]?.length ? q.all[1 - k] : [k ? q.a : q.b]; for (const foe of foes) for (const L of leaders(C, e.f)) if (L.toward[foe] != null && !isMe(L)) L.toward[foe] = clamp(L.toward[foe] - .012 * myLost, -1, 1); } } } else if (e.kind === 'silence' && C.weary[e.f] != null) C.weary[e.f] = Math.min(1, C.weary[e.f] + PACTS.weary); } C.seen = war.ids; for (const f of C.fs) C.weary[f] *= PACTS.rest; }
export function begin(C, war) { renew(C); C.day = war.day; C.seen = war.ids; count(C, war); keep(C, war); return C; }
export function step(C, war) {
  C.day = war.day; if (C.day % 3 === 1 || !C.might) count(C, war); post(C, war); leaks(C, war); watch(C, war); deals(C, war); lives(C); parties(C); oaths(C); invites(C); losses(C, war); climb(C, war); duty(C, war); fill(C); daily(C, war, (f, q) => stir(C, f, { ...q, over: over(C, f, q.what) })); hunt(C, war); if (C.day % PACTS.each === 0) { politics(C, war); gates(C, war); aims(C, war); greatStep(C, war, (c, w0, f, foe) => { if (signs(f) && f !== 'asi' && will(c, w0, f, foe) > PACTS.peace - .3) { sign(c, w0, f, foe, 'peace'); return true; } return false; }); }
  for (const f of C.fs) if (!C.great?.ended?.includes(f) && war.foes[f] && !war.foes[f].size) { const T = policy(C, f).toward; war.F[f].orders = { ...war.F[f].orders, watch: Object.keys(T).sort((x, y) => T[x] - T[y]).slice(0, 2) }; } // no enemy: the yards build against those whom the leaders like least
  for (const t of Object.values(C.ties)) if (t.kind === 'vassal' && C.ties[pair(t.a, t.b)] === t && !C.great?.ended?.includes(t.a) && !C.great?.ended?.includes(t.b)) { follow(C, war, t.a, t.b); const n = Math.max(0, sum(war.sites.filter((s) => s.own === t.b), (s) => s.metal * .22) * PACTS.tribute); war.F[t.b].metal -= n; war.F[t.a].metal += n; } return C;
}
