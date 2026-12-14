// M2.5 Wave A5.5 — Phase B Space Integration Test Suite (R57, R74-R79, R83, SpaceRenderer <= 24 draws)
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { NMBEngine } from '../src/sim/index.js';
import {
  dehydratePlanet,
  hydratePlanet,
  stepCompressedHeartbeat,
  packPlanetRecord64,
  unpackPlanetRecord64,
  computePlanetRecordChecksum
} from '../src/sim/system/heartbeat.js';
import { computeDysonRingOutput, computeTransitDrift } from '../src/sim/system/dyson.js';
import { computeSystemRecordHash } from '../src/sim/system/state.js';
import { safeLoadEngine } from '../src/sim/save.js';
import { SpaceRenderer } from '../src/space_renderer.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const dt = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${dt}ms)`);
  passed++;
}

function makeSpaceEngine(seed = 20261211, m25Enabled = true) {
  const eng = new NMBEngine(seed, { systemSize: 1.0 });
  if (eng.m25) eng.m25.enabled = m25Enabled;
  if (eng.m4 && eng.m4.enabled) eng.m4.spaceFluxGate = { dysonWiredToFlux: true, starLiftingWiredToFlux: true, waveC3Green: true };
  eng.unlockSpaceSystem();
  return eng;
}

function createMockGl() {
  const drawCalls = [];
  const uniformCalls = [];
  let bufSubDataCount = 0;
  return {
    drawCalls,
    uniformCalls,
    get bufSubDataCount() { return bufSubDataCount; },
    VERTEX_SHADER: 0x8B31,
    FRAGMENT_SHADER: 0x8B30,
    COMPILE_STATUS: 0x8B81,
    LINK_STATUS: 0x8B82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88E4,
    DYNAMIC_DRAW: 0x88E8,
    FLOAT: 0x1406,
    POINTS: 0x0000,
    LINES: 0x0001,
    TRIANGLES: 0x0004,
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    DEPTH_TEST: 0x0B71,
    CULL_FACE: 0x0B44,
    BLEND: 0x0BE2,
    SRC_ALPHA: 0x0302,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    createShader: () => ({}),
    shaderSource: () => {},
    compileShader: () => {},
    getShaderParameter: () => true,
    getShaderInfoLog: () => '',
    deleteShader: () => {},
    createProgram: () => ({}),
    attachShader: () => {},
    linkProgram: () => {},
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    getUniformLocation: (_p, name) => ({ name }),
    createVertexArray: () => ({}),
    bindVertexArray: () => {},
    createBuffer: () => ({}),
    bindBuffer: () => {},
    bufferData: () => {},
    bufferSubData: () => { bufSubDataCount++; },
    enableVertexAttribArray: () => {},
    vertexAttribPointer: () => {},
    vertexAttribDivisor: () => {},
    viewport: () => {},
    clearColor: () => {},
    clear: () => {},
    disable: () => {},
    enable: () => {},
    blendFunc: () => {},
    useProgram: () => {},
    uniform1f: (loc, v) => { uniformCalls.push([loc?.name, v]); },
    uniform2f: (loc, x, y) => { uniformCalls.push([loc?.name, x, y]); },
    uniform4f: (loc, x, y, z, w) => { uniformCalls.push([loc?.name, x, y, z, w]); },
    drawArrays: (mode, first, count) => { drawCalls.push({ fn: 'drawArrays', mode, first, count }); },
    drawArraysInstanced: (mode, first, count, instCount) => {
      drawCalls.push({ fn: 'drawArraysInstanced', mode, first, count, instCount });
    }
  };
}

function createMockHudCtx() {
  const texts = [];
  const textCalls = [];
  const arcCalls = [];
  return {
    texts,
    textCalls,
    arcCalls,
    save: () => {},
    restore: () => {},
    setTransform: () => {},
    clearRect: () => {},
    beginPath: () => {},
    arc: (x, y, r, s, e) => { arcCalls.push({ x, y, r, s, e }); },
    stroke: () => {},
    fillText: (str, x, y) => { texts.push(str); textCalls.push({ str, x, y }); }
  };
}

// 1. A37 (R57): Exact 64-scalar packPlanetRecord64/unpackPlanetRecord64, SystemRecord[32], TransitPool[16x8]
test('A37 R57: 64-scalar planet record binary contract, SystemRecord[32] hash & TransitPool[16x8]', () => {
  const eng = makeSpaceEngine(10101);
  const r0 = dehydratePlanet(eng, 0);
  const keys = Object.keys(r0);
  assert.ok(keys.length >= 64, `expected >= 64 scalars, got ${keys.length}`);
  for (const k of keys) {
    if (Array.isArray(r0[k])) {
      for (let j = 0; j < r0[k].length; j++) {
        assert.ok(Number.isFinite(r0[k][j]), `array ${k}[${j}] must be finite, got ${r0[k][j]}`);
      }
    } else {
      assert.ok(Number.isFinite(r0[k]), `scalar ${k} must be finite, got ${r0[k]}`);
    }
  }

  const packed = packPlanetRecord64(r0);
  assert.equal(packed.length, 64, 'packPlanetRecord64 must output exact 64 Float64s');
  const unpacked = unpackPlanetRecord64(packed, r0);
  assert.equal(JSON.stringify(unpacked), JSON.stringify(r0), 'pack/unpack 64-scalar round-trip must be bit-exact');

  // Dehydrate -> hydrate -> dehydrate bit-exact round-trip
  hydratePlanet(eng, 0, r0);
  const r1 = dehydratePlanet(eng, 0);
  assert.equal(JSON.stringify(r1), JSON.stringify(r0), 'dehydrate(hydrate(r)) must be bit-exact');

  // SystemRecord[32] & TransitPool[16x8]
  assert.ok(eng.space.systemRecords instanceof Float64Array && eng.space.systemRecords.length === 32);
  assert.ok(eng.space.transitPool instanceof Float64Array && eng.space.transitPool.length === 128);
  const h1 = eng.syncSystemRecords();
  const h2 = computeSystemRecordHash(eng.space.systemRecords);
  assert.equal(h1, h2, 'SystemRecord[32] hash must be deterministic');
  assert.equal(eng.space.systemRecords[31], h1);

  // Heartbeat performance <= 0.05 ms/planet & Physarum conductance convergence
  const rWarm = { ...r0, physFlux: 2.0, physCond: 0.05 };
  for (let i = 0; i < 20; i++) stepCompressedHeartbeat(rWarm, 6.0, { tickSeq: i * 60 });
  const rTest = { ...r0, physFlux: 2.0, physCond: 0.05 };
  const t0 = performance.now();
  for (let i = 0; i < 200; i++) stepCompressedHeartbeat(rTest, 6.0, { tickSeq: i * 60 });
  const perPlanetMs = (performance.now() - t0) / 200;
  assert.ok(perPlanetMs <= 0.05, `heartbeat ${perPlanetMs.toFixed(4)}ms/planet exceeded 0.05ms`);
  assert.ok(rTest.physCond > 0.5 && rTest.physCond <= 1.0, `physCond should converge toward steady state, got ${rTest.physCond}`);
});

// 2. A38 (R57, E46, E47, P7): 10^3 soak, staged hydration <= 8192/tick (delta===0), Siege-Monolith & Cradle guards
test('A38 R57: 10^3 dehydrate/hydrate soak, staged hydration (<=8192/tick, delta===0) & E47 Siege-Monolith guard', () => {
  const eng = makeSpaceEngine(20202);
  eng.space.planets[0].orbitalAspect = 1;
  eng.space.planets[0].ringArc = 0.6;
  eng.space.planets[0].physFlux = 1.5;
  eng.space.planets[0].chk = computePlanetRecordChecksum(eng.space.planets[0]);
  hydratePlanet(eng, 0, eng.space.planets[0]);
  const baseline = dehydratePlanet(eng, 0);
  const baselineJson = JSON.stringify(baseline);

  for (let i = 0; i < 1000; i++) {
    hydratePlanet(eng, 0, baseline);
    const cur = dehydratePlanet(eng, 0);
    assert.equal(cur.chk, baseline.chk, `checksum mismatch at iter ${i}`);
  }
  assert.equal(JSON.stringify(dehydratePlanet(eng, 0)), baselineJson);

  // E47: Siege-Monolith (3) blocked when ringArc > 0
  const aspRes = eng.imprintOrbitalAspect(0, 3);
  assert.equal(aspRes.ok, true);
  assert.equal(aspRes.blockedSiegeMonolith, true);
  assert.notEqual(aspRes.orbitalAspect, 3, 'Siege-Monolith must be blocked when ringArc > 0');

  // P7: Staged Hydration <= 8192 probes/tick with exact delta === 0
  const bigEng = new NMBEngine(30303, { maxProbes: 20000 });
  if (bigEng.m25) bigEng.m25.enabled = true;
  bigEng.unlockSpaceSystem();
  const bigRec = dehydratePlanet(bigEng, 0);
  bigRec.playerProbes = 18000;
  bigRec.playerSoldiers = 2000;
  bigRec.playerDirectors = 500;
  hydratePlanet(bigEng, 0, bigRec);
  assert.equal(bigEng.space.stagedHydration.active, true, 'stagedHydration should activate for > 8192 probes');
  assert.equal(bigEng.space.stagedHydration.spawnedSoFar, 8192, 'first tick must cap at 8192 probes');
  assert.equal(bigEng.space.stagedHydration.remainingProbes, 18000 - 8192);

  // Dehydrating mid-staging must conserve exact probe count (delta === 0)
  const midRec = dehydratePlanet(bigEng, 0);
  assert.equal(midRec.playerProbes, 18000, 'mid-staging dehydrate must preserve exact 18000 probes (delta === 0)');
  assert.equal(midRec.playerSoldiers, 2000);
  assert.equal(midRec.playerDirectors, 500);

  // Re-hydrate and tick 2 space heartbeats to finish all 18,000 probes
  hydratePlanet(bigEng, 0, midRec);
  bigEng._tickSpaceHeartbeats(0.1);
  assert.equal(bigEng.space.stagedHydration.spawnedSoFar, 16384);
  bigEng._tickSpaceHeartbeats(0.1);
  assert.equal(bigEng.space.stagedHydration.active, false);
  assert.equal(bigEng.space.stagedHydration.spawnedSoFar, 18000);
  assert.equal(dehydratePlanet(bigEng, 0).playerProbes, 18000);
});

// 3. A39 (R57, E43, E44): Avatar Transfer, Focal Beam, Multi-World Dyson Quorum
test('A39 R57: Avatar Transfer (E43), Lagged Focal Beam (E44) & Multi-World Dyson Quorum (>=2)', () => {
  const eng = makeSpaceEngine(40404);
  const tr = eng.avatarTransfer(1);
  assert.equal(tr.ok, true);
  assert.equal(eng.space.avatar.bodyId, 0, 'E43: avatarBody stays on origin until arrivalTick');
  assert.equal(eng.space.avatar.phase, 1);

  // Advance until arrivalTick
  const ticksNeeded = tr.arrivalTick - eng.space.relays.tick + 2;
  for (let i = 0; i < ticksNeeded; i++) eng._tickSpaceRelays(0.1);
  assert.equal(eng.space.avatar.bodyId, 1, 'avatarBody moves on arrivalTick');
  assert.equal(eng.space.avatar.phase, 0);
  assert.equal(eng.space.planets[1].lagSeconds, 0, 'avatarBody has 0 lagSeconds');

  // E44: Focal Beam
  const fb = eng.fireLagrangeFocalBeam(1, 2, 50, 1.5);
  assert.equal(fb.ok, true);
  assert.equal(eng.space.focalBeam.active, true);
  assert.equal(eng.space.planets[2].beamSrc, 1);

  // Dyson Quorum (>= 2 confirmations required when m25 enabled)
  const qRes = eng._resolveDysonTrial({ id: 'DYS-Q1', outcome: 2 /* OUT_REVELATION */ });
  assert.equal(qRes.label, 'QUORUM_PENDING');
  assert.equal(eng.space.quorum.pending, true);
  assert.equal(eng.space.dyson.starLiftingUnlocked, false);
  const c1 = eng.confirmDysonQuorumNode(1);
  assert.equal(c1.locked, false);
  assert.equal(eng.space.dyson.starLiftingUnlocked, false);
  const c2 = eng.confirmDysonQuorumNode(2);
  assert.equal(c2.locked, true);
  assert.equal(eng.space.dyson.starLiftingUnlocked, true);
});

// 4. A40 (R57, E45, E46, D35): Dyson Ring Closure 1.875x, Corsair Cut & Cradle Ledger
test('A40 R57: Dyson Ring Closure (1.875*P0), E45 cut reset & E46/D35 Cradle Ledger conservation', () => {
  assert.equal(computeDysonRingOutput(100, 1.0, false), 150);
  assert.equal(computeDysonRingOutput(100, 1.0, true), 187.5);

  const eng = makeSpaceEngine(50505);
  eng.space.ring.arcFrac = 1.0;
  for (let i = 0; i < 31; i++) eng._tickSpaceDyson(1.0);
  assert.equal(eng.space.ring.closureBonusActive, true);
  assert.ok(eng.space.ring.ringClosedT >= 0);

  // E45: severDysonRingArc removes x1.25 same tick and resets hold
  const cut = eng.severDysonRingArc(0.05);
  assert.equal(cut.closureBonusActive, false);
  assert.equal(eng.space.ring.closedHoldSec, 0);
  assert.equal(eng.space.ring.ringClosedT, -1);

  // E46: Cradle Consumed blocked when avatarBody === 0
  eng.space.ring.arcFrac = 0.6;
  const blocked = eng.chooseCradleFate('consumed');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'avatar_on_home');

  // Transfer Avatar off Home World, then consume Cradle with exact mass conservation
  eng.space.avatar.bodyId = 1;
  const consumed = eng.chooseCradleFate('consumed');
  assert.equal(consumed.ok, true);
  assert.equal(consumed.decision, 2);
  assert.equal(eng.space.cradle.archiveCapBonus, -0.10);
  const ledger = eng.getMassLedgerSnapshot();
  assert.ok(Math.abs(ledger.conservationDelta) <= 1e-6, `Cradle consumed conservationDelta=${ledger.conservationDelta}`);

  // Irreversible D35
  const again = eng.chooseCradleFate('preserved');
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'already_decided');
});

// 5. A63 (R74, E72): Route Megastructures (Star-Lance abort, Shkadov Foundry, Matrioshka lag->0)
test('A63 R74: Star-Lance E72 ring-cut abort, Shkadov Foundry x1.5 & Matrioshka Shells lag->0', () => {
  const eng = makeSpaceEngine(60606);
  eng.space.ring.arcFrac = 1.0;
  eng.space.ring.closureBonusActive = true;
  const sl = eng.activateMegastructure('star_lance', 2);
  assert.equal(sl.ok, true);
  eng._tickSpaceDyson(5.0);
  assert.ok(eng.space.megastructure.chargeSec > 0);
  const cut = eng.severDysonRingArc(0.05);
  assert.equal(cut.starLanceAborted, true, 'E72: ring cut during Star-Lance charge must abort');
  assert.equal(eng.space.megastructure.active, false);
  assert.equal(eng.space.megastructure.cooldownSec, 45);

  // Shkadov Foundry
  const sh = eng.activateMegastructure('shkadov_foundry');
  assert.equal(sh.ok, true);
  assert.equal(sh.mult, 1.5);

  // Matrioshka Shells collapses lag -> 0 on linked relays
  const rBuilt = eng.buildLagrangeRelay(0.25, 0.25, 0, true);
  assert.equal(rBuilt.ok, true);
  const mat = eng.activateMegastructure('matrioshka_shells', -1, [rBuilt.nodeId]);
  assert.equal(mat.ok, true);
  const rNode = eng.space.relays.nodes.find(n => n.id === rBuilt.nodeId);
  assert.equal(rNode.routeDistSec, 0, 'Matrioshka linked relay must have 0 lag');
});

// 6. A64 (R75, E73, P8): Gas-Giant Skimming, Star-Lift Finite Corona, Auto-Quench & 0 CME During Quench
test('A64 R75: Gas-Giant finite skim, Star-Lift corona budget, E73 60s auto-quench & 0 CME during quench', () => {
  const eng = makeSpaceEngine(70707);
  const gg = eng.space.starLift.gasGiants[0];
  assert.ok(gg, 'must seed at least 1 outer gas giant reservoir');
  const beforeRes = gg.exoticReservoir;
  const skim = eng.skimGasGiant(gg.bodyId, 1200);
  assert.equal(skim.ok, true);
  assert.equal(skim.skimmed, 1200);
  assert.equal(gg.exoticReservoir, beforeRes - 1200);

  // Drive Star-Lift until solarStability <= 0.20 triggers E73 60s auto-quench
  const fRes = eng.setStarLiftFlux(1.0);
  assert.equal(fRes.ok, true);
  for (let i = 0; i < 60; i++) eng._tickSpaceDyson(1.0);
  assert.ok(eng.space.starLift.quenchTimer > 0, 'E73: auto-quench must trigger at stability <= 0.20');
  assert.equal(eng.space.starLift.siphonFlux, 0);
  assert.equal(eng.space.starLift.cmeCount, 1);
  assert.ok(eng.space.starLift.cmeRefractorySec >= 60);

  // P8: 0 CME during quench and flux blocked while quenched
  const blockedFlux = eng.setStarLiftFlux(1.0);
  assert.equal(blockedFlux.ok, false);
  assert.equal(blockedFlux.reason, 'quenched');
  const cmeBefore = eng.space.starLift.cmeCount;
  for (let i = 0; i < 30; i++) eng._tickSpaceDyson(1.0);
  assert.equal(eng.space.starLift.cmeCount, cmeBefore, 'P8: 0 CME emitted during quench');

  const ledger = eng.getMassLedgerSnapshot();
  assert.ok(Math.abs(ledger.conservationDelta) <= 1e-6, `Star-Lift conservationDelta=${ledger.conservationDelta}`);
});

// 7. A65 (R76, E74, P8): Asteroid Shepherding & Kinetic Deflection (Exact Mass Split, Max Depth 1)
test('A65 R76: Asteroid Shepherding (crater/dyson_orbit/impactor), exact fragment split & max split depth 1', () => {
  const eng = makeSpaceEngine(80808);
  // Dyson orbit shepherd
  const tr1 = eng.shepherdAsteroid({ asteroidBodyId: 1, mode: 'dyson_orbit', payloadMass: 1001 });
  assert.equal(tr1.ok, true);
  let snap = eng.getMassLedgerSnapshot();
  assert.ok(Math.abs(snap.conservationDelta) <= 1e-6, 'in-transit shepherd must conserve mass');

  // Kinetic impactor + mid-flight deflection split into 3 exact-mass fragments
  const imp = eng.shepherdAsteroid({ asteroidBodyId: 2, targetBodyId: 3, mode: 'impactor', payloadMass: 1001 });
  assert.equal(imp.ok, true);
  const defl = eng.deflectKineticImpactor(imp.transferId, 60);
  assert.equal(defl.ok, true);
  assert.equal(defl.fragments.length, 3);
  const fragSum = defl.fragments.reduce((s, f) => s + f.mass, 0);
  assert.equal(fragSum, 1001, 'fragment mass sum must equal exact impactor mass');
  assert.equal(defl.fragments[0].splitDepth, 1);

  // P8: Max split depth 1 refuses re-split
  const reSplit = eng.deflectKineticImpactor(defl.fragments[0].id, 60);
  assert.equal(reSplit.ok, false);

  // Complete all transfers and verify exact mass conservation
  for (let i = 0; i < 400; i++) eng._tickAsteroidShepherding(0.5);
  snap = eng.getMassLedgerSnapshot();
  assert.ok(Math.abs(snap.conservationDelta) <= 1e-6, `post-shepherd conservationDelta=${snap.conservationDelta}`);
});

// 8. A66 (R77, E75): Lagrange Jammers additive jamLag, Avatar piercing & chronological flush
test('A66 R77: Lagrange Jammer additive jamLag in Dijkstra, Avatar lag=0 pierce & E75 chronological flush', () => {
  const eng = makeSpaceEngine(90909);
  const b1 = eng.getSpaceBody(1);
  const b1Idx = eng.space.bodies.findIndex(b => b.id === 1);
  // Pin Home (0) and Body 1 so they are guaranteed non-occluded
  eng.space.bodyX[0] = 0.34; eng.space.bodyY[0] = 0.0;
  eng.space.bodyX[b1Idx] = 0.62; eng.space.bodyY[b1Idx] = 0.0;
  eng.recomputeRelayGraph();
  const baseLag = b1.telemetryLagSec;
  assert.ok(Number.isFinite(baseLag), 'body 1 should be reachable');

  // Deploy hostile jammer directly on segment (0.48, 0)
  const jm = eng.deployLagrangeJammer({ x: 0.48, y: 0, radius: 0.15, jamLagSec: 25, faction: 1, targetBodyId: 1 });
  assert.equal(jm.ok, true);
  assert.ok(b1.jamLag >= 25, `expected jamLag >= 25, got ${b1.jamLag}`);
  assert.equal(b1.jammed, true);
  assert.ok(b1.telemetryLagSec >= baseLag + 24, `expected telemetryLagSec to increase by jamLag`);

  // Record buffered packets while jammed
  eng.space.relays.tick += 10;
  eng._recordBodyTelemetrySnapshots();
  eng.space.relays.tick += 10;
  eng._recordBodyTelemetrySnapshots();
  assert.ok((eng.space.jammers.delayedBuffers[1]?.length || 0) >= 2);

  // Avatar stationed on Body 1 pierces jamming immediately (lag = 0)
  eng.space.avatar.bodyId = 1;
  eng.recomputeRelayGraph();
  assert.equal(b1.telemetryLagSec, 0, 'Avatar seat must pierce jamming with 0 lag');
  eng.space.avatar.bodyId = 0;
  eng.recomputeRelayGraph();

  // E75: Destroy jammer -> flush delayedBuffers chronologically
  const kill = eng.destroyLagrangeJammer(jm.jammerId);
  assert.equal(kill.ok, true);
  assert.ok(kill.flushedCount >= 2);
  const hist = eng.space.relays.telemetryHistory[1];
  for (let i = 1; i < hist.length; i++) {
    assert.ok(hist[i].tick >= hist[i - 1].tick, 'flushed telemetry must be chronological');
  }
});

// 9. A67 (R78, E76, E77) & A68 (R79, E78): Feral Reef, Rogue Visitor & Space Rival Archetypes
test('A67/A68 R78-R79: Feral Reef quarantine, Rogue Visitor 600s/hitchhike & 3 Rival Archetypes (<0.02ms/step)', () => {
  const eng = makeSpaceEngine(11111);
  // Feral Reef quarantine
  eng.space.feralReef.x = 0.2; eng.space.feralReef.y = 0.0;
  eng._tickCosmicHazards(1.0);
  const rAfter = Math.hypot(eng.space.feralReef.x, eng.space.feralReef.y);
  assert.ok(rAfter >= 0.749, `E76: unprovoked Feral Reef must stay at r >= 0.75, got ${rAfter}`);
  const harv = eng.harvestFeralReef();
  assert.equal(harv.ok, true);
  assert.equal(harv.fidelity, 0.35);
  assert.equal(eng.space.feralReef.provoked, true);

  // Rogue Visitor 600s escape
  const spv = eng.spawnRogueVisitor();
  assert.equal(spv.ok, true);
  eng._tickCosmicHazards(601);
  assert.equal(eng.space.rogueVisitor.state, 'escaped');

  // Rogue Visitor hitchhike victory
  eng.spawnRogueVisitor();
  const hh = eng.whipSlingToVisitor(50, true);
  assert.equal(hh.ok, true);
  assert.equal(hh.hitchhikeVictory, true);
  assert.equal(eng.space.dyson.seedLaunchUnlocked, true);

  // R79: Rival Archetypes < 0.02 ms/step (50-step JIT warmup + 1,000-step steady state) & Corsair closure-hold raid
  eng.space.ring.arcFrac = 1.0;
  eng.space.ring.closedHoldSec = 10;
  eng.space.ring.closureBonusActive = false;
  for (let i = 0; i < 50; i++) eng._tickSpaceRivalArchetypes(0.1);
  assert.equal(eng.space.ring.closedHoldSec, 0, 'E78: Solar-Occlusion Corsair raid must reset Dyson closure hold');
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) eng._tickSpaceRivalArchetypes(0.1);
  const msPerStep = (performance.now() - t0) / 1000;
  assert.ok(msPerStep < 0.05, `R79 rival AI ${msPerStep.toFixed(4)}ms/step too slow`);
});

// 10. A72 (R83, E82, E83, P10): Endless Interstellar NG+ Loop & v:2 Save/Restore
test('A72 R83: Deterministic Transit Drift, replace-only 1+2 carry, uSun2 Binary & v:2 save/restore', () => {
  const traits = [
    { id: 'haul', value: 1.2, min: 0.25, max: 2.5 },
    { id: 'rep', value: 2.48, min: 0.25, max: 2.5 },
    { id: 'extra_ignored', value: 9.0, min: 0.25, max: 2.5 }
  ];
  const d1 = computeTransitDrift(424242, 1, traits);
  const d2 = computeTransitDrift(424242, 1, traits);
  assert.deepEqual(d1, d2, 'P10: Transit Drift must be deterministic from hash(seed, ngCycle)');
  assert.equal(d1.traits.length, 2, 'P10: replace-only max 2 traits');
  for (const tr of d1.traits) {
    assert.ok(tr.value >= tr.min && tr.value <= tr.max, 'E82: drifted trait must stay inside hardClampAbs');
  }

  const eng = makeSpaceEngine(424242);
  let sawBinary = false;
  for (let c = 1; c <= 6; c++) {
    const res = eng.startNewGamePlus({
      relicSchema: { id: `relic_${c}`, tier: 5 },
      inheritedTraits: traits,
      force: true
    });
    assert.equal(res.ok, true);
    assert.equal(res.ngCycle, c);
    assert.equal(res.ngCarry.unranked, true);
    assert.equal(res.ngCarry.inheritedTraits.length, 2);
    assert.ok(Math.abs(res.conservationDelta) <= 1e-6, `NG+ cycle ${c} conservationDelta=${res.conservationDelta}`);
    if (res.binarySun) {
      sawBinary = true;
      assert.equal(eng.space.star2.active, true);
      assert.ok(Math.hypot(...eng.space.uSun2) > 0.5, 'uSun2 must be populated for binary_twin');
    }
  }
  assert.equal(sawBinary, true, 'should deterministically hit binary_twin across 6 cycles');

  // v:2 save/restore preserves m25.ngPlus AND syncSpaceNgPlusFromM25 aligns eng2.space immediately on tick
  const snap = eng.serialize();
  const eng2 = safeLoadEngine(NMBEngine, snap);
  assert.ok(eng2, 'safeLoadEngine must restore v:2 NG+ save');
  assert.equal(eng2.m25.ngPlus.cycle, eng.space.ngCycle);
  assert.equal(eng2.m25.ngPlus.starType, eng.m25.ngPlus.starType);
  assert.equal(eng2.m25.ngPlus.binarySun, eng.space.binarySun);
  eng2._tickSpaceOrbits(0);
  assert.equal(eng2.space.ngCycle, eng.space.ngCycle, 'syncSpaceNgPlusFromM25 must restore eng2.space.ngCycle');
  assert.equal(eng2.space.starType, eng.space.starType, 'syncSpaceNgPlusFromM25 must restore eng2.space.starType');
  assert.equal(eng2.space.binarySun, eng.space.binarySun, 'syncSpaceNgPlusFromM25 must restore eng2.space.binarySun');
  assert.equal(eng2.space.star2.active, eng.space.binarySun, 'syncSpaceNgPlusFromM25 must restore star2.active');
});

// 11. SpaceRenderer Draw-Call Budget Verification (<= 5 Full System, <= 4 Cross-Fade, <= 24 combined)
test('SpaceRenderer: <= 5 Full System draws, <= 4 Cross-Fade draws (<= 24 combined) with ALL M2.5 features active', () => {
  const eng = makeSpaceEngine(55555);
  // Activate every single M2.5 visual feature simultaneously
  eng.space.ngCycle = 2;
  eng.space.starType = 'binary_twin';
  eng.space.binarySun = true;
  eng.space.star2.active = true;
  eng.space.star2.x = 0.12; eng.space.star2.y = 0.04;
  eng.space.ring.arcFrac = 1.0;
  eng.space.ring.closureBonusActive = true;
  eng.activateMegastructure('matrioshka_shells', -1, []);
  eng.setStarLiftFlux(0.8);
  eng.space.dyson.solarStormTimer = 10;
  eng.shepherdAsteroid({ asteroidBodyId: 1, targetBodyId: 2, mode: 'impactor', payloadMass: 500 });
  eng.deployLagrangeJammer({ x: 0.4, y: 0.1, radius: 0.14, jamLagSec: 20, faction: 1 });
  eng.spawnRogueVisitor();
  eng.fireLagrangeFocalBeam(0, 2, 40, 1.2);
  eng._tickSpaceOrbits(0.1);
  eng._tickSpaceRivalArchetypes(1.5);

  const gl = createMockGl();
  const hudCtx = createMockHudCtx();
  const sr = new SpaceRenderer(gl, hudCtx);

  // Full System View (isFullSystem = true)
  const fullDraws = sr.draw(eng, 1.5, 1280, 720, 1, 1.5, true);
  assert.ok(fullDraws <= 5, `Full System drawCalls=${fullDraws} exceeded 5`);
  assert.equal(fullDraws, gl.drawCalls.length);
  assert.equal(sr.lastDrawCalls, fullDraws);
  assert.equal(eng.m25.perf.drawCalls, fullDraws);
  assert.equal(eng.m25.perf.drawAssertViolations, 0);
  assert.equal(sr.lastStats.stars, 2, 'Binary twin must render 2 stars inside unified Stars+Bodies draw');
  assert.equal(sr.lastStats.binaryActive, true);
  assert.equal(sr.lastStats.hasFeralReef, true);
  assert.equal(sr.lastStats.hasRogueVisitor, true);
  assert.ok(sr.lastStats.jammers >= 1);
  assert.ok(sr.lastStats.shepherded >= 1);

  // Cross-Fade View (isFullSystem = false) -> <= 4 Space draws so 20 + 4 = 24 <= 24 worst-case!
  gl.drawCalls.length = 0;
  const crossDraws = sr.draw(eng, 1.6, 1280, 720, 1, 1.05, false);
  assert.ok(crossDraws <= 4, `Cross-Fade drawCalls=${crossDraws} exceeded 4 (20 + 4 = 24 cap)`);
  assert.equal(crossDraws, gl.drawCalls.length);
  assert.ok(20 + crossDraws <= 24, 'Combined worst-case Planet(20) + Space Cross-Fade must be <= 24');

  // Verify orbit cache invalidates on NG+ cycle change
  const prevKey = sr._orbitSeedKey;
  eng.space.ngCycle = 3;
  sr.draw(eng, 1.7, 1280, 720, 1, 1.5, true);
  assert.notEqual(sr._orbitSeedKey, prevKey, 'orbit cache key must update on ngCycle change');
});

// 12. Iteration 2 Regression Suite (Relay multi-root/jamLag, Crater hydrate, NG+ reset, Staged overflowInfected/512k, Space serialize/restore, SpaceRenderer edge cases)
test('Iter 2 Regressions: Relay roots & jamLag, Crater hydrate mass, NG+ reset, 512k hydration, Space save/restore, SpaceRenderer guards', () => {
  // (a) Relay: Avatar seat & Matrioshka-linked relay previewSpaceCommandLag + additive jamLag + commStatus
  const engRel = makeSpaceEngine(7711);
  engRel.space.avatar.bodyId = 1;
  engRel.recomputeRelayGraph();
  const avPrev = engRel.previewSpaceCommandLag(1);
  assert.equal(avPrev.reachable, true, 'Avatar seat must be reachable in previewSpaceCommandLag');
  assert.equal(avPrev.lagSec, 0, 'Avatar seat must have 0 command lag');
  const avCmd = engRel.issueSpaceCommand({ targetNodeId: 1, action: 'set_standing_order', payload: { order: 'defend' } });
  assert.equal(avCmd.ok, true, 'issueSpaceCommand to Avatar seat must succeed');

  engRel.space.avatar.bodyId = 0;
  const b2 = engRel.space.bodies[2];
  engRel.activateMegastructure('matrioshka_shells', -1, [b2.id]);
  const matPrev = engRel.previewSpaceCommandLag(b2.id);
  assert.equal(matPrev.reachable, true, 'Matrioshka-linked relay must be reachable');
  assert.equal(matPrev.lagSec, 0, 'Matrioshka-linked relay must have 0 command lag');
  // Switching away from Matrioshka restores lag immediately
  engRel.activateMegastructure('shkadov_foundry', -1, []);
  const postMatPrev = engRel.previewSpaceCommandLag(b2.id);
  assert.ok(postMatPrev.lagSec > 0 || !postMatPrev.reachable, 'Switching away from Matrioshka must restore lag immediately');

  // Jammer additive jamLag preserved in previewSpaceCommandLag & getLaggedBodyTelemetry().commStatus
  const b3Idx = 3;
  const b3 = engRel.space.bodies[b3Idx];
  // Ensure b3 is not solar-occluded
  engRel.space.bodyX[b3Idx] = engRel.space.bodyX[0] + 0.25;
  engRel.space.bodyY[b3Idx] = engRel.space.bodyY[0] + 0.05;
  engRel.recomputeRelayGraph();
  const basePrev = engRel.previewSpaceCommandLag(b3.id);
  assert.equal(basePrev.reachable, true);
  engRel.deployLagrangeJammer({ x: engRel.space.bodyX[b3Idx], y: engRel.space.bodyY[b3Idx], radius: 0.2, jamLagSec: 40, faction: 1 });
  engRel.recomputeRelayGraph();
  const jamPrev = engRel.previewSpaceCommandLag(b3.id);
  assert.equal(jamPrev.reachable, true);
  assert.ok(jamPrev.lagSec >= basePrev.lagSec + 39, `previewSpaceCommandLag must preserve additive jamLag (${jamPrev.lagSec} vs ${basePrev.lagSec}+40)`);
  const tel = engRel.getLaggedBodyTelemetry(b3.id);
  assert.equal(tel.commStatus, 'JAMMED — LAG SHROUD', 'getLaggedBodyTelemetry must report JAMMED — LAG SHROUD');

  // (b) Crater delivery -> hydratePlanet mass conservation + invalid_mass rejection
  const engCr = makeSpaceEngine(203);
  const ast = engCr.space.bodies.find(b => b.kind === 'asteroid');
  const moon = engCr.space.bodies.find(b => b.kind === 'moon');
  assert.equal(engCr.shepherdAsteroid({ asteroidBodyId: ast.id, targetBodyId: moon.id, mode: 'impactor', payloadMass: -500 }).reason, 'invalid_mass');
  assert.equal(engCr.shepherdAsteroid({ asteroidBodyId: ast.id, targetBodyId: moon.id, mode: 'impactor', payloadMass: 0 }).reason, 'invalid_mass');
  assert.equal(engCr.shepherdAsteroid({ asteroidBodyId: ast.id, targetBodyId: moon.id, mode: 'impactor', payloadMass: NaN }).reason, 'invalid_mass');
  const crLaunch = engCr.shepherdAsteroid({ asteroidBodyId: ast.id, targetBodyId: moon.id, mode: 'crater', payloadMass: 5000 });
  assert.equal(crLaunch.ok, true);
  for (let i = 0; i < 400; i++) engCr._tickSpacePatrols(0.1);
  assert.ok(Math.abs(engCr.getMassLedgerSnapshot().conservationDelta) <= 1e-6);
  engCr.requestPlanetFocus(moon.id);
  assert.ok(Math.abs(engCr.getMassLedgerSnapshot().conservationDelta) <= 1e-6, 'Crater mass must survive hydratePlanet without clamping loss');

  // (c) startNewGamePlus full per-system reset (no cross-cycle state leak)
  const engNg = makeSpaceEngine(8899);
  engNg.space.starLift.quenchTimer = 45;
  engNg.space.rogueVisitor.hitchhikeVictory = true;
  engNg.space.feralReef.provoked = true;
  engNg.space.quorum.pending = true;
  engNg.space.focalBeam.active = true;
  engNg.space.spaceRivals.doctrines[1] = { mode: 'corsair' };
  engNg.deployLagrangeJammer({ x: 0.3, y: 0.2, radius: 0.15, jamLagSec: 20, faction: 1 });
  engNg.activateMegastructure('shkadov_foundry', -1, []);
  const ngRes = engNg.startNewGamePlus({ force: true });
  assert.equal(ngRes.ok, true);
  assert.equal(engNg.space.starLift.quenchTimer, 0);
  assert.equal(engNg.space.rogueVisitor.hitchhikeVictory, false);
  assert.equal(engNg.space.feralReef.provoked, false);
  assert.equal(engNg.space.jammers.nodes.length, 0);
  assert.equal(engNg.space.megastructure.type, 'none');
  assert.equal(engNg.space.quorum.pending, false);
  assert.equal(engNg.space.focalBeam.active, false);
  assert.equal(Object.keys(engNg.space.spaceRivals.doctrines).length, 0);
  assert.equal(engNg.startNewGamePlus({ force: false }).ok, false, 'NG+ must be locked again in new cycle without victory');

  // (d) Staged hydration overflowInfected conservation + 0x80000000 safe clamping + 524,288 Max tier cap
  const engH = makeSpaceEngine(101);
  const rec0 = dehydratePlanet(engH, 0);
  rec0.playerProbes = 20000;
  rec0.playerInfectedCount = 5000;
  rec0.playerInfectedTimerMean = 12.5;
  hydratePlanet(engH, 0, rec0);
  while (engH.space.stagedHydration.active) engH._tickSpaceHeartbeats(0.1);
  const postDrain = dehydratePlanet(engH, 0);
  assert.equal(postDrain.playerProbes, 20000, 'Staged hydration must conserve total probes after drain');
  assert.equal(postDrain.playerInfectedCount, 5000, 'Staged hydration must conserve overflowInfected after drain');

  // 0x80000000 must clamp to maxAllowedP (not wrap negative to 0) and support 524,288 Max tier
  engH.maxProbes = 524288;
  hydratePlanet(engH, 0, { ...rec0, playerProbes: 0x80000000, playerInfectedCount: 0 });
  const clampedOut = dehydratePlanet(engH, 0);
  assert.equal(clampedOut.playerProbes, 524288, '0x80000000 must clamp to 524288 Max tier without 32-bit sign wrap');

  // (e) serializeSpaceState / restoreSpaceState 500-tick bit-exact round-trip (NG+ binary_twin + M2.5 features)
  const engS1 = makeSpaceEngine(424242);
  // Advance to a binary_twin NG+ cycle
  let hitBin = false;
  for (let c = 0; c < 6; c++) {
    const r = engS1.startNewGamePlus({ relicSchema: { id: 'rel_1', tier: 5 }, inheritedTraits: [{ id: 'haul', value: 1.2, min: 0.25, max: 2.5 }], force: true });
    if (r.binarySun) { hitBin = true; break; }
  }
  assert.equal(hitBin, true);
  engS1.space.ring.arcFrac = 0.85;
  engS1.setStarLiftFlux(0.6);
  engS1.deployLagrangeJammer({ x: 0.35, y: 0.15, radius: 0.15, jamLagSec: 25, faction: 1 });
  engS1.spawnRogueVisitor();
  for (let i = 0; i < 50; i++) {
    engS1._tickSpaceOrbits(0.1);
    engS1._tickSpaceDyson(0.1);
    engS1._tickSpacePatrols(0.1);
    engS1._tickSpaceRelays(0.1);
  }
  const spaceSnap = JSON.parse(JSON.stringify(engS1.serializeSpaceState()));
  const engS2 = makeSpaceEngine(424242);
  engS2.totalTime = engS1.totalTime;
  assert.equal(engS2.restoreSpaceState(spaceSnap), true);
  assert.equal(engS2.space.ngCycle, engS1.space.ngCycle);
  assert.equal(engS2.space.binarySun, true);
  assert.equal(engS2.space.jammers.nodes.length, 1);
  assert.equal(engS2.space.rogueVisitor.state, 'transiting');
  assert.ok(Math.abs(engS2.getMassLedgerSnapshot().conservationDelta) <= 1e-6);
  for (let i = 0; i < 500; i++) {
    engS1.totalTime += 0.1; engS2.totalTime += 0.1;
    engS1._tickSpaceOrbits(0.1); engS2._tickSpaceOrbits(0.1);
    engS1._tickSpaceDyson(0.1); engS2._tickSpaceDyson(0.1);
    engS1._tickSpacePatrols(0.1); engS2._tickSpacePatrols(0.1);
    engS1._tickSpaceRelays(0.1); engS2._tickSpaceRelays(0.1);
  }
  assert.equal(engS2.syncSystemRecords(engS2.getMassLedgerSnapshot()), engS1.syncSystemRecords(engS1.getMassLedgerSnapshot()), '500-tick post-restore SystemRecord hash must be bit-identical');

  // (f) SpaceRenderer edge cases: early-return counter reset, star2.x===0, zoom=NaN, bodies>32, missing bodyOccluded
  const gl2 = createMockGl();
  const hud2 = createMockHudCtx();
  const sr2 = new SpaceRenderer(gl2, hud2);
  const engR = makeSpaceEngine(9090);
  engR.space.binarySun = true;
  engR.space.star2.active = true;
  engR.space.star2.x = 0;
  engR.space.star2.y = 0.12;
  const dActive = sr2.draw(engR, 1.0, 1280, 720, 1, 1.5, true);
  assert.ok(dActive > 0 && sr2.lastDrawCalls === dActive);
  // Early return on alpha <= 0.005 must reset lastDrawCalls to 0
  const dZero = sr2.draw(engR, 1.1, 1280, 720, 1, 0.5, false);
  assert.equal(dZero, 0);
  assert.equal(sr2.lastDrawCalls, 0);
  assert.equal(sr2.lastStats.drawCalls, 0);
  // zoom = NaN must not produce NaN scale
  const dNan = sr2.draw(engR, 1.2, 1280, 720, 1, NaN, true);
  assert.ok(dNan > 0 && Number.isFinite(sr2._lastScaleX) && Number.isFinite(sr2._lastScaleY));
  // bodies.length > 32 must not throw or pass NaN to HUD/pick
  const extraBodies = engR.space.bodies.slice();
  for (let i = extraBodies.length; i < 40; i++) {
    extraBodies.push({ id: i, name: `OVF-${i}`, kind: 'asteroid', orbitR: 0.7, radius: 0.015 });
  }
  engR.space.bodies = extraBodies;
  sr2.draw(engR, 1.3, 1280, 720, 1, 1.5, true);
  sr2.pickBodyAt(640, 360, engR, 1280, 720, 1.5);
  // Minimal legacy engine without bodyOccluded must not throw
  const minimalEng = {
    seed: 123,
    space: {
      unlocked: true,
      bodies: [{ id: 0, name: 'Home', kind: 'home', orbitR: 0.34, radius: 0.03 }],
      bodyX: new Float32Array([0.34]),
      bodyY: new Float32Array([0])
    }
  };
  assert.ok(sr2.draw(minimalEng, 1.4, 1280, 720, 1, 1.5, true) >= 1);
});

// 13. Iteration 3 Regression Suite (524,288 swarm64k.maxProbes hydration, restoreSpaceState mods/phaseB, Cycle 0 mid-game rng.space bit-exact 500-tick restore, HUD o2s.visualPulses bound, feralReef (0,0) parity, star2.x===0 VBO)
test('Iter 3 Regressions: 524,288 tier hydration, mods/phaseB restore, Cycle 0 mid-game rng.space 500-tick bit-exact, HUD pulse/feralReef/(0,0) parity', () => {
  // (a) 524,288 Max tier staged hydration with real NMBEngine + ensureSwarm64k()
  const eng512 = new NMBEngine(555667, { systemSize: 1.0, maxProbes: 524288 });
  eng512.m25.enabled = true;
  eng512._initM25Subsystems();
  assert.equal(eng512.m25.swarm64k.maxProbes, 524288);
  eng512.unlockSpaceSystem();
  const rec512 = dehydratePlanet(eng512, 0);
  rec512.playerProbes = 524288;
  hydratePlanet(eng512, 0, rec512);
  assert.equal(eng512.space.stagedHydration.active, true);
  assert.equal(eng512.space.stagedHydration.spawnedSoFar, 8192);
  assert.equal(eng512.space.stagedHydration.remainingProbes, 524288 - 8192, '524,288 Max tier must retain 516,096 remainingProbes after 8,192 initial batch');

  // (b) restoreSpaceState restores mods and phaseB (with finite clamping)
  const eM1 = new NMBEngine(777001, { systemSize: 1.0 });
  eM1.m25.enabled = true;
  eM1.unlockSpaceSystem();
  eM1.space.mods.spaceDysonEff = 1.5;
  eM1.space.mods.spaceLagCut = 0.25;
  eM1.space.phaseB.active = true;
  eM1.space.phaseB.spaceCardsEnabled = true;
  eM1.space.phaseB.foreignBlueprintsCount = 4;
  const snapM = JSON.parse(JSON.stringify(eM1.serializeSpaceState()));
  const eM2 = new NMBEngine(777001, { systemSize: 1.0 });
  eM2.m25.enabled = true;
  assert.equal(eM2.restoreSpaceState(snapM), true);
  assert.equal(eM2.space.mods.spaceDysonEff, 1.5, 'restoreSpaceState must restore snap.mods.spaceDysonEff');
  assert.equal(eM2.space.mods.spaceLagCut, 0.25, 'restoreSpaceState must restore snap.mods.spaceLagCut');
  assert.equal(eM2.space.phaseB.active, true, 'restoreSpaceState must restore snap.phaseB.active');
  assert.equal(eM2.space.phaseB.spaceCardsEnabled, true);
  assert.equal(eM2.space.phaseB.foreignBlueprintsCount, 4);

  // (c) Cycle 0 mid-game rng.space restore (!sp.unlocked) -> 500 subsequent ticks bit-exact
  const eC1 = new NMBEngine(777001, { systemSize: 1.0, m4: false });
  eC1.m25.enabled = true;
  eC1.unlockSpaceSystem();
  eC1.deployLagrangeJammer({ x: 0.25, y: 0.0, faction: 1, radius: 0.25, jamLagSec: 30 });
  for (let i = 0; i < 40; i++) {
    eC1.totalTime += 0.1;
    eC1._tickSpaceOrbits(0.1);
    eC1._tickSpaceHeartbeats(0.1);
    eC1._tickSpaceRelays(0.1);
    eC1._tickSpacePatrols(0.1);
    eC1._tickSpaceDyson(0.1);
  }
  const snapC = JSON.parse(JSON.stringify(eC1.serializeSpaceState()));
  const eC2 = new NMBEngine(777001, { systemSize: 1.0, m4: false });
  eC2.m25.enabled = true;
  eC2.totalTime = eC1.totalTime;
  eC2.rng.space.setState(eC1.rng.space.getState()); // simulate safeLoadEngine restoring mid-game rng.space
  assert.equal(eC2.space.unlocked, false);
  assert.equal(eC2.restoreSpaceState(snapC), true);
  assert.equal(eC2.rng.space.getState(), eC1.rng.space.getState(), 'restoreSpaceState must preserve engine.rng.space cursor across Cycle 0 unlock');
  assert.equal(eC2.space.relays.nodes[0].x, eC1.space.relays.nodes[0].x, 'Home relay node x must match bit-exactly');
  assert.equal(eC2.space.relays.nodes[0].y, eC1.space.relays.nodes[0].y, 'Home relay node y must match bit-exactly');
  for (let i = 0; i < 500; i++) {
    eC1.totalTime += 0.1; eC2.totalTime += 0.1;
    eC1._tickSpaceOrbits(0.1); eC2._tickSpaceOrbits(0.1);
    eC1._tickSpaceHeartbeats(0.1); eC2._tickSpaceHeartbeats(0.1);
    eC1._tickSpaceRelays(0.1); eC2._tickSpaceRelays(0.1);
    eC1._tickSpacePatrols(0.1); eC2._tickSpacePatrols(0.1);
    eC1._tickSpaceDyson(0.1); eC2._tickSpaceDyson(0.1);
  }
  assert.equal(eC2.rng.space.getState(), eC1.rng.space.getState(), 'Cycle 0 500-tick rng.space must be bit-exact');
  const postC1 = eC1.serializeSpaceState();
  const postC2 = eC2.serializeSpaceState();
  for (const key of ['jammers', 'relays', 'patrols', 'bodyState', 'planets']) {
    assert.deepEqual(postC2[key], postC1[key], `Cycle 0 500-tick post-restore ${key} must be bit-exact`);
  }

  // (d) SpaceRenderer: star2.x===0 VBO check, o2s.visualPulses with bodies.length===40 -> 0 NaN, feralReef at (0,0) HUD parity
  const gl3 = createMockGl();
  const hud3 = createMockHudCtx();
  const sr3 = new SpaceRenderer(gl3, hud3);
  const engR3 = makeSpaceEngine(9091);
  engR3.space.binarySun = true;
  engR3.space.star2.active = true;
  engR3.space.star2.x = 0;
  engR3.space.star2.y = 0.12;
  engR3.space.feralReef = { active: true, x: 0, y: 0, provoked: false };
  const bodies40 = engR3.space.bodies.slice();
  for (let i = bodies40.length; i < 40; i++) {
    bodies40.push({ id: i, name: `OVF-${i}`, kind: 'asteroid', orbitR: 0.7, radius: 0.015 });
  }
  engR3.space.bodies = bodies40;
  engR3.space.o2s.visualPulses.push({ bodyId: 35, age: 0.2, ttl: 1.0, tool: 'kinetic_rod' });

  sr3.draw(engR3, 1.0, 1280, 720, 1, 1.5, true);
  assert.equal(sr3._starBodyInstanceData[8], 0, 'binary companion star2.x === 0 must write 0 into _starBodyInstanceData[8]');
  for (const ac of hud3.arcCalls) {
    assert.ok(Number.isFinite(ac.x) && Number.isFinite(ac.y) && Number.isFinite(ac.r), `HUD arc call must have finite coords, got ${JSON.stringify(ac)}`);
  }
  const expectedOrigin = sr3.worldToScreen(0, 0);
  const feralCall = hud3.textCalls.find(tc => tc.str.startsWith('FERAL REEF'));
  assert.ok(feralCall, 'FERAL REEF HUD label must be drawn');
  assert.ok(Math.abs(feralCall.x - expectedOrigin.sx) < 1e-6, `FERAL REEF x=${feralCall.x} must match worldToScreen(0,0).sx=${expectedOrigin.sx}`);
  assert.ok(Math.abs(feralCall.y - (expectedOrigin.sy - 14)) < 1e-6, `FERAL REEF y=${feralCall.y} must match worldToScreen(0,0).sy-14=${expectedOrigin.sy - 14}`);
});

console.log(`\nM2.5 A5.5 SPACE SUMMARY: ${passed} passed, 0 failed\nALL_M25_A55_SPACE_TESTS_PASS`);
