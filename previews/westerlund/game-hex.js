// The hexes of the major bodies: where they are, what lies in them, what the player's sensors know of them. Pure functions of the seed, so the save holds only what somebody changed (w.hexes)
// A hex: 'y1.b3:4,-2' (star system, major body, the two axes of its field). Open space between the bodies: 'y1.o:4,-2', where a small engine cools; it is no field, and nothing is found there
import { place, placeTags } from './space-gen.js';
import { rel } from './game-core.js';
import { EDGE, GROUND, radius, share } from './game-stars.js';
import { where, whereHex } from './war-way.js';
export { EDGE };
export const WIDE = 2e7, SPACE = .075 * EDGE * Math.sqrt(3);          // m from one hex to the next, in a field and in open space. Samples
const S3 = Math.sqrt(3), TAU = Math.PI * 2;
export const isHex = (k) => typeof k === 'string' && /^\w+\.\w+:-?\d+,-?\d+$/.test(k);
const read = new Map(); // names that were read already. Everybody only reads what comes back
export const parse = (k) => { let o = read.get(k); if (!o) { const c1 = k.indexOf(':'), dot = k.indexOf('.'), cm = k.indexOf(',', c1 + 1); if (c1 < 0 || dot < 0 || dot > c1 || cm < 0) throw new TypeError(`invalid hex: ${k}`); const f = k.slice(0, c1), y = k.slice(0, dot), b = k.slice(dot + 1, c1), q = +k.slice(c1 + 1, cm), r = +k.slice(cm + 1); if (read.size > 20000) read.clear(); read.set(k, o = Object.freeze({ f, y, b, q, r })); } return o; };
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

// where a ship, a place or a hex is: its hex, and its point in the system (also when a ship is under way)
export const hexAt = (w, id) => (isHex(id) ? id : w.places[id] ? w.places[id].hex : w.ships[id] ? (w.ships[id].at == null ? whereHex(w, id) : hexAt(w, w.ships[id].at)) : null);
export const point = (w, id) => { if (w.ships[id] && w.ships[id].at == null) return where(w, id)?.point || null; const k = hexAt(w, id); return k ? centre(w, k) : null; };
// the places by hex. A place never moves, so the list is good until a new one is made (w.n counts all that is made)
const lists = new WeakMap(); export const placesAt = (w, k) => { let l = lists.get(w.places); if (!l || l.n !== w.n) { l = { n: w.n, at: new Map() }; const places = w.places; for (const p in places) { const h = places[p].hex; let a = l.at.get(h); if (!a) l.at.set(h, a = []); a.push(p); } lists.set(w.places, l); } return l.at.get(k) || []; };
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
const bands = (B, id) => { if (!B.ring) return null; const a = B.ring[0], b = Math.max(a + 2, B.ring[1]) /* old saves have rings without width */, g = a + (.45 + .25 * share(`${id}/gap`)) * (b - a); return { in: a, out: b, gap: b - a >= 5 && share(`${id}/gap?`) < .6 ? [g, g + 1.2] : null }; };
// inside a cloud: an ellipse, x and z in hexes
const within = (c, x, z) => { const s = Math.sin(c.turn), o = Math.cos(c.turn); return Math.hypot(((x - c.x) * o + (z - c.z) * s) / c.long, -(x - c.x) * s + (z - c.z) * o) < c.r; };
export function plan(w, f) { const dot = f.indexOf('.'), y = f.slice(0, dot), b = f.slice(dot + 1), S = w.systems[y], B = S?.bodies?.[b] || null, id = `${S.seed}/${S.rank}/${f}`, key = `${id}/${B.class}/${B.kind}/${B.moons}/${B.ring}`; let P = plans.get(key); if (P) return P; if (plans.size > 300) plans.clear(); const R = radius(B), T = THEME[B.kind], n = 2 + Math.floor(B.class * 1.5), all = T.reduce((a, t) => a + t[1], 0), clouds = [], moons = new Map();
  for (let i = 0; i < n; i++) { let k = share(`${id}/cloud${i}/k`) * all, kind = T[0][0]; for (const [q, m] of T) if ((k -= m) < 0) { kind = q; break; } const a = share(`${id}/cloud${i}/a`) * TAU, d = (.3 + .65 * Math.sqrt(share(`${id}/cloud${i}/d`))) * R * .9; clouds.push({ id: `c${i}`, kind, x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.2 + (.08 + .13 * share(`${id}/cloud${i}/r`)) * R, long: 1 + share(`${id}/cloud${i}/l`) * 1.6, turn: share(`${id}/cloud${i}/t`) * TAU }); }
  for (let i = 0; i < B.moons; i++) { const a = share(`${id}/moon${i}/a`) * TAU, d = GROUND[B.class] + 1.5 + (R - GROUND[B.class] - 2.5) * ((i + .6) / (B.moons + .4)); let k = outside(w, round(f, Math.cos(a) * d, Math.sin(a) * d)); for (let n = 1; moons.has(k) || !real(w, k) || deep(k) <= GROUND[B.class]; n++) k = round(f, Math.cos(a + n * .5) * d, Math.sin(a + n * .5) * d); moons.set(k, i); } P = { B, clouds, moons, id, f, ring: bands(B, id) }; plans.set(key, P); return P; }
// what the seed put there. near: hexes to the next place: people leave wrecks and lose containers near their stations
// what lies around a hex, whatever somebody left there: the body, a moon, the ring, a cloud, or nothing. small: with the small clouds near the places
export function base(w, k, small = true) { const p = parse(k); if (p.b === 'o') return { kind: 'quiet' }; const P = plan(w, p.f), x = p.q + p.r / 2, z = p.r * S3 / 2, h = Math.hypot(x, z), R = P.ring; if (size(p.q, p.r) <= GROUND[P.B.class]) return { kind: 'body' }; if (P.moons.has(k)) return { kind: 'moon', moon: P.moons.get(k) }; if (R && h >= R.in && h <= R.out && !(R.gap && h > R.gap[0] && h < R.gap[1])) return { kind: 'ring' }; const clouds = P.clouds; for (let i = 0; i < clouds.length; i++) if (within(clouds[i], x, z)) return { kind: clouds[i].kind, cloud: clouds[i].id }; if (small) { const lit = litter(w, p.f); for (let i = 0; i < lit.length; i++) if (within(lit[i], x, z)) return { kind: lit[i].kind, cloud: lit[i].id }; } return { kind: 'quiet' }; }
// what somebody lost there. near: hexes to the next place: people leave wrecks and lose containers near their stations
const lost = (w, k, near) => { const P = plan(w, fieldOf(k)), n = share(`${P.id}/${k}`), rare = near <= 4 ? .16 : near <= 9 ? .05 : .022; return n > 1 - rare ? ['signal', 'wreck', 'cache'][Math.floor((n - 1 + rare) / rare * 3)] || 'cache' : null; };
const natural = (w, k, near) => { const b = base(w, k).kind; return b === 'body' || b === 'moon' || parse(k).b === 'o' ? b : lost(w, k, near) || b; };
export const hidden = (p) => !!p.tags?.includes('state:hidden');
const nears = new WeakMap(), byField = (w) => { const places = w.places; let dark = 0, cnt = 0, sig = 0; for (const p in places) { cnt++; const P = places[p]; if (hidden(P)) dark++; else { const h = P.hex || ''; sig = (Math.imul(sig, 31) + h.length + (h.charCodeAt(h.length - 1) || 0)) | 0; } } const n = `${cnt}/${dark}/${sig}`; let l = nears.get(places); if (!l || l.n !== n) { l = { n, by: new Map(), small: new Map() }; for (const p in places) { if (hidden(places[p])) continue; const h = places[p].hex, f = fieldOf(h); let a = l.by.get(f); if (!a) l.by.set(f, a = []); a.push(h); } nears.set(places, l); } return l; }, nearest = (w, k) => { let d = 99; const a = byField(w).by.get(fieldOf(k)); if (a) for (let i = 0; i < a.length; i++) { const x = apart(a[i], k); if (x < d) d = x; } return d <= 4 ? 4 : d <= 9 ? 9 : 99; };
// three small clouds near each place: people build where there is something. They follow from the hex of the place
export function litter(w, f) { const l = byField(w); let L = l.small.get(f); if (!L) { const P = plan(w, f), T = THEME[P.B.kind]; L = []; for (const h of l.by.get(f) || []) { const [x, z] = flat(h); for (let i = 0; i < 3; i++) { const s = (q) => share(`${P.id}/${h}/${i}${q}`), a = (i + s('a')) / 3 * TAU, d = 1.9 + s('d') * 1.4; L.push({ id: `s${h.split(':')[1]}/${i}`, kind: T[s('k') < .7 ? 0 : 1][0], x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: .95 + s('r') * .55, long: 1 + s('l') * .5, turn: s('t') * TAU, small: h }); } } l.small.set(f, L); } return L; }
const what = (w, k) => { const n = natural(w, k, nearest(w, k)); return w.hexes[k]?.done && once(n) ? base(w, k).kind : n; };
export function content(w, k) {
  const here = placesAt(w, k), n = what(w, k), find = !w.hexes[k]?.done && (once(n) || MINE.has(n)), seed = Math.floor(share(`${w.systems[parse(k).y].seed}/${k}/field`) * 1e6);
  return { key: k, kind: here.length ? 'place' : n, places: here, dust: here.length ? w.places[here[0]].dust ?? .1 : DUST[n], find: find && !here.length ? n : null, seed };
}
export const bodySeed = (w, k) => `${w.systems[parse(k).y].seed}.${fieldOf(k)}`.slice(-24);
// the picture and the words of a hex, from the generator of places. Only for a hex that somebody looks at
export const scene = (w, k, kind = shown(w, k)) => { const p0 = placesAt(w, k).find((q) => !hidden(w.places[q])), f = w.places[p0]?.kind === 'gate' ? 'quiet' : p0 ? 'ring' : FAMILY[kind], p = place(bodySeed(w, k), f); return { seed: p.seed, family: f, tags: placeTags(p) }; };
// ---- what the player knows of a hex, by distance and by friends. 2: what it is. 1: there is something. 0: nothing. Moons, the ring, the large clouds and the body itself everybody can see, so a find in them that is not known looks like them
export const SENSE = { near: 4, far: 9, friend: 5 };                   // sample: hexes
const pals = (w, f) => { const out = [], places = w.places; for (const k in places) { const p = places[k]; if (p.own && fieldOf(p.hex) === f) { const r = rel(w, 'me', p.own); if (r === 'trade' || r === 'ally' || r === 'own') out.push(p.hex); } } return out; }, plain = (w, k, n) => !once(n) && base(w, k, false).kind === n && n !== 'quiet';
// what the sensors tell, without what everybody can see from far away
export function sensed(w, k, from, friends = pals(w, fieldOf(k))) { if (w.hexes[k]?.seen != null) return 2; const d = from ? apart(from, k) : Infinity; return d <= SENSE.near || friends.some((h) => apart(h, k) <= SENSE.friend) ? 2 : d <= SENSE.far ? 1 : 0; }
export const known = (w, k, from, friends, n = null) => (plain(w, k, n ?? what(w, k)) ? 2 : sensed(w, k, from, friends));
// the hex as the player knows it, for every answer to the screen. n: as known(). A find in the ring that is out of reach is only the ring, with n = 2 as for each other hex there, so nobody sees a difference. from undefined: all of it
export function seenAs(w, k, from) { const all = from === undefined, kind = shown(w, k), n = all || kind === 'place' ? 2 : known(w, k, from), big = base(w, k, all || sensed(w, k, from) === 2).kind, take = (q) => (!w.hexes[k]?.done && (once(q) || MINE.has(q)) ? q : null); return n === 2 ? { n, kind, find: take(kind) } : !n && big !== 'quiet' ? { n: 2, kind: big, find: take(big) } : { n, kind: n && kind !== 'quiet' ? 'something' : n ? 'quiet' : 'unknown', find: null }; }
// the word for the player: a hidden place looks like the hex around it
export const shown = (w, k) => { const p = placesAt(w, k); return p.some((q) => !hidden(w.places[q])) ? 'place' : what(w, k); };
// what the map of one field shows: [key, kind], '' for an empty hex, '?' for something unknown. Places have their own list
export function chart(w, f, from) { const near = pals(w, f), out = []; for (const k of grid(w, f)) { if (placesAt(w, k).some((p) => !hidden(w.places[p]))) continue; const c = what(w, k), n = known(w, k, from, near, c), big = n < 2 ? base(w, k, false).kind : c; if (c === 'body') continue; if (n === 2) out.push([k, c === 'quiet' ? '' : c]); else if (n && c !== 'quiet' && c !== big) out.push([k, '?']); else if (big !== 'quiet') out.push([k, big]); } return out; }
