// The carrier bay: a module that any large ship can carry. It launches fighters, takes them back and keeps their ammunition.
// carrierBay(k, o) draws it in the local frame of k: the openings look along +x and lie at x = 0, the module goes back from there, the middle of the front is y = 0, z = 0. bayBox(o) gives its size before you draw it.
// o.craft: { box: [x0, x1, y0, y1, z0, z1], grips: [[x, y], [x, y]], draw(k) } the fighter in its own frame, nose along +x. o.cols, o.rows: how many stalls. o.back: stalls for recovery (no door, amber arms). o.empty: stalls whose fighter is out. o.hide: recovery stalls have doors too, and their arms stay inside. o.lit: light on a parked fighter.
// o.doors: 'jaw' two leaves for each stall, they swing out and guard the mouth. 'slab' one flat leaf, it slides. '' none. o.open: a rack without walls. o.skin: colours. o.free: clear space round a fighter, in m
import { M } from './kit.js';
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], LIT = [.8, 0, 1, 0];
const bar = (k, x, y, z, l, h, w, col, mat = M.plain) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
// Draws the same part again and again: it is built one time, then its corners are copied. No guns, mouths, flames or modules come with a copy
const store = new WeakMap();
// lit: light that falls on the copy, so that a parked fighter shows inside a dark bay
export const stamp = (k, fn, lit = 0) => {
  const all = store.get(k) || store.set(k, new Map()).get(k); let g = all.get(fn);
  if (!g) { const q = new k.constructor(k.pal, 7); fn(q); g = { pos: [], nor: [], col: [], mat: [] }; for (const p of [...(q.all || [q]), ...(q.lids || [])]) for (const a in g) for (const v of p[a]) g[a].push(v); all.set(fn, g); }
  const flip = k.m.determinant() < 0, v = new k.V(); // the copy is never stretched, so a direction turns like a point
  const put = (i) => { v.fromArray(g.pos, i * 3).applyMatrix4(k.m); k.pos.push(v.x, v.y, v.z); v.fromArray(g.nor, i * 3).transformDirection(k.m); k.nor.push(v.x, v.y, v.z); for (let j = 0; j < 3; j++) k.col.push(g.col[i * 3 + j]); for (let j = 0; j < 4; j++) k.mat.push(j === 2 ? Math.max(lit, g.mat[i * 4 + 2]) : g.mat[i * 4 + j]); };
  for (let i = 0; i < g.pos.length / 3; i += 3) for (const j of flip ? [0, 2, 1] : [0, 1, 2]) put(i + j);
  return k; };
const T = .5, RAIL = 1.1; // walls, and the height of the launch rail under the ceiling
export const bayBox = (o) => { const [x0, x1, y0, y1, z0, z1] = o.craft.box, f = o.free ?? 1.2, w = z1 - z0 + f * 2 + T, h = Math.max(y1, ...o.craft.grips.map((g) => g[1])) - y0 + f * 2 + RAIL + T, deep = x1 - x0 + f * 2, store = o.store ?? 5; return { w, h, deep, W: w * o.cols + T, H: h * o.rows + T, L: deep + store, store, f }; };
export const carrierBay = (k, o) => {
  const { w, h, deep, W, H, L, store: S, f } = bayBox(o), C = o.craft, [, x1, y0, , z0, z1] = C.box, s = { wall: 'hull2', in: 'dark', rim: 'hull', rail: 'hull2', lamp: 'bay', mark: 'trim', mat: M.hull, ...o.skin }, back = new Set(o.back || []), out = new Set(o.empty || []);
  // ammunition behind a thick wall: rows of drums with a loader. A hit there does not reach the crew
  k.mod('store', 'Fighter magazine', -deep - S / 2, 0, 0, Math.min(W, H) * .4); bar(k, -deep - .4, 0, 0, .8, H, W, s.wall, s.mat); bar(k, -L + .3, 0, 0, .6, H, W, s.wall, s.mat); const n = Math.max(2, Math.round(W / 3)), m = Math.max(2, Math.round(H / 3));
  bar(k, -deep - S / 2, 0, 0, S - 1, H * .94, W * .9, s.in, M.dark); for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const z = (i + .5 - n / 2) * W * .9 / n; k.cyl(-L + .9, -deep - .9, W * .34 / n, W * .34 / n, e * H * .47, z, i % 3 ? s.rail : s.mark, M.bare, 'hex'); } for (let j = 0; j < m; j++) for (const e of [-1, 1]) bar(k, -deep - S / 2, (j + .5 - m / 2) * H * .9 / m, e * W * .46, S - 1.8, H * .5 / m, .5, s.rail, M.bare);
  // the grid of stalls
  if (!o.open) { for (let i = 0; i <= o.cols; i++) bar(k, -deep / 2, 0, i * w - (W - T) / 2, deep, H, T, i % o.cols ? s.in : s.wall, s.mat); for (let j = 0; j <= o.rows; j++) bar(k, -deep / 2, j * h - (H - T) / 2, 0, deep, T, W, j % o.rows ? s.in : s.wall, s.mat); }
  else { for (let i = 0; i <= o.cols; i++) for (let j = 0; j <= o.rows; j++) bar(k, -deep / 2, j * h - (H - T) / 2, i * w - (W - T) / 2, deep, T, T, s.rail, M.bare); for (const u of [0, .5, .99]) { for (let i = 0; i <= o.cols; i++) bar(k, -deep * u - T / 2, 0, i * w - (W - T) / 2, T, H, T, s.rail, M.bare); for (let j = 0; j <= o.rows; j++) bar(k, -deep * u - T / 2, j * h - (H - T) / 2, 0, T, T, W, s.rail, M.bare); } }
  for (let j = 0; j < o.rows; j++) for (let i = 0; i < o.cols; i++) k.at(0, (j + .5) * h - H / 2 + T / 2, (i + .5) * w - W / 2 + T / 2, (q) => {
    const id = j * o.cols + i, top = (h - T) / 2, wide = (w - T) / 2, X = -f - x1, Y = -top + f - y0, Z = -(z0 + z1) / 2, home = back.has(id), R = o.hide ? -1 : f * 4;
    q.mod('bay', 'Carrier bay', -deep / 2, 0, 0, Math.min(w, h) * .5); q.mouth('bay', 0, 0, 0, Math.min(w, h) * .42, { in: deep });
    if (!o.open) for (const e of [-1, 1]) { bar(q, -deep / 2, top - .25, e * (wide - .5), deep * .94, .16, .5, s.lamp, LIT); bar(q, -deep * .5, -top * .72, e * (wide - .1), deep * .9, .3, .2, s.lamp, LIT); bar(q, -deep / 2, -top * .3, e * (wide - .12), deep * .9, .5, .24, s.rail, M.bare); for (let u = 0; u < 4; u++) bar(q, -deep * (.14 + u * .24), 0, e * (wide - .12), .4, h - T, .24, s.rail, M.bare); }
    if (!o.open) { bar(q, -deep + .12, 0, 0, .2, h - T - .2, w - T - .2, s.back || s.wall, [.6, .2, .12, 1]); for (const e of [-1, 1]) bar(q, -deep / 2, 0, e * (wide + .02), deep - .4, h - T, .1, s.back || s.wall, [.6, .2, .09, 1]); }
    // the launch rail: two bars, a cable between them, and a clamp on each grip of the fighter
    for (const e of [-.45, .45]) bar(q, -deep / 2, top - .3, e, deep, .6, .24, s.rail, M.bare); bar(q, -deep / 2, top - .12, 0, deep, .2, .5, s.in, M.dark); for (let u = 0; u < 5; u++) bar(q, -deep * (.1 + u * .2), top - .3, 0, .3, .5, 1.3, s.rail, M.bare);
    for (const e of [-1, 1]) bar(q, -.5, -top + .06, e * wide * .5, 1, .12, wide * .9, s.mark, M.haz);
    if (home) { // recovery: two arms reach out of the bay with a net of cables between them. The fighter comes in slowly, tail first, so it is ready to fly again
      for (const e of [-1, 1]) { q.strut([-2, -top * .5, e * (wide - .5)], [R, -top * .62, e * (wide - .3)], .28, s.mark, M.haz, 6); q.strut([-2, top * .3, e * (wide - .5)], [R, -top * .62, e * (wide - .3)], .14, s.rail, M.bare, 5); q.box(R, -top * .62, e * (wide - .3), .7, .7, .7, s.rail, M.bare, { bevel: .1 }); bar(q, R + .37, -top * .62, e * (wide - .3), .08, .4, .4, 'beacon', M.glow); } for (const x of [.3, .55, .8]) q.strut([-deep * x, -top * .5, -wide], [-deep * x, -top * .5, wide], .07, s.mark, M.plain, 4); bar(q, -deep + .1, 0, 0, .1, h * .5, w * .5, s.lamp, LIT); }
    if (!home && !out.has(id)) { q.at(X, Y, Z, (p) => p.berth(C.type || 'fighter1', [1, 0, 0], (b) => stamp(b, C.draw, o.lit ?? .16))); for (const [gx, gy] of C.grips) { const a = Y + gy, b = top - .5; bar(q, X + gx, b, Z, 1.1, .5, 1.3, s.mark, M.plain); for (const e of [-1, 1]) bar(q, X + gx, (a + b) / 2 - .1, Z + e * .3, .5, b - a + .3, .16, s.rail, M.bare); } }
    q.info.stalls = [...(q.info.stalls || []), { p: new k.V(X, Y, Z).applyMatrix4(k.m).toArray(), home, full: !home && !out.has(id) }];
  });
  // the rim: a thick frame with a bright inner edge
  if (!o.open) { for (let i = 0; i <= o.cols; i++) k.box(.1, 0, i * w - (W - T) / 2, .7, H + .5, T + .5, s.rim, s.mat, { bevel: .12 }); for (let j = 0; j <= o.rows; j++) k.box(.12, j * h - (H - T) / 2, 0, .7, T + .5, W + .5, s.rim, s.mat, { bevel: .12 }); }
  if (o.doors === 'jaw') for (let j = 0; j < o.rows; j++) for (const e of [-1, 1]) { const y = (j + .5) * h - H / 2 + T / 2 + e * (h - T) / 2; k.open({ axis: [0, 0, 1], ang: e * 1.5, at: [.5, y - e * .1, 0], from: j * .1, to: .6 + j * .1 }, (g) => { for (let i = 0; i < o.cols; i++) { if (!o.hide && back.has(j * o.cols + i)) continue; const z = (i + .5) * w - W / 2 + T / 2, a = (h - T) / 2 - .1; g.box(.62, y - e * (a / 2 + .05), z, .3, a, w - T - .3, s.rim, s.mat, { bevel: .1 }); bar(g, .46, y - e * a * .5, z, .1, a * .7, w * .6, s.in, M.dark); bar(g, .8, y - e * (a - .35), z, .06, .2, w * .7, s.mark, M.plain); } }); }
  if (o.doors === 'slab') k.open({ slide: o.slide || [0, H + 1, 0], from: 0, to: .8 }, (g) => { g.box(.95, 0, 0, .8, H + .5, W + .5, s.rim, s.mat, { bevel: .1 }); });
  return k; };
