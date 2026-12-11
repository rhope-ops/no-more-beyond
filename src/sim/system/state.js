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
      radius: starR,
      occludeRadius: starR * (sp.occludeScale ?? 1.0),
      luminosity: 1.0,
      x: 0,
      y: 0,
      massBudget: 1e9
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
      rngCursor: (Math.floor(rand() * 0x7FFFFFFF) + 1) >>> 0
    });
  }

  return bodies;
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
    return sp;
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
