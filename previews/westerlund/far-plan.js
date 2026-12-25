// Who commands a ship in the long fight: the crew alone (auto), a captain of the enemy, a good hand. Pure. The rules and the orders: far-battle.js.
// A hand knows what its sensors show (sight.js) and what comes at it. It gives the orders for one turn of 60 s:  b.turn([orders(b, 0, HANDS.auto), orders(b, 1, HANDS.captain)])
import { sight } from './sight.js'; import { FAR } from './far-law.js';
const ARMS = new Set(['rail', 'laser', 'lance']);
// near: m at which it wants to fight. apart: s between the first shells of the guns, so that one dodge does not beat all of them. bait: groups of missiles (each: so many) that fly in front of the others, to draw the barrage and the decoys. eyes: it looks which shell would go through, and orders its dodge for that one. guard: what the crew does alone (flak, decoy: from so many missiles on)
export const HANDS = {
  auto: { near: 80000, apart: 0, bait: 0, each: 1, guard: { dodge: true, flak: 1, decoy: 1 } },
  captain: { near: 80000, apart: 26, bait: 1, each: 1, guard: { dodge: true, flak: 1, decoy: 1 } },
  good: { near: 80000, apart: 26, bait: 2, each: 1, eyes: true, guard: { dodge: 'through', flak: 3, decoy: 3 } },
};
const LEAD = 13, AFTER = 9; // sample: s before the impact at which a good hand dodges, the middle of the window of a ship that coasts. s between one bait and the next: longer than a barrage
// the parts of the enemy in the order in which they get the shells: what shoots, then what the ship lives by, those without cover first. Of a ship that runs: its drives and its Folder engine
export function targets(v) {
  const l = v.foe.parts.filter((p) => p.ok), of = (k) => l.filter((p) => p.kind === k), arms = l.filter((p) => ARMS.has(p.arm)).sort((a, b) => b.mw * (1 - b.hurt) - a.mw * (1 - a.hurt)), first = v.foe.flees ? [...of('drive'), ...of('folder')] : [];
  const all = [...new Set([...first, ...arms, ...['missiles', 'reactor', 'bridge', 'battery', 'drive'].flatMap(of), ...l])]; return [...all.filter((p) => p.open), ...all.filter((p) => !p.open)].map((p) => p.i);
}
export function orders(b, k, hand = HANDS.captain) {
  const S = b.sides[k], F = b.mark(S); if (!F || S.end || S.gone) return []; const v = sight(b, k), at = targets(v), on = F.k, d = b.away(S, F), l = [], say = (o) => l.push({ on, ...o }), has = (arm) => S.guns.some((p) => p.arm === arm && p.ok);
  const rails = S.guns.filter((p) => p.arm === 'rail' && p.ok && !(S.few && S.slugs < 1)).sort((a, c) => c.need - a.need), stock = S.P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0), go = S.go?.move;
  // nothing left that reaches far, and the enemy still shoots: it runs
  if (!rails.length && !stock && !S.flee && !b.stuck(S) && v.foe.parts.some((p) => p.ok && ARMS.has(p.arm))) { say({ do: 'flee' }); say({ do: 'go', move: 'open' }); } else if (!S.flee) { if (!go || go === 'circle' && d > hand.near * 1.5) say({ do: 'go', move: 'close', near: hand.near }); else if (go === 'close' && d < hand.near * 1.15) say({ do: 'go', move: 'circle', near: hand.near }); }
  // its own dodge: at the known second, or the crew does it
  const m = hand.eyes && b.worst(S, b.comes(S)), eta = m ? m.t1 - b.t : 0, by = !!m && eta > LEAD + 1 && eta < FAR.secs + LEAD && b.ready(S); if (by) say({ do: 'dodge', t: eta - LEAD }); if (!S.guard.flak || !S.guard.dodge !== by) say({ do: 'guard', ...hand.guard, ...(by && { dodge: false }) });
  if (!at.length) return l; if (has('laser')) say({ do: 'fire', arm: 'laser', at }); if (has('beam') && d < FAR.beam * 2) say({ do: 'fire', arm: 'beam', at });
  rails.forEach((p, i) => say({ do: 'fire', gun: p.i, at, keep: true, t: b.turns === 0 && i < rails.length - 1 ? hand.apart : 0 })); // the smallest shell first
  if (stock && hand.rockets !== false) { const n = stock > 4 ? hand.bait : 0; for (let i = 0; i <= n; i++) say({ do: 'missiles', ...(i < n && { n: hand.each }), at: at.slice(0, 4), t: i * AFTER }); }
  return l;
}
