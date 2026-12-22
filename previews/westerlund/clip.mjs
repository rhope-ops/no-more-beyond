// Clipping check. 1: a habitat or other steady turning part sweeps through a fixed part, or through a part that turns another way. 2: a cargo container has other parts inside it. 3: guns meet when they turn.
// Usage: node clip.mjs <folder of the npm package three> <fleet, for example spc> [set letters, for example ABRK; Y yards and D defenses from works-<fleet>.js] [text in the model key]. Exit 1 when something clips.
// 1 works in a grid of distance along the axis and distance from it, because a full turn sweeps the whole circle. A wheel must touch its axle, and a round axle can turn in a hub without a collision.
// So at each step along the axis the fixed parts have a round core: the largest circle that they fill in every direction. A meeting inside that core (and SKIN of the wheel past it) is a bearing. A meeting farther out is a cut.
// 3: two guns or cranes meet somewhere in their turning ranges. --guns: only this check
// Not here: a gun against the hull, doors, and the port against a ship (port-fit.mjs).
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
const gunsOnly = process.argv.includes('--guns'), [dir, f, lang = 'ABRK', only = ''] = process.argv.slice(2).filter((a) => a !== '--guns'); if (!dir || !f) { console.error('usage: node clip.mjs <three folder> <fleet> [sets] [key]'); process.exit(2); }
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) });
const SETS = 'ABRKYD', THREE = await import('three'), { Yard, assemble } = await import('./yard.js'), m = await import(`./fleet-${f}.js`), w = existsSync(new URL(`./works-${f}.js`, import.meta.url)) ? await import(`./works-${f}.js`) : {};
const sets = { ...m.models, R: (await import(`./roles-${f}.js`)).roles, K: (await import(`./colony-${f}.js`)).colonies, Y: w.yards || {}, D: w.defences || {} }, SKIN = .05, STEPS = 320, WAYS = 48; let bad = 0;
const spinOf = (p) => { while (p && p.kind !== 'spin') p = p.parent; return p; }, loose = (p) => { while (p) { if (['sweep', 'open', 'haul'].includes(p.kind)) return true; p = p.parent; } return false; };
const v = [0, 1, 2].map(() => new THREE.Vector3()), q = new THREE.Vector3();
function walk(p, h, fn) { const P = p.geo.attributes.position.array; for (let i = 0; i < P.length; i += 9) { v.forEach((a, k) => a.fromArray(P, i + k * 3)); const n = Math.min(400, Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / h))); for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) fn(q.set(0, 0, 0).addScaledVector(v[0], 1 - (s + t) / n).addScaledVector(v[1], s / n).addScaledVector(v[2], t / n)); } }
function turning(u) {
  const parts = u.parts.filter((p) => p.geo && !loose(p)), out = [], wheels = [...new Set(parts.map(spinOf).filter(Boolean))], done = new Set();
  for (const w of wheels) { const A = w.at, X = w.axis.clone().normalize(), mine = parts.filter((p) => spinOf(p) === w), R = Math.max(...mine.map((p) => { let r = 0; walk(p, 1e9, (c) => { const d = c.clone().sub(A), a = d.dot(X); r = Math.max(r, d.addScaledVector(X, -a).length()); }); return r; })), h = Math.max(R / 160, u.len / STEPS / 4), seen = new Map(), cell = (c) => { const d = c.clone().sub(A), a = d.dot(X), r = d.addScaledVector(X, -a).length(); return [Math.round(a / h), Math.round(r / h), r, a]; };
    for (const p of mine) walk(p, h, (c) => { const [a, r] = cell(c); seen.set(a * 8192 + r, 1); }); done.add(w);
    const other = (p) => { const s = spinOf(p); return s !== w && !(s && (done.has(s) || (s.o.w === w.o.w && s.axis.angleTo(w.axis) < .01 && s.at.clone().sub(A).cross(X).length() < .01))); }, Y = Math.abs(X.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), U = Y.addScaledVector(X, -Y.dot(X)).normalize(), W = X.clone().cross(U), wall = new Map(), rest = parts.filter(other), hit = new Map();
    for (const p of rest) if (!spinOf(p)) walk(p, h, (c) => { const [a, , r] = cell(c), d = c.clone().sub(A), t = Math.floor((Math.atan2(d.dot(W), d.dot(U)) / Math.PI / 2 + 1) * WAYS) % WAYS; if (r > R) return; const g = wall.get(a) || wall.set(a, new Float32Array(WAYS)).get(a); g[t] = Math.max(g[t], r); });
    const core = (a) => { let m = 0; for (let k = -1; k < 2; k++) { const g = wall.get(a + k); if (g) m = Math.max(m, Math.min(...g)); } return m; };
    for (const p of rest) walk(p, h, (c) => { const [a, r, d] = cell(c); if (d > R || !seen.has(a * 8192 + r) || d < core(a) * 1.09 + R * SKIN) return; const g = hit.get(p) || { n: new Set(), lo: 1e9, hi: 0, x0: 1e9, x1: -1e9 }; g.n.add(a * 8192 + r); g.lo = Math.min(g.lo, d); g.hi = Math.max(g.hi, d); g.x0 = Math.min(g.x0, c.x); g.x1 = Math.max(g.x1, c.x); hit.set(p, g); });
    for (const [p, g] of hit) if (g.n.size > 3) out.push(`wheel at x ${w.at.x.toFixed(0)} (radius ${R.toFixed(0)}) cuts "${p.o.name || p.kind}" at x ${g.x0.toFixed(0)}..${g.x1.toFixed(0)}, ${g.lo.toFixed(0)}..${g.hi.toFixed(0)} m from the axis`); }
  return out;
}
function cargo(u) {
  const units = u.info.units || [], out = new Map(), M = units.map((c) => { const x = new THREE.Vector3(...c.way), y = new THREE.Vector3(...c.up), z = x.clone().cross(y); return { c, x, y, z, p: new THREE.Vector3(...c.p) }; }); if (!M.length) return [];
  const S = Math.max(...units.map((c) => c.l)), key = (p) => `${Math.floor(p.x / S)}:${Math.floor(p.y / S)}:${Math.floor(p.z / S)}`, at = new Map(); for (const m of M) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const n = `${Math.floor(m.p.x / S) + i}:${Math.floor(m.p.y / S) + j}:${Math.floor(m.p.z / S) + k}`; (at.get(n) || at.set(n, []).get(n)).push(m); }
  const all = new Set(), d = new THREE.Vector3(); for (const p of u.parts) { if (!p.geo || p.kind === 'loose' || spinOf(p) || loose(p)) continue; walk(p, units[0].s / 3, (c) => { for (const m of at.get(key(c)) || []) { d.copy(c).sub(m.p); if (Math.abs(d.dot(m.x)) < m.c.l * .44 && Math.abs(d.dot(m.y)) < m.c.s * .36 && Math.abs(d.dot(m.z)) < m.c.s * .36) { all.add(m); const n = p.o.name || p.kind; out.set(n, (out.get(n) || new Set()).add(m)); } } }); }
  M.forEach((a, i) => { for (let j = i + 1; j < M.length; j++) { const b = M[j]; if (a.p.distanceTo(b.p) > S * 1.5) continue; d.copy(b.p).sub(a.p); if (Math.abs(d.dot(a.x)) < (a.c.l + b.c.l) * .44 && Math.abs(d.dot(a.y)) < (a.c.s + b.c.s) * .36 && Math.abs(d.dot(a.z)) < (a.c.s + b.c.s) * .36) out.set('another container', (out.get('another container') || new Set()).add(a)); } });
  return [...out].map(([n, s]) => `${s.size} of ${units.length} containers meet "${n}"`);
}
// 3: two mounts that aim (guns, cranes) meet somewhere in their turning ranges. Each one turns by itself, so any angle of one can meet any angle of the other: compare the space that each one sweeps, in cubes of R / FINE
const FINE = 36, SWEPT = 5, mountOf = (p) => { let m = null; while (p) { if (p.kind === 'sweep') m = p; p = p.parent; } return m; };
function guns(u, k) {
  const of = new Map(); for (const p of u.parts) { const m = p.geo && mountOf(p); if (m) (of.get(m) || of.set(m, []).get(m)).push(p); }
  const G = [...of].map(([m, list]) => { const X = m.axis.clone().normalize(), at = m.at.clone(), move = new THREE.Vector3(); let R = 0; for (let p = m.parent; p; p = p.parent) if (p.kind === 'open' && p.slide) move.add(p.slide); at.add(move); for (const p of list) walk(p, 1e9, (c) => { R = Math.max(R, c.clone().add(move).distanceTo(at)); });
    const i = u.parts.indexOf(m), name = k.mods.find((q) => q.move && k.all[q.move] === m)?.name || m.o.name || 'mount'; return { m, list, X, at, move, R, name, i }; }), out = [];
  // the solid cubes of a mount round its axis: along it, out from it, and the angle. T: for each ring (height, distance) the angles that the mount covers in its turn
  const cubes = (g, h) => { const S = new Map(), d = new THREE.Vector3(); for (const p of g.list) walk(p, h, (c) => { d.copy(c).add(g.move).sub(g.at); const n = (Math.round(d.x / h) + 512) * 1048576 + (Math.round(d.y / h) + 512) * 1024 + Math.round(d.z / h) + 512; if (!S.has(n)) S.set(n, d.clone()); }); return [...S.values()]; };
  const N = 256, frame = (g) => { const U = Math.abs(g.X.x) < .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1); U.addScaledVector(g.X, -U.dot(g.X)).normalize(); return [U, g.X.clone().cross(U)]; };
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = G[i], b = G[j]; if (a.name === 'mount' || b.name === 'mount') continue; if (a.at.distanceTo(b.at) > a.R + b.R) continue; const h = Math.min(a.R, b.R) / FINE, [U, W] = frame(a), T = new Map(), amp = a.m.o.amp || 0, key = (d) => { const y = d.dot(a.X), u = d.dot(U), w = d.dot(W); return [Math.round(y / h) * 4096 + Math.round(Math.hypot(u, w) / h), Math.atan2(w, u) / Math.PI / 2 * N]; };
    for (const c of cubes(a, h)) { const [n, t] = key(c), row = T.get(n) || T.set(n, new Uint8Array(N)).get(n), w = Math.min(N / 2, amp / Math.PI / 2 * N); for (let s = Math.floor(t - w); s <= Math.ceil(t + w); s++) row[(s + N * 2) % N] = 1; }
    const amb = b.m.o.amp || 0, n = Math.max(1, Math.ceil(2 * amb * b.R / h / 1.5)), off = b.at.clone().sub(a.at), e = new THREE.Vector3(), near = cubes(b, h), hit = new Set(); for (let s = 0; s <= n && hit.size <= SWEPT; s++) for (const c of near) { e.copy(c).applyAxisAngle(b.X, amb * (s / n * 2 - 1)).add(off); if (e.lengthSq() > a.R * a.R) continue; const [r, t] = key(e); if (T.get(r)?.[(Math.round(t) + N * 2) % N]) hit.add(r); }
    if (hit.size > SWEPT) out.push(`${a.name} at ${a.at.toArray().map(Math.round)} and ${b.name} at ${b.at.toArray().map(Math.round)} meet when they turn`); }
  return out;
}
for (const L of lang) if (!Object.keys(sets[L] || {}).length) { bad++; console.log(`${f} ${L}: no models in this set`); }
for (const L of lang) for (const [c, [name, , fn]] of Object.entries(sets[L] || {})) {
  if (c === 'mod' || !c.includes(only)) continue; const k = new Yard(m.pal, SETS.indexOf(L) * 31 + c.length * 7 + (+c.slice(-1) || 0) + 3); fn(k); const u = assemble(k, m.look, 3, f, /^(station|colony|yard|def)/.test(c)).userData, say = [...(gunsOnly ? [] : [...turning(u), ...cargo(u)]), ...guns(u, k)]; bad += say.length; console.log(`${f} ${L} ${c} ${name}: ${say.join('; ') || 'clear'}`);
}
process.exit(bad ? 1 : 0);
