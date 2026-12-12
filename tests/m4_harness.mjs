// Shared runner for the Phase C (M4) test files. Plan: docs/specs/phase-c-test-plan.md.
// A test is LIVE when GAME has an `m4` key and src/sim/m4.js exports every name in `needs`.
// Otherwise it prints `[SKIP] <id> <name> (pending: <wave>)` and the file still exits 0.
// The export names in `needs` are PROVISIONAL (plan section "Probe contract"); the wave that
// builds the feature must match them or update the test and the plan in the same commit.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GAME } from '../src/catalog.js';

export { assert, GAME };

export async function loadM4() {
  // Skip only when src/sim/m4.js does not exist yet; every import error in it (syntax, missing import) must FAIL.
  const url = new URL('../src/sim/m4.js', import.meta.url);
  if (!existsSync(fileURLToPath(url))) return null;
  return import(url.href);
}

export function createRunner(file) {
  const tally = { pass: 0, skip: 0, fail: 0 };
  const queue = [];
  // test(id, name, wave, needs, fn): needs = export names of src/sim/m4.js (null = always live).
  function test(id, name, wave, needs, fn) { queue.push({ id, name, wave, needs, fn }); }
  async function run() {
    const M4 = await loadM4();
    const flagKey = Object.prototype.hasOwnProperty.call(GAME, 'm4');
    for (const t of queue) {
      let missing = null;
      if (t.needs) {
        if (!flagKey) missing = 'GAME.m4';
        else if (!M4) missing = 'src/sim/m4.js';
        else missing = t.needs.find((n) => !(n in M4)) || null;
      }
      if (missing) {
        console.log(`[SKIP] ${t.id} ${t.name} (pending: ${t.wave})`);
        tally.skip++;
        continue;
      }
      const t0 = performance.now();
      try {
        await t.fn(M4);
        console.log(`[PASS] ${t.id} ${t.name} (${(performance.now() - t0).toFixed(1)}ms)`);
        tally.pass++;
      } catch (e) {
        console.log(`[FAIL] ${t.id} ${t.name}: ${e && e.message}`);
        tally.fail++;
      }
    }
    console.log(`${file}: ${tally.pass} PASS, ${tally.skip} SKIP, ${tally.fail} FAIL`);
    process.exit(tally.fail ? 1 : 0);
  }
  return { test, run };
}

// Spec numbers used by more than one file (each from docs/specs/von-neumann-phase-c-spec.md).
export const SPEC = Object.freeze({
  directions: ['collection', 'expansion', 'aggression', 'consolidation'], // R94
  scales: ['swarm', 'condensed'], // R94
  castes: 5, // R103
  maxProbes: [65535, 131072, 524288], // R95
  gamma: 1.35, // R95 (REC)
  slagShare: 0.25, // R95
  driftSwarmCap: 0.08, // R95
  nightSolarFloor: 0.3, // R97: -70% at Flux = 0
  frostShare: 0.5, // R98 / E99
  twilightSec: 15, // R98
  interruptsPerWindow: 3, // R99
  interruptCooldownSteps: 250, // R99
  dilatedBudgetSteps: 200, // R99
  genomeAxes: 8, // R100
  jitter: 0.15, // R100
  intelMatchupMin: 50, // R96
  spyKillDrop: 20, // R105
  intelDecayPerSec: 8, // R105
  b5Band: [0.65, 0.75], // R99 / A89
  winShareCap: 0.62, // A89
  seeds: 400, // A89
  meanStepMs: 0.04, // A91
  p99StepMs: 2.0, // A91
});
