// Connection check: does every part of every round-2 model touch the rest of it? A model fails when a piece longer than 3 % of it touches nothing.
// Usage: node connect.mjs <folder of the npm package three> <fleet, for example spc> [A|B|R|K; Y yards and D defenses from works-<fleet>.js] [text in the model key]. Exit 1 when a piece is loose.
// It fills the triangles into a grid of 260 steps, so it does not see gaps below about 0.8 % of the length. Fleets with doors are checked closed and open.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
const [dir, f, lang = 'ABRK', only = ''] = process.argv.slice(2); if (!dir || !f) { console.error('usage: node connect.mjs <three folder> <fleet> [A|B] [key]'); process.exit(2); }
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) });
const THREE = await import('three'), { Yard, assemble } = await import('./yard.js'), m = await import(`./fleet-${f}.js`), w = existsSync(new URL(`./works-${f}.js`, import.meta.url)) ? await import(`./works-${f}.js`) : {}, sets = { ...m.models, ...(f === 'cng' && (await import('./diamond-cng.js')).models), ...(existsSync(new URL(`./new-${f}.js`, import.meta.url)) ? (await import(`./new-${f}.js`)).models : {}), R: (existsSync(new URL(`./roles-${f}.js`, import.meta.url)) ? (await import(`./roles-${f}.js`)).roles : {}), K: (existsSync(new URL(`./colony-${f}.js`, import.meta.url)) ? (await import(`./colony-${f}.js`)).colonies : {}), Y: w.yards || {}, D: w.defences || {} }, STEPS = 260, SMALL = .03; let bad = 0;
const inside = (p) => { while (p) { if (p.kind === 'open') return true; p = p.parent; } return false; };
function pieces(G, u) {
  G.updateMatrixWorld(true); const h = u.len / STEPS, at = new Map(), key = (x, y, z) => ((x + 2048) * 4096 + y + 2048) * 4096 + z + 2048, [a, b, d] = [0, 0, 0].map(() => new THREE.Vector3()), put = (w, s, t, p) => { const q = key(...['x', 'y', 'z'].map((k) => Math.round((a[k] * w + b[k] * s + d[k] * t) / h))); if (!at.has(q)) at.set(q, p); };
  for (const p of u.parts) { if (!p.geo) continue; const P = p.geo.attributes.position.array, M = p.node.matrixWorld; for (let i = 0; i < P.length; i += 9) { a.fromArray(P, i).applyMatrix4(M); b.fromArray(P, i + 3).applyMatrix4(M); d.fromArray(P, i + 6).applyMatrix4(M); const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d), b.distanceTo(d)) / h * 1.05)); for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) put(1 - (s + t) / n, s / n, t / n, p); } }
  const left = new Set(at.keys()), out = []; while (left.size) { const s = left.values().next().value, todo = [s], c = { n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], parts: new Set() }; left.delete(s);
    while (todo.length) { const q = todo.pop(), v = [Math.floor(q / 4096 / 4096), Math.floor(q / 4096) % 4096, q % 4096]; c.n++; c.parts.add(at.get(q)); v.forEach((x, i) => { c.lo[i] = Math.min(c.lo[i], x); c.hi[i] = Math.max(c.hi[i], x); }); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) { const w = q + (i * 4096 + j) * 4096 + l; if (left.delete(w)) todo.push(w); } } out.push(c); }
  return out.sort((x, y) => y.n - x.n).slice(1).map((c) => ({ size: c.hi.map((x, i) => Math.round((x - c.lo[i] + 1) * h)), at: c.hi.map((x, i) => Math.round(((x + c.lo[i]) / 2 - 2048) * h)), parts: [...c.parts], long: Math.hypot(...c.hi.map((x, i) => x - c.lo[i])) * h }));
}
for (const L of lang) if (!Object.keys(sets[L] || {}).length) { bad++; console.log(`${f} ${L}: no models in this set`); }
for (const L of lang) for (const [c, [name, , fn]] of Object.entries(sets[L] || {})) {
  if (c === 'mod' || !c.includes(only)) continue; const k = new Yard(m.pal, 'ABRKYD'.indexOf(L) * 31 + c.length * 7 + (+c.slice(-1) || 0) + 3); fn(k); const G = assemble(k, m.look, 3, f, /^(station|colony|yard|def)/.test(c)), u = G.userData, say = [];
  for (const open of u.hides ? [0, 1] : [0]) { u.show(!!open); u.step(9, false, true); const free = u.info.free || 1, list = pieces(G, u); if (free > 1) { if (list.length + 1 !== free) say.push(`${list.length + 1} pieces, and the model names ${free} free drones`); continue; } for (const p of list) if (p.long > u.len * SMALL && (open || !p.parts.every(inside))) say.push(`${open ? 'open' : 'closed'}: ${p.size.join(' x ')} m at ${p.at.join(', ')} (${p.parts[0].o.name || p.parts[0].kind})`); } // behind closed doors a gap does not show
  bad += say.length; console.log(`${f} ${L} ${c} ${name}: ${say.join('; ') || 'connected'}`);
}
process.exit(bad ? 1 : 0);
