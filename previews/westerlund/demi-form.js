// The Demiurges: the form of all their works, as numbers. No three.js, so it also runs in node.
// One rule: a work is one thick mass with one opening through it. The mass is cut into long blocks. Shut, the blocks fill the mass exactly. Each block moves in one straight line, and that sets the opening.
//   work(seed, { size, mass, sides, cuts, state })  -> a plain description with all its blocks. The same seed gives the same work
//   radii(w, t)        -> how far each length is open at second t of its waking (metres)
//   describe(w), workTags(w)   what a person sees, and the words for quests
// Units: metres. x = the way through. A solid is a list of flat faces { p: [[x, y, z], ...] seen from outside, k }
//   k: 0 old outer face, 1 cut between two blocks, 2 broken face, 3 narrow edge, 4 wall of the opening
const { abs, hypot, sign, max, min, PI, cos, sin, tan, round, floor } = Math, EPS = 1e-9;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const mixP = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const random = (seed) => { let s = 2166136261; for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- solids
export const area = (P) => { let s = [0, 0, 0]; for (let i = 2; i < P.length; i++) s = add(s, cross(sub(P[i - 1], P[0]), sub(P[i], P[0]))); return hypot(...s) / 2; };
export const normal = (F) => { let s = [0, 0, 0]; const P = F.p; for (let i = 2; i < P.length; i++) s = add(s, cross(sub(P[i - 1], P[0]), sub(P[i], P[0]))); return unit(s); };
export const box = (x0, x1, y0, y1, z0, z1, k = 0) => [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]]].map((p) => ({ p, k }));
// keeps the part with N.p <= d. The new face gets the kind k
export function half(S, N, d, k) {
  const l = hypot(...N), n = N.map((v) => v / l), e = d / l, big = S.reduce((m, F) => max(m, ...F.p.flat().map(abs)), 0) || 1, eps = big * EPS, out = [], rim = [];
  for (const F of S) { const P = []; F.p.forEach((a, i) => { const b = F.p[(i + 1) % F.p.length], u = dot(n, a) - e, v = dot(n, b) - e; if (u <= eps) P.push(a); if ((u > eps && v < -eps) || (u < -eps && v > eps)) P.push(mixP(a, b, u / (u - v))); }); if (P.length > 2 && area(P) > big * big * 1e-14) out.push({ p: P, k: F.k }); }
  for (const F of out) for (const p of F.p) if (abs(dot(n, p) - e) < eps * 50 && !rim.some((q) => hypot(...sub(p, q)) < eps * 50)) rim.push(p);
  if (rim.length > 2 && !out.some((F) => F.p.every((p) => abs(dot(n, p) - e) < eps * 50))) { const c = rim.reduce((a, q) => add(a, q, 1 / rim.length), [0, 0, 0]), U = unit(sub(rim[0], c)), W = cross(n, U); out.push({ p: rim.map((q) => { const g = sub(q, c); return [Math.atan2(dot(g, W), dot(g, U)), q]; }).sort((a, b) => a[0] - b[0]).map((q) => q[1]), k }); }
  return out.length > 3 ? out : []; }
export const volume = (S) => S.reduce((s, F) => { for (let i = 2; i < F.p.length; i++) s += dot(F.p[0], cross(F.p[i - 1], F.p[i])) / 6; return s; }, 0);
export const middle = (S) => { const P = S.flatMap((F) => F.p); return P.reduce((a, p) => add(a, p, 1 / P.length), [0, 0, 0]); };
export const moved = (S, v) => S.map((F) => ({ p: F.p.map((p) => add(p, v)), k: F.k }));
export const turned = (S, at, ax, ang) => { const u = unit(ax), c = cos(ang), s = sin(ang); return S.map((F) => ({ k: F.k, p: F.p.map((p) => { const d = sub(p, at), w = cross(u, d), k = dot(u, d) * (1 - c); return [0, 1, 2].map((i) => at[i] + d[i] * c + w[i] * s + u[i] * k); }) })); };
export const extent = (S, N) => { let a = Infinity, b = -Infinity; for (const F of S) for (const p of F.p) { const d = dot(N, p); a = min(a, d); b = max(b, d); } return [a, b]; };
const dirs = (S) => { const l = []; for (const F of S) F.p.forEach((a, i) => { const d = unit(sub(F.p[(i + 1) % F.p.length], a)); if (!l.some((q) => abs(dot(q, d)) > .99999)) l.push(d); }); return l; };
// how deep two closed bodies are in each other: the least overlap over all separating directions (below 0: free). tol: stop as soon as it is less than this
export function overlap(A, B, tol = 0) { let best = Infinity; const go = (N) => { if (hypot(...N) < 1e-7) return; N = unit(N); const [a, b] = extent(A, N), [c, d] = extent(B, N); best = min(best, min(b - c, d - a)); }; for (const F of A) go(normal(F)); for (const F of B) go(normal(F)); if (best < tol) return best; const E = dirs(A), G = dirs(B); for (const e of E) for (const g of G) { go(cross(e, g)); if (best < tol) return best; } return best; }
// narrow flat edges, so that each edge takes light. e: width in metres
export function edged(S, e, keep = () => true) { const E = new Map(), key = (p) => p.map((v) => round(v / e * 40)).join(); for (const F of S) { const N = normal(F); F.p.forEach((a, i) => { const b = F.p[(i + 1) % F.p.length], A = key(a), B = key(b), id = A < B ? `${A}|${B}` : `${B}|${A}`; E.has(id) ? E.get(id).push(N, F.k) : E.set(id, [a, N, F.k]); }); }
  let out = S; for (const [a, n, k, m, q] of E.values()) if (m && dot(n, m) < .985 && keep(k, q)) { const N = unit(add(n, m)), c = max(.2, Math.sqrt(max(0, (1 - dot(n, m)) / 2))), r = half(out, N, dot(N, a) - e * c, 3); if (r.length) out = r; } return out; }

// ---------- the mass. Five shapes, each about 1 in its largest direction. All ends are blunt
const taper = (S, l) => l.reduce((s, [N, d]) => half(s, N, d, 0), S);
export const MASS = {
  bar: { say: 'a long bar', make: (r) => { const w = .085 + .04 * r(), h = w * (.8 + .5 * r()), a = .10 + .10 * r(), b = .5 + .5 * r(); return taper(box(-.5, .5, -h, h, -w, w), [[[a, 1, .5], h * .92 + a * .16], [[-a * 1.3, 1, -.7], h * .95 + w * .3 + a * .2], [[a * .9, -1, .6], h * .9 + w * .2 + a * .16], [[-a, -1, -.45], h * .94 + w * .2 + a * .2], [[a * .8, .2, 1], w * .95 + a * .1], [[1, b, .2], .47], [[-1, .3, b], .475]]); } },
  disc: { say: 'a thick disc', make: (r) => { const n = 7 + floor(r() * 4), a0 = r() * 6, t = .06 + .035 * r(); let S = box(-t, t, -.6, .6, -.6, .6); for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - .5) * .34) / n * PI * 2; S = half(S, [.10 + r() * .5, cos(a), sin(a)], .42 + .07 * r(), 0); } return S; } },
  pier: { say: 'an upright pier', make: (r) => { const w = .11 + .05 * r(), d = .085 + .05 * r(), t = .12 + .1 * r(), c = .5 + .5 * r(); return taper(box(-d, d, -.5, .5, -w, w), [[[0, t, 1], w * .9 + t * .14], [[0, t * .8, -1], w * .88 + t * .10], [[1, t * .6, .45], d * .96 + w * .3 + t * .08], [[-1, t * .7, -.4], d * .94 + w * .26 + t * .1], [[-.2, 1, c], .5], [[.5, -1, -.4], .49]]); } },
  wedge: { say: 'a wedge', make: (r) => { const w = .24 + .1 * r(), h = .12 + .05 * r(), t = .24 + .12 * r(); return taper(box(-.5, .5, -h, h, -w, w), [[[t, 1, .16], h * .86], [[t * .8, -1, .22], h * .9], [[t * 1.5, .2, 1], w * .92], [[t * 1.2, -.1, -1], w * .94], [[-1, .7, .2], .5], [[-.35, 1, -.5], h + w * .34 + .06]]); } },
  block: { say: 'one great block', make: (r) => { const w = .26 + .12 * r(), h = .2 + .1 * r(); return taper(box(-.45, .45, -h, h, -w, w), [[[1, .7, .3], .40 + h * .34], [[-.8, .3, -1], .34 + w * .55], [[.2, 1, -.6], h + w * .22], [[.3, -1, .5], h + w * .26], [[-.5, -1, -.6], .2 + h * .8 + w * .3], [[-.6, .8, .7], .22 + h * .6 + w * .4]]); } },
};
export const SIDES = [2, 3, 4, 6, 12], STATES = ['dead', 'half', 'awake'];
export const SIZES = { hand: [.12, .45], crate: [1, 4], hangar: [14, 90], small: [180, 900], medium: [2200, 12000], vast: [40000, 400000] };
// the way that block i of n goes, for an opening of radius 1: the point where its two cuts meet moves out to the corner of the opening
export const wayOf = (n, i, a) => { if (n === 2) { const b = a + i * PI; return [0, cos(b), sin(b)]; } const b = a + (i + .5) / n * PI * 2, l = 1 / cos(PI / n); return [0, cos(b) * l, sin(b) * l]; };
const flat = (n, i, a) => { const b = a + i / n * PI * 2; return [0, cos(b), sin(b)]; };
// cuts a mass into its blocks: K lengths, each one with n blocks round the way through. turn: radians from one length to the next. X: the planes between the lengths
export function blocks(S, n, X, a0, turn) { const out = []; for (let j = 0; j < X.length - 1; j++) { const a = a0 + j * turn; let s = S; if (j) s = half(s, [-1, 0, 0], -X[j], 1); if (j < X.length - 2) s = half(s, [1, 0, 0], X[j + 1], 1); for (let i = 0; i < n; i++) { let b = half(s, flat(n, i, a).map((v) => -v), 0, 4); if (n > 2 && b.length) b = half(b, flat(n, i + 1, a), 0, 1); if (b.length) out.push({ S: b, way: wayOf(n, i, a), i, j }); } } return out; }

export const WORD = ['Sill', 'Lintel', 'Jamb', 'Threshold', 'Postern', 'Transom', 'Casement', 'Embrasure', 'Mullion', 'Vestibule', 'Hatch', 'Wicket', 'Portal', 'Narthex', 'Sash', 'Latch', 'Hinge', 'Keep'], HOW = { dead: ['Broken', 'Cold', 'Empty', 'Lost', 'Fallen', 'Last'], half: ['Patient', 'Uneven', 'Late', 'Restless', 'Slow', 'Second'], awake: ['Open', 'Quiet', 'Exact', 'Waiting', 'First', 'Long'] };
export function work(seed, o = {}) {
  const r = random(`demi/${seed}`), pick = (l) => l[floor(r() * l.length)], q = [r(), r(), r(), r(), r(), r()], size = o.size || pick(['small', 'medium', 'vast']), mass = o.mass || Object.keys(MASS)[floor(q[0] * 5)], state = o.state || STATES[floor(q[1] * 3)], [lo, hi] = SIZES[size], len = o.len || lo * (hi / lo) ** q[2];
  const long = mass === 'bar' || mass === 'wedge', n = o.sides || (mass === 'pier' ? pick([2, 2, 3, 4]) : mass === 'disc' ? pick([3, 4, 6, 12]) : pick([2, 3, 3, 4, 6])), K = min(o.cuts || (long ? 3 + floor(q[3] ** 1.6 * 22) : 1 + floor(q[3] * 4)), floor(72 / n)), turn = o.turn ?? (q[4] < .45 ? 0 : (q[4] - .45) / .55 * PI * 2 / n / max(2, K) * (1 + floor(r() * 2)));
  const S = MASS[mass].make(r).map((F) => ({ k: F.k, p: F.p.map((p) => p.map((v) => v * len)) })), [x0, x1] = extent(S, [1, 0, 0]), W = Array.from({ length: K }, () => .3 + 1.7 * r() ** 2), sum = W.reduce((a, b) => a + b), X = [x0]; for (const w of W) X.push(X.at(-1) + w / sum * (x1 - x0)); X[K] = x1;
  const thick = min(...[0, 1, 2, 3, 4, 5].map((i) => { const [a, b] = extent(S, [0, cos(i * PI / 6), sin(i * PI / 6)]); return min(b, -a); })), a0 = r() * PI, B = blocks(S, n, X, mass === 'pier' && n === 2 ? PI / 2 : a0, turn), wide = thick * (mass === 'bar' ? .22 + .2 * r() : .32 + .38 * r()), e = o.edge ?? thick * .012;
  // how far each length stands open at rest. Awake: all the same. Half awake: one part still works. Dead: each length stopped where it was
  const live = state === 'awake' ? () => 1 : state === 'half' ? ((a, b) => (j) => +(j >= a && j <= b))(floor(K * .5 * q[5]), floor(K * (.5 + .4 * q[5]))) : () => 0, stop = Array.from({ length: K }, () => (state === 'dead' ? (r() < .25 ? 0 : r() ** 2 * .9) : 0));
  const list = B.map((b) => ({ ...b, n: b.j * n + b.i, S0: b.S })), hurt = state === 'dead' ? .16 : state === 'half' ? .05 : 0; let lost = 0;
  for (const b of list) { const x = r(), y = r(), z = r(), g = r(), h = r(); if (x < hurt && lost < list.length * .3 && list.length > 5 && !live(b.j)) { b.lost = true; lost++; continue; }
    if (x < hurt * 3 && state !== 'awake') { const c = middle(b.S), far = b.S.flatMap((F) => F.p).filter((p) => dot(b.way, p) > dot(b.way, c)); let s = b.S; const p = far[floor(y * far.length)] || b.S[0].p[0], d = sub(p, c), l = hypot(...d); for (let i = 0; i < 3; i++) { const N = unit([d[0] / l + (r() - .5) * .9, d[1] / l + (r() - .5) * .9, d[2] / l + (r() - .5) * .9]), [, m] = extent(s, N), t = half(s, N, m - (m - dot(N, c)) * (.12 + .3 * z), 2); if (t.length) s = t; } b.S = s; b.broken = true; }
    if (state === 'dead' && g < .2 && len > 100) b.drift = { by: thick * (.3 + 1.6 * h), ax: unit([r() - .5, r() - .5, r() - .5]), ang: (r() - .5) * .5 }; }
  const w = { seed: String(seed), size, mass, state, len, sides: n, cuts: K, turn, wide, thick, S, X, stop, live: Array.from({ length: K }, (_, j) => live(j)), blocks: list.filter((b) => !b.lost), lost, name: `${pick(HOW[state])} ${pick(WORD)}`, edge: e };
  // a block that floats away must not go through another one: it goes further out until it is free
  const D = w.blocks.filter((b) => b.drift); for (const b of D) { let ok = false; for (let i = 0; i < 6 && !ok; i++) { const me = put(b, w); ok = w.blocks.every((c) => c === b || (c.drift && !c.free) || overlap(me, put(c, w)) < 0); if (!ok) b.drift.by *= 1.6; } if (ok) b.free = true; else delete b.drift; }
  return w; }
// a block in its place: r = the opening of its length in metres. S: the solid to move, else the block itself
export function put(b, w, r = w.stop[b.j] * w.wide, S = b.S) { let s = moved(S, b.way.map((v) => v * r)); if (b.drift) { const out = unit(b.way); s = turned(moved(s, out.map((v) => v * b.drift.by)), add(middle(b.S), out, r + b.drift.by), b.drift.ax, b.drift.ang); } return s; }
const ease = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
// k: 0 at rest, 1 awake. Each length starts a moment after the one before it
export const radii = (w, k) => w.stop.map((s, j) => (s + (w.live[j] ? ease(k * (1 + w.cuts * .06) - j * .06) - s : 0)) * w.wide);
// is the line through the middle free? r: the openings
export const clear = (w, R = radii(w, 1)) => w.blocks.every((b) => { let t0 = -Infinity, t1 = Infinity; const s = put(b, w, R[b.j]); for (const F of s) { const N = normal(F), d = dot(N, F.p[0]); if (abs(N[0]) < 1e-9) { if (-d >= -1e-9) return true; } else if (N[0] > 0) t1 = min(t1, d / N[0]); else t0 = max(t0, d / N[0]); } return t1 <= t0 + 1e-9; });

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], up = (t) => t[0].toUpperCase() + t.slice(1), say = (m) => (m < 1 ? `${round(m * 100)} cm` : m < 1000 ? `${round(m)} m` : m < 1e4 ? `${(m / 1000).toFixed(1)} km` : `${round(m / 1000)} km`);
export const describe = (w) => `${up(MASS[w.mass].say)}, ${say(w.len)} long. ${w.sides === 2 ? 'A slot goes through it' : `An opening with ${NUM[w.sides]} sides goes through it`}. ${{ dead: w.lost ? `It is dead, and ${w.lost === 1 ? 'one block is' : `${NUM[w.lost] || w.lost} blocks are`} missing.` : 'It is dead. Each part stopped where it was.', half: 'Only a part of it still moves.', awake: 'It opens when a ship comes near.' }[w.state]}`;
export const WORK_TAGS = { kind: ['work'], faction: ['dem'], size: ['vast'], role: ['ruin', 'sleeper', 'artifact'], state: ['dead', 'dormant', 'awake'], demi: ['ruin', 'gate', 'tech', 'mind', 'home'] };
export const workTags = (w) => ['kind:work', 'faction:dem', `size:${{ hand: 'tiny', crate: 'tiny', hangar: 'small', small: 'large', medium: 'capital', vast: 'vast' }[w.size]}`, `role:${['hand', 'crate', 'hangar'].includes(w.size) ? 'artifact' : 'ruin'}`, `state:${{ dead: 'dead', half: 'dormant', awake: 'awake' }[w.state]}`, 'mood:wrong', 'story:relic', ['hand', 'crate', 'hangar'].includes(w.size) ? 'demi:tech' : 'demi:ruin'].sort();
export const signature = (w) => [w.mass, w.sides, w.cuts, w.turn ? 't' : '-', w.state, w.size, w.lost].join('/');
