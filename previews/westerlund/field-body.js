// What the near things of a fight are made of and how the light falls, from the description of the body in space-gen.js: place(seed, family). The sky and the field both read this file, so the ring under a ship is the ring in the sky.
// Pure: no three.js, no drawing. x: a place across a ring, 0 at its inner edge, 1 at its outer edge
import { fb, rnd } from './noise.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], less = (a, n) => a.map((x, i) => x - n[i] * dot(a, n)), seedOf = (s) => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
// '#rrggbb' to the numbers that light works with, and back
export const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }), hex = (l) => `#${l.map((c) => Math.round(255 * clamp(c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join('')}`, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

// ---------- the ring. A young ring also has clumps along its circle (arc, in the shader of the far ring): this formula leaves them out. thick: how much of the full depth is at x, 0 to 1. tone: 0 the first colour, 1 the second
export function across(g, x) {
  const z = g.shift, big = fb(x * 5 + z, 1.3, .7, 3), mid = fb(x * 31 + z, 4.1, 2.2, 3), fine = fb(x * 170 + z, 8.7, 3.1, 2); let t = g.threads ? 0 : g.kind === 'dusty' ? .5 + (big - .44) * 1.2 : clamp((big - .27) * 2.6) * .75 + (mid - .44) * .9 + (fine - .37) * .5;
  if (g.threads) for (const [q, w, k] of g.threads) t = Math.max(t, k * Math.exp(-(((x - q) / w) ** 2)) * (.7 + mid)); t = clamp(t, g.threads ? 0 : .03, 1);
  for (const [q, w, k] of g.gaps) { const y = Math.abs(x - q) / w; if (y < 1.6) { t *= 1 - k * clamp((1.25 - y) * 4); if (y > 1.05 && !g.threads) t = Math.min(1, t * 1.25); } } if (!g.threads) t *= clamp(x * 26) * clamp((1 - x) * 40); return { thick: clamp(t), tone: clamp((mid - .3) * 1.7 + (big - .44)) };
}
export const DEPTH = 1.6;                                             // the picture of the ring in space-gen.js multiplies its depth by this
// what a ring of each kind is made of. half: half of its thickness, m. pieces: radius of the smallest and the largest, m, and how many (1: all that the picture can hold). Samples: real rings are about 10 m thick, with ice from 1 cm to 10 m
const STUFF = { broad: [9, .7, 9, .9], threads: [7, 1, 13, .8], young: [13, 2, 22, 1], dusty: [12, .4, 2.5, .35], vast: [11, .8, 11, .9] };
export function ringAt(g, x) { const { thick, tone } = across(g, x), [half, r0, r1, many] = STUFF[g.kind]; return { x: +x.toFixed(5), kind: g.kind, ice: g.ice, colours: g.colours, colour: hex(mix(lin(g.colours[0]), lin(g.colours[1]), tone)), tau: +(g.depth * DEPTH * thick).toFixed(4), half, fine: g.fine, pieces: { shape: g.ice ? 'block' : 'lump', r0, r1, many: +(many * (.4 + .6 * thick)).toFixed(3) } }; }
// A hex is far wider than a fight. The fight stands at a place of the hex where the ring hides a ship, when the hex has one. wide: the part of the ring that one hex covers, r: random numbers
export const HIDES = .3; export function spot(g, x, wide, r) { let best = 0, max = -1; for (let i = 0; i < 48; i++) { const q = clamp(x + (r() - .5) * wide, .002, .998), t = across(g, q).thick * g.depth * DEPTH; if (t >= HIDES) return q; if (t > max) { max = t; best = q; } } return best; }

// ---------- what else is near. The body decides it, not the hex: all rocks round one world are of one kind
const ICE = [['#a9c8d6', '#6d98ac'], ['#d4dade', '#a4b0b8'], ['#9c9890', '#5a5650']], ROCK = [['#8a8278', '#4c4640'], ['#7c6450', '#40322a'], ['#4a4644', '#242222'], ['#8a543c', '#4a2c22'], ['#a89c88', '#6c6252']];
export function matter(p) { const r = rnd(seedOf(`${p.seed}/matter`)), f = p.field, w = p.world, g = p.ring, one = (l) => l[Math.floor(r() * l.length)], i = one(ICE), k = one(ROCK), moon = p.moons?.[0]?.colours, solid = w && w.type !== 'gas' ? w.colours : null;
  return { ice: f?.ice ? f.colours : g?.ice ? g.colours : i, rock: f && !f.ice ? f.colours : g && !g.ice ? g.colours : solid && w.type !== 'ocean' && w.type !== 'ice' ? solid.slice(0, 2) : k, moon: (moon || solid || k).slice(0, 2), gas: w?.type === 'gas' ? [w.colours[1], w.colours[0]] : p.sky.colours, dust: g?.colours[0] || (f || {}).colours?.[0] || k[0] }; }

// ---------- how the sky is turned for the fight: x to the enemy, y up. The heading of a fight is free, the plane of a ring is not
// axes: three rows. A direction v of place() becomes [dot(axes[0], v), dot(axes[1], v), dot(axes[2], v)]
export const turn = (axes, v) => axes.map((a) => dot(a, v)), BEHIND = unit([-.5, .52, .69]);
const about = (a, k, c, s) => { const d = dot(a, k), q = cross(k, a); return a.map((x, i) => x * c + q[i] * s + k[i] * d * (1 - c)); }; // a, turned round the axis k
export function heading(p, { kind = '' } = {}) {
  const s = unit(p.sunAt), w = p.world && unit(p.world.at), ring = kind === 'ring' && p.ring, half = p.world?.half ?? 0, want = clamp(half * .8 + 6, 14, 42) * Math.PI / 180; let first;
  if (ring) { const n = unit(p.ring.n).map((x) => x * (dot(p.ring.n, s) < 0 ? -1 : 1)), h = less(s, n), x = unit(Math.hypot(...h) > .02 ? h.map((q) => -q) : less(Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 0, 1], n)); first = [x, n, cross(x, n)]; } // over the ring, the sun behind the player
  else { const to = kind === 'sun' ? unit([0, .25, 1]) : BEHIND, frame = (n) => { const u = unit(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)); return [n, u, cross(n, u)]; }, F = frame(to), S = frame(s); first = [0, 1, 2].map((j) => [0, 1, 2].map((k) => F[0][j] * S[0][k] + F[1][j] * S[1][k] + F[2][j] * S[2][k])); }
  const pole = ring ? [0, 1, 0] : turn(first, s); let best = null, low = Infinity; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => about(e, pole, c, q)), axes = R.map((e) => [0, 1, 2].map((k) => e[0] * first[0][k] + e[1] * first[1][k] + e[2] * first[2][k])), S = turn(axes, s), W = w && turn(axes, w), bad = Math.max(0, S[0] + .05) * 5 + (W ? Math.abs(Math.acos(clamp(W[0], -1, 1)) - want) + Math.max(0, Math.abs(W[1]) - .5) : 0) + (W || !ring ? 0 : S[0] + 1); if (bad < low - 1e-9) { low = bad; best = axes; } }
  return { axes: best, sun: turn(best, s), world: w && turn(best, w) };
}
// the light of the star at the fight. night: the body stands before the star
export function light(p, kind) { const s = unit(p.sunAt), w = p.world, b = w ? dot(w.at, s) : -1, night = !!w && (p.light === 'eclipse' || b > 0 && Math.hypot(...less(w.at, s)) < w.R * .99); return { colour: p.sun?.colour || '#8fa4c8', power: +(kind !== 'sun' && (p.light === 'dark' || night) ? .35 : clamp(p.power ?? 1, .55, 1.15)).toFixed(3), night }; }
// all of it for one hex, in the form that skyOf() gives as content.sky. x: place of the hex across the ring, wide: how much of the ring it covers
// Without x the place is where the viewer of place() stands. With x the world moves to the distance that belongs to it, so its size and its shadow are right too
export const standAt = (p, x) => { const w = p.world, g = p.ring, d = w.R * (g.r0 + (g.r1 - g.r0) * x), u = unit(less(w.at, unit(g.n))); return { ...p, world: { ...w, at: u.map((c) => c * d), half: Math.asin(Math.min(.98, w.R / d)) * 180 / Math.PI } }; };
export function nearOf(p, { kind = '', x = null, wide = .02, seed = 0 } = {}) { const g = p.ring, r = rnd(seedOf(`${p.seed}/${seed}/spot`)), q = g && kind === 'ring' ? spot(g, x ?? clamp((Math.hypot(...p.world.at) / p.world.R - g.r0) / (g.r1 - g.r0)), wide, r) : x ?? .5; if (g && kind === 'ring') p = standAt(p, q); const h = heading(p, { kind }); return { matter: { ...matter(p), ring: g ? ringAt(g, q) : null }, fight: { ...h, ...light(p, kind) } }; }
