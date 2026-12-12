import assert from 'node:assert/strict';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  createRng,
  M25_VERSION, M25_FLOW_CELLS, M25_UNREACHABLE,
  SWARM64K_MAX, SWARM64K_NULL,
  createSwarm64kPool, spawnSwarm64kProbe, killSwarm64kProbe, stepSwarm64k,
  computeM25ClampedDefAdv,
  packPlasmid, tryTransferPlasmid, emitDoctrineWave, getEffectiveDoctrineAtCell,
  stepQuorumLockdownNode, stepArchiveInterestWindow, excavateQuarryCell,
  openCooperativeAssembly, contributeAssemblyHelper, resolveAssemblyTimeout,
  scoreAvatarImprint, reabsorbAvatar, attemptPhageInjection,
  stepMycelialLeachBlock, verifyPlanetMassLedger, launchEndospore, stepEndospores,
  claimOrbitalRock, attemptMyceliaMigration, parseMutatorSeed, formatMutatorSeed,
  initM25EnginesState, validateReplayPayload,
  CHAIN_MAX_LINKS, CHAIN_MAX_PER_FAC, CHAIN_MAX_GLOBAL_PROBES,
  createLivingChain, attachProbeToChain, markChainAnchorConquered,
  breakLivingChain, triggerWhipSling, onSwarmProbeSwapped, stepM25Chains, countOrphanChainProbes,
  requestM25FlowGoal, stepM25FlowField, sampleM25Flow
} from '../src/sim.js';
import { restoreM25 } from '../src/sim/m25.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${ms}ms)`);
  passed++;
}

// 1. Flag-off parity & V8 Fast Properties cap (<= 268 keys)
test('M1-W01 Flag-off parity (config.m25=false), subsystem hydration gating & <= 268 own keys', () => {
  assert.equal(GAME.m25, false, 'GAME.m25 must remain false until Wave A5.4 (an explicit config.m25 overrides it per world)');
  assert.equal(GAME.accumulationPool.length + GAME.hivemindPool.length + GAME.blueprintPool.length, 96, 'Phase A 96-card count preserved');
  assert.equal(GAME.species.length, 5, 'Phase A 5 species count preserved');

  const offEng = new NMBEngine(20261209, { m25: false });
  const onEng = new NMBEngine(20261209, { m25: true });

  assert.ok(Object.keys(offEng).length <= 268, `Flag-off keys ${Object.keys(offEng).length} > 268`);
  assert.ok(Object.keys(onEng).length <= 268, `M2.5-on keys ${Object.keys(onEng).length} > 268`);
  assert.equal(Object.keys(offEng).length, Object.keys(onEng).length, 'M2.5 must not add top-level NMBEngine keys');

  // Flag-off: subsystems stay null
  assert.equal(offEng.m25.enabled, false);
  assert.equal(offEng.m25.swarm64k, null);
  assert.equal(offEng.m25.presence, null);
  assert.equal(offEng.m25.coop, null);
  assert.equal(offEng.m25.engines, null);
  assert.equal(offEng.m25.chains, null);

  // Flag-on: all subsystems hydrated
  assert.equal(onEng.m25.enabled, true);
  assert.ok(onEng.m25.swarm64k && onEng.m25.swarm64k.maxProbes === 262144);
  assert.ok(onEng.m25.presence);
  assert.ok(onEng.m25.coop);
  assert.ok(onEng.m25.engines);
  assert.ok(onEng.m25.chains);
  assert.ok(onEng.m25.terrTex instanceof Uint8Array && onEng.m25.terrTex.length === M25_FLOW_CELLS * 2);

  // Two flag-off runs stay bit-identical
  const offA = new NMBEngine(771122, { m25: false });
  const offB = new NMBEngine(771122, { m25: false });
  offA.phase = 'accumulation';
  offB.phase = 'accumulation';
  for (let i = 0; i < 40; i++) {
    offA.step(0.1);
    offB.step(0.1);
  }
  assert.equal(offA.resources.common, offB.resources.common);
  assert.equal(offA.energy, offB.energy);
  assert.equal(offA.activeCount, offB.activeCount);
});

// 2. Live-loop stepping, perf.simMs, R46/R52/R53/R60/R65/R68 wiring
test('M1-W02 Live-loop stepping writes perf.simMs, steps swarm64k/presence/engines/chains & enforces R46/R52/R53/R68', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  // Even in intro phase, perf.simMs is written on every step()
  eng.step(0.05);
  assert.ok(Number.isFinite(eng.m25.perf.simMs) && eng.m25.perf.simMs >= 0, 'perf.simMs must be written in intro');

  eng.phase = 'accumulation';
  const prevTick = eng.m25.tick;
  for (let i = 0; i < 15; i++) eng.step(0.1);
  assert.equal(eng.m25.tick, prevTick + 15, 'm25.tick must advance every accumulation step');
  assert.ok(eng.m25.perf.simMs > 0, 'perf.simMs must be > 0 after accumulation step');
  assert.ok(eng.m25.swarm64k.activeCount >= 1, 'Awakening probe mirrored into swarm64k');

  // R46 Override Pruning in activateGambit
  eng.resources.exotic = 50;
  assert.equal(eng.activateGambit('overclock_rep', true), false, 'R46: retired override overclock_rep must be blocked');
  assert.equal(eng.activateGambit('unfiltered_mut', true), false, 'R46: retired override unfiltered_mut must be blocked');
  assert.equal(eng.activateGambit('cannibalize', true), true, 'R46: active override cannibalize must remain allowed');

  // R52 Archive Interest & Transmutation discount + R53 Recession Plasmid Clear in _enterIntrospection
  eng.m25.presence.plas[0] = packPlasmid(2, 0, 0);
  eng.m25.presence.plasTTL[0] = 50;
  eng.m25.presence.archiveInterest[0] = 0.20;
  eng.resources.common = 20;
  const done = eng.transmuteCommonToUncommon(0, 1);
  assert.equal(done, 1);
  assert.equal(eng.resources.common, 12, 'R52: A=0.20 reduces transmute cost from 10 to 8');

  eng._enterIntrospection();
  assert.equal(eng.m25.presence.plas[0], 0, 'R53: _enterIntrospection must clear plasmids on recession');
  assert.ok(eng.m25.presence.archiveInterest[0] > 0 && eng.m25.presence.archiveInterest[0] <= 0.20 + 1e-6, 'R52: archiveInterest updated');
});

// 3. S1-S12 Strain Cards drafting & modifier wiring
test('M1-W03 S1-S12 Strain Cards in GAME.m25StrainCards, _getEligiblePool & _applyCardEffect', () => {
  const allS = [
    ...GAME.m25StrainCards.accumulation,
    ...GAME.m25StrainCards.hivemind,
    ...GAME.m25StrainCards.blueprint
  ];
  assert.equal(allS.length, 12, 'Must have exactly 12 Strain Cards S1-S12');
  const ids = new Set(allS.map(c => c.id));
  for (let n = 1; n <= 12; n++) assert.ok(ids.has(`S${n}`), `Missing S${n}`);

  // Flag-off: _getEligiblePoolCards must NOT include S1-S12
  const offEng = new NMBEngine(12345, { m25: false });
  const offPool = [
    ...offEng._getEligiblePoolCards('accumulation', 2),
    ...offEng._getEligiblePoolCards('hivemind', 2),
    ...offEng._getEligiblePoolCards('blueprint', 2)
  ];
  assert.equal(offPool.some(c => c.m25Card), false, 'Flag-off must never expose S1-S12');

  // Flag-on: _getEligiblePoolCards includes S1-S12 at late era
  const onEng = new NMBEngine(12345, { m25: true });
  const onPool = [
    ...onEng._getEligiblePoolCards('accumulation', 2),
    ...onEng._getEligiblePoolCards('hivemind', 2),
    ...onEng._getEligiblePoolCards('blueprint', 2)
  ];
  const m25Found = onPool.filter(c => c.m25Card);
  assert.equal(m25Found.length, 12, 'Flag-on late era must expose all 12 S1-S12 cards');

  // Apply all 12 cards and verify mods updated
  for (const card of allS) onEng._applyCardEffect(card.effect, 1);
  assert.ok(onEng.m25.mods.plasmidProbAdd > 0);
  assert.equal(onEng.m25.mods.plasmidMaxTransfers, 2);
  assert.equal(onEng.m25.mods.fixationCarriers, 24);
  assert.equal(onEng.m25.mods.unlocksPhage, true);
  assert.equal(onEng.m25.mods.crisprSec, 240);
  assert.equal(onEng.m25.mods.myceliaFrag, 0.08);
  assert.equal(onEng.m25.mods.slingCountAdd, 4);
  assert.equal(onEng.m25.mods.slingCdSec, 45);
  assert.equal(onEng.m25.mods.minChainLinks, 112);
  assert.equal(onEng.m25.mods.retractBothHalves, true);
  assert.equal(onEng.m25.mods.conversionDeposit, 8);
  assert.ok(Math.abs(onEng.m25.mods.volatileDecayMult - 1.20) < 1e-6);
  assert.ok(Math.abs(onEng.m25.mods.sporeWakeFidDelta - (-0.02)) < 1e-6);
  assert.ok(Math.abs(onEng.m25.mods.aberrMult - 1.10) < 1e-6);
  assert.ok(Math.abs(onEng.m25.mods.phageTtlMult - 0.50) < 1e-6);
  assert.ok(Math.abs(onEng.m25.mods.edgeUpkeepMult - 0.90) < 1e-6);
  assert.ok(Math.abs(onEng.m25.mods.speedMult - 0.95) < 1e-6);
});

// 4. R55 Living Probe Chains + Orbital Trophallaxis + Pilobolus Whip-Sling + E38/E39/E40
test('M1-W04 R55 Living Probe Chains, Orbital Trophallaxis mass conservation, Whip-Sling & E38-E40', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.phase = 'accumulation';
  const pool = eng.m25.swarm64k;
  const chains = eng.m25.chains;

  // Seed rockMassMu[0] = 5000 mu (5.0 Rare)
  eng.m25.rockMassMu[0] = 5000;
  const initRare = eng.resources.rare;

  // Create chain #0 (<= 2 per faction)
  const c0 = createLivingChain(eng, 0, 0.0, 0.0, 0, 0, 1);
  const c1 = createLivingChain(eng, 0, 0.2, 0.0, 1, 0, 1);
  const c2 = createLivingChain(eng, 0, 0.4, 0.0, 2, 0, 1);
  assert.ok(c0 >= 0 && c1 >= 0);
  assert.equal(c2, -1, 'Enforce <= 2 chains per faction');

  // Attach 100 probes to c0
  const attached = [];
  for (let i = 0; i < 100; i++) {
    const p = spawnSwarm64kProbe(pool, 0.0, i * 0.002, 0, 0, 0, 0);
    assert.equal(attachProbeToChain(eng, c0, p), true);
    attached.push(p);
  }
  assert.equal(chains.linkCount[c0], 100);
  assert.equal(countOrphanChainProbes(eng), 0);

  // E40: Plasmid intact on CHAIN carrier, transfer blocked while in CHAIN
  const pSrc = attached[10];
  const pDst = attached[11];
  eng.m25.presence.plas[pSrc] = packPlasmid(3, 0, 0);
  eng.m25.presence.plasTTL[pSrc] = 80;
  const xfer = tryTransferPlasmid(
    eng.m25.presence, pSrc, pDst, 0,
    Boolean(pool.vboPacked[pSrc] & 0x08000000),
    Boolean(pool.vboPacked[pDst] & 0x08000000),
    false, 0.01
  );
  assert.equal(xfer, false, 'E40: plasmid transfer must be blocked in CHAIN');
  assert.notEqual(eng.m25.presence.plas[pSrc], 0, 'E40: carrier plasmid stays intact');

  // Orbital Trophallaxis steps: debit strictly from rockMassMu[0] and credit player stock
  for (let t = 0; t < 50; t++) stepM25Chains(eng, 0.1);
  const inFlight = chains.packetMassMu[c0];
  assert.equal(
    chains.totalDebitedMu,
    chains.totalCreditedMu + chains.totalRefundedMu + inFlight,
    'Orbital Trophallaxis must conserve mass with 0 drift'
  );
  assert.equal(5000 - eng.m25.rockMassMu[0], chains.totalDebitedMu - chains.totalRefundedMu);
  assert.ok(eng.resources.rare > initRare, 'Delivered packet must credit faction Rare stock');

  // E39: Start Whip-Sling charge, break mid-charge -> cancels charge WITHOUT consuming slingCd
  assert.equal(triggerWhipSling(eng, c0), true, 'Whip-Sling triggers with >= 96 links');
  stepM25Chains(eng, 1.0); // 1.0 s < 3.0 s charge
  assert.equal(chains.slingCharging[c0], 1);
  // Kill link 40 -> same-tick prefix-alive scan breaks c0 at k=40
  pool.vboPacked[attached[40]] = (pool.vboPacked[attached[40]] & (~0x08000000)) >>> 0;
  stepM25Chains(eng, 0.1);
  assert.equal(chains.active[c0], 0, 'Chain broken on same tick');
  assert.equal(chains.slingCharging[c0], 0, 'E39: Whip-Sling charge cancelled');
  assert.equal(chains.slingCd[c0], 0, 'E39: Whip-Sling cooldown NOT consumed on break');
  assert.ok(chains.retCount === 40, `Lower half (< 40) retracts (got ${chains.retCount})`);
  assert.ok(chains.balCount === 59, `Upper half (> 40) goes ballistic (got ${chains.balCount})`);
  assert.equal(countOrphanChainProbes(eng), 0, '0 orphan CHAIN probes after break');

  // Advance 2.5 s -> retracting probes finish and clear bit 27 (FREE)
  for (let t = 0; t < 25; t++) stepM25Chains(eng, 0.1);
  assert.equal(chains.retCount, 0, 'Retracting probes finish within 2.0 s -> FREE');
  assert.equal(countOrphanChainProbes(eng), 0);

  // Successful Whip-Sling launch on c1 (>= 96 links, 3.0 s charge, 60 s CD, top 12 launched)
  for (let i = 0; i < 96; i++) {
    const p = spawnSwarm64kProbe(pool, 0.2, i * 0.002, 0, 0, 0, 0);
    attachProbeToChain(eng, c1, p);
  }
  assert.equal(triggerWhipSling(eng, c1), true);
  for (let t = 0; t < 31; t++) stepM25Chains(eng, 0.1);
  assert.equal(chains.linkCount[c1], 84, 'Top 12 links launched by Pilobolus Whip-Sling');
  assert.ok(chains.slingCd[c1] > 55 && chains.slingCd[c1] <= 60, '60 s cooldown applied');
  assert.ok(chains.lastLaunchEvent && chains.lastLaunchEvent.launched === 12);

  // E38: Anchor conquered -> immediate break at k=0 on same tick, 0 orphans
  markChainAnchorConquered(chains, c1);
  stepM25Chains(eng, 0.1);
  assert.equal(chains.active[c1], 0, 'E38: anchor conquest breaks chain at k=0');
  assert.equal(countOrphanChainProbes(eng), 0, 'E38: 0 orphan CHAIN probes');
});

// 5. Single defAdv = min(4.0, product) clamp in combat.js
test('M1-W05 Single defAdv <= 4.0 defender clamp incorporates R52 Biofilm, R52 Quorum & R65 Quarry Cover', () => {
  const base = computeM25ClampedDefAdv(1.0, 1.0, 0, false, false, 0);
  assert.equal(base, 1.0);

  const quarryOnly = computeM25ClampedDefAdv(1.0, 1.0, 0, false, true, 0);
  assert.ok(Math.abs(quarryOnly - 1.15) < 1e-6);

  const quorumQuarry = computeM25ClampedDefAdv(1.0, 1.0, 0, true, true, 0);
  assert.ok(Math.abs(quorumQuarry - 1.25 * 1.15) < 1e-6);

  // Stacking ALL defensive multipliers (1.5 * 4.0 * 1.43 * 1.25 * 1.15 * 1.33 >> 4.0) MUST clamp to exact 4.0
  const stacked = computeM25ClampedDefAdv(1.5, 4.0, 100, true, true, 0.25);
  assert.equal(stacked, 4.0, 'Single defAdv clamp must cap product strictly at 4.0');
});

// 6. Full serializeM25 / restoreM25 round-trip + hostile clamping + E54 migration
test('M1-W06 Full serializeM25/restoreM25 round-trip (presence, coop, engines, chains, ngPlus, mods) & hostile clamping', () => {
  const eng = new NMBEngine(20261209, { m25: true, playerSpecies: 'mycelia' });
  eng.phase = 'accumulation';
  eng.m25.focalChargeQ = 444;
  eng.m25.presence.quarryDepth[10] = 9;
  eng.m25.presence.archiveInterest[0] = 0.18;
  eng.m25.engines.myceliaMigrations[0] = 1;
  eng.m25.engines.myceliaFrag[0] = 0.12;
  eng.m25.coop.spireProgress = 640;
  eng.m25.coop.spireDecodedBy = 0;
  eng.m25.mutators = ['TIDAL', 'BOMB'];
  eng.m25.ngPlus = { cycle: 2, starType: 'BINARY', binarySun: true };
  eng.m25.mods.unlocksPhage = true;
  eng.m25.mods.slingCdSec = 45;

  const savedJson = eng.serialize();
  const loaded = NMBEngine.safeLoad(savedJson);
  assert.ok(loaded);
  assert.equal(loaded.m25.enabled, true);
  assert.equal(loaded.m25.focalChargeQ, 444);
  assert.equal(loaded.m25.presence.quarryDepth[10], 9);
  assert.ok(Math.abs(loaded.m25.presence.archiveInterest[0] - 0.18) < 1e-5);
  assert.equal(loaded.m25.engines.myceliaMigrations[0], 1);
  assert.ok(Math.abs(loaded.m25.engines.myceliaFrag[0] - 0.12) < 1e-5);
  assert.equal(loaded.m25.coop.spireProgress, 640);
  assert.equal(loaded.m25.coop.spireDecodedBy, 0);
  assert.deepEqual(loaded.m25.mutators, ['TIDAL', 'BOMB']);
  assert.equal(loaded.m25.ngPlus.cycle, 2);
  assert.equal(loaded.m25.ngPlus.starType, 'BINARY');
  assert.equal(loaded.m25.ngPlus.binarySun, true);
  assert.equal(loaded.m25.mods.unlocksPhage, true);
  assert.equal(loaded.m25.mods.slingCdSec, 45);

  // Hostile input clamping
  const hostile = JSON.parse(savedJson);
  hostile.m25.quarryDepth[10] = 999;
  hostile.m25.archiveInterest[0] = 99.0;
  hostile.m25.myceliaMigrations[0] = 50;
  hostile.m25.myceliaFrag[0] = 5.0;
  hostile.m25.spireProgress = -400;
  hostile.m25.mutators = ['TIDAL', 'INVALID_HACK', '<script>'];
  hostile.m25.ngPlus = { cycle: -5, starType: 'HACK', binarySun: 1 };
  const clamped = NMBEngine.safeLoad(JSON.stringify(hostile));
  assert.equal(clamped.m25.presence.quarryDepth[10], 15);
  assert.equal(clamped.m25.presence.archiveInterest[0], 0.25);
  assert.equal(clamped.m25.engines.myceliaMigrations[0], 2);
  assert.ok(Math.abs(clamped.m25.engines.myceliaFrag[0] - 0.24) < 1e-5);
  assert.equal(clamped.m25.coop.spireProgress, 0);
  assert.deepEqual(clamped.m25.mutators, ['TIDAL']);
  assert.equal(clamped.m25.ngPlus.cycle, 0);
  assert.equal(clamped.m25.ngPlus.starType, 'G');
});

// 7. Randomized property regression tests across the 5 cleanroom-audited modules
test('M1-W07 Randomized property regression tests across m25, swarm64k, m25_presence, m25_coop_avatar & m25_engines', () => {
  const rng = createRng(987654321);
  const eng = new NMBEngine(20261209, { m25: true });
  const pool = createSwarm64kPool(4096);
  pool.activeHives = 4;

  // Property A (swarm64k): random spawn/kill sequences preserve highWater === activeCount & factionCounts sum === activeCount
  for (let step = 0; step < 300; step++) {
    if (rng() < 0.65) {
      const f = (rng() * 4) | 0;
      spawnSwarm64kProbe(pool, rng() * 2 - 1, rng() * 1.6 - 0.8, f, (rng() * 6) | 0, (rng() * 5) | 0, 0);
    } else if (pool.activeCount > 0) {
      const idx = (rng() * pool.activeCount) | 0;
      killSwarm64kProbe(pool, idx);
    }
    assert.equal(pool.highWater, pool.activeCount);
    let facSum = 0;
    for (let f = 0; f < 4; f++) facSum += pool.factionCounts[f];
    assert.equal(facSum, pool.activeCount);
  }

  // Property B (m25_presence): quarry excavation is monotone and floorH >= -0.015; archiveInterest in [0, 0.20]
  for (let i = 0; i < 40; i++) {
    const wx = rng() * 1.8 - 0.9;
    const wy = rng() * 1.4 - 0.7;
    const r1 = excavateQuarryCell(eng, wx, wy, 1);
    const r2 = excavateQuarryCell(eng, wx, wy, 2);
    assert.ok(r2.depth >= r1.depth && r2.depth <= 15);
    assert.ok(r2.floorH >= -0.015 - 1e-6);
    const a = stepArchiveInterestWindow(eng.m25.presence, 0, rng());
    assert.ok(a >= 0 && a <= 0.20 + 1e-6);
  }

  // Property C (m25_coop_avatar): Q16 imprint scoring always returns valid aspect 0..4 and finite Q16 scores
  for (let i = 0; i < 40; i++) {
    const rc = [0, 1, 2, 3, 4, 5].map(() => (rng() * 20) | 0);
    const sf = [0, 1, 2, 3, 4].map(() => rng());
    const res = scoreAvatarImprint(rc, sf);
    assert.ok(res.aspectIdx >= 0 && res.aspectIdx <= 4);
    for (let a = 0; a < 5; a++) assert.ok(res.scoresQ16[a] >= 0);
  }

  // Property D (m25_engines): Mycelial leach never drives traceMu < 0; mass ledger rejects negative/unbalanced
  for (let i = 0; i < 60; i++) {
    const bIdx = (rng() * 192) | 0;
    const tIdx = (rng() * 3) | 0;
    const before = eng.m25.traceMu[bIdx * 3 + tIdx];
    const took = stepMycelialLeachBlock(eng, 0, bIdx, tIdx, 1 + ((rng() * 6) | 0), rng() * 1.5, 1.0 + rng(), 0.5);
    const after = eng.m25.traceMu[bIdx * 3 + tIdx];
    assert.ok(took >= 0 && after >= 0 && before - after === took);
  }
  assert.equal(verifyPlanetMassLedger({ M0: 1000, rockIn: 200, veins: 700, traceMu: 500 }).balanced, true);
  assert.equal(verifyPlanetMassLedger({ M0: 1000, rockIn: 200, veins: 700, traceMu: 501 }).balanced, false);

  // Property E (m25 flow): sampleM25Flow never returns NaN
  const out = { dx: 0, dy: 0, dist: 0 };
  requestM25FlowGoal(eng, 'core:0', 0, 0, false, 0);
  stepM25FlowField(eng, 256);
  for (let i = 0; i < 40; i++) {
    sampleM25Flow(eng, 'core:0', rng() * 2 - 1, rng() * 1.7 - 0.85, out);
    assert.ok(Number.isFinite(out.dx) && Number.isFinite(out.dy) && Number.isFinite(out.dist));
  }
});

// 8. Regression: CHAIN+CHAIN swap-remove aliasing, BIT_AIRBORNE balProbe protection & remapping, k=0 break innocent probe
test('M1-W08 Regression: CHAIN+CHAIN swap-remove aliasing, BIT_AIRBORNE balProbe swap & k=0 break safety', () => {
  const BIT_AIRBORNE = 0x00800000;
  const BIT_CHAIN = 0x08000000;

  // 8a. CHAIN + CHAIN swap-remove aliasing
  const eng = new NMBEngine(20261209, { m25: true });
  const pool = eng.m25.swarm64k;
  const chains = eng.m25.chains;
  pool.activeCount = 0;
  pool.highWater = 0;
  pool.factionCounts.fill(0);
  for (let i = 0; i < 10; i++) spawnSwarm64kProbe(pool, 0.05 * i, 0, 0, 0, 0, 0);
  const c0 = createLivingChain(eng, 0, 0, 0, -1, 0, 1);
  const c1 = createLivingChain(eng, 0, 0.2, 0, -1, 0, 1);
  assert.equal(attachProbeToChain(eng, c0, 2), true);
  assert.equal(attachProbeToChain(eng, c1, 9), true);

  killSwarm64kProbe(pool, 2, eng.m25._swapCb);
  assert.equal(chains.linkProbes[c0 * CHAIN_MAX_LINKS], -1, 'Killed CHAIN link invalidated before swap');
  assert.equal(chains.linkProbes[c1 * CHAIN_MAX_LINKS], 2, 'Moved CHAIN link remapped 9 -> 2');
  stepM25Chains(eng, 0.1);
  assert.equal(chains.active[c0], 0, 'Killed chain c0 must break on next step (no aliasing)');
  assert.equal(chains.active[c1], 1, 'Surviving chain c1 stays intact');
  assert.equal(countOrphanChainProbes(eng), 0);

  // 8b. BIT_AIRBORNE balProbe swap-remove & ground-step protection
  const engB = new NMBEngine(20261209, { m25: true });
  const poolB = engB.m25.swarm64k;
  const chainsB = engB.m25.chains;
  poolB.activeCount = 0;
  poolB.highWater = 0;
  poolB.factionCounts.fill(0);
  for (let i = 0; i < 10; i++) spawnSwarm64kProbe(poolB, 0.02 * i, 0, 0, 0, 0, 0);
  const cb = createLivingChain(engB, 0, 0, 0, -1, 0, 1);
  attachProbeToChain(engB, cb, 9);
  breakLivingChain(engB, cb, 0);
  assert.equal(chainsB.balCount, 1);
  assert.equal(chainsB.balProbe[0], 9);
  assert.ok((poolB.vboPacked[9] & BIT_AIRBORNE) !== 0);

  // stepSwarm64k must NOT overwrite ballistic [alt, phase]
  poolB.vboFloat[(9 << 2) + 2] = 0.42;
  stepSwarm64k(poolB, engB.m25.flow.slots, 0.1, engB.m25._swapCb);
  assert.ok(Math.abs(poolB.vboFloat[(9 << 2) + 2] - 0.42) < 1e-6, 'stepSwarm64k must preserve BIT_AIRBORNE alt');

  // Swap-remove probe 2 -> ballistic probe 9 moves to 2 and balProbe[0] remaps to 2
  killSwarm64kProbe(poolB, 2, engB.m25._swapCb);
  assert.equal(chainsB.balProbe[0], 2, 'balProbe[0] must remap 9 -> 2');
  for (let t = 0; t < 80; t++) stepM25Chains(engB, 0.1);
  assert.equal(chainsB.balCount, 0, 'Remapped ballistic probe lands cleanly');
  assert.equal(poolB.vboPacked[2] & BIT_AIRBORNE, 0, 'BIT_AIRBORNE cleared on landing (no stuck airborne)');

  // 8c. k=0 break with innocent swapped-in normal probe
  const engC = new NMBEngine(20261209, { m25: true });
  const poolC = engC.m25.swarm64k;
  const chainsC = engC.m25.chains;
  poolC.activeCount = 0;
  poolC.highWater = 0;
  poolC.factionCounts.fill(0);
  poolC.activeHives = 3;
  for (let i = 0; i < 3; i++) spawnSwarm64kProbe(poolC, 0, 0, 0, 0, 0, 0);
  spawnSwarm64kProbe(poolC, 0.3, 0.1, 2, 0, 0, 0);
  spawnSwarm64kProbe(poolC, 0.4, 0.1, 2, 0, 0, 0);
  const cc = createLivingChain(engC, 0, 0, 0, -1, 0, 1);
  attachProbeToChain(engC, cc, 0);
  attachProbeToChain(engC, cc, 1);
  attachProbeToChain(engC, cc, 2);
  // Kill link 0 without callback so innocent faction-2 probe 4 swaps into slot 0 (BIT_CHAIN===0)
  killSwarm64kProbe(poolC, 0, null);
  assert.equal((poolC.vboPacked[0] >>> 6) & 15, 2);
  assert.equal(poolC.vboPacked[0] & BIT_CHAIN, 0);
  stepM25Chains(engC, 0.1);
  assert.equal(chainsC.active[cc], 0);
  assert.equal(poolC.vboPacked[0] & BIT_AIRBORNE, 0, 'Innocent swapped-in normal probe must NOT be hijacked into ballistic');
  assert.equal(chainsC.balCount, 2, 'Only links 1 & 2 enter ballistic pool');
});

// 9. Regression: swarm64k NaN kill guard, coord sanitization & all-16-faction cell clearing
test('M1-W09 Regression: killSwarm64kProbe(NaN), spawn coord sanitization & fac >= activeHives cell clear', () => {
  const pool = createSwarm64kPool(64);
  pool.activeHives = 1;
  const p0 = spawnSwarm64kProbe(pool, 0.1, 0.1, 0);
  const p1 = spawnSwarm64kProbe(pool, 0.2, 0.2, 0);
  assert.equal(p0, 0);
  assert.equal(p1, 1);
  assert.equal(killSwarm64kProbe(pool, NaN), false, 'NaN idx must return false');
  assert.equal(killSwarm64kProbe(pool, 0.5), false, 'Non-integer idx must return false');
  assert.equal(pool.activeCount, 2, 'activeCount unchanged after NaN kill');
  assert.ok(Math.abs(pool.vboFloat[0] - 0.1) < 1e-6, 'Slot 0 uncorrupted after NaN kill');

  // Coordinate sanitization
  const pNeg = spawnSwarm64kProbe(pool, -100, -100, 0);
  const pNan = spawnSwarm64kProbe(pool, NaN, NaN, 0);
  const pInf = spawnSwarm64kProbe(pool, Infinity, -Infinity, 0);
  for (const idx of [pNeg, pNan, pInf]) {
    const x = pool.vboFloat[idx << 2];
    const y = pool.vboFloat[(idx << 2) + 1];
    assert.ok(Number.isFinite(x) && x >= -1.0 && x < 1.0, `Sanitized x=${x} must be in [-1, 1)`);
    assert.ok(Number.isFinite(y) && y >= -0.84 && y <= 0.84, `Sanitized y=${y} must be in [-0.84, 0.84]`);
  }

  // fac >= activeHives cellFactionCounts must clear on sliceIdx === 0 (no unbounded leak)
  const pool2 = createSwarm64kPool(64);
  pool2.activeHives = 0;
  spawnSwarm64kProbe(pool2, 0.0, 0.0, 2);
  stepSwarm64k(pool2, null, 0.1);
  stepSwarm64k(pool2, null, 0.1);
  stepSwarm64k(pool2, null, 0.1);
  const c = pool2.probeCell[0];
  assert.equal(pool2.cellFactionCounts[(2 << 11) + (2 << 10) + c], 1, 'fac=2 cell count must not leak across cycles');
});

// 10. Regression: safeLoadEngine ghost-probe fix, restoreM25(null) fcQ[0] sync, R54 species & zero-GC sunVec
test('M1-W10 Regression: safeLoadEngine zero ghost probes, restoreM25(null) fcQ[0] sync, R54 species & zero-GC sunVec', () => {
  // Ghost-probe leak check
  const orig = new NMBEngine(20261209, { m25: true });
  orig.phase = 'accumulation';
  for (let t = 0; t < 20; t++) orig.step(0.1);
  const loaded1 = NMBEngine.safeLoad(orig.serialize());
  assert.equal(loaded1.m25.swarm64k.activeCount, loaded1.activeCount, 'Zero ghost probes after safeLoad');
  const loaded2 = NMBEngine.safeLoad(loaded1.serialize());
  assert.equal(loaded2.m25.swarm64k.activeCount, loaded1.m25.swarm64k.activeCount, 'Idempotent swarm64k count across reloads');

  // restoreM25(eng, null) fcQ[0] sync
  const mig = new NMBEngine(20261209, { m25: true });
  mig.phase = 'accumulation';
  mig.m25.presence.fcQ[0] = 111;
  restoreM25(mig, null);
  assert.equal(mig.m25.focalChargeQ, 300);
  assert.equal(mig.m25.presence.fcQ[0], 300, 'restoreM25(null) must sync presence.fcQ[0] to 300');
  mig.step(0.1);
  assert.ok(mig.m25.focalChargeQ >= 295 && mig.m25.focalChargeQ <= 305, 'Next step must not revert focalChargeQ to stale 111');

  // R54 species selection
  const myc = new NMBEngine(20261209, { m25: true, playerSpecies: 'mycelia' });
  assert.equal(myc.playerSpecies.id, 'mycelia');
  const myx = new NMBEngine(20261209, { m25: true, playerSpecies: 'myxococcus' });
  assert.equal(myx.playerSpecies.id, 'myxococcus');

  // Zero-GC sunVec identity preserved across ticks
  const svRef = myc.m25.sunVec;
  myc.phase = 'accumulation';
  myc.step(0.1);
  assert.equal(myc.m25.sunVec, svRef, 'sunVec must be mutated in place without per-tick allocation');
});

// 11. Regression: m25_engines claimOrbitalRock(-1)/OOB, launchEndospore(1e39) & UTF-8 >25KB replay
test('M1-W11 Regression: claimOrbitalRock(-1/OOB), launchEndospore(1e39) & validateReplayPayload UTF-8 byte cap', () => {
  const es = initM25EnginesState();
  assert.equal(claimOrbitalRock(es, 1, 0, 5), true);
  assert.equal(claimOrbitalRock(es, 2, 0, -1), false, 'Negative windowNum must be rejected and not steal rival claim');
  assert.equal(es.rockOwner[0], 1, 'Rival claim on rock 0 must remain intact');
  assert.equal(claimOrbitalRock(es, 0, -1, 5), false, 'Negative rockIdx must be rejected');
  assert.equal(claimOrbitalRock(es, 0, 8, 5), false, 'OOB rockIdx >= 8 must be rejected');
  assert.equal(claimOrbitalRock(es, 0, NaN, 5), false, 'NaN rockIdx must be rejected');

  assert.equal(launchEndospore(es, 0, 0, 1e39, 0, 1e39, 0, 0.5), -1, 'Float32-overflow coords must be rejected');

  const multiBytePayload = JSON.stringify({
    m25Version: M25_VERSION,
    seed: 1,
    mutators: ['🚀'.repeat(9000)],
    inputs: []
  });
  assert.ok(multiBytePayload.length <= 25600, 'UTF-16 length <= 25600');
  assert.ok(Buffer.byteLength(multiBytePayload, 'utf8') > 25600, 'UTF-8 byte length > 25600');
  const res = validateReplayPayload(multiBytePayload);
  assert.equal(res.ok, false, 'UTF-8 > 25600 bytes must be rejected');
  assert.equal(res.reason, 'too_large');
});

// 12. Regression: 100-tick live sim with R54 mycelia & myxococcus lineages (0 NaNs)
test('M1-W12 Regression: 100-tick live sim with mycelia & myxococcus has 0 NaN coords, 0 NaN resources & finite perf.simMs', () => {
  for (const spId of ['mycelia', 'myxococcus']) {
    const eng = new NMBEngine(20261209, { m25: true, playerSpecies: spId });
    assert.equal(eng.playerSpecies.id, spId, `Expected playerSpecies ${spId}`);
    assert.ok(Number.isFinite(eng.playerSpecies.harvestMult) && eng.playerSpecies.harvestMult > 0);
    assert.ok(Number.isFinite(eng.playerSpecies.speedMult) && eng.playerSpecies.speedMult > 0);
    assert.ok(Number.isFinite(eng.playerSpecies.lifespanMult) && eng.playerSpecies.lifespanMult > 0);
    eng.phase = 'accumulation';
    for (let t = 0; t < 100; t++) {
      eng.step(0.1);
      assert.ok(Number.isFinite(eng.m25.perf.simMs) && eng.m25.perf.simMs > 0, `${spId} tick ${t}: perf.simMs finite > 0`);
    }
    let nanCoords = 0;
    for (let i = 0; i < eng.activeCount; i++) {
      if (!Number.isFinite(eng.px[i]) || !Number.isFinite(eng.py[i])) nanCoords++;
    }
    const pool = eng.m25.swarm64k;
    for (let i = 0; i < pool.activeCount; i++) {
      const off = i << 2;
      if (!Number.isFinite(pool.vboFloat[off]) || !Number.isFinite(pool.vboFloat[off + 1])) nanCoords++;
    }
    assert.equal(nanCoords, 0, `${spId}: 0 NaN probe coordinates after 100 ticks`);

    let nanRes = 0;
    for (const k of Object.keys(eng.resources)) {
      if (!Number.isFinite(eng.resources[k])) nanRes++;
    }
    assert.equal(nanRes, 0, `${spId}: 0 NaN resources after 100 ticks`);
    assert.ok(Number.isFinite(eng.energy), `${spId}: finite energy after 100 ticks`);
  }
});

// 13. Regression: m25_chains Number.isInteger guards reject NaN & floats without corrupting state
test('M1-W13 Regression: m25_chains rejects NaN/float IDs & indices without corrupting totalChainProbes or linkCount', () => {
  const BIT_CHAIN = 0x08000000;
  const eng = new NMBEngine(20261209, { m25: true });
  const pool = eng.m25.swarm64k;
  const chains = eng.m25.chains;
  pool.activeCount = 0;
  pool.highWater = 0;
  pool.factionCounts.fill(0);
  spawnSwarm64kProbe(pool, 0.0, 0.0, 0, 0, 0, 0);
  spawnSwarm64kProbe(pool, 0.1, 0.0, 0, 0, 0, 0);

  assert.equal(createLivingChain(eng, NaN, 0, 0), -1, 'NaN faction rejected');
  assert.equal(createLivingChain(eng, 0.5, 0, 0), -1, 'Float faction rejected');
  assert.equal(createLivingChain(eng, 0, NaN, 0), -1, 'NaN anchorX rejected');

  const c0 = createLivingChain(eng, 0, 0.0, 0.0, 0, 0, 1);
  assert.ok(c0 >= 0);

  assert.equal(attachProbeToChain(eng, c0, NaN), false, 'attachProbeToChain(c0, NaN) rejected');
  assert.equal(attachProbeToChain(eng, c0, 0.5), false, 'attachProbeToChain(c0, 0.5) rejected');
  assert.equal(attachProbeToChain(eng, NaN, 0), false, 'attachProbeToChain(NaN, 0) rejected');
  assert.equal(attachProbeToChain(eng, 0.5, 0), false, 'attachProbeToChain(0.5, 0) rejected');
  assert.equal(chains.linkCount[c0], 0, 'linkCount stays 0 after rejected attaches');
  assert.equal(chains.totalChainProbes, 0, 'totalChainProbes stays 0 after rejected attaches');
  assert.equal(pool.vboPacked[0] & BIT_CHAIN, 0, 'Slot 0 BIT_CHAIN remains 0');

  assert.equal(attachProbeToChain(eng, c0, 0), true, 'Valid attach succeeds');
  assert.equal(chains.linkCount[c0], 1);
  assert.equal(chains.totalChainProbes, 1);

  assert.deepEqual(breakLivingChain(eng, NaN, 0), { broken: false, retracted: 0, ballistic: 0 });
  assert.deepEqual(breakLivingChain(eng, 0.5, 0), { broken: false, retracted: 0, ballistic: 0 });
  assert.deepEqual(breakLivingChain(eng, c0, NaN), { broken: false, retracted: 0, ballistic: 0 });
  assert.deepEqual(breakLivingChain(eng, c0, 0.5), { broken: false, retracted: 0, ballistic: 0 });
  assert.equal(chains.active[c0], 1, 'Chain stays active after rejected breaks');
  assert.equal(chains.linkCount[c0], 1, 'linkCount intact after rejected breaks');
  assert.equal(chains.totalChainProbes, 1, 'totalChainProbes remains finite 1 (never NaN)');

  markChainAnchorConquered(chains, NaN);
  markChainAnchorConquered(chains, 0.5);
  assert.equal(chains.anchorConquered[c0], 0, 'anchorConquered untouched by NaN/float');

  assert.equal(triggerWhipSling(eng, NaN), false, 'triggerWhipSling(NaN) rejected');
  assert.equal(triggerWhipSling(eng, 0.5), false, 'triggerWhipSling(0.5) rejected');
  assert.equal(chains.slingCharging[c0], 0);
});

// 14. Regression: onSwarmProbeSwapped rejects negative fromIdx, toIdx < -1 & self-swap without corrupting chains
test('M1-W14 Regression: onSwarmProbeSwapped rejects negative indices & self-swap without reviving/corrupting links', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  const pool = eng.m25.swarm64k;
  const chains = eng.m25.chains;
  pool.activeCount = 0;
  pool.highWater = 0;
  pool.factionCounts.fill(0);
  const p0 = spawnSwarm64kProbe(pool, 0.0, 0.0, 0, 0, 0, 0);
  const p1 = spawnSwarm64kProbe(pool, 0.1, 0.0, 0, 0, 0, 0);
  const p2 = spawnSwarm64kProbe(pool, 0.2, 0.0, 0, 0, 0, 0);

  const c0 = createLivingChain(eng, 0, 0.0, 0.0, 0, 0, 1);
  const c1 = createLivingChain(eng, 0, 0.2, 0.0, 1, 0, 1);
  assert.equal(attachProbeToChain(eng, c0, p0), true);
  assert.equal(attachProbeToChain(eng, c0, p1), true);
  assert.equal(attachProbeToChain(eng, c1, p2), true);

  // Valid kill of p1 -> linkProbes[0..1] = [0, -1]
  onSwarmProbeSwapped(chains, p1, -1);
  assert.equal(chains.linkProbes[c0 * CHAIN_MAX_LINKS], p0);
  assert.equal(chains.linkProbes[c0 * CHAIN_MAX_LINKS + 1], -1);

  // Negative fromIdx (-1) must NOT destroy live p0 or revive dead -1 slot
  onSwarmProbeSwapped(chains, -1, p0);
  assert.equal(chains.linkProbes[c0 * CHAIN_MAX_LINKS], p0, 'fromIdx=-1 must not destroy live link');
  assert.equal(chains.linkProbes[c0 * CHAIN_MAX_LINKS + 1], -1, 'fromIdx=-1 must not revive dead sentinel');

  // toIdx < -1 (-2) must NOT write -2 into linkProbes
  onSwarmProbeSwapped(chains, p2, -2);
  assert.equal(chains.linkProbes[c1 * CHAIN_MAX_LINKS], p2, 'toIdx=-2 must be rejected');

  // Self-swap (fromIdx === toIdx) must be a no-op and NOT wipe live p0 to -1
  onSwarmProbeSwapped(chains, p0, p0);
  assert.equal(chains.linkProbes[c0 * CHAIN_MAX_LINKS], p0, 'Self-swap must not wipe live link');
});

// 15. Regression: stepSwarm64k active===0 clears ghost cell counts, dirtyFacMask, contestedCount & pendingCasualties
test('M1-W15 Regression: stepSwarm64k active===0 clears cellTotalCounts, cellFactionCounts, cellCasualtyQuota & counters', () => {
  const pool = createSwarm64kPool(4096);
  pool.activeHives = 4;
  pool.halfRateParity = true; // K = 2

  for (let i = 0; i < 200; i++) {
    spawnSwarm64kProbe(pool, 0.0, 0.0, i & 15, 0, 0, 0);
  }
  for (let t = 0; t < 3; t++) {
    stepSwarm64k(pool, null, 0.05);
  }
  assert.ok(pool.dirtyCellCount > 0, 'Precondition: dirtyCellCount > 0 before wipe');
  assert.ok(pool.dirtyFacMask !== 0, 'Precondition: dirtyFacMask non-zero before wipe');

  // Kill all probes so activeCount === 0
  while (pool.activeCount > 0) {
    killSwarm64kProbe(pool, pool.activeCount - 1);
  }
  assert.equal(pool.activeCount, 0);

  // Step tick 4 (active === 0)
  stepSwarm64k(pool, null, 0.05);
  assert.equal(pool.dirtyCellCount, 0, 'dirtyCellCount reset to 0 on active===0');
  assert.equal(pool.dirtyFacMask, 0, 'dirtyFacMask reset to 0 on active===0');
  assert.equal(pool.contestedCount, 0, 'contestedCount reset to 0 on active===0');
  assert.equal(pool.pendingCasualties, 0, 'pendingCasualties reset to 0 on active===0');

  let totSum = 0;
  for (let c = 0; c < pool.cellTotalCounts.length; c++) totSum += pool.cellTotalCounts[c];
  assert.equal(totSum, 0, 'cellTotalCounts fully cleared on active===0');

  let facSum = 0;
  let casSum = 0;
  for (let i = 0; i < pool.cellFactionCounts.length; i++) {
    facSum += pool.cellFactionCounts[i];
    casSum += pool.cellCasualtyQuota[i];
  }
  assert.equal(facSum, 0, 'cellFactionCounts fully cleared on active===0');
  assert.equal(casSum, 0, 'cellCasualtyQuota fully cleared on active===0');

  // Respawn 1 faction-0 probe and step on sliceIdx === 1 (tick 5 -> K=2, sliceIdx=1)
  spawnSwarm64kProbe(pool, 0.0, 0.0, 0, 0, 0, 0);
  stepSwarm64k(pool, null, 0.05);
  assert.equal(pool.contestedCount, 0, 'Respawned single probe sees zero ghost enemies');
  let highFacSum = 0;
  for (let f = 1; f < 16; f++) {
    const base = (f << 11) + (f << 10);
    for (let c = 0; c < 3072; c++) highFacSum += pool.cellFactionCounts[base + c];
  }
  assert.equal(highFacSum, 0, 'Factions 1..15 have zero ghost probes after respawn on sliceIdx===1');
});

// 16. Regression: breakLivingChain clamps breakK >= 2^31 to n without signed 32-bit wrap
test('M1-W16 Regression: breakLivingChain(eng, chainId, 3000000000) clamps k to n (retracted=n, ballistic=0)', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  const pool = eng.m25.swarm64k;
  pool.activeCount = 0;
  pool.highWater = 0;
  pool.factionCounts.fill(0);

  const c0 = createLivingChain(eng, 0, 0.0, 0.0, 0, 0, 1);
  assert.ok(c0 >= 0);
  for (let i = 0; i < 10; i++) {
    const p = spawnSwarm64kProbe(pool, 0.01 * i, 0.0, 0, 0, 0, 0);
    assert.equal(attachProbeToChain(eng, c0, p), true);
  }
  const res = breakLivingChain(eng, c0, 3000000000);
  assert.deepEqual(res, { broken: true, retracted: 10, ballistic: 0 }, 'breakK=3e9 must clamp to n=10 without int32 wrap');
});

// 17. Regression: stepSwarm64k active===0 clears stale cellCasualtyQuota for cells evicted from dirtyCells in prior epochs
test('M1-W17 Regression: active===0 clears evicted cellCasualtyQuota so respawned peaceful probes are never ghost-killed', () => {
  const pool = createSwarm64kPool(4096);
  pool.activeHives = 2;
  pool.halfRateParity = true; // K = 2
  const flowSlots = [{ ready: true, dirs: new Int8Array(M25_FLOW_CELLS * 2) }];

  // 1. Combat in Cell A (-0.5, 0.0) on tick 1 (sliceIdx=1) queues cellCasualtyQuota
  for (let i = 0; i < 40; i++) {
    spawnSwarm64kProbe(pool, -0.5, 0.0, 0, 0, 0, 0);
    spawnSwarm64kProbe(pool, -0.5, 0.0, 1, 0, 0, 0);
  }
  stepSwarm64k(pool, flowSlots, 1.0);
  assert.ok(pool.pendingCasualties > 0, 'Precondition: combat queued pendingCasualties');

  // 2. Move surviving probes to Cell B (0.5, 0.0) and step tick 2 (sliceIdx=0) -> Cell A evicted from dirtyCells
  for (let i = 0; i < pool.activeCount; i++) {
    pool.vboFloat[i << 2] = 0.5;
    pool.vboFloat[(i << 2) + 1] = 0.0;
  }
  stepSwarm64k(pool, flowSlots, 0.05);

  // 3. Extinction (activeCount === 0) + step tick 3
  while (pool.activeCount > 0) killSwarm64kProbe(pool, pool.activeCount - 1);
  stepSwarm64k(pool, flowSlots, 0.05);
  let residualCas = 0;
  for (let i = 0; i < pool.cellCasualtyQuota.length; i++) residualCas += pool.cellCasualtyQuota[i];
  assert.equal(residualCas, 0, 'All cellCasualtyQuota entries (including evicted cells) must be 0 after active===0');

  // 4. Spawn unrelated skirmish in Cell C (0.8, 0.5) + 8 peaceful fac-1 probes in uncontested Cell A (-0.5, 0.0)
  for (let i = 0; i < 20; i++) {
    spawnSwarm64kProbe(pool, 0.8, 0.5, 0, 0, 0, 0);
    spawnSwarm64kProbe(pool, 0.8, 0.5, 1, 0, 0, 0);
  }
  for (let i = 0; i < 8; i++) spawnSwarm64kProbe(pool, -0.5, 0.0, 1, 0, 0, 0);
  for (let t = 0; t < 4; t++) stepSwarm64k(pool, flowSlots, 1.0);

  let cellAFac1 = 0;
  for (let i = 0; i < pool.activeCount; i++) {
    const px = pool.vboFloat[i << 2];
    const fac = (pool.vboPacked[i] >>> 6) & 15;
    if (fac === 1 && px < 0.0) cellAFac1++;
  }
  assert.equal(cellAFac1, 8, 'All 8 peaceful fac-1 probes in uncontested Cell A must survive with zero ghost-kills');
});

console.log(`ALL_M25_M1_WIRING_TESTS_PASS (${passed}/${passed})`);
