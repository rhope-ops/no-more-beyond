// One class of ships for a fleet battle: the mould. assemble() (yard.js) builds one ship; this file takes its parts and makes one geometry of them, so a ship is one draw and not one for each part.
//   const C = await mould(['exu', 'P', 'role5']);
//   C.cut[l], C.whole[l]   geometry at level l (0 near, 1 to 4 far). cut: the hull in cells, for a ship that is hit. whole: before the cut, a third of the triangles, for a ship that nobody hit. The surface is the same one
//   C.runs[l]              the list of cut[l], packed, with the place of each cell in it (fleet-live.js): a broken ship makes its own list from it
//   C.error[l], C.rough[l] how far a corner may lie from its true place at that level, in metres: of whole, and of cut. The drawing takes a level only when this is about one pixel
//   C.parts                what moves by itself (guns, dishes, wheels, doors): { at, axis, kind, o, up, cell }. up: number of the part that carries it, or -1: the hull at its cell
//   C.spec, C.mods         for the damage simulation (plain data, so a Worker can take it), and what the picture must know about each module
// Each corner carries cid: the number of its hull cell + 1, and for a part that moves C.cells + its number + 1. The tables of fleet-draw.js say where that is now.
import { THREE, hullMaterial } from './stage.js';
import { Yard, assemble } from './yard.js';
import { cleanSpec } from './sim.js';
import { EDGE_DATA } from './plating.js';
import { isSmall } from './small.js';
import { runs, pack } from './fleet-live.js';
import { plates } from './fleet-plates.js';
const KEEP = [['position', 3], ['normal', 3], ['color', 3], ['mat', 4], ['cid', 1], ...Object.entries(EDGE_DATA)], mods = {};
export const LEVELS = [0, 1 / 320, 1 / 110, 1 / 46, 1 / 24], GRAIN = [0, 0, 0, .35, .9]; // LEVELS: size of a cluster as a share of the length. GRAIN: for a ship that is hit the last two are made of cells (plates()), so there it is a share of the width of a cell
const load = async ([f, set, key]) => { const base = mods[f] ??= await import(`./fleet-${f}.js`), m = set === 'A' || set === 'B' || set === 'C' ? base : mods[f + set] ??= await import(`./new-${f}.js`); return { fn: m.models[set][key][2], pal: m.pal || base.pal, look: m.look || base.look, dress: m.dress || base.dress }; };

// many triangle lists -> one list with an index. Equal corners become one, so the card works out each only once
class Soup {
  constructor(n) { this.a = Object.fromEntries(KEEP.map(([k, z]) => [k, new Float32Array(n * z)])); this.n = 0; }
  add(g, id) { const m = g.attributes.position.count; for (const [k, z] of KEEP) if (k !== 'cid') this.a[k].set(g.attributes[k].array, this.n * z); if (typeof id === 'number') this.a.cid.fill(id, this.n, this.n + m); else this.a.cid.set(id, this.n); this.n += m; }
}
const F = new Float32Array(1), I = new Int32Array(F.buffer), bits = (x) => { F[0] = x; return I[0]; };
// size 0: only equal corners become one. Else all corners in one box of this size, with the same cell and about the same direction, take the place of the first of them; triangles that become a line go away
// turn: how much two directions may differ (cosine)
function weld(s, size, turn = .8) {
  const n = s.n, { position: P, normal: N, color: C, mat: M, cid: D, edg: E } = s.a, H = 1 << Math.ceil(Math.log2(n * 1.6 + 16)), head = new Int32Array(H).fill(-1), next = new Int32Array(n), of = new Int32Array(n), first = new Int32Array(n), q = size ? 1 / size : 0; let m = 0;
  const same = size ? (i, j) => D[i] === D[j] && Math.floor(P[i * 3] * q) === Math.floor(P[j * 3] * q) && Math.floor(P[i * 3 + 1] * q) === Math.floor(P[j * 3 + 1] * q) && Math.floor(P[i * 3 + 2] * q) === Math.floor(P[j * 3 + 2] * q) && N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > turn && M[i * 4 + 3] === M[j * 4 + 3] && (M[i * 4 + 2] > 0) === (M[j * 4 + 2] > 0)
    : (i, j) => { for (let k = 0; k < 3; k++) if (P[i * 3 + k] !== P[j * 3 + k] || N[i * 3 + k] !== N[j * 3 + k] || C[i * 3 + k] !== C[j * 3 + k]) return false; for (let k = 0; k < 4; k++) if (M[i * 4 + k] !== M[j * 4 + k] || E[i * 4 + k] !== E[j * 4 + k]) return false; return D[i] === D[j]; };
  for (let i = 0; i < n; i++) { const o = i * 3, x = size ? Math.floor(P[o] * q) : bits(P[o]), y = size ? Math.floor(P[o + 1] * q) : bits(P[o + 1]), z = size ? Math.floor(P[o + 2] * q) : bits(P[o + 2]); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(D[i], 2654435); h = (h ^ (h >>> 15)) & (H - 1); let j = head[h]; while (j >= 0 && !same(i, first[j])) j = next[j]; if (j < 0) { j = m++; first[j] = i; next[j] = head[h]; head[h] = j; } of[i] = j; }
  const ix = new Uint32Array(n), had = size ? new Map() : null; let t = 0; for (let i = 0; i < n; i += 3) { if (size && isSmall(M[i * 4 + 3])) continue; /* too small to see from far away (small.js) */ const a = of[i], b = of[i + 1], c = of[i + 2]; if (a === b || b === c || a === c) continue; if (had) { /* many small triangles become the same one: it is drawn once */ const [x, y, z] = a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b], h = x * m + y; let l = had.get(h); if (!l) had.set(h, l = []); if (l.includes(z)) continue; l.push(z); } ix[t++] = a; ix[t++] = b; ix[t++] = c; }
  const g = new THREE.BufferGeometry(); for (const [k, z] of KEEP) { if (size && EDGE_DATA[k]) continue; /* far away no edge has a width, and the hull shader does not read these (FAR, LITE) */ const from = s.a[k], to = new Float32Array(m * z); for (let i = 0; i < m; i++) for (let c = 0; c < z; c++) to[i * z + c] = from[first[i] * z + c]; g.setAttribute(k, new THREE.BufferAttribute(to, z)); } g.setIndex(new THREE.BufferAttribute(m < 65535 ? Uint16Array.from(ix.subarray(0, t)) : ix.slice(0, t), 1)); return g;
}
const far = (...q) => { const { a, ix } = plates(...q), g = new THREE.BufferGeometry(), n = a.cid.length; for (const [k, z] of KEEP) if (a[k]) g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(a[k]), z)); g.setIndex(new THREE.BufferAttribute(n < 65535 ? Uint16Array.from(ix) : Uint32Array.from(ix), 1)); return g; };
const all = new Map();
export const mould = (id) => { const key = id.join('-'); if (!all.has(key)) all.set(key, make(id)); return all.get(key); };
async function make(id) {
  const { fn, pal, look, dress } = await load(id), k = new Yard(pal, 7); fn(k); const G = assemble(k, look, 3, id[0], false), L = G.userData, before = L.parts.map((p) => p.geo); for (const g of before) if (g) g.dispose = () => {}; // arm() gives the hull parts new, cut geometry and drops the old one: it is still needed here
  // the Congress opens every weapon slit when it fights (dress() says so with slits). The doors are corners in the mesh of the hull, so the mould takes them open. arm() shuts them again: keep the open ones first
  const lids = k.lids || [], open = new Map(); lids.forEach((q, i) => L.lid(i, 1)); for (const q of lids) if (q.part.geo) open.set(q.part.geo, [q.part.geo.attributes.position.array.slice(), q.part.geo.attributes.normal.array.slice()]);
  L.arm(); const more = dress?.(THREE, G); if (L.slits) { lids.forEach((q, i) => L.lid(i, 1)); for (const [g, [a, b]] of open) { g.attributes.position.array.set(a); g.attributes.normal.array.set(b); } } const parts = L.parts, cells = L.spec.units.reduce((n, u) => n + u.cells.length, 0), units = parts.filter((p) => p.unit != null), own = parts.filter((p) => p.home !== p), no = new Map(own.map((p, i) => [p, i]));
  // corners of the uncut hull belong to one cell of their unit: a whole ship is one piece for each unit, so any cell will do
  const soup = (list) => { const s = new Soup(list.reduce((n, [g]) => n + g.attributes.position.count, 0)); for (const [g, c] of list) s.add(g, c); return s; }, moving = own.filter((p) => p.geo).map((p) => [p.geo, cells + no.get(p) + 1]), hulls = units.filter((p) => p.geo);
  const cut = soup([...hulls.map((p) => [p.geo, p.geo.attributes.cid.array]), ...moving]), whole = soup([...hulls.map((p) => [before[p.id], p.base + 1]), ...moving]), error = LEVELS.map((x) => x * L.len), grain = Math.max(...L.spec.units.map((u) => u.s)), rough = error.map((e, l) => (GRAIN[l] ? Math.max(GRAIN[l] * grain, error[l - 1] * 2) : e)); /* never before the level under it had its turn */
  const C = { id, key: id.join('-'), fleet: id[0], len: L.len, look, cells, error, rough, cut: error.map((e, l) => (l < 3 ? weld(cut, e) : l < 4 ? far(cut, cells, 6, .1, grain, look?.sheen) : far(cut, cells, 3, .2, grain, look?.sheen))), whole: error.map((e, l) => weld(whole, e, l < 3 ? .8 : .5)), box: L.box.clone(), engines: [], hides: L.hides };
  // a hull that has large smooth plates gains nothing from flat plates for each cell: there the level before stays
  // as[l]: the first level with the same geometry. A broken ship keeps one list of its own for it (fleet-draw.js)
  C.as = LEVELS.map((_, l) => l); for (let l = 3; l < LEVELS.length; l++) if (C.cut[l].index.count > C.cut[l - 1].index.count * (l < 4 ? .65 : .9)) { C.cut[l].dispose(); C.cut[l] = C.cut[l - 1]; C.as[l] = C.as[l - 1]; }
  C.sphere = L.box.getBoundingSphere(new THREE.Sphere()); C.centers = new Float32Array(cells * 3); C.unitOf = new Uint16Array(cells); C.units = L.spec.units.map((u, i) => { const base = units[i].base; u.cells.forEach((c, j) => { C.centers.set(c, (base + j) * 3); C.unitOf[base + j] = i; }); return { base, n: u.cells.length, hab: u.kind === 'hab', at: u.at, axis: u.axis, w: u.w }; });
  C.parts = own.map((p) => ({ kind: p.kind, o: { ...p.o }, at: p.at || new THREE.Vector3(), axis: p.axis, slide: p.slide, dir: p.dir, up: no.has(p.parent) ? no.get(p.parent) : -1, cell: p.home.base + (p.cell ?? topCell(p)) }));
  for (const p of parts) for (const [i, e] of p.engines.entries()) C.engines.push({ p: e.p, d: e.d, r: e.r, h: e.h, part: no.has(p) ? no.get(p) : -1, cell: p.home.base + nearest(p.home.lat.at, e.p), from: p, i });
  C.hab = C.units.some((u) => u.hab && u.w); C.spec = cleanSpec(L.spec); C.mods = L.spec.units.flatMap((u, i) => u.mods.map((m, j) => ({ unit: i, mod: j, cell: units[i].base + m.cell, stop: m.m.move && no.has(parts[m.m.move]) ? no.get(parts[m.m.move]) : -1, jet: m.m.jet == null ? -1 : C.engines.findIndex((e) => e.from === m.m.part && e.i === m.m.jet) }))); for (const e of C.engines) delete e.from;
  // the hull material that can break, with what the fleet does to it; each ship makes its own from it (fleet-draw.js)
  C.o = { ...look, seed: 3, burn: true, fine: true }; const m = hulls[0].mesh[0].material; C.u = m.userData.u; C.dress = dress; C.shard = L.shard; C.sheet = more?.jet ? { geometry: more.jet.geometry, material: more.jet.material, cell: sheetCell(more.jet.geometry, units) } : null; /* an exhaust that is one flat sheet and no row of flames */ { const g = C.whole[2], ix = g.index.array, P = g.attributes.position.array; C.hull2 = new Float32Array(ix.length * 3); for (let i = 0; i < ix.length; i++) for (let c = 0; c < 3; c++) C.hull2[i * 3 + c] = P[ix[i] * 3 + c]; }
  C.runs = C.cut.map((g, l) => C.as[l] === l && pack(g.index.array, runs(g.index.array, g.attributes.cid.array, cells + own.length))); const n = (g) => g.index.count / 3; C.tris = { cut: C.cut.map(n), whole: C.whole.map(n) }; for (const p of parts) p.geo?.dispose(); for (const g of [...C.cut, ...C.whole]) for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(drop); C.u.uAO.value.onUpdate = empty; /* the card has the shadow volume now: 2 to 3 MB for each class. Each class has its own */ /* no closure may stay on C: it would keep every list of this function in memory */ return C;
}
function drop() { this.array = null; } // the card has it now
function empty(t) { t.image.data = null; } // the same for a texture. Not inside make(): see there
const nearest = (at, p) => { let b = Infinity, k = 0; at.forEach((c, i) => { const d = (c[0] - p.x) ** 2 + (c[1] - p.y) ** 2 + (c[2] - p.z) ** 2; if (d < b) { b = d; k = i; } }); return k; };
// the hull cell nearest to the middle of the exhaust
const sheetCell = (g, units) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); let b = Infinity, k = 0; for (const p of units) { const i = nearest(p.lat.at, c), q = p.lat.at[i], d = (q[0] - c.x) ** 2 + (q[1] - c.y) ** 2 + (q[2] - c.z) ** 2; if (d < b) { b = d; k = p.base + i; } } return k; };
const topCell = (p) => { while (p.parent.home !== p.parent) p = p.parent; return p.cell || 0; };
export { hullMaterial };
