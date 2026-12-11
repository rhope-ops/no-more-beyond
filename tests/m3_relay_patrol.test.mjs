import assert from 'node:assert/strict';
import { NMBEngine, isSegmentOccludedByStar } from '../src/sim/index.js';
import { GAME } from '../src/catalog.js';

function createUnlockedSpaceEngine(seed = 20261211) {
  const eng = new NMBEngine(seed);
  eng.directiveLocked = true;
  eng.directivePrompt = false;
  eng.phase = 'accumulation';
  eng.phaseTime = 0;
  eng.unlockSpaceSystem();
  // Ensure generous resources for Space actions when needed
  eng.resources.uncommon = 500;
  eng.resources.rare = 500;
  eng.resources.exotic = 500;
  eng.resources.nevenite = 500;
  return eng;
}

function stepSeconds(eng, totalSec, dt = 0.1) {
  const steps = Math.round(totalSec / dt);
  for (let i = 0; i < steps; i++) {
    // Keep in accumulation so window introspection doesn't pause the Space sim test
    if (eng.phase === 'introspection') {
      eng.phase = 'accumulation';
      eng.phaseTime = 0;
    }
    eng.step(dt);
  }
}

// ============================================================================
// T1 (A25 / R40): <=64-node Dijkstra, 10-45s fixed arrivalTick, tie-break, lightRings
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4001);
  const rel = eng.space.relays;

  // Pin Home World (0) and Body 1 in unobstructed positions
  const n0 = rel.nodes[0];
  const n1 = rel.nodes[1];
  n0.pinnedPos = true; n0.x = 0.34; n0.y = 0.0;
  n1.pinnedPos = true; n1.x = 0.34; n1.y = 0.72;
  rel.graphDirty = true;
  eng.recomputeRelayGraph();

  assert.equal(n1.reachable, true, 'T1: unobstructed body should be reachable');
  const prev = eng.previewSpaceCommandLag(n1.id);
  assert.equal(prev.reachable, true);
  assert.ok(prev.lagSec >= 10 && prev.lagSec <= 45, `T1: lagSec ${prev.lagSec} must be clamped in [10, 45]`);
  const expectedDelayTicks = Math.round(prev.lagSec * GAME.space.tickRateHz);
  assert.ok(expectedDelayTicks >= 100 && expectedDelayTicks <= 450, `T1: delayTicks ${expectedDelayTicks} in [100, 450]`);

  // Issue two commands in the same tick to test deterministic tie-break (arrivalTick, issueTick, cmdId)
  const c1 = eng.issueSpaceCommand({
    targetNodeId: n1.id,
    targetType: 'body',
    targetEntityId: n1.bodyId,
    action: 'set_standing_order',
    payload: { order: 'defend' }
  });
  const c2 = eng.issueSpaceCommand({
    targetNodeId: n1.id,
    targetType: 'body',
    targetEntityId: n1.bodyId,
    action: 'set_standing_order',
    payload: { order: 'hold' }
  });
  assert.equal(c1.ok, true);
  assert.equal(c2.ok, true);
  assert.equal(c1.arrivalTick, prev.arrivalTick);
  assert.equal(c2.arrivalTick, c1.arrivalTick);
  assert.ok(c2.cmdId > c1.cmdId, 'T1: cmdId strictly increasing');
  assert.ok(rel.lightRings.length >= 2, 'T1: expanding lightRings spawned');

  // Move target further away mid-transit: arrivalTick MUST stay fixed at issue time
  const fixedArrival = c1.arrivalTick;
  n1.x = 0.90; n1.y = 0.90;
  rel.graphDirty = true;
  eng.recomputeRelayGraph();
  assert.equal(rel.commandQueue[0].arrivalTick, fixedArrival, 'T1: arrivalTick fixed at issue time');

  // Advance partway and check lightRing expanded
  stepSeconds(eng, 2.0);
  assert.ok(rel.lightRings.length > 0 && rel.lightRings[0].radius > 0, 'T1: lightRing radius expands');

  // Advance past arrivalTick: c1 executes first, then c2 (tie-break by cmdId) -> final order === 'hold'
  stepSeconds(eng, prev.lagSec + 1.0);
  assert.equal(rel.commandQueue.length, 0, 'T1: commands drained after arrivalTick');
  const body1 = eng.getSpaceBody(n1.bodyId);
  assert.equal(body1.standingOrder, 'hold', 'T1: deterministic tie-break applied c2 after c1');

  // Enforce <= 64-node hard cap
  while (rel.nodes.length < GAME.space.relay.maxNodes) {
    const r = eng.buildLagrangeRelay(0.5, 0.5, 0, true);
    assert.equal(r.ok, true);
  }
  assert.equal(rel.nodes.length, 64);
  const overflow = eng.buildLagrangeRelay(0.5, 0.5, 0, true);
  assert.equal(overflow.ok, false, 'T1: 65th relay rejected at <=64 cap');
  assert.equal(overflow.reason, 'max_nodes');
  console.log('PASS T1: <=64-node Dijkstra, 10-45s fixed arrivalTick, tie-break & lightRings');
}

// ============================================================================
// T2 (A25 / E23): Solar occlusion standing orders & Multi-Hop Lagrange Relay recovery
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4002);
  const rel = eng.space.relays;

  // Pin Home World at (0.34, 0) and Body 1 directly opposite Star at (-0.60, 0)
  // Move all other body nodes out of range so they cannot accidentally bridge
  for (let i = 0; i < rel.nodes.length; i++) {
    rel.nodes[i].pinnedPos = true;
    rel.nodes[i].x = 2.4;
    rel.nodes[i].y = 2.4;
  }
  rel.nodes[0].x = 0.34; rel.nodes[0].y = 0.0;
  rel.nodes[1].x = -0.60; rel.nodes[1].y = 0.0;
  const body1 = eng.getSpaceBody(rel.nodes[1].bodyId);
  body1.owner = 0;
  body1.standingOrder = 'harvest';
  body1.autonomousTicks = 0;

  assert.equal(isSegmentOccludedByStar(0.34, 0, -0.60, 0, 0.14), true, 'T2: segment crosses Star disc');
  rel.graphDirty = true;
  eng.recomputeRelayGraph();

  assert.equal(rel.nodes[1].reachable, false, 'T2: occluded body unreachable directly');
  assert.equal(body1.occluded, true);
  assert.equal(body1.commStatus, 'SOLAR OCCLUSION — STANDING ORDERS');

  const blocked = eng.issueSpaceCommand({ targetNodeId: rel.nodes[1].id, action: 'set_standing_order', payload: { order: 'hold' } });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'occluded');

  // Step 3 seconds: occluded colony executes autonomous standing orders
  const massBefore = body1.remainingMass;
  stepSeconds(eng, 3.0);
  assert.ok(body1.autonomousTicks >= 2, `T2: autonomous standing orders ran (${body1.autonomousTicks} ticks)`);
  assert.ok(body1.remainingMass < massBefore, 'T2: autonomous harvest extracted mass while occluded');

  // Deploy off-axis Multi-Hop Lagrange Relay at (0.0, 0.55) to clear the Star disc
  const built = eng.buildLagrangeRelay(0.0, 0.55, 0, false);
  assert.equal(built.ok, true);
  assert.equal(rel.nodes[1].reachable, true, 'T2: Lagrange Relay restores multi-hop linkage');
  assert.equal(body1.occluded, false);
  assert.equal(body1.commStatus, 'LINKED');
  assert.match(body1.telemetryLabel, /^as of T−\d+ s$/, `T2: stale telemetry label formatted (${body1.telemetryLabel})`);

  const prev = eng.previewSpaceCommandLag(rel.nodes[1].id);
  assert.equal(prev.reachable, true);
  assert.deepEqual(prev.hops, [0, built.nodeId, rel.nodes[1].id], 'T2: route traverses [Home, Relay, Body1]');

  const telem = eng.getLaggedBodyTelemetry(body1.id);
  assert.equal(telem.occluded, false);
  assert.match(telem.label, /^as of T−\d+ s$/);
  assert.ok(telem.snapshot !== null, 'T2: lagged telemetry snapshot returned');
  console.log('PASS T2: E23 solar occlusion standing orders & multi-hop relay recovery');
}

// ============================================================================
// T3 (A25 / E19): Mid-transit relay loss emits RELAY LINK SEVERED at expected arrivalTick
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4003);
  const rel = eng.space.relays;
  for (let i = 0; i < rel.nodes.length; i++) {
    rel.nodes[i].pinnedPos = true;
    rel.nodes[i].x = 2.4;
    rel.nodes[i].y = 2.4;
  }
  rel.nodes[0].x = 0.34; rel.nodes[0].y = 0.0;
  rel.nodes[1].x = -0.60; rel.nodes[1].y = 0.0;
  const body1 = eng.getSpaceBody(rel.nodes[1].bodyId);
  body1.owner = 0;
  body1.standingOrder = 'harvest';

  const r1 = eng.buildLagrangeRelay(0.0, 0.55, 0, true);
  assert.equal(r1.ok, true);

  const issued = eng.issueSpaceCommand({
    targetNodeId: rel.nodes[1].id,
    targetType: 'body',
    targetEntityId: body1.id,
    action: 'set_standing_order',
    payload: { order: 'defend' }
  });
  assert.equal(issued.ok, true);
  assert.equal(issued.hops.length, 3);

  // Destroy R1 mid-transit (after 1.0s, well before arrivalTick)
  stepSeconds(eng, 1.0);
  const destroyed = eng.destroyRelayNode(r1.nodeId);
  assert.equal(destroyed, true);
  assert.equal(rel.commandQueue.length, 1, 'T3: severed command remains queued until expected arrivalTick');
  assert.equal(rel.commandQueue[0].severed, true);
  assert.equal(rel.commandQueue[0].arrivalTick, issued.arrivalTick);

  // Step to expected arrivalTick
  stepSeconds(eng, issued.lagSec + 0.5);
  assert.equal(rel.commandQueue.length, 0);
  assert.equal(body1.standingOrder, 'harvest', 'T3: severed command did NOT execute');
  assert.equal(rel.lastResolved?.status, 'severed');
  assert.equal(rel.lastResolved?.msg, 'RELAY LINK SEVERED');
  assert.ok(rel.telemetryNotices.some(n => n.msg === 'RELAY LINK SEVERED'), 'T3: RELAY LINK SEVERED notice emitted');
  console.log('PASS T3: E19 mid-transit relay loss emits RELAY LINK SEVERED');
}

// ============================================================================
// T4 (A25 / E12): Destroyed target before arrivalTick emits SIGNAL UNACKNOWLEDGED
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4004);
  const rel = eng.space.relays;
  rel.nodes[0].pinnedPos = true; rel.nodes[0].x = 0.34; rel.nodes[0].y = 0.0;
  rel.nodes[1].pinnedPos = true; rel.nodes[1].x = 0.34; rel.nodes[1].y = 0.65;
  rel.graphDirty = true;
  eng.recomputeRelayGraph();

  // Register a remote expedition with a Director at Body 1
  rel.expeditions.push({
    id: 77,
    bodyId: rel.nodes[1].bodyId,
    nodeId: rel.nodes[1].id,
    faction: 0,
    x: 0.34,
    y: 0.65,
    alive: true,
    hasDirector: true,
    standingOrder: 'harvest'
  });

  const issued = eng.issueSpaceCommand({
    targetNodeId: rel.nodes[1].id,
    targetType: 'expedition',
    targetEntityId: 77,
    action: 'set_standing_order',
    payload: { order: 'defend' }
  });
  assert.equal(issued.ok, true);

  // Destroy target expedition mid-transit
  stepSeconds(eng, 2.0);
  rel.expeditions[0].alive = false;
  rel.expeditions[0].hasDirector = false;

  stepSeconds(eng, issued.lagSec + 0.5);
  assert.equal(rel.commandQueue.length, 0);
  assert.equal(rel.expeditions[0].standingOrder, 'harvest', 'T4: dead target unaffected');
  assert.equal(rel.lastResolved?.status, 'unacknowledged');
  assert.equal(rel.lastResolved?.msg, 'SIGNAL UNACKNOWLEDGED');
  assert.ok(rel.telemetryNotices.some(n => n.msg === 'SIGNAL UNACKNOWLEDGED'), 'T4: SIGNAL UNACKNOWLEDGED emitted');
  console.log('PASS T4: E12 destroyed target emits SIGNAL UNACKNOWLEDGED');
}

// ============================================================================
// T5 (A25 / E22): v:2 save/reload preserves in-flight light-lag queue & rng.space
// ============================================================================
{
  const engA = createUnlockedSpaceEngine(4005);
  const relA = engA.space.relays;
  relA.nodes[0].pinnedPos = true; relA.nodes[0].x = 0.34; relA.nodes[0].y = 0.0;
  relA.nodes[1].pinnedPos = true; relA.nodes[1].x = 0.34; relA.nodes[1].y = 0.65;
  relA.nodes[2].pinnedPos = true; relA.nodes[2].x = 0.65; relA.nodes[2].y = 0.34;
  relA.graphDirty = true;
  engA.recomputeRelayGraph();

  const c1 = engA.issueSpaceCommand({
    targetNodeId: relA.nodes[1].id,
    targetType: 'body',
    targetEntityId: relA.nodes[1].bodyId,
    action: 'set_standing_order',
    payload: { order: 'defend' }
  });
  const c2 = engA.issueSpaceCommand({
    targetNodeId: relA.nodes[2].id,
    targetType: 'body',
    targetEntityId: relA.nodes[2].bodyId,
    action: 'set_standing_order',
    payload: { order: 'hold' }
  });
  assert.equal(c1.ok, true);
  assert.equal(c2.ok, true);

  stepSeconds(engA, 3.0);
  const savedJson = engA.serialize();
  const parsed = JSON.parse(savedJson);
  assert.equal(parsed.v, 2, 'T5: save payload stays v:2');

  const engB = NMBEngine.safeLoad(savedJson);
  assert.ok(engB !== null, 'T5: safeLoad succeeded');
  assert.equal(engB.space.relays.commandQueue.length, engA.space.relays.commandQueue.length);
  for (let i = 0; i < engA.space.relays.commandQueue.length; i++) {
    const qa = engA.space.relays.commandQueue[i];
    const qb = engB.space.relays.commandQueue[i];
    assert.equal(qb.id, qa.id);
    assert.equal(qb.arrivalTick, qa.arrivalTick);
    assert.deepEqual(qb.hops, qa.hops);
    assert.equal(qb.severed, qa.severed);
  }
  assert.equal(engB.rng.space.getState(), engA.rng.space.getState(), 'T5: rng.space state preserved');

  // Step both engines identically to arrival and compare outcomes
  const remSec = Math.max(c1.lagSec, c2.lagSec) + 1.0;
  stepSeconds(engA, remSec);
  stepSeconds(engB, remSec);
  assert.equal(engB.getSpaceBody(relA.nodes[1].bodyId).standingOrder, engA.getSpaceBody(relA.nodes[1].bodyId).standingOrder);
  assert.equal(engB.getSpaceBody(relA.nodes[2].bodyId).standingOrder, engA.getSpaceBody(relA.nodes[2].bodyId).standingOrder);
  assert.equal(engB.space.relays.executedCount, engA.space.relays.executedCount);
  console.log('PASS T5: E22 save/reload preserves in-flight light-lag commandQueue & rng.space');
}

// ============================================================================
// T6 (A26 / R41): Mass Drivers, Corsairs raiding streams & relays, Patrol caps/refill/retreat
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4006);
  const body1 = eng.space.bodies.find(b => b.id > 0 && b.kind !== 'rival' && b.orbitR >= 0.45) || eng.space.bodies[2];
  body1.owner = 0;

  // Install Mass Driver on conquered moon/asteroid
  const md = eng.installMassDriver(body1.id, 0);
  assert.equal(md.ok, true);
  assert.equal(body1.hasMassDriver, true);

  // Step until Mass Driver fires an ore stream packet
  stepSeconds(eng, 1.2);
  assert.ok(eng.space.patrols.oreStreams.length >= 1, 'T6: Mass Driver fired ore stream');
  const pkt = eng.space.patrols.oreStreams[0];

  // Spawn Corsair directly on the ore stream -> verify raiding records ledger.massLostToCorsairs
  const corsair = eng.spawnCorsairWing(eng.space.bodies[eng.space.bodies.length - 1].id, pkt.x, pkt.y, 1);
  assert.ok(corsair !== null);
  stepSeconds(eng, 1.5);
  assert.ok(eng.space.ledger.massLostToCorsairs > 0, `T6: Corsair raided stream (${eng.space.ledger.massLostToCorsairs.toFixed(2)})`);

  // Corsair attacking undefended Lagrange Relay destroys it (triggering E19)
  const relayRes = eng.buildLagrangeRelay(0.45, 0.45, 0, true);
  assert.equal(relayRes.ok, true);
  // Clear ore streams so Corsair targets the relay
  eng.space.patrols.oreStreams.length = 0;
  corsair.x = 0.45; corsair.y = 0.45;
  stepSeconds(eng, 6.5);
  assert.equal(relayRes.node.alive, false, 'T6: Corsair destroyed undefended Lagrange Relay');

  // Patrol route caps: <= 8 routes per faction, <= 6 waypoints per route
  for (let i = 0; i < 8; i++) {
    const r = eng.createPatrolRoute({
      waypoints: [
        { kind: 'body', id: 0 }, { kind: 'body', id: 1 }, { kind: 'body', id: 2 },
        { kind: 'body', id: 3 }, { kind: 'body', id: 4 }, { kind: 'body', id: 5 },
        { kind: 'body', id: 6 } // 7th waypoint must be clamped to 6
      ],
      standingRule: 'engage'
    });
    assert.equal(r.ok, true);
    assert.equal(r.route.waypoints.length, 6, 'T6: waypoints clamped to <= 6');
  }
  const route9 = eng.createPatrolRoute({ waypoints: [{ kind: 'body', id: 0 }], standingRule: 'engage' });
  assert.equal(route9.ok, false, 'T6: 9th route rejected at <= 8 cap');
  assert.equal(route9.reason, 'max_routes');

  // Patrol intercepts Corsair & auto-refills when < 60% strength / retreats < 30%
  const rt0 = eng.space.patrols.routes[0];
  rt0.x = 0.75; rt0.y = 0.75;
  const c2 = eng.spawnCorsairWing(eng.space.bodies[eng.space.bodies.length - 1].id, 0.77, 0.75, 1);
  assert.ok(c2 !== null);
  stepSeconds(eng, 5.0);
  assert.ok(rt0.kills >= 1, `T6: patrol intercepted and killed Corsair (kills=${rt0.kills})`);

  // Drop strength below 30% -> retreat rule triggers -> returns to Home World and refills to full
  rt0.standingRule = 'retreat';
  rt0.strength = rt0.maxStrength * 0.25;
  stepSeconds(eng, 0.2);
  assert.equal(rt0.status, 'retreating', 'T6: < 30% triggers retreating status');
  rt0.x = eng.space.bodyX[0];
  rt0.y = eng.space.bodyY[0];
  stepSeconds(eng, 6.0);
  assert.ok(rt0.strength >= rt0.maxStrength * 0.98, `T6: auto-refill restored strength (${rt0.strength.toFixed(1)})`);
  assert.equal(rt0.status, 'patrolling', 'T6: resumed patrolling after refill');

  // Drop strength to 55% (< 60% auto-refill threshold) -> triggers refilling
  rt0.strength = rt0.maxStrength * 0.55;
  stepSeconds(eng, 0.2);
  assert.equal(rt0.status, 'refilling', 'T6: < 60% triggers auto-refill');
  console.log('PASS T6: Mass Drivers, Corsairs, Patrol caps (<=8, <=6), intercept & auto-refill/retreat');
}

// ============================================================================
// T7 (A26 / R41): 10-min (600s) Mixed-bot headless Space run -> <= 1 manual cmd/min median
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4007);
  // Conquer 3 inner bodies, install Mass Drivers, configure 3 automated patrol routes
  for (let b = 1; b <= 3; b++) {
    eng.space.bodies[b].owner = 0;
    eng.installMassDriver(eng.space.bodies[b].id, 0);
  }
  eng.createPatrolRoute({
    waypoints: [{ kind: 'body', id: 0 }, { kind: 'body', id: 1 }, { kind: 'body', id: 2 }],
    standingRule: 'escort'
  });
  eng.createPatrolRoute({
    waypoints: [{ kind: 'body', id: 0 }, { kind: 'body', id: 3 }, { kind: 'body', id: 1 }],
    standingRule: 'engage'
  });
  eng.createPatrolRoute({
    waypoints: [{ kind: 'body', id: 2 }, { kind: 'body', id: 3 }, { kind: 'body', id: 0 }],
    standingRule: 'retreat'
  });

  // Simulate 600s (10 minutes) with occasional manual military commands (at most 3 total over 10 min)
  for (let min = 0; min < 10; min++) {
    if (min === 2 || min === 6) {
      eng.issueManualMilitarySpaceCommand(1, 'set_rule', { standingRule: 'escort' });
    }
    stepSeconds(eng, 60.0, 0.1);
  }

  const cmdStats = eng.getManualMilitaryCmdsPerMin(600);
  assert.ok(cmdStats.medianPerMin <= 1.0, `T7: median manual cmds/min ${cmdStats.medianPerMin} must be <= 1.0`);
  assert.ok(cmdStats.avgPerMin <= 1.0, `T7: avg manual cmds/min ${cmdStats.avgPerMin} must be <= 1.0`);
  assert.ok(Number.isFinite(eng.space.ledger.dysonInvestedMass) && eng.space.ledger.dysonInvestedMass > 0, 'T7: ore streams delivered into Dyson reserves');
  assert.ok(Number.isFinite(eng.space.ledger.massLostToCorsairs), 'T7: zero NaN in Corsair ledger');
  for (const rt of eng.space.patrols.routes) {
    assert.ok(Number.isFinite(rt.x) && Number.isFinite(rt.y) && Number.isFinite(rt.strength), 'T7: zero NaN in patrol state');
  }
  console.log(`PASS T7: 10-min Mixed-bot Space run (median=${cmdStats.medianPerMin} cmd/min <= 1.0, dysonMass=${eng.space.ledger.dysonInvestedMass.toFixed(1)})`);
}

// ============================================================================
// T8 (A26 / R41): All 3 Space Overrides (costs, cooldowns, upsides, downsides)
// ============================================================================
{
  const eng = createUnlockedSpaceEngine(4008);
  eng.space.bodies[1].owner = 0;
  eng.installMassDriver(eng.space.bodies[1].id, 0);

  // Insufficient resources rejected
  eng.resources.exotic = 0;
  eng.resources.nevenite = 0;
  const failCost = eng.activateSpaceOverride('burn_off_window');
  assert.equal(failCost.ok, false);
  assert.equal(failCost.reason, 'insufficient_resources');

  // Grant exact resources and test all 3 overrides
  eng.resources.exotic = 100;
  eng.resources.nevenite = 20;

  // 1. burn_off_window
  const exBefore1 = eng.resources.exotic;
  const nvBefore1 = eng.resources.nevenite;
  const burnBefore = eng.space.ledger.overrideMassBurned;
  const ov1 = eng.activateSpaceOverride('burn_off_window');
  assert.equal(ov1.ok, true);
  assert.equal(eng.resources.exotic, exBefore1 - 6);
  assert.equal(eng.resources.nevenite, nvBefore1 - 1);
  assert.ok(eng.space.ledger.overrideMassBurned > burnBefore, 'T8: burn_off_window records mass burn');
  const eff1 = eng.getSpaceOverrideEffects();
  assert.equal(eff1.transitSpeedMult, 2.0);
  assert.equal(eff1.detectMult, 1.5);
  assert.equal(eng.activateSpaceOverride('burn_off_window').reason, 'on_cooldown', 'T8: cooldown rejection');

  // 2. mass_driver_overload
  const ov2 = eng.activateSpaceOverride('mass_driver_overload');
  assert.equal(ov2.ok, true);
  const eff2 = eng.getSpaceOverrideEffects();
  assert.equal(eff2.massDriverThroughputMult, 2.2);
  assert.ok(eff2.corsairAggroMult >= 1.8);
  const burnBefore2 = eng.space.ledger.overrideMassBurned;
  stepSeconds(eng, 4.0);
  assert.ok(eng.space.ledger.overrideMassBurned > burnBefore2, 'T8: mass_driver_overload records 15% scatter burn');

  // 3. corona_star_lift
  const lagMultBefore = eng._getEffectiveLagMult();
  const dysonBefore = eng.space.ledger.dysonInvestedMass;
  const ov3 = eng.activateSpaceOverride('corona_star_lift');
  assert.equal(ov3.ok, true);
  assert.ok(eng.weather.solarStormTimer >= 30, 'T8: corona_star_lift triggers Solar Storm');
  const lagMultDuring = eng._getEffectiveLagMult();
  assert.ok(lagMultDuring > lagMultBefore * 1.30, `T8: +35% light-lag jitter applied (${lagMultBefore.toFixed(2)} -> ${lagMultDuring.toFixed(2)})`);
  stepSeconds(eng, 3.0);
  assert.ok(eng.space.ledger.dysonInvestedMass > dysonBefore + 40, 'T8: corona_star_lift injects Star-Lifted mass');
  console.log('PASS T8: All 3 Space Overrides enforce costs, cooldowns, upsides & downsides');
}

console.log('ALL_M3_RELAY_PATROL_TESTS_PASS');
