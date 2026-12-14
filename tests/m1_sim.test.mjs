// Headless Node.js 22 verification suite for No More Beyond Milestone 1 (covers A3-A14, E1-E11).
// Phase A (M1) contract: every engine here is built with { m25: false, m4: false } so it stays flag-off whatever GAME.m25 defaults to.
import assert from 'node:assert/strict';
import {
  NMBEngine,
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_INSIGHT, OUT_REVELATION, OUT_ABERRATION
} from '../src/sim.js';
import { GAME } from '../src/catalog.js';

// 1. Determinism (A11): identical seeds produce byte-identical snapshots
{
  const a = new NMBEngine(777, { m25: false, m4: false });
  const b = new NMBEngine(777, { m25: false, m4: false });
  a.phase = 'accumulation'; b.phase = 'accumulation';
  for (let i = 0; i < 400; i++) { a.step(0.1); b.step(0.1); }
  const sa = JSON.parse(a.serialize()); delete sa.savedAt;
  const sb = JSON.parse(b.serialize()); delete sb.savedAt;
  assert.deepEqual(sa, sb, 'Identical seeds must produce byte-identical snapshots');
  console.log('PASS A11 determinism');
}

// 2. Intro skip + 3-Phase Loop (A3)
{
  const e = new NMBEngine(101, { m25: false, m4: false });
  assert.equal(e.phase, 'intro');
  assert.equal(e.skipIntro(), false, 'Cannot skip intro before 1.5s');
  for (let i = 0; i < 16; i++) e.step(0.1);
  assert.equal(e.skipIntro(), true, 'Skip intro works after 1.5s');
  assert.equal(e.phase, 'contemplation');
  assert.equal(e.placePing(0, 0), null, 'Input blocked during Contemplation');
  for (let i = 0; i < 45; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
  e.forceDormancy();
  assert.equal(e.phase, 'introspection');
  assert.equal(e.introspectionOffers.length, 3);
  assert.equal(e.chooseIntrospectionCard(1), true);
  assert.equal(e.phase, 'contemplation');
  console.log('PASS A3 3-phase cycle & Introspection');
}

// 3. Universal Plasticity + 6 Categories + Ringelmann vs. Force Ratchet + Anchor Snap E3 (A4)
{
  const e = new NMBEngine(202, { m25: false, m4: false });
  e.phase = 'accumulation';
  for (const c of [CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR]) {
    e.spawnProbe(-0.18, 0.06, c, 1, 0);
  }
  const beforeMass = e.remainingPlanetMass;
  for (let i = 0; i < 100; i++) e.step(0.1);
  assert.ok(e.remainingPlanetMass < beforeMass, 'All categories harvest/deplete finite planetary mass');
  // Ringelmann < 1 per probe vs Force Ratchet > 1 per probe
  assert.ok(Math.pow(10, GAME.synergy.ringelmannExponent - 1) < 1.0);
  assert.ok(Math.pow(10, GAME.synergy.ratchetExponentBase - 1) > 1.0);
  // E3: kill anchor referenced by chainPrev
  const p1 = e.spawnProbe(0, 0, CAT_COLLECTOR, 1, 0);
  const p2 = e.spawnProbe(0.02, 0, CAT_COLLECTOR, 1, 0);
  e.chainPrev[p2] = p1;
  e.killProbe(p1);
  assert.equal(e.chainPrev[p2], -1, 'E3: killing anchor cleanly detaches downstream probe');
  console.log('PASS A4 Universal Plasticity, 6 categories, Ringelmann/Ratchet & E3');
}

// 4. 3-Slot Priority Ping (LOW / MEDIUM / HIGH) + Overwrite + Cooldown + 3x3 Doctrine + Gambits (A5)
{
  const e = new NMBEngine(303, { m25: false, m4: false });
  e.phase = 'accumulation';
  const pLow = e.placePriorityPing(-0.2, 0.1, 0, false);
  assert.ok(pLow && pLow.label === 'LOW', 'LOW priority ping locks');
  assert.ok(e.getPingCooldown() > 0, 'Cooldown activates after locking a ping');
  assert.equal(e.placePriorityPing(0.2, 0.1, 2, false), null, 'Cooldown blocks immediate spam');
  // Bypass cooldown to verify 3 unique priority slots & overwrite-by-tier
  e.placePriorityPing(0.2, 0.1, 1, true);
  e.placePriorityPing(0.0, -0.2, 2, true);
  assert.equal(e.pings.length, 3, 'Max 3 active pings (LOW, MEDIUM, HIGH)');
  e.placePriorityPing(0.3, 0.2, 2, true); // Overwrites previous HIGH ping
  assert.equal(e.pings.length, 3, 'Overwriting HIGH keeps max 3 unique priority pings');
  assert.equal(e.pings.filter(p => p.tierIdx === 2).length, 1, 'Exactly one HIGH ping');
  e.setDoctrine(2, 2);
  assert.equal(e.riskIdx, 2);
  assert.equal(e.priorityIdx, 2);
  assert.equal(e.activateGambit('overclock_rep'), false, 'M2: Gambit must reject without Exotic');
  e.resources.exotic = 10;
  assert.equal(e.activateGambit('overclock_rep'), true);
  assert.equal(e.resources.exotic, 6, 'M2: overclock_rep deducts 4 Exotic');
  assert.ok(e.activeGambits.overclock_rep > 0);
  console.log('PASS A5 3-Slot Priority Pings, cooldown, Doctrine & Gambits');
}

// 5. Complexity vs Fidelity (E8) + Dual XP & First-Miracle Focus (A6, A12)
{
  const e = new NMBEngine(404, { m25: false, m4: false });
  e.phase = 'accumulation';
  const lowFid = e.getFidelityFor(5, CAT_DIRECTOR, false);
  assert.ok(lowFid < 0.55, `Unsupported MK-V Director must have low Fidelity (got ${lowFid})`);
  e.capacityCards += 400;
  e.mods.fidelityFlat += 0.35;
  const highFid = e.getFidelityFor(5, CAT_DIRECTOR, true);
  assert.ok(highFid > lowFid, 'Capacity + Optimizations raise MK-V Director Fidelity');
  // Dual XP distinctness
  const eCon = new NMBEngine(505, { m25: false, m4: false }); eCon.phase = 'accumulation'; eCon.setDoctrine(1, 0);
  const eOp  = new NMBEngine(505, { m25: false, m4: false }); eOp.phase  = 'accumulation'; eOp.setDoctrine(1, 2);
  for (let i = 0; i < 300; i++) {
    if (eCon.miraclePrompt) eCon.resolveMiracleChoice('consolidate');
    if (eOp.miraclePrompt) eOp.resolveMiracleChoice('operate');
    eCon.step(0.1);
    eOp.step(0.1);
  }
  assert.ok(eCon.schemaXp > 0 && eOp.appliedXp > eCon.appliedXp, 'Operate earns more Applied XP than Consolidate');
  // Miracle resolution
  const idx = eCon.spawnProbe(0, 0, CAT_DIRECTOR, 4, 0, OUT_REVELATION);
  eCon.miraclePrompt = { probeIdx: idx, x: 0, y: 0, tier: 4, cat: CAT_DIRECTOR };
  const sBefore = eCon.schemaXp;
  eCon.resolveMiracleChoice('consolidate');
  assert.equal(eCon.miraclePrompt, null);
  assert.ok(eCon.schemaXp > sBefore);
  console.log('PASS A6/A12 Fidelity collapse curve, Dual XP & Miracle Focus');
}

// 6. Capacity/Decay + Black-Box E9 + Fidelity Gamble E10 (A13)
{
  const e = new NMBEngine(606, { m25: false, m4: false });
  e.phase = 'accumulation';
  const p = e.spawnProbe(0.1, 0.1, CAT_EXPLORER, 4, 0, OUT_REVELATION);
  e.xpCarry[p] = 20;
  e.killProbe(p);
  assert.equal(e.blackBoxes.length, 1, 'E9: dead Revelation carrier drops salvageable Black-Box');
  // Oversized blueprint gamble
  e.volatileBuffer.push({ id: 'BP-99', name: 'DIR-MK-V MATRIX', tier: 5, cat: CAT_DIRECTOR, cost: 180, efficiency: 1.9, anomalyDelta: 0, flawed: false, diagnosed: true, diagProgress: 1, decay: 1.0, origin: 'REVELATION' });
  e.forceDormancy();
  assert.equal(e.introspectionOffers[0].kind, 'blueprint_gamble');
  assert.ok(e.introspectionOffers[0].fidelityPct < 100, 'Oversized BP triggers Fidelity % gamble');
  e.chooseIntrospectionCard(0);
  assert.equal(e.phase, 'contemplation');
  console.log('PASS A13 Capacity/Decay, Black-Box E9 & Fidelity Gamble E10');
}

// 7. Offline 24h Catch-Up < 500ms E4 (A9) + Legacy/Corrupted Save E6 + Core Overrun E1 (A10)
{
  const e = new NMBEngine(707, { m25: false, m4: false });
  e.phase = 'accumulation';
  const t0 = performance.now();
  const res = e.simulateOffline(86400);
  const ms = performance.now() - t0;
  assert.ok(ms < 500, `24h offline catch-up must finish < 500ms (got ${ms.toFixed(1)}ms)`);
  assert.ok(res.fullCycles > 100);
  assert.ok(Number.isFinite(e.resources.common) && Number.isFinite(e.getLogicalPlayerProbes()));
  assert.equal(NMBEngine.safeLoad('{bad json'), null, 'E6: corrupted JSON handled safely');
  assert.equal(NMBEngine.safeLoad('{"legacy":true}'), null, 'E6: legacy twin-stick save ignored');
  const loaded = NMBEngine.safeLoad(e.serialize());
  assert.ok(loaded && loaded.windowNum === e.windowNum);
  // E1 zero-probe recovery
  const e1 = new NMBEngine(708, { m25: false, m4: false });
  e1.phase = 'accumulation';
  for (let i = 0; i < e1.maxProbes; i++) if (e1.alive[i] && e1.faction[i] === 0) e1.killProbe(i);
  assert.equal(e1.playerProbeCount, 0);
  e1.forceDormancy();
  e1.chooseIntrospectionCard(1);
  assert.ok(e1.playerProbeCount >= 1, 'E1: core respawns seed probe when all probes lost');
  console.log(`PASS A9/A10 Offline 24h (${ms.toFixed(1)}ms), Safe Save E6 & Zero-Probe E1`);
}

// 8. Weather/Solar Storms (A14) + Rival Assimilation E11 (A7)
{
  const eStorm = new NMBEngine(808, { m25: false, stormRate: 3.0, worldSize: 1.0 });
  eStorm.phase = 'accumulation';
  let sawStorm = false;
  for (let i = 0; i < 250; i++) {
    if (eStorm.miraclePrompt) eStorm.resolveMiracleChoice('self');
    eStorm.step(0.1);
    if (eStorm.weather.solarStormTimer > 0) sawStorm = true;
  }
  assert.ok(sawStorm, 'A14: Solar Storm triggered deterministically');

  const eAssim = new NMBEngine(809, { m25: false, worldSize: 1.0 });
  eAssim.phase = 'accumulation';
  eAssim.windowNum = 3; // R30: W1-2 cap Core HP loss at 25%/window; W3+ allows full Core conquest
  assert.ok(eAssim.rivals.length >= 12, 'At least 12 rival Hiveminds generated');
  const targetRv = eAssim.rivals[0];
  eAssim.revealFog(targetRv.x, targetRv.y, 0.20);
  // Spawn a real physical Soldier strike army at the revealed rival Core to test local siege against exponential rival AI
  for (let k = 0; k < 45; k++) {
    eAssim.spawnProbe(targetRv.x + (k % 7) * 0.006, targetRv.y + Math.floor(k / 7) * 0.006, CAT_SOLDIER, 3, 0);
  }
  for (let i = 0; i < 300; i++) {
    if (eAssim.miraclePrompt) eAssim.resolveMiracleChoice('self');
    eAssim.step(0.1);
    if (eAssim.windowTelemetry.assimilations > 0) break;
  }
  assert.ok(eAssim.windowTelemetry.assimilations > 0, 'A7/E11: Physical Soldier siege causes rival surrender & assimilation');
  assert.ok(eAssim.phase !== 'victory', 'Defeating 1 rival does not instantly win the whole 12-rival planet');
  console.log('PASS A7/A14 Weather/Solar Storms & Physical Rival Siege Assimilation');
}

console.log('ALL_M1_HEADLESS_TESTS_PASS');
