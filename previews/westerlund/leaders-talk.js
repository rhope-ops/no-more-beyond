// How the player speaks with a leader: who answers, where, what it costs, what can be asked, offered and promised. Pure.
//   reach(C, war, id, { at })              { ok, how, cost, why }. at: the place where the player is (a site of the war)
//   visitors(C)                            leaders who come to the player or call: [{ id, f, wants, why }]
//   audience(C, war, id, { at })           opens it and takes the cost: { ok, left } or { ok: false, why }
//   ask(C, war, id, what, { with, offer }) offer: { money, xenotech, demi, promise: { do | not, to, days } }. Gives { yes, why, short }: short = the points that are missing
import { FACTION, LICENCE, CONTACT, ASKS, OFFERS, HUNT, RIVAL, LOAN, GIFT } from './leaders-data.js';
import { head, isMe, say, sum, clamp, tell, relation, source } from './leaders.js';
import { opinion, stance, hates, liaison, trust, promise, deed, known, direct, pair } from './leaders-know.js';
const no = (why) => ({ ok: false, why });
export const pays = (C, n) => { if (!(n >= 0) || C.me.money < n) return false; C.me.money -= n; return true; };
export const capital = (war, f) => war.F[f]?.home ?? null;

export function visitors(C) {
  const o = [], A = C.sees.asi, M = C.sees.mma; if (A && !C.office && C.me.of !== 'asi') { const L = head(C, 'asi'), has = A.xeno > C.day - 60, big = (A.power || 0) > (C.might?.asi || 8); if (hates(C, 'asi')) o.push({ id: L.id, f: 'asi', wants: 'demi', why: 'You have a thing of the Demiurges.' }); else if (has) o.push({ id: L.id, f: 'asi', wants: 'xenotech', why: 'You have Xenoform parts.' }); else if (big) o.push({ id: L.id, f: 'asi', wants: 'truce', why: 'You are stronger than it.' }); }
  if (M && wanted(C)) { const L = head(C, 'mma'); if (L && !isMe(L)) o.push({ id: L.id, f: 'mma', wants: C.me.body === 'tissue' ? 'talk' : 'you', why: C.me.body === 'tissue' ? 'You are one of them.' : 'It has watched you fight, and it wants you.' }); } return o;
}
// the Reach wants a pilot who fights well or who carries more than human blood (decision of 2026-12-23: exceptional people, xenohumans and metahumans), and it must have seen it
export const wanted = (C) => !!C.sees.mma && (C.me.body === 'tissue' || known(C, 'mma', (n) => ['destroy', 'attack', 'xenokill', 'xenospare', 'save'].includes(n.kind)).length >= (C.sees.mma.body === 'xeno' ? 2 : 3));

export function reach(C, war, id, { at = null } = {}) {
  const L = C.L[id]; if (!L) return no('Nobody has that office now.'); if (isMe(L)) return no('That is you.'); const f = L.f, K = CONTACT[f], home = at != null && at === capital(war, f), v = opinion(C, L).value, last = C.talks[id]; if (last && C.day - last.d < K.wait && !(last.open && last.d === C.day)) return no(`${L.name} has no time for you before day ${last.d + K.wait}.`);
  if (C.office?.f === f) return { ok: true, how: 'colleague', cost: 0 }; if (v < K.min) return no(`${L.name} does not want to speak with you.`);
  if (K.way === 'call' || K.way === 'paid') return { ok: true, how: 'call', cost: K.cost ? Math.round(K.cost * (1 + 4 * (L.share || 0)) * (C.me.shares > .02 ? .3 : 1)) : 0 };
  if (K.way === 'liaison') { const q = liaison(C); return q?.id === id ? { ok: true, how: 'call', cost: 0 } : C.me.sworn === f && stance(C, f).value > 30 ? { ok: true, how: 'call', cost: 0 } : no(`You must go through ${q?.name}.`); }
  if (K.way === 'visit') { if (!home) return no('You must go to the capital in person.'); if (K.side?.[L.seat]) return { ok: true, how: 'visit', cost: K.side[L.seat] }; if (K.invite && !(C.invites[f] >= C.day) && C.me.sworn !== f) return no('You need an invitation.'); return { ok: true, how: 'visit', cost: K.gift || (C.me.body === 'body' ? 0 : K.borrow) || 0 }; }
  return visitors(C).some((q) => q.f === f) ? { ok: true, how: K.way === 'comes' ? 'it comes to you' : 'it calls you', cost: 0 } : no(K.says);
}
// an invitation comes by itself when the ruler likes what the court tells
export function invites(C) { const L = head(C, 'gfd'); if (!L || isMe(L) || C.invites.gfd >= C.day || C.me.sworn === 'gfd' || hates(C, 'gfd') || C.day % 10) return; if (opinion(C, L).value >= 18 && known(C, 'gfd', (n) => n.to === 'gfd' || n.for === 'gfd').length >= 2) { C.invites.gfd = C.day + 60; tell(C, 'gfd', 'invite', `${L.name} invites you to the capital.`, L.id); } }
export function audience(C, war, id, o = {}) { const r = reach(C, war, id, o), T = C.talks[id]; if (!r.ok) return r; if (T?.open && T.d === C.day) return { ok: true, how: r.how, cost: 0, left: T.left }; if (!pays(C, r.cost)) return no(`It costs ${r.cost} cr.`); const L = C.L[id], v = opinion(C, L).value; C.talks[id] = { d: C.day, open: true, left: Math.max(1, CONTACT[L.f].asks + (v > 40 ? 1 : 0) - (v < -20 ? 1 : 0)) }; return { ok: true, how: r.how, cost: r.cost, left: C.talks[id].left }; }
export const together = (C, war, { at }) => (at === capital(war, 'spc') && stance(C, 'spc').value > 0 ? { ok: true } : no('The four sit at one table only at their capital, and only for a friend.'));
export const leaveTalk = (C, id) => { if (C.talks[id]) C.talks[id].open = false; };

// what an offer is worth to this leader, in points
export function value(C, L, o = {}) {
  let v = 0; if (o.money) { const m = OFFERS.money, k = o.money / m.per; v += m.points * Math.log2(1 + k) * (.6 + .8 * Math.max(0, L.values.profit)) * (L.values.law > .7 && L.f === 'exu' ? .3 : 1); } // a strict member of the Assembly takes no gifts
  if (o.xenotech) v += OFFERS.xenotech.points * Math.min(4, o.xenotech) * (OFFERS.xenotech.likes[L.f] ?? 1) * (L.aims.some((a) => a.what === 'tech') ? 1.4 : 1); if (o.demi) v += OFFERS.demi.points; if (o.promise) v += OFFERS.promise.points * trust(C, L) ** 2; return v;
}
// what no opinion can change: the player does not have it, or nobody can give it. null: go on
function bars(C, L, what, { with: g = null, gate = null, offer = {} }) {
  const f = L.f; if ((offer.money || 0) > C.me.money || (offer.xenotech || 0) > C.me.xenotech || (offer.demi && !C.me.holds.length)) return 'You do not have what you offer.'; for (const k of ['money', 'xenotech']) if (offer[k] != null && !(Number.isFinite(offer[k]) && offer[k] >= 0)) return 'That is not an offer.'; if (what === 'licence' && (!LICENCE.includes(gate ?? 'trade') || FACTION[f].gates[gate ?? 'trade'] === null)) return 'Nobody can give you that leave.'; if (what === 'loan' && C.debts[f]) return 'Pay the first loan back.'; if (['peace', 'war'].includes(what) && (!g || g === f || !C.fs.includes(g))) return 'Peace or war with whom?'; return null;
}
// how far this leader is from a yes, in points: opinion, what is offered, what the leader wants. It changes nothing
function judge(C, L, what, { with: g = null, offer = {} }) {
  const f = L.f, A = ASKS[what];
  const O = opinion(C, L), w = value(C, L, offer), held = hates(C, f) && !offer.demi ? HUNT.hate * .5 : 0; let cost = A.cost, plus = 0;
  if (what === 'peace' && g) plus -= 30 * -(L.toward[g] ?? 0) * (L.toward[g] < 0 ? 1 : 0) - 40 * C.weary[f]; if (what === 'war' && g) plus -= 45 * (L.toward[g] ?? 0) + (L.values.might < 0 ? 60 * -L.values.might : 0); if (L.aims.some((a) => (a.what === 'calm' && what === 'peace' || a.what === 'war' && what === 'war') && a.of === g)) plus += 20;
  if (what === 'calloff' && !C.hunts[f]) return { no: 'We do not hunt you.' }; if (what === 'calloff') plus += O.fear * 40; if (what === 'pardon') plus += L.values.mercy * 20; if (what === 'vote' && C.ways[f]?.rival === L.id) return { no: 'That seat is mine.' };
  const have = O.value * .7 + w + plus - (what === 'calloff' ? 0 : held), short = Math.round((cost - have) * 10) / 10; return { short, w };
}
const rough = (n) => Math.max(0, Math.ceil(n / 10) * 10), STEPS = [0, 1e4, 2.5e4, 5e4, 1e5, 2e5, 4e5, 8e5, 1.6e6, 3e6], floor = (n) => STEPS.filter((x) => x <= (n || 0)).at(-1);
// the same for a scale on the screen, before the player says it. Rough: steps of 10, and money counts in the steps above, rounded down, so a slider tells no exact opinion. short 0 is a yes. Only in an audience
export function weigh(C, id, what, o = {}) { const L = C.L[id], T = C.talks[id]; if (!ASKS[what] || !L || !T?.open || T.d !== C.day) return null; const stop = bars(C, L, what, o); if (stop) return { short: null, why: stop }; const J = judge(C, L, what, { ...o, offer: { ...o.offer, money: floor(o.offer?.money) } }); return J.no ? { short: null, why: J.no } : { short: rough(J.short) }; }
// what one leader says to a question. The same state gives the same answer
export function ask(C, war, id, what, { with: g = null, gate = null, offer = {} } = {}) {
  const L = C.L[id], A = ASKS[what], T = C.talks[id]; if (!A) throw new Error(`No question "${what}" in leaders-data.js.`); if (!L || !T?.open || T.d !== C.day) return { yes: false, why: 'You are not in an audience.' }; const f = L.f, stop = bars(C, L, what, { with: g, gate, offer }); if (stop) return { yes: false, why: stop };
  if (--T.left <= 0) T.open = false; const J = judge(C, L, what, { with: g, offer }); if (J.no) return { yes: false, why: J.no }; if (J.short > 0) return { yes: false, why: J.w > 0 ? 'It is not enough.' : 'No.', short: rough(J.short) };
  let p = null; if (offer.promise) { p = promise(C, id, offer.promise); if (!p) return { yes: false, why: 'That promise is worth nothing to me.' }; } if (offer.money) pays(C, offer.money); if (offer.xenotech) C.me.xenotech -= offer.xenotech; if (offer.demi) give(C, war, f); const until = C.day + (A.lasts || 0);
  if (what === 'pardon') { source.pardon?.(f); for (const [q] of say(C, f)) if (!isMe(q) && (q === L || relation(C, q, L) > 0 || L === head(C, f))) q.pardon = C.day; } if (what === 'licence') C.grants[`${f}|${gate || 'trade'}`] = { until, by: id }; if (what === 'protection') C.grants[`${f}|protection`] = { until, by: id }; if (what === 'calloff' && C.hunts[f]) C.hunts[f].rest = until;
  if (what === 'peace') C.spoke[pair(f, g)] = C.day; if (what === 'peace' || what === 'war') { const l = say(C, f), k = l.find(([q]) => q === L)[1] / sum(l, (x) => x[1]); C.push[`${f}|${g}`] = clamp((C.push[`${f}|${g}`] || 0) + (what === 'peace' ? 1 : -1) * (.35 + .65 * k), -1.5, 1.5); } // one leader speaks for it. The faction decides (leaders-war.js)
  if (what === 'vote') L.votes = until; if (what === 'passage') C.passage[`me>${f}`] = Math.max(C.passage[`me>${f}`] ?? 0, until); if (what === 'loan') { C.me.money += A.money; C.debts[f] = { sum: Math.round(A.money * LOAN.rate), by: until, who: id, loan: true }; } if (what === 'invite') C.invites[f] = until; return { yes: true, why: 'Yes.', promise: p?.id ?? null, mission: what === 'mission' ? { f, for: f, by: id, aim: L.aims[0] } : null };
}
// the player gives the Demiurge things to one faction. The others learn it when the news reaches them
export function give(C, war, f) { if (!C.me.holds.length) return false; C.me.holds = []; const L = head(C, f), n = deed(C, war, { kind: 'hand', to: f, site: capital(war, f), size: 2.5, near: L && !isMe(L) ? [L.id] : [] }); tell(C, f, 'hand', `The player gives a thing of the Demiurges to ${f}.`); return n; }
// a small gift is only good manners: it costs money and changes nothing
export function gift(C, war, f, money, site = capital(war, f)) { if (!(money > 0) || !pays(C, money)) return false; if (money >= GIFT.least) deed(C, war, { kind: 'gift', to: f, site, size: clamp(money / GIFT.full, .1, 2) }); return true; }
export function repay(C, f, what = null) { // what: loan | toll. Without it: the loan first, or the one that the money is enough for
  const L = what !== 'toll' && C.debts[f], t = what !== 'loan' && C.tolls[f]; if (L && pays(C, L.sum)) { delete C.debts[f]; if (L.loan) direct(C, f, 'kept', .5, 'debt', C.L[L.who] ? L.who : null); return true; } if (t && pays(C, t.sum)) { delete C.tolls[f]; return true; } return false; } // a toll that is paid late is no kept word
// the rival of the player on the way to an office can be bought off
export function buyOff(C, f) { const W = C.ways[f]; if (!W || W.quiet || !pays(C, RIVAL.pay)) return false; W.quiet = true; return true; }
