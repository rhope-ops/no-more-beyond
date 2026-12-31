// The Xenoforms are named by their weapon, the works of the Demiurges by their presumed purpose (the Administrator, 2026-12-24). The weapons are read from the models.
//   THREE_DIR=…/node_modules/three node --test alien-names.test.mjs      No THREE_DIR: skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict'; import { ruin } from './demi-form.js'; import { CONTENT } from './content.js';
const DIR = process.env.THREE_DIR;
// the job of a weapon (arms-xft.js) -> the word in a name. Lance: the one gun along the axis
const WORD = { rail: /\bRail\b/, laser: /\bLaser\b/, guard: /\bFlak\b/, cells: /\bMissile/, spine: /\bLance\b/, cut: /\bCutter\b/ };
// no weapon at all: the name says what it does, or what its defence is
const NONE = { 'A/craft3': /^Tether /, 'B/craft3': /^Tether /, 'Y/yard1': / Yard$/, 'K/colony1': / Shell$/, 'K/colony2': / Wall$/, 'K/colony3': / Shell$/ };
const plain = (names) => { for (const n of names) assert.ok(!/^The\b/i.test(n), n); assert.equal(new Set(names).size, names.length, 'a name is there twice'); };

test('ruins are guesses about a purpose', () => { for (let i = 0; i < 500; i++) for (const role of ['ruin', 'sleeper']) assert.match(ruin(i, { role }).name, /^Presumed [A-Z][A-Za-z ]+ \d+$/); });
if (!DIR) test('names of the models', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { hooks } = await import('./audit-geo.mjs'); hooks(DIR);
  const { ARMS } = await import('./arms.js'), { Yard } = await import('./yard.js'), X = await import('./fleet-xft.js'), D = await import('./fleet-dem.js'), W = await import('./works-xft.js');
  const sets = { ...X.models, R: (await import('./roles-xft.js')).roles, Y: W.yards, D: W.defences, K: (await import('./colony-xft.js')).colonies };
  const forms = Object.entries(sets).flatMap(([s, l]) => Object.entries(l).filter(([k]) => k !== 'mod').map(([k, e]) => [`${s}/${k}`, ...e])), dem = Object.values(D.models.A).map((e) => e[0]);
  // what a form carries: each call of an emitter, and a small emitter that is only a hit place
  const arms = (fn) => { const got = new Set(), was = { ...ARMS.xft }; for (const j in WORD) ARMS.xft[j] = (...a) => { got.add(j); return was[j](...a); }; try { const y = new Yard(X.pal, 7); fn(y); if (y.mods.some((m) => m.name === 'Small unknown emitter')) got.add('guard'); } finally { Object.assign(ARMS.xft, was); } return got; };
  test('no "The", and no name twice', () => { assert.equal(forms.length, 35); const all = [...forms.map((f) => f[1]), ...dem]; plain(all); const others = new Set(CONTENT.filter((c) => !c[0].startsWith('xft/')).map((c) => c[1])); for (const n of all) assert.ok(!others.has(n), `${n} is a ship of another faction`); });
  test('a ship of the Demiurges is a guess', () => { for (const n of dem) assert.match(n, /^Presumed /); });
  test('the page of the Demiurges has the same names', async () => { const { sleepers } = await import('./show-demi-ships.js'), { ruins } = await import('./show-demi-ruins.js'); assert.deepEqual(Object.values(sleepers.versions).map((v) => v[0]), dem); for (const v of Object.values(ruins.versions)) assert.match(v[0], /^Presumed /); });
  for (const [id, name, , fn] of forms) test(`${id}: ${name}`, () => { const got = arms(fn), said = Object.keys(WORD).filter((j) => WORD[j].test(name)); if (NONE[id]) { assert.deepEqual([...got], [], 'it has a weapon'); assert.match(name, NONE[id]); return; } assert.ok(said.length, `no weapon in the name; it has ${[...got]}`); for (const j of said) assert.ok(got.has(j), `it has no ${j}`); });
}
