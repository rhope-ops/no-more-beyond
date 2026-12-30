// The star systems, made from the seed: a star and a random number of major bodies on orbits. The size of a body (class 1 to 7) sets how many hexes its own field has. Pure, and nothing of it is saved except what game-map.js puts into the world
// The Administrator, 2026-12-23: a random number of major bodies, minor bodies in their fields, and that makes systems more or less valuable
// Every number is a sample, if the line does not say who decided it
export const EDGE = 4.5e12, STEP = 5;                        // m: the outer edge of a system, about the orbit of Neptune. STEP: radius of a field for each class, in hexes (the coordinator, from the older design)
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return h >>> 0; };
export const share = (s) => hash(s) / 4294967296;
export const dice = (seed) => { let n = 0; const r = () => share(`${seed}#${n++}`); r.in = (a, b) => a + (b - a) * r(); r.int = (a, b) => Math.floor(r.in(a, b + 1)); r.of = (l) => l[Math.floor(r() * l.length)]; r.odds = (l) => { let k = r() * l.reduce((q, x) => q + x[1], 0); for (const [v, w] of l) if ((k -= w) < 0) return v; return l.at(-1)[0]; }; return r; };
export const CLASS = ['', 'dwarf planet', 'small world', 'rocky world', 'large world', 'ice giant', 'gas giant', 'brown dwarf'];
export const GROUND = [0, 1, 1, 1, 2, 2, 3, 4];              // radius in hexes of what the body itself takes
// rank: how rich a system is. bodies: least and most. gates: how many (used when there is more than one system). lot: times the deposits. Most systems are poor and quiet, few are very rich
export const RANK = { poor: { odds: 46, bodies: [3, 5], lot: .35 }, fair: { odds: 34, bodies: [4, 7], lot: 1 }, rich: { odds: 15, bodies: [6, 9], lot: 2.2 }, great: { odds: 5, bodies: [7, 9], lot: 5 } };
const STARS = [['red', 40, .5], ['orange', 24, .75], ['yellow', 18, 1], ['white', 11, 1.4], ['blue', 7, 2]], NAMES = ['Aster', 'Brume', 'Cairn', 'Dorne', 'Ember', 'Fallow', 'Gauge', 'Harrow', 'Isle', 'Jorum', 'Keel', 'Lode', 'Marl', 'Nadir', 'Orrery', 'Pale', 'Quill', 'Rime', 'Sound', 'Tarn', 'Umber', 'Vigil', 'Wake', 'Yarrow'], NUMBER = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
// what a body is made of. d: its distance, 0 to 1. Close to the star there is metal and no ice, far out ice and gas
const kindOf = (r, cls, d) => (cls === 7 ? 'gas' : cls === 6 ? 'gas' : cls === 5 ? (d > .3 ? 'gas' : r.of(['gas', 'sea'])) : d < .12 ? r.of(['lava', 'rock']) : d > .5 ? r.odds([['ice', 7], ['rock', 3]]) : cls >= 3 ? r.odds([['sea', 4], ['rock', 5], ['ice', 1]]) : 'rock');
export function starSystem(seed, { rank = null, name = null } = {}) {
  const r = dice(`${seed}/system`), k = rank || r.odds(Object.entries(RANK).map(([q, v]) => [q, v.odds])), R = RANK[k], star = r.odds(STARS.map(([q, w]) => [q, w])), n = r.int(...R.bodies), bodies = {}; name ??= r.of(NAMES); let a = r(), at = r.in(.07, .12);
  for (let i = 0; i < n; i++) { const d = Math.min(1, at), cls = d < .2 ? r.odds([[1, 3], [2, 4], [3, 3]]) : d < .45 ? r.odds([[1, 2], [2, 3], [3, 4], [4, 3], [5, 1]]) : r.odds([[1, 3], [2, 2], [3, 1], [4, 1], [5, 4], [6, 4], [7, k === 'great' ? 2 : .4]]), kind = kindOf(r, cls, d), ring = cls >= 5 ? r() < .6 : cls >= 3 && r() < .12, half = cls * STEP;
    // the ring lies in one band; the moons lie on hexes of their own (game-hex.js puts them there)
    bodies[`b${i + 1}`] = { name: `${name} ${NUMBER[i]}`, kind, class: cls, orbit: d, angle: Math.round(a * 1e4) / 1e4, moons: Math.min(10, Math.max(0, r.int(0, cls * 2) - (cls < 3 ? 1 : 0))), ring: ring ? [GROUND[cls] + 2 + r.int(0, 2), Math.max(GROUND[cls] + 5, Math.round(half * r.in(.35, .55)))] : null, metal: Math.round(R.lot * r.in(.5, 1.5) * (1.5 - d) * 100) / 100, ice: Math.round(R.lot * r.in(.5, 1.5) * (.2 + 1.3 * d) * 100) / 100, nev: Math.round(R.lot * r() ** 4 * 300) / 100 };
    a += .22 + r() * .5; a %= 1; at += (1.02 - at) / (n - i) * r.in(.7, 1.25); }
  return { name, seed: `${seed}`, rank: k, star, bodies };
}
export const radius = (b) => b.class * STEP, count = (n) => 3 * n * (n + 1) + 1, hexes = (b) => count(radius(b)) - count(GROUND[b.class]);
// what a system is worth to a power, from what nature put there. nevenite counts most: without it nobody flies. Stations and trade come on top (the war and the economy know them)
export const nature = (sys) => Math.round(Object.values(sys.bodies).reduce((n, b) => n + b.metal * 4 + b.ice * 2 + b.nev * 14 + (b.kind === 'sea' ? 6 : 0) + b.moons * .4, 0));
