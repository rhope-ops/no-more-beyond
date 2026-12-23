// The hexes of a star system: where they are, what lies in them, what the player's sensors know of them. Pure functions of the seed, so the save holds only what somebody changed (w.hexes).
// The key of a hex: 'y1:3,-2' (system, then the two axes of the grid). The edge of a system lies 1 EDGE from its star
import { place, placeTags } from './space-gen.js';
import { rel } from './game-core.js';
export const EDGE = 4.5e12, SIDE = .075 * EDGE, WIDE = 1.12;          // m: 1 on the map of the war, about the orbit of Neptune. SIDE: of one hex. WIDE: the grid goes a little over the edge. Samples
const S3 = Math.sqrt(3), hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return h >>> 0; }, share = (s) => hash(s) / 4294967296;
export const isHex = (k) => typeof k === 'string' && /^\w+:-?\d+,-?\d+$/.test(k);
export const parse = (k) => { const [y, c] = k.split(':'), [q, r] = c.split(',').map(Number); return { y, q, r }; };
export const centre = (k) => { const { q, r } = parse(k); return [SIDE * S3 * (q + r / 2), 0, SIDE * 1.5 * r]; };
export const hexOf = (y, pos) => { const r = pos[2] / SIDE / 1.5, q = pos[0] / SIDE / S3 - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), x = Math.abs(a - q), v = Math.abs(b - r), z = Math.abs(c - s); if (x > v && x > z) a = -b - c; else if (v > z) b = -a - c; return `${y}:${a + 0},${b + 0}`; };
export const apart = (a, b) => { const p = parse(a), q = parse(b); return p.y !== q.y ? Infinity : (Math.abs(p.q - q.q) + Math.abs(p.r - q.r) + Math.abs(p.q + p.r - q.q - q.r)) / 2; };
export const around = (k, n) => { const { y, q, r } = parse(k), l = []; for (let a = -n; a <= n; a++) for (let b = Math.max(-n, -a - n); b <= Math.min(n, -a + n); b++) l.push(`${y}:${q + a},${r + b}`); return l; };
const inside = (k) => { const p = centre(k); return Math.hypot(p[0], p[2]) <= WIDE * EDGE; };
const grids = new Map(); export const grid = (y) => { if (!grids.has(y)) grids.set(y, around(`${y}:0,0`, 11).filter((k) => inside(k))); return grids.get(y); };

// where a ship, a place or a hex is: its hex, and its point
export const hexAt = (w, id) => (isHex(id) ? id : w.places[id] ? hexOf(w.places[id].system, w.places[id].pos) : w.ships[id] ? (w.ships[id].at == null ? null : hexAt(w, w.ships[id].at)) : null);
export const point = (w, id) => (isHex(id) ? centre(id) : w.places[id] ? w.places[id].pos : w.ships[id]?.at != null ? point(w, w.ships[id].at) : null);

// ---- what lies there. Most hexes are quiet. Samples: how often each thing comes, and how much dust hides a ship
const MANY = [['quiet', 62], ['rocks', 12], ['ice', 7], ['dust', 7], ['wreck', 4], ['cache', 3], ['signal', 5]], SUM = MANY.reduce((n, m) => n + m[1], 0), DUST = { quiet: .02, rocks: .3, ice: .25, dust: .7, wreck: .1, cache: .05, signal: .1, place: .1 };
export const FAMILY = { quiet: 'quiet', rocks: 'belt', ice: 'comet', dust: 'rogue', wreck: 'quiet', cache: 'quiet', signal: 'quiet' };
export const WORD = { quiet: 'Empty space', rocks: 'Rocks', ice: 'Ice', dust: 'Dust cloud', wreck: 'An old wreck', cache: 'Drifting containers', signal: 'A call for help' };
// what the seed put there. Kept, because it never changes
const made = new Map(), natural = (seed, k) => { const id = `${seed}/${k}`; let v = made.get(id); if (!v) { if (made.size > 5000) made.clear(); let n = share(`${id}/what`) * SUM; for (const [q, m] of MANY) if ((n -= m) < 0) { v = q; break; } made.set(id, v); } return v; };
const once = (n) => n === 'wreck' || n === 'cache' || n === 'signal', what = (w, k) => { const n = natural(w.systems[parse(k).y].seed, k); return w.hexes[k]?.done && once(n) ? 'quiet' : n; };
export function content(w, k) {
  const here = Object.keys(w.places).filter((p) => hexAt(w, p) === k), seed = w.systems[parse(k).y].seed, n = natural(seed, k), find = !w.hexes[k]?.done && (once(n) || n === 'rocks' || n === 'ice');
  return { key: k, kind: here.length ? 'place' : what(w, k), places: here, dust: here.length ? w.places[here[0]].dust : DUST[n], find: find && !here.length ? n : null, seed: hash(`${seed}/${k}/field`) % 1e6 };
}
// the picture and the words of a hex, from the generator of places. Only for a hex that somebody looks at
export const scene = (w, k) => { const c = content(w, k), f = w.places[c.places[0]]?.kind === 'gate' ? 'quiet' : c.places.length ? 'ring' : FAMILY[c.kind], p = place(`${w.systems[parse(k).y].seed}.${k}`, f); return { seed: p.seed, family: f, tags: placeTags(p) }; };
// what a fight there takes with it (makeField of the movement session): what the hex holds, and what an earlier fight left
export const field = (w, k, war = false) => { const c = content(w, k), left = Object.entries(w.ships).filter(([s, q]) => q.state === 'wreck' && hexAt(w, s) === k).map(([id, q]) => ({ kind: 'wreck', id, hull: q.hull })); return { content: { kind: c.kind, dust: c.dust, left }, seed: c.seed, war }; };

// ---- what the player knows of a hex, by distance and by friends. 2: what it is. 1: there is something. 0: nothing
export const SENSE = { near: 2, far: 4, friend: 2 };                   // sample: hexes
const pals = (w) => Object.keys(w.places).filter((p) => w.places[p].own && ['trade', 'ally', 'own'].includes(rel(w, 'me', w.places[p].own))).map((p) => hexAt(w, p));
export function known(w, k, from, friends = pals(w)) { if (w.hexes[k]?.seen != null) return 2; const d = from ? apart(from, k) : Infinity; return d <= SENSE.near || friends.some((h) => apart(h, k) <= SENSE.friend) ? 2 : d <= SENSE.far ? 1 : 0; }
// what the map of the player shows: [key, kind], '' for an empty hex, '?' for something unknown. Places have their own list
export function chart(w, from) { const y = from ? parse(from).y : Object.keys(w.systems)[0], near = pals(w), taken = new Set(Object.keys(w.places).map((p) => hexAt(w, p))), out = []; for (const k of grid(y)) { const n = taken.has(k) ? 0 : known(w, k, from, near); if (!n) continue; const c = what(w, k); if (n === 2) out.push([k, c === 'quiet' ? '' : c]); else if (c !== 'quiet') out.push([k, '?']); } return out; }
