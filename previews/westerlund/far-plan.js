// Who commands a ship in the long fight: the crew alone (auto), a captain of the enemy, a good hand. Pure. The rules and the orders: far-battle.js.
// A hand knows what its sensors show (sight.js), what comes at it, and what everybody sees: the flash of a gun and the flame of a dodge. It gives the orders for one turn of 60 s:  b.turn([orders(b, 0, HANDS.auto), orders(b, 1, HANDS.captain)])
import { sight } from './sight.js'; import { FAR, window, shellTime, chance, large } from './far-law.js';
const ARMS = new Set(['rail', 'laser', 'lance']), GUARD = { dodge: true, flak: 3, decoy: 3 }, RUN = 500000; // sample: m from which a ship without guns still has a chance to run
// near: m at which it wants to fight. wait: m at which it stays until it has more guns than the enemy: then it closes in, and goes away again from one who has only light left
// apart: s between its shells. Without it all of them land together, and one dodge beats all. waves: share of the missiles in the first wave, and s until the second one: the first draws the barrage of the flak, the second lands while the flak is silent
// eyes: it chooses the shells that it dodges, and the second. Without them the crew does it alone. hull: so many guns shoot at the ship and not at a part of it, because nobody gives them a target
// hard: hard thrust as long as the drive rests after a dodge
// guard: what the crew does alone. flak, decoy: from so many missiles on. dodge: 'through' keeps it for the shell that would find the shield down
export const HANDS = {
  auto: { near: 80000, hull: 1, guard: { ...GUARD, decoy: 0 } },
  captain: { near: 80000, guard: GUARD },
  good: { near: 120000, wait: 300000, apart: 20, waves: [[.5, 0], [.5, 10]], eyes: true, hard: true, guard: { ...GUARD, dodge: 'through' } },
};
// the parts of the enemy in the order in which they get the shells: what shoots, then what the ship lives by, those without cover first. Of a ship that runs: its drives and its Folder engine
export function targets(v) {
  const l = v.foe.parts.filter((p) => p.ok), of = (k) => l.filter((p) => p.kind === k), arms = l.filter((p) => ARMS.has(p.arm)).sort((a, b) => b.mw * (1 - b.hurt) - a.mw * (1 - a.hurt)), first = v.foe.flees ? [...of('drive'), ...of('folder')] : [];
  const all = [...new Set([...first, ...arms, ...['missiles', 'reactor', 'bridge', 'battery', 'drive'].flatMap(of), ...l])]; return [...all.filter((p) => p.open), ...all.filter((p) => !p.open)].map((p) => p.i);
}
// what the guns that reach far can do, in MW
const fire = (l) => l.reduce((n, p) => n + (p.arm === 'rail' && p.ok ? p.mw * (1 - p.hurt) : 0), 0);
// s from now at which each railgun of the enemy shoots again, as an eye sees it: its last flash and the time that a whole gun needs. A gun that was never seen to shoot is loaded
export const flashes = (b, F, v) => (v.foe.hot ? [] : v.foe.parts.filter((p) => p.arm === 'rail' && p.ok).map((p) => Math.max(0, (F.P[p.i].flash ?? -FAR.charge) + FAR.charge - b.t)));
// which shell in flight it dodges and how many s before the impact, or null: soon, so that the drive can rest and do it again, and in the middle of two shells when they come near to each other. It also counts what the enemy sends when his guns are loaded again
export function dodgeWhich(b, S, F, v, soon = 45) {
  if (large(S.ship.tonnes)) return null; const c = b.closing(S, F), d = b.away(S, F), g = b.pushed(S.k) / 10 * .8, first = Math.max(0, S.jets - b.t), [a, z] = window(g), l = b.comes(S).filter((m) => m.kind === 'slug').map((m) => ({ of: m.id, t: m.t1 - b.t, p: chance(m.t1 - m.t0, g) }));
  for (const at of flashes(b, F, v)) for (let t = at; t < first + soon; t += FAR.charge) { const T = shellTime(Math.max(0, d - c * t), c); l.push({ t: t + T, p: chance(T, g) }); }
  let top = .1, best = null; for (const m of l) if (m.of != null) for (const lead of [(a + z) / 2, z - 3, a + 3]) { const t = m.t - lead; if (t < first || t > first + soon) continue; const n = l.reduce((s, q) => s + (q.t - t >= a + 1 && q.t - t <= z - 2 ? q.p : 0), 0) - (t - first) * .008; if (n > top) { top = n; best = { of: m.of, lead }; } } return best;
}
export function orders(b, k, hand = HANDS.captain) {
  const S = b.sides[k], F = b.mark(S); if (!F || S.end || S.gone) return []; const v = sight(b, k), at = targets(v), on = F.k, d = b.away(S, F), l = [], say = (o) => l.push({ on, ...o }), has = (arm) => S.guns.some((p) => p.arm === arm && p.ok), own = fire(S.guns), his = fire(v.foe.parts), near = hand.wait && !large(S.ship.tonnes) && (own < his * 1.3 || own > 0 && !his) /* he has only light left: it is weak from far away */ ? hand.wait : hand.near;
  const rails = S.guns.filter((p) => p.arm === 'rail' && p.ok && !(S.few && S.slugs < 1)).sort((a, c) => a.need - c.need), stock = S.P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0), go = S.go && (S.go.on == null || S.go.on === on) ? S.go.move : null, apart = large(F.ship.tonnes) ? 0 : hand.apart || 0; // a large ship cannot dodge: all shells together
  // nothing left that reaches far, and the enemy still shoots: it runs when it is far enough away and its drive is whole. Else it waits for the end (FAR.vain)
  if (!rails.length && !stock && !S.flee && !b.stuck(S) && d > RUN && b.agile(S) > .6 && v.foe.parts.some((p) => p.ok && ARMS.has(p.arm))) { say({ do: 'flee' }); say({ do: 'go', move: 'open' }); } else if (!S.flee) {
    // while the drive rests after a dodge it cannot dodge anyway: then hard thrust makes the ship harder to hit
    const hard = !!hand.hard && S.jets - b.t > FAR.secs + FAR.dodge.settle && S.dv > S.tank * .3 && !S.hot, move = !go || go === 'circle' && (d > near * 1.5 || near < S.go.near - 1000) ? 'close' : go === 'close' && d < near * 1.15 || go === 'circle' && near > S.go.near + 1000 ? 'circle' : null; if (move || hard !== S.go.hard) say({ do: 'go', move: move || go, near: move ? near : S.go.near, hard });
  }
  // its own dodge for the shells that it sees. The crew does it for the others
  const dodge = hand.eyes ? dodgeWhich(b, S, F, v) : null; if (dodge) say({ do: 'dodge', ...dodge }); say({ do: 'guard', ...hand.guard });
  if (!at.length) return l; if (has('laser')) say({ do: 'fire', arm: 'laser', at }); if (has('beam') && d < FAR.beam * 2) say({ do: 'fire', arm: 'beam', at });
  rails.forEach((p, i) => say({ do: 'fire', gun: p.i, at: i < (hand.hull || 0) ? [-1] : at, keep: true, t: b.turns ? 0 : i * apart })); // the smallest shell first. They keep their distance, because all guns load for the same time
  if (stock) { const to = at.slice(0, 4), W = hand.waves || [[1, 0]]; let left = stock; W.forEach(([share, t], i) => { const n = i === W.length - 1 ? left : Math.min(left, Math.round(stock * share)); if (n > 0) say({ do: 'missiles', n, at: to, t }); left -= n; }); }
  return l;
}
