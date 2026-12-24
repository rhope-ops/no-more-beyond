// Who may pass a gate between two stars, and for how much, by the word of the leaders of its holder. Pure. Table: GATE in leaders-data.js.
//   war.gates: [{ id, own, link }]. own and link come from the world: a raid changes them, these rules never do
//   pass(C, war, from, to, who)      { ok, toll, why, by }. The holder of the far end decides. who: a faction or 'me'. A gate that nobody holds is free
//   buy(C, war, f, { money })        a passage for the player at the gates of one faction, also for a player whom it does not like
//   charge(C, f, toll)               the player pays, or owes it
// C.gates[gate]: only what a leader has ordered for one gate { own, toll, shut }. C.shut[f]: whom this faction keeps out everywhere. C.passage['who>holder']: the last day of a right to pass
import { GATE } from './leaders-data.js';
import { pair, stance, hates } from './leaders-know.js';
import { head, policy, distrust, tell } from './leaders.js';
const hunted = (C, f) => hates(C, f) && !(C.hunts[f]?.rest > C.day), right = (C, f, who) => (C.passage[`${who}>${f}`] ?? -1) >= C.day, /* who may pass the gates of f. It says nothing about the way back */ ours = (C, f) => (C.sees[f].sworn ?? C.me.of) === f, near = (C, a, b) => ['alliance', 'vassal'].includes(C.ties[pair(a, b)]?.kind);
const rule = (C, g) => (C.gates[g.id]?.own === g.own ? C.gates[g.id] : null); // an order of the holder before this one is worth nothing
// what the leaders of today ask for: who loves profit asks more, who is open asks less
export function toll(C, f) { if (!GATE.toll) return 0; const V = policy(C, f).values; return Math.max(0, Math.round(GATE.base * (1 + .9 * V.profit - .8 * V.open) / 100) * 100); }
export function pass(C, war, from, to, who) {
  const g = (war.gates || []).find((q) => q.id === to), by = g?.own ? head(C, g.own)?.id ?? null : null, no = (why) => ({ ok: false, toll: 0, why, by }), yes = (why, n = 0) => ({ ok: true, toll: n, why, by }); if (!g) return no('There is no such gate.'); if (from != null && !war.gates.some((q) => q.id === from && q.link === to)) return no('This gate does not lead there.'); const f = g.own; if (!f || !C.fs.includes(f)) return yes('Nobody holds it.');
  if (who === f || who === 'me' && C.office?.f === f) return yes('It is your own.'); const r = rule(C, g), shut = (r?.shut || []).includes(who) || (C.shut[f] || []).includes(who), price = r?.toll ?? toll(C, f);
  if (who === 'me') { if (hunted(C, f)) return no('They hunt you.'); if (ours(C, f)) return yes('You are one of them.'); if (right(C, f, 'me')) return yes('You have a right to pass.'); if (shut) return no('It is shut to you.'); const v = stance(C, f).value; return v < GATE.pass ? no('They do not let you pass.') : v >= GATE.friend ? yes('You are a friend.') : yes('You pay the toll.', price); }
  if (war.foes[f]?.has(who)) return no('They are at war.'); if (shut) return no('It is shut to them.'); return right(C, f, who) || near(C, who, f) ? yes('They have a right to pass.') : yes('They pay the toll.', price);
}
// money opens a gate also to somebody who is not liked: dear, and for a short time. Not from the Reach, and not from who hunts the player
export function buy(C, war, f, { money = 0 } = {}) { const no = (why) => ({ ok: false, why }); if (!C.fs.includes(f) || !(war.gates || []).some((g) => g.own === f)) return no('They hold no gate.'); if (GATE.never.includes(f)) return no('They do not sell a way.'); if (hunted(C, f)) return no('They hunt you.'); const price = Math.round(GATE.price * (1 + Math.max(0, -stance(C, f).value) / 40) / 1000) * 1000; if (!(money >= price)) return { ok: false, why: `It costs ${price} cr.`, price }; if (C.me.money < price) return { ok: false, why: `It costs ${price} cr.`, price }; C.me.money -= price; const until = Math.max(C.passage[`me>${f}`] ?? 0, C.day) + GATE.days; C.passage[`me>${f}`] = until; tell(C, f, 'passage', 'You have a right to pass.'); return { ok: true, price, until }; }
export function charge(C, f, n) { if (!(n > 0)) return { paid: 0, owed: 0 }; if (C.me.money >= n) { C.me.money -= n; return { paid: n, owed: 0 }; } const D = C.tolls[f]; if (D) D.sum += n; else C.tolls[f] = { sum: n, by: C.day + GATE.debt, who: head(C, f)?.id ?? null }; return { paid: 0, owed: n }; }

// ---- orders of a player in office. q: { kind: toll | shut | admit | passage, gate, with, what }
export const GATED = ['toll', 'shut', 'admit', 'passage'];
export function check(C, war, f, q) { const own = (war.gates || []).filter((g) => g.own === f); if (!own.length) return 'You hold no gate.'; if (q.gate != null && !own.some((g) => g.id === q.gate)) return 'You do not hold this gate.'; if (q.kind === 'toll') return !GATE.toll ? 'Gates are free.' : q.gate == null ? 'Name a gate.' : Number.isFinite(q.what) && q.what >= 0 && q.what <= GATE.most ? null : `A toll is from 0 to ${GATE.most} cr.`; if (q.kind === 'shut' && war.foes[f].has(q.with)) return 'You are at war: it is shut already.'; if (q.kind === 'admit' && q.gate != null && C.shut[f]?.includes(q.with)) return 'They are kept out at all your gates. Let them in everywhere first.'; return null; }
export function order(C, war, f, q) {
  const r = (id) => { if (C.gates[id]?.own !== f) C.gates[id] = { own: f }; return C.gates[id]; }, g = q.with; if (q.kind === 'toll') { r(q.gate).toll = Math.round(q.what); return; } if (q.kind === 'passage') { C.passage[`${g}>${f}`] = C.day + GATE.right; unshut(C, f, g); return; } if (q.kind === 'admit') { if (q.gate == null) unshut(C, f, g); else if (C.gates[q.gate]?.shut) C.gates[q.gate].shut = C.gates[q.gate].shut.filter((x) => x !== g); return; }
  if (right(C, f, g) || near(C, f, g)) breach(C, f, g); if (q.gate == null) C.shut[f] = [...new Set([...(C.shut[f] || []), g])]; else { const R = r(q.gate); R.shut = [...new Set([...(R.shut || []), g])]; }
}
function unshut(C, f, g) { if (C.shut[f]) C.shut[f] = C.shut[f].filter((x) => x !== g); for (const id in C.gates) if (C.gates[id].own === f && C.gates[id].shut) C.gates[id].shut = C.gates[id].shut.filter((x) => x !== g); }
// who shuts a gate to somebody with a right breaks a word. It costs trust everywhere, and it is no war yet
function breach(C, f, g) { delete C.passage[`${g}>${f}`]; distrust(C, f, g); tell(C, f, 'breach', `${f} shuts its gates to ${g} against its word.`, g); }

// ---- every few days: the leaders of each holder decide whom they keep out, and old orders go
export function gates(C, war) {
  if (!war.gates?.length) return; const own = Object.fromEntries(war.gates.map((g) => [g.id, g.own])); for (const id in C.gates) if (C.gates[id].own !== own[id]) delete C.gates[id]; for (const k in C.passage) if (C.passage[k] < C.day) delete C.passage[k];
  for (const f of C.fs) { if (C.great?.ended?.includes(f) || C.office?.f === f && C.office.how !== 'apart' || !war.gates.some((g) => g.own === f)) continue; const T = policy(C, f).toward, was = C.shut[f] || [], now = Object.keys(T).filter((g) => C.fs.includes(g) && !C.great?.ended?.includes(g) && !near(C, f, g) && !right(C, f, g) && T[g] < (was.includes(g) ? GATE.opens : GATE.shuts)); if (now.join() !== was.join()) C.shut[f] = now; }
}
