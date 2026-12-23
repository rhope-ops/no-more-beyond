// The politics inside a faction: sides that want different things, rise and fall, fill the free seats, and that the player can back, expose or set against each other. A part of the leaders. Pure. Table: SIDES and PARTY in leaders-data.js.
//   sides(C, f)                              [{ id, name, strength, seats }], the strongest first. C.sides[f][side]: strength, sum 1
//   back(C, f, side, { money, open })        money makes a side strong at once. It is secret if it is not open, and a secret can come out
//   dig(C, f, side), expose(C, f, side)      pay for a search; what it finds ends the career of one leader and hurts the side
//   incite(C, f, a, b, { money })            two sides hurt each other, and a third one gains
// What moves strength: own losses and victories and own treaties and wars (leaders-war.js calls feed()), and the player's deeds that are in the news of this faction (heard()).
import { SIDES, PARTY, DEEDS, RIVAL, FACTION } from './leaders-data.js';
import { rnd, best, sum, leaders, head, isMe, leave, drop, place, tell } from './leaders.js';
const ids = (f) => Object.keys(SIDES[f] || {});
function settle(s) { const k = Object.keys(s), free = 1 - PARTY.floor * k.length, over = k.map((x) => Math.max(0, s[x] - PARTY.floor)), all = sum(over) || 1; k.forEach((x, i) => { s[x] = Math.round((PARTY.floor + free * over[i] / all) * 1e5) / 1e5; }); }
export const push = (C, f, id, x) => { const s = C.sides[f]; if (!s || !(id in s)) return; s[id] = Math.max(PARTY.floor, s[id] * (1 + x)); settle(s); };
export const sides = (C, f) => ids(f).map((id) => ({ id, name: SIDES[f][id].name, strength: C.sides[f][id], seats: leaders(C, f).filter((L) => L.side === id).length })).sort((a, b) => b.strength - a.strength);
// the side of the one who sits in the first seat carries the blame and the praise
const rules = (C, f) => head(C, f)?.side;
export function feed(C, f, what, n = 1) { if (what === 'losses' && n >= 1) push(C, f, rules(C, f), -PARTY.blame * n); if (what === 'wins') push(C, f, rules(C, f), PARTY.praise); for (const id of ids(f)) push(C, f, id, SIDES[f][id].feeds[what] * n); }
// a deed of the player that this faction has heard of: the side that likes such deeds can point to it
export function heard(C, f, n) { const D = DEEDS[n.kind]; if (!D || n.conf < .3 || n.to !== f && n.for !== f) return; if (f === 'spc') { if (n.family) push(C, f, n.family.toLowerCase(), PARTY.deed * Math.sign(D.to || 0) * n.size); return; } for (const id of ids(f)) push(C, f, id, PARTY.deed * n.size * n.conf * sum(Object.entries(SIDES[f][id].values), ([a, x]) => (D[a] || 0) * x)); }

const no = (why) => ({ ok: false, why }), can = (C, f, id) => (!ids(f).length ? 'It is one mind. It has no sides.' : !ids(f).includes(id) ? 'There is no such side.' : !C.sides[f] ? 'They are not in this system.' : null), pay = (C, n) => { if (!(n >= 0) || C.me.money < n) return false; C.me.money -= n; return true; };
const shown = (x) => Math.min(1.2, .15 + x / 500000); // how large a gift looks, all that this side got together: many small ones look like one large one
export function back(C, f, id, { money = 0, open = false } = {}) {
  const bad = can(C, f, id); if (bad) return no(bad); if (!(money >= PARTY.least)) return no(`Nobody notices less than ${PARTY.least} cr.`); if (!pay(C, money)) return no('You cannot pay for it.'); const k = `${f}|${id}`, had = C.funds[k] || 0; push(C, f, id, Math.exp(PARTY.back * .8 * Math.log2((100000 + had + money) / (100000 + had))) - 1); C.funds[k] = had + money; /* many small payments do as much as one large one */ C.backs.push({ d: C.day, f, side: id, what: 'back', out: false, n: C.backs.length, money }); if (open) reveal(C, C.backs.at(-1)); return { ok: true, strength: C.sides[f][id] };
}
export function incite(C, f, a, b, { money = 0 } = {}) { const bad = can(C, f, a) || can(C, f, b); if (bad || a === b) return no(bad || 'Name two sides.'); if (ids(f).length < 3) return no('There is no third side that could gain.'); if (!(money >= PARTY.least) || !pay(C, money)) return no('You cannot pay for it.'); for (const id of [a, b]) push(C, f, id, -PARTY.incite); C.backs.push({ d: C.day, f, side: a, other: b, what: 'incite', out: false }); return { ok: true }; }
export function dig(C, f, id) { const bad = can(C, f, id); if (bad) return no(bad); if (!pay(C, PARTY.dig)) return no('You cannot pay for it.'); const l = leaders(C, f).filter((L) => L.side === id && !isMe(L)), L = best(l, (x) => -x.honour); if (!L || rnd(C, 'dig', C.day, f, id, C.me.money) > PARTY.find + (.5 - L.honour) * .6) return { ok: true, found: null }; C.me.dirt.push({ f, side: id, who: L.id }); return { ok: true, found: L.id }; }
export function expose(C, f, id) { const i = C.me.dirt.findIndex((x) => x.f === f && x.side === id && C.L[x.who]); if (i < 0) return no('You have no proof against them.'); const { who } = C.me.dirt.splice(i, 1)[0], L = C.L[who], name = L.name; push(C, f, id, -PARTY.fall); leave(C, L, 'falls over a scandal'); const x = { d: C.day, f, side: id, what: 'expose', out: false }; C.backs.push(x); reveal(C, x); return { ok: true, who: name }; }
// it is known now. source.told is direct() of leaders-know.js: the leaders hear it as a deed of the player
export const link = { told: null };
function reveal(C, x) { x.out = true; let size = 1; if (x.what === 'back') { const k = `${x.f}|${x.side}`, had = C.shown[k] || 0; size = Math.max(.02, Math.round((shown(had + x.money) - (had ? shown(had) : 0)) * 100) / 100); C.shown[k] = had + x.money; } /* only the money that they know of counts */ link.told(C, x.f, 'backed', size, `${x.what}/${x.side}/${x.d}/${x.n ?? 0}`, { side: x.side, other: x.other, what: x.what }); tell(C, x.f, 'sides', x.what === 'back' ? `It is known that you pay ${SIDES[x.f][x.side].name}.` : x.what === 'incite' ? `It is known that you set ${SIDES[x.f][x.side].name} against ${SIDES[x.f][x.other].name}.` : `You bring down a leader of ${SIDES[x.f][x.side].name}.`); }
// what the known act means to a leader: a friend of my side, an enemy of it, or somebody who meddles
export const feels = (L, n) => (n.what === 'back' ? (L.side === n.side ? .9 : -.45) : n.what === 'incite' ? (L.side === n.side || L.side === n.other ? -1 : -.1) : L.side === n.side ? -1.1 : .25);

// how a side takes a decree: above 0 it likes it
export const taste = (f, id, q) => { const V = Object.fromEntries(Object.keys(FACTION[f].values).concat(Object.keys(SIDES[f][id].values)).map((a) => [a, (SIDES[f][id].values[a] || 0) * 1.5 + (FACTION[f].values[a] || 0) * .2])), x = (V.might || 0) - (V.mercy || 0) - .6 * (V.profit || 0); return { war: x, raids: q.what ? x * .6 : -x * .6, peace: -x, alliance: -x, vassal: x * .5, free: 0, trade: (V.profit || 0) + (V.open || 0) }[q.kind] ?? 0; };
// each day
export function parties(C) {
  for (const f of C.fs) { const s = C.sides[f], l = ids(f); if (!l.length) continue; for (const id of l) s[id] += (1 / l.length - s[id]) * PARTY.calm; settle(s); push(C, f, rules(C, f), -PARTY.tired * l.length / 2); if (C.day % PARTY.try || ['spc', 'mma'].includes(f)) continue; const top = best(l, (id) => s[id]), H = head(C, f); if (s[top] < PARTY.top || !H || isMe(H) || H.side === top || rnd(C, 'try', f, C.day) > PARTY.luck) continue; tell(C, f, 'sides', `${SIDES[f][top].name} takes the lead.`); rise(C, f, top, H); }
  if (C.day % 10 === 0) for (const x of C.backs) if (!x.out && rnd(C, 'out', C.day, x.d, x.f, x.side) < PARTY.out) reveal(C, x); C.backs = C.backs.filter((x) => C.day - x.d < 365).slice(-PARTY.most); for (const o of [C.funds, C.shown]) for (const k in o) if ((o[k] = Math.round(o[k] * PARTY.fades)) < 1000) delete o[k];
  for (const x of C.backs) if (x.out && C.day - x.d < 120 && (C.day - x.d) % RIVAL.each === RIVAL.each - 1) { const foe = best(ids(x.f).filter((id) => (x.what === 'back' ? id !== x.side : id === x.side || id === x.other)), (id) => C.sides[x.f][id]); C.harm[x.f] = Math.min(RIVAL.most, C.harm[x.f] + PARTY.harm * C.sides[x.f][foe] * 2); tell(C, x.f, 'sides', `${SIDES[x.f][foe].name} works against you.`); } // the side that lost by it
}
// the strongest side takes the first seat, each form of rule in its own way: a vote of no confidence, a palace plot, a new chair, one seat more
function rise(C, f, top, H) {
  const mine = leaders(C, f).filter((L) => L.side === top && !isMe(L)), pick = best(mine, (L) => rnd(C, 'lead', C.day, L.id)); if (f === 'exu') { if (!pick) return; H.seat = 'member'; pick.seat = 'president'; tell(C, f, 'president', `A vote of no confidence. ${pick.name} is President.`, pick.id); return; }
  if (f === 'gfd') { const heir = mine.find((L) => L.seat === 'heir'); if (heir && rnd(C, 'palace', C.day) < .5) leave(C, H, 'is forced from the throne', heir); return; } if (['nmb', 'cng'].includes(f)) { if (pick) C.chair[f] = pick.id; return; }
  const weak = best(leaders(C, f).filter((L) => L.side !== top && !isMe(L)), (L) => rnd(C, 'weak', C.day, L.id)); if (weak) { drop(C, weak); place(C, f, weak.seat, weak.n, { side: top }); tell(C, f, 'gone', `${weak.name} is voted out.`, weak.id); } // Navy, Combine: one more seat
}
export const start = (C, f) => { const l = ids(f); C.sides[f] = Object.fromEntries(l.map((id) => [id, .5 + rnd(C, 'side', f, id)])); const all = sum(Object.values(C.sides[f])); for (const id of l) C.sides[f][id] /= all; if (l.length) settle(C.sides[f]); };
