// Makes a copy of this page for the artifact with few code files. The source stays as it is; local use needs no build.
// Usage:  mkdir /tmp/pack && npm --prefix /tmp/pack install rollup@5.2.1
//         node pack-page.mjs /tmp/pack <empty or new output folder> [old output folder] [--no-bench]
// Rollup is a tool only. It is not a dependency of the repository.
// Exit code 0: the copy is complete. It stops with an error when the copy would be broken.
//
// How it groups: the file names stay the same from one build to the next, so a publish names only what changed.
//   core: what the start needs (core-sim: the part that a worker needs too, with no three). sim: more for a worker.
//   f-<faction>, show-<part>, plans, bodies, data-*: what only that one "door" needs, so a faction loads when it is opened.
//   data-hulls: two large tables (1.4 MB) that only some films need. hulls-tab: the tab Hulls and its data. f-newcomers: the six directions for the new alien faction.
//   shared-<factions>: what those factions need together (shared-many: MANY or more, and a small module that imports nothing which only they need). shared-show, shared: of no
//   faction. A module in a shared file imports only modules that
//   the same factions or more need, so no two files can import each other in a ring.
// --page=game packs one other page, game.html with game.js and game-worker.js, in place of the shipyard.
// --page=screens packs screens.html, all screens of the game in their versions, as index.html with its own pictures only.
// --no-bench leaves the speed test page out (the shipyard does not need it). With an old output folder, the tool
// prints what a publish must send ("changed:", "new:") and remove ("gone:").
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), PAGE = process.argv.find((a) => a.startsWith('--page='))?.slice(7), BENCH = !PAGE && !process.argv.includes('--no-bench');
const MAIN = PAGE || 'app', WORKERS = ['fleet-worker', 'play-worker', ...(PAGE ? [`${PAGE}-worker`, `${PAGE}-talk-worker`] : [])].filter((n) => existsSync(join(HERE, `${n}.js`))), ENTRIES = [MAIN, ...(BENCH ? ['fleet-bench'] : []), ...WORKERS], MOST = 45, SIZE = 1.9e6, MANY = 4;
const FACTIONS = ['cng', 'asi', 'exu', 'jsn', 'uic', 'gfd', 'spc', 'nmb', 'mma', 'xft', 'dem', 'agf'], NEWCOMERS = ['mi1', 'mi2', 'mi3', 'mi4', 'mi5', 'mi6']; // the six directions for the new alien faction: only films load them
const [tools, outArg, oldArg] = process.argv.slice(2).filter((a) => a !== '--no-bench' && !a.startsWith('--page='));
if (!tools || !outArg) { console.error('usage: node pack-page.mjs <folder with rollup> <output folder> [old output folder] [--no-bench]'); process.exit(2); }
const out = resolve(outArg);
if (existsSync(out) && readdirSync(out).length) { console.error(`${out} is not empty`); process.exit(2); }
const need = createRequire(join(resolve(tools), 'package.json')), get = async (p) => import(pathToFileURL(need.resolve(p)));
const { rollup } = await get('rollup');

// Rollup cannot follow import(`./fleet-${f}.js`). In the copy only, each such form gets the list of its files: one for
// each faction (and the crew, who have a body), or one for each part of the show room. A wider list (all show-*.js) changes the order of two files
// that import each other, and the copy then stops. A form that is not read here fails the check of the output below.
const PARTS = readFileSync(join(HERE, 'show.js'), 'utf8').match(/const PARTS = \[([^\]]*)\]/)[1].match(/\w+/g);
const SCREENS = PAGE === 'screens' ? [...readFileSync(join(HERE, 'screens-list.js'), 'utf8').matchAll(/T\('[^']*', '[^']*', '(\w+)'\)/g)].map((m) => m[1]) : [];
const list = (pre) => (pre === 'show' ? PARTS : pre === 'screens' ? SCREENS : [...FACTIONS, ...(pre === 'fleet' ? NEWCOMERS : []), 'crew']).filter((n) => existsSync(join(HERE, `${pre}-${n}.js`))).map((n) => `'${n}': () => import('./${pre}-${n}.js')`);
const plain = {
  name: 'plain-imports',
  transform(code) {
    const c = code.replace(/import\(([\w ]+===? '\w') \? (`[^`]+`) : (`[^`]+`)\)/g, '($1 ? import($2) : import($3))')
      .replace('[`./fleet-${f}.js`, `./new-${f}.js`].map((p) => import(p).catch(() => ({})))', '[import(`./fleet-${f}.js`).catch(() => ({})), import(`./new-${f}.js`).catch(() => ({}))]')
      .replace(/import\(`\.\/([\w-]+)-\$\{([^}]+)\}\.js`\)/g, (_, pre, x) => `((n) => ({ ${list(pre).join(', ')} }[n] ?? (() => Promise.reject(new Error(\`no file ${pre}-\${n}.js\`))))())(${x})`);
    return c === code ? null : { code: c, map: null };
  },
};

// the group that a file belongs to, by its name alone: a faction, a part of the show room, or a kind of plain data
const owner = (file) => {
  const own = [[/^plan-/, 'plans'], [/^(battle-ships|intel-hulls)\./, 'data-hulls'], [/^hull-(view|data|ideas|more)\./, 'hulls-tab']].find(([r]) => r.test(file));
  if (own) return own[1];
  let m = file.match(/^body-(\w+)\.js$/);
  if (m) return `b-${m[1]}`;
  m = file.match(/^show-([a-z]+)/);
  if (m) return `show-${m[1]}`;
  m = file.match(/(?:^|-)([a-z]{3})(?=[-.])/g)?.map((x) => x.replace('-', '')).find((x) => FACTIONS.includes(x));
  return m ? `f-${m}` : null;
};
const door = (file) => owner(file) ?? file.replace('.js', '');

let groups;
function group(id, { getModuleInfo, getModuleIds }) {
  if (!groups) {
    groups = new Map();
    // sorted: rollup reads the files in an order that changes from run to run, and the parts below follow the order
    const own = [...getModuleIds()].filter((i) => !getModuleInfo(i).isExternal).sort(), doors = new Map(), name = (i) => i.split('/').pop();
    const walk = (root, visit) => { const seen = new Set(), todo = [root]; while (todo.length) { const x = todo.pop(); if (seen.has(x) || getModuleInfo(x).isExternal) continue; seen.add(x); visit(x); todo.push(...getModuleInfo(x).importedIds); } return seen; };
    for (const root of own) {
      const info = getModuleInfo(root);
      if (info.isEntry || info.dynamicImporters.length) walk(root, (x) => (doors.get(x) ?? doors.set(x, new Set()).get(x)).add(door(name(root))));
    }
    const clean = new Map(), low = (x) => clean.get(x) ?? clean.set(x, ![...walk(x, () => {})].some((y) => getModuleInfo(y).importedIds.some((i) => i.startsWith('three')))).get(x);
    const at = new Map(); const sum = [0, 0]; const deep = (x) => { if (at.has(x) || getModuleInfo(x).isExternal) return; at.set(x, 0); for (const y of getModuleInfo(x).importedIds) deep(y); if (low(x)) { const k = doors.get(x).has(MAIN) ? 0 : 1; sum[k] += Buffer.byteLength(getModuleInfo(x).code); at.set(x, Math.floor(sum[k] / 1.5e6)); } };
    if (PAGE) for (const x of doors.keys()) if (getModuleInfo(x).isEntry) deep(x);
    const part = (x) => (low(x) ? `core-sim${at.get(x) || ''}` : 'core');
    // what a worker itself loads later (screens-worker.js: the late world, the story): in a file of its own, never beside a drawing
    const later = new Set(own.filter((i) => getModuleInfo(i).dynamicImporters.some((d) => WORKERS.includes(name(d).replace('.js', '')))).map((i) => door(name(i))));
    // a small module of two or three factions needs no file of its own when all that it imports is in the start, the worker part, shared-many, or as small as it is
    const wide = (x) => { const d = [...doors.get(x) ?? []]; return d.includes(MAIN) || d.some((q) => WORKERS.includes(q)) || d.filter((q) => /^[fb]-/.test(q)).length >= MANY; };
    const light = (x, seen = new Set()) => { if (seen.has(x)) return true; seen.add(x); return getModuleInfo(x).code.length < 4000 && getModuleInfo(x).importedIds.every((i) => getModuleInfo(i).isExternal || wide(i) || light(i, seen)); };
    for (const set of doors.values()) if (set.size > 1) set.delete('f-agf'); // the shelf of new ships borrows from every faction: what it shares stays in the file of that faction, so the shelf makes no more files
    for (const [x, set] of doors) {
      if (getModuleInfo(x).isEntry) continue;
      const worker = WORKERS.some((q) => set.has(q)), one = set.size === 1 && [...set][0], fans = [...set].filter((d) => /^[fb]-/.test(d)).map((d) => (d[0] === 'b' ? `${d.slice(2)}.body` : d.slice(2))).sort();
      let key;
      if (set.has(MAIN)) key = worker ? 'core-sim' : 'core';
      else if (worker) key = PAGE && low(x) ? `sim${at.get(x) || ''}` : 'sim'; // in parts like the start file of a page of its own
      else if (/^(battle-ships|intel-hulls)\./.test(name(x))) key = 'data-hulls';
      else if (/^fleet-mi\d\./.test(name(x))) key = 'f-newcomers';
      else if (low(x) && [...set].some((d) => later.has(d))) key = 'later';
      else if (one) key = one.startsWith('b-') ? 'bodies' : /^(f-|show-|data-|human-body-|plans$|hulls-tab$)/.test(one) ? one : 'extra';
      else if (fans.length) key = fans.length >= MANY || light(x) ? 'shared-many' : `shared-${fans.join('-')}`;
      else key = [...set].every((d) => d.startsWith('show-')) ? 'shared-show' : 'shared';
      // a page of its own: a start file over the size limit goes in parts. A part holds only modules whose imports are all in it or in a deeper part, so no two files import each other
      if (PAGE && (key === 'core' || (key === 'core-sim' && low(x)))) key = part(x);
      if (PAGE && key === 'shared-show') key = 'shared';
      groups.set(x, key);
    }
    // shared-show was near the size limit: a module of it that needs no other module of it goes down into shared, so shared never imports shared-show
    const show = [...groups].filter(([, k]) => k === 'shared-show').map(([x]) => x), down = show.filter((x) => ![...walk(x, () => {})].some((y) => y !== x && show.includes(y)));
    for (const x of down) groups.set(x, 'shared');
  }
  return groups.get(id);
}

const bundle = await rollup({
  input: Object.fromEntries(ENTRIES.map((n) => [n, join(HERE, `${n}.js`)])),
  external: (s) => s === 'three' || s.startsWith('three/') || s.startsWith('node:'),
  plugins: [plain],
  treeshake: false,
  // cycles are in the source already; the browser run of the copy is the proof that the order is right
  onwarn: (w) => { if (!['CIRCULAR_DEPENDENCY', 'CIRCULAR_CHUNK', 'EMPTY_MANUAL_CHUNK'].includes(w.code)) throw new Error(`${w.code}: ${w.message}`); },
});
const { output } = await bundle.generate({ format: 'es', manualChunks: group, onlyExplicitManualChunks: true, entryFileNames: '[name].js', chunkFileNames: '[name].js', hoistTransitiveImports: false, minifyInternalExports: false });

// checks of the output, before anything is written
const files = new Map(output.map((c) => [c.fileName, c])), wrong = [];
for (const c of files.values()) {
  for (const i of [...c.imports, ...c.dynamicImports]) if (!files.has(i) && !/^(three($|\/)|node:)/.test(i)) wrong.push(`${c.fileName} imports ${i}, which is not in the copy`);
  for (const [, what] of c.code.matchAll(/(?<![\w.$])import\((?!\s*['"])([^)]*)\)/g)) if (!/^\s*$/.test(what)) wrong.push(`${c.fileName} has import(${what}), a path made at run time`);
}
const closure = (name, seen = new Set()) => { if (!seen.has(name) && files.has(name)) { seen.add(name); for (const i of files.get(name).imports) closure(i, seen); } return seen; };
for (const w of WORKERS.map((q) => `${q}.js`)) for (const n of closure(w)) if (files.get(n).imports.some((i) => i.startsWith('three'))) wrong.push(`${w} gets ${n}, which imports three: a worker has no import map`);
for (const w of WORKERS.map((q) => `${q}.js`)) for (const d of files.get(w)?.dynamicImports ?? []) for (const n of closure(d)) if (files.get(n).imports.some((i) => i.startsWith('three'))) wrong.push(`${w} loads ${d} later, and that gets ${n}, which imports three: a worker has no import map`);
if (files.size > MOST) wrong.push(`${[...files.values()].sort((a, b) => a.code.length - b.code.length).slice(0, 14).map((c) => c.fileName + ' ' + c.code.length).join(', ')}; ${files.size} code files: the limit of the copy is ${MOST}`);
for (const c of files.values()) if (Buffer.byteLength(c.code) > SIZE) wrong.push(`${c.fileName} has ${Buffer.byteLength(c.code)} bytes: the limit of one file is ${SIZE}`);
if (wrong.length) { console.error([...new Set(wrong)].join('\n')); process.exit(1); }

mkdirSync(out, { recursive: true });
for (const c of files.values()) writeFileSync(join(out, c.fileName), c.code);
for (const f of readdirSync(HERE)) if (PAGE ? f === `${PAGE}.html` || f.endsWith('.css') : /\.(html|css)$/.test(f) && (BENCH || f !== 'fleet-bench.html')) writeFileSync(join(out, f), readFileSync(join(HERE, f)));
for (const d of PAGE === 'screens' ? ['stills/screens', 'stills/free'] : ['stills', 'audio']) if (existsSync(join(HERE, d))) cpSync(join(HERE, d), join(out, d), { recursive: true, filter: (f) => !/\.(py|mjs|md)$/.test(f) });
if (PAGE === 'screens') { // it starts as index.html. The content check reads no font file, so the copy takes the same fonts from Google Fonts, as the other pages do
  const FONTS = [[/font(-family)?:([^;}]*)"ffs"/g, 'font$1:$2"Barlow Semi Condensed"'], [/FL Work/g, 'Barlow Semi Condensed'], [/FL Chart/g, 'Libre Caslon Text']], link = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600&family=Libre+Caslon+Text:ital@1&display=swap">\n';
  for (const f of readdirSync(out)) if (/\.(css|js)$/.test(f)) writeFileSync(join(out, f), FONTS.reduce((t, [a, b]) => t.replace(a, b), readFileSync(join(out, f), 'utf8').replace(/@font-face ?\{[^}]*\}\n?/g, '')));
  writeFileSync(join(out, 'index.html'), readFileSync(join(out, 'screens.html'), 'utf8').replace('<link rel="stylesheet"', `${link}<link rel="stylesheet"`)); rmSync(join(out, 'screens.html'));
}
if (!existsSync(join(HERE, 'audio'))) console.warn('NOTE: there is no audio folder here, so the copy has no sound files. Keep the ones of the artifact.');
const start = [...closure(`${MAIN}.js`)];
console.log(`${files.size} code files, ${[...files.values()].reduce((a, c) => a + Buffer.byteLength(c.code), 0)} bytes of code; the start takes ${start.length} files, ${start.reduce((a, n) => a + Buffer.byteLength(files.get(n).code), 0)} bytes`);

if (oldArg) {
  const all = (dir) => new Map(readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => [relative(dir, join(e.parentPath, e.name)), join(e.parentPath, e.name)]));
  const now = all(out), was = all(resolve(oldArg)), say = (word, l) => console.log(`${word}: ${l.sort().join(' ') || '-'}`);
  say('changed', [...now.keys()].filter((f) => was.has(f) && !readFileSync(now.get(f)).equals(readFileSync(was.get(f)))));
  say('new', [...now.keys()].filter((f) => !was.has(f)));
  say('gone', [...was.keys()].filter((f) => !now.has(f) && (existsSync(join(HERE, 'audio')) || !f.startsWith('audio'))));
}
