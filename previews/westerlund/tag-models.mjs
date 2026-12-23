// Writes content.js: the tags of every model, read from the model itself. Run it after a change to a ship, a station or a colony.
// Usage: node tag-models.mjs <folder of the npm package three> [--check]. --check builds everything, writes nothing, and exits 1 when content.js is different.
// tags.test.mjs compares only the fingerprint of the sources, so it needs no three.js.
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { check } from './tags.js';
import { catalog, FLEETS as FLEET_ROWS } from './data.js';
const HERE = dirname(fileURLToPath(import.meta.url)), FLEETS = FLEET_ROWS.map((r) => r[3]);
const entries = (f) => catalog(f).map((q) => ({ id: `${f}/${q.set}/${q.key}`, set: q.set, key: q.key, size: q.size, type: q.type }));
// the folder of the model files of one set. P and S use their own paint (pal, look)
const FILE = { A: 'fleet', B: 'fleet', C: 'fleet', P: 'new', S: 'rig', R: 'roles', O: 'diamond', K: 'colony', Y: 'works', D: 'works' }, NAME = { R: 'roles', K: 'colonies', Y: 'yards', D: 'defences' };
// every file that a model is built from: the files of the sets in the catalog and all that they import
function sources() {
  const seen = new Set(), add = (f) => { if (seen.has(f) || !existsSync(resolve(HERE, f))) return; seen.add(f); for (const [, g] of readFileSync(resolve(HERE, f), 'utf8').matchAll(/(?:from|import)\s*\(?\s*'\.\/([\w.-]+\.js)'/g)) add(g); };
  for (const f of FLEETS) for (const q of catalog(f)) add(`${FILE[q.set]}-${f}.js`);
  add('yard.js'); return [...seen].sort();
}
export const fingerprint = () => { const h = createHash('sha256'); for (const f of sources()) h.update(f).update(readFileSync(resolve(HERE, f))); h.update(JSON.stringify(FLEETS.map(entries))).update(readFileSync(fileURLToPath(import.meta.url))); return h.digest('hex').slice(0, 16); };

// the type of the catalog (data.js) -> [kind, role, what it can do because of its job]. The size comes from the catalog too
const TYPES = {
  'Suicide ship': ['ship', 'attack'], Scout: ['ship', 'frigate', 'scout'], 'Electronic warfare': ['ship', 'frigate'], 'Mining body': ['suit', 'suit', 'mine'], 'Boarding body': ['suit', 'suit', 'board'], // the ASI: a machine has no suit, it has a body
  'Patrol ship': ['ship', 'patrol'], Cruiser: ['ship', 'cruiser'], Flagship: ['ship', 'flagship'], Sovereign: ['ship', 'sovereign'], Gunboat: ['ship', 'gunboat'], Gunship: ['ship', 'gunship'], Frigate: ['ship', 'frigate'], 'Missile ship': ['ship', 'missiles'], 'Siege ship': ['ship', 'siege'],
  Freighter: ['ship', 'freighter', 'carry'], Trader: ['ship', 'trader', 'carry', 'trade'], 'Clan ship': ['ship', 'clan', 'carry'], 'Home ship': ['ship', 'clan', 'carry'], Carrier: ['ship', 'carrier', 'launch'], 'Salvage ship': ['ship', 'salvage', 'salvage', 'tow'], Tender: ['ship', 'tender', 'repair'], 'Boarding ship': ['ship', 'boarding', 'board'], 'Radiation ship': ['ship', 'radiation'],
  Fighter: ['ship', 'fighter'], Drones: ['ship', 'drones'], 'Attack boats': ['ship', 'attack'], Probe: ['ship', 'probe', 'scout'], 'Remote probes': ['ship', 'probe', 'scout'], Shuttle: ['ship', 'shuttle', 'ferry'], 'Guest shuttle': ['ship', 'shuttle', 'ferry'], 'Mining ship': ['ship', 'miner', 'mine'], Tug: ['ship', 'tug', 'tow'], 'Cargo tender': ['ship', 'tender', 'tow', 'ferry'],
  'Mining suit': ['suit', 'suit', 'mine'], 'Boarding suit': ['suit', 'suit', 'board'],
  Outpost: ['station', 'port'], Base: ['station', 'port', 'repair'], City: ['station', 'port', 'repair'], Station: ['station', 'port', 'repair'], Shipyard: ['station', 'yard', 'repair', 'build'], 'Shipyard and station': ['station', 'yard', 'repair', 'build'], Defense: ['station', 'defense'],
  Ruin: ['work', 'ruin'], Sleeper: ['work', 'sleeper'], // the Demiurges: no port, no yard, no ship of anybody. A search for ships or stations never finds them
  'Capital colony': ['colony', 'home'], Colony: ['colony', 'home'], 'Colony under construction': ['colony', 'home'], Form: ['ship', 'unknown'],
};
const SIZE = { ship: { Craft: 'tiny', Small: 'small', Large: 'large', Capital: 'capital', Sovereign: 'sovereign' }, station: { Small: 'outpost', Medium: 'base', Large: 'city', Huge: 'city' }, work: { Small: 'large', Medium: 'capital', Large: 'capital', Capital: 'capital' } };
const COLONY = { 'Capital colony': 'seat', Colony: 'normal', 'Colony under construction': 'crescent' };
// module name -> tag. '' = nothing worth a tag. A name that is not here stops the tool, so a new module cannot slip through as a gun
const MODULE = {
  'Relativistic lance': 'arms:rail', Graser: 'arms:beam', 'Cutting graser': 'has:cutter', 'Antimatter warhead': 'arms:missiles', 'Antimatter warheads': 'arms:missiles', 'Warhead sliver': 'arms:missiles', 'Vapor plates': 'has:bay', 'Sealed vault': 'cargo:hold', 'Cargo slivers': 'cargo:hold', Claw: 'has:crane', Grip: '', 'Passive array': 'has:sensors', 'Voice slats': 'has:sensors', 'Blade berths': 'has:hangar', Mind: '', 'Second mind': '', // the ASI
  'Core (?)': '', // the Demiurges
  Railgun: 'arms:rail', 'Spine railgun': 'arms:rail', 'Spine gun': 'arms:rail', Drone: 'arms:rail', 'Drone gun': 'arms:rail', 'Broadside gun': 'arms:cannon', Laser: 'arms:laser', 'Nose laser': 'arms:laser', 'Spine beam': 'arms:beam', 'Missile cells': 'arms:missiles', 'Launch tubes': 'arms:missiles', 'Point defence': 'arms:flak', 'Rock thrower': 'arms:rocks',
  'Unknown emitter': 'arms:unknown', 'Small unknown emitter': 'arms:unknown', 'The empty line': 'arms:unknown', 'Full pits': 'arms:unknown', 'Field source (?)': 'has:shield', 'Bends space (?)': 'has:folder', 'Heat source (?)': '', 'Grazing comb': '',
  'Shield emitter': 'has:shield', Sensor: 'has:sensors', Telescope: 'has:sensors', 'Survey head': 'has:sensors', Crane: 'has:crane', 'Mining laser': 'has:cutter', 'Hand laser': 'has:cutter', 'Processing bay': 'has:bay', 'Processing cage': 'has:bay', Greenhouse: 'has:greenhouse', 'Cargo hold': 'cargo:hold', 'Folder engine': 'has:folder',
  'Spine blade': 'arms:beam', 'Reactor lance': 'arms:beam', 'Missile tube': 'arms:missiles', 'Missile tubes': 'arms:missiles', 'Missile rail': 'arms:missiles', 'Rocket box': 'arms:missiles', 'Cold launcher': 'arms:missiles', 'Wing gun': 'arms:cannon', Tether: 'has:tether', 'Beam organ': 'has:cutter',
  'Fighter slot': 'has:hangar', 'Carrier bay': 'has:hangar', 'Crew rings': 'has:habitat', 'Crew quarters': 'has:habitat', 'Cold store': 'cargo:hold', Magazine: '', Ammunition: '', 'Fighter magazine': '', 'Mind core': '', 'Mind cells': '', Core: '', 'Xenoform core': '', Pilot: '', Cab: '', Cockpit: '', 'Pilot pod': '', 'Yard reactor': '', 'Reactor pack': '', 'Power unit': '', 'Gyro housing': '',
  'Dart slits': 'arms:missiles', 'Missile slits': 'arms:missiles', 'Fighter slits': 'has:hangar', 'Hull blade': 'arms:beam', 'Upper blade': 'arms:beam', 'Lower blade': 'arms:beam', 'Long blade': 'arms:beam', Beam: 'has:cutter', 'Cutting blade': 'has:cutter', 'X-ray slits': '', 'Cold stores': 'cargo:hold', Ore: 'cargo:hold', Voice: 'has:sensors', 'Guest cabin': 'has:habitat',
  'Beam lance': 'arms:beam', 'Blade gun': 'arms:beam', 'Center blade': 'arms:beam', 'Upper and lower blade': 'arms:beam', 'Rocket crate': 'arms:missiles',
  'Mind store': '', 'The old mind': '', 'First mind store': '', 'Shared mind': '', 'Second mind core': '', 'Second reactor': '', Cell: '',
  'Gravity well': '', 'Push drones': '', // the new tugs
  Tank: '', 'Air and gas': '', Radiator: '', Drive: '', Reactor: '', Bridge: '', 'Power pack': '', 'Power cell': '', 'Suit power cell': '',
};
// what the model cannot say about itself. Only for things that a story can hang on
const TOLD = {
  'dem/A/ship1': ['demi:ruin', 'mood:wrong', 'story:relic', 'state:dormant'], 'dem/A/ship2': ['demi:ruin', 'mood:wrong', 'story:relic', 'state:awake'], 'dem/A/station1': ['demi:ruin', 'mood:wrong', 'story:relic', 'state:awake'], 'dem/A/station2': ['demi:ruin', 'mood:wrong', 'story:relic', 'state:awake'], 'dem/A/station3': ['demi:ruin', 'mood:wrong', 'story:relic', 'state:dormant'],
  'asi/R/role9': ['story:relic'], 'asi/R/role6': ['story:debt'], 'asi/A/ship4': ['mood:wrong'],
  'spc/R/role6': ['mood:homely', 'story:family'], 'spc/R/role7': ['mood:homely', 'story:family'], 'spc/R/role9': ['story:spoils'], 'spc/K/colony1': ['mood:homely', 'story:family'], 'spc/K/colony2': ['mood:calm'],
  'exu/P/role9': ['story:spoils'], 'exu/K/colony1': ['mood:grand'], 'gfd/K/colony1': ['mood:grand'], 'gfd/R/role10': ['mood:grand'], 'gfd/R/role9': ['story:spoils'], 'jsn/K/colony1': ['mood:calm'],
  'uic/R/role9': ['story:relic'], 'nmb/K/colony1': ['story:secret', 'story:debt'], 'uic/K/colony1': ['mood:homely'], 'mma/K/colony1': ['mood:wrong', 'story:faith'], 'mma/K/colony3': ['mood:wrong', 'story:faith'], 'mma/P/role10': ['mood:wrong', 'story:faith'], 'xft/R/role10': ['mood:wrong', 'story:relic'],
};
// `?` = the player cannot see it: everything about a Xenoform but its size, and the weapons of the Navy, which stay behind doors
const secret = (f, t) => f === 'xft' ? !/^(kind|faction|size|mood|role):/.test(t) : f === 'dem' ? /^(has|arms|can):/.test(t) : f === 'jsn' && t.startsWith('arms:');

export function modelTags(f, q, y) {
  const x = f === 'xft', T0 = TYPES[q.type]; if (!T0) throw new Error(`${q.id}: the type "${q.type}" has no line in TYPES.`);
  let [kind, role, ...can] = T0; if (x && /^station/.test(q.key)) kind = 'station'; // a Form has no type that says it
  const size = kind === 'colony' ? COLONY[q.type] : SIZE[SIZE[kind] ? kind : 'ship'][q.size]; if (!size) throw new Error(`${q.id}: no size for ${q.size}.`);
  const T = new Set([`kind:${kind}`, `faction:${f}`, `size:${size}`, `role:${x ? 'unknown' : role}`]); if (!x) can.forEach((c) => T.add(`can:${c}`));
  for (const m of y.mods) { const t = MODULE[m.name]; if (t === undefined) throw new Error(`${q.id}: the module "${m.name}" has no line in MODULE.`); if (t) T.add(t); }
  if (y.marks.folder) T.add('has:folder'); if (!x && y.all.some((p) => p.o?.hab)) T.add('has:habitat');
  if (y.info.units?.length) T.add('cargo:containers'); else if (y.info.holds?.length || y.info.cans) T.add('cargo:hold');
  if (role === 'sovereign') { T.delete('cargo:containers'); T.delete('cargo:hold'); }
  if (role === 'sovereign' || [...T].some((t) => t.startsWith('arms:') && t !== 'arms:flak')) T.add('can:fight'); if (!x && [...T].some((t) => t.startsWith('cargo:'))) T.add('can:carry');
  if (!x && (kind === 'colony' || role === 'port' || role === 'yard')) { T.add('can:dock'); if (f !== 'mma') T.add('can:trade'); }
  for (const t of TOLD[q.id] || []) T.add(t); return [...T].map(check).sort().map((t) => (secret(f, t) ? `${t}?` : t));
}
// one fleet in one process, so that three fleets build at the same time
async function build(dir, f) {
  registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s, c) });
  const { Yard, assemble } = await import('./yard.js'), rows = [], mods = {};
  const load = async (set) => (mods[FILE[set]] ??= await import(`./${FILE[set]}-${f}.js`));
  for (const q of entries(f)) {
    const m = await load(q.set), set = NAME[q.set] ? m[NAME[q.set]] : m.models[q.set === 'S' ? 'P' : q.set], entry = set?.[q.key]; if (!entry) throw new Error(`${q.id}: the catalog names it, and ${FILE[q.set]}-${f}.js does not have it.`);
    const paint = q.set === 'P' || q.set === 'S' ? m : await import(`./fleet-${f}.js`), [name, , fn] = entry, c = q.key;
    const y = new Yard(paint.pal, 'ABRKYD'.indexOf(q.set) * 31 + c.length * 7 + (+c.slice(-1) || 0) + 3); fn(y);
    assemble(y, paint.look, 1, f, /^(station|colony|yard|def)/.test(c)); rows.push([q.id, name, modelTags(f, q, y).join(' ')]);
  }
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
