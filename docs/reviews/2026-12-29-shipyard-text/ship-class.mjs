// Writes previews/westerlund/ship-class.js: the class of each ship on the shelves of the shipyard, by its real length.
// Usage: node ship-class.mjs <folder of three>
// The rule: a Sovereign is a rank, so a ship on the shelf Sovereign keeps it at any length. Craft with a fight as their job are Fighters, the others Craft.
// Each other ship gets the class of its length (classOf in hull-view.js). No other ship is less than a Corvette.
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const T = `${process.argv[2]}/`, D = new URL('../../../previews/westerlund/', import.meta.url);
registerHooks({ resolve(s, c, n) { if (s === 'three') return { url: pathToFileURL(`${T}build/three.module.js`).href, shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: pathToFileURL(`${T}examples/jsm/${s.slice(13)}`).href, shortCircuit: true }; return n(s, c); } });
const imp = (p) => import(new URL(p, D)), { Yard, assemble } = await imp('yard.js'), { catalog, FLEETS, PROPOSED, NEW_ONLY, NEWS, WORKS } = await imp('data.js'), { classOf, ALL } = await imp('hull-view.js'), { taken } = await imp('redraw-fleet.js');
const line = readFileSync(new URL('app.js', D), 'utf8').match(/const fleetMod = (.*);/)[1].replace(/import\(/g, 'imp('), load = new Function('NEW_ONLY', 'NEWS', 'WORKS', 'imp', `return ${line}`)(NEW_ONLY, NEWS, WORKS, imp);
const known = new Map(ALL.flatMap((h) => h.ships.map((s) => [`${h.faction}-${s.set}-${s.key}`, s.len]))), WAR = new Set(['Fighter', 'Drones', 'Attack boats']), out = {}; let built = 0;
for (const [id] of [...FLEETS, ...PROPOSED]) {
  const f = id.slice(3), m = await load(f), o = out[f] = {};
  for (const q of catalog(f)) { if (q.sec !== 'ship') continue; let cls = q.size === 'Sovereign' ? 'Sovereign' : q.size === 'Craft' ? (WAR.has(q.type) || (f === 'xft') ? 'Fighter' : 'Craft') : null;
    if (!cls) { let len = known.get(`${f}-${q.set}-${q.key}`); if (!len) { const w = m.from?.[q.key], M = w?.fleet && w.fleet !== f ? await load(w.fleet) : m, e = taken?.[`${f}-${q.set}-${q.key}`] || m.models[q.set][q.key], kind = w?.set ?? q.set, fn = e[2] ?? M.models[w.set][w.key][2], { pal, look } = kind === 'P' ? M.next : kind === 'S' ? M.rig : M, k = new Yard(pal, 7); fn(k); const b = assemble(k, look, 1, w?.fleet ?? f, false).userData.box; len = Math.max(b.max.x - b.min.x, b.max.y - b.min.y); built++; } cls = classOf(Math.max(61, Math.round(len)), 'turrets'); if (cls === 'Sovereign') cls = 'Dreadnought'; }
    (o[cls] ??= []).push(q.set + q.key); } }
writeFileSync(new URL('ship-class.js', D), `// Written by docs/reviews/2026-12-29-shipyard-text/ship-class.mjs. Do not change it by hand. The class of each ship on the shelves of the shipyard: faction -> class -> set and key\nexport const SHIP_CLASS = {\n${Object.entries(out).map(([f, o]) => `  ${f}: { ${Object.entries(o).map(([c, l]) => `${c}: '${l.join(' ')}'`).join(', ')} },`).join('\n')}\n};\n`);
console.log('measured here:', built); for (const [f, o] of Object.entries(out)) console.log(f, Object.entries(o).map(([c, l]) => `${c} ${l.length}`).join(', '));
