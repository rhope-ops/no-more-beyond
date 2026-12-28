// Writes hull-places.js: the fixed places of every ship, read from the model itself. The Maintainer, 2026-12-28, 8:32 AM Central: "fixed places based on hull. let's give a lot of options for hulls."
// Usage: node hulls.mjs <folder of the npm package three> [--check] [--list]. --check writes nothing and exits 1 when hull-places.js is different. --list prints the twins and the gaps for each faction and size.
// It stands outside the game folder: it reads the proposals, and nothing of the game may load those (proposals.test.mjs). It is a list to talk about, and no ship changes.
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const ME = dirname(fileURLToPath(import.meta.url)), OUT = resolve(ME, 'hull-places.js'), HERE = resolve(ME, '../../../previews/westerlund'), args = process.argv.slice(2), dir = args.find((x) => !x.startsWith('--'));
if (!dir) { console.error('usage: node hulls.mjs <three folder> [--check] [--list]'); process.exit(2); }
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) });
const { Yard } = await import('../../../previews/westerlund/yard.js'), { fleet } = await import('../../../previews/westerlund/game-models.js'), { catalog, FLEETS } = await import('../../../previews/westerlund/data.js');
// what a module name is for the person who builds a ship. The names are those of shipdata.js; a new name stops the work
const NAMED = Function(`return ${readFileSync(resolve(HERE, 'shipdata.js'), 'utf8').match(/const NAMED = (\{[\s\S]*?\n\});/)[1]}`)();
const SLOT = { rail: 'railgun', laser: 'beam', missiles: 'missiles', flak: 'point defence', shield: 'shield', reactor: 'reactor', radiator: 'radiator', drive: 'engine', folder: 'folder', bridge: 'bridge', '=sensor': 'sensor', '=tank': 'tank', '=green': 'garden', '=cargo': 'hold', '=crane': 'arm', '=cutter': 'cutter', '=relay': 'relay', '=rocks': 'thrower', '=bank': 'battery' };
const MORE = { Pilot: 'bridge', 'Pilot pod': 'bridge', 'Mind cells': 'bridge', 'Rocket crate': 'missiles', 'Missile tube': 'missiles', 'Missile tubes': 'missiles', 'Missile rail': 'missiles', 'Antimatter warhead': 'missiles', 'Antimatter warheads': 'missiles', 'Full pits': 'missiles', 'Wing gun': 'railgun', 'X-ray slits': 'beam', 'Carrier bay': 'fighters', 'Fighter slot': 'fighters', 'Fighter slits': 'fighters', 'Push drones': 'fighters', 'Dart slits': 'boarding', 'Gravity well': 'arm', Voice: 'sensor', Ore: 'hold', 'Cold stores': 'hold', 'Cold mass': 'hold', 'Guest cabin': 'cabin', Ward: 'cabin',
  Jammer: 'jammer', Stunner: 'jammer', 'Fold anchor': 'jammer', 'Anchor launcher': 'boarding', 'Boarding ram': 'boarding', 'Heat source (?)': 'reactor', 'Bends space (?)': 'folder', 'Small unknown emitter': 'unknown', 'Unknown emitter': 'unknown', 'Grazing comb': 'unknown', 'The empty line': 'unknown', 'Field source (?)': 'unknown' }; // names that a fight does not read yet, and those of the proposals
export const LONG = [[60, 'Craft'], [300, 'Small'], [1000, 'Large'], [2500, 'Capital'], [Infinity, 'Sovereign']]; // m, as in spill.js (60) and parts.js (300, 1000, 2500)
export const WIDE = [[3, 'S'], [9, 'M'], [24, 'L'], [Infinity, 'XL']]; // m, the radius of the module in the model. 9 and 24 are the limits that shipdata.js sets for a small and a middle ship
const step = (T, v) => T.find(([m]) => v < m)[1], arr = (v) => v.toArray?.() ?? v;
const box = (k) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of k.all) for (let i = 0; i < p.pos.length; i++) { const v = p.pos[i]; if (v < lo[i % 3]) lo[i % 3] = v; if (v > hi[i % 3]) hi[i % 3] = v; } return { lo, hi }; };
// the way of a weapon: a mount that turns stands on a face of the hull, a fixed one looks where its mouth looks
const face = (p, B) => { const y = (p[1] - (B.lo[1] + B.hi[1]) / 2) / (B.hi[1] - B.lo[1]), z = (p[2] - (B.lo[2] + B.hi[2]) / 2) / (B.hi[2] - B.lo[2]); return Math.abs(z) > Math.abs(y) ? 'side' : y >= 0 ? 'top' : 'belly'; };
const way = (d) => (d[0] > .6 ? 'ahead' : d[0] < -.6 ? 'astern' : Math.abs(d[2]) > Math.abs(d[1]) ? 'side' : d[1] > 0 ? 'top' : 'belly');
const AIMS = new Set(['railgun', 'beam', 'missiles', 'point defence', 'jammer', 'boarding', 'unknown']);
async function read(f, set, key, from, unit = 1) {
  const m = await fleet(f, set), o = from ? await fleet(from.fleet, from.set) : m, n = 'ABRKYD'.indexOf(set), k = new Yard(o.pal, n * 31 + key.length * 7 + (+key.slice(-1) || 0) + 3), L = m.models[set][key]; L[2](k);
  const B = box(k), faction = from?.fleet ?? f, N = new Map(), add = (kind, r, dir) => { const id = [kind, step(WIDE, r * unit), dir].join('|'); N.set(id, (N.get(id) || 0) + 1); }, turns = (p) => { for (let q = p; q; q = q.parent) if (q.kind === 'sweep') return true; return false; };
  for (const [i, q] of k.mods.entries()) { const s = NAMED[q.name], kind = MORE[q.name] || SLOT[s?.[0]]; if (!kind) throw new Error(`${f}-${set}-${key}: the module "${q.name}" has no line.`); if (kind === 'engine' || kind === 'bridge') continue; const p = arr(q.p); let dir = '-';
    if (AIMS.has(kind)) { const l = (k.mouths || []).filter((w) => w.mod === i), near = l.length ? l : (k.mouths || []).filter((w) => Math.hypot(...arr(w.p).map((v, i) => v - p[i])) < (q.r || 3) * 2.5); const w = near[0]; dir = !w ? face(p, B) : turns(w.part) ? `turns, ${face(p, B)}` : way(arr(w.d)); }
    add(kind, q.r || 3, dir); }
  // parked fighters (berth) and containers: the model keeps them outside its list of modules. The containers of one face are one place
  const berths = k.info.berths || []; if (berths.length && ![...N.keys()].some((q) => q.startsWith('fighters'))) for (const b of berths) add('fighters', 5, '-');
  { const R = {}; for (const u of k.info.units || []) R[face(u.p, B)] = (R[face(u.p, B)] || 0) + u.l * u.s * u.s; for (const w in R) add('hold', Math.cbrt(R[w]) / 2, w); if (!k.info.units?.length && (k.info.holds?.length || 0) > 3) add('hold', Math.cbrt(k.info.holds.length) * k.info.holds[0].s, '-'); }
  for (const p of k.all) for (const e of p.engines || []) add(turns(p) ? 'swivel engine' : 'engine', e.r || 1, turns(p) ? (arr(e.p)[0] > (B.lo[0] + B.hi[0]) / 2 ? 'bow' : 'stern') : 'astern');
  if (!k.all.some((p) => p.engines?.length) && k.info.slits) for (const s of k.info.slits) add('engine', Math.hypot(...arr(s.p[0]).map((v, i) => v - arr(s.p.at(-1))[i])) / 6, 'astern');
  if (![...N.keys()].some((q) => q.startsWith('folder')) && k.marks.folder) add('folder', 8, '-');
  const len = Math.round(Math.max(...B.hi.map((v, i) => v - B.lo[i])) * unit); return { id: `${f}-${set}-${key}`, name: L[0], faction, len, size: step(LONG, len), places: [...N].map(([id, c]) => [...id.split('|'), c]).sort((a, b) => a.join().localeCompare(b.join())) };
}
const SKIP = /suit|body|Probe|probe/; const ships = [];
for (const f of FLEETS.map((r) => r[3])) for (const q of catalog(f)) if (q.sec === 'ship' && !SKIP.test(q.type) && q.set !== 'S') { const m = (await fleet(f, q.set)).models?.[q.set]?.[q.key]; if (m) ships.push({ ...await read(f, q.set, q.key), role: q.type, shelf: q.size }); }
{ const own = await import('../../../previews/westerlund/fleet-own.js'); for (const key of Object.keys(own.models.A)) ships.push({ ...await read('own', 'A', key, own.from[key], own.unit?.[key]), role: own.models.A[key][1].split(':')[0], idea: 1 }); }
const text = `// Written by hulls.mjs. Do not change it by hand. The fixed places of each ship, as its model has them. idea: a proposal that waits for the Yes of the Maintainer\n// places: [what goes in, size, where it looks, how many]. Sizes by the radius of the module in the model: S under 3 m, M under 9 m, L under 24 m, XL over that\nexport const HULLS = [\n${ships.map((s) => `  ${JSON.stringify(s)},`).join('\n')}\n];\n`;
if (args.includes('--check')) { const same = existsSync(OUT) && readFileSync(OUT, 'utf8') === text; console.log(same ? 'hull-places.js is up to date' : 'hull-places.js is different: run node hulls.mjs <three folder>'); process.exitCode = same ? 0 : 1; } else writeFileSync(OUT, text);
// ---- twins and gaps
// Two ships are the same hull when three quarters of their places agree and their main use is the same. A place agrees fully when kind, size and way are the same, half when the size is one step away or the way is different, and a quarter when only the kind is the same. n places of one sort count as the root of n, and what each ship needs to live (LIFE) counts half
const LIFE = new Set(['engine', 'swivel engine', 'reactor', 'radiator', 'tank', 'folder', 'sensor', 'battery']), RANK = ['S', 'M', 'L', 'XL'], TWIN = .75;
const units = (h) => h.places.map(([k, s, d, n]) => ({ k, s: RANK.indexOf(s), d, w: Math.sqrt(n) * (LIFE.has(k) ? .5 : 1) })), sum = (l) => l.reduce((t, q) => t + q.w, 0);
const alike = (a, b) => { const A = units(a), B = units(b), all = sum(A) + sum(B); let got = 0; for (const f of [(x, y) => (x.s === y.s && x.d === y.d ? 1 : 0), (x, y) => (x.s === y.s || (x.d === y.d && Math.abs(x.s - y.s) === 1) ? .5 : 0), () => .25]) for (const x of A) for (const y of B) { const v = x.k === y.k ? f(x, y) : 0, m = Math.min(x.w, y.w); if (!v || m < 1e-9) continue; got += 2 * m * v; x.w -= m; y.w -= m; } return got / all; };
const USE = { railgun: 1, beam: 1, missiles: 'missiles', fighters: 'fighters', hold: 'load and work', arm: 'load and work', cutter: 'load and work', thrower: 'load and work', garden: 'load and work', cabin: 'load and work', jammer: 'tricks', boarding: 'boarding', relay: 'tricks' };
const use = (h) => { const G = {}; for (const [k, s, d, n] of h.places) { let g = USE[k]; if (g === 1) g = d === 'ahead' || d === 'astern' ? 'fixed bow gun' : d.startsWith('turns') ? 'turrets' : 'broadside'; if (g) G[g] = (G[g] || 0) + 2 ** RANK.indexOf(s) * Math.sqrt(n); } return Object.entries(G).sort((a, b) => b[1] - a[1])[0]?.[0] || 'people'; };
if (args.includes('--list')) for (const f of FLEETS.map((r) => r[3]).filter((q) => q !== 'xft')) for (const [, size] of LONG) {
  const C = [], seen = new Set(); for (const h of ships.filter((q) => q.faction === f && q.size === size)) { if (seen.has(h.name)) continue; seen.add(h.name); const c = C.find((q) => use(q[0]) === use(h) && alike(q[0], h) >= TWIN); if (c) c.push(h); else C.push([h]); } // one name = one ship; the catalog can hold an older drawing of it
  const old = C.filter((c) => c.some((h) => !h.idea)); console.log(`${f} ${size}: ${[...seen].length} ships, ${old.length} hulls today, ${C.length} with the proposals`); for (const c of C) console.log(`  ${use(c[0])}: ${c.map((h) => `${h.idea ? '+' : ''}${h.name}`).join(' = ')}`);
}
