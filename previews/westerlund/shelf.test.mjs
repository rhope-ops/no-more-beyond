// The shelves of the shipyard: nothing gets lost when a ship or a film moves.  node --test shelf.test.mjs
import assert from 'node:assert/strict'; import { spawnSync } from 'node:child_process'; import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import test from 'node:test';
import { FLEETS, catalog } from './data.js'; import { ALL } from './hull-view.js'; import { SHIP_CLASS } from './ship-class.js';
import { APPROVED, ARCHIVE, ARCHIVE_ROW, CLASSES, SHELVES, SOVEREIGNS, classIn, said, shelf } from './shelf.js'; import { FILMS, sorted, tabOf, tabOfFilm } from './show-groups.js'; import { ORDERS, STATES } from './orders.js'; import { PAGES } from './now.js';
const ROWS = ['f2-agf', ...FLEETS.map((r) => r[0]).filter((r) => r.startsWith('f2-'))].map((r) => r.slice(3)), HOMES = [...new Set(ROWS)], key = (q) => `fleet2-${q.home}-${q.set}-${q.key}`;
const stand = [...HOMES, ARCHIVE_ROW[0].slice(3)].flatMap((f) => shelf(f).map((q) => ({ row: f, ...q })));
test('every ship and structure of the lists stands on exactly one shelf', () => {
  const want = HOMES.flatMap((f) => catalog(f).map((q) => key({ ...q, home: f }))); assert.deepEqual(stand.map(key).sort(), want.sort()); assert.ok(want.length > 300);
  for (const q of stand) assert.ok(SHELVES[q.sec].includes(q.size), `${key(q)} ${q.size}`); for (const f of HOMES) assert.ok(shelf(f).every((q) => !ARCHIVE.includes(q.size)), f); assert.ok(shelf('old').every((q) => ARCHIVE.includes(q.size)));
});
test('one Sovereign for each faction, and none where his answer is still open', () => {
  for (const [f, k] of Object.entries(SOVEREIGNS)) assert.deepEqual(shelf(f).filter((q) => q.size === 'Sovereign').map((q) => q.set + q.key), k ? [k] : [], f);
  for (const [f, l] of Object.entries(APPROVED)) for (const k of l.split(' ')) assert.ok(shelf(f).some((q) => q.key === k && q.yet), `${f} ${k}`); assert.ok(shelf('agf').every((q) => !q.yet)); assert.ok(Object.values(SHIP_CLASS).every((o) => Object.keys(o).every((c) => CLASSES.includes(c))));
});
test('a card says the class of the ship, and no older size word', () => { const c = (size, home = 'exu') => ({ sec: 'ship', size, home }); assert.equal(said('Lance frigate: fast.', c('Corvette')), 'Lance corvette: fast.'); assert.equal(said('Capital ship: big.', c('Dreadnought')), 'Dreadnought: big.'); assert.equal(said('Lance frigate: fast.', { ...c('Corvette'), sec: 'struct' }), 'Lance frigate: fast.'); });
// the films, read from their files without three.js
const parts = readFileSync(new URL('show.js', import.meta.url), 'utf8').match(/PARTS = \[([\s\S]*?)\]/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
test('each film of the list has one tab, and no heading names a film twice', () => { const l = Object.values(FILMS).flat().flatMap(([, ids]) => ids.split(' ')); assert.equal(new Set(l).size, l.length); assert.equal(tabOfFilm('hex-c1'), 'archive'); assert.equal(tabOfFilm('surge-c1'), 'combat'); assert.equal(tabOf({ id: 'brand-new', group: 'world' }), 'world'); assert.deepEqual(sorted('world', [{ id: 'brand-new', group: 'world' }, { id: 'sky', group: 'world' }]).map(([h, q]) => [h, q[0].id]), [['Space and planets', 'sky'], ['More', 'brand-new']]); assert.ok(parts.length >= 5, `${parts.length} files of films`); });
test('the list of requests and the pages are whole', () => { for (const [, l] of ORDERS) for (const [what, state] of l) { assert.ok(what); assert.ok(STATES[state], what); } assert.equal(new Set(PAGES.map((p) => p[0])).size, PAGES.length); for (const p of PAGES) if (p[0] !== 'list') assert.match(p[3], /^https:\/\/claude\.ai\/artifact\/\w+$/); assert.equal(PAGES[0][0], 'difficulty'); });
test('each class has its words in the tab Hulls', () => { for (const h of ALL) assert.ok(CLASSES.includes(classIn(h.ships[0].idea ? 'agf' : h.faction, h.ships[0].set, h.ships[0].key)), h.id); });
test('app.js is one whole module: no name stands in it twice', () => { // node --check reads a .js file here as an old script and finds nothing; it did miss a name that stood twice, and then no page came
  const dir = mkdtempSync(join(tmpdir(), 'yard-')), f = join(dir, 'app.mjs'); try { writeFileSync(f, readFileSync(new URL('app.js', import.meta.url))); const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); } finally { rmSync(dir, { recursive: true, force: true }); }
});
