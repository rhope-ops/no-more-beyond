// The parts of run-tests.mjs hold each test file exactly one time, and the workflow runs every part.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = new URL('.', import.meta.url), list = (part) => execFileSync(process.execPath, [fileURLToPath(new URL('run-tests.mjs', here)), '--list', `--part=${part}`], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const all = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).sort();
test('the 8 parts together hold each file one time', () => { assert.deepEqual(Array.from({ length: 8 }, (_, k) => list(`${k + 1}/8`)).flat().sort(), all); });
test('the workflow runs every part on each pull request, and nothing in it can be switched off or be red and pass', () => {
  const y = readFileSync(new URL('../../.github/workflows/simulation.yml', here), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n'), run = y.match(/^\s+run: .*run-tests\.mjs --part=\$\{\{ matrix\.part \}\}\/(\d+)(.*)$/m); assert.ok(run, 'no line runs the parts');
  assert.deepEqual(y.match(/^\s+part: \[(.+)\]$/m)[1].split(',').map(Number), Array.from({ length: +run[1] }, (_, k) => k + 1)); assert.match(y, /^ {2}pull_request:\s*$/m); assert.doesNotMatch(run[2], /\|\||;|#/);
  for (const k of ['if', 'paths', 'paths-ignore', 'branches', 'branches-ignore', 'types', 'continue-on-error', 'exclude']) assert.doesNotMatch(y, new RegExp(`^\\s*(- )?${k}:`, 'm'), k);
});
