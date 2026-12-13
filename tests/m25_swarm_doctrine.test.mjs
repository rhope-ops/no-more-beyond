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
  // Autonomy = multi-source goal on the veins the game itself shows (fog via engine.isRevealed, no setup reveal)
  const veins = e.nodes.filter(nd => nd && nd.amount > GAME.m25Config.swarmDocVeinMinAmount && e.isRevealed(nd.x, nd.y)).length;
  assert.ok(veins >= 1, `setup: ${veins} revealed veins after 200 ticks`);
  refreshSwarmDocGoals(e, ds);
  const g = ds.goal[doc(1, 1)];
  assert.ok(g > 0 && e.m25.flow.slots[g].key === 'doc:veins', `Autonomy goal slot ${g}`);
  assert.equal(e.m25.flow.slots[g].seedCount, Math.min(GAME.m25Config.swarmDocVeinSeeds, veins) - 1, 'vein seeds bounded');
  const hostile = e.rivals.some(rv => rv && rv.alive && e.isRivalHostile(rv));
  if (hostile) assert.equal(e.m25.flow.slots[ds.goal[doc(1, 2)]].key, 'doc:field', 'Field = the front goal');
});

test('P7 heading16: stepSwarm64k updates bits 28-31 from velocity and preserves heading when stopped', () => {
  const pool = createSwarm64kPool(32);
  // Spawn 4 probes with velocities along cardinal directions matching PROBE_VS atan(-vx, vy)
  const cases = [
    { vx: 0, vy: 0.2, expect: 0 },     // atan2(0, 0.2) = 0 -> sector 0
    { vx: -0.2, vy: 0, expect: 4 },    // atan2(0.2, 0) = pi/2 -> sector 4
    { vx: 0, vy: -0.2, expect: 8 },    // atan2(0, -0.2) = pi -> sector 8
    { vx: 0.2, vy: 0, expect: 12 }     // atan2(-0.2, 0) = -pi/2 -> sector 12
  ];
  for (let i = 0; i < cases.length; i++) {
    const idx = spawnSwarm64kProbe(pool, -0.5 + i * 0.3, 0.0, 0, 0, 0, 0);
    pool.vboFloat[(idx << 2) + 2] = cases[i].vx;
    pool.vboFloat[(idx << 2) + 3] = cases[i].vy;
  }
  stepSwarm64k(pool, null, 0.1);
  for (let i = 0; i < cases.length; i++) {
    const h = (pool.vboPacked[i] >>> 28) & 15;
    assert.equal(h, cases[i].expect, `probe ${i} heading16=${h}, expected ${cases[i].expect}`);
  }
  // Zero out velocities and step again: heading16 must be preserved when stopped (not snapped to 0)
  for (let i = 0; i < cases.length; i++) {
    pool.vboFloat[(i << 2) + 2] = 0;
    pool.vboFloat[(i << 2) + 3] = 0;
  }
  stepSwarm64k(pool, null, 0.1);
  for (let i = 0; i < cases.length; i++) {
    const h = (pool.vboPacked[i] >>> 28) & 15;
    assert.equal(h, cases[i].expect, `stopped probe ${i} must preserve heading16=${cases[i].expect}, got ${h}`);
  }
});

test('P7 repMorph: spawns at 1 on replication and matures 1..15 -> 0 across K=1 and K=16', () => {
  // K=1 pool (small pool): repMorph advances by 1 per tick until >= 16 -> 0
  const p1 = createSwarm64kPool(64);
  const idx1 = spawnSwarm64kProbe(p1, 0.0, 0.0, 0, 0, 0, 0, false, 1);
  assert.equal((p1.vboPacked[idx1] >>> 19) & 15, 1, 'initial repMorph must be 1');
  stepSwarm64k(p1, null, 0.1);
  assert.equal((p1.vboPacked[idx1] >>> 19) & 15, 2, 'K=1 advances repMorph 1 -> 2');
  for (let t = 0; t < 14; t++) stepSwarm64k(p1, null, 0.1);
  assert.equal((p1.vboPacked[idx1] >>> 19) & 15, 0, 'K=1 matures repMorph to 0 after 15 steps');
  stepSwarm64k(p1, null, 0.1);
  assert.equal((p1.vboPacked[idx1] >>> 19) & 15, 0, 'mature probe stays at repMorph 0');

  // K=16 pool (524,288 probes): repMorph=1 advances by K=16 -> 0 on its slice tick, dirty slice <= 32,768
  const p512 = createSwarm64kPool(524288);
  p512.activeHives = 1;
  for (let i = 0; i < 524288; i++) {
    spawnSwarm64kProbe(p512, ((i * 0.6180339887) % 1) * 2 - 1, (((i * 0.3819660113) % 1) - 0.5) * 1.5, 0, 0, 0, 0, false, i === 0 ? 1 : 0);
  }
  assert.equal((p512.vboPacked[0] >>> 19) & 15, 1);
  for (let t = 0; t < 16; t++) {
    stepSwarm64k(p512, null, 0.1);
    assert.equal(p512.kBlocks, 16, '524,288 pool must engage K=16');
    assert.ok(p512.dirtySliceCount <= 32768, `dirty slice ${p512.dirtySliceCount} must stay <= 32,768`);
  }
  assert.equal((p512.vboPacked[0] >>> 19) & 15, 0, 'K=16 matures repMorph 1 -> 0 in one full cycle slice');
});

test('P7 densityScale: 1.0 below swarmSizeKnee (16,384) and attenuates toward swarmSizeFloor at 524,288', () => {
  const knee = GAME.m25Config.swarmSizeKnee;
  const floor = GAME.m25Config.swarmSizeFloor;
  const exp = GAME.m25Config.swarmSizeExp;
  const densityScale = (active) => (active > knee ? Math.max(floor, Math.pow(knee / active, exp)) : 1.0);
  assert.equal(densityScale(100), 1.0);
  assert.equal(densityScale(knee), 1.0);
  const s64 = densityScale(65536);
  const s512 = densityScale(524288);
  assert.ok(s64 < 1.0 && s64 > floor, `64k densityScale=${s64.toFixed(3)} in (floor, 1)`);
  assert.ok(s512 < s64 && s512 >= floor, `512k densityScale=${s512.toFixed(3)} < 64k and >= floor`);
});

console.log(`\nM25_SWARM_DOCTRINE ${passed} passed`);
