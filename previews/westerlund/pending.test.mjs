// The list of drafts that wait for a yes: each line has its picture, each picture its line, and each key is a real model.  node --test pending.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, statSync } from 'node:fs';
import { DRAFTS, ALSO } from './pending-drafts.js'; import { CONTENT } from './content.js'; import { PENDING } from './pending.js';
const dir = new URL('./stills/pending/', import.meta.url), keys = DRAFTS.map((d) => d.key), real = new Set(CONTENT.map((c) => c[0].replaceAll('/', '-')));
// the folder holds the pictures of the whole tab: no item without its picture, no picture without an item
test('one picture for each line', () => { const shown = new Set(PENDING.flatMap((d) => d.p.map(([f]) => `${f}.jpg`))); assert.deepEqual(readdirSync(dir).sort(), [...shown].sort()); for (const k of keys) assert.ok(shown.has(`${k}.jpg`), k); });
test('each picture is below 150 KB', () => { for (const k of keys) assert.ok(statSync(new URL(`${k}.jpg`, dir)).size < 150000, k); });
test('no key twice, and each model is real', () => { const all = [...keys, ...ALSO]; assert.equal(new Set(all).size, all.length); for (const k of all) if (/^[a-z]{3}-[A-Z]-/.test(k)) assert.ok(real.has(k), k); });
test('each line has its texts', () => { for (const d of DRAFTS) for (const f of ['name', 'faction', 'was', 'now']) assert.ok(d[f]?.length > 3, `${d.key}: ${f}`); });
