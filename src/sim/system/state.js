// Phase B Wave B0 — Star System State & Deterministic Topology (R37, D21, A23)
// Zero circular imports: depends ONLY on catalog.js and sim/rng.js.

import { GAME } from '../../catalog.js';
import { createRng } from '../rng.js';

const TWO_PI = Math.PI * 2;
const MAX_SYSTEM_BODIES_BUF = 32;

const ASTEROID_NAMES = Object.freeze([
  'Vesta', 'Ceres', 'Pallas', 'Hygiea', 'Juno', 'Psyche',
  'Iris', 'Flora', 'Metis', 'Hebe', 'Eunomia', 'Davida'
]);

const RIVAL_WORLD_NAMES = Object.freeze([
  'Kestrel-IV', 'Nadir-VI', 'Tarsus-V', 'Ochre-VII', 'Vesper-VIII', 'Cinder-IX'
]);

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/**
 * Pre-declares the fixed-shape `this.space` container attached as a single top-level
 * property on NMBEngine (preserving V8 fast properties and <= 268 key ceiling).
 */
export function initSpaceState(seed, config) {
  const cfg = config || {};
  const sp = GAME.space;
  const rawSize = Number.isFinite(cfg.systemSize) ? cfg.systemSize : sp.defaultSystemSize;
  const systemSize = clamp(rawSize, 0.7, 1.3);
  const starR = sp.starRadius;

  return {
    unlocked: false,
    activeView: 'planet',
    focusedPlanetId: 0,
    tickSeq: 0,
    systemSize,
    star: {
      id: -1,
      name: 'Helios-Prime',
      type: 'G',
      color: [0.95, 0.62, 0.22],
      radius: starR,
      occludeRadius: starR * (sp.occludeScale ?? 1.0),
      luminosity: 1.0,
      x: 0,
      y: 0,
      massBudget: 1e9
    },
    star2: {
      active: false,
      name: 'Helios-B',
      x: 0,
      y: 0,
      radius: starR * 0.72,
      luminosity: 0.75,
      color: [0.52, 0.78, 1.0],
      orbitR: 0.12,
      omega: 0.22,
      phase0: 0
    },
    bodies: [],
    bodyX: new Float32Array(MAX_SYSTEM_BODIES_BUF),
    bodyY: new Float32Array(MAX_SYSTEM_BODIES_BUF),
    bodyVx: new Float32Array(MAX_SYSTEM_BODIES_BUF),
    bodyVy: new Float32Array(MAX_SYSTEM_BODIES_BUF),
    bodyOccluded: new Uint8Array(MAX_SYSTEM_BODIES_BUF),
    planets: Object.create(null),
    activeMeta: Object.create(null),
    inputLog: [],
    heartbeatStats: {
      lastMs: 0,
      maxPlanetMs: 0,
      lastHydrateMs: 0,
      ticksProcessed: 0
    },
    phaseB: {
      spaceCardsEnabled: false,
      earlySurfacePhasedOut: false,
      routeBonusApplied: null,
      foreignBlueprintsCount: 0
    },
    mods: {
      spaceOrbitMult: 1.0,
      spaceLagCut: 0.0,
      spaceDysonEff: 1.0,
      spacePatrolCap: 0,
      spaceOrbitalEnergy: 0,
      spaceMassDriverMult: 1.0
    },
    ledger: {
      totalSystemMass: 0,
      totalSystemMassBudget: 0,
      starLiftedMass: 0,
      gasGiantSkimmedMass: 0,
      cradleConsumedMass: 0,
      feralReefMass: 0,
      dysonInvestedMass: 0,
      terrestrialWarBurned: 0,
      terrestrialWarBurnedMass: 0,
      kineticRodBurned: 0,
      kineticRodBurnedMass: 0,
      massLostToCorsairs: 0,
      corsairRaidedMass: 0,
      overrideMassBurned: 0,
      surfaceExtractedMass: 0,
      activeEfficiencyMult: sp.dyson?.etaRef ?? 1.0
    },
    // Wave B2: Speed-of-Light Latency & Multi-Hop Lagrange Relays
    relays: {
      tick: 0,
      tickAccum: 0,
      lastRecomputeTick: -10,
      graphDirty: true,
      nextNodeId: 0,
      cmdSeq: 1,
      executedCount: 0,
      lastResolved: null,
      nodes: [],
      commandQueue: [],
      lightRings: [],
      telemetryNotices: [],
      telemetryHistory: Object.create(null),
      expeditions: []
    },
    // Wave B3: Mass Drivers, Corsairs, Automated Patrol Routes & Space Overrides
    patrols: {
      massDrivers: [],
      oreStreams: [],
      corsairs: [],
      routes: [],
      driverSeq: 1,
      streamSeq: 1,
      corsairSeq: 1,
      routeSeq: 1,
      corsairSpawnTimer: 12,
      activeOverrides: { burn_off_window: 0, mass_driver_overload: 0, corona_star_lift: 0 },
      overrideCooldowns: { burn_off_window: 0, mass_driver_overload: 0, corona_star_lift: 0 },
      manualMilitaryCmdTicks: []
    },
    // Wave B4: Orbital-to-Surface Warfare & Holdout Orbital Raiders
    o2s: {
      orbitalEnergy: sp.o2s?.orbitalEnergyStart ?? 60,
      orbitalEnergyCap: sp.o2s?.orbitalEnergyCap ?? 100,
      cooldowns: {
        shade_array: 0,
        kinetic_rod: 0,
        relay_drop: 0,
        signal_jam: 0
      },
      activeShades: Object.create(null),
      activeJams: Object.create(null),
      o2sLog: Object.create(null),
      visualPulses: [],
      holdouts: [],
      holdoutRaiders: [],
      raiderSeq: 1,
      driverDegradeTimers: Object.create(null),
      warnings: []
    },
    // Wave B5: Dyson Lattice Blueprinting, Finite Mass Accounting Ledger & Seed Launch
    dyson: {
      starTargetMass: sp.dyson?.starTargetMass ?? 2400000,
      etaRef: sp.dyson?.etaRef ?? 1.0,
      activeEfficiencyMult: sp.dyson?.etaRef ?? 1.0,
      starLiftingUnlocked: false,
      starLiftedMass: 0,
      dysonCoveragePct: 0,
      optimumCoveragePct: 0,
      seedLaunchUnlocked: false,
      seedLaunchReason: null,
      seedLaunched: false,
      activeTrial: null,
      trialSeq: 1,
      trialHistory: [],
      solarStormTimer: 0
    },
    // Wave A5.5 (R57 / P7): Pre-declared SystemRecord[32] & TransitPool[16x8] (zero-GC TypedArrays)
    systemRecords: new Float64Array(32),
    transitPool: new Float64Array(16 * 8),
    avatar: {
      bodyId: 0,
      phase: 0,          // 0 = stationed, 1 = in_transit
      originBodyId: 0,
      destBodyId: 0,
      departTick: 0,
      arrivalTick: 0,
      orbitalAspect: 0,  // 0=none, 1=Rail-Shepherd, 2=Pharos, 3=Siege-Monolith, 4=Helio-Architect
      aspectCharge: 0
    },
    stagedHydration: {
      active: false,
      planetId: -1,
      remainingProbes: 0,
      remainingSoldiers: 0,
      remainingDirectors: 0,
      remainingInfected: 0,
      infectTimerMean: 0,
      spawnedSoFar: 0,
      overflowProbes: 0,
      overflowSoldiers: 0,
      overflowDirectors: 0,
      overflowInfected: 0,
      batchLimit: 8192
    },
    focalBeam: {
      active: false,
      srcBodyId: -1,
      dstBodyId: -1,
      srcX: 0,
      srcY: 0,
      dstX: 0,
      dstY: 0,
      power: 0,
      focus: 1.0,
      emitTick: -1,
      arrivalTick: -1,
      destroyTick: -1,
      occluded: false
    },
    quorum: {
      pending: false,
      trialId: '',
      emitTick: 0,
      confirmations: 0,
      required: 2,
      confirmedNodeIds: [],
      pendingTrialOutcome: -1
    },
    ring: {
      arcFrac: 0,
      closedHoldSec: 0,
      ringClosedT: -1,
      closureBonusActive: false
    },
    cradle: {
      decision: 0,       // 0 = undecided, 1 = preserved, 2 = consumed (D35)
      archiveCapBonus: 0,
      fidelityBonus: 0,
      homeRetired: false
    },
    // R74: Route-Specific Kardashev-II Megastructures
    megastructure: {
      type: 'none',      // 'none' | 'star_lance' | 'shkadov_foundry' | 'matrioshka_shells'
      kind: 'none',
      active: false,
      firing: false,
      chargeSec: 0,
      maxChargeSec: 20,
      cooldownSec: 0,
      targetBodyId: -1,
      targetX: 0,
      targetY: 0,
      emitTick: -1,
      arrivalTick: -1,
      linkedRelayIds: [],
      progress: 0,
      angle: 0,
      transcendentUnlocked: false
    },
    // R75: Gas-Giant Skimming & Magnetic Star-Lifting
    starLift: {
      gasGiants: [],
      coronaReservoir: 500000,
      coronaReservoirInitial: 500000,
      siphonFlux: 0,
      solarStability: 1.0,
      quenchTimer: 0,
      cmeRefractorySec: 0,
      cmeCount: 0,
      ownerScrambleTimer: 0
    },
    // R76: Asteroid Shepherding & Kinetic Deflection
    shepherding: {
      activeTransfers: [],
      nextTransferId: 1
    },
    // R77: Relativistic Light-Lag Warfare & Lagrange Jammers
    jammers: {
      nodes: [],
      nextJammerId: 1,
      delayedBuffers: Object.create(null)
    },
    // R78: Cosmic Hazards (Feral Berserker Reef & Rogue Interstellar Visitor)
    feralReef: {
      active: true,
      x: 0.82,
      y: 0.14,
      radius: 0.045,
      radiusMin: 0.75,
      fidelity: 0.35,
      provoked: false,
      convertedMass: 0,
      reefStrength: 100,
      schemasHarvested: 0
    },
    rogueVisitor: {
      state: 'dormant',  // 'dormant' | 'transiting' | 'escaped' | 'hitchhiked'
      active: false,
      spawnTimeSec: 0,
      durationSec: 600,
      elapsedSec: 0,
      x: -1.4,
      y: 0.9,
      vx: 0.00466,
      vy: -0.003,
      isotopesHarvested: 0,
      hitchhikeVictory: false
    },
    // R79: Persistent Space Rival Archetypes (1 Hz AI)
    spaceRivals: {
      aiAccumSec: 0,
      doctrines: Object.create(null)
    },
    // R83: Endless Interstellar NG+ Loop ("Generational Transit Drift")
    ngCycle: 0,
    starType: 'G',       // 'G' | 'red_dwarf' | 'binary_twin' | 'precursor_remnant'
    binarySun: false,
    uSun2: [0, 0, 0],
    ngCarry: {
      relicSchema: null,
      inheritedTraits: [],
      driftedTraitIndex: -1,
      unranked: false
    }
  };
}

/**
 * Generates deterministic Star System topology (R37):
 * - 1 Home World (id: 0)
 * - 8..12 mineable Asteroids/Moons (id: 1..M)
 * - 4..6 Rival Home Worlds (id: M+1..M+R)
 */
export function createSystemBodies(seed, config, rng) {
  const sp = GAME.space;
  const cfg = config || {};
  const rawSize = Number.isFinite(cfg.systemSize) ? cfg.systemSize : sp.defaultSystemSize;
  const systemSize = clamp(rawSize, 0.7, 1.3);
  const rand = rng || createRng(((seed >>> 0) ^ 0xD1B54A35) >>> 0);

  const mineableCount = Math.round(clamp(Math.round(sp.defaultBodies * systemSize), sp.minBodies, sp.maxBodies));
  const rivalCount = Math.round(clamp(Math.round(sp.defaultRivalWorlds * systemSize), sp.minRivalWorlds, sp.maxRivalWorlds));

  const keplerK = sp.keplerK ?? 0.018;
  const bodies = [];

  // 0: Home World
  const homeR = sp.homeOrbitR;
  const homeEcc = 0.02;
  const homeArgP = rand() * TWO_PI;
  const homePhase = rand() * TWO_PI;
  bodies.push({
    id: 0,
    name: 'Home World',
    kind: 'home',
    orbitR: homeR,
    ecc: homeEcc,
    semiMinor: homeR * Math.sqrt(1 - homeEcc * homeEcc),
    phase0: homePhase,
    argP: homeArgP,
    cosArgP: Math.cos(homeArgP),
    sinArgP: Math.sin(homeArgP),
    omega: keplerK / (homeR * Math.sqrt(homeR)),
    radius: 0.032,
    massBudget: 200000,
    remainingMass: 200000,
    resourceProfile: [0.65, 0.22, 0.10, 0.025, 0.005],
    owner: 0,
    archetypeId: 'myrmidon',
    occluded: false,
    hasMassDriver: false,
    commStatus: 'LINKED',
    standingOrder: 'harvest',
    telemetryLagSec: 0,
    telemetryLabel: 'as of T−0 s',
    directorAlive: true,
    autonomousTicks: 0,
    jammed: false,
    jamLag: 0,
    spaceArchetype: null,
    rngCursor: (((seed >>> 0) ^ 0x9E3779B9) >>> 0) || 1
  });

  // 1..mineableCount: Inner rocky asteroids, mid moons/trojans, outer belt bodies
  for (let i = 0; i < mineableCount; i++) {
    const id = i + 1;
    const band = i % 3;
    let orbitR, kind, profile, massBudget, radius;
    if (band === 0) {
      // Inner rocky asteroid (0.20..0.32)
      orbitR = 0.20 + rand() * 0.12;
      kind = 'asteroid';
      profile = [0.52, 0.28, 0.15, 0.04, 0.01];
      massBudget = Math.round(65000 + rand() * 45000);
      radius = 0.014 + rand() * 0.006;
    } else if (band === 1) {
      // Mid moon / trojan (0.38..0.62)
      orbitR = 0.38 + rand() * 0.24;
      kind = 'moon';
      profile = [0.35, 0.28, 0.22, 0.11, 0.04];
      massBudget = Math.round(95000 + rand() * 65000);
      radius = 0.018 + rand() * 0.007;
    } else {
      // Outer icy/metallic belt (0.66..0.92)
      orbitR = 0.66 + rand() * 0.26;
      kind = 'asteroid';
      profile = [0.22, 0.22, 0.24, 0.20, 0.12];
      massBudget = Math.round(80000 + rand() * 70000);
      radius = 0.015 + rand() * 0.006;
    }
    const ecc = 0.01 + rand() * 0.11;
    const phase0 = rand() * TWO_PI;
    const argP = rand() * TWO_PI;
    bodies.push({
      id,
      name: `${ASTEROID_NAMES[i % ASTEROID_NAMES.length]}-${id}`,
      kind,
      orbitR,
      ecc,
      semiMinor: orbitR * Math.sqrt(1 - ecc * ecc),
      phase0,
      argP,
      cosArgP: Math.cos(argP),
      sinArgP: Math.sin(argP),
      omega: keplerK / (orbitR * Math.sqrt(orbitR)),
      radius,
      massBudget,
      remainingMass: massBudget,
      resourceProfile: profile,
      owner: -1,
      archetypeId: null,
      occluded: false,
      hasMassDriver: false,
      commStatus: 'LINKED',
      standingOrder: 'harvest',
      telemetryLagSec: 0,
      telemetryLabel: 'as of T−0 s',
      directorAlive: true,
      autonomousTicks: 0,
      jammed: false,
      jamLag: 0,
      spaceArchetype: null,
      rngCursor: (Math.floor(rand() * 0x7FFFFFFF) + 1) >>> 0
    });
  }

  // mineableCount+1 .. mineableCount+rivalCount: Rival Home Worlds in distinct orbital bands
  const archs = GAME.rivalArchetypes || [];
  const bandStep = (0.88 - 0.42) / Math.max(1, rivalCount);
  for (let r = 0; r < rivalCount; r++) {
    const id = mineableCount + 1 + r;
    const bandMin = 0.42 + r * bandStep;
    const orbitR = clamp(bandMin + rand() * bandStep * 0.72, 0.42, 0.88);
    const ecc = 0.015 + rand() * 0.065;
    const phase0 = rand() * TWO_PI;
    const argP = rand() * TWO_PI;
    const arch = archs.length > 0 ? archs[r % archs.length] : { id: 'eciton', name: 'Eciton' };
    const massBudget = Math.round(160000 + rand() * 80000);
    bodies.push({
      id,
      name: RIVAL_WORLD_NAMES[r % RIVAL_WORLD_NAMES.length],
      kind: 'rival',
      orbitR,
      ecc,
      semiMinor: orbitR * Math.sqrt(1 - ecc * ecc),
      phase0,
      argP,
      cosArgP: Math.cos(argP),
      sinArgP: Math.sin(argP),
      omega: keplerK / (orbitR * Math.sqrt(orbitR)),
      radius: 0.026 + rand() * 0.005,
      massBudget,
      remainingMass: massBudget,
      resourceProfile: [0.48, 0.26, 0.15, 0.08, 0.03],
      owner: r + 1,
      archetypeId: arch.id,
      occluded: false,
      hasMassDriver: false,
      commStatus: 'LINKED',
      standingOrder: 'defend',
      telemetryLagSec: 0,
      telemetryLabel: 'as of T−0 s',
      directorAlive: true,
      autonomousTicks: 0,
      jammed: false,
      jamLag: 0,
      spaceArchetype: null,
      rngCursor: (Math.floor(rand() * 0x7FFFFFFF) + 1) >>> 0
    });
  }

  return bodies;
}

const MEGA_TYPE_CODE = Object.freeze({
  none: 0,
  star_lance: 1,
  shkadov_foundry: 2,
  matrioshka_shells: 3
});

const ROGUE_STATE_CODE = Object.freeze({
  dormant: 0,
  transiting: 1,
  escaped: 2,
  hitchhiked: 3
});

const STAR_TYPE_CODE = Object.freeze({
  G: 0,
  main: 0,
  red_dwarf: 1,
  binary_twin: 2,
  binary: 2,
  precursor_remnant: 3
});

/**
 * Computes deterministic uint32 FNV-1a hash over SystemRecord[0..30] (R57 / P7).
 */
export function computeSystemRecordHash(sysRec) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < 31; i++) {
    const v = Number.isFinite(sysRec[i]) ? Math.round(sysRec[i] * 1000) : 0;
    h ^= (v & 0xFFFFFFFF);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Populates pre-allocated Float64Array(32) SystemRecord in-place (zero GC).
 */
export function syncSystemRecords(sp, ledgerSnap = null) {
  if (!sp || !sp.systemRecords) return 0;
  const r = sp.systemRecords;
  const av = sp.avatar;
  const rg = sp.ring;
  const cr = sp.cradle;
  const q = sp.quorum;
  const mg = sp.megastructure;
  const sl = sp.starLift;
  const fr = sp.feralReef;
  const rv = sp.rogueVisitor;
  const jm = sp.jammers;
  const lg = sp.ledger;

  let activeJammers = 0;
  if (jm && Array.isArray(jm.nodes)) {
    for (let i = 0; i < jm.nodes.length; i++) {
      if (jm.nodes[i] && jm.nodes[i].alive) activeJammers++;
    }
  }

  r[0] = sp.tickSeq | 0;
  r[1] = av ? (av.bodyId | 0) : 0;
  r[2] = av ? (av.phase | 0) : 0;
  r[3] = rg ? (rg.arcFrac || 0) : 0;
  r[4] = rg ? (rg.ringClosedT ?? -1) : -1;
  r[5] = rg ? (rg.closedHoldSec || 0) : 0;
  r[6] = cr ? (cr.decision | 0) : 0;
  r[7] = q ? (q.confirmations | 0) : 0;
  r[8] = mg ? (MEGA_TYPE_CODE[mg.type] ?? 0) : 0;
  r[9] = mg ? (mg.chargeSec || 0) : 0;
  r[10] = mg ? (mg.cooldownSec || 0) : 0;
  r[11] = sl ? (sl.solarStability ?? 1) : 1;
  r[12] = sl ? (sl.quenchTimer || 0) : 0;
  r[13] = sl ? (sl.cmeRefractorySec || 0) : 0;
  r[14] = sl ? (sl.cmeCount | 0) : 0;
  r[15] = sl ? (sl.coronaReservoir || 0) : 0;
  r[16] = fr ? (fr.reefStrength || 0) : 0;
  r[17] = fr && fr.provoked ? 1 : 0;
  r[18] = fr ? (fr.convertedMass || 0) : 0;
  r[19] = rv ? (ROGUE_STATE_CODE[rv.state] ?? 0) : 0;
  r[20] = rv ? (rv.elapsedSec || 0) : 0;
  r[21] = rv ? (rv.x || 0) : 0;
  r[22] = rv ? (rv.y || 0) : 0;
  r[23] = activeJammers;
  r[24] = sp.ngCycle | 0;
  r[25] = STAR_TYPE_CODE[sp.starType] ?? 0;
  r[26] = sp.binarySun ? 1 : 0;
  r[27] = lg ? (lg.totalSystemMassBudget || 0) : 0;
  r[28] = lg ? (lg.dysonInvestedMass || 0) : 0;
  r[29] = lg ? (lg.starLiftedMass || 0) : 0;
  r[30] = ledgerSnap && Number.isFinite(ledgerSnap.conservationDelta) ? ledgerSnap.conservationDelta : 0;
  const hash = computeSystemRecordHash(r);
  r[31] = hash;
  return hash;
}

/**
 * TransitPool[16x8] zero-GC slot helpers (R57 / P7).
 * Each slot s in 0..15 occupies [s*8 .. s*8+7]:
 * [kind, srcBodyId, dstBodyId, departTick, arrivalTick, mass, x, meta]
 */
export function allocateTransitSlot(pool) {
  if (!pool) return -1;
  for (let s = 0; s < 16; s++) {
    if (pool[s * 8] === 0) return s;
  }
  return -1;
}

export function writeTransitSlot(pool, slot, kind, srcBodyId, dstBodyId, departTick, arrivalTick, mass, x, meta) {
  if (!pool || slot < 0 || slot >= 16) return false;
  const o = slot * 8;
  pool[o + 0] = Number.isFinite(kind) ? kind : 0;
  pool[o + 1] = Number.isFinite(srcBodyId) ? srcBodyId : -1;
  pool[o + 2] = Number.isFinite(dstBodyId) ? dstBodyId : -1;
  pool[o + 3] = Number.isFinite(departTick) ? departTick : 0;
  pool[o + 4] = Number.isFinite(arrivalTick) ? arrivalTick : 0;
  pool[o + 5] = Number.isFinite(mass) ? mass : 0;
  pool[o + 6] = Number.isFinite(x) ? x : 0;
  pool[o + 7] = Number.isFinite(meta) ? meta : 0;
  return true;
}

export function clearTransitSlot(pool, slot) {
  if (!pool || slot < 0 || slot >= 16) return;
  const o = slot * 8;
  for (let k = 0; k < 8; k++) pool[o + k] = 0;
}

export const spaceStateMethods = {
  unlockSpaceSystem(snapshot = null) {
    const sp = this.space;
    if (!sp) return null;
    const srcSnap = snapshot || this.spaceTransition || null;
    if (!sp.unlocked) {
      sp.unlocked = true;
      sp.phaseB.spaceCardsEnabled = true;
      sp.phaseB.earlySurfacePhasedOut = true;
      sp.focusedPlanetId = 0;
    }
    if (!sp.bodies || sp.bodies.length === 0) {
      sp.bodies = createSystemBodies(this.seed, this.config, this.rng.space);
      // Sync Home World (id: 0) with live planetary crust (respects Metabolic intact_crust)
      const home = sp.bodies[0];
      if (home) {
        home.massBudget = this.initialPlanetMass;
        const snapCrust = srcSnap && Number.isFinite(srcSnap.crustMass) ? srcSnap.crustMass : this.remainingPlanetMass;
        home.remainingMass = Math.max(0, Math.min(home.massBudget, snapCrust));
        if (srcSnap && Number.isFinite(srcSnap.crustMass)) {
          this.remainingPlanetMass = home.remainingMass;
        }
      }
      // Seed DehydratedPlanetRecord for every body in the system
      if (typeof this._initSystemPlanetRecords === 'function') {
        this._initSystemPlanetRecords(srcSnap);
      }
    }
    // Apply Phase A -> Phase B route bonuses once per Space unlock
    const bonuses = Array.isArray(srcSnap?.routeBonus?.bonuses) ? srcSnap.routeBonus.bonuses : [];
    const routeId = srcSnap?.routeBonus?.id || srcSnap?.route || (srcSnap?.earlyLaunch ? 'early_launch' : null);
    if (!sp.phaseB.routeBonusApplied && routeId) {
      sp.phaseB.routeBonusApplied = routeId;
      if (bonuses.includes('combat_chassis')) {
        sp.mods.spacePatrolCap = (sp.mods.spacePatrolCap || 0) + 1;
        sp.mods.spaceOrbitalEnergy = (sp.mods.spaceOrbitalEnergy || 0) + 20;
      }
      if (bonuses.includes('foreign_blueprints')) {
        const rawFb = Array.isArray(srcSnap.archivedBlueprintList)
          ? srcSnap.archivedBlueprintList.length
          : (Number.isFinite(srcSnap.archivedBlueprints) ? srcSnap.archivedBlueprints : 0);
        const fbCount = Math.min(12, Math.max(0, Math.round(rawFb)));
        sp.phaseB.foreignBlueprintsCount = fbCount;
        sp.mods.spaceDysonEff = Math.round(((sp.mods.spaceDysonEff || 1.0) + 0.05 + fbCount * 0.01) * 1000) / 1000;
      }
      if (bonuses.includes('early_orbital_foothold')) {
        sp.mods.spaceOrbitMult = Math.round(((sp.mods.spaceOrbitMult || 1.0) * 1.1) * 1000) / 1000;
      }
    }
    if (typeof this._tickSpaceOrbits === 'function') {
      this._tickSpaceOrbits(0);
    }
    if (typeof this._initSpaceRelays === 'function') {
      this._initSpaceRelays(srcSnap);
    }
    if (typeof this._initSpacePatrols === 'function') {
      this._initSpacePatrols(srcSnap);
    }
    if (typeof this._initSpaceO2S === 'function') {
      this._initSpaceO2S(srcSnap);
    }
    if (typeof this._initSpaceDyson === 'function') {
      this._initSpaceDyson(srcSnap);
    }
    // R75: Seed finite Gas-Giant reservoirs from outermost belt bodies without altering RNG sequence
    if (sp.starLift && sp.starLift.gasGiants.length === 0 && sp.bodies.length > 3) {
      let seeded = 0;
      for (let i = sp.bodies.length - 1; i >= 1 && seeded < 2; i--) {
        const b = sp.bodies[i];
        if (b.kind !== 'rival' && b.orbitR >= 0.55) {
          sp.starLift.gasGiants.push({
            bodyId: b.id,
            exoticReservoir: 25000,
            energyReservoir: 50000,
            siphonActive: false
          });
          seeded++;
        }
      }
    }
    if (sp.ngCycle === 0 && this.m25?.ngPlus?.cycle > 0) {
      this.syncSpaceNgPlusFromM25();
    }
    syncSystemRecords(sp);
    return sp;
  },

  /**
   * Reconciles `this.space` NG+ / binary-star metadata from `this.m25.ngPlus` + `this.seed`
   * when a v:2 save was loaded via `safeLoadEngine` before space-block fields were restored.
   */
  syncSpaceNgPlusFromM25() {
    const sp = this.space;
    const ng = this.m25 && this.m25.ngPlus;
    if (!sp || !ng || !(ng.cycle > 0)) return false;
    if ((sp.ngCycle | 0) === (ng.cycle | 0) && sp.ngCycle > 0) return false;

    const cycle = Math.max(1, Math.min(9999, Math.round(ng.cycle)));
    sp.ngCycle = cycle;

    let starType = 'red_dwarf';
    if (ng.starType === 'BINARY' || ng.starType === 'binary_twin' || ng.binarySun) {
      starType = 'binary_twin';
    } else if (ng.starType === 'B' || ng.starType === 'precursor_remnant') {
      starType = 'precursor_remnant';
    } else if (ng.starType === 'M' || ng.starType === 'red_dwarf') {
      starType = 'red_dwarf';
    } else {
      const safeSeed = (this.seed >>> 0) || 1;
      let h = (safeSeed ^ Math.imul(cycle, 0x9E3779B1)) >>> 0;
      h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
      h = (h ^ (h >>> 16)) >>> 0;
      const starTypes = ['red_dwarf', 'binary_twin', 'precursor_remnant'];
      starType = starTypes[h % starTypes.length];
    }

    sp.starType = starType;
    sp.binarySun = Boolean(ng.binarySun) || starType === 'binary_twin';
    if (sp.star) {
      sp.star.type = starType;
      if (starType === 'red_dwarf') {
        sp.star.name = `Proxima-${cycle}`;
        sp.star.color = [0.95, 0.28, 0.18];
      } else if (starType === 'binary_twin') {
        sp.star.name = `Gemini-A${cycle}`;
        sp.star.color = [0.98, 0.74, 0.34];
      } else {
        sp.star.name = `Remnant-${cycle}`;
        sp.star.color = [0.50, 0.86, 0.94];
      }
    }
    if (sp.star2) {
      sp.star2.active = sp.binarySun;
      sp.star2.x = sp.binarySun ? (Number.isFinite(sp.star2.x) && sp.star2.x !== 0 ? sp.star2.x : 0.12) : 0;
      sp.star2.y = sp.binarySun ? (Number.isFinite(sp.star2.y) ? sp.star2.y : 0) : 0;
      sp.star2.phase0 = Number.isFinite(sp.star2.phase0) ? sp.star2.phase0 : 0;
    }
    if (Array.isArray(sp.uSun2)) {
      if (sp.binarySun) {
        const sx2 = sp.star2 ? sp.star2.x : 0.12;
        const sy2 = sp.star2 ? sp.star2.y : 0;
        const inv = 1.0 / Math.hypot(sx2, sy2, 0.35);
        sp.uSun2[0] = sx2 * inv;
        sp.uSun2[1] = sy2 * inv;
        sp.uSun2[2] = 0.35 * inv;
      } else {
        sp.uSun2[0] = 0;
        sp.uSun2[1] = 0;
        sp.uSun2[2] = 0;
      }
    }
    if (sp.ngCarry) {
      sp.ngCarry.unranked = true;
    }
    return true;
  },

  /**
   * Serializes 100% of M2.5 Space state (R57, R74-R79, R83) into a plain JSON-safe snapshot.
   */
  serializeSpaceState() {
    return serializeSpaceState(this);
  },

  /**
   * Restores 100% of M2.5 Space state (R57, R74-R79, R83) with strict finite clamping.
   */
  restoreSpaceState(snap) {
    return restoreSpaceState(this, snap);
  },

  /**
   * R57 / E47: Imprint contextual Space Orbital Aspect on a body.
   * 1=Rail-Shepherd, 2=Pharos, 3=Siege-Monolith (blocked if ringArc > 0 per E47), 4=Helio-Architect.
   */
  imprintOrbitalAspect(bodyId, preferredAspect = 1) {
    const sp = this.space;
    if (!sp || !sp.unlocked) return { ok: false, reason: 'space_locked' };
    const pid = bodyId | 0;
    const rec = sp.planets ? sp.planets[pid] : null;
    if (!rec) return { ok: false, reason: 'invalid_body' };

    let aspect = Math.max(0, Math.min(4, preferredAspect | 0));
    let blockedSiegeMonolith = false;
    // E47: Siege-Monolith (3) is blocked when body has active ringArc > 0; fallback cleanly
    if (aspect === 3 && ((rec.ringArc || 0) > 0 || (pid === 0 && (sp.ring?.arcFrac || 0) > 0))) {
      blockedSiegeMonolith = true;
      aspect = 2; // Fallback to Pharos (next highest eligible)
    }
    rec.orbitalAspect = aspect;
    rec.aspectCharge = 0;
    if (sp.activeMeta && sp.activeMeta[pid]) {
      sp.activeMeta[pid].orbitalAspect = aspect;
      sp.activeMeta[pid].aspectCharge = 0;
    }
    if (sp.avatar && sp.avatar.bodyId === pid) {
      sp.avatar.orbitalAspect = aspect;
      sp.avatar.aspectCharge = 0;
    }
    if (sp.relays) sp.relays.graphDirty = true;
    return { ok: true, bodyId: pid, orbitalAspect: aspect, blockedSiegeMonolith };
  },

  syncSystemRecords(ledgerSnap = null) {
    return syncSystemRecords(this.space, ledgerSnap);
  },

  getSpaceBody(planetId) {
    const bodies = this.space?.bodies;
    if (!bodies) return null;
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].id === planetId) return bodies[i];
    }
    return null;
  }
};

function safeClamp(v, lo, hi, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return n < lo ? lo : (n > hi ? hi : n);
}

function clonePlain(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (Array.isArray(obj)) return obj.map(item => (item && typeof item === 'object' ? clonePlain(item) : item));
  const out = {};
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'function' || v === undefined) continue;
    out[k] = (v && typeof v === 'object') ? clonePlain(v) : v;
  }
  return out;
}

const VALID_SPACE_STAR_TYPES = new Set(['G', 'red_dwarf', 'binary_twin', 'precursor_remnant']);
const VALID_MEGA_TYPES = new Set(['none', 'star_lance', 'shkadov_foundry', 'matrioshka_shells']);
const VALID_VISITOR_STATES = new Set(['dormant', 'transiting', 'escaped', 'hitchhiked']);

export function serializeSpaceState(engine) {
  const sp = engine && engine.space;
  if (!sp) return null;
  const planetsOut = {};
  if (sp.planets) {
    for (const k of Object.keys(sp.planets)) {
      const rec = sp.planets[k];
      if (rec && typeof rec === 'object') planetsOut[k] = clonePlain(rec);
    }
  }
  return {
    v: 2,
    unlocked: Boolean(sp.unlocked),
    activeView: sp.activeView === 'system' ? 'system' : 'planet',
    focusedPlanetId: sp.focusedPlanetId | 0,
    tickSeq: sp.tickSeq | 0,
    systemSize: sp.systemSize,
    ngCycle: sp.ngCycle | 0,
    starType: sp.starType || 'G',
    binarySun: Boolean(sp.binarySun),
    star: clonePlain(sp.star),
    star2: clonePlain(sp.star2),
    uSun2: Array.isArray(sp.uSun2) ? sp.uSun2.slice(0, 3) : [0, 0, 0],
    ngCarry: clonePlain(sp.ngCarry),
    phaseB: clonePlain(sp.phaseB),
    mods: clonePlain(sp.mods),
    ledger: clonePlain(sp.ledger),
    dyson: clonePlain(sp.dyson),
    ring: clonePlain(sp.ring),
    cradle: clonePlain(sp.cradle),
    quorum: clonePlain(sp.quorum),
    avatar: clonePlain(sp.avatar),
    focalBeam: clonePlain(sp.focalBeam),
    stagedHydration: clonePlain(sp.stagedHydration),
    megastructure: clonePlain(sp.megastructure),
    starLift: clonePlain(sp.starLift),
    shepherding: clonePlain(sp.shepherding),
    jammers: clonePlain(sp.jammers),
    feralReef: clonePlain(sp.feralReef),
    rogueVisitor: clonePlain(sp.rogueVisitor),
    spaceRivals: clonePlain(sp.spaceRivals),
    relays: sp.relays ? {
      tick: sp.relays.tick | 0,
      tickAccum: sp.relays.tickAccum || 0,
      lastRecomputeTick: sp.relays.lastRecomputeTick | 0,
      nextNodeId: sp.relays.nextNodeId | 0,
      cmdSeq: sp.relays.cmdSeq | 0,
      executedCount: sp.relays.executedCount | 0,
      nodes: clonePlain(sp.relays.nodes) || [],
      commandQueue: clonePlain(sp.relays.commandQueue) || [],
      expeditions: clonePlain(sp.relays.expeditions) || []
    } : null,
    patrols: clonePlain(sp.patrols),
    o2s: clonePlain(sp.o2s),
    bodyState: Array.isArray(sp.bodies) ? sp.bodies.map(b => ({
      id: b.id | 0,
      orbitR: b.orbitR,
      ecc: b.ecc,
      phase0: b.phase0,
      argP: b.argP,
      omega: b.omega,
      radius: b.radius,
      remainingMass: b.remainingMass,
      massBudget: b.massBudget,
      owner: b.owner,
      hasMassDriver: Boolean(b.hasMassDriver),
      standingOrder: b.standingOrder,
      directorAlive: Boolean(b.directorAlive),
      autonomousTicks: b.autonomousTicks | 0,
      jammed: Boolean(b.jammed),
      jamLag: b.jamLag || 0,
      spaceArchetype: b.spaceArchetype || null,
      rngCursor: b.rngCursor >>> 0
    })) : [],
    planets: planetsOut,
    systemRecords: sp.systemRecords ? Array.from(sp.systemRecords) : [],
    transitPool: sp.transitPool ? Array.from(sp.transitPool) : []
  };
}

export function restoreSpaceState(engine, snap) {
  if (!engine || !engine.space || !snap || typeof snap !== 'object') return false;
  const sp = engine.space;
  if (!snap.unlocked) {
    sp.unlocked = false;
    return true;
  }

  sp.systemSize = safeClamp(snap.systemSize, 0.7, 1.3, sp.systemSize);
  const ngCycle = Math.round(safeClamp(snap.ngCycle, 0, 9999, 0));
  const starType = VALID_SPACE_STAR_TYPES.has(snap.starType) ? snap.starType : 'G';
  const binarySun = Boolean(snap.binarySun) || starType === 'binary_twin';

  const savedRngSpace = (engine.rng && engine.rng.space && typeof engine.rng.space.getState === 'function')
    ? engine.rng.space.getState()
    : null;

  if (!sp.unlocked) {
    engine.unlockSpaceSystem(engine.spaceTransition || null);
  }

  if (savedRngSpace !== null && engine.rng && engine.rng.space && typeof engine.rng.space.setState === 'function') {
    engine.rng.space.setState(savedRngSpace);
  }

  // Regenerate bodies with ngSeed when restoring an NG+ cycle > 0
  if (ngCycle > 0) {
    const ngSeed = (((engine.seed >>> 0) ^ Math.imul(ngCycle, 0x85EBCA6B)) >>> 0) || 1;
    const ngRng = createRng(ngSeed);
    sp.bodies = createSystemBodies(ngSeed, engine.config, ngRng);
    sp.planets = Object.create(null);
    sp.activeMeta = Object.create(null);
    if (typeof engine._initSystemPlanetRecords === 'function') {
      engine._initSystemPlanetRecords(null);
    }
  }

  sp.activeView = snap.activeView === 'system' ? 'system' : 'planet';
  sp.tickSeq = Math.round(safeClamp(snap.tickSeq, 0, 1e10, 0));
  sp.ngCycle = ngCycle;
  sp.starType = starType;
  sp.binarySun = binarySun;

  if (snap.star && sp.star) {
    if (typeof snap.star.name === 'string' && snap.star.name.length <= 48) sp.star.name = snap.star.name;
    if (typeof snap.star.type === 'string' && snap.star.type.length <= 32) sp.star.type = snap.star.type;
    if (Array.isArray(snap.star.color) && snap.star.color.length >= 3) {
      sp.star.color = [
        safeClamp(snap.star.color[0], 0, 2, 0.95),
        safeClamp(snap.star.color[1], 0, 2, 0.62),
        safeClamp(snap.star.color[2], 0, 2, 0.22)
      ];
    }
    sp.star.radius = safeClamp(snap.star.radius, 0.01, 0.5, sp.star.radius);
    sp.star.occludeRadius = safeClamp(snap.star.occludeRadius, 0.01, 0.5, sp.star.occludeRadius);
    sp.star.luminosity = safeClamp(snap.star.luminosity, 0.1, 10, sp.star.luminosity);
  }
  if (snap.star2 && sp.star2) {
    sp.star2.active = Boolean(snap.star2.active) || binarySun;
    sp.star2.x = safeClamp(snap.star2.x, -2, 2, binarySun ? 0.12 : 0);
    sp.star2.y = safeClamp(snap.star2.y, -2, 2, 0);
    sp.star2.phase0 = safeClamp(snap.star2.phase0, -100, 100, 0);
    sp.star2.orbitR = safeClamp(snap.star2.orbitR, 0.01, 1.0, sp.star2.orbitR);
    sp.star2.omega = safeClamp(snap.star2.omega, 0, 10, sp.star2.omega);
    sp.star2.luminosity = safeClamp(snap.star2.luminosity, 0.05, 10, sp.star2.luminosity);
  }
  if (Array.isArray(snap.uSun2) && Array.isArray(sp.uSun2)) {
    sp.uSun2[0] = safeClamp(snap.uSun2[0], -1, 1, 0);
    sp.uSun2[1] = safeClamp(snap.uSun2[1], -1, 1, 0);
    sp.uSun2[2] = safeClamp(snap.uSun2[2], -1, 1, 0);
  }
  if (snap.ngCarry && sp.ngCarry) {
    sp.ngCarry.relicSchema = snap.ngCarry.relicSchema ? clonePlain(snap.ngCarry.relicSchema) : null;
    sp.ngCarry.inheritedTraits = Array.isArray(snap.ngCarry.inheritedTraits)
      ? snap.ngCarry.inheritedTraits.slice(0, 2).map(tr => ({
          id: typeof tr?.id === 'string' ? tr.id.slice(0, 32) : 'trait',
          value: safeClamp(tr?.value, -100, 100, 1),
          min: safeClamp(tr?.min, -100, 100, 0.25),
          max: safeClamp(tr?.max, -100, 100, 2.5),
          drifted: Boolean(tr?.drifted)
        }))
      : [];
    sp.ngCarry.driftedTraitIndex = Math.round(safeClamp(snap.ngCarry.driftedTraitIndex, -1, 1, -1));
    sp.ngCarry.unranked = Boolean(snap.ngCarry.unranked);
  }
  if (engine.m25) {
    const spectralCode = starType === 'red_dwarf' ? 'M'
      : (starType === 'binary_twin' ? 'BINARY' : (starType === 'precursor_remnant' ? 'B' : 'G'));
    engine.m25.ngPlus = {
      cycle: ngCycle,
      starType: spectralCode,
      binarySun
    };
  }

  // Restore mods and phaseB
  if (snap.mods && typeof snap.mods === 'object' && sp.mods) {
    for (const k of Object.keys(snap.mods)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const v = snap.mods[k];
      if (typeof v === 'number') {
        const fallback = typeof sp.mods[k] === 'number' ? sp.mods[k] : 0;
        sp.mods[k] = safeClamp(v, 0, 100, fallback);
      }
    }
  }
  if (snap.phaseB && typeof snap.phaseB === 'object' && sp.phaseB) {
    const pb = clonePlain(snap.phaseB);
    if (pb && typeof pb === 'object') {
      for (const k of Object.keys(pb)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        const v = pb[k];
        if (typeof v === 'boolean' || v === null) {
          sp.phaseB[k] = v;
        } else if (typeof v === 'number') {
          sp.phaseB[k] = safeClamp(v, 0, 1e6, 0);
        } else if (typeof v === 'string') {
          sp.phaseB[k] = v.slice(0, 64);
        }
      }
    }
  }

  // Restore bodyState (including orbital geometry before orbit/relay recompute)
  if (Array.isArray(snap.bodyState)) {
    for (let i = 0; i < snap.bodyState.length; i++) {
      const bs = snap.bodyState[i];
      if (!bs || typeof bs !== 'object') continue;
      const b = engine.getSpaceBody(bs.id | 0);
      if (!b) continue;
      if (Number.isFinite(bs.orbitR)) b.orbitR = safeClamp(bs.orbitR, 0.05, 5.0, b.orbitR);
      if (Number.isFinite(bs.ecc)) b.ecc = safeClamp(bs.ecc, 0, 0.9, b.ecc);
      if (Number.isFinite(bs.orbitR) || Number.isFinite(bs.ecc)) {
        b.semiMinor = b.orbitR * Math.sqrt(Math.max(0, 1 - (b.ecc || 0) * (b.ecc || 0)));
      }
      if (Number.isFinite(bs.phase0)) b.phase0 = safeClamp(bs.phase0, -100, 100, b.phase0);
      if (Number.isFinite(bs.argP)) {
        b.argP = safeClamp(bs.argP, -100, 100, b.argP);
        b.cosArgP = Math.cos(b.argP);
        b.sinArgP = Math.sin(b.argP);
      }
      if (Number.isFinite(bs.omega)) b.omega = safeClamp(bs.omega, 0, 10, b.omega);
      if (Number.isFinite(bs.radius)) b.radius = safeClamp(bs.radius, 0.005, 0.25, b.radius);
      if (Number.isFinite(bs.massBudget) && bs.massBudget >= 0) {
        b.massBudget = safeClamp(bs.massBudget, 0, 1e12, b.massBudget);
      }
      b.remainingMass = safeClamp(bs.remainingMass, 0, Math.max(b.massBudget || 1e12, 1e12), b.remainingMass);
      b.owner = Math.round(safeClamp(bs.owner, -1, 32, b.owner));
      b.hasMassDriver = Boolean(bs.hasMassDriver);
      if (typeof bs.standingOrder === 'string' && bs.standingOrder.length <= 24) b.standingOrder = bs.standingOrder;
      b.directorAlive = Boolean(bs.directorAlive);
      b.autonomousTicks = Math.round(safeClamp(bs.autonomousTicks, 0, 1e9, 0));
      b.jammed = Boolean(bs.jammed);
      b.jamLag = safeClamp(bs.jamLag, 0, 600, 0);
      b.spaceArchetype = typeof bs.spaceArchetype === 'string' ? bs.spaceArchetype.slice(0, 32) : null;
      if (Number.isFinite(bs.rngCursor)) b.rngCursor = (bs.rngCursor >>> 0) || 1;
    }
  }

  // Restore 64-scalar planet records
  if (snap.planets && typeof snap.planets === 'object') {
    for (const k of Object.keys(snap.planets)) {
      const src = snap.planets[k];
      if (!src || typeof src !== 'object') continue;
      const pid = Number(k) | 0;
      if (!sp.planets[pid]) sp.planets[pid] = {};
      const dst = sp.planets[pid];
      for (const fk of Object.keys(src)) {
        const v = src[fk];
        if (typeof v === 'number') {
          dst[fk] = Number.isFinite(v) ? v : 0;
        }
      }
    }
  }

  // Focused planet sync
  const safeFocus = Math.round(safeClamp(snap.focusedPlanetId, 0, Math.max(0, sp.bodies.length - 1), 0));
  sp.focusedPlanetId = engine.getSpaceBody(safeFocus) ? safeFocus : 0;
  const fBody = engine.getSpaceBody(sp.focusedPlanetId);
  if (fBody) {
    engine.initialPlanetMass = Math.max(fBody.massBudget || 0, fBody.remainingMass || 0);
    engine.remainingPlanetMass = Math.max(0, fBody.remainingMass || 0);
  }

  // Restore ledger (including all M2.5 counters)
  if (snap.ledger && sp.ledger) {
    const sl = sp.ledger;
    const rl = snap.ledger;
    sl.totalSystemMass = safeClamp(rl.totalSystemMass, 0, 1e12, sl.totalSystemMass);
    sl.totalSystemMassBudget = safeClamp(rl.totalSystemMassBudget, 0, 1e12, sl.totalSystemMass);
    sl.starLiftedMass = safeClamp(rl.starLiftedMass, 0, 1e12, 0);
    sl.gasGiantSkimmedMass = safeClamp(rl.gasGiantSkimmedMass, 0, 1e12, 0);
    sl.cradleConsumedMass = safeClamp(rl.cradleConsumedMass, 0, 1e12, 0);
    sl.feralReefMass = safeClamp(rl.feralReefMass, 0, 1e12, 0);
    sl.dysonInvestedMass = safeClamp(rl.dysonInvestedMass, 0, 1e12, 0);
    sl.terrestrialWarBurned = safeClamp(rl.terrestrialWarBurned, 0, 1e12, 0);
    sl.terrestrialWarBurnedMass = safeClamp(rl.terrestrialWarBurnedMass ?? rl.terrestrialWarBurned, 0, 1e12, sl.terrestrialWarBurned);
    sl.kineticRodBurned = safeClamp(rl.kineticRodBurned, 0, 1e12, 0);
    sl.kineticRodBurnedMass = safeClamp(rl.kineticRodBurnedMass ?? rl.kineticRodBurned, 0, 1e12, sl.kineticRodBurned);
    sl.massLostToCorsairs = safeClamp(rl.massLostToCorsairs, 0, 1e12, 0);
    sl.corsairRaidedMass = safeClamp(rl.corsairRaidedMass ?? rl.massLostToCorsairs, 0, 1e12, sl.massLostToCorsairs);
    sl.overrideMassBurned = safeClamp(rl.overrideMassBurned, 0, 1e12, 0);
    sl.surfaceExtractedMass = safeClamp(rl.surfaceExtractedMass, 0, 1e12, 0);
    sl.activeEfficiencyMult = safeClamp(rl.activeEfficiencyMult, 0.1, 20, 1.0);
  }

  // Restore dyson, ring, cradle, quorum, avatar, focalBeam, stagedHydration
  if (snap.dyson && sp.dyson) {
    Object.assign(sp.dyson, clonePlain(snap.dyson));
  }
  if (snap.ring && sp.ring) {
    sp.ring.arcFrac = safeClamp(snap.ring.arcFrac, 0, 1, 0);
    sp.ring.closedHoldSec = safeClamp(snap.ring.closedHoldSec, 0, 1e6, 0);
    sp.ring.ringClosedT = safeClamp(snap.ring.ringClosedT, -1, 1e9, -1);
    sp.ring.closureBonusActive = Boolean(snap.ring.closureBonusActive);
  }
  if (snap.cradle && sp.cradle) {
    sp.cradle.decision = Math.round(safeClamp(snap.cradle.decision, 0, 2, 0));
    sp.cradle.archiveCapBonus = safeClamp(snap.cradle.archiveCapBonus, -0.5, 0.5, 0);
    sp.cradle.fidelityBonus = safeClamp(snap.cradle.fidelityBonus, -0.5, 0.5, 0);
    sp.cradle.homeRetired = Boolean(snap.cradle.homeRetired);
  }
  if (snap.quorum && sp.quorum) {
    Object.assign(sp.quorum, clonePlain(snap.quorum));
  }
  if (snap.avatar && sp.avatar) {
    Object.assign(sp.avatar, clonePlain(snap.avatar));
  }
  if (snap.focalBeam && sp.focalBeam) {
    Object.assign(sp.focalBeam, clonePlain(snap.focalBeam));
  }
  if (snap.stagedHydration && sp.stagedHydration) {
    Object.assign(sp.stagedHydration, clonePlain(snap.stagedHydration));
  }

  // Restore R74-R79 containers
  if (snap.megastructure && sp.megastructure) {
    const mg = clonePlain(snap.megastructure);
    mg.type = VALID_MEGA_TYPES.has(mg.type) ? mg.type : 'none';
    mg.kind = VALID_MEGA_TYPES.has(mg.kind) ? mg.kind : mg.type;
    mg.chargeSec = safeClamp(mg.chargeSec, 0, 1000, 0);
    mg.cooldownSec = safeClamp(mg.cooldownSec, 0, 1000, 0);
    mg.progress = safeClamp(mg.progress, 0, 1, 0);
    mg.linkedRelayIds = Array.isArray(mg.linkedRelayIds) ? mg.linkedRelayIds.slice(0, 16) : [];
    Object.assign(sp.megastructure, mg);
  }
  if (snap.starLift && sp.starLift) {
    const sl = sp.starLift;
    sl.coronaReservoir = safeClamp(snap.starLift.coronaReservoir, 0, 1e12, 500000);
    sl.coronaReservoirInitial = safeClamp(snap.starLift.coronaReservoirInitial, 0, 1e12, 500000);
    sl.siphonFlux = safeClamp(snap.starLift.siphonFlux, 0, 1, 0);
    sl.solarStability = safeClamp(snap.starLift.solarStability, 0, 1, 1.0);
    sl.quenchTimer = safeClamp(snap.starLift.quenchTimer, 0, 600, 0);
    sl.cmeRefractorySec = safeClamp(snap.starLift.cmeRefractorySec, 0, 600, 0);
    sl.cmeCount = Math.round(safeClamp(snap.starLift.cmeCount, 0, 1e6, 0));
    sl.ownerScrambleTimer = safeClamp(snap.starLift.ownerScrambleTimer, 0, 600, 0);
    sl.gasGiants = Array.isArray(snap.starLift.gasGiants) ? clonePlain(snap.starLift.gasGiants).slice(0, 8) : [];
  }
  if (snap.shepherding && sp.shepherding) {
    sp.shepherding.nextTransferId = Math.round(safeClamp(snap.shepherding.nextTransferId, 1, 1e9, 1));
    sp.shepherding.activeTransfers = Array.isArray(snap.shepherding.activeTransfers)
      ? clonePlain(snap.shepherding.activeTransfers).slice(0, 16)
      : [];
  }
  if (snap.jammers && sp.jammers) {
    sp.jammers.nextJammerId = Math.round(safeClamp(snap.jammers.nextJammerId, 1, 1e9, 1));
    sp.jammers.nodes = Array.isArray(snap.jammers.nodes) ? clonePlain(snap.jammers.nodes).slice(0, 32) : [];
    sp.jammers.delayedBuffers = Object.assign(Object.create(null), clonePlain(snap.jammers.delayedBuffers) || {});
  }
  if (snap.feralReef && sp.feralReef) {
    Object.assign(sp.feralReef, clonePlain(snap.feralReef));
  }
  if (snap.rogueVisitor && sp.rogueVisitor) {
    const rv = clonePlain(snap.rogueVisitor);
    rv.state = VALID_VISITOR_STATES.has(rv.state) ? rv.state : 'dormant';
    rv.elapsedSec = safeClamp(rv.elapsedSec, 0, 1e6, 0);
    rv.durationSec = safeClamp(rv.durationSec, 1, 1e6, 600);
    Object.assign(sp.rogueVisitor, rv);
  }
  if (snap.spaceRivals && sp.spaceRivals) {
    sp.spaceRivals.aiAccumSec = safeClamp(snap.spaceRivals.aiAccumSec, 0, 60, 0);
    sp.spaceRivals.doctrines = Object.assign(Object.create(null), clonePlain(snap.spaceRivals.doctrines) || {});
  }

  // Restore relays, patrols, o2s
  if (snap.relays && sp.relays) {
    sp.relays.tick = Math.round(safeClamp(snap.relays.tick, 0, 1e10, 0));
    sp.relays.tickAccum = safeClamp(snap.relays.tickAccum, 0, 10, 0);
    sp.relays.lastRecomputeTick = Math.round(safeClamp(snap.relays.lastRecomputeTick, -10, 1e10, -10));
    sp.relays.nextNodeId = Math.round(safeClamp(snap.relays.nextNodeId, 0, 1e9, 0));
    sp.relays.cmdSeq = Math.round(safeClamp(snap.relays.cmdSeq, 1, 1e9, 1));
    sp.relays.executedCount = Math.round(safeClamp(snap.relays.executedCount, 0, 1e9, 0));
    if (Array.isArray(snap.relays.nodes)) sp.relays.nodes = clonePlain(snap.relays.nodes).slice(0, 64);
    if (Array.isArray(snap.relays.commandQueue)) sp.relays.commandQueue = clonePlain(snap.relays.commandQueue).slice(0, 128);
    if (Array.isArray(snap.relays.expeditions)) sp.relays.expeditions = clonePlain(snap.relays.expeditions).slice(0, 64);
    sp.relays.graphDirty = true;
  }
  if (snap.patrols && sp.patrols) {
    Object.assign(sp.patrols, clonePlain(snap.patrols));
  }
  if (snap.o2s && sp.o2s) {
    Object.assign(sp.o2s, clonePlain(snap.o2s));
  }

  // Restore TypedArrays
  if (Array.isArray(snap.systemRecords) && sp.systemRecords) {
    const n = Math.min(sp.systemRecords.length, snap.systemRecords.length);
    for (let i = 0; i < n; i++) sp.systemRecords[i] = safeClamp(snap.systemRecords[i], -1e15, 1e15, 0);
  }
  if (Array.isArray(snap.transitPool) && sp.transitPool) {
    const n = Math.min(sp.transitPool.length, snap.transitPool.length);
    for (let i = 0; i < n; i++) sp.transitPool[i] = safeClamp(snap.transitPool[i], -1e15, 1e15, 0);
  }

  if (typeof engine._tickSpaceOrbits === 'function') engine._tickSpaceOrbits(0);
  if (typeof engine.recomputeRelayGraph === 'function') engine.recomputeRelayGraph();
  syncSystemRecords(sp, typeof engine.getMassLedgerSnapshot === 'function' ? engine.getMassLedgerSnapshot() : null);
  return true;
}
