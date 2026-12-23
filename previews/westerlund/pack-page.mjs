// Makes a copy of this page for the artifact with few code files. The source stays as it is; local use needs no build.
// Usage:  mkdir /tmp/pack && npm --prefix /tmp/pack install rollup@5.2.1
//         node pack-page.mjs /tmp/pack <empty or new output folder>
// Rollup is a tool only. It is not a dependency of the repository.
// Exit code 0: the copy is complete. It stops with an error when the copy would be broken.
//
// How it groups: each module gets the set of "doors" that need it. A door is the start, a worker, the files of
// one faction, one part of the show room, or one other file that the page loads later. Modules with the same set
// go into one file. So a file never brings code that its door does not need, and a faction loads when it is opened.
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ENTRIES = ['app', 'fleet-bench', 'fleet-worker', 'play-worker'];
const FACTIONS = ['cng', 'asi', 'exu', 'jsn', 'uic', 'gfd', 'spc', 'nmb', 'mma', 'xft', 'dem'];
const [tools, outArg] = process.argv.slice(2);
if (!tools || !outArg) { console.error('usage: node pack-page.mjs <folder with rollup> <output folder>'); process.exit(2); }
const out = resolve(outArg);
if (existsSync(out) && readdirSync(out).length) { console.error(`${out} is not empty`); process.exit(2); }
const need = createRequire(join(resolve(tools), 'package.json')), get = async (p) => import(pathToFileURL(need.resolve(p)));
const { rollup } = await get('rollup');

// Rollup cannot follow import(`./fleet-${f}.js`). In the copy only, each such form gets the list of its files: one for
// each faction (and the crew, who have a body), or one for each part of the show room. A wider list (all show-*.js) changes the order of two files
// that import each other, and the copy then stops. A form that is not read here fails the check of the output below.
const PARTS = readFileSync(join(HERE, 'show.js'), 'utf8').match(/const PARTS = \[([^\]]*)\]/)[1].match(/\w+/g);
const list = (pre) => (pre === 'show' ? PARTS : [...FACTIONS, 'crew']).filter((n) => existsSync(join(HERE, `${pre}-${n}.js`))).map((n) => `'${n}': () => import('./${pre}-${n}.js')`);
const plain = {
  name: 'plain-imports',
  transform(code) {
    const c = code.replace(/import\(([\w ]+===? '\w') \? (`[^`]+`) : (`[^`]+`)\)/g, '($1 ? import($2) : import($3))')
      .replace('[`./fleet-${f}.js`, `./new-${f}.js`].map((p) => import(p).catch(() => ({})))', '[import(`./fleet-${f}.js`).catch(() => ({})), import(`./new-${f}.js`).catch(() => ({}))]')
      .replace(/import\(`\.\/([\w-]+)-\$\{([^}]+)\}\.js`\)/g, (_, pre, x) => `((n) => ({ ${list(pre).join(', ')} }[n] ?? (() => Promise.reject(new Error(\`no file ${pre}-\${n}.js\`))))())(${x})`);
    return c === code ? null : { code: c, map: null };
  },
};

const door = (file) => {
  let m = file.match(/^(?:fleet|roles|colony|works|new|livery|plan|plan-big)-(\w+)\.js$/);
  if (m && FACTIONS.includes(m[1])) return `${file.startsWith('plan') ? 'plan' : 'f'}-${m[1]}`;
  m = file.match(/^show-([a-z]+)/);
  return m ? `show-${m[1]}` : file.replace('.js', '');
};

let groups;
function group(id, { getModuleInfo, getModuleIds }) {
  if (!groups) {
    groups = new Map();
    const own = [...getModuleIds()].filter((i) => !getModuleInfo(i).isExternal), doors = new Map();
    for (const root of own) {
      const info = getModuleInfo(root);
      if (!info.isEntry && !info.dynamicImporters.length) continue;
      const name = door(root.split('/').pop()), seen = new Set(), todo = [root];
      while (todo.length) {
        const x = todo.pop();
        if (seen.has(x) || getModuleInfo(x).isExternal) continue;
        seen.add(x);
        if (!doors.has(x)) doors.set(x, new Set());
        doors.get(x).add(name);
        todo.push(...getModuleInfo(x).importedIds);
      }
    }
    for (const [x, set] of doors) {
      // what the start needs is split only by who else needs it: a worker must not get a file that imports three
      const list = set.has('app') ? ['start', ...[...set].filter((v) => ENTRIES.includes(v) && v !== 'app').sort()] : [...set].sort();
      const key = list.join('.');
      groups.set(x, key.length > 48 ? `${list[0]}.${list.length}-${[...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0).toString(36)}` : key);
    }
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
const { output } = await bundle.generate({ format: 'es', manualChunks: group, onlyExplicitManualChunks: true, entryFileNames: '[name].js', chunkFileNames: 'c-[name].js', hoistTransitiveImports: false });

// checks of the output, before anything is written
const files = new Map(output.map((c) => [c.fileName, c])), wrong = [];
for (const c of files.values()) {
  for (const i of [...c.imports, ...c.dynamicImports]) if (!files.has(i) && !/^(three($|\/)|node:)/.test(i)) wrong.push(`${c.fileName} imports ${i}, which is not in the copy`);
  for (const [, what] of c.code.matchAll(/(?<![\w.$])import\((?!\s*['"])([^)]*)\)/g)) if (!/^\s*$/.test(what)) wrong.push(`${c.fileName} has import(${what}), a path made at run time`);
}
const closure = (name, seen = new Set()) => { if (!seen.has(name) && files.has(name)) { seen.add(name); for (const i of files.get(name).imports) closure(i, seen); } return seen; };
for (const w of ['fleet-worker.js', 'play-worker.js']) for (const n of closure(w)) if (files.get(n).imports.some((i) => i.startsWith('three'))) wrong.push(`${w} gets ${n}, which imports three: a worker has no import map`);
if ([...files.keys()].length > 120) wrong.push(`${files.size} code files: the limit of the copy is 120`);
if (wrong.length) { console.error([...new Set(wrong)].join('\n')); process.exit(1); }

mkdirSync(out, { recursive: true });
for (const c of files.values()) writeFileSync(join(out, c.fileName), c.code);
for (const f of readdirSync(HERE)) if (/\.(html|css)$/.test(f)) writeFileSync(join(out, f), readFileSync(join(HERE, f)));
for (const d of ['stills', 'audio']) if (existsSync(join(HERE, d))) cpSync(join(HERE, d), join(out, d), { recursive: true, filter: (f) => !/\.(py|mjs|md)$/.test(f) });
if (!existsSync(join(HERE, 'audio'))) console.warn('NOTE: there is no audio folder here, so the copy has no sound files. Keep the ones of the artifact.');
const start = [...closure('app.js')];
console.log(`${files.size} code files, ${[...files.values()].reduce((a, c) => a + Buffer.byteLength(c.code), 0)} bytes of code; the start takes ${start.length} files, ${start.reduce((a, n) => a + Buffer.byteLength(files.get(n).code), 0)} bytes`);
