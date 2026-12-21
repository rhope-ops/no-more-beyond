// Damage simulation for one ship. No drawing and no library, so node can test it. Every number is a placeholder for the preview, not game balance.
//
// Unit: a structure that can come away whole (hull root, section, cargo block, habitat). Each unit is a cloud of hull cells a few metres wide.
// Chunk: the cells of one unit that still hang together. Body: chunks that are still joined; it drifts and tumbles as one rigid thing.
// Nothing here is scripted. A shot damages cells and strains joints. What no longer hangs together, by flood fill, becomes its own body.
export const STEP = 1 / 30;
export const WEAPONS = {
  rail: { name: 'Railgun', r: 7, e: 1.5, line: true }, missile: { name: 'Missile', r: 15, e: 1.5 }, torpedo: { name: 'Torpedo', r: 60, e: 2.2 }, siege: { name: 'Siege torpedo', r: 220, e: 2.8 },
};
// how much a joint takes before it can fail, and how each navy acts under fire
const HOLD = { loose: .8, weak: 2, tear: 1.6, hab: 4.5, frame: 9 };
export const DOCTRINE = { spc: { nerve: [.25, .8], dump: .8, scuttle: .04 }, exu: { nerve: [.5, 1.1], dump: .35, scuttle: .1 }, jsn: { nerve: [.6, 1.3], dump: 0, scuttle: .45 } };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const turnBy = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, t, q[3]), cross(q, t)); }, about = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Hull cells: seeds on a shaken lattice. Each triangle goes to its nearest seed, so a break follows the plates and not a grid.
export function lattice(pos, s) {
  const n = pos.length / 9, of = new Int32Array(n), ids = new Map(), at = [], key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, seeds = new Map();
  const seed = (x, y, z) => { const k = key(x, y, z); let v = seeds.get(k); if (!v) { const h = (a) => { const t = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + a) * 43758.5453; return t - Math.floor(t); }; v = [(x + .15 + .7 * h(1)) * s, (y + .15 + .7 * h(2)) * s, (z + .15 + .7 * h(3)) * s, k, x, y, z]; seeds.set(k, v); } return v; };
  for (let i = 0; i < n; i++) { const o = i * 9, x = (pos[o] + pos[o + 3] + pos[o + 6]) / 3, y = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3, z = (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3, X = Math.floor(x / s - .5), Y = Math.floor(y / s - .5), Z = Math.floor(z / s - .5); let b = Infinity, w = null;
    for (let c = 0; c < 8; c++) { const v = seed(X + (c & 1), Y + ((c >> 1) & 1), Z + (c >> 2)), d = (v[0] - x) ** 2 + (v[1] - y) ** 2 + (v[2] - z) ** 2; if (d < b) { b = d; w = v; } } let q = ids.get(w[3]); if (q == null) { q = at.length; ids.set(w[3], q); at.push(w); } of[i] = q; }
  const near = at.map((w) => { const l = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) { const q = ids.get(key(w[4] + x, w[5] + y, w[6] + z)); if (q != null) l.push(q); } return l; });
  // parts that float a little (a dish, a rail) are held by a strut to the nearest cell of the main hull
  const seen = new Int32Array(at.length).fill(-1), groups = []; for (let i = 0; i < at.length; i++) if (seen[i] < 0) { const g = [i]; seen[i] = groups.length; for (let j = 0; j < g.length; j++) for (const q of near[g[j]]) if (seen[q] < 0) { seen[q] = groups.length; g.push(q); } groups.push(g); }
  groups.sort((a, b) => b.length - a.length); const main = groups[0] ? [...groups[0]] : []; for (const g of groups.slice(1)) { let b = Infinity, p; for (const i of g.slice(0, 40)) for (const j of main) { const d = (at[i][0] - at[j][0]) ** 2 + (at[i][1] - at[j][1]) ** 2 + (at[i][2] - at[j][2]) ** 2; if (d < b) { b = d; p = [i, j]; } } near[p[0]].push(p[1]); near[p[1]].push(p[0]); main.push(...g); }
  return { of, at: at.map((w) => [w[0], w[1], w[2]]), near };
}

/* spec: { fleet, name, station, len, units: [{ name, kind: root|section|loose|hab, hold: loose|weak|tear|hab|frame, parent, at, axis, w, s, at cells: cells[[x,y,z]], near, r (joint radius),
   mods: [{ kind: reactor|drive|folder|tank|missiles|gun|radiator|bridge, name, cell, id }], cans, crew }] } */
export class Sim {
  constructor(spec, seed = 1) {
    this.spec = spec; this.r = dice(seed * 7919 + 13); this.t = 0; this.log = []; this.fx = []; this.pods = []; this.queue = []; this.bodies = []; this.chunks = []; this.changed = new Set(); this.hits = 0; this.quiet = 0; this.fires = new Map(); this.bangs = 0; const D = DOCTRINE[spec.fleet] || DOCTRINE.exu;
    this.nerve = this.rand(...D.nerve) * (spec.station ? 1.15 : 1); this.dumps = this.r() < D.dump; this.scuttles = this.r() < D.scuttle; this.crew = 'fight'; this.reactor = { state: 'ok', until: 0 }; this.power = 1; this.sail = clamp(Math.round(spec.len / 28), 4, 32) * (spec.station ? 1 : .7) | 0; this.podsLeft = Math.max(2, this.sail); this.podsLost = 0;
    this.units = spec.units.map((u, i) => { const n = u.cells.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of u.cells) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); } const d = sub(hi, lo), ax = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2, U = { ...u, id: i, n, dmg: new Float32Array(n), own: new Int32Array(n), tough: Float32Array.from({ length: n }, () => this.rand(.7, 1.35)), ax, lo, bin: null, full: new Map(), cuts: new Set(), ang: 0, w: u.w || 0, mass: u.s ** 3 * .22 };
      U.bin = Int16Array.from(u.cells, (c) => Math.floor((c[ax] - lo[ax]) / (u.s * 1.5))); for (const b of U.bin) U.full.set(b, (U.full.get(b) || 0) + 1);
      // what can still go off in each cell: propellant lines, capacitors, ammunition. More of it round the machinery, little in cargo and habitats
      U.fuel = Float32Array.from({ length: n }, () => (this.r() < (u.kind === 'loose' ? .02 : u.kind === 'hab' ? .03 : .07) ? this.rand(.3, 1) : 0)); for (const m of u.mods) if (m.kind !== 'bridge' && m.cell >= 0) for (const q of [m.cell, ...u.near[m.cell]]) if (this.r() < .3) U.fuel[q] = this.rand(.4, 1); return U; });
    const B = this.body(); for (const u of this.units) this.chunk(u, Array.from({ length: u.n }, (_, i) => i), B); this.joints = this.units.filter((u) => u.parent != null).map((u) => { const P = this.units[u.parent], pick = (q) => { const l = q.cells.map((c, i) => [len(sub(c, u.at)), i]).sort((a, b) => a[0] - b[0]), R = Math.max((l[0]?.[0] || 0) + q.s, u.r * 1.1); return l.filter((x) => x[0] <= R).slice(0, 14).map((x) => x[1]); }; return { u, P, a: pick(u), b: pick(P), hold: HOLD[u.hold] * this.rand(.8, 1.25), stress: 0, ok: true, bend: 0 }; });
    for (const j of this.joints) if (j.u.hold === 'frame') for (const [u, l] of [[j.u, j.a], [j.P, j.b]]) for (const i of l) u.tough[i] = Math.max(u.tough[i], 2); // a warship's frame is tougher than its plating
    this.whole = this.units.reduce((s, u) => s + u.n * u.mass, 0); this.settle(B); this.main = B; this.changed.clear();
  }
  rand(a, b) { return a + (b - a) * this.r(); }
  say(kind, text) { this.log.push({ t: this.t, kind, text }); this.quiet = 0; }
  body() { const b = { id: this.bodies.length, chunks: new Set(), p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], o: [0, 0, 0], com: [0, 0, 0], m: 1, R: 1, vent: 0, gas: null, cut: null }; this.bodies.push(b); return b; }
  chunk(u, cells, body, like) { const c = { id: this.chunks.length, u, cells, body, live: u.kind === 'hab', pre: like ? like.pre : null, bit: false, m: 0 }; this.chunks.push(c); for (const i of cells) u.own[i] = c.id; body.chunks.add(c); this.changed.add(c); return c; }
  // rest point -> the frame of its body (a habitat has turned since), and -> space
  inBody(c, p) { if (c.pre) return add(turnBy(c.pre.q, p), c.pre.p); if (c.live) return add(turnBy(about(c.u.axis, c.u.ang), sub(p, c.u.at)), c.u.at); return p; }
  place(c, p) { const b = c.body; return add(turnBy(b.q, sub(this.inBody(c, p), b.com)), b.p); }
  toRest(c, p) { const b = c.body, i = (q) => [-q[0], -q[1], -q[2], q[3]]; let x = add(turnBy(i(b.q), sub(p, b.p)), b.com); if (c.pre) return turnBy(i(c.pre.q), sub(x, c.pre.p)); if (c.live) return add(turnBy(about(c.u.axis, -c.u.ang), sub(x, c.u.at)), c.u.at); return x; }
  freeze(c) { if (c.live && !c.pre) { const q = about(c.u.axis, c.u.ang); c.pre = { q, p: sub(c.u.at, turnBy(q, c.u.at)) }; } c.live = false; }
  // new mass, centre and size after the parts of a body have changed; the body does not jump
  settle(b) { let m = 0, c = [0, 0, 0]; for (const k of b.chunks) { k.m = k.cells.length * k.u.mass; let s = [0, 0, 0]; for (const i of k.cells) s = add(s, k.u.cells[i]); k.mid = mul(s, 1 / Math.max(1, k.cells.length)); m += k.m; c = add(c, this.inBody(k, k.mid), k.m); } m = Math.max(m, 1); c = mul(c, 1 / m); const d = turnBy(b.q, sub(c, b.com)); b.v = add(b.v, cross(b.o, d)); b.p = add(b.p, d); b.com = c; b.m = m; let R = 0; for (const k of b.chunks) { k.R = 0; for (const i of k.cells) k.R = Math.max(k.R, len(sub(k.u.cells[i], k.mid)) + k.u.s * .7); R += (len(sub(this.inBody(k, k.mid), c)) + k.R * .6) ** 2 * k.m; } b.R = Math.max(1, Math.sqrt(R / m)); }

  // an aimed shot: the junction moves, the seeker is not perfect
  aim(j, w) { const c = this.chunks[j.u.own[j.a.find((i) => j.u.own[i] >= 0)] ?? -1], W = WEAPONS[w], g = () => (this.r() + this.r() + this.r() - 1.5) * 1.6, e = W.line ? 1 + this.spec.len * .002 : 2 + W.r * .45 + this.spec.len * .003; return add(c ? this.place(c, j.u.at) : j.u.at, [g(), g(), g()], e); }

  // ---- a cutting shot at a junction: the charge is shaped, so more goes into the coupling and less into the hull. It can still miss, hold or start a fire
  cut(j, w, from) { const W = typeof w === 'string' ? WEAPONS[w] : w; return this.hit(this.aim(j, w), { ...W, shaped: j }, from); }

  // ---- a shot or an explosion. from: direction of flight for a line weapon
  hit(p, w, from, why) {
    const W = typeof w === 'string' ? WEAPONS[w] : w, touched = new Set(), lost = []; this.hits++; this.quiet = 0; if (!W.chain) this.struck = this.t; this.fx.push({ kind: 'blast', p, r: W.r, line: !!W.line }); const near = [], F = from && unit(from), mark = this.fx.at(-1); let best = Infinity;
    for (const c of this.chunks) { if (!c.cells.length || c.bit) continue; const u = c.u, x = this.toRest(c, p), reach = W.line ? Infinity : W.r * 2.6 + u.s; if (len(sub(x, c.mid)) - c.R > reach && !W.line) continue; const f = F && sub(this.toRest(c, add(p, F)), x), cap = Math.min(1.25, (W.r / u.s) ** 1.2);
      for (const i of c.cells) { const d = sub(u.cells[i], x); let D; if (W.line) { const a = dot(d, f); if (a < -u.s || a > W.r * 9) continue; D = Math.max(0, len(sub(d, mul(f, a))) - u.s * .3) / W.r; D = Math.sqrt(D * D * 3 + (Math.max(0, a) / (W.r * 7)) ** 2); } else D = Math.max(0, len(d) - u.s * .35) / W.r; if (D < best) { best = D; mark.rest = x; } if (D > 2.5) continue;
        const dose = (W.shaped ? .5 : 1) * W.e * this.rand(.55, 1.45) * cap / (1 + D * D) ** 1.6 / u.tough[i]; if (dose < .03) continue; u.dmg[i] += dose; touched.add(c); if (u.dmg[i] >= 1) { lost.push([c, i]); u.own[i] = -1; } }
      if (touched.has(c)) near.push({ c, x, p }); }
    for (const c of touched) { const u = c.u, was = c.cells; c.cells = was.filter((i) => u.own[i] === c.id); if (c.cells.length !== was.length) this.changed.add(c); }
    this.modules(touched, p);
    // some of the damaged cells catch fire
    for (const c of touched) { const l = c.cells.filter((i) => c.u.dmg[i] > .3), n = l.length ? Math.ceil(W.chain ? this.rand(-.9, 1.5) : this.rand(W.shaped ? -1.6 : 0, W.line ? 1.2 : W.shaped ? 1 : 2.6)) : 0; for (let q = 0; q < n; q++) this.light(c.u, l[Math.floor(this.r() * l.length)]); }
    // joints: strain adds up. The chance to fail is drawn once for each hit
    for (const j of this.joints) if (j.ok) { const c = this.chunks[j.u.own[j.a.find((i) => j.u.own[i] >= 0)] ?? -1]; if (!c) continue; const D = Math.max(0, len(sub(this.place(c, j.u.at), p)) - j.u.r * .5) / W.r; if (D > 2.2) continue; const s = W.e * this.rand(.6, 1.4) * Math.min(1.6, (W.r / Math.max(2, j.u.r)) ** .8) / (1 + D * D) ** 1.5 * (W.line ? 1.15 : 1); j.stress += s; const q = j.stress / j.hold;
      if (this.r() < smooth(.35, 1.5, q)) this.release(j, 'break'); else if (q > .3 && j.u.hold === 'weak' && !j.told) { j.told = true; this.say('joint', `${j.u.name}: the junction is bent, but it holds`); } }
    this.shatter(lost, p, W); for (const c of touched) this.snap(c); this.split(p, W);
    // the blast pushes everything near it, light things more
    for (const b of this.bodies) { if (!b.chunks.size) continue; let k = 0, at = null; for (const n of near) if (n.c.body === b && n.c.cells.length) { k = 1; at ??= n.p; } if (!k) continue; const d = sub(b.p, p), push = Math.min(this.cap(), W.e * W.r * W.r * (W.line ? 60 : 34) / b.m); b.v = add(b.v, F && W.line ? F : unit(d), push * .5); b.o = add(b.o, mul(unit(cross(sub(p, b.p), F && W.line ? F : unit(d).map((q) => q + this.rand(-.5, .5)))), clamp(push / b.R, 0, .5) * this.rand(.2, .7))); }
    for (const q of this.pods) if (q.ok && len(sub(q.p, p)) < W.r * 1.1 && this.r() < .7) { q.ok = false; this.podsLost++; this.say('pod', 'An escape pod is caught in the blast'); }
    if (why) this.say('blast', why); return { lost: lost.length };
  }
  cap() { return 5 + this.spec.len * .012; }
  // broken cells: some leave as pieces of hull, the rest is only debris
  shatter(lost, p, W) { const by = new Map(); for (const [c, i] of lost) { if (!by.has(c)) by.set(c, new Set()); by.get(c).add(i); }
    for (const [c, set] of by) { const u = c.u; while (set.size) { const i = set.values().next().value, g = [i], want = 1 + Math.floor(this.r() ** 2 * 7); set.delete(i); for (let k = 0; k < g.length && g.length < want; k++) for (const q of u.near[g[k]]) if (set.has(q) && g.length < want) { set.delete(q); g.push(q); }
      const at = this.place(c, u.cells[i]); if (this.r() < .55 && this.bits() < 70) { const b = this.body(), src = c.body; b.p = [...src.p]; b.q = [...src.q]; b.com = [...src.com]; b.v = [...src.v]; b.o = [...src.o]; const k = this.chunk(u, g, b, c); k.bit = true; k.live = c.live; this.wheel(k, b, c); this.freeze(k); this.settle(b); const d = add(unit(sub(b.p, p)), [this.rand(-.6, .6), this.rand(-.6, .6), this.rand(-.6, .6)]); b.v = add(b.v, d, this.cap() * this.rand(.3, 1.3)); b.o = add(b.o, [this.rand(-1, 1), this.rand(-1, 1), this.rand(-1, 1)]); } else this.fx.push({ kind: 'debris', p: at, r: u.s * Math.cbrt(g.length), v: c.body.v }); } } }
  bits() { let n = 0; for (const c of this.chunks) if (c.bit) n++; return n; }
  // a thing that leaves a turning habitat keeps its own speed: it goes off along the tangent
  wheel(k, b, c) { if (!c.live) return; const u = k.u, w = turnBy(b.q, mul(u.axis, u.w)); this.settle(b); const hub = add(turnBy(b.q, sub(u.at, b.com)), b.p); b.v = add(b.v, cross(w, sub(b.p, hub))); b.o = add(b.o, w); }
  // a hull that has lost most of its section at one place gives way there
  snap(c) { const u = c.u; if (u.kind === 'hab' || c.cells.length < 6) return; const left = new Map(); for (const i of c.cells) left.set(u.bin[i], (left.get(u.bin[i]) || 0) + Math.max(0, 1 - u.dmg[i] * .8)); for (const [b, v] of left) if (!u.cuts.has(b) && v / u.full.get(b) < this.rand(.1, .36) && left.has(b + 1) && left.has(b - 1)) { u.cuts.add(b); this.changed.add(c); } }
  release(j, why) { if (!j.ok) return; j.ok = false; if (why === 'break') this.fx.push({ kind: 'sparks', p: this.place(this.chunks[j.u.own[j.a.find((i) => j.u.own[i] >= 0)]], j.u.at), r: j.u.r }); }
  // what still hangs together?
  split(p, W) {
    for (const c of [...this.changed]) { if (c.bit || c.cells.length < 2) continue; const u = c.u, left = new Set(c.cells), parts = []; while (left.size) { const g = [left.values().next().value]; left.delete(g[0]); for (let k = 0; k < g.length; k++) for (const q of u.near[g[k]]) if (left.has(q) && !(u.bin[q] !== u.bin[g[k]] && u.cuts.has(Math.min(u.bin[q], u.bin[g[k]])))) { left.delete(q); g.push(q); } parts.push(g); } if (parts.length < 2) continue; parts.sort((a, b) => b.length - a.length); c.cells = parts[0]; for (const g of parts.slice(1)) { const k = this.chunk(u, g, c.body, c); k.live = c.live; } }
    for (const j of this.joints) if (j.ok) for (const [u, l] of [[j.u, j.a], [j.P, j.b]]) if (l.filter((i) => u.own[i] >= 0 && !this.chunks[u.own[i]].bit).length < l.length * .3) j.ok = false;
    if (!this.spill) for (const j of this.joints) if (!j.ok && !j.torn) { j.torn = true; for (const [u, l] of [[j.u, j.a], [j.P, j.b]]) if (u.kind !== 'loose' && j.u.kind !== 'loose') for (let q = 0; q < 2; q++) if (this.r() < (j.u.hold === 'weak' ? .12 : .6)) this.light(u, l[Math.floor(this.r() * l.length)]); } // torn lines burn on both sides
    const hold = (u, l) => { const n = new Map(); for (const i of l) { const o = u.own[i]; if (o >= 0 && !this.chunks[o].bit) n.set(o, (n.get(o) || 0) + 1); } let b = 0, k = null; for (const [o, v] of n) if (v > b) { b = v; k = this.chunks[o]; } return k; };
    const link = new Map(), tie = (a, b) => { if (!link.has(a)) link.set(a, []); link.get(a).push(b); }; for (const j of this.joints) { j.c = null; if (!j.ok) continue; const a = hold(j.u, j.a), b = hold(j.P, j.b); if (a && b) { j.c = a; tie(a, b); tie(b, a); } else j.ok = false; }
    for (const B of [...this.bodies]) { for (const c of [...B.chunks]) if (!c.cells.length) B.chunks.delete(c); if (!B.chunks.size) continue; const left = new Set(B.chunks), parts = []; while (left.size) { const g = [left.values().next().value]; left.delete(g[0]); for (let k = 0; k < g.length; k++) for (const q of link.get(g[k]) || []) if (left.has(q)) { left.delete(q); g.push(q); } parts.push(g); }
      if (parts.length < 2) { for (const c of B.chunks) if (this.changed.has(c)) { this.settle(B); break; } continue; }
      const mass = (g) => g.reduce((s, c) => s + c.cells.length * c.u.mass, 0); parts.sort((a, b) => mass(b) - mass(a)); const made = [B], loads = [];
      for (const g of parts.slice(1)) { const b = this.body(); b.p = [...B.p]; b.q = [...B.q]; b.com = [...B.com]; b.v = [...B.v]; b.o = [...B.o]; for (const c of g) { B.chunks.delete(c); b.chunks.add(c); c.body = b; if (c.live && !this.joints.some((j) => j.ok && j.c === c)) { if (g.length === 1) this.wheel(c, b, c); this.freeze(c); this.changed.add(c); } } made.push(b); loads.push([mass(g), g]); }
      for (const c of B.chunks) if (c.live && !this.joints.some((j) => j.ok && j.c === c)) { if (B.chunks.size === 1) this.wheel(c, B, c); this.freeze(c); }
      for (const b of made) this.settle(b);
      // the push between the parts is inner force: it adds no momentum in total
      const P = p || B.p, kick = made.map((b) => mul(unit(add(sub(b.p, P), [this.rand(-1, 1), this.rand(-1, 1), this.rand(-1, 1)], b.R * .15)), Math.min(this.cap() * .8, 40 * (W ? W.e * W.r * W.r : 300) / b.m + this.rand(.4, 1.6)))), M = made.reduce((s, b) => s + b.m, 0), mean = mul(made.reduce((s, b, i) => add(s, kick[i], b.m), [0, 0, 0]), 1 / M);
      made.forEach((b, i) => { const v = sub(kick[i], mean); b.v = add(b.v, v); b.o = add(b.o, mul(unit([this.rand(-1, 1), this.rand(-1, 1), this.rand(-1, 1)]), clamp(len(v) / b.R, 0, .6) * this.rand(.3, 1))); if (b.m > this.whole * .01) { b.vent = this.rand(2, 7); b.gas = unit(add(unit(sub(b.p, P)), [this.rand(-.7, .7), this.rand(-.7, .7), this.rand(-.7, .7)])); b.cut = p; } });
      const big = loads.filter(([m]) => m > this.whole * .012).map(([, g]) => { const u = g.reduce((a, c) => (c.m > a.m ? c : a), g[0]).u; return [u, g.reduce((s, c) => s + c.cells.length, 0) < u.n * .8]; }), said = new Set(); for (const [u, part] of big) if (u.kind !== 'loose' && !said.has(u.name + part) && said.size < 3) { said.add(u.name + part); this.say('part', part ? (u.name === 'Main hull' ? 'The main hull breaks apart' : `The ${low(u.name)} breaks apart`) : `${u.name} breaks away`); }
      if (!this.spill) { const n = loads.reduce((s, [, g]) => s + g.reduce((q, c) => q + (c.u.cans || 0), 0), 0); if (n) this.say('cargo', `${n} containers are adrift`); } }
    if (this.main.chunks.size === 0 || this.main.m < this.whole * .05) this.main = this.bodies.reduce((a, b) => (b.chunks.size && (!a.chunks.size || b.m > a.m) ? b : a), this.main); this.wire();
  }
  // power reaches only what is still joined to a working reactor
  wire() { const src = new Set(); for (const u of this.units) for (const m of u.mods) if (m.kind === 'reactor' && u.own[m.cell] >= 0 && this.reactor.state !== 'off') src.add(this.chunks[u.own[m.cell]].body); for (const c of this.chunks) { const on = !this.noReactor && !src.has(c.body) ? 0 : this.reactor.state === 'off' ? 0 : 1; if (c.on !== on) { if (c.on != null || !on) c.off = on ? null : this.t; c.on = on; } } }
  modules(touched, p) { const told = new Map(); for (const c of touched) for (const m of c.u.mods) { if (m.out) continue; const d = c.u.dmg[m.cell], gone = c.u.own[m.cell] < 0; if (m.cell < 0 || (!gone && d < .55) || (!gone && c.u.own[m.cell] !== c.id)) continue; m.out = true; m.gone = gone; const at = this.place(c, c.u.cells[m.cell]);
    if (m.kind === 'reactor') { if (this.reactor.state === 'ok') { this.reactor = { state: 'unstable', until: this.t + this.rand(3, 11), c: c.u, m, d }; this.say('reactor', 'Reactor damaged: containment is failing'); } }
    else if (m.kind === 'missiles') { if (this.r() < .6) this.queue.push({ t: this.t + this.rand(.15, gone ? .9 : 7), at: [c.u, m.cell, at], w: { r: clamp(m.r || 14, 10, 80), e: 2 }, text: 'The missile magazine explodes' }); else this.say('mod', 'Missile cells lost'); }
    else if (m.kind === 'tank') { if (this.r() < .4) this.queue.push({ t: this.t + this.rand(.1, 3), at: [c.u, m.cell, at], w: { r: clamp((m.r || 8) * 1.5, 8, 70), e: 1.2 }, text: 'A propellant tank bursts' }); else this.fx.push({ kind: 'vent', p: at, r: m.r || 8 }); }
    else { const t = `${m.name} ${gone ? 'destroyed' : 'knocked out'}`; told.set(t, (told.get(t) || 0) + 1); } if (m.kind === 'bridge') this.nerve *= .6; } for (const [t, n] of told) this.say('mod', n > 1 ? `${t} (${n})` : t); }

  // ---- fire. It creeps from cell to cell, also in a part that has broken away. Where it finds fuel, that cell explodes, and the blast lights new fires. A chain ends when it finds nothing more
  light(u, i) { const k = u.id * 65536 + i; if (u.own[i] >= 0 && !this.chunks[u.own[i]].bit && !this.fires.has(k) && this.fires.size < 60) this.fires.set(k, { u, i, end: this.t + this.rand(2, 7) }); }
  burn() { for (const [k, f] of [...this.fires]) { const { u, i } = f; if (u.own[i] < 0 || this.t > f.end) { this.fires.delete(k); continue; } u.dmg[i] = Math.min(.97, u.dmg[i] + .02); const c0 = this.chunks[u.own[i]], fought = this.crew === 'fight' && c0.on !== 0 && c0.body === this.main; if (fought && this.r() < .09) { this.fires.delete(k); continue; } if (this.r() < (fought ? .06 : .13) * Math.exp(-Math.max(0, this.t - (this.struck || 0) - 18) / 9)) { /* the crew fights the fire where it still can */ const l = u.near[i], q = l[Math.floor(this.r() * l.length)]; if (q != null && u.dmg[q] < .95) this.light(u, q); }
      if (this.r() < u.fuel[i] * .3 && this.bangs < 48 && this.t > (this.nextBang || 0)) { this.fires.delete(k); const w = u.fuel[i]; u.fuel[i] = 0; for (const q of u.near[i]) u.fuel[q] *= .5; this.bangs++; this.nextBang = this.t + this.rand(.05, .3); const c = this.chunks[u.own[i]], first = !u.chain; u.chain = (u.chain || 0) + 1; this.hit(this.place(c, u.cells[i]), { r: clamp(u.s * this.rand(1, 1.7) * (.7 + w * .7), 7, 150), e: 1.35, chain: 1 }, null, first && u.kind !== 'loose' ? `Fire reaches a fuel line: explosions in the ${low(u.name)}` : null); } } }

  // ---- orders of the captain
  jettison(why = 'The captain jettisons the cargo') { if (this.crew === 'gone') { this.say('cargo', 'Nobody is left on board to release the cargo'); return false; } const l = this.joints.filter((j) => j.ok && j.u.kind === 'loose' && j.c?.body === this.main || j.ok && j.u.kind === 'loose' && this.hits === 0); if (!l.length) { this.say('cargo', 'No cargo is left to release'); return false; } const stuck = [], go = l.filter((j) => { if (j.stress > j.hold * .3 && this.r() < .6 || this.r() < .04) { stuck.push(j); return false; } return true; }); for (const j of go) { j.ok = false; j.torn = true; } this.dumped = true; this.spill = true; const at = this.main.p; this.split(at, { e: 1, r: 3 }); this.spill = false; if (!go.length) this.say('cargo', 'The cargo clamps are stuck'); else this.say('cargo', `${why}: ${go.reduce((s, j) => s + (j.u.cans || 0), 0)} containers${stuck.length ? `, ${stuck.length} clamp${stuck.length > 1 ? 's' : ''} stuck` : ''}`); return true; }
  abandon(why = 'The captain gives the order to abandon ship') { if (this.crew === 'leaving' || this.crew === 'gone') return false; this.crew = 'leaving'; this.nextPod = this.t + this.rand(.8, 2); this.say('crew', why); return true; }
  pod() { // from a crewed cell that is still whole
    const l = this.chunks.filter((c) => !c.bit && c.cells.length > 2 && c.u.crew); if (!l.length || !this.podsLeft) return false; this.podsLeft--; const c = l[Math.floor(this.r() * l.length)], i = c.cells[Math.floor(this.r() * c.cells.length)]; if (c.u.dmg[i] > .5) { this.podsLost++; this.jam = (this.jam || 0) + 1; return true; } const b = c.body, x = this.place(c, c.u.cells[i]), axis = turnBy(b.q, [1, 0, 0]), o = sub(x, b.p), out = unit(add(sub(o, mul(axis, dot(o, axis))), [this.rand(-3, 3), this.rand(-3, 3), this.rand(-3, 3)])); this.pods.push({ p: add(x, out, c.u.s), v: add(add(b.v, cross(b.o, o)), out, this.rand(7, 13) + this.spec.len * .008), d: out, burn: this.rand(1, 3), ok: true, t: this.t }); return true; }
  threat() { return clamp((1 - this.main.m / this.whole) * 1.5 + (this.hits - this.bangs * .6) * .03 + Math.min(.25, this.fires.size * .012) + (this.reactor.state === 'unstable' ? .35 : this.reactor.state === 'off' ? .25 : 0), 0, 2); }
  captain() { const T = this.threat(); if (this.crew !== 'fight') return; if (this.dumps && !this.dumped && T > this.nerve * .45) { this.dumped = true; this.jettison(); } if (T > this.nerve) this.abandon(); }
  heart() { const R = this.reactor; if (R.state !== 'unstable' || this.t < R.until) return; const u = R.c, j = this.joints.find((q) => q.u === u && q.ok), alive = u.own[R.m.cell] >= 0, x = this.r(), at = alive ? this.place(this.chunks[u.own[R.m.cell]], u.cells[R.m.cell]) : null;
    if (j && x < .22 && this.crew !== 'gone' && u.hold !== 'loose') { R.state = 'ejected'; j.ok = false; this.say('reactor', `The crew throws off the ${low(u.name)} with the reactor in it`); this.split(this.place(this.chunks[u.own[j.a.find((i) => u.own[i] >= 0)] ?? 0], u.at), { e: 2, r: 20 }); this.reactor = { state: this.r() < .5 ? 'unstable' : 'off', until: this.t + this.rand(5, 12), c: u, m: R.m, d: R.d }; if (this.reactor.state === 'off') this.say('reactor', 'The reactor goes cold'); }
    else if (alive && x > 1 - clamp(.14 + R.d * .22, 0, .55)) { R.state = 'off'; this.breach = true; this.hit(at, { r: clamp(this.spec.len * .11, 26, 260), e: 3 }, null, 'The reactor breaches'); }
    else { R.state = 'off'; this.say('reactor', 'The reactor shuts down. The ship goes dark'); } this.wire(); }
  scuttle() { const u = this.units.find((q) => q.mods.some((m) => m.kind === 'reactor' && q.own[m.cell] >= 0)); if (!u) return; const m = u.mods.find((q) => q.kind === 'reactor' && u.own[q.cell] >= 0); this.reactor.state = 'off'; this.hit(this.place(this.chunks[u.own[m.cell]], u.cells[m.cell]), { r: clamp(this.spec.len * .16, 34, 330), e: 3.2 }, null, 'The crew scuttles the ship'); this.breach = true; this.wire(); }

  // one fixed step. The page and the tests use the same step, so the result does not depend on the frame rate
  step() {
    const h = STEP; this.t += h; this.quiet += h; const drag = Math.exp(-h / 26); // the drag is not physics: it keeps the wreck in view
    for (const u of this.units) if (u.w && u.kind === 'hab') u.ang += u.w * h;
    for (const b of this.bodies) { if (!b.chunks.size) continue; if (b.vent > 0) { b.vent -= h; const a = Math.min(1.4, 5e4 / b.m + .12); b.v = add(b.v, b.gas, a * h); b.o = add(b.o, cross(b.gas, [.3, .5, -.4]), a / b.R * h * .5); } if (this.hits || this.dumped) { b.v = mul(b.v, drag); b.o = mul(b.o, b.R > 60 ? drag : 1); } b.p = add(b.p, b.v, h); const w = len(b.o); if (w > 1e-6) { b.q = qmul(about(mul(b.o, 1 / w), w * h), b.q); const l = Math.hypot(...b.q); b.q = b.q.map((x) => x / l); } }
    for (const q of this.pods) if (q.ok) { if (q.burn > 0) { q.burn -= h; q.v = add(q.v, q.d, 3 * h); } q.v = mul(q.v, drag); q.p = add(q.p, q.v, h); }
    for (let i = 0; i < this.queue.length; i++) if (this.queue[i].t <= this.t) { const [e] = this.queue.splice(i--, 1), [u, k, was] = e.at, o = u.own[k], c = this.chunks[o]; this.hit(c && c.cells.length ? this.place(c, u.cells[k]) : was, e.w, null, e.text); }
    this.tick = (this.tick || 0) + 1; if (this.tick % 7 === 0 && this.fires.size) this.burn();
    if (this.hits) { this.heart(); this.captain(); }
    if (this.crew === 'leaving' && this.t >= this.nextPod) { this.nextPod = this.t + this.rand(.25, 1.1); if (!this.pod()) { this.crew = 'gone'; const n = this.pods.filter((p) => p.ok).length; this.say('crew', `${n} pod${n === 1 ? '' : 's'} away${this.podsLost ? `, ${this.podsLost} lost` : ''}. The hull is empty`); if (this.scuttles && !this.breach) this.boom = this.t + this.rand(5, 9); } }
    if (this.boom && this.t > this.boom) { this.boom = 0; this.scuttle(); }
  }
  // true while something can still happen by itself
  get busy() { return !!(this.queue.length || this.fires.size || this.reactor.state === 'unstable' || this.crew === 'leaving' || this.boom); }

  // ---- what is left for a salvage crew. Value depends on the damage, the spin and the radiation. Part of it only shows on board
  salvage() {
    const out = [], cans = { all: 0, good: 0, adrift: 0, lost: 0 }; for (const u of this.units) if (u.kind === 'loose') { const n = u.cans || 0; cans.all += n; let ok = 0; for (let i = 0; i < u.n; i++) if (u.own[i] >= 0 && u.dmg[i] < .45 && !this.chunks[u.own[i]].bit) ok++; const g = Math.round(n * ok / Math.max(1, u.n)); cans.good += g; cans.lost += n - g; const o = u.own.find((i) => i >= 0); if (o != null && this.chunks[o].body !== this.main) cans.adrift += g; }
    for (const b of this.bodies) { if (b.m < this.whole * .012 || !b.chunks.size) continue; let n = 0, d = 0, top = null; for (const c of b.chunks) { if (c.bit) continue; for (const i of c.cells) { n++; d += c.u.dmg[i]; } if (c.u.kind !== 'loose' && (!top || c.m > top.m)) top = c; } if (!top || n < 3) continue; const kept = top.cells.length / top.u.n, hurt = d / n + (1 - kept) * .7, spin = len(b.o), hot = this.breach && len(sub(b.p, this.main.p)) < this.spec.len * .25 && top.u.mods.some((m) => m.kind === 'reactor'), hide = ((b.id * 73 + this.hits * 31) % 100) / 100, q = hurt + (hide - .5) * .24, state = hot ? 'hot' : spin > .55 ? 'spin' : q < .16 ? 'good' : q < .42 ? 'part' : 'scrap'; out.push({ b, name: b === this.main && kept > .5 && b.m > this.whole * .5 ? 'Main hull' : kept < .8 ? `Part of the ${low(top.u.name)}` : top.u.name, state, share: b.m / this.whole }); }
    return { list: out.sort((a, b) => b.share - a.share), cans, pods: this.pods.filter((p) => p.ok).length };
  }
}
export const STATES = { good: 'Worth a tow', part: 'Parts only', scrap: 'Scrap', spin: 'Spins too fast to board', hot: 'Radiation: keep away' };
const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : 'hull');
