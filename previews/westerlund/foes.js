// What an enemy does in a turn: some moves for each kind of ship, how likely each is now, and the word of the captain about it. Pure. Used by pass.js
//   choose(b, k) → { id, range, by, power, … , guess, p }   guess: the move that is most likely. It is right about as often as p says, because the move is drawn from the same numbers
// A move: range and by (flight.js), power: how strong its strike is, gather: it strikes twice as hard in the next turn, vent: it cools with no shield, salvo: missiles, screen: it stands before another ship
import { CASTING, sheet } from './duel.js'; import { unit } from './duel-law.js';
export const MOVES = {
  charge: { says: 'coming in close', range: 'close', by: 40, power: 1 }, strike: { says: 'shooting from gun range', range: 'gun', by: 45, power: 1 }, back: { says: 'backing off and shooting', range: 'off', by: 40, power: .9 },
  gather: { says: 'charging up something big', range: 'gun', by: 45, power: 0, gather: true }, heavy: { says: 'firing the big one', range: 'gun', by: 40, power: 2.2, heavy: true }, vent: { says: 'dumping heat, shield down', range: 'off', by: 50, power: 0, vent: true },
  flank: { says: 'going for your flank', range: 'gun', by: 88, power: 1 }, dart: { says: 'darting in', range: 'close', by: 75, power: 1.3 }, screen: { says: 'covering its friend', range: 'gun', by: 14, power: .5, screen: true },
  salvo: { says: 'launching missiles', range: 'off', by: 30, power: 1, salvo: 6 }, load: { says: 'reloading', range: 'off', by: 45, power: 0 }, last: { says: 'going all in, shield down', range: 'close', by: 40, power: 1.7, bare: true },
  watch: { says: 'watching you', range: 'gun', by: 30, power: 0 },
};
// how likely each move is now. s: the ship, me: the ship of the player
const MIND = {
  star(b, s, me, h, sh) { if (s.gather) return { heavy: 9, vent: h > 92 ? 3 : 0, strike: .6 }; const bow = b.last?.face === 'bow', bare = me.sh < 15; const same = Math.min(3, b.habit || 0), low = s.hull < s.spec.hull * .4; return { last: low && h < 80 ? 1.2 : 0, charge: 1.1 + (bare ? 1 : 0) + (bow ? .5 * same : .5), strike: 1.1, back: .3 + (sh < .3 ? 1.1 : 0) + (bow ? 0 : .5), gather: (b.turns > 0 || s.spec.eager) && h < 58 ? .8 + (bow ? .9 : 0) + (b.last?.range === 'off' ? .8 : 0) + .5 * same + (s.spec.eager || 0) : 0, vent: h > 84 ? 9 : h > 66 ? 2 : 0 }; },
  escort(b, s, me, h) { const same = Math.min(3, b.habit || 0) * .4, bow = b.last?.face === 'bow', bent = (id) => (s.spec.bent === id ? .9 : 0), other = b.foes.some((e) => e.k !== s.k && e.spec.mind3 !== 'escort'); return { flank: 1.4 + (bow ? same : 0) + bent('flank'), dart: .8 + (me.sh < 12 ? .8 : 0) + (bow ? 0 : same) + bent('dart'), strike: (other ? .3 : 1) + bent('strike') * 1.4, screen: other ? .9 + (b.foes.some((e) => e.k !== s.k && (e.hull < e.spec.hull * .6 || e.vent)) ? .9 : 0) : 0, vent: h > 84 ? 9 : h > 68 ? 1.6 : 0 }; },
  rockets(b, s, me, h) { const full = s.missiles > 0 && b.turns >= (s.tale.next ?? 0); return { salvo: full ? 4 : 0, load: full || !s.missiles ? 0 : 1.6, last: s.hull < s.spec.hull * .4 && h < 80 ? 1.6 : 0, strike: full ? .4 : s.missiles ? .9 : 1.6, back: .7, vent: h > 84 ? 9 : h > 68 ? 2 : 0 }; },
  lone(b, s, me, h, sh) { return { strike: 1.3, charge: b.turns > 1 ? 1.4 : .5, flank: .5, back: .3 + (sh < .3 ? .8 : 0), vent: h > 84 ? 9 : h > 66 ? 2 : 0 }; },
  cold(b, s) { const angry = s.hull < s.spec.hull || s.sh < b.shieldTop(s) - 1; return { watch: angry ? .2 : b.turns < 2 ? 9 : 2, strike: angry ? 2 : b.turns < 2 ? 0 : 1, charge: angry ? 1.5 : 0 }; },
};
export function choose(b, k) {
  const s = b.s[k], me = b.s[0], w = MIND[s.spec.mind3 || 'star'](b, s, me, s.heat, s.sh / Math.max(1, b.shieldTop(s))), l = Object.entries(w).filter(([, x]) => x > 0).map(([id, x]) => [id, x ** 2.6]), all = l.reduce((n, [, x]) => n + x, 0), top = l.reduce((m, q) => (q[1] > m[1] ? q : m)); let r = (b.mean ? 0 : b.roll()) * all, id = top[0]; if (!b.mean) for (const [i, x] of l) { r -= x; if (r <= 0) { id = i; break; } }
  if (id === 'salvo') s.tale = { ...s.tale, next: b.turns + 2 }; return { id, ...MOVES[id], guess: { id: top[0], ...MOVES[top[0]] }, p: top[1] / all, odds: l.map(([i, x]) => [i, x / all]) };
}
// what the sensors see of a ship: facts, no guess
export const facts = (b, k) => { const s = b.s[k], l = []; if (s.gather) l.push('points glowing, big shot ready'); const n = s.mods.filter((m) => m.gun && m.hp > 0).length; if (s.spec.mind3 === 'cold') return l; if (s.spec.tips && n < 4) l.push(`${n} of 4 points left`); if (s.heat > 66) l.push('running hot'); if (b.share(s, 'engines') < .5) l.push('engines hurt'); if (b.share(s, 'rad') < .5) l.push('cooling hurt'); if (b.share(s, 'shield') <= 0) l.push('no shield'); return l; };
// ---------- the ships
const points = (S) => ({ ...S, tips: true, shield: { ...S.shield, kind: 'bubble' }, mods: S.mods.map((m) => (m.gun ? { ...m, at: 'nose', mount: 'narrow', yaw: 0, hp: m.hp * 1.8, max: m.max * 1.8 } : m)) }), GUNS = [['beam', 'narrow', 0, .9], ['slug', 'side', -90, .8], ['slug', 'side', 90, .8], ['light', 'wide']];
export const star = (o = {}) => ({ ...points(CASTING()), missiles: 0, hull: 116, turn: 9, sheds: 17, heat: 22, mind3: 'star', might: 1.75, yields: .15, ...o });
export const escort = (o = {}) => ({ ...points(sheet({ name: 'Point of Order', hard: 4.6, turn: 11, long: .16, wide: .2, hull: 40, guns: GUNS, shield: 'bubble', holds: .5, missiles: 0, people: 12, tough: 1, folder: 0, shocked: 1 })), sheds: 15, heat: 12, mind3: 'escort', might: .6, yields: .2, ...o });
export const rockets = (o = {}) => ({ ...points(sheet({ name: 'Filibuster', hard: 3.8, turn: 7, long: .3, wide: .36, hull: 66, guns: GUNS, shield: 'bubble', holds: .7, missiles: 30, people: 40, tough: 1, folder: 0, shocked: 1 })), sheds: 17, heat: 18, mind3: 'rockets', keeps: 2.2, might: .64, warhead: 1.2, yields: .15, ...o });
// where the ships begin: the enemies ahead, spread, each at its distance
export function startAll(seed, n, d = 150) { const r = (i) => { const x = Math.sin(seed * 12.99 + i * 78.2) * 43758.5; return x - Math.floor(x); }, l = [{ p: [0, 0, 0], v: [1.1, 0, -.1], n: unit([.86, 0, (r(1) - .5) * 1.1]) }], side = r(2) < .5 ? -1 : 1; for (let i = 0; i < n; i++) { const a = (i ? side * (i % 2 ? 1 : -1) * (38 + 14 * i) : (r(3) - .5) * 14) * Math.PI / 180, R = d * (i ? .92 + .1 * r(4 + i) : 1); l.push({ p: [Math.cos(a) * R, (r(7 + i) - .5) * 34, Math.sin(a) * R], v: [-1, .05, .2], n: unit([-Math.cos(a), 0, -Math.sin(a)]) }); } return l; }
// ---------- the fights of the page: each asks for something else
const SHIP2 = { f: 'cng', model: 'cngAship2' }, SHIP1 = { f: 'cng', model: 'cngAship1' };
export const MEET = [
  { title: 'Casting Vote', says: 'A Congress cruiser, all four points on you. She hits hard and she runs hot. When she dumps that heat, her shield goes with it.', foes: () => [star({ hull: 112, might: 2.1 })], cast: [SHIP2] },
  { title: 'The cruiser and her shadow', says: "Casting Vote brought a friend. Point of Order is small, quick and goes wherever your shield isn't. Sometimes it parks in front of the cruiser and eats your shots.", foes: () => [star({ hull: 80, might: 1.15 }), escort({ might: .84 })], cast: [SHIP2, SHIP1] },
  { title: 'Long arm', says: "Filibuster keeps running and keeps throwing missiles. Chase it down, or shoot out its engines first. Missiles love a hot ship, and you've only got chaff for a few waves.", foes: () => [rockets({ hull: 80, might: .9, warhead: 1.65 }), escort({ might: .62 })], cast: [SHIP2, SHIP1] },
  { title: 'Three on one', says: 'Three escorts, three directions, one shield. None of them is much on its own.', foes: () => [['Point of Order', 'flank'], ['Roll Call', 'strike'], ['Show of Hands', 'dart']].map(([name, bent]) => escort({ name, bent, hull: 33, might: .55 })), cast: [SHIP1, SHIP1, SHIP1] },
  { title: 'Majority Leader', says: "The biggest thing they have out here. She keeps winding up for one huge shot. Hurt her while she's winding up, or take it bow on from as far away as you can.", foes: () => [star({ name: 'Majority Leader', eager: 1, hull: 138, might: 3.3 })], cast: [SHIP2] },
];
