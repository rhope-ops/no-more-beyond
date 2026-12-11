#!/usr/bin/env node
/**
 * 4A: swarm probes follow their map cell's doctrine stance (docCell).
 *
 * Usage: node tests/m25_swarm_doctrine.test.mjs
 *
 * Checks: (1) the priority of a cell picks the flow goal of the player swarm probes in it (Archive = Core goal,
 * Field = relay/front goal, Autonomy = vein goal); (2) the risk of a cell sets their speed
 * (GAME.m25Config.swarmRiskSpeedMult) and their combat loss (GAME.doctrine.risks[].aberrMod); (3) rival probes
 * and a step without steering are unchanged; (4) a live m25 engine aims the goals and steers its swarm.
 */
import assert from 'node:assert/strict';
import {
  NMBEngine, createSwarm64kPool, spawnSwarm64kProbe, stepSwarm64k,
  createSwarmDocSteer, setSwarmDocGoal, refreshSwarmDocGoals, requestM25FlowGoal, stepM25FlowField,
  worldToFlowCell, M25_FLOW_CELLS
} from '../src/sim.js';
import { GAME } from '../src/catalog.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(1)}ms)`);
  passed++;
}

const doc = (risk, prio) => risk * 3 + prio; // prio: 0 Archive, 1 Autonomy, 2 Field

// An m25 engine with a Core goal (slot 0) at (0, 0) and a second goal at (0.6, 0.3), both built.
function flowEngine() {
  const eng = new NMBEngine(20261209, { m25: true });
  requestM25FlowGoal(eng, 'core:0', 0, 0, false, 0);
  const field = requestM25FlowGoal(eng, 'doc:field', 0.6, 0.3, false, -1);
  const sl = eng.m25.flow.slots;
  for (let i = 0; i < 4000 && !(sl[0].ready && sl[field].ready); i++) stepM25FlowField(eng, 256);
  assert.ok(eng.m25.flow.slots[0].ready && eng.m25.flow.slots[field].ready, 'setup: flow goals built');
  return { eng, field };
}

function steer(fieldSlot, cellDoc) {
  const ds = createSwarmDocSteer();
  setSwarmDocGoal(ds, 2, fieldSlot);
  ds.docCell = new Uint8Array(M25_FLOW_CELLS * 16).fill(cellDoc);
  return ds;
}

// Integrate one probe for `steps` ticks; returns [x, y].
function runProbe(slots, ds, faction, x0, y0, steps) {
  const pool = createSwarm64kPool(1024);
  spawnSwarm64kProbe(pool, x0, y0, faction, 0, 0, 0);
  for (let t = 0; t < steps; t++) stepSwarm64k(pool, slots, 0.1, null, ds);
  return [pool.vboFloat[0], pool.vboFloat[1]];
}

test('4A priority: Field sends the probe to the Field goal, Archive to the Core', () => {
  const { eng, field } = flowEngine();
  const slots = eng.m25.flow.slots;
  const x0 = -0.4, y0 = -0.3;
  const arch = runProbe(slots, steer(field, doc(1, 0)), 0, x0, y0, 120);
  const fld = runProbe(slots, steer(field, doc(1, 2)), 0, x0, y0, 120);
  const dGoal = (p) => Math.hypot(p[0] - 0.6, p[1] - 0.3);
  const dCore = (p) => Math.hypot(p[0], p[1]);
  assert.ok(dGoal(fld) < dGoal(arch) - 0.05, `Field probe nearer the Field goal (${dGoal(fld).toFixed(3)} vs ${dGoal(arch).toFixed(3)})`);
  assert.ok(dCore(arch) < dCore(fld) - 0.05, `Archive probe nearer the Core (${dCore(arch).toFixed(3)} vs ${dCore(fld).toFixed(3)})`);
});

test('4A stance change in one cell changes the goal of the probe in that cell only', () => {
  const { eng, field } = flowEngine();
  const slots = eng.m25.flow.slots;
  const x0 = -0.4, y0 = -0.3;
  const ds = steer(field, doc(1, 0));
  const base = runProbe(slots, ds, 0, x0, y0, 1);
  ds.docCell[worldToFlowCell(x0, y0)] = doc(1, 2);
  const moved = runProbe(slots, ds, 0, x0, y0, 1);
  assert.notDeepEqual(moved, base, 'Field stance in the probe cell must change its first step');
  ds.docCell[worldToFlowCell(x0, y0)] = doc(1, 0);
  ds.docCell[worldToFlowCell(0.5, 0.5)] = doc(1, 2); // another cell
  assert.deepEqual(runProbe(slots, ds, 0, x0, y0, 1), base, 'a stance change in another cell must not move this probe');
});

test('4A risk sets swarm speed (swarmRiskSpeedMult)', () => {
  const { eng, field } = flowEngine();
  const slots = eng.m25.flow.slots;
  const x0 = -0.4, y0 = -0.3;
  const step = (risk) => {
    const p = runProbe(slots, steer(field, doc(risk, 0)), 0, x0, y0, 1);
    return Math.hypot(p[0] - x0, p[1] - y0);
  };
  const lo = step(0), med = step(1), hi = step(2);
  const m = GAME.m25Config.swarmRiskSpeedMult;
  assert.ok(lo > 0 && med > 0 && hi > 0, 'probe moves');
  assert.ok(Math.abs(hi / med - m[2] / m[1]) < 1e-3, `Bold/Measured step ratio ${(hi / med).toFixed(4)} = ${m[2] / m[1]}`);
  assert.ok(Math.abs(lo / med - m[0] / m[1]) < 1e-3, `Conservative/Measured step ratio ${(lo / med).toFixed(4)} = ${m[0] / m[1]}`);
});

test('4A risk sets swarm combat loss (aberrMod); rival probes keep their own loss', () => {
  const losses = (risk) => {
    const pool = createSwarm64kPool(4096);
    pool.activeHives = 2;
    for (let i = 0; i < 400; i++) spawnSwarm64kProbe(pool, 0.2, 0.2, 0, 0, 0, 0);
    for (let i = 0; i < 400; i++) spawnSwarm64kProbe(pool, 0.2, 0.2, 1, 0, 0, 0);
    const ds = createSwarmDocSteer();
    ds.docCell = new Uint8Array(M25_FLOW_CELLS * 16).fill(doc(risk, 0));
    for (let t = 0; t < 3; t++) stepSwarm64k(pool, null, 0.1, null, ds);
    return [400 - pool.factionCounts[0], 400 - pool.factionCounts[1]];
  };
  const [loP, loR] = losses(0);
  const [hiP, hiR] = losses(2);
  assert.ok(hiP > loP, `Bold player loss ${hiP} > Conservative ${loP}`);
  assert.equal(hiR, loR, 'rival loss does not follow the player doctrine');
});

test('4A off: no steering object = the old step, bit for bit', () => {
  const { eng } = flowEngine();
  const slots = eng.m25.flow.slots;
  const a = runProbe(slots, null, 0, -0.4, -0.3, 30);
  const ds = createSwarmDocSteer(); // docCell null = steering off
  const b = runProbe(slots, ds, 0, -0.4, -0.3, 30);
  const c = runProbe(slots, steer(0, doc(1, 0)), 1, -0.4, -0.3, 30); // rival probe ignores docCell
  const d = runProbe(slots, null, 1, -0.4, -0.3, 30);
  assert.deepEqual(b, a);
  assert.deepEqual(c, d);
});

test('4A live: the engine aims Archive at the Core and Autonomy at revealed veins', () => {
  const e = new NMBEngine(20261209, { ...GAME.presets.standard, m25: true });
  for (let i = 0; i < 40 && e.phase === 'intro'; i++) {
    e.step(0.1);
    if (e.phaseTime >= GAME.pacing.introSkipAfter) e.skipIntro();
  }
  e.chooseDirective('collection');
  for (let i = 0; i < 200; i++) e.step(0.1);
  const ds = e.m25.swarmDoc;
  assert.ok(ds && ds.docCell === e.m25.presence.docCell, 'engine keeps a steering object on the presence docCell');
  assert.equal(ds.goal[doc(1, 0)], 0, 'Archive = Core goal (slot 0)');
  // Reveal three veins (setup), then re-aim: Autonomy = multi-source goal on them
  let shown = 0;
  for (const nd of e.nodes) {
    if (shown < 3 && nd && nd.amount > GAME.m25Config.swarmDocVeinMinAmount) { nd.revealed = true; shown++; }
  }
  const veins = e.nodes.filter(nd => nd && nd.revealed && nd.amount > GAME.m25Config.swarmDocVeinMinAmount).length;
  assert.ok(veins >= 3, `setup: ${veins} revealed veins`);
  refreshSwarmDocGoals(e, ds);
  const g = ds.goal[doc(1, 1)];
  assert.ok(g > 0 && e.m25.flow.slots[g].key === 'doc:veins', `Autonomy goal slot ${g}`);
  assert.equal(e.m25.flow.slots[g].seedCount, Math.min(GAME.m25Config.swarmDocVeinSeeds, veins) - 1, 'vein seeds bounded');
  const hostile = e.rivals.some(rv => rv && rv.alive && e.isRivalHostile(rv));
  if (hostile) assert.equal(e.m25.flow.slots[ds.goal[doc(1, 2)]].key, 'doc:field', 'Field = the front goal');
});

console.log(`\nM25_SWARM_DOCTRINE ${passed} passed`);
