// What the leaders want from the war: whom and what the raids go for, and which gates a fleet holds. Pure. The war (game-war.js) reads it from the orders of a faction.
//   aims(C, war)            every few days, for each faction that no player leads: orders.aims, a list of factions
//   check(C, war, f, q), order(C, war, f, q)   the player in office. q: { kind: 'aim', with: faction | place: id, what: false to end it } | { kind: 'block', gate, what: false to end it }
import { AIM } from './leaders-data.js';
import { head, policy } from './leaders.js';
import { wish } from './leaders-kilo.js';
export const WAR = ['aim', 'block'];
const led = (C, f) => C.office?.f === f && C.office.how !== 'apart', set = (war, f, more) => { const o = { ...war.F[f].orders, ...more }; for (const k in o) if (o[k] == null || Array.isArray(o[k]) && !o[k].length) delete o[k]; war.F[f].orders = o; };
export function aims(C, war) {
  for (const f of C.fs) { if (C.great?.ended?.includes(f)) continue; const O = war.F[f]?.orders; if (!war.foes[f]) continue; if (led(C, f)) { set(war, f, { led: true, aims: (O?.aims || []).filter((a) => foe(war, f, a)), block: (O?.block || []).filter((g) => war.gates?.some((q) => q.id === g)) }); continue; } if (O?.led || O?.block) set(war, f, { led: null, block: null }); /* a leader before this one */
    const foes = [...war.foes[f]].filter((g) => C.fs.includes(g) && !C.great?.ended?.includes(g)), H = head(C, f), W = wish(C, f), T = policy(C, f).toward, p = (g) => (H?.aims.some((a) => a.what === 'war' && a.of === g) ? AIM.wish : 0) + (W.aim === g ? AIM.kilo : 0) - (T[g] ?? 0) * AIM.hate, l = foes.map((g) => [g, p(g)]).filter(([, n]) => n >= AIM.least).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); set(war, f, { aims: l.slice(0, 1).map(([g]) => g) }); }
}
// on the first day in office: the plans of the leader before are gone, and chance decides no war any more. On the last day: all orders end, but a vassal keeps the peace of its lord
export function begin(C, war, f) { if (war.F[f] && led(C, f)) set(war, f, { led: true, aims: null, block: null, watch: null }); }
export function end(C, war, f) { if (!war.F[f]) return; if (Object.values(C.ties).some((t) => t.kind === 'vassal' && t.b === f)) war.F[f].orders = { peace: true }; else delete war.F[f].orders; }
const foe = (war, f, a) => war.foes[f].has(a) || war.foes[f].has(war.sites?.[a]?.own);
export function check(C, war, f, q) {
  if (!led(C, f)) return 'Your part of them has no fleet.'; for (const k of ['gate', 'place', 'with']) if (q[k] != null && typeof q[k] !== 'string') return 'Name one place, gate or faction.'; const O = war.F[f].orders || {}, end = q.what === false, a = q.kind === 'block' ? q.gate : q.place ?? q.with, l = (q.kind === 'block' ? O.block : O.aims) || []; if (a == null) return q.kind === 'block' ? 'Name a gate.' : 'Name a place or an enemy.'; if (end) return l.includes(a) ? null : 'There is no such order.'; if (l.includes(a)) return 'That is so already.';
  if (q.kind === 'block' ? !war.gates?.some((g) => g.id === a) : !foe(war, f, a)) return q.kind === 'block' ? 'There is no such gate.' : 'You are not at war with them.'; return l.length >= AIM.most ? `The fleet can follow ${AIM.most} such orders at one time.` : null;
}
export function order(C, war, f, q) { const k = q.kind === 'block' ? 'block' : 'aims', a = q.kind === 'block' ? q.gate : q.place ?? q.with, l = war.F[f].orders?.[k] || []; set(war, f, { [k]: q.what === false ? l.filter((x) => x !== a) : [...l, a] }); }
