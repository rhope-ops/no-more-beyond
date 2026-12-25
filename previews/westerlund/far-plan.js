// Who commands a ship in the long fight: the crew alone (auto), a captain of the enemy, a good hand. Pure. The rules and the orders: far-battle.js.
// A hand knows what its sensors show (sight.js), what comes at it, and what everybody sees: the flash of a gun and the flame of a dodge. It gives the orders for one turn of 60 s:  b.turn([orders(b, 0, HANDS.auto), orders(b, 1, HANDS.captain)])
import { sight } from './sight.js'; import { FAR, window, shellTime, chance, large } from './far-law.js';
const ARMS = new Set(['rail', 'laser', 'lance']), GUARD = { dodge: true, flak: 3, decoy: 3 }, RUN = 500000; // sample: m from which a ship without guns still has a chance to run
// near: m at which it wants to fight. wait: m at which it stays until it has more guns than the enemy: then it closes in
// apart: s between its shells. Without it all of them land together, and one dodge beats all. waves: missiles in the first wave, and s until the second one: the first draws the barrage of the flak, the second lands while the flak is silent
// eyes: it orders its own dodge, for the second that beats the most. Without them the crew does it. hull: so many guns shoot at the ship and not at a part of it, because nobody gives them a target
// hard: hard thrust as long as the drive rests after a dodge
// guard: what the crew does alone. flak, decoy: from so many missiles on. dodge: 'through' keeps it for the shell that would find the shield down
export const HANDS = {
  auto: { near: 80000, hull: 1, guard: GUARD },
  captain: { near: 80000, guard: GUARD },
  good: { near: 80000, wait: 300000, apart: 20, waves: [4, 10], eyes: true, hard: true, guard: { ...GUARD, dodge: 'through' } },
};
// the parts of the enemy in the order in which they get the shells: what shoots, then what the ship lives by, those without cover first. Of a ship that runs: its drives and its Folder engine
export function targets(v) {
  const l = v.foe.parts.filter((p) => p.ok), of = (k) => l.filter((p) => p.kind === k), arms = l.filter((p) => ARMS.has(p.arm)).sort((a, b) => b.mw * (1 - b.hurt) - a.mw * (1 - a.hurt)), first = v.foe.flees ? [...of('drive'), ...of('folder')] : [];
  const all = [...new Set([...first, ...arms, ...['missiles', 'reactor', 'bridge', 'battery', 'drive'].flatMap(of), ...l])]; return [...all.filter((p) => p.open), ...all.filter((p) => !p.open)].map((p) => p.i);
}
// what the guns that reach far can do, in MW
const fire = (S) => S.guns.reduce((n, p) => n + (p.arm === 'rail' && p.ok ? p.mw * (1 - p.hurt) : 0), 0);
// the second at which its own dodge beats the most, or null: soon, so that the drive can rest and do it again, and in the middle of two shells when they come near to each other. It counts what it sees in flight and what the enemy sends when his guns are loaded again
export function dodgeAt(b, S, F, soon = 45) {
  if (large(S.ship.tonnes)) return null; const c = b.closing(S, F), d = b.away(S, F), g = b.pushed(S.k) / 10 * .8, first = Math.max(1, S.jets - b.t), [a, z] = window(g), e = b.eyes(F), l = b.comes(S).filter((m) => m.kind === 'slug').map((m) => ({ t: m.t1 - b.t, p: chance(m.t1 - m.t0, g, m.eyes) }));
  if (!F.hot) for (const p of F.guns) if (p.arm === 'rail' && p.ok) for (let t = b.loads0(F, p); t < first + soon; t += FAR.charge) { const T = shellTime(Math.max(0, d - c * t), c); l.push({ t: t + T, p: chance(T, g, e) }); }
  let top = .1, at = null; for (const m of l) for (const lead of [(a + z) / 2, z - 6, a + 4]) { const t = m.t - lead; if (t < first || t > first + soon) continue; const n = l.reduce((s, q) => s + (q.t - t >= a + 2 && q.t - t <= z - 5 ? q.p : 0), 0) - (t - first) * .008; if (n > top) { top = n; at = t; } } return at; // the second of an impact moves a little when the ships change their speed, so not at the edge of the window
}
export function orders(b, k, hand = HANDS.captain) {
  const S = b.sides[k], F = b.mark(S); if (!F || S.end || S.gone) return []; const v = sight(b, k), at = targets(v), on = F.k, d = b.away(S, F), l = [], say = (o) => l.push({ on, ...o }), has = (arm) => S.guns.some((p) => p.arm === arm && p.ok), near = hand.wait && fire(S) < fire(F) * 1.3 ? hand.wait : hand.near;
  const rails = S.guns.filter((p) => p.arm === 'rail' && p.ok && !(S.few && S.slugs < 1)).sort((a, c) => a.need - c.need), stock = S.P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0), go = S.go?.move;
  // nothing left that reaches far, and the enemy still shoots: it runs when it is far enough away and its drive is whole. Else it waits for the end (FAR.vain)
  if (!rails.length && !stock && !S.flee && !b.stuck(S) && d > RUN && b.agile(S) > .6 && v.foe.parts.some((p) => p.ok && ARMS.has(p.arm))) { say({ do: 'flee' }); say({ do: 'go', move: 'open' }); } else if (!S.flee) {
    // while the drive rests after a dodge it cannot dodge anyway: then hard thrust makes the ship harder to hit
    const hard = !!hand.hard && S.jets - b.t > FAR.secs + FAR.dodge.settle && S.dv > S.tank * .3 && !S.hot, move = !go || go === 'circle' && (d > near * 1.5 || near < S.go.near - 1000) ? 'close' : go === 'close' && d < near * 1.15 || go === 'circle' && near > S.go.near + 1000 ? 'circle' : null; if (move || hard !== S.go.hard) say({ do: 'go', move: move || go, near: move ? near : S.go.near, hard });
  }
  // its own dodge: at the best second, or the crew does it
  const t = hand.eyes ? dodgeAt(b, S, F) : null; if (t != null && t < FAR.secs) say({ do: 'dodge', t }); say({ do: 'guard', ...hand.guard, ...(t != null && { dodge: false }) });
  if (!at.length) return l; if (has('laser')) say({ do: 'fire', arm: 'laser', at }); if (has('beam') && d < FAR.beam * 2) say({ do: 'fire', arm: 'beam', at });
  rails.forEach((p, i) => say({ do: 'fire', gun: p.i, at: i < (hand.hull || 0) ? [-1] : at, keep: true, t: b.turns ? 0 : i * (hand.apart || 0) })); // the smallest shell first. They keep their distance, because all guns load for the same time
  if (stock) { const [n, gap] = hand.waves || [0, 0], to = at.slice(0, 4); if (n && stock > n) { say({ do: 'missiles', n, at: to, t: 0 }); say({ do: 'missiles', at: to, t: gap }); } else say({ do: 'missiles', at: to, t: 0 }); }
  return l;
}
