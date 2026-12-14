import { GAME } from '../catalog.js';
import { initEngineState, stateMethods } from './state.js';
import { gridMethods } from './grid.js';
import { eventsMethods } from './events.js';
import { economyMethods } from './economy.js';
import { probesMethods } from './probes.js';
import { swarmMethods } from './swarm.js';
import { combatMethods } from './combat.js';
import { convergenceMethods } from './convergence.js';
import { saveMethods, safeLoadEngine, loadFromStorageEngine } from './save.js';
import { initSpaceState, createSystemBodies, spaceStateMethods } from './system/state.js';
import { ORBIT_SIN_LUT, ORBIT_COS_LUT, sampleOrbitPos, isSolarOccluded, computeHohmannWindow, spaceOrbitMethods } from './system/orbits.js';
import { dehydratePlanet, hydratePlanet, stepCompressedHeartbeat, resolvePlanetAssault, spaceHeartbeatMethods } from './system/heartbeat.js';
import { isSegmentOccludedByStar, spaceRelayMethods } from './system/relay.js';
import { spacePatrolMethods } from './system/patrol.js';
import { spaceO2SMethods } from './system/o2s.js';
import { formatDysonMetric, spaceDysonMethods } from './system/dyson.js';
import {
  M25_VERSION, M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_FLOW_MAX_GOALS, M25_UNREACHABLE, M25_NULL_PROBE,
  isM25On, initM25State, initM25MassLedgers, buildM25Passability, markAllM25FlowDirty,
  requestM25FlowGoal, stepM25FlowField, sampleM25Flow, worldToFlowCell
} from './m25.js';
import { stepSwarm64k, computeSunVector, isPointNightside, createSwarmDocSteer, refreshSwarmDocGoals } from './swarm64k.js';
import {
  stepFocalCoherenceTick, stepDoctrinePropagation, stepDoctrineFieldRebuild, emitDoctrineWave, M25_DOC_CORE_MOVE_TICKS
} from './m25_presence.js';
import { m25PlayerMethods } from './m25_player.js';
import { m25WorldMethods } from './m25_world.js';
import { stepRogueSchismCheck, stepM25Microbial, m25TryMyceliaMigration, resolveRegionalEcotype, m25StepRogueSchism } from './m25_engines.js';
import { stepM25Chains } from './m25_chains.js';
import { stepM4Tick, coldCognitionAt, getFluxAtWorld, routeXp, commitOrientation, registerM4EngineCtor } from './m4.js';

export { createRng, createRngStreams } from './rng.js';
export {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ROLE_COLLECTION, ROLE_EXPANSION, ROLE_AGGRESSION, ROLE_CONSOLIDATION, ROLE_IMPROVISATION,
  ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  ACT_MAT, ACT_CHAIN, ACT_BALLISTIC,
  CARGO_ENERGY, CARGO_SALVAGE
} from './state.js';
export { SIM_X_ASPECT, samplePlanetGeography } from './grid.js';
export { softCap } from './economy.js';
export { lutPow18 } from './swarm.js';
export { computeM25ClampedDefAdv } from './combat.js';
export {
  initSpaceState, createSystemBodies,
  ORBIT_SIN_LUT, ORBIT_COS_LUT, sampleOrbitPos, isSolarOccluded, computeHohmannWindow,
  dehydratePlanet, hydratePlanet, stepCompressedHeartbeat, resolvePlanetAssault,
  isSegmentOccludedByStar, formatDysonMetric
};
export {
  M25_VERSION, M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_FLOW_MAX_GOALS, M25_UNREACHABLE, M25_NULL_PROBE,
  isM25On, initM25State, initM25MassLedgers, buildM25Passability, markAllM25FlowDirty,
  requestM25FlowGoal, stepM25FlowField, sampleM25Flow, worldToFlowCell
};
export { requestM25FlowGoalMulti, M25_FLOW_MAX_SEEDS } from './m25.js';
export {
  SWARM64K_MAX, SWARM64K_NULL, SWARM64K_BLOCK_TARGET, SWARM64K_MAX_FACTIONS,
  packProbeWord, unpackProbeWord,
  createSwarm64kPool, getFactionSlotQuota, spawnSwarm64kProbe, killSwarm64kProbe,
  debitSwarm64kProbe, settleSwarm64kDebt, getSwarm64kExtraCount,
  stepSwarm64k, createSwarmDocSteer, setSwarmDocGoal, refreshSwarmDocGoals, createSwarmMessageFrame, createBlobWorkerUrl,
  computeSunVector, isPointNightside, applyNightsideSolarTrim
} from './swarm64k.js';
export {
  M25_CONTACT_HARVEST_R, M25_ACTIVE_OVERRIDES, M25_RETIRED_OVERRIDES,
  CELLFX_FC, CELLFX_AVATAR, CELLFX_QUARRY_COVER, CELLFX_DRIFT,
  packPlasmid, unpackPlasmid, initM25PresenceState,
  getQuarryRimAngle, canContactHarvest, excavateQuarryCell,
  rebuildDoctrineDistanceField, emitDoctrineWave, getEffectiveDoctrineAtCell,
  stepDoctrineFieldRebuild, stepDoctrinePropagation, computeDoctrineWaveTicks,
  M25_DOC_T_MIN, M25_DOC_T_MAX,
  isOverrideAllowedM25, computeFocalBandwidth, computeUnifiedBandwidth, stepFocalCoherenceTick,
  stepQuorumLockdownNode, stepArchiveInterestWindow, tryTransferPlasmid, clearPlasmidsOnRecession
} from './m25_presence.js';
export {
  ASM_SLOTS_PER_FAC, ASM_FREE, ASM_GATHER, ASM_ASSEMBLE, ASM_SEED,
  AVATAR_ASPECTS, M25_STRAIN_CARDS,
  getHelpersNeeded, initM25CoopState,
  openCooperativeAssembly, contributeAssemblyHelper, resolveAssemblyTimeout,
  scoreAvatarImprint, getAvatarMemoryLock, reabsorbAvatar,
  attemptPhageInjection, resolveBolideImpact, advancePrecursorSpireDecode,
  updateTruceFrontier, triggerRiftSeismicQuake, attemptStormSteering
} from './m25_coop_avatar.js';
export {
  ENDOSPORE_MAX, SPORE_FREE, SPORE_FLIGHT, SPORE_DORMANT,
  ECOTYPE_NONE, ECOTYPE_DEEP_EXCAVATOR, ECOTYPE_CRYO_HARDENED, ECOTYPE_ABYSSAL_SKIMMER,
  M25_LINEAGES, initM25EnginesState,
  resetMycelialLeachWindow, stepMycelialLeachBlock, verifyPlanetMassLedger,
  launchEndospore, stepEndospores, claimOrbitalRock,
  attemptMyceliaMigration, formatMutatorSeed, parseMutatorSeed,
  createReplayRecorder, recordReplayInput, validateReplayPayload,
  seedAbyssalThermalVents, harvestAbyssalVent,
  resolveRegionalEcotype, stepRogueSchismCheck
} from './m25_engines.js';
export {
  CHAIN_MAX_SLOTS, CHAIN_MAX_PER_FAC, CHAIN_MAX_LINKS, CHAIN_MAX_GLOBAL_PROBES,
  CHAIN_RETRACT_SEC, CHAIN_SLING_MIN_LINKS, CHAIN_SLING_CHARGE_SEC, CHAIN_SLING_CD_SEC,
  CHAIN_SLING_MAX_LAUNCH, CHAIN_V_MAX, CHAIN_V_ESC,
  initM25ChainsState, createLivingChain, attachProbeToChain, markChainAnchorConquered,
  breakLivingChain, triggerWhipSling, onSwarmProbeSwapped, stepM25Chains, countOrphanChainProbes
} from './m25_chains.js';
export {
  isM4On, classifyGazePing, capAttributionSources,
  placeHeliostat, worldToFluxSector, getFluxAtWorld,
  orientationBrief, buildDraftPool, commitOrientation,
  newIntelMatrix, stepIntel, killScouts, intelState,
  overlayLine, buildThinkingOverlayLines, matchupTagFor, tellsFor,
  cardCountersFor, progressiveDisclosureStage,
  isSignalSpoofUnlocked, spoofUsesLeft, activateSignalSpoof,
  InterruptBus, hasNightsideThermalSignature
} from './m4.js';

export class NMBEngine {
  constructor(seed = 20261209, config = {}) {
    initEngineState.call(this, seed, config);
  }

  step(rawDt, dilatedScale = 0) {
    const m25On = Boolean(this.m25 && this.m25.enabled);
    const _t0 = m25On ? performance.now() : 0;
    const promptOpen = Boolean(this.miraclePrompt || this.collapsePrompt);
    if (promptOpen && dilatedScale <= 0) {
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return; // Headless pause during decision beats
    }
    const dt = Math.min(0.1, rawDt) * (promptOpen ? dilatedScale : (this.phase === 'accumulation' ? this.speedMult : 1));

    this.totalTime += dt;
    this.phaseTime += dt;

    if (this.phase === 'orientation' && this.m4 && this.m4.enabled) {
      const dur = GAME.m4Config?.orientationDuration ?? 2.0;
      if (!this._uiModalOpen && this.phaseTime >= dur) {
        if (this.m4.orientationLocked && this.m4.orientationLocked[0] !== this.windowNum) {
          commitOrientation(this, 0, { direction: this.windowDirective || 'collection', scale: this.m4.swarmScale || 'swarm' });
        }
        this._enterIntrospection();
      }
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    if (this.phase === 'introspection' && this.m4 && this.m4.enabled) {
      const dur = GAME.m4Config?.introspectionAutoSec ?? 2.0;
      if (!this._uiModalOpen && this.phaseTime >= dur) {
        for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
          const list = this.introspectionPools?.[poolName] || [];
          const picks = this.introspectionPicks?.[poolName] || [];
          const need = Math.min(2, list.length);
          for (let s = 0; s < list.length && picks.length < need; s++) {
            if (!picks.includes(s)) this.pickPoolCard(poolName, s);
          }
        }
        this.confirmIntrospectionPools();
      }
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    if (this.phase === 'intro') {
      if (this.phaseTime >= GAME.pacing.introDuration) {
        this.phase = 'contemplation';
        this.phaseTime = 0;
        this.logEvent('Unit #0001 awakened — Contemplation begun', this.bivouacs[0].x, this.bivouacs[0].y);
      }
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    if (this.phase === 'contemplation') {
      if (this.phaseTime >= GAME.pacing.contemplationDuration) {
        this.phase = 'accumulation';
        this.phaseTime = 0;
        this._emitAudio('awakening', this.bivouacs[0]?.x ?? 0, this.bivouacs[0]?.y ?? 0, 1.0, this.windowNum, 0);
        this.logEvent(`Window ${this.windowNum} — Accumulation begun`, this.bivouacs[0].x, this.bivouacs[0].y);
      }
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    if (this.phase !== 'accumulation') {
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    // Rolling 0.5s net/s resource flow & silent bottleneck flags (O(playerCount) via _livePlayerSlots)
    this._internal.rateTimer += dt;
    if (this._internal.rateTimer >= 0.5) {
      const inv = 1 / this._internal.rateTimer;
      for (const r of GAME.resources) {
        const inst = (this.resources[r.id] - (this._prevRes[r.id] ?? this.resources[r.id])) * inv;
        this.resRates[r.id] = this.resRates[r.id] * 0.55 + inst * 0.45;
        this._prevRes[r.id] = this.resources[r.id];
      }
      this._internal.rateTimer = 0;
      for (const r of GAME.resources) this.activeCollectors[r.id] = 0;
      const lpSlots = this._livePlayerSlots;
      const lpCnt = this._livePlayerCount;
      for (let k = 0; k < lpCnt; k++) {
        const p = lpSlots[k];
        if (!this.alive[p] || this.faction[p] !== 0) continue;
        const ni = this.targetNode[p];
        if (ni >= 0 && this.nodes[ni]) {
          const rid = GAME.resources[this.nodes[ni].tier]?.id;
          if (rid) this.activeCollectors[rid]++;
        }
      }
      const cap = Math.max(1, this.getEffectiveCapacity());
      this.bottlenecks.energyLow = this.energy < this.energyCap * 0.25;
      this.bottlenecks.memoryFull = this.getArchiveUsed() / cap >= 0.92;
      this.bottlenecks.replicationStalled = this.resources.common < 8 && this.energyBrownout;
    }

    // Tick Gambits & Cooldowns (zero-GC fixed loop over GAME.gambits)
    const gambits = GAME.gambits;
    for (let g = 0; g < gambits.length; g++) {
      const gid = gambits[g].id;
      const a = this.activeGambits[gid];
      if (a > 0) this.activeGambits[gid] = a > dt ? a - dt : 0;
      const c = this.gambitCooldowns[gid];
      if (c > 0) this.gambitCooldowns[gid] = c > dt ? c - dt : 0;
    }
    if (this.integrationShock > 0) this.integrationShock = this.integrationShock > dt ? this.integrationShock - dt : 0;

    // Tick Delegation upward drift (R9, in-place zero-GC removal) & R19 Solar Storm scramble
    const pings = this.pings;
    if (pings.length > 0) {
      const driftPen = GAME.antiSnowball?.exhaustion?.driftPenalty ?? 0.15;
      const exhDriftMult = 1 + driftPen * (this.m2 ? (this.m2.windowExhaustion || 0) : 0);
      let m4DriftMult = 1.0;
      if (this.m4 && this.m4.enabled) {
        const core = this.bivouacs && this.bivouacs[0];
        const cold = coldCognitionAt(getFluxAtWorld(this, core ? core.x : 0, core ? core.y : 0));
        m4DriftMult *= cold.driftMult;
        if (this.m4.swarmScale === 'condensed') m4DriftMult *= (GAME.m4Config?.condensedDriftMult ?? 0.60);
      }
      const driftStep = GAME.delegation.baseDriftPerSec * (this.activeGambits.volatile_compress > 0 ? 1.5 : 1.0) * (1 - this.mods.driftCut) * exhDriftMult * m4DriftMult * dt;
      const stormScramble = this.weather.solarStormTimer > 0 && !this.mods.stormImmune;
      for (let k = pings.length - 1; k >= 0; k--) {
        let nd = pings[k].delegation + driftStep;
        if (stormScramble) {
          nd = Math.max(0.0, nd + (this.rng.swarm() - 0.5) * 0.30 * dt);
        }
        if (nd >= 0.99) pings.splice(k, 1);
        else pings[k].delegation = nd;
      }
    }

    // Tick Weather, Solar Storms & Tectonic Quakes (R19)
    this._tickWeather(dt);

    // Tick Active Blueprints diagnosis (R13: auto-discard flawed for Failure XP; move validated to volatileBuffer to free slot)
    const attnUsed = this.getGlobalAttentionUsed();
    for (let i = this.activeTrials.length - 1; i >= 0; i--) {
      const bp = this.activeTrials[i];
      bp.diagProgress += dt * (0.04 + attnUsed * 0.08) * this.mods.diagSpeed;
      if (bp.diagProgress >= 1.0 && !bp.diagnosed) {
        bp.diagnosed = true;
        bp.diagProgress = 1.0;
        if (bp.flawed) {
          const granted = this._grantFailureSchemaXp(14);
          this.logEvent(`FLAWED BLUEPRINT DIAGNOSED (${bp.id}) · DISCARDED (+${granted} FAILURE XP)`);
          this.activeTrials.splice(i, 1);
        } else {
          this.activeTrials.splice(i, 1);
          bp.decay = 1.0;
          this.volatileBuffer.push(bp);
          this.logEvent(`TRIAL VALIDATED (${bp.id}) · BUFFERED FOR INTROSPECTION (${bp.efficiency.toFixed(2)}×)`);
        }
      }
    }

    // Update Dim Memory lastSeen snapshot whenever a rival Core is under Live Vision (M9)
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (!rv.alive) continue;
      if (this.isLiveVisible(rv.x, rv.y)) {
        const hpPct = Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp || 280)) * 100)));
        if (!rv.lastSeen) {
          rv.lastSeen = {
            hpPct,
            probes: Math.round(rv.probes || 0),
            relays: rv.relays ? rv.relays.length : 0,
            caches: rv.caches ? rv.caches.length : 0,
            personality: rv.personality,
            drives: rv.drives ? { hunger: rv.drives.hunger, caution: rv.drives.caution, plasticity: rv.drives.plasticity } : null,
            chronicle: rv.chronicle ? rv.chronicle.slice(0, 8) : [],
            exhaustion: Math.round((rv.exhaustion || 0) * 100) / 100,
            lastExhaustPulse: rv.lastExhaustPulse || null,
            windowNum: this.windowNum,
            t: Math.round(this.totalTime)
          };
        } else {
          const ls = rv.lastSeen;
          ls.hpPct = hpPct;
          ls.probes = Math.round(rv.probes || 0);
          ls.relays = rv.relays ? rv.relays.length : 0;
          ls.caches = rv.caches ? rv.caches.length : 0;
          ls.personality = rv.personality;
          ls.exhaustion = Math.round((rv.exhaustion || 0) * 100) / 100;
          ls.lastExhaustPulse = rv.lastExhaustPulse || null;
          if (rv.drives) {
            if (!ls.drives) ls.drives = { hunger: 50, caution: 40, plasticity: 45 };
            ls.drives.hunger = rv.drives.hunger;
            ls.drives.caution = rv.drives.caution;
            ls.drives.plasticity = rv.drives.plasticity;
          }
          if (rv.chronicle && (!ls.chronicle || ls.chronicle.length !== Math.min(8, rv.chronicle.length) || ls.chronicle[0] !== rv.chronicle[0])) {
            ls.chronicle = rv.chronicle.slice(0, 8);
          }
          ls.windowNum = this.windowNum;
          ls.t = Math.round(this.totalTime);
        }
      }
    }

    // Tick Black-Box Signals
    for (let i = this.blackBoxes.length - 1; i >= 0; i--) {
      this.blackBoxes[i].ttl -= dt;
      if (this.blackBoxes[i].ttl <= 0) this.blackBoxes.splice(i, 1);
    }

    // Update scale tier (1a -> 1b -> 1c + low-orbit -> 1d + near-orbit)
    const lp = this.getLogicalPlayerProbes();
    if (lp >= 25000 || this.windowNum >= 8) this.scaleTier = 3;
    else if (lp >= 800 || this.windowNum >= 5) this.scaleTier = 2;
    else if (lp >= 25 || this.windowNum >= 2) this.scaleTier = 1;
    else this.scaleTier = 0;

    if (this.scaleTier >= 2 && !this.lowOrbitUnlocked) {
      this.lowOrbitUnlocked = true;
      this.logEvent('CONTINENTAL SCALE · LOW-ORBIT MINING UNLOCKED');
    }
    if (this.scaleTier >= 3 && !this.nearOrbitUnlocked) {
      this.nearOrbitUnlocked = true;
      this.logEvent('PLANETARY SCALE · NEAR-ORBIT RESOURCES UNLOCKED');
    }

    // R17 Low/Near-Orbit active rock orbital motion, line-of-sight tethering & mass extraction
    this._tickOrbitalNodes(dt);

    // Tick Delegation ping cooldown
    if (this.pingCooldown > 0) this.pingCooldown = Math.max(0, this.pingCooldown - dt);

    // Tick all pooled probes (Zero-GC SoA hot loop)
    this._tickProbes(dt);

    // Wave A5: Emergent Swarm Systems (R23 Mills/Lures, R24 Physarum Arteries, R25 Shimmer/Sink Balls, R26 Quarantine)
    this._tickEmergentSwarm(dt);

    // Phase A.5 (M2.5): Full live-loop stepping (flag-gated so flag-off hash is bit-identical)
    if (m25On) this._tickM25(dt);

    // Tick Rival Hivemind wars & Voluntary Surrender / Assimilation (R18)
    this._tickRivals(dt);

    // Wave A4: Convergence State Machine (3 Victory Routes, Dynamic Split, Sabotage & Holdouts — R33-R34)
    this._tickConvergence(dt);
    if (this.phase === 'victory') {
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    // Phase B Waves B0-B5: Star System Orbits, Heartbeats, Relays, Patrols, O2S & Dyson (only when Space is unlocked so Phase A hashes stay bit-identical)
    if (this.space && this.space.unlocked) {
      this._tickSpaceOrbits(dt);
      this._tickSpaceHeartbeats(dt);
      this._tickSpaceRelays(dt);
      this._tickSpacePatrols(dt);
      this._tickSpaceO2S(dt);
      this._tickSpaceDyson(dt);
    }

    // Check Core Overrun Reset (E1 / R22)
    if (this.coreHp <= 0 && m25On && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('SANDBOX')) {
      // R82 SANDBOX: observer-safe mode prevents collapse loss
      this.coreHp = 100;
      if (this.bivouacs && this.bivouacs[0]) this.bivouacs[0].hp = 100;
    } else if (this.coreHp <= 0 && m25On && GAME.m25x.engines && m25TryMyceliaMigration(this)) {
      // R54: Mycelia acentric Core migration replaces the overrun reset
    } else if (this.coreHp <= 0) {
      this.metaInsights.resets++;
      this.metaInsights.permanentCapacity += 10;
      this.metaInsights.fidelityFloor = Math.min(0.25, this.metaInsights.fidelityFloor + 0.03);
      this._deferredMiraclePrompt = null;
      this.phase = 'core_reset';
      this.logEvent('CORE OVERRUN · ENTERING DORMANCY WITH META-INSIGHTS');
      if (m25On) this.m25.perf.simMs = performance.now() - _t0;
      return;
    }

    // Check window end (solar terminator sweep complete; hold while a blocking decision prompt awaits player choice)
    if (this.phaseTime >= this.getWindowDuration() && !this.miraclePrompt && !this.collapsePrompt) {
      if (this.m4 && this.m4.enabled) {
        this._advanceNextWindow();
      } else {
        this._enterIntrospection();
      }
    }
    if (this.m4 && this.m4.enabled) {
      stepM4Tick(this, dt);
    }
    if (m25On) this.m25.perf.simMs = performance.now() - _t0;
  }

  _tickM25(dt) {
    const m = this.m25;
    m.tick = (m.tick + 1) | 0;
    const isTidal = Array.isArray(m.mutators) && m.mutators.includes('TIDAL');
    computeSunVector(this.totalTime, Boolean(this.config?.reducedMotion), isTidal, m.sunVec);
    if (GAME.m25x.flow) stepM25FlowField(this);
    if (GAME.m25x.realSwarm64k && m.swarm64k) {
      let aliveRivals = 0;
      if (this.rivals) {
        for (let r = 0; r < this.rivals.length; r++) {
          if (this.rivals[r] && this.rivals[r].alive) aliveRivals++;
        }
      }
      m.swarm64k.activeHives = 1 + aliveRivals;
      // 4A: player swarm probes follow their cell's doctrine (priority -> flow goal, risk -> speed and loss)
      let ds = null;
      if (GAME.m25x.presence && m.presence) {
        ds = m.swarmDoc || (m.swarmDoc = createSwarmDocSteer());
        ds.docCell = m.presence.docCell;
        if (ds.refreshTick < 0 || m.tick - ds.refreshTick >= GAME.m25Config.swarmDocRefreshTicks) {
          ds.refreshTick = m.tick;
          refreshSwarmDocGoals(this, ds);
        }
      }
      stepSwarm64k(m.swarm64k, m.flow.slots, dt, m._swapCb || null, ds);
      // R91 Regional Ecotypes: staggered slice updates bits 14-15 of vboPacked (zero per-tick allocations)
      const pool = m.swarm64k;
      const active = pool.activeCount;
      if (active > 0) {
        const maxSlice = 2048;
        const sliceCount = active <= maxSlice ? 1 : Math.ceil(active / maxSlice);
        const s0 = (m.tick % sliceCount) * maxSlice;
        const s1 = s0 + maxSlice < active ? s0 + maxSlice : active;
        const vboF = pool.vboFloat;
        const vboP = pool.vboPacked;
        const qDepthArr = m.presence ? m.presence.quarryDepth : null;
        const passMask = m.flow ? m.flow.passMask : null;
        const sunVec = m.sunVec;
        for (let i = s0; i < s1; i++) {
          const off = i << 2;
          const px = vboF[off];
          const py = vboF[off + 1];
          const cell = worldToFlowCell(px, py);
          const w = vboP[i];
          const qd = qDepthArr ? qDepthArr[cell] : 0;
          const isNight = sunVec ? isPointNightside(px, py, sunVec) : false;
          const isMarine = ((w >>> 24) & 1) !== 0 || (passMask ? (passMask[cell] & 4) !== 0 : false);
          const eco = resolveRegionalEcotype(qd, isNight, isMarine);
          vboP[i] = ((w & 0xFFFF3FFF) | ((eco & 3) << 14)) >>> 0;
        }
      }
    }
    if (GAME.m25x.presence && m.presence) {
      const pingSum = typeof this.getGlobalAttentionUsed === 'function' ? this.getGlobalAttentionUsed() : 0;
      const coreBesieged = Boolean(this.m2 && this.m2.playerCoreBesieged);
      const fcRes = stepFocalCoherenceTick(this, 0, pingSum, 1.0, coreBesieged);
      m.focalChargeQ = m.presence.fcQ[0];
      this._tickM25Doctrine(m.presence, m.tick);
      // S2 player core: Focal Coherence upkeep, Quorum Call / Avatar assemblies, Living Chain growth
      if (m.coop) this._tickM25Player(dt, fcRes);
    }
    if (GAME.m25x.engines && m.engines) {
      // R54: decrement Mycelia migration Exposed vulnerability ticks at 10 Hz
      const expTicks = m.engines.myceliaExposedTicks;
      if (expTicks) {
        for (let f = 0; f < expTicks.length; f++) {
          if (expTicks[f] > 0) expTicks[f]--;
        }
      }
      stepM25Microbial(this);
      // R91: Rogue Schism runs at 10 Hz (600 ticks = 60 s telegraph)
      if (m.presence) m25StepRogueSchism(this);
    }
    if (GAME.m25x.chains && m.chains) {
      stepM25Chains(this, dt);
    }
    // S5 world events: bolides, Precursor Spire, apex pivot, storm steering, abyssal vents (1 Hz passes)
    if (m.world) this._tickM25World();
  }

  // R45: keep the player's docQ field current (Core + live Forward Relays), fire pending clicks after the
  // lockout and refresh the resolved per-cell doctrine while a wave is in flight.
  _tickM25Doctrine(pr, tick) {
    const bv = this.bivouacs;
    if (bv && bv.length > 0) {
      const sig = bv.length * 4096 + worldToFlowCell(bv[0].x, bv[0].y);
      if (sig !== pr.docEmitSig[0] && pr.docRbFac < 0) {
        const countChanged = pr.docEmitSig[0] < 0 || ((pr.docEmitSig[0] / 4096) | 0) !== bv.length;
        if (countChanged || tick - pr.docEmitTick[0] >= M25_DOC_CORE_MOVE_TICKS) {
          pr.docEmitSig[0] = sig;
          pr.docEmitTick[0] = tick;
          pr.docRbFac = 0;
          pr.docRbCursor = 0;
          pr.docRbMax = 0;
        }
      }
      if (pr.docRbFac === 0) stepDoctrineFieldRebuild(this, 0, bv);
    }
    // Doctrine changed outside setDoctrine (e.g. Apex disposition) -> it propagates like a click
    const want = this.riskIdx * 3 + this.priorityIdx;
    if (pr.docPending[0] !== 255) {
      if (this.priorityIdx !== (pr.docBase[0] % 3)) {
        pr.docPending[0] = ((pr.docPending[0] / 3) | 0) * 3 + this.priorityIdx;
      }
    } else if (want !== pr.docBase[0]) {
      emitDoctrineWave(this, 0, want, tick);
    }
    const d = stepDoctrinePropagation(this, 0, tick);
    if (d >= 0) {
      this.riskIdx = (d / 3) | 0;
      this.priorityIdx = d % 3;
    }
  }

  simulateOffline(elapsedSec) {
    if (this.phase === 'victory' || this.phase === 'core_reset') {
      return { fullCycles: 0, bankedIntrospections: this.bankedIntrospections };
    }
    const clamped = Math.max(0, Math.min(86400 * 7, Number.isFinite(elapsedSec) ? elapsedSec : 0));
    const windowLen = this.getWindowDuration();
    const fullCycles = Math.floor(clamped / windowLen);
    const remSec = clamped - fullCycles * windowLen;

    // Coarse cycle stepping: bounded iterations regardless of offline duration; windowNum gain capped to stepsToRun (C2)
    const stepsToRun = Math.min(fullCycles, 60);
    const scaleFactor = fullCycles > 0 ? fullCycles / Math.max(1, stepsToRun) : 0;

    for (let c = 0; c < stepsToRun; c++) {
      const lp = Math.max(1, this.getLogicalPlayerProbes());
      const growth = Math.pow(1.12 * this.mods.repMult, Math.min(3.0, scaleFactor));
      this.logicalMultiplier = Math.min(25000, this.logicalMultiplier * growth);
      const pulled = Math.min(this.remainingPlanetMass, lp * 0.45 * this.mods.haulMult * scaleFactor);
      this.remainingPlanetMass = Math.max(0, this.remainingPlanetMass - pulled);
      if (this.space && this.space.unlocked) {
        this.space.ledger.surfaceExtractedMass += pulled;
      }
      this.resources.common += pulled * 0.65;
      this.resources.uncommon += pulled * 0.22;
      this.resources.rare += pulled * 0.10;
      this.resources.exotic += pulled * 0.025;
      this.resources.nevenite += pulled * 0.005;
      const prio = GAME.doctrine.priorities[this.priorityIdx];
      if (this.m4 && this.m4.enabled) {
        const routed = routeXp(this, { xp: pulled * 0.20 * this.mods.xpGainMult, faction: 0 }, prio.id);
        this.schemaXp += routed.xp * routed.schemaShare;
        this.appliedXp += routed.xp * routed.appliedShare;
        if (routed.volatile) this.m4.volatileXp = (this.m4.volatileXp || 0) + routed.xp * routed.appliedShare;
      } else {
        this.schemaXp += pulled * 0.10 * prio.schemaXpMult * this.mods.xpGainMult;
        this.appliedXp += pulled * 0.10 * prio.appliedXpMult * this.mods.xpGainMult;
      }
      const completedWindow = this.windowNum;
      this.windowNum += 1;
      this.totalTime += windowLen;
      if (!Array.isArray(this.bankedDraftQueue)) this.bankedDraftQueue = [];
      if (this.bankedDraftQueue.length < GAME.memory.maxBankedIntrospections) {
        this.bankedDraftQueue.push({ windowNum: completedWindow, era: this.getEraForWindow(completedWindow) });
      }
      this.bankedIntrospections = this.bankedDraftQueue.length;
      // Advance alive rivals proportionally offline so they never freeze during idle gaps (C2)
      for (let r = 0; r < this.rivals.length; r++) {
        const rv = this.rivals[r];
        if (!rv.alive) continue;
        const rvGrowth = Math.pow(1.06 + 0.03 * (rv.species?.repBias || 1.0), Math.min(2.5, scaleFactor));
        rv.probes = Math.min(1200000, Math.max(rv.probes, Math.round(rv.probes * rvGrowth)));
        rv.mass = (rv.mass || 0) + Math.min(240, rv.probes * 0.08) * scaleFactor;
        rv.power = Math.min(8.0, (rv.power || 1.0) + 0.04 * this.config.rivalAggression);
      }
    }

    if (this.space && this.space.unlocked) {
      this._simulateSpaceOffline(clamped, stepsToRun);
    }

    if (remSec > 0 && this.phase === 'accumulation') {
      const smallSteps = Math.min(40, Math.ceil(remSec / 1.5));
      const dt = remSec / Math.max(1, smallSteps);
      for (let s = 0; s < smallSteps; s++) this.step(dt);
    }
    return { fullCycles, bankedIntrospections: this.bankedIntrospections };
  }

  static safeLoad(rawJson) {
    return safeLoadEngine(NMBEngine, rawJson);
  }

  static loadFromStorage(storage, opts) {
    return loadFromStorageEngine(NMBEngine, storage, opts);
  }
}

Object.assign(
  NMBEngine.prototype,
  stateMethods,
  gridMethods,
  eventsMethods,
  economyMethods,
  probesMethods,
  swarmMethods,
  combatMethods,
  convergenceMethods,
  saveMethods,
  spaceStateMethods,
  spaceOrbitMethods,
  spaceHeartbeatMethods,
  spaceRelayMethods,
  spacePatrolMethods,
  spaceO2SMethods,
  spaceDysonMethods,
  m25PlayerMethods,
  m25WorldMethods
);

registerM4EngineCtor(NMBEngine);
