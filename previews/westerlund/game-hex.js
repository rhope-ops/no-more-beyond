// The hexes of the major bodies: where they are, what lies in them, what the player's sensors know of them. Pure functions of the seed, so the save holds only what somebody changed (w.hexes)
// A hex: 'y1.b3:4,-2' (star system, major body, the two axes of its field). Open space between the bodies: 'y1.o:4,-2', where a small engine cools; it is no field, and nothing is found there
import { place, placeTags } from './space-gen.js';
import { rel } from './game-core.js';
import { EDGE, GROUND, radius, share } from './game-stars.js';
export { EDGE };
export const WIDE = 1e8, SPACE = .075 * EDGE * Math.sqrt(3);          // m from one hex to the next, in a field and in open space. Samples
const S3 = Math.sqrt(3), TAU = Math.PI * 2;
export const isHex = (k) => typeof k === 'string' && /^\w+\.\w+:-?\d+,-?\d+$/.test(k);
export const parse = (k) => { const [f, c] = k.split(':'), [y, b] = f.split('.'), [q, r] = c.split(',').map(Number); return { f, y, b, q, r }; };
export const fieldOf = (k) => k.slice(0, k.indexOf(':'));
export const bodyOf = (w, k) => { const { y, b } = parse(k); return w.systems[y]?.bodies?.[b] || null; };
export const real = (w, k) => { if (!isHex(k)) return false; const { y, b, q, r } = parse(k); if (!w.systems[y]) return false; if (b === 'o') return true; const B = w.systems[y].bodies[b]; return !!B && size(q, r) <= radius(B); };
const size = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
export const deep = (k) => { const { q, r } = parse(k); return size(q, r); };   // hexes from the middle
// the point of a hex in its field, in hexes: x to the right, z down
export const flat = (k) => { const { q, r } = parse(k); return [q + r / 2, r * S3 / 2]; };
export const sun = (B) => [Math.cos(B.angle * TAU) * B.orbit * EDGE, 0, Math.sin(B.angle * TAU) * B.orbit * EDGE];
export const centre = (w, k) => { const { b } = parse(k), [x, z] = flat(k); if (b === 'o') return [x * SPACE, 0, z * SPACE]; const s = sun(bodyOf(w, k)); return [s[0] + x * WIDE, 0, s[2] + z * WIDE]; };
export const round = (f, x, z) => { const r = z / (S3 / 2), q = x - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), i = Math.abs(a - q), j = Math.abs(b - r), l = Math.abs(c - s); if (i > j && i > l) a = -b - c; else if (j > l) b = -a - c; return `${f}:${a + 0},${b + 0}`; };
export const open = (y, pos) => round(`${y}.o`, pos[0] / SPACE, pos[2] / SPACE);
// hexes between two hexes of one field. Two fields have no such number
export const apart = (a, b) => { const p = parse(a), q = parse(b); return p.f !== q.f ? Infinity : size(p.q - q.q, p.r - q.r); };
export const around = (k, n) => { const { f, q, r } = parse(k), l = []; for (let a = -n; a <= n; a++) for (let b = Math.max(-n, -a - n); b <= Math.min(n, -a + n); b++) l.push(`${f}:${q + a},${r + b}`); return l; };
const grids = new Map(); export const grid = (w, f) => { const B = bodyOf(w, `${f}:0,0`), n = radius(B), id = `${f}/${n}`; if (!grids.has(id)) { if (grids.size > 40) grids.clear(); grids.set(id, around(`${f}:0,0`, n)); } return grids.get(id); };
export const fields = (w, y) => Object.keys(w.systems[y].bodies).map((b) => `${y}.${b}`);

// where a ship, a place or a hex is: its hex, and its point in the system
export const hexAt = (w, id) => (isHex(id) ? id : w.places[id] ? w.places[id].hex : w.ships[id] ? (w.ships[id].at == null ? null : hexAt(w, w.ships[id].at)) : null);
export const point = (w, id) => { const k = hexAt(w, id); return k ? centre(w, k) : null; };
// the places by hex. A place never moves, so the list is good until a new one is made (w.n counts all that is made)
const lists = new WeakMap(); export const placesAt = (w, k) => { let l = lists.get(w.places); if (!l || l.n !== w.n) { l = { n: w.n, at: new Map() }; for (const p in w.places) { const h = w.places[p].hex; l.at.set(h, [...(l.at.get(h) || []), p]); } lists.set(w.places, l); } return l.at.get(k) || []; };
// a hex that is not inside the body, moved out from its middle when it is
export const outside = (w, k) => { const B = bodyOf(w, k); if (!B) return k; const g = GROUND[B.class] + 1; let d = deep(k); if (d >= g) return k; let [x, z] = flat(k); if (!d) x = 1; const f = fieldOf(k); for (let i = 1; i < 30; i++) { const l = Math.hypot(x, z), q = round(f, x / l * (g + i * .5), z / l * (g + i * .5)); d = deep(q); if (d >= g) return q; } return `${f}:${g},0`; };
// the next hex near a place where something new can stand
export const free = (w, k) => { for (let n = 2; n < 12; n++) for (const q of around(k, n)) if (apart(q, k) === n && real(w, q) && deep(q) > GROUND[bodyOf(w, q)?.class ?? 0] && !placesAt(w, q).length) return q; return null; };

// ---- what lies there. Each field has its own character: a ring, moons, and clouds of one or two kinds that lie together, not single hexes at random. So a player learns a field, and most of it far from any place is quiet
// theme: what the clouds of a field are made of, by the kind of the body. Samples
const THEME = { gas: [['gas', 4], ['ice', 3], ['dust', 2]], ice: [['ice', 5], ['rocks', 2]], rock: [['rocks', 5], ['dust', 2]], sea: [['rocks', 3], ['ice', 1]], lava: [['dust', 4], ['rocks', 3]] };
const DUST = { quiet: .02, rocks: .3, ice: .25, dust: .7, gas: .5, ring: .35, moon: .15, wreck: .1, cache: .05, signal: .1, place: .1, body: 0 };
export const FAMILY = { quiet: 'quiet', rocks: 'belt', ice: 'comet', dust: 'rogue', gas: 'storm', ring: 'ring', moon: 'ring', wreck: 'quiet', cache: 'quiet', signal: 'quiet', body: 'ring' };
export const WORD = { quiet: 'Empty space', rocks: 'Rocks', ice: 'Ice', dust: 'Dust cloud', gas: 'Gas from the giant', ring: 'The ring', moon: 'A moon', wreck: 'An old wreck', cache: 'Drifting containers', signal: 'A call for help', body: 'The world itself' };
const once = (n) => n === 'wreck' || n === 'cache' || n === 'signal', MINE = new Set(['rocks', 'ice', 'gas', 'ring', 'moon']);
const plans = new Map(); // of each field: its clouds and its moons. Never saved
function plan(w, f) { const S = w.systems[f.split('.')[0]], id = `${S.seed}/${S.rank}/${f}`; let P = plans.get(id); if (P) return P; if (plans.size > 300) plans.clear(); const B = bodyOf(w, `${f}:0,0`), R = radius(B), T = THEME[B.kind], n = 2 + Math.floor(B.class * 1.5), all = T.reduce((a, t) => a + t[1], 0), clouds = [], moons = new Set();
  for (let i = 0; i < n; i++) { let k = share(`${id}/cloud${i}/k`) * all, kind = T[0][0]; for (const [q, m] of T) if ((k -= m) < 0) { kind = q; break; } const a = share(`${id}/cloud${i}/a`) * TAU, d = (.3 + .65 * Math.sqrt(share(`${id}/cloud${i}/d`))) * R * .9; clouds.push({ kind, x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.2 + (.08 + .13 * share(`${id}/cloud${i}/r`)) * R, long: 1 + share(`${id}/cloud${i}/l`) * 1.6, turn: share(`${id}/cloud${i}/t`) * TAU }); }
  for (let i = 0; i < B.moons; i++) { const a = share(`${id}/moon${i}/a`) * TAU, d = GROUND[B.class] + 1.5 + (R - GROUND[B.class] - 2.5) * ((i + .6) / (B.moons + .4)); moons.add(outside(w, round(f, Math.cos(a) * d, Math.sin(a) * d))); } P = { B, clouds, moons, id }; plans.set(id, P); return P; }
export const moonsOf = (w, f) => [...plan(w, f).moons]; // the hexes with a moon
// what the seed put there. near: hexes to the next place: people leave wrecks and lose containers near their stations
const made = new Map(); function natural(w, k, near) { const { f, b } = parse(k); if (b === 'o') return 'quiet'; const P = plan(w, f), id = `${P.id}${k}/${near}`; let v = made.get(id); if (v) return v; if (made.size > 30000) made.clear(); const [x, z] = flat(k), d = deep(k), n = share(`${P.id}/${k}`), B = P.B; v = 'quiet';
  if (d <= GROUND[B.class]) v = 'body'; else if (P.moons.has(k)) v = 'moon'; else { const h = Math.hypot(x, z), rare = near <= 4 ? .16 : near <= 9 ? .05 : .022; if (n > 1 - rare) v = ['signal', 'wreck', 'cache'][Math.floor((n - 1 + rare) / rare * 3)] || 'cache'; else if (B.ring && h >= B.ring[0] && h <= B.ring[1] && n < .8) v = 'ring'; else for (const c of P.clouds) { const s = Math.sin(c.turn), o = Math.cos(c.turn), u = ((x - c.x) * o + (z - c.z) * s) / c.long, t = -(x - c.x) * s + (z - c.z) * o; if (Math.hypot(u, t) < c.r * (.55 + .5 * n)) { v = c.kind; break; } } if (v === 'quiet' && near <= 4 && n < .3) v = THEME[B.kind][n < .2 ? 0 : 1][0]; }
  made.set(id, v); return v; }
export const hidden = (p) => !!p.tags?.includes('state:hidden');
const nears = new WeakMap(), nearest = (w, k) => { const n = `${w.n}/${Object.values(w.places).filter(hidden).length}`; let l = nears.get(w.places); if (!l || l.n !== n) { l = { n, by: new Map() }; for (const p in w.places) { const h = w.places[p].hex, f = fieldOf(h); if (hidden(w.places[p])) continue; l.by.set(f, [...(l.by.get(f) || []), h]); } nears.set(w.places, l); } let d = 99; for (const h of l.by.get(fieldOf(k)) || []) d = Math.min(d, apart(h, k)); return d <= 4 ? 4 : d <= 9 ? 9 : 99; };
const what = (w, k) => { const n = natural(w, k, nearest(w, k)); return w.hexes[k]?.done && once(n) ? 'quiet' : n; };
export function content(w, k) {
  const here = placesAt(w, k), n = natural(w, k, nearest(w, k)), find = !w.hexes[k]?.done && (once(n) || MINE.has(n)), seed = Math.floor(share(`${w.systems[parse(k).y].seed}/${k}/field`) * 1e6);
  return { key: k, kind: here.length ? 'place' : what(w, k), places: here, dust: here.length ? w.places[here[0]].dust ?? .1 : DUST[n], find: find && !here.length ? n : null, seed };
}
// the picture and the words of a hex, from the generator of places. Only for a hex that somebody looks at
export const scene = (w, k) => { const c = content(w, k), f = w.places[c.places[0]]?.kind === 'gate' ? 'quiet' : c.places.length ? 'ring' : FAMILY[c.kind], p = place(`${w.systems[parse(k).y].seed}.${k}`.slice(-24), f); return { seed: p.seed, family: f, tags: placeTags(p) }; };
// what a fight there takes with it (makeField of the movement session): what the hex holds, and what an earlier fight left
export const field = (w, k, war = false) => { const c = content(w, k), p = w.places[c.places[0]], left = Object.entries(w.ships).filter(([s, q]) => q.state === 'wreck' && hexAt(w, s) === k).map(([id, q]) => ({ kind: 'wreck', id, hull: q.hull })); return { content: { kind: c.kind, what: p ? (p.kind === 'gate' ? 'gate' : 'station') : null, own: p?.own ?? null, dust: c.dust, body: scene(w, k), left }, seed: c.seed, war }; };

// ---- what the player knows of a hex, by distance and by friends. 2: what it is. 1: there is something. 0: nothing. Moons, the ring and the body itself everybody can see
export const SENSE = { near: 4, far: 9, friend: 5 };                   // sample: hexes
const pals = (w, f) => Object.values(w.places).filter((p) => p.own && fieldOf(p.hex) === f && ['trade', 'ally', 'own'].includes(rel(w, 'me', p.own))).map((p) => p.hex), plain = (n) => n === 'moon' || n === 'ring' || n === 'body';
export function known(w, k, from, friends = pals(w, fieldOf(k)), n = null) { if (w.hexes[k]?.seen != null) return 2; const d = from ? apart(from, k) : Infinity; return d <= SENSE.near || friends.some((h) => apart(h, k) <= SENSE.friend) || plain(n ?? what(w, k)) ? 2 : d <= SENSE.far ? 1 : 0; }
// the word for the player: a hidden place looks like the hex around it
export const shown = (w, k) => { const p = placesAt(w, k); return p.some((q) => !hidden(w.places[q])) ? 'place' : what(w, k); };
// what the map of one field shows: [key, kind], '' for an empty hex, '?' for something unknown. Places have their own list
export function chart(w, f, from) { const near = pals(w, f), out = []; for (const k of grid(w, f)) { if (placesAt(w, k).some((p) => !hidden(w.places[p]))) continue; const c = what(w, k), n = known(w, k, from, near, c); if (!n || c === 'body') continue; if (n === 2) out.push([k, c === 'quiet' ? '' : c]); else if (c !== 'quiet') out.push([k, '?']); } return out; }
