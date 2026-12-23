// Makes the blueprints: takes real models apart (blueprint.js) and writes plan-<fleet>.js and plan-sample.js. Run it after a change of a hull. A model with the same print is skipped, and a plan stays when only small parts changed; the page refuses a plan only when the structure is new.
// Usage: node plan-models.mjs <folder of the npm package three> [text in the id, for example exu-A] [--dry: only print] [--fresh: cut everything]. A fleet alone (exu) writes the files of that fleet, so the fleets can run side by side. Another text in the id never writes.
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { cut, ground, print, adopt, HAND } from './blueprint.js';
const HERE = fileURLToPath(new URL('.', import.meta.url)), SETS = 'ABRKYD';
// what we plan: id = fleet-set-key. axis (optional): 0, 1, 2 = cut the hull across x, y, z. share (optional): largest group that is put together in the jig, as a share of all. sections: how many we want. blocks: a ship with armour tiles on an inner hull is cut into this many slices along its axis, and each slice flies with all that is on it. tonnes: a ship keeps the mass of its class (FIT in parts.js); the plate is what is left after its modules. file: another file than plan-<fleet>.js, or none. thin (optional): 1 = a spire: the needle first, then the disk
export const LIST = [
  { id: 'exu-A-station1', sections: 64 }, { id: 'exu-Y-yard1', sections: 84 }, { id: 'exu-P-role3', sections: 30, blocks: 24, tonnes: 4000 }, { id: 'exu-D-def1', sections: 50, axis: 1, thin: 1 },
  { id: 'spc-A-station1', sections: 60, file: 'sample' }, { id: 'jsn-A-station1', sections: 50 }, { id: 'jsn-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'jsn-D-def1', sections: 84, axis: 1, thin: 1, share: .15, loose: .04 },
  { id: 'gfd-A-station1', sections: 60 }, { id: 'gfd-A-ship1', sections: 24, blocks: 16, tonnes: 4000 },
  { id: 'nmb-A-station1', sections: 60 }, { id: 'nmb-P-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'nmb-D-def5', sections: 60, axis: 1, thin: 1 },
  { id: 'uic-A-station1', sections: 60 }, { id: 'uic-A-ship1', sections: 24, blocks: 16, tonnes: 4000 },
  { id: 'asi-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'asi-R-role1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'asi-R-role5', sections: 30, tonnes: 60000 }, { id: 'asi-A-ship2', sections: 30, tonnes: 60000 },
  { id: 'spc-A-ship1', sections: 24, blocks: 16, tonnes: 4000 }, { id: 'spc-D-def1', sections: 60, axis: 1, share: .15, loose: .04 },
  { id: 'cng-P-station1', sections: 170, axis: 1 }, { id: 'cng-A-ship1', sections: 24, tonnes: 4000 },
  { id: 'mma-A-station1', sections: 60, blocks: 40 }, { id: 'mma-P-ship1', sections: 30, blocks: 16, share: .2, loose: .05, tonnes: 4000 }, { id: 'mma-D-def1', sections: 50, axis: 1, thin: 1 },
  // cities, Sovereigns, and yards and forts of kilometres: their own files, because few pages need them. No plan (too much goes in by hand): the Sovereigns of jsn, nmb and asi
  { id: 'exu-A-station3', sections: 170, file: 'big-exu' }, { id: 'exu-P-ship4', sections: 60, tonnes: 2800000, file: 'big-exu' }, { id: 'spc-P-ship4', sections: 60, blocks: 48, tonnes: 2800000, file: 'big-spc' }, { id: 'gfd-A-ship4', sections: 60, blocks: 48, tonnes: 2800000, file: 'big-gfd' },
  { id: 'uic-A-ship4', sections: 60, blocks: 30, tonnes: 2800000, file: 'big-uic' }, { id: 'cng-A-ship4', sections: 60, tonnes: 2800000, file: 'big-cng' }, { id: 'mma-P-ship4', sections: 60, blocks: 24, tonnes: 2800000, file: 'big-mma' },
  { id: 'nmb-Y-yard5', sections: 40, axis: 1, file: 'big-nmb' }, { id: 'nmb-Y-yard6', sections: 60, axis: 1, file: 'big-nmb' }, { id: 'nmb-Y-yard7', sections: 84, axis: 1, file: 'big-nmb' }, { id: 'nmb-Y-yard8', sections: 84, axis: 1, file: 'big-nmb' },
  { id: 'gfd-D-def1', sections: 60, axis: 1, share: .15, loose: .04, file: 'big-gfd' }, { id: 'gfd-D-def2', sections: 120, axis: 1, share: .2, loose: .03, file: 'big-gfd' },
  { id: 'spc-D-def2', sections: 45, axis: 1, share: .15, loose: .04, file: 'big-spc' }, { id: 'spc-D-def3', sections: 60, axis: 1, file: 'big-spc' },
];
let THREE, YARD; export async function library(dir) { if (YARD) return; registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) }); THREE = await import('three'); YARD = await import('./yard.js'); }
export async function model(id) { const [f, L, key] = id.split('-'), m = await import(`./fleet-${f}.js`), w = existsSync(new URL(`./works-${f}.js`, import.meta.url)) ? await import(`./works-${f}.js`) : {}, n = L === 'P' ? await import(`./new-${f}.js`) : {}, r = L === 'R' ? await import(`./roles-${f}.js`) : {}, e = { ...m.models, R: r.roles, P: n.models?.P, Y: w.yards || {}, D: w.defences || {} }[L]?.[key]; if (!e) return null; const k = new YARD.Yard((L === 'P' && n.pal) || m.pal, SETS.indexOf(L) * 31 + key.length * 7 + (+key.slice(-1) || 0) + 3); e[2](k); const g = YARD.assemble(k, (L === 'P' && n.look) || m.look, 3, f, /^(station|colony|yard|def)/.test(key)); return { u: g.userData, mods: k.mods, name: e[0], fleet: f }; }
// the mesh as plain numbers, everything at rest: doors closed, guns parked, wheels at angle 0. meshOf() in build-view.js does the same with colours
// a unit that is there at the start (a moonlet under a fort) says so: k.section(name, at, fn, { stand: 1 }), or info.stand = [names of units]
export const stands = (u, p) => !!p.o.stand || !!u.info?.stand?.includes(p.o.name);
export function bare(u, mods) { const units = [], at = new Map(), parts = []; for (const p of u.parts) if (p.home === p && p.unit != null) { at.set(p, units.length); units.push({ name: p.o.name || (p.o.hab ? 'Habitat' : 'Main hull'), kind: p.o.hab ? 'hab' : p.kind, at: (p.at || new THREE.Vector3()).toArray(), ax: p.axis?.toArray(), w: p.o.hab ? p.o.w : 0, stand: stands(u, p) ? 1 : 0 }); }
  for (const p of u.parts) if (p.geo && p.kind !== 'haul') parts.push({ unit: at.get(p.home), pos: p.geo.attributes.position.array, mat: p.geo.attributes.mat.array }); return { len: u.len, units, parts, mods: (mods || []).filter((m) => at.has(m.part.home)).map((m) => ({ kind: m.kind, name: m.name, p: m.p.toArray(), r: m.r, unit: at.get(m.part.home) })) }; }
// the recipe of a plan: its line in LIST and the number of the cutter. Raise CUTTER when blueprint.js cuts in another way: then every plan is cut again
const CUTTER = 3, made = (o) => { const s = JSON.stringify([CUTTER, Object.entries(o).sort()]); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dry = args.includes('--dry'), fresh = args.includes('--fresh'), [dir, only = ''] = args.filter((a) => !a.startsWith('--')); if (!dir) { console.error('usage: node plan-models.mjs <three folder> [fleet or id] [--dry] [--fresh]'); process.exit(2); }
  const fleets = [...new Set(LIST.map((o) => o.id.split('-')[0]))];
  if (!only) { // all fleets: one process for each, as many at a time as the computer has cores, so that one slow model does not hold the others
    const todo = [...fleets], next = async () => { for (let f; (f = todo.shift()); ) await new Promise((done) => { let out = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), f]); for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; }); c.on('close', (code) => { process.stdout.write(out); if (code) process.exitCode = 1; done(); }); }); }; await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, next));
  } else {
    await library(dir); const files = {}, write = !dry && fleets.includes(only), had = new Map(); for (const f of new Set(LIST.map((o) => o.file || o.id.split('-')[0]))) if (existsSync(resolve(HERE, `plan-${f}.js`))) for (const p of (await import(`./plan-${f}.js`)).PLANS) had.set(p.id, p);
    for (const o of LIST) { if (!o.id.includes(only)) continue; const t = performance.now(), m = await model(o.id); if (!m) { console.log(`${o.id}: no such model`); process.exitCode = 1; continue; } let mesh = bare(m.u, m.mods); if (o.rock) mesh = ground(mesh); const key = made(o), old = had.get(o.id), keep = (files[o.file || m.fleet] ??= []), ms = () => `${Math.round(performance.now() - t)} ms`;
      if (!fresh && old?.made === key) { if (print(mesh) === old.print) { console.log(`${o.id} ${m.name}: same`); keep.push({ ...old, name: m.name }); continue; } const r = adopt(old, mesh); if (r.ok) { console.log(`${o.id} ${m.name}: kept, only small parts changed (${ms()})`); keep.push({ ...old, name: m.name }); continue; } console.log(`${o.id} ${m.name}: ${r.why}, so it is cut again`); }
      const bp = { ...cut(mesh, { ...o, name: m.name, fleet: m.fleet }), made: key }; console.log(`${o.id} ${m.name}: ${bp.sec.length} sections, ${Math.round(bp.kg / 1000)} t, by hand ${(bp.byHand * 100).toFixed(1)}%, ${bp.map.length / 2} pieces, ${ms()}, ${(JSON.stringify(bp).length / 1024).toFixed(0)} KB`); if (bp.byHand > HAND) { console.log(`  REFUSED: more than ${HAND * 100}% goes in by hand. The file gets no plan for this model.`); process.exitCode = 1; continue; } keep.push(bp); }
    if (write) for (const [f, l] of Object.entries(files)) if (f !== 'none') writeFileSync(resolve(HERE, `plan-${f}.js`), `// Written by plan-models.mjs. Do not change it by hand. Format: the top of blueprint.js\nexport const PLANS = [\n${l.map((b) => JSON.stringify(b)).join(',\n')}\n];\n`);
  }
}
