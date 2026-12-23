// What stands in the sky of a hex: one plain description, made from the map. The map, the fight, the view from the ship and the words all read it, so a picture always matches its hex. Pure: no drawing, no library
//   skyOf(w, hex) -> { hex, kind, height, star, body, night, ring, moons, far, near, turn, matter, p }
//   p: the same in the form of a place in space-gen.js { world, ring, moons, sun, sunAt, sky }, so its code draws it
// Unit: one hex (WIDE m). Axes: those of the map, x right, z down, y up; the field lies on y = 0. Every `dir` is a direction from the eye
// The plane of a field is tilted to the orbit of its body (season). turn: three rows that take a direction of the star system into the field. Star, other bodies, neighbour stars and background all go through this one rotation, so the angles between them stay true
// Light is parallel in one field: the star has one direction for all hexes of a body, that of its middle. The error is under .7 degrees, in the widest field closest to a star
// Every number is a sample, if the line does not say who decided it
import { EDGE, WIDE, bodyOf, centre, content, flat, moonsOf, parse, sun } from './game-hex.js';
import { GROUND, share } from './game-stars.js';
import { heatColour, make } from './space-gen.js';
const D2R = Math.PI / 180, TAU = Math.PI * 2, AU = 1.496e11;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); }, by = (M, v) => M.map((q) => dot(q, v));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / D2R, wide = (R, d) => Math.asin(Math.min(1, R / d)) / D2R, n = (x) => Math.round(x * 1e7) / 1e7 + 0, nn = (a) => a.map(n);
const SAME = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// stars by the words of the map: temperature in K, light (our sun = 1), class of space-gen.js
export const STAR = { red: [3200, .04, 'M'], orange: [4600, .35, 'K'], yellow: [5700, 1, 'G'], white: [8500, 15, 'A'], blue: [16000, 800, 'B'] };
export const SEASON = [6, 26], HIGH = [.1, .45], LIFT = .04, BESIDE = .45, MOON = [.05, .25]; // SEASON: degrees between plane and orbit. HIGH: hexes over or under the plane, outside the ring. LIFT: how far a picture lifts an eye that is in the ring. BESIDE: hexes from the middle of a moon to a ship in its hex. MOON: radius in hexes
export const ball = (B) => GROUND[B.class] + .35;            // radius of a body in hexes: what the map draws (game-look.js)
export const band = (B) => B.ring && [B.ring[0] - .5, B.ring[1] + .5];   // edges of a ring in hexes: the hexes of the band lie inside
// what the makers may use for each kind of the map: type, coldest and warmest. The map decides the kind, the distance only the warmth inside these limits
const TYPE = { gas: ['giant', 45, 850], rock: [null, 40, 900], ice: ['ice', 35, 170], sea: ['ocean', 262, 300], lava: ['lava', 1080, 1500] };

// ---------- the star, and its light at a distance in m
function starAt(cls, m) { const [T, L, c] = STAR[cls], size = Math.sqrt(L) * (5772 / T) ** 2, d = m / AU; return { class: cls, cls: c, T, L, size: n(size), d: n(d), warm: n(278 * L ** .25 / Math.sqrt(d)), half: n(wide(size * .00465, d)), colour: heatColour(T) }; }

// ---------- the background: one for each star system, in the axes of the system
const STYLES = ['band', 'cloud', 'wall', 'veil', 'glow', 'galaxy', 'bubble'], TINT = [['#5c3a26', '#2a3c58'], ['#6a2f22', '#24505a'], ['#3a3460', '#6a3a4a'], ['#23484c', '#5a4630'], ['#30486a', '#7a6a58'], ['#5a2430', '#4a3a6a'], ['#4a4238', '#2c3034']];
const backs = new Map();
export function backOf(w, y) { const S = w.systems[y], i = Object.keys(w.systems).indexOf(y), id = `${w.seed}/${S.seed}/${i}`; let b = backs.get(id); if (b) return b; if (backs.size > 60) backs.clear();
  // style and colours go round in turn from a start that the world decides: 98 systems pass before a pair comes back
  const r = make.dice(S.seed, 'background'), on = () => { const z = r.in(-1, 1), a = r() * TAU, q = Math.sqrt(1 - z * z); return nn([q * Math.cos(a), z, q * Math.sin(a)]); }, t = (Math.floor(share(`${w.seed}/tint`) * 14) + i + Math.floor(i / 7)) % 14, c = TINT[t >> 1];
  b = { id, style: STYLES[(Math.floor(share(`${w.seed}/style`) * 7) + i) % 7], colours: t & 1 ? [c[1], c[0]] : c, gain: n(r.in(.6, 1.15)), dir: on(), axis: on(), shift: [n(r.in(0, 9)), n(r.in(0, 9)), n(r.in(0, 9))], size: n(r()), stars: Math.round(r.log(1800, 6000)), starGain: n(r.in(.8, 1.5)), seed: r.int(1, 9999), cluster: r.is(.4) ? [on(), n(r.in(.06, .3)), n(r.in(.05, .25))] : null }; backs.set(id, b); return b; }

// ---------- a body and all that belongs to it: the same for each hex of its field
const bodies = new Map();
export function lookOf(w, f) { const k0 = `${f}:0,0`, { y, b } = parse(k0), S = w.systems[y], B = S.bodies[b], id = `${S.seed}/${S.rank}/${b}/${JSON.stringify(B)}`; let q = bodies.get(id); if (q) return q; if (bodies.size > 200) bodies.clear();
  const seed = `${S.seed}/${b}`, D = (t) => make.dice(seed, t), away = sun(B), l = len(away), s = starAt(S.star, l), out = unit(away.map((x) => -x)), r = D('season'), e = r.sign() * r.in(...SEASON) * D2R, R = ball(B), [kind, low, top] = TYPE[B.kind];
  // the rotation about the level line that stands across the way to the star: the star keeps its side of the map and goes up or down by the season
  const k = [-out[2], 0, out[0]], c = Math.cos(e), z = Math.sin(e), cross = [[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]], turn = SAME.map((_, i) => nn(SAME.map((_, j) => (i === j ? c : 0) + z * cross[i][j] + (1 - c) * k[i] * k[j])));
  const warm = Math.max(low, Math.min(top, s.warm)), star = { warm, d: s.d, L: s.L }, world = make.world(D('world'), star, { kind: kind || (warm > 335 && D('type').is(.5) ? 'desert' : 'dead'), warm });
  if (B.class === 7) { const g = D('ember'); Object.assign(world, { ember: g.in(.5, 1), T: g.in(420, 900), colours: ['#3a1c18', '#150c0e', '#6a2a1c', '#b04a28'] }); } // a brown dwarf glows by itself
  const moons = moonsOf(w, f).map((hex, i) => { const m = D(`moon${i}`), [x, v] = flat(hex), t = Math.min(warm, B.class === 7 ? 200 : 900); return { hex, R: n(m.log(MOON[0], Math.min(MOON[1], .07 * R))), at: nn([x, 0, v]), a: Math.hypot(x, v) / R, world: make.world(m, { ...star, warm: t }, { kind: 'small', warm: t }) }; }), edge = band(B);
  const ring = edge && { ...make.ring(D('ring'), world, moons.map((m) => ({ a: m.a, R: m.R / R })), null, edge.map((x) => x / R)), n: [0, 1, 0], inner: edge[0], outer: edge[1] };
  const stuff = (t, ice) => { const g = make.field(D(t), ice ? Math.min(warm, 150) : warm, { ice }); return { colours: g.colours, look: g.look, shape: g.shape }; }, matter = { rock: stuff('rock', false), ice: stuff('ice', true), dust: world.type === 'gas' ? world.colours[1] : world.colours[0], gas: world.colours.slice(0, 3) }; if (ring?.ice) matter.ice.colours = ring.colours;
  q = { id, f, y, b, B, R, star: s, dir: nn(by(turn, out)), season: n(e / D2R), turn, world, ring, moons, matter }; bodies.set(id, q); return q; }

// ---------- where the eye is
export function heightOf(w, k, kind = content(w, k).kind) { if (kind === 'ring' || kind === 'moon' || parse(k).b === 'o') return 0; const r = make.dice(`${w.systems[parse(k).y].seed}/${k}`, 'height'); return n(r.sign() * r.in(...HIGH)); }
const seen = (R, at) => { const d = len(at); return { R: n(R), at: nn(at), dist: n(d), dir: nn(unit(at)), half: n(wide(R, d)) }; };

// a turn of the map for a view that looks along -z: the body stands some degrees right (+) or left (-) of the middle. Of these sides the one with the star more behind the eye wins. Three rows, a pure turn about y
export function ahead(sky, sides = [16, -16]) { const at = sky.body?.dist ? sky.body.dir : sky.star.dir.map((v) => -v), a = Math.atan2(at[0], -at[2]), row = (t) => { const c = n(Math.cos(t - a)), s = n(Math.sin(t - a)); return [[c, 0, n(-s)], [0, 1, 0], [s, 0, c]]; }, all = sides.map((q) => row(Math.sign(q) * Math.max(Math.abs(q), (sky.body?.half || 0) * .7) * D2R)); return all.sort((p, q) => dot(q[2], sky.star.dir) - dot(p[2], sky.star.dir))[0]; }

export function skyOf(w, k) {
  const { y, b } = parse(k), S = w.systems[y], kind = content(w, k).kind, body = bodyOf(w, k), L = body && lookOf(w, k.slice(0, k.indexOf(':'))), turn = L ? L.turn : SAME, h = heightOf(w, k, kind), here = centre(w, k), back = backOf(w, y);
  const star = L ? { ...L.star, dir: L.dir } : { ...starAt(S.star, Math.max(len(here), .02 * EDGE)), dir: len(here) ? nn(unit(here.map((x) => -x))) : [0, 1, 0] };
  // other bodies: bright points at their true directions. bright: light that comes back, by size, distance and phase. 1 is about our Venus
  const far = Object.keys(S.bodies).filter((q) => q !== b).map((q) => { const o = S.bodies[q], p = sun(o), v = p.map((x, i) => x - here[i]), d = len(v), R = ball(o) * WIDE, ph = angle(unit(p.map((x) => -x)), unit(v.map((x) => -x))), Q = lookOf(w, `${y}.${q}`); return { key: `${y}.${q}`, name: o.name, kind: o.kind, dir: nn(by(turn, unit(v))), dist: d, half: n(wide(R, d)), phase: n(ph), colour: Q.world.colours[0], bright: n(Math.min(3, (R / d) ** 2 * (1 + Math.cos(ph * D2R)) / 2 * Q.star.L / Q.star.d ** 2 * 1e8) ** .4) }; });
  // neighbour stars: the unit of `pos` does not matter, only the direction
  const near = Object.keys(w.systems).filter((q) => q !== y && w.systems[q].pos).map((q) => { const v = w.systems[q].pos.map((x, i) => x - (S.pos?.[i] || 0)), d = len(v); return d && { key: q, name: w.systems[q].name, star: w.systems[q].star, colour: heatColour(STAR[w.systems[q].star][0]), dir: nn(by(turn, unit(v))), dist: d }; }).filter(Boolean);
  const all = { hex: k, kind, height: h, star, body: null, night: false, ring: null, moons: [], far, near, turn, matter: L?.matter || null, p: { world: null, ring: null, moons: [], sun: { ...star }, sunAt: star.dir, sky: back } }; if (!L) return all;
  const [x, z] = flat(k), eye = [x, h, z], mine = L.moons.find((m) => m.hex === k); if (mine) { const a = share(`${L.id}/${k}/beside`) * TAU; eye[0] += Math.cos(a) * BESIDE; eye[2] += Math.sin(a) * BESIDE; }
  const from = (at) => at.map((v, i) => v - eye[i]), me = seen(L.R, from([0, 0, 0])); me.phase = n(angle(star.dir, me.dir.map((v) => -v))); Object.assign(all.body = me, { key: L.f, name: body.name, kind: body.kind, class: body.class, type: L.world.type });
  all.night = angle(star.dir, me.dir) < me.half; all.eye = nn(eye); all.season = L.season;
  if (L.ring) { const R = L.ring, d = Math.hypot(eye[0], eye[2]), t = -h / star.dir[1], q = t > 0 ? Math.hypot(eye[0] + star.dir[0] * t, eye[2] + star.dir[2] * t) : 0;
    // where: in it, over or under it, near its edge in the same plane or not, or beside it. shade: it stands between the eye and the star
    all.ring = { inner: R.inner, outer: R.outer, kind: R.kind, ice: R.ice, x: n((d - R.inner) / (R.outer - R.inner)), where: kind === 'ring' ? 'in' : d < R.inner || d > R.outer ? 'beside' : h > 0 ? 'over' : h < 0 ? 'under' : 'in', edge: Math.min(Math.abs(d - R.inner), Math.abs(d - R.outer)) < 1, shade: q > R.inner && q < R.outer }; }
  all.moons = L.moons.map((m) => ({ hex: m.hex, here: m === mine, ...seen(m.R, from(m.at)) })).map((m) => ({ ...m, phase: n(angle(star.dir, m.dir.map((v) => -v))), behind: m.dist > me.dist && angle(m.dir, me.dir) < me.half - m.half }));
  Object.assign(all.p, { world: { ...L.world, R: me.R, at: me.at, half: me.half, how: 'map' }, ring: L.ring && { ...L.ring, inside: all.ring.where !== 'beside', high: h || LIFT }, moons: L.moons.map((m, i) => ({ ...m.world, R: m.R, at: all.moons[i].at, a: m.a, air: 0, clouds: 0 })) });
  return all;
}
