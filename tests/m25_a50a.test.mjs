import assert from 'node:assert/strict';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  ACT_MAT, ACT_CHAIN, ACT_BALLISTIC,
  M25_VERSION, M25_FLOW_MAX_GOALS, M25_UNREACHABLE, M25_NULL_PROBE,
  requestM25FlowGoal, stepM25FlowField, sampleM25Flow, buildM25Passability, worldToFlowCell
} from '../src/sim.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${ms}ms)`);
  passed++;
}

// 1. A29: Flag-off invariants, 3 new RNG streams, ACT_* enums, V8 Fast Properties cap
test('A29-01 GAME.m25 defaults false (explicit config.m25 overrides it), 3 RNG streams isolated, ACT_* enums & <= 268 keys', () => {
  assert.equal(GAME.m25, false, 'GAME.m25 must default false until Wave A5.4');
  assert.ok(GAME.m25Config.maxProbes >= 65535, 'maxProbes must be >= 65535');
  assert.equal(GAME.m25Config.maxProbes, 262144, 'Default maxProbes must be 262,144');
  assert.equal(M25_NULL_PROBE, 0xFFFF);
  assert.equal(ACT_MAT, 7);
  assert.equal(ACT_CHAIN, 8);
  assert.equal(ACT_BALLISTIC, 9);

  const eng = new NMBEngine(20261209, { m25: false });
  assert.equal(eng.m25.enabled, false);
  assert.equal(new NMBEngine(20261209).m25.enabled, GAME.m25, 'No config.m25 follows GAME.m25');
  const keyCount = Object.keys(eng).length;
  assert.ok(keyCount <= 268, `NMBEngine keys ${keyCount} must stay <= 268`);
  const onKeys = Object.keys(new NMBEngine(20261209, { m25: true })).length;
  assert.ok(onKeys <= 268, `Flag-on NMBEngine keys ${onKeys} must stay <= 268`);

  // Pulling myco/spore/plasmid must not shift the 7 Phase A streams
  const before = {
    world: eng.rng.world.getState(),
    improv: eng.rng.improv.getState(),
    combat: eng.rng.combat.getState(),
    swarm: eng.rng.swarm.getState(),
    weather: eng.rng.weather.getState(),
    draft: eng.rng.draft.getState(),
    space: eng.rng.space.getState()
  };
  for (let i = 0; i < 50; i++) {
    eng.rng.myco();
    eng.rng.spore();
    eng.rng.plasmid();
  }
  for (const [k, v] of Object.entries(before)) {
    assert.equal(eng.rng[k].getState(), v, `Phase A stream ${k} shifted!`);
  }
});

// 2. A46: m25Version: 1 save round-trip, E54 pre-M2.5 v:2 migration & hostile clamping
test('A46-01 Pre-M2.5 v:2 save migrates cleanly (Q=300, finite mass conserved, hostile clamped)', () => {
  const base = new NMBEngine(424242, { m25: false }); // Phase A (flag-off) world
  base.phase = 'accumulation';
  for (let i = 0; i < 20; i++) base.step(0.1);
  const totalVeinBefore = base.nodes
    .filter(n => n.tier >= 2 && n.tier <= 4)
    .reduce((s, n) => s + n.amount, 0);

  // Simulate pre-M2.5 Phase A v:2 save (no m25 key) loaded into an M2.5-enabled session
  const raw = JSON.parse(base.serialize());
  assert.equal(raw.m25, null, 'Flag-off save must emit m25: null');
  raw.config = { ...(raw.config || {}), m25: true };
  delete raw.m25;

  const migrated = NMBEngine.safeLoad(JSON.stringify(raw));
  assert.ok(migrated, 'safeLoad must succeed on pre-M2.5 v:2 save');
  assert.equal(migrated.m25.enabled, true);
  assert.equal(migrated.m25.focalChargeQ, 300, 'E54: initial Q must be 300');
  assert.equal(migrated.m25.traceCarved, true);
  assert.equal(migrated.m25.rockDiscretized, true);

  // Verify exact finite mass conservation (veins remaining + carved traceMu == totalVeinBefore)
  const totalVeinAfter = migrated.nodes
    .filter(n => n.tier >= 2 && n.tier <= 4)
    .reduce((s, n) => s + n.amount, 0);
  let carvedSum = 0;
  for (let i = 0; i < migrated.m25.traceMu.length; i++) carvedSum += migrated.m25.traceMu[i] / 1000;
  assert.ok(Math.abs((totalVeinAfter + carvedSum) - totalVeinBefore) < 0.01,
    `Mass conservation violated: before=${totalVeinBefore}, after+carved=${totalVeinAfter + carvedSum}`);

  // Round-trip m25Version: 1 with hostile/NaN clamping
  const m25Save = JSON.parse(migrated.serialize());
  assert.equal(m25Save.m25.m25Version, M25_VERSION);
  m25Save.m25.focalChargeQ = 99999;
  m25Save.m25.traceMu[0] = -500;
  const clamped = NMBEngine.safeLoad(JSON.stringify(m25Save));
  assert.equal(clamped.m25.focalChargeQ, 600, 'Hostile Q > 600 must clamp to 600');
  assert.equal(clamped.m25.traceMu[0], 0, 'Negative traceMu must clamp to 0');
});

// 3. A48: R59 True Overhead Orbital Tether Cone, Hysteresis & Pre-Space Mystery
test('A48-01 R59 Overhead Orbital Tether Cone (dot >= 0.84 low, hysteresis 0.80, E56/E62)', () => {
  const eng = new NMBEngine(991133, { m25: true });
  eng.phase = 'accumulation';
  eng.lowOrbitUnlocked = false;
  eng.nearOrbitUnlocked = false;
  eng.bivouacs[0].x = 0.0;
  eng.bivouacs[0].y = 0.0;

  // Before 1c unlock: zero tethering and zero extraction
  eng._tickOrbitalNodes(0.1);
  for (const on of eng.orbitalNodes) {
    assert.equal(on.tethered, false, 'E62: orbital rock must never tether before 1c unlock');
  }

  // Unlock Low Orbit and test an overhead rock vs a limb/antipodal rock
  eng.lowOrbitUnlocked = true;
  const rock = eng.orbitalNodes.find(o => !o.isNearOrbit);
  assert.ok(rock, 'Need at least one low-orbit rock');
  rock.speed = 0;
  rock.inclination = 0;

  // Far side of planet (angle = 0 -> subWx = -1.0, dot = -1.0): must NOT tether
  rock.angle = 0.0;
  rock.tethered = false;
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, false, 'Antipodal rock must never tether');
  assert.equal(rock.acquiring, false);

  // Pre-lock acquisition band (dot ~ 0.80 -> between 0.76 and 0.84): acquiring = true, tethered = false
  // subWx = angle/PI - 1; lon = subWx * PI; cos(lon) = 0.80 => lon ~ 0.6435 => angle = PI + 0.6435
  rock.angle = Math.PI + Math.acos(0.80);
  rock.tethered = false;
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, false, 'Must not lock below 0.84');
  assert.equal(rock.acquiring, true, 'Must enter pre-lock acquiring band [0.76, 0.84)');

  // Overhead zenith (angle = PI -> subWx = 0, dot = 1.0): locks cleanly
  rock.angle = Math.PI;
  const amtBefore = rock.amount;
  eng._tickOrbitalNodes(0.5);
  assert.equal(rock.tethered, true, 'Must lock at zenith dot = 1.0');
  assert.ok(rock.amount < amtBefore, 'Must extract mass while tethered overhead');

  // Hysteresis band (dot = 0.82, between 0.80 and 0.84): stays locked (E56)
  rock.angle = Math.PI + Math.acos(0.82);
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, true, 'E56: must remain tethered inside hysteresis band [0.80, 0.84]');

  // Below detach threshold (dot = 0.75 < 0.80): detaches cleanly
  rock.angle = Math.PI + Math.acos(0.75);
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, false, 'E56: must detach below 0.80');
});

// 4. A49: R60 64-Goal Geodesic Flow Field, <= 256 BFS budget, Unreachable Island E57, Living Bridge
test('A49-01 R60 64-goal geodesic flow field, <= 256 BFS cap, unreachable island & bridge routing', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.phase = 'accumulation';

  // Request 64+ goals to verify 16 Core + 48 LRU cache stability without overflow
  for (let g = 0; g < 55; g++) {
    const slot = requestM25FlowGoal(eng, `vein:${g}`, -0.8 + (g % 10) * 0.16, -0.5 + Math.floor(g / 10) * 0.16, false);
    assert.ok(slot >= 16 && slot < M25_FLOW_MAX_GOALS, `LRU slot ${slot} out of [16, 64)`);
  }

  // Verify BFS budget is strictly <= 256 cells/tick
  const c1 = stepM25FlowField(eng, 256);
  assert.ok(c1 <= 256, `BFS processed ${c1} > 256 cells in one tick`);

  // Build synthetic passability map with a disconnected island and a bridge strait (E57)
  const mask = eng.m25.flow.passMask;
  mask.fill(0); // all deep ocean
  // Mainland strip at y = 20, x = 10..20
  for (let x = 10; x <= 20; x++) mask[20 * 64 + x] = 1;
  // Disconnected island at y = 20, x = 22..25 (separated by 1 water cell at x = 21)
  for (let x = 22; x <= 25; x++) mask[20 * 64 + x] = 1;

  // Goal on mainland at (x=10, y=20)
  const gxToWx = (gx) => ((gx + 0.5) / 64) * 2.0 - 1.0;
  const gyToWy = (gy) => ((gy + 0.5) / 48) * 1.70 - 0.85;
  requestM25FlowGoal(eng, 'test:mainland', gxToWx(10), gyToWy(20), false, 0);
  // Drain BFS for test:mainland
  eng.m25.flow.rrCursor = 0;
  stepM25FlowField(eng, 256);

  const out = { dx: 0, dy: 0, dist: 0 };
  sampleM25Flow(eng, 'test:mainland', gxToWx(18), gyToWy(20), out);
  assert.ok(out.dist > 0 && out.dist < M25_UNREACHABLE, 'Mainland cell must be reachable');
  assert.ok(out.dx < -0.5, `Expected westward flow toward x=10, got dx=${out.dx}`);

  // Disconnected island at x=23 must report M25_UNREACHABLE (0xFFFF, E57)
  sampleM25Flow(eng, 'test:mainland', gxToWx(23), gyToWy(20), out);
  assert.equal(out.dist, M25_UNREACHABLE, 'E57: disconnected island must report dist === 0xFFFF');

  // Add Living Bridge at x=21, y=20 -> island becomes reachable!
  mask[20 * 64 + 21] = 2; // PASS_BRIDGE
  eng.m25.flow.slots[0].dirty = true;
  eng.m25.flow.slots[0].qHead = 0;
  eng.m25.flow.slots[0].qTail = 0;
  eng.m25.flow.rrCursor = 0;
  stepM25FlowField(eng, 256);

  sampleM25Flow(eng, 'test:mainland', gxToWx(23), gyToWy(20), out);
  assert.ok(out.dist < M25_UNREACHABLE, 'Island must become reachable after Living Bridge is added');
  assert.ok(out.dx < -0.5, `Expected bridge-crossing flow westward, got dx=${out.dx}`);
});

console.log(`ALL_M25_A50A_TESTS_PASS (${passed}/${passed})`);
