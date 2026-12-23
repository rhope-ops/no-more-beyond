// Makes the blueprints: takes real models apart (blueprint.js) and writes plan-<fleet>.js and plan-sample.js. Run it again after a change of a hull, else the page refuses the old plan.
// Usage: node plan-models.mjs <folder of the npm package three> [text in the id, for example exu-A] [--dry: only print]. A fleet alone (exu) writes the files of that fleet, so the fleets can run side by side. Another text in the id never writes.
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { cut, ground, HAND } from './blueprint.js';
const HERE = fileURLToPath(new URL('.', import.meta.url)), SETS = 'ABRKYD';
// what we plan: id = fleet-set-key. axis (optional): 0, 1, 2 = cut the hull across x, y, z. share (optional): largest group that is put together in the jig, as a share of all. sections: how many we want. blocks: a ship with armour tiles on an inner hull is cut into this many slices along its axis, and each slice flies with all that is on it. tonnes: a ship keeps the mass of its class (FIT in parts.js); the plate is what is left after its modules. file: another file than plan-<fleet>.js, or none. thin (optional): 1 = a spire: the needle first, then the disk
export const LIST = [
  { id: 'exu-A-station1', sections: 64 }, { id: 'exu-Y-yard1', sections: 84 }, { id: 'exu-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'exu-D-def1', sections: 50, axis: 1, thin: 1 },
  { id: 'spc-A-station1', sections: 60, file: 'sample' }, { id: 'jsn-A-station1', sections: 50 }, { id: 'jsn-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'jsn-D-def1', sections: 84, axis: 1, thin: 1, share: .15, loose: .04 },
  { id: 'gfd-A-station1', sections: 60 }, { id: 'gfd-A-ship1', sections: 24, blocks: 16, tonnes: 4000 },
  { id: 'nmb-A-station1', sections: 60 }, { id: 'nmb-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'nmb-D-def1', sections: 50, axis: 1, thin: 1 },
  { id: 'spc-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'spc-D-def1', sections: 60, axis: 1, share: .15, loose: .04 },
  { id: 'cng-P-station1', sections: 100, axis: 1 }, { id: 'cng-A-ship1', sections: 24, tonnes: 4000 },
  { id: 'mma-A-station1', sections: 60, blocks: 40 }, { id: 'mma-A-ship1', sections: 24, blocks: 12, tonnes: 4000 }, { id: 'mma-D-def1', sections: 50, axis: 1, thin: 1 },
];
let THREE, YARD; export async function library(dir) { if (YARD) return; registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) }); THREE = await import('three'); YARD = await import('./yard.js'); }
export async function model(id) { const [f, L, key] = id.split('-'), m = await import(`./fleet-${f}.js`), w = existsSync(new URL(`./works-${f}.js`, import.meta.url)) ? await import(`./works-${f}.js`) : {}, n = L === 'P' ? await import(`./new-${f}.js`) : {}, e = { ...m.models, P: n.models?.P, Y: w.yards || {}, D: w.defences || {} }[L]?.[key]; if (!e) return null; const k = new YARD.Yard((L === 'P' && n.pal) || m.pal, SETS.indexOf(L) * 31 + key.length * 7 + (+key.slice(-1) || 0) + 3); e[2](k); const g = YARD.assemble(k, (L === 'P' && n.look) || m.look, 3, f, /^(station|colony|yard|def)/.test(key)); return { u: g.userData, mods: k.mods, name: e[0], fleet: f }; }
// the mesh as plain numbers, everything at rest: doors closed, guns parked, wheels at angle 0. meshOf() in build-view.js does the same with colours
// a unit that is there at the start (a moonlet under a fort) says so: k.section(name, at, fn, { stand: 1 }), or info.stand = [names of units]
export const stands = (u, p) => !!p.o.stand || !!u.info?.stand?.includes(p.o.name);
export function bare(u, mods) { const units = [], at = new Map(), parts = []; for (const p of u.parts) if (p.home === p && p.unit != null) { at.set(p, units.length); units.push({ name: p.o.name || (p.o.hab ? 'Habitat' : 'Main hull'), kind: p.o.hab ? 'hab' : p.kind, at: (p.at || new THREE.Vector3()).toArray(), ax: p.axis?.toArray(), w: p.o.hab ? p.o.w : 0, stand: stands(u, p) ? 1 : 0 }); }
  for (const p of u.parts) if (p.geo && p.kind !== 'haul') parts.push({ unit: at.get(p.home), pos: p.geo.attributes.position.array, mat: p.geo.attributes.mat.array }); return { len: u.len, units, parts, mods: (mods || []).filter((m) => at.has(m.part.home)).map((m) => ({ kind: m.kind, name: m.name, p: m.p.toArray(), r: m.r, unit: at.get(m.part.home) })) }; }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dry = args.includes('--dry'), [dir, only = ''] = args.filter((a) => a !== '--dry'); if (!dir) { console.error('usage: node plan-models.mjs <three folder> [id] [--dry]'); process.exit(2); } await library(dir); const files = {};
  for (const o of LIST) { if (!o.id.includes(only)) continue; const m = await model(o.id); if (!m) { console.log(`${o.id}: no such model`); continue; } const t = performance.now(), mesh = bare(m.u, m.mods), bp = cut(o.rock ? ground(mesh) : mesh, { ...o, name: m.name, fleet: m.fleet }); console.log(`${o.id} ${m.name}: ${bp.sec.length} sections, ${Math.round(bp.kg / 1000)} t, by hand ${(bp.byHand * 100).toFixed(1)}%, ${bp.map.length / 2} pieces, ${Math.round(performance.now() - t)} ms, ${(JSON.stringify(bp).length / 1024).toFixed(0)} KB`); if (bp.byHand > HAND) { console.log(`  REFUSED: more than ${HAND * 100}% goes in by hand. The file gets no plan for this model.`); process.exitCode = 1; continue; } (files[o.file || m.fleet] ??= []).push(bp); }
  if (!dry && (!only || LIST.some((o) => o.id.split('-')[0] === only))) for (const [f, l] of Object.entries(files)) if (f !== 'none') writeFileSync(resolve(HERE, `plan-${f}.js`), `// Written by plan-models.mjs. Do not change it by hand. Format: the top of blueprint.js\nexport const PLANS = [\n${l.map((b) => JSON.stringify(b)).join(',\n')}\n];\n`);
}
