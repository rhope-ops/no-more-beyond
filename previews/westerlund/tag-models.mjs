// Writes content.js: the tags of every model, read from the model itself. Run it after a change to a ship, a station or a colony.
// Usage: node tag-models.mjs <folder of the npm package three> [--check]. --check builds everything, writes nothing, and exits 1 when content.js is different.
// tags.test.mjs compares only the fingerprint of the sources, so it needs no three.js.
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { check } from './tags.js';
const HERE = dirname(fileURLToPath(import.meta.url)), FLEETS = ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'xft'];
export const fingerprint = () => { const h = createHash('sha256'); for (const f of readdirSync(HERE).filter((f) => /^(fleet|roles|colony|arms)-\w+\.js$|^(yard|kit|arms|colony)\.js$|^tag-models\.mjs$/.test(f)).sort()) h.update(f).update(readFileSync(resolve(HERE, f))); return h.digest('hex').slice(0, 16); };

// key -> [kind, size, role, what it can do because of its job]
const KEYS = {
  ship1: ['ship', 'small', 'line'], ship2: ['ship', 'large', 'line'], ship3: ['ship', 'capital', 'line'], ship4: ['ship', 'sovereign', 'sovereign'],
  craft1: ['ship', 'tiny', 'shuttle', 'ferry'], craft2: ['ship', 'small', 'miner', 'mine'], craft3: ['ship', 'tiny', 'tug', 'tow'],
  role1: ['ship', 'small', 'gunboat'], role2: ['ship', 'small', 'gunship'], role3: ['ship', 'small', 'frigate'], role4: ['ship', 'large', 'missiles'], role5: ['ship', 'large', 'cruiser'], role6: ['ship', 'large', 'freighter', 'carry'], role7: ['ship', 'capital', 'carrier', 'launch'], role8: ['ship', 'capital', 'siege'], role9: ['ship', 'large', 'salvage', 'salvage', 'tow'], role10: ['ship', 'sovereign', 'sovereign'], role11: ['ship', 'tiny', 'drones'], role12: ['ship', 'tiny', 'suit', 'mine'], role13: ['ship', 'tiny', 'probe', 'scout'],
  station1: ['station', 'outpost', 'port'], station2: ['station', 'base', 'port', 'repair'], station3: ['station', 'city', 'port', 'repair'], colony1: ['colony', 'seat', 'home'], colony2: ['colony', 'normal', 'home'], colony3: ['colony', 'crescent', 'home'],
};
// module name -> tag. '' = nothing worth a tag. A name that is not here stops the tool, so a new module cannot slip through as a gun
const MODULE = {
  Railgun: 'arms:rail', 'Spine railgun': 'arms:rail', 'Spine gun': 'arms:rail', Drone: 'arms:rail', 'Drone gun': 'arms:rail', 'Broadside gun': 'arms:cannon', Laser: 'arms:laser', 'Nose laser': 'arms:laser', 'Spine beam': 'arms:beam', 'Missile cells': 'arms:missiles', 'Launch tubes': 'arms:missiles', 'Point defence': 'arms:flak', 'Rock thrower': 'arms:rocks',
  'Unknown emitter': 'arms:unknown', 'Small unknown emitter': 'arms:unknown', 'The empty line': 'arms:unknown', 'Full pits': 'arms:unknown', 'Field source (?)': 'has:shield', 'Bends space (?)': 'has:folder', 'Heat source (?)': '', 'Grazing comb': '',
  'Shield emitter': 'has:shield', Sensor: 'has:sensors', Telescope: 'has:sensors', 'Survey head': 'has:sensors', Crane: 'has:crane', 'Mining laser': 'has:cutter', 'Hand laser': 'has:cutter', 'Processing bay': 'has:bay', 'Processing cage': 'has:bay', Greenhouse: 'has:greenhouse', 'Cargo hold': 'cargo:hold', 'Folder engine': 'has:folder',
  Tank: '', 'Air and gas': '', Radiator: '', Drive: '', Reactor: '', Bridge: '', 'Power pack': '', 'Power cell': '', 'Suit power cell': '',
};
// what the model cannot say about itself. Only for things that a story can hang on
const TOLD = {
  'spc/R/role6': ['mood:homely', 'story:family'], 'spc/R/role7': ['mood:homely', 'story:family'], 'spc/R/role9': ['story:spoils'], 'spc/K/colony1': ['mood:homely', 'story:family'], 'spc/K/colony2': ['mood:calm'],
  'exu/R/role9': ['story:spoils'], 'exu/K/colony1': ['mood:grand'], 'gfd/K/colony1': ['mood:grand'], 'gfd/R/role10': ['mood:grand'], 'gfd/R/role9': ['story:spoils'], 'jsn/K/colony1': ['mood:calm'],
  'nmb/R/role9': ['story:relic', 'story:secret'], 'nmb/K/colony1': ['story:secret', 'story:debt'], 'nmb/R/role13': ['story:secret'], 'mma/K/colony1': ['mood:wrong', 'story:faith'], 'mma/K/colony3': ['mood:wrong', 'story:faith'], 'mma/R/role10': ['mood:wrong', 'story:faith'], 'xft/K/colony1': ['mood:wrong', 'story:relic'], 'xft/K/colony2': ['mood:wrong', 'story:relic'],
};
// `?` = the player cannot see it: everything about a Xenoform but its size, and the weapons of the Navy, which stay behind doors
const secret = (f, t) => f === 'xft' ? !/^(kind|faction|size|mood|role):/.test(t) : f === 'jsn' && t.startsWith('arms:');

export function modelTags(f, id, key, y, u) {
  const K = KEYS[key]; if (!K) throw new Error(`No entry for the key ${key}.`); const [kind, size, role, ...can] = K, x = f === 'xft', T = new Set([`kind:${kind}`, `faction:${f}`]);
  T.add(`size:${x && kind === 'ship' && key !== 'ship4' ? (u.len < 60 ? 'tiny' : u.len < 300 ? 'small' : u.len < 900 ? 'large' : 'capital') : size}`); T.add(`role:${x ? 'unknown' : role}`); if (!x) can.forEach((c) => T.add(`can:${c}`));
  for (const m of y.mods) { const t = MODULE[m.name]; if (t === undefined) throw new Error(`${id}: the module "${m.name}" has no line in MODULE.`); if (t) T.add(t); }
  if (y.marks.folder) T.add('has:folder'); if (!x && y.all.some((p) => p.o?.hab)) T.add('has:habitat');
  if (y.info.units?.length) T.add('cargo:containers'); else if (y.info.holds?.length || y.info.cans) T.add('cargo:hold');
  if ([...T].some((t) => t.startsWith('arms:') && t !== 'arms:flak')) T.add('can:fight'); if (!x && [...T].some((t) => t.startsWith('cargo:'))) T.add('can:carry');
  if (!x && kind !== 'ship') { T.add('can:dock'); if (f !== 'mma') T.add('can:trade'); }
  for (const t of TOLD[id] || []) T.add(t); return [...T].map(check).sort().map((t) => (secret(f, t) ? `${t}?` : t));
}
// one fleet in one process, so that three fleets build at the same time
async function build(dir, f) {
  registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) });
  const { Yard, assemble } = await import('./yard.js'), rows = [], m = await import(`./fleet-${f}.js`), sets = { ...m.models, R: (await import(`./roles-${f}.js`)).roles, K: (await import(`./colony-${f}.js`)).colonies };
  for (const [L, set] of Object.entries(sets)) for (const [key, [name, , fn]] of Object.entries(set)) { if (key === 'mod') continue; const id = `${f}/${L}/${key}`, y = new Yard(m.pal, 'ABRK'.indexOf(L) * 31 + key.length * 7 + (+key.slice(-1) || 0) + 3); fn(y); const u = assemble(y, m.look, 1, f, /^(station|colony)/.test(key)).userData; rows.push([id, name, modelTags(f, id, key, y, u).join(' ')]); }
  process.stdout.write(JSON.stringify(rows), () => process.exit(0));
}
async function main(dir, only) {
  const print = fingerprint(), got = {}, todo = [...FLEETS], run = (f) => new Promise((ok, no) => execFile(process.execPath, [fileURLToPath(import.meta.url), dir, `--fleet=${f}`], { maxBuffer: 1e8 }, (e, out, err) => (e ? no(new Error(`${f}: ${err || e.message}`)) : ok(got[f] = JSON.parse(out)))));
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await run(todo.shift()); })); const rows = FLEETS.flatMap((f) => got[f]), ids = new Set(rows.map((r) => r[0])); if (fingerprint() !== print) throw new Error('A source file changed during the run. Run it again.');
  for (const id of Object.keys(TOLD)) if (!ids.has(id)) throw new Error(`TOLD names ${id}, and there is no such model.`);
  const text = `// Written by tag-models.mjs. Do not change it by hand. [id, name, tags]; a tag with ? is hidden from the player\nexport const SOURCE = '${print}';\nexport const CONTENT = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\n`, file = resolve(HERE, 'content.js');
  if (only) { let old = ''; try { old = readFileSync(file, 'utf8'); } catch {} const same = old === text; console.log(same ? `content.js is right: ${rows.length} models` : 'content.js is old: run tag-models.mjs'); process.exit(same ? 0 : 1); }
  writeFileSync(file, text); console.log(`content.js: ${rows.length} models`); process.exit(0);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const a = process.argv.slice(2), dir = a.find((x) => !x.startsWith('--')); if (!dir) { console.error('usage: node tag-models.mjs <three folder> [--check]'); process.exit(2); } const one = a.find((x) => x.startsWith('--fleet=')); await (one ? build(dir, one.slice(8)) : main(dir, a.includes('--check'))); }
