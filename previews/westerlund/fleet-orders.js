// Orders to own ships in the long fight: one strategy for the fleet, one tactic for each ship, a target if wanted. The captain of each ship does it in their own way. Pure. The own ship of the player: far-desk.js. The pilot under these orders: far-plan.js.
//   const f = fleet(captain, [{ k: 1, name, like: 'bold', skill: 2 }, …]); f.strategy = 'one'; f.ships[0].tactic = 'near'; const l = say(b, f) -> the orders of each ship for b.turn([mine, ...l])
//   direct(b, f, k, 'fire') -> '' or why not: a word of the player to one other ship. Only with Captain 4, and then not for 3 turns
import { orders, HANDS } from './far-plan.js';
// measured, three against three equal ships: captains who choose alone win 43 % (72 fights), all on one ship 27 % (48): a ship that nobody shoots at keeps all its guns
export const STRATEGY = { free: ['Each captain decides', 'Nobody has a common target'], one: ['All on one ship', 'Every ship shoots at the same enemy, and the others shoot at you in peace'], screen: ['Protect my ship', 'They stay near you, and their flak covers you'], far: ['Stay far away', 'Everybody keeps 300 km and shoots from there'], out: ['Everybody leaves', 'All ships open the gap and load the jump'] };
export const TACTIC = { own: ['Your own way', 'What this captain does best'], far: ['From far away', 'Fight at 300 km'], near: ['Go in', 'Close to 80 km, where light counts'], guard: ['Stay with me', 'Fly as my ship flies, and stay beside it'], out: ['Leave', 'Open the gap and load the jump'] };
export const DIRECT = { fire: ['Fire now', 'All guns and missiles at your target at once'], hard: ['Hard thrust', 'Harder to hit this turn'], jump: ['Jump', 'Load the jump now'] };
// how a captain does a thing by their nature: near: times the distance, brave: hurt share of the weapons at which they ask to leave, sample
export const LIKE = { bold: { near: .7, brave: .15 }, curious: { near: 1, brave: .3 }, ruthless: { near: .85, brave: .2, aim: 'weak' }, careful: { near: 1.35, brave: .5 }, disciplined: { near: 1, brave: .2 }, kind: { near: 1.1, brave: .35 } }, WAIT = 3, NEEDS = 4, SIDE = 20000; // m from the ship that it guards
export const fleet = (captain, ships) => ({ captain, strategy: 'free', target: null, spent: -99, ships: ships.map((s) => ({ tactic: 'own', target: null, like: 'disciplined', skill: 2, now: null, ...s })) });
const alive = (b, k) => { const S = b.sides[k]; return S && !S.end && !S.gone && b.arrived(S); }, foes = (b, S) => b.sides.filter((F) => alive(b, F.k) && b.hostile(S, F)), bites = (F) => F.guns.some((p) => p.arm === 'rail' && p.ok), guns = (F) => F.guns.reduce((n, p) => n + (p.ok ? p.mw || 1 : 0), 0);
// whom a ship shoots at. The own target of the ship first, then that of the fleet, then the choice of the captain
export function targetOf(b, f, s) {
  const S = b.sides[s.k], l = foes(b, S); if (!l.length) return null; const is = (k) => l.find((F) => F.k === k), near = (from) => [...l].sort((x, y) => b.away(from, x) - b.away(from, y))[0]; if (is(s.target)) return s.target;
  if (f.strategy === 'one') { const hot = l.filter(bites), m = b.mark(b.sides[0]); return (is(f.target) || m && bites(m) && is(m.k) || [...(hot.length ? hot : l)].sort((x, y) => b.away(b.sides[0], x) - b.away(b.sides[0], y))[0]).k; } // one without a gun for the long way can wait if (is(f.target)) return f.target; if (f.strategy === 'screen') return near(b.sides[0]).k; // who is nearest to the ship of the player
  if (LIKE[s.like].aim === 'weak') return [...l].sort((x, y) => guns(x) - guns(y))[0].k; const others = f.ships.filter((q) => q.k < s.k && alive(b, q.k)).length; const from = f.strategy === 'free' && alive(b, 0) ? b.sides[0] : S; return [...l].sort((x, y) => b.away(from, x) - b.away(from, y) || x.k - y.k)[f.strategy === 'free' ? (others + 1) % l.length : 0].k; // free: the nearest is for the player
}
// what the ship does in the end: the tactic of the player, else the strategy, else the nature of the captain. One who has lost too many weapons leaves by themself, but not when the player gave the ship a tactic, and a disciplined one never
export function doing(b, f, s) { const S = b.sides[s.k], all = S.guns.length ? S.guns.reduce((n, p) => n + (p.ok ? 1 - p.hurt : 0), 0) / S.guns.length : 0; if (s.tactic !== 'own') return s.tactic; if (f.strategy === 'out') return 'out'; if (s.like !== 'disciplined' && all < LIKE[s.like].brave) return 'out'; return { screen: 'guard', far: 'far' }[f.strategy] || (LIKE[s.like].near < 1 ? 'near' : 'far'); }
export function say(b, f) {
  return f.ships.map((s) => {
    if (!alive(b, s.k)) return []; const S = b.sides[s.k], on = targetOf(b, f, s); if (on == null) return []; S.mark = on; const how = doing(b, f, s), near = (how === 'near' ? 80000 : 300000) * LIKE[s.like].near, hand = { ...(s.skill >= 3 ? HANDS.good : HANDS.captain), near, wait: undefined };
    let l = orders(b, s.k, hand); const now = s.now; s.now = null; if (how === 'out' || now === 'jump') { l = l.filter((o) => o.do !== 'go' && o.do !== 'flee'); l.push({ do: 'go', move: 'open', on }); if (!S.flee) l.push({ do: 'flee' }); return l; } if (S.flee) l.push({ do: 'stay' });
    if (how === 'guard') { l = l.filter((o) => o.do !== 'go'); if (alive(b, 0)) l.push({ do: 'go', move: 'beside', on: 0, to: [0, (s.k % 2 ? 1 : -1) * SIDE * Math.ceil(s.k / 2), 0] }); }
    if (now === 'hard') l = [...l.filter((o) => o.do !== 'go'), { ...(l.find((o) => o.do === 'go') || { do: 'go', move: S.go?.move || 'close', near: S.go?.near ?? near, on }), hard: true }];
    if (now === 'fire') { const at = l.find((o) => o.do === 'fire')?.at || [-1]; l = l.filter((o) => o.do !== 'fire' && o.do !== 'missiles'); for (const p of S.guns) if (p.ok) l.push({ do: 'fire', gun: p.i, at, on, t: 0 }); const n = S.P.reduce((x, p) => x + (p.ok ? p.stock : 0), 0); if (n) l.push({ do: 'missiles', n, at: at.slice(0, 4), on, t: 0 }); }
    return l;
  });
}
export const wait = (b, f) => Math.max(0, f.spent + WAIT - b.turns);
export function direct(b, f, k, what) { const s = f.ships.find((q) => q.k === k); if (!DIRECT[what] || !s || !alive(b, k)) return 'This ship cannot hear you.'; if (f.captain < NEEDS) return `You need Captain ${NEEDS} for a direct order.`; const w = wait(b, f); if (w) return `Your next direct order is possible in ${w} ${w === 1 ? 'turn' : 'turns'}.`; s.now = what; f.spent = b.turns; return ''; }
