// What stands in the sky of a hex, in the form that the code of space-gen.js draws. The facts (what, where, how large, what the player knows) come from sight() in game-sight.js. This file adds only how they look: ground and colours of each world, matter of the ring, and one background for each star system. Pure: no drawing, no library
//   skyOf(w, hex, { from }) -> { hex, sight, night, back, turn, near, gate, looks, p }   null in open space between the bodies: use skyAt(w, hex)
//   p: a place { seed, world, ring, moons, sun, sunAt, power, light, sky } as in space-gen.js. Lengths in m, `at` from the eye. field-body.js (matter, heading and light of a fight) reads it too
// turn: three rows that take a direction of the star system into the frame of the field. The background, the stars and the neighbour stars go through it, as sight() does with the star and the other bodies. So all angles between them stay true
// A body of the map can carry `work`: a structure that stands in place of a plain world. 'hearth': the home world of the Demiurges with its ring of land (home-demis.js). Nothing in the world has one yet
// Every number is a sample, if the line does not say who decided it
import { bodyOf, centre, parse, sun as place } from './game-hex.js';
import { facts, lean, sight } from './game-sight.js';
import { share } from './game-stars.js';
import { heatColour, make } from './space-gen.js';
const TAU = Math.PI * 2, D2R = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); }, by = (M, v) => M.map((q) => dot(q, v)), n = (x) => Math.round(x * 1e7) / 1e7 + 0, nn = (a) => a.map(n);
const SAME = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const LIFT = .02;                                     // radii of the body: how far a picture lifts an eye that is in the ring. From 150 m over the plane the ring would be a line without width
const CLS = { red: 'M', orange: 'K', yellow: 'G', white: 'A', blue: 'B' }, KELVIN = { red: 3300, orange: 4500, yellow: 5800, white: 8200, blue: 14000 };
// how warm a kind of the map may look: the map decides the kind, the distance from the star only the warmth inside these limits
const WARM = { gas: [45, 850], dead: [40, 900], desert: [180, 900], ice: [35, 170], ocean: [262, 300], lava: [1080, 1500] };

// ---------- the background: one for each star system, in the axes of the system
const STYLES = ['band', 'cloud', 'wall', 'veil', 'glow', 'galaxy', 'bubble'], TINT = [['#5c3a26', '#2a3c58'], ['#6a2f22', '#24505a'], ['#3a3460', '#6a3a4a'], ['#23484c', '#5a4630'], ['#30486a', '#7a6a58'], ['#5a2430', '#4a3a6a'], ['#4a4238', '#2c3034']];
const backs = new Map();
function backOf(w, y) { const S = w.systems[y], i = Object.keys(w.systems).indexOf(y), id = `${w.seed}/${S.seed}/${i}`; let b = backs.get(id); if (b) return b; if (backs.size > 60) backs.clear();
  // style and colours go round in turn from a start that the world decides: 98 systems pass before a pair comes back
  const r = make.dice(S.seed, 'background'), on = () => { const z = r.in(-1, 1), a = r() * TAU, q = Math.sqrt(1 - z * z); return nn([q * Math.cos(a), z, q * Math.sin(a)]); }, t = (Math.floor(share(`${w.seed}/tint`) * 14) + i + 2 * Math.floor(i / 7)) % 14, c = TINT[t >> 1];
  b = { id, style: STYLES[(Math.floor(share(`${w.seed}/style`) * 7) + i) % 7], colours: t & 1 ? [c[1], c[0]] : c, gain: n(r.in(.6, 1.15)), dir: on(), axis: on(), shift: [n(r.in(0, 9)), n(r.in(0, 9)), n(r.in(0, 9))], size: n(r()), stars: Math.round(r.log(1800, 6000)), starGain: n(r.in(.8, 1.5)), seed: r.int(1, 9999), cluster: r.is(.4) ? [on(), n(r.in(.06, .3)), n(r.in(.05, .25))] : null }; backs.set(id, b); return b; }

// ---------- how a world looks: the same for each hex of its field, for the map and for the sky. b: facts of game-sight.js. sun: { d: AU, L: light, our sun = 1 }
const worlds = new Map(), LIGHT = { red: .04, orange: .35, yellow: 1, white: 15, blue: 800 };
function worldLook(b, star, m) { const id = `${b.id}/${b.seed}/${b.world}/${b.class}/${star}`; let q = worlds.get(id); if (q) return q; if (worlds.size > 300) worlds.clear(); const d = m / 1.496e11, L = LIGHT[star], [low, top] = WARM[b.world], warm = Math.max(low, Math.min(top, 278 * L ** .25 / Math.sqrt(d))), D = (t) => make.dice(`${b.id}/${b.seed}`, t);
  q = make.world(D('world'), { warm, d, L }, { kind: b.world === 'gas' ? 'giant' : b.world, warm }); if (b.class === 7) { const g = D('ember'); Object.assign(q, { ember: g.in(.5, 1), T: g.in(420, 900), colours: ['#3a1c18', '#150c0e', '#6a2a1c', '#b04a28'] }); } // a brown dwarf glows by itself
  worlds.set(id, q); return q; }
const moonLook = (m, T) => make.world(make.dice(`${m.key}/${m.seed}`, 'world'), { warm: T, d: 9, L: 1 }, { kind: m.kind === 'ice' ? 'ice' : 'dead', warm: m.kind === 'ice' ? Math.min(T, 160) : Math.min(T, 900) });
// the ring: edges, gap and the thin outer part are those of sight(). The rest (clumps, colours, small gaps of its moons) comes from the maker of space-gen.js
function ringLook(R, b, moons) { const r = make.dice(`${b.id}/${R.seed}`, 'ring'), edge = [R.in / b.r, R.out / b.r], x = (m) => (m - R.in) / (R.out - R.in), g = make.ring(r, { type: b.world, T: R.ice ? 120 : 300 }, moons.map((m) => ({ a: m.orbit / b.r, R: m.r / b.r })), r.pick({ broad: 3, young: 1 }), edge); if (R.gap) g.gaps.push([(x(R.gap[0]) + x(R.gap[1])) / 2, (x(R.gap[1]) - x(R.gap[0])) / 2.1, 1]); g.gaps.push([(x(R.dense) + 1) / 2, (1 - x(R.dense)) / 2, 1 - R.tau[1] / R.tau[0]]); return { ...g, depth: R.tau[0], n: [0, 1, 0] }; }
const near = (w, y, turn) => { const S = w.systems[y]; return Object.keys(w.systems).filter((q) => q !== y && w.systems[q].pos).map((q) => { const o = w.systems[q], v = o.pos.map((x, i) => x - (S.pos?.[i] || 0)), d = len(v); return d > 0 && { key: q, name: o.name, star: o.star, colour: heatColour(KELVIN[o.star]), dir: nn(by(turn, unit(v))), dist: d }; }).filter(Boolean); };
const sunOf = (s) => ({ cls: CLS[s.kind], T: s.kelvin, colour: heatColour(s.kelvin), half: s.size / D2R, warm: 200, d: s.dist / 1.496e11, L: LIGHT[s.kind], flare: false });

// a turn of the map for a view that looks along -z: the body stands some degrees right (+) or left (-) of the middle. Of these sides the one with the star more behind the eye wins. Three rows, a pure turn about y
export function ahead(sky, sides = [16, -16]) { const at = sky.sight ? sky.sight.body.dir : sky.p.sunAt.map((v) => -v), a = Math.atan2(at[0], -at[2]), row = (t) => { const c = n(Math.cos(t - a)), s = n(Math.sin(t - a)); return [[c, 0, n(-s)], [0, 1, 0], [s, 0, c]]; }, all = sides.map((q) => row(Math.sign(q) * Math.max(Math.abs(q), (sky.sight?.body.size || 0) / D2R * .7) * D2R)); return all.sort((p, q) => dot(q[2], sky.p.sunAt) - dot(p[2], sky.p.sunAt))[0]; }


// how every body of a star system looks: { type, colours, air, T }
export const looksOf = (w, y) => Object.fromEntries(Object.entries(w.systems[y].bodies).map(([b, B]) => { const q = worldLook(facts(w.systems[y], B, `${y}.${b}`), w.systems[y].star, len(place(B))); return [`${y}.${b}`, { type: q.type, colours: q.colours, air: q.airColour }]; }));

// what a gate shows: the sky of the star system behind it. null: no gate here, or it leads nowhere
const behind = (w, id) => { const P = w.places[id], O = P?.kind === 'gate' && w.places[P.link]; if (!O) return null; const y = O.system, b = backOf(w, y); return { key: y, name: w.systems[y].name, colours: b.colours, style: b.style, star: heatColour(KELVIN[w.systems[y].star]), shift: b.shift }; };

export function skyOf(w, k, o = {}) {
  const S = sight(w, k, o); if (!S) return null; const { y } = parse(k), { body: b, star: s } = S, sun = sunOf(s), l = lean(b.tilt), cols = SAME.map(l), turn = [0, 1, 2].map((i) => nn(cols.map((c) => c[i]))), back = backOf(w, y), far = len(centre(w, `${b.id}:0,0`)), world = worldLook(b, s.kind, far), T = b.class === 7 ? 200 : world.T, night = S.here.dark;
  const looks = looksOf(w, y), p = { seed: `${b.id}/${b.seed}`, id: k, family: 'map', light: night ? 'eclipse' : 'half', power: 1, sun, sunAt: s.dir, sky: back, world: { ...world, R: b.r, at: b.at, half: b.size / D2R, how: 'map', work: bodyOf(w, k).work ?? null }, ring: S.ring && { ...ringLook(S.ring, b, S.moons), inside: S.here.ring != null, high: S.here.at[1] }, moons: S.moons.map((m) => ({ ...moonLook(m, T), R: m.r, at: m.at, a: m.orbit / b.r, air: 0, clouds: 0, here: m.key === k })), field: null, event: null, comet: null };
  return { hex: k, sight: S, night, back, turn, near: near(w, y, turn), gate: behind(w, S.here.place), looks, p };
}
// between the bodies: the star, the bodies as points and the background
function openSky(w, k) { const { y } = parse(k), S = w.systems[y], here = centre(w, k), d = len(here), T = KELVIN[S.star]; return { hex: k, sight: null, night: false, back: backOf(w, y), turn: SAME, near: near(w, y, SAME), gate: null, looks: looksOf(w, y), p: { seed: k, id: k, family: 'map', light: 'half', power: 1, sun: sunOf({ kind: S.star, kelvin: T, size: Math.asin(Math.min(.2, 7e8 / Math.max(d, 1e11))), dist: Math.max(d, 1e11) }), sunAt: d ? nn(unit(here.map((x) => -x))) : [0, 1, 0], sky: backOf(w, y), world: null, ring: null, moons: [], field: null, event: null, comet: null } }; }
export const skyAt = (w, k, o) => (bodyOf(w, k) ? skyOf(w, k, o) : openSky(w, k));
