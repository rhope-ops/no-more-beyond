// The parts of run-tests.mjs hold each test file exactly one time, and the workflow runs every part.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = new URL('.', import.meta.url), list = (part) => execFileSync(process.execPath, [fileURLToPath(new URL('run-tests.mjs', here)), '--list', `--part=${part}`], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const all = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).sort();
test('the 8 parts together hold each file one time', () => { assert.deepEqual(Array.from({ length: 8 }, (_, k) => list(`${k + 1}/8`)).flat().sort(), all); });
test('the workflow has a job for each part', () => { const y = readFileSync(new URL('../../.github/workflows/simulation.yml', here), 'utf8'), n = +y.match(/--part=\$\{\{ matrix\.part \}\}\/(\d+)/)[1], parts = y.match(/^\s+part: \[(.+)\]/m)[1].split(',').map(Number); assert.deepEqual(parts, Array.from({ length: n }, (_, k) => k + 1)); });
