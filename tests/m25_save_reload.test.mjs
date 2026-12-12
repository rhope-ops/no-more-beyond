#!/usr/bin/env node
/**
 * M2.5 save/reload continuity (R44/R62 swarm economy, R45 doctrine wave, R58 m25 sub-block).
 *
 * Usage: node tests/m25_save_reload.test.mjs
 *
 * Checks: (1) swarm64k player probes above the legacy pool survive a reload (count and economy);
 * (2) a reload neither adds nor drops a doctrine wave, settled or in flight; (3) an m25 save that lacks
 * the new fields loads without an extra wave; (4) flag-off saves keep m25: null.
 */
import assert from 'node:assert/strict';
import { NMBEngine, spawnSwarm64kProbe } from '../src/sim.js';
import { GAME } from '../src/catalog.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(1)}ms)`);
  passed++;
}

function startRun(seed) {
  const e = new NMBEngine(seed, { ...GAME.presets.standard, m25: true });
  for (let i = 0; i < 40 && e.phase === 'intro'; i++) {
    e.step(0.1);
    if (e.phaseTime >= GAME.pacing.introSkipAfter) e.skipIntro();
  }
  e.chooseDirective('collection');
  for (let i = 0; i < 60 && e.phase !== 'accumulation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
  return e;
}

function docState(e) {
  const pr = e.m25.presence;
  return {
    risk: e.riskIdx, prio: e.priorityIdx, base: pr.docBase[0], pending: pr.docPending[0],
    count: pr.wvCount[0], head: pr.wvHead[0], lockout: pr.docLockout[0]
  };
}

function addSwarmExtra(e, n) {
  const core = e.bivouacs[0];
  for (let i = 0; i < n; i++) spawnSwarm64kProbe(e.m25.swarm64k, core.x + (i % 7) * 0.001, core.y, 0, 0, 0, 0);
}

test('R62: swarm-only player probes survive a reload', () => {
  const e = startRun(20261209);
  for (let i = 0; i < 30; i++) e.step(0.1);
  addSwarmExtra(e, 900);
  const extra = e.getM25SwarmExtraProbes();
  assert.ok(extra >= 900, `setup: extra=${extra}`);
  const logical = e.getLogicalPlayerProbes();
  const r = NMBEngine.safeLoad(e.serialize());
  assert.ok(r && r.m25.enabled);
  assert.equal(r.playerProbeCount, e.playerProbeCount);
  assert.equal(r.getM25SwarmExtraProbes(), extra, 'swarm extra count after reload');
  assert.equal(r.getLogicalPlayerProbes(), logical, 'logical player probes after reload');
  for (let i = 0; i < 20; i++) r.step(0.1);
  assert.ok(Number.isFinite(r.getLogicalPlayerProbes()));
});

test('R45: reload after a settled doctrine wave emits no extra wave', () => {
  const e = startRun(20261211);
  e.setDoctrine(2, 0);
  for (let i = 0; i < 150; i++) e.step(0.1);
  const before = docState(e);
  assert.deepEqual([before.risk, before.prio, before.count], [2, 0, 1], 'setup: one settled wave');
  const r = NMBEngine.safeLoad(e.serialize());
  for (let i = 0; i < 120; i++) { e.step(0.1); r.step(0.1); }
  assert.deepEqual(docState(r), docState(e), 'doctrine state after reload');
  assert.equal(r.m25.presence.docCell[123], 6);
});

test('R45/E50: reload mid-wave with a pending click keeps the same waves', () => {
  const e = startRun(20261213);
  e.setDoctrine(0, 2);
  for (let i = 0; i < 20; i++) e.step(0.1);
  e.setDoctrine(2, 2); // inside the 80-tick lockout -> docPending
  assert.equal(e.m25.presence.docPending[0], 8);
  const r = NMBEngine.safeLoad(e.serialize());
  assert.deepEqual(docState(r), docState(e), 'doctrine state right after reload');
  for (let i = 0; i < 200; i++) { e.step(0.1); r.step(0.1); }
  const a = docState(e);
  assert.deepEqual(docState(r), a, 'doctrine state after both waves');
  assert.deepEqual([a.risk, a.prio, a.count], [2, 2, 2]);
});

test('R45: reload mid-wave keeps the doctrine of every cell', () => {
  const e = startRun(20261213);
  e.setDoctrine(0, 2);
  for (let i = 0; i < 30; i++) e.step(0.1);
  const r = NMBEngine.safeLoad(e.serialize());
  const cells = x => Array.from(x.m25.presence.docCell);
  assert.deepEqual(cells(r), cells(e), 'docCell right after reload');
  for (let i = 0; i < 120; i++) { e.step(0.1); r.step(0.1); }
  assert.deepEqual(cells(r), cells(e), 'docCell after the wave settles');
});

test('R58: an m25 save without the doctrine block settles on the saved doctrine', () => {
  const e = startRun(20261217);
  e.setDoctrine(1, 2);
  for (let i = 0; i < 150; i++) e.step(0.1);
  const raw = JSON.parse(e.serialize());
  delete raw.m25.doctrine;
  delete raw.m25.swarm64kStats.extra;
  const r = NMBEngine.safeLoad(JSON.stringify(raw));
  assert.ok(r);
  for (let i = 0; i < 50; i++) r.step(0.1);
  const s = docState(r);
  assert.deepEqual([s.risk, s.prio, s.base, s.count], [1, 2, 5, 0], 'no wave emitted by the reload');
});

test('Flag-off saves keep m25: null', () => {
  const e = new NMBEngine(20261219, { ...GAME.presets.standard, m25: false });
  for (let i = 0; i < 40; i++) e.step(0.1);
  assert.equal(JSON.parse(e.serialize()).m25, null);
});

console.log(`\nM25_SAVE_RELOAD passed=${passed}`);
