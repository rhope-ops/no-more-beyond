// The parts of run-tests.mjs hold each test file exactly one time, and the workflow runs every part.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = new URL('.', import.meta.url), list = (part) => execFileSync(process.execPath, [fileURLToPath(new URL('run-tests.mjs', here)), '--list', `--part=${part}`], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const all = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).sort();
test('the 8 parts together hold each file one time', () => { assert.deepEqual(Array.from({ length: 8 }, (_, k) => list(`${k + 1}/8`)).flat().sort(), all); });
// The whole workflow, word for word and without its comment lines: any change of it needs the same change here, so nobody switches the tests off by accident
const FLOW = `name: simulation
on:
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  part:
    name: simulation \${{ matrix.part }} of 8
    runs-on: ubuntu-latest
    timeout-minutes: 20
    strategy:
      fail-fast: false
      matrix:
        part: [1, 2, 3, 4, 5, 6, 7, 8]
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1  # v7.0.1
        with:
          persist-credentials: false
      - name: Install three (some tests measure the real models with it and skip without it)
        run: npm install --prefix "$RUNNER_TEMP/three" --ignore-scripts --no-audit --no-fund three@0.187.0 && test -f "$RUNNER_TEMP/three/node_modules/three/build/three.module.js"
      - name: Simulation tests, part \${{ matrix.part }} of 8
        run: THREE_DIR="$RUNNER_TEMP/three/node_modules/three" node previews/westerlund/run-tests.mjs --part=\${{ matrix.part }}/8 --jobs=2 --minutes=15 --show --no-skip`;
test('the workflow is the one that runs every part on each pull request', () => { assert.equal(readFileSync(new URL('../../.github/workflows/simulation.yml', here), 'utf8').split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n').trim(), FLOW); });
