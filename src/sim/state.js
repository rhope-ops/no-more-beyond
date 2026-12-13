import { GAME } from '../catalog.js';
import { createRng, createRngStreams } from './rng.js';
import { initSpaceState } from './system/state.js';
import { M25_FLOW_CELLS, isM25On, initM25State, initM25MassLedgers, buildM25Passability, requestM25FlowGoal, worldToFlowCell } from './m25.js';
import { createSwarm64kPool, spawnSwarm64kProbe, getSwarm64kExtraCount, computeSunVector } from './swarm64k.js';
import { initM25PresenceState, rebuildDoctrineDistanceField, emitDoctrineWave } from './m25_presence.js';
import { initM25CoopState } from './m25_coop_avatar.js';
import { initM25EnginesState, seedAbyssalThermalVents, parseMutatorSeed, resolveConfigMutators } from './m25_engines.js';
import { initM25ChainsState, onSwarmProbeSwapped } from './m25_chains.js';
import { initM4State, syncM4AfterReset } from './m4.js';

function _speciesToLineageIdx(sp) {
  if (!sp || !sp.id) return 0;
  for (let i = 0; i < GAME.species.length; i++) {
    if (GAME.species[i].id === sp.id) return i;
  }
  if (Array.isArray(GAME.m25Species)) {
    for (let i = 0; i < GAME.m25Species.length; i++) {
      if (GAME.m25Species[i].id === sp.id) return GAME.species.length + i;
    }
  }
  return 0;
}

export const SIM_DIR_MAP = Object.create(null);
for (let _sdi = 0; _sdi < GAME.directives.length; _sdi++) {
  SIM_DIR_MAP[GAME.directives[_sdi].id] = GAME.directives[_sdi];
}

export const SIM_GEO_W = 256;
export const SIM_GEO_H = 192;

export const SIM_SLOT_COS = new Float32Array(GAME.maxRenderedProbes);
export const SIM_SLOT_SIN = new Float32Array(GAME.maxRenderedProbes);
for (let _si = 0; _si < GAME.maxRenderedProbes; _si++) {
  const _sa = _si * 2.39996;
  SIM_SLOT_COS[_si] = Math.cos(_sa);
  SIM_SLOT_SIN[_si] = Math.sin(_sa);
}
export const SIM_SIN_LUT = new Float32Array(256);
for (let _sl = 0; _sl < 256; _sl++) {
  SIM_SIN_LUT[_sl] = Math.sin((_sl / 256) * Math.PI * 2);
}
export const SIM_RAD_TO_LUT = 256 / (Math.PI * 2);

export const CAT_COLLECTOR = 0;
export const CAT_EXPLORER = 1;
export const CAT_LOGISTIC = 2;
export const CAT_SOLDIER = 3;
export const CAT_ARCHITECT = 4;
export const CAT_DIRECTOR = 5;

export const OUT_NORMAL = 0;
export const OUT_INSIGHT = 1;
export const OUT_REVELATION = 2;
export const OUT_ANOMALY = 3;
export const OUT_ABERRATION = 4;

export const ROLE_COLLECTION = 0;
export const ROLE_EXPANSION = 1;
export const ROLE_AGGRESSION = 2;
export const ROLE_CONSOLIDATION = 3;
export const ROLE_IMPROVISATION = 4;

export const ACT_IDLE = 0;
export const ACT_HARVEST = 1;
export const ACT_SIPHON = 2;
export const ACT_HAUL = 3;
export const ACT_EXPLORE = 4;
export const ACT_FIGHT = 5;
export const ACT_REPLICATE = 6;
export const ACT_MAT = 7;
export const ACT_CHAIN = 8;
export const ACT_BALLISTIC = 9;

export const CARGO_ENERGY = 5;
export const CARGO_SALVAGE = 6;

export function initEngineState(seed = 20261209, config = {}) {
    this.config = {
      ...GAME.presets.standard,
      ...config
    };
    let effSeed = seed >>> 0;
    if (isM25On(this.config) && typeof this.config.mutatorSeed === 'string' && this.config.mutatorSeed.length > 0) {
      const parsed = parseMutatorSeed(this.config.mutatorSeed);
      if (parsed.valid) effSeed = parsed.seed >>> 0;
    }
    this.seed = effSeed;
    this.rng = createRngStreams(this.seed);
    this.rand = this.rng.world;

    // Pooled SoA arrays (zero per-frame GC)
    const N = GAME.maxRenderedProbes;
    this.maxProbes = N;
    this.px = new Float32Array(N);      // normalized surface lon/x in [-1, 1]
    this.py = new Float32Array(N);      // normalized surface lat/y in [-1, 1]
    this.vx = new Float32Array(N);
    this.vy = new Float32Array(N);
    this.ang = new Float32Array(N);
    this.hp = new Float32Array(N);
    this.cargo = new Float32Array(N);
    this.cargoType = new Uint8Array(N); // 0..4 = T1..T5 material, 5 = Energy
    this.xpCarry = new Float32Array(N);
    this.repTimer = new Float32Array(N);
    this.cat = new Uint8Array(N);       // 0..5 category
    this.tier = new Uint8Array(N);      // 1..5 (MK-I..MK-V)
    this.role = new Uint8Array(N);      // 0..4 active task (Universal Plasticity)
    this.action = new Uint8Array(N);    // 0..6 explicit readable action state
    this.repChannel = new Float32Array(N); // 0 = idle, >0..repDuration = visible replication assembly channel
    this.repDuration = new Float32Array(N);
    this.repChildX = new Float32Array(N);
    this.repChildY = new Float32Array(N);
    this.repPendingOut = new Uint8Array(N);
    this.repPendingCat = new Uint8Array(N);
    this.repPendingTier = new Uint8Array(N);
    this.outcome = new Uint8Array(N);   // 0..4 outcome state
    this.faction = new Uint8Array(N);   // 0 = player, 1..K = rivals, 255 = aberrant hostile
    this.targetNode = new Int16Array(N);
    this.targetVent = new Int8Array(N); // -1 if material node, >=0 if siphoning Thermal Vent
    this.chainPrev = new Int32Array(N); // -1 if unlinked, else index of anchor probe behind
    this.improvTimer = new Float32Array(N); // >0 while probe is actively improvising / aligned with a ripple
    this.age = new Float32Array(N);     // elapsed operational age (seconds)
    this.maxAge = new Float32Array(N);  // finite lifespan (scales with generation, tier, statLife, optimizations)
    this.gen = new Uint16Array(N);      // generational lineage (GEN 1, 2, 3...)
    // Heritable per-probe attributes (mutated upward by Improvisation / Insight / Revelation!)
    this.statYield = new Float32Array(N);
    this.statSpeed = new Float32Array(N);
    this.statCap = new Float32Array(N);
    this.statLife = new Float32Array(N);
    this.statSensor = new Float32Array(N);
    this.tandemLeader = new Int32Array(N); // -1 if solo, else index of veteran leader probe
    this.isReplete = new Uint8Array(N);    // 1 if anchored as a Replete living Energy battery
    this.isAerial = new Uint8Array(N);     // 1 if high-altitude flying SKY-SCOUT Explorer
    this.lastFogX = new Float32Array(N);
    this.lastFogY = new Float32Array(N);
    this.stuckTimer = new Float32Array(N);
    this.stuckCheckAge = new Float32Array(N);
    this.wallHand = new Int8Array(N);
    this.avoidNode = new Int16Array(N);
    this.prevCheckX = new Float32Array(N);
    this.prevCheckY = new Float32Array(N);
    this.patrolX = new Float32Array(N);
    this.patrolY = new Float32Array(N);
    this._homeCacheX = new Float32Array(N);
    this._homeCacheY = new Float32Array(N);
    this._homeCacheId = new Int16Array(N);
    this._probeCell = new Int32Array(N);
    this._probeGx = new Uint8Array(N);
    this._probeGy = new Uint8Array(N);
    this._goalX = new Float32Array(N);
    this._goalY = new Float32Array(N);
    this._goalR = new Float32Array(N);
    this._goalF = new Uint8Array(N);
    this._boidX = new Float32Array(N);
    this._boidY = new Float32Array(N);
    this.alive = new Uint8Array(N);
    this.activeCount = 0;
    this._activeIds = new Int32Array(N);
    this._playerIds = new Int32Array(N);
    this._directorIds = [];
    this._foeIds = [];
    this._catCounts = new Int32Array(6);
    this._nodeCounts = new Uint32Array(1500);
    this._nodeHarvCounts = new Uint32Array(1500);
    this._ventCounts = new Uint32Array(256);
    this._isRatchetAnchor = new Uint8Array(N);
    this._archiveRecall = new Uint8Array(N);
    this._livePlayerSlots = new Int32Array(N);
    this._livePlayerPos = new Int32Array(N);
    this._livePlayerCount = 0;
    this._playerDirectorCount = 0;
    this._highWaterSlot = 0;
    this._interactCd = 0.5;
    this._fogTickCursor = 0;
    this._structFogCd = 0.5;
    this._tickSeq = 0;
    this._rivalDirs = [];
    this._rivalCombatMults = [];

    // Granular Three-State Fog of War grid (256 x 192 across world [-1, 1] x [-0.85, 0.85])
    this.fogW = 256;
    this.fogH = 192;
    this.fog = new Uint8Array(this.fogW * this.fogH);
    this.liveVision = new Float32Array(this.fogW * this.fogH);
    this._litCells = new Int32Array(this.fogW * this.fogH);
    this._litFlag = new Uint8Array(this.fogW * this.fogH);
    this._litCount = 0;

    // Zero-allocation 64 x 48 spatial hash grid for O(1) boids flocking, trails, choke frontage & massive melee combat
    this._gridW = 64;
    this._gridH = 48;
    const gridCells = this._gridW * this._gridH;
    this._gridHead = new Int32Array(gridCells);
    this._gridNext = new Int32Array(N);
    this._gridMask = new Uint32Array(gridCells);
    this._gridContested = new Uint8Array(gridCells);
    this._occCells = new Int32Array(gridCells);
    this._occCount = 0;
    this._trailGrid = new Uint8Array(gridCells);
    this._chokeFrontP = new Uint8Array(gridCells);
    this._chokeFrontE = new Uint8Array(gridCells);
    this._trophCellLastT = new Float32Array(gridCells).fill(-10);
    // Grouped non-public internal state & scratch buffers (keeps NMBEngine well under V8's 268 fast-property ceiling)
    this._internal = {
      currentDraftIsBanked: false,
      pendingWindowAdvance: false,
      windowXpStart: 0,
      limbAlertSeq: 1,
      audioLastT: Object.create(null),
      rateTimer: 0.5,
      cachedDirId: '',
      cachedDirRank: -1,
      cachedDirObj: null,
      siegeCnt: new Int32Array(32),
      siegePow: new Float64Array(32),
      activeLen: 0,
      playerLen: 0,
      linkedTarget: new Uint8Array(N)
    };

    // Pre-declare EVERY instance property in constructor (locks V8 Double & Object hidden classes -> 0 wrong-map deopts!)
    this._geoW = SIM_GEO_W;
    this._geoH = SIM_GEO_H;
    const geoLen = SIM_GEO_W * SIM_GEO_H;
    this._geoGrid = new Float32Array(geoLen);
    this._geoGradX = new Float32Array(geoLen);
    this._geoGradY = new Float32Array(geoLen);
    this._geoChoke = new Uint8Array(geoLen);
    this._geoRidgeFactor = new Float32Array(geoLen);
    this._geoRidgeNX = new Float32Array(geoLen);
    this._geoRidgeNY = new Float32Array(geoLen);
    this._nodeGridW = 32;
    this._nodeGridH = 24;
    this._nodeGridHead = new Int16Array(32 * 24).fill(-1);
    this._nodeGridNext = new Int16Array(1500).fill(-1);
    this._terrainSeedPhase = 0.5;
    this._homeX = 0.5;
    this._homeY = 0.5;
    this._homeCacheIdx = -1;
    this._snapX = 0.5;
    this._snapY = 0.5;
    this._goalTx = 0.5;
    this._goalTy = 0.5;
    this._goalStopRad = 0.5;
    this._goalFlags = 0;
    this._f64 = new Float64Array(16);
    this._curDir = GAME.directives[0];
    this._curRisk = GAME.doctrine.risks[1];
    this._curPrio = GAME.doctrine.priorities[1];
    this._curSp = GAME.species[0];
    this._needByTier = new Float32Array(5);
    this._totalVentWorkers = 0;
    this._maxVentWorkers = 1;
    this._energyUrgency = 0.5;
    this._rivalFairPhysCap = 400;
    this._playerCombatMult = 1.5;
    this._bpEff = 1.5;
    this._bpAnom = 0.5;

    this.appliedCards = [];
    this.ownedUniqueIds = new Set();
    this.orbitalNodes = [];
    this.fxRipples = [];
    this.fxPulses = [];
    this.fxFloaters = [];
    this.fxShots = [];
    this.fxBursts = [];
    this.fxWaves = [];
    this.fxPillars = [];
    this.conflicts = [];
    this.limbAlerts = [];
    this.audioEvents = [];
    this.trophCd = 0.5;

    this.playerSpecies = GAME.species[0];
    this.playerPersonality = 'Curious';
    this.playerDrives = { hunger: 45.5, caution: 25.5, plasticity: 40.5, voracity: 45.5, paranoia: 25.5 };
    this.playerChronicle = [];
    this.nodes = [];
    this.vents = [];
    this.rivals = [];
    this.ridges = [];
    this.resRates = { common: 0.5, uncommon: 0.5, rare: 0.5, exotic: 0.5, nevenite: 0.5 };
    this._prevRes = { common: 12.5, uncommon: 0.5, rare: 0.5, exotic: 0.5, nevenite: 0.5 };
    this.activeCollectors = { common: 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
    this.bottlenecks = { energyLow: false, memoryFull: false, replicationStalled: false };
    this.interactiveCollapse = false;
    this.collapsePrompt = null;
    this.cairns = [];
    this.caches = [];
    this._buildStructCd = 0.5;
    this.quorumBeacon = null;
    this.antMill = null;
    this.phase = 'intro';
    this.phaseTime = 0.5;
    this.totalTime = 0.5;
    this.windowNum = 1;
    this.scaleTier = 0;
    this.speedMult = 1;
    this.autoCycle = false;
    this.initialPlanetMass = 2400000.5;
    this.remainingPlanetMass = 2400000.5;
    this.resources = { common: 18.5, uncommon: 0.5, rare: 0.5, exotic: 0.5, nevenite: 0.5 };
    this.discoveredResources = { common: true, uncommon: false, rare: false, exotic: false, nevenite: false };
    this.lowOrbitUnlocked = false;
    this.nearOrbitUnlocked = false;
    this.orbitalMiningUnlocked = false;
    this.energyCap = 60.5;
    this.energy = 43.5;
    this.energyIn = 1.4;
    this.energyOut = 1.1;
    this.energyNet = 0.4;
    this.energyBrownout = false;
    this.logicalMultiplier = 1.5;
    this.playerProbeCount = 0;
    this._factionCounts = new Int32Array(32);
    this._freeStack = new Int32Array(N);
    this._freeTop = N;
    this.pingCooldown = 0.5;
    this.bivouacs = [];
    this.coreHp = 100.5;
    this.schemaXp = 0.5;
    this.appliedXp = 0.5;
    this.hivemindLevel = 1;
    this.capacityBase = GAME.memory.baseCapacity;
    this.capacityCards = 0;
    this.decayCut = 0.5;
    this.integrationShock = 0.5;
    this.archivedBlueprints = [];
    this.activeTrials = [];
    this.volatileBuffer = [];
    this.blackBoxes = [];
    this.wrecks = [];
    this.wreckSeq = 1;
    this.bpSeq = 1;
    this.windowDirective = 'collection';
    this.directiveLocked = false;
    this.directivePrompt = true;
    this.directiveMastery = { collection: 0, expansion: 0, aggression: 0, consolidation: 0, improvisation: 0 };
    this.introspectionPools = { accumulation: [], hivemind: [], blueprint: [] };
    this.introspectionPicks = { accumulation: [], hivemind: [], blueprint: [] };
    this.introspectionRerolls = { accumulation: -1, hivemind: -1, blueprint: -1 };
    this.mods = {
      ratchetUnlock: false,
      ratchetExp: GAME.synergy.ratchetExponentBase,
      haulMult: 1.5,
      haulCapFlat: 0.5,
      xpRelayMult: 1.5,
      fidelityFlat: 0.5,
      repMult: 1.5,
      xpGainMult: 1.5,
      diagSpeed: 1.5,
      combatMult: 1.5,
      surrenderBonus: 0.5,
      orbitMult: 1.5,
      directorRadius: GAME.synergy.directorAuraRadius,
      revBonus: 0.5,
      aberrRisk: 0.5,
      bonusSlots: 0,
      harvestFlat: 0.5,
      twinBud: false,
      ventMult: 1.5,
      nightImmune: false,
      energyDrainCut: 0.5,
      sensorBonus: 0.5,
      speedBonus: 0.5,
      stormImmune: false,
      salvageBonus: 0.5,
      wreckSpawnsSoldier: false,
      masteryXpMult: 0.5,
      driftCut: 0.5,
      fidelityAnchor: false,
      tameAberrations: false,
      autoVentRelay: false,
      lifespanMult: 1.5,
      chokeBonus: 0.5,
      bridgeSpan: false,
      thermalBall: false,
      skyScoutBoost: false,
      quarantineSmelt: false,
      pingCdCut: 0.5,
      vortexLure: false,
      quorumCapMult: 1.5,
      shockCut: 0.5,
      blackBoxLifeMult: 1.5,
      soldierCombatMult: 1.5,
      salvageHaulSlow: 0.5,
      volatileRevBonus: 0.5
    };
    this.pings = [];
    this.pingSeq = 1;
    this.observedFunctions = [0.5, 0.5, 0.5, 0.5, 0.5];
    this.observedCategories = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    this.observedAberrations = 0.5;
    this.riskIdx = 1;
    this.priorityIdx = 1;
    this.activeGambits = {};
    this.gambitCooldowns = {};
    this.firstMiracleSeen = false;
    this.miraclePrompt = null;
    this._deferredMiraclePrompt = null;
    this.weather = {
      solarStormTimer: 0.5,
      nextSolarStorm: 48.5,
      localStorm: { x: 0.2, y: -0.1, r: 0.16, kind: 'dust', active: false, timer: 0.5 },
      quake: { active: false, x: 0.5, y: 0.5, r: 0.11, timer: 0.5, maxTimer: 4.5 },
      nextQuake: 58.5
    };
    this.trails = [];
    this.introspectionOffers = [];
    this.bankedIntrospections = 0;
    this.bankedDraftQueue = [];
    this.currentDraftEra = 'early';
    this.exhaustion = 0;
    this.aggressionStreak = 0;
    this.gambleFailStreak = 0;
    this.failureSchemaXpThisWindow = 0;
    this.fragmentationMemory = 0;
    this.convergenceState = 'contested';
    this.convergenceRoute = null;
    this.launched = false;
    this.spaceTransition = null;
    this.windowTelemetry = {
      harvested: 0.5,
      replications: 0,
      insights: 0,
      revelations: 0,
      anomalies: 0,
      aberrations: 0,
      assimilations: 0,
      dominantFunction: 'COLLECTION',
      dominantCategory: 'COLLECTOR'
    };
    this.metaInsights = { planetsConquered: 0, resets: 0, permanentCapacity: 0, fidelityFloor: 0.5, worldsSeeded: [] };
    this.metaInsights.fidelityFloor = 0;
    this.events = [];
    // Wave A2+ nested container (adds 1 top-level key -> 258 total <= 268 V8 fast-properties ceiling)
    this.m2 = {
      cardRanks: Object.create(null),
      passiveSchemas: [],
      swapsUsedThisIntrospection: 0,
      twinRepCounter: 0,
      rawMods: {
        repMult: 0,
        speedBonus: 0,
        harvestFlat: 0,
        combatMult: 0,
        soldierCombatMult: 0,
        fidelityFlat: 0,
        energyDrainCut: 0,
        haulMult: 0,
        sensorBonus: 0,
        xpGainMult: 0
      },
      // Wave A3: Supply, Safety Valves, Salvage, Convex Exhaustion & R32 scratch (0 new top-level keys)
      supplyFactor: 1.0,
      deployedAggroCount: 0,
      garrisonSoldierCount: 0,
      transmutedThisWindow: 0,
      coreHpLossThisWindow: 0,
      nearOrbitNeveniteThisWindow: 0,
      huskReclaimCount: 0,
      cargoMeta: new Uint8Array(N),
      windowExhaustion: 0,
      playerPeakProbes: 1,
      overshootIntegral: 0,
      windowElapsed: 0,
      playerCoreBesieged: false,
      rivalDeployedAggro: new Float32Array(32),
      rivalGarrisonSoldiers: new Int32Array(32),
      rivalCounterRaiders: new Int32Array(32),
      counterAdaptTimer: 1.5,
      // Wave A4: Convergence State Machine, Victory Routes & Space Stub (0 new top-level keys)
      convergence: {
        conqueredCores: 0,
        playerWindowMass: 0,
        rivalWindowMass: Object.create(null),
        lastConsolidatedShare: 0,
        lastLargestRivalShare: 0,
        metabolicStreak: 0,
        massDriverRing: {
          built: false,
          destroyed: false,
          hp: 0,
          maxHp: GAME.convergence.massDriverRingHp,
          x: -0.32,
          y: 0.08
        },
        launchTetherUnlocked: false,
        triggerWindow: 0,
        splitFrozen: false,
        splitResults: [],
        sabotageAttackers: [],
        holdoutIds: [],
        sabotageDuration: 0,
        sabotageElapsed: 0,
        sabotagePaused: false,
        assaultCount: 0,
        convergedAwarded: false,
        stateHistory: ['contested']
      },
      // Wave A5: Emergent Swarm Systems (R23-R26, 0 new top-level keys, zero-GC SoA)
      swarm: {
        // Per-probe SoA (N = GAME.maxRenderedProbes)
        // millId encoding: 255 = none; 0..31 = Mill/Lure slot; 128..135 = Thermal Sink Ball slot 0..7
        millId: new Uint8Array(N).fill(255),
        shimT: new Float32Array(N).fill(-10),
        routeEdge: new Int16Array(N).fill(-1),
        routeGen: new Uint16Array(N),
        infectTimer: new Float32Array(N),
        cargoCorrupt: new Uint8Array(N),
        // R23: Probe Mill & Vortex Lure Pool (size 32)
        millPoolSize: 32,
        millActive: new Uint8Array(32),
        millCx: new Float32Array(32),
        millCy: new Float32Array(32),
        millR: new Float32Array(32),
        millOmega: new Float32Array(32),
        millCount: new Uint32Array(32),
        millTtl: new Float32Array(32),
        millFaction: new Uint8Array(32),
        millLureOwner: new Int8Array(32).fill(-1),
        millRollTimer: 0,
        lureCooldown: 0,
        millFactionCounts: new Uint32Array(32),
        // R24: Physarum Arterial Graph (<= 256 nodes, <= 1024 edges)
        anCount: 0,
        anX: new Float32Array(256),
        anY: new Float32Array(256),
        anKind: new Uint8Array(256),
        anFaction: new Uint8Array(256),
        anNextHop: new Uint16Array(256).fill(65535),
        anAltHop: new Uint16Array(256).fill(65535),
        anDist: new Float32Array(256).fill(1e9),
        anDirty: new Uint8Array(256),
        aeCount: 0,
        aeA: new Uint16Array(1024),
        aeB: new Uint16Array(1024),
        aeLen: new Float32Array(1024),
        aeFlow: new Float32Array(1024),
        aeFlowAcc: new Float32Array(1024),
        aeD: new Float32Array(1024),
        aeState: new Uint8Array(1024),
        aeGen: new Uint16Array(1024),
        aeLowTimer: new Float32Array(1024),
        aeSeverTimer: new Float32Array(1024),
        anAdjHead: new Int16Array(256).fill(-1),
        aeAdjNextA: new Int16Array(1024).fill(-1),
        aeAdjNextB: new Int16Array(1024).fill(-1),
        bfsQueue: new Uint16Array(256),
        bfsHead: 0,
        bfsTail: 0,
        bfsInQueue: new Uint8Array(256),
        bfsDirty: false,
        arteryTimer: 0,
        arteryGraphBuilt: false,
        arteryActiveCount: 0,
        activeEdges: new Uint16Array(1024),
        aeSpeedMul: new Float32Array(1025).fill(1.0),
        // R25: Shimmering Waves & Thermal Sink Ball Pool (size 8)
        shimActiveCount: 0,
        shimActiveIds: new Uint32Array(128),
        shimActiveLen: 0,
        shimCellMark: new Uint8Array(this._gridW * this._gridH),
        shimMarkTag: 255,
        sinkPoolSize: 8,
        sinkActive: new Uint8Array(8),
        sinkCx: new Float32Array(8),
        sinkCy: new Float32Array(8),
        sinkTargetId: new Int32Array(8).fill(-1),
        sinkHeat: new Float32Array(8),
        sinkCount: new Uint32Array(8),
        sinkTtl: new Float32Array(8),
        sinkFaction: new Uint8Array(8),
        targetShutdownT: new Float32Array(N),
        targetSinkCd: new Float32Array(N),
        targetBaseHeat: new Float32Array(N),
        // R26: Corrupted Salvage & Quarantine Smelters
        chaosSpike: 0,
        infectWindowT: 0,
        infectOdds: 0,
        allowRawCorruptOverride: false,
        smelterTimer: 0,
        infectCount: 0,
        shutdownCount: 0,
        sinkCdCount: 0,
        baseHeatCount: 0,
        activeMillSlots: 0,
        activeSinkSlots: 0,
        cleanWreckTick: -1,
        hasCleanWreck: false,
        _canPickCorrupt: false,
        _wMinX: 9,
        _wMaxX: -9,
        _wMinY: 9,
        _wMaxY: -9,
        rng: createRng(((seed >>> 0) ^ 0x51A2C3D4) >>> 0)
      }
    };

    // Phase B Wave B0-B1: single top-level space container (keeps Object.keys(engine) === 259 <= 268)
    this.space = initSpaceState(this.seed, this.config);
    // Phase A.5 (M2.5): single top-level m25 container (Object.keys(engine) === 260 <= 268)
    this.m25 = initM25State(this.seed, this.config);
    // Phase C (M4): single top-level m4 container (Object.keys(engine) === 261 <= 268)
    this.m4 = initM4State(this.seed, this.config);

    this.resetWorld(true);
  }

export const stateMethods = {
  resetWorld(includeIntro = true) {
    this.rng = createRngStreams(this.seed);
    this.rand = this.rng.world;
    this.alive.fill(0);
    this._isRatchetAnchor.fill(0);
    this._archiveRecall.fill(0);
    this._trophCellLastT.fill(-10);
    this._internal.windowXpStart = 0;
    this._internal.siegeCnt.fill(0);
    this._internal.siegePow.fill(0);
    this.lastFogX.fill(99);
    this.lastFogY.fill(99);
    this.stuckTimer.fill(0);
    this.stuckCheckAge.fill(0);
    for (let i = 0; i < this.maxProbes; i++) this.wallHand[i] = (i & 1) ? 1 : -1;
    this.avoidNode.fill(-1);
    this.prevCheckX.fill(0);
    this.prevCheckY.fill(0);
    this.patrolX.fill(99);
    this.patrolY.fill(99);
    this._homeCacheX.fill(0);
    this._homeCacheY.fill(0);
    this._homeCacheId.fill(-1);
    this._probeCell.fill(0);
    this._probeGx.fill(0);
    this._probeGy.fill(0);
    this._goalX.fill(0);
    this._goalY.fill(0);
    this._goalR.fill(0.0055);
    this._goalF.fill(0);
    this._boidX.fill(0);
    this._boidY.fill(0);
    this._internal.activeLen = 0;
    this._internal.playerLen = 0;
    this._internal.linkedTarget.fill(0);
    this._directorIds.length = 0;
    this._foeIds.length = 0;
    this._catCounts.fill(0);
    this._livePlayerPos.fill(-1);
    this._livePlayerCount = 0;
    this._playerDirectorCount = 0;
    this._highWaterSlot = 0;
    this._gridHead.fill(-1);
    this._gridNext.fill(-1);
    this._gridMask.fill(0);
    this._gridContested.fill(0);
    this._occCount = 0;
    this._litFlag.fill(0);
    this._litCount = 0;
    this._trailGrid.fill(0);
    this._chokeFrontP.fill(0);
    this._chokeFrontE.fill(0);
    this._homeX = 0;
    this._homeY = 0;
    this._homeCacheIdx = -1;
    this._snapX = 0;
    this._snapY = 0;
    this._goalTx = 0;
    this._goalTy = 0;
    this._goalStopRad = 0.0055;
    this._goalFlags = 0;
    this._totalVentWorkers = 0;
    this._rivalDirs.length = 0;
    this._rivalCombatMults.length = 0;
    this._tickSeq = 0;
    this._interactCd = 0;
    this._fogTickCursor = 0;
    this._structFogCd = 0;
    this._internal.cachedDirId = '';
    this._internal.cachedDirRank = -1;
    this._internal.cachedDirObj = null;
    this.action.fill(ACT_IDLE);
    this.repChannel.fill(0);
    this.repDuration.fill(2.2);
    this.repPendingOut.fill(OUT_NORMAL);
    this.cargoType.fill(0);
    this.targetVent.fill(-1);
    this.chainPrev.fill(-1);
    this.improvTimer.fill(0);
    this.age.fill(0);
    this.maxAge.fill(160);
    this.gen.fill(1);
    this.statYield.fill(1);
    this.statSpeed.fill(1);
    this.statCap.fill(1);
    this.statLife.fill(1);
    this.statSensor.fill(1);
    this.tandemLeader.fill(-1);
    this.isReplete.fill(0);
    this.isAerial.fill(0);
    this.fog.fill(0);
    this.liveVision.fill(0);
    this.appliedCards = [];
    this.ownedUniqueIds = new Set();
    this.orbitalNodes = [];
    this.fxRipples = [];
    this.fxPulses = [];
    this.fxFloaters = []; // { x, y, text, color, ttl, maxTtl }
    this.fxShots = [];    // { x1, y1, x2, y2, color, ttl, maxTtl }
    this.fxBursts = [];   // { x, y, color, ttl, maxTtl }
    this.fxWaves = [];    // { x1, y1, x2, y2, color, ttl, maxTtl }
    this.fxPillars = [];  // { x, y, color, ttl, maxTtl }
    this.conflicts = [];  // { x, y, colA, colB, ttl }
    this.limbAlerts = []; // { id, x, y, color, label, kind, ttl } (R20, bounded <= 8)
    this._internal.limbAlertSeq = 1;
    this.audioEvents = []; // Contract A.8 deterministic audio event queue (<= 32, zero RNG)
    this._internal.audioLastT = Object.create(null);
    this.trophCd = 0;
    this.activeCount = 0;

    // Player Race (Myrmidon by default; Random or any of the 5 Races, plus R54 M2.5 lineages when enabled)
    const wantSp = this.config.playerSpecies || 'myrmidon';
    const m25SpOn = isM25On(this.config) && Array.isArray(GAME.m25Species) && GAME.m25Species.length > 0;
    let pickedSp = wantSp !== 'random' ? GAME.species.find(s => s.id === wantSp) : null;
    if (!pickedSp && wantSp !== 'random' && m25SpOn) {
      pickedSp = GAME.m25Species.find(s => s.id === wantSp) || null;
    }
    if (pickedSp) {
      this.playerSpecies = pickedSp;
    } else if (m25SpOn) {
      const totalSp = GAME.species.length + GAME.m25Species.length;
      const spIdx = Math.floor(this.rng.world() * totalSp);
      this.playerSpecies = spIdx < GAME.species.length ? GAME.species[spIdx] : GAME.m25Species[spIdx - GAME.species.length];
    } else {
      this.playerSpecies = GAME.species[Math.floor(this.rng.world() * GAME.species.length)];
    }
    this.playerPersonality = 'Curious';
    this.playerDrives.hunger = 45;
    this.playerDrives.caution = 25;
    this.playerDrives.plasticity = 40;
    this.playerDrives.voracity = 45;
    this.playerDrives.paranoia = 25;
    this.playerChronicle = [{ w: 1, t: 0, delta: 'Awakened', reason: `${this.playerSpecies.name} seed awakened (Curious)` }];

    // Basalt terrain ridges, live net/s flow telemetry, silent bottleneck cues, and rival collapse prompt
    this.ridges = [];
    this.resRates.common = 0; this.resRates.uncommon = 0; this.resRates.rare = 0; this.resRates.exotic = 0; this.resRates.nevenite = 0;
    this._prevRes.common = 12; this._prevRes.uncommon = 0; this._prevRes.rare = 0; this._prevRes.exotic = 0; this._prevRes.nevenite = 0;
    this._internal.rateTimer = 0;
    this.activeCollectors.common = 0; this.activeCollectors.uncommon = 0; this.activeCollectors.rare = 0; this.activeCollectors.exotic = 0; this.activeCollectors.nevenite = 0;
    this.bottlenecks.energyLow = false; this.bottlenecks.memoryFull = false; this.bottlenecks.replicationStalled = false;
    this.interactiveCollapse = false;
    this.collapsePrompt = null;

    // Living Swarm-Insect Structures & Phenomena
    this.cairns = [{ x: -0.340, y: 0.094, mass: 0.5, husks: 0 }];
    this.cairns[0].mass = 0;
    this.caches = []; // Constructible field Resource Caches: { x, y, stored, cap, faction }
    this._buildStructCd = 0;
    this.quorumBeacon = null; // { x, y, targetNode, timer, aligned }
    this.antMill = null;      // { x, y, r, ttl }

    this.phase = (this.m4 && this.m4.enabled) ? 'orientation' : (includeIntro ? 'intro' : 'contemplation');
    this.phaseTime = 0;
    this.totalTime = 0;
    this.windowNum = 1;
    this.scaleTier = 0; // 0=1a Surface, 1=1b Regional, 2=1c Continental (+low orbit), 3=1d Planetary (+near orbit)
    this.speedMult = 1;
    this.autoCycle = false;

    // Vast finite planetary mass (2.5x-3x larger continental world!) & 5 resource tiers
    this.initialPlanetMass = Math.round(2400000 * this.config.worldSize * this.config.richness);
    this.remainingPlanetMass = this.initialPlanetMass;
    this.resources.common = 18;
    this.resources.uncommon = 0;
    this.resources.rare = 0;
    this.resources.exotic = 0;
    this.resources.nevenite = 0;
    this.discoveredResources = { common: true, uncommon: false, rare: false, exotic: false, nevenite: false };
    this.lowOrbitUnlocked = false;
    this.nearOrbitUnlocked = false;
    this.orbitalMiningUnlocked = false;

    // Option 1B Dedicated Energy Grid (constant drain + solar/thermal vent generation + Replete batteries)
    this.energyCap = Math.max(40, 60 + (this.playerSpecies.energyCapBonus || 0));
    this.energy = Math.round(this.energyCap * 0.72);
    this.energyIn = 1.4;
    this.energyOut = 1.0;
    this.energyNet = 0.4;
    this.energyBrownout = false;
    this.vents = [];

    this.logicalMultiplier = 1;
    this.playerProbeCount = 0;
    this._factionCounts.fill(0);
    for (let i = 0; i < this.maxProbes; i++) this._freeStack[i] = this.maxProbes - 1 - i;
    this._freeTop = this.maxProbes;
    this.pingCooldown = 0;
    this.bivouacs = [{ x: -0.32, y: 0.08, hp: 100.5, kind: 'core' }];
    this.bivouacs[0].hp = 100;
    this.coreHp = 100;

    // Dual Experience & Memory Capacity / Blueprints
    this.schemaXp = 0;    // Archival XP (from Consolidate)
    this.appliedXp = 0;   // Field XP (from Operate)
    this.hivemindLevel = 1;
    this.capacityBase = GAME.memory.baseCapacity;
    this.capacityCards = 0;
    this.decayCut = 0;
    this.integrationShock = 0; // Temporary anomaly/capacity stress after Assimilation

    this.archivedBlueprints = [];
    this.activeTrials = [];
    this.volatileBuffer = [];
    this.blackBoxes = [];
    this.wrecks = []; // Fallen enemy/aberrant probes that can be hauled back & recycled
    this.wreckSeq = 1;
    this.bpSeq = 1;

    // Locked Window Directive (chosen on every Awakening; gains Mastery XP & Rank I -> V over time!)
    this.windowDirective = 'collection';
    this.directiveLocked = false;
    this.directivePrompt = true;
    this.directiveMastery = { collection: 0, expansion: 0, aggression: 0, consolidation: 0, improvisation: 0 };

    // 3-Pool Introspection Draft state (5 cards per pool, pick 2 from each, 1 pool at a time + lucky single-card reroll)
    this.introspectionPools = { accumulation: [], hivemind: [], blueprint: [] };
    this.introspectionPicks = { accumulation: [], hivemind: [], blueprint: [] };
    this.introspectionRerolls = { accumulation: -1, hivemind: -1, blueprint: -1 };

    // Modifiers from Optimizations & Blueprints (mutate in place to preserve V8 Double field map!)
    const m = this.mods;
    m.ratchetUnlock = false;
    m.ratchetExp = GAME.synergy.ratchetExponentBase;
    m.haulMult = 1.0;
    m.haulCapFlat = 0.0;
    m.xpRelayMult = 1.0;
    m.fidelityFlat = 0.0;
    m.repMult = 1.0;
    m.xpGainMult = 1.0;
    m.diagSpeed = 1.0;
    m.combatMult = 1.0;
    m.surrenderBonus = 0.0;
    m.orbitMult = 1.0;
    m.directorRadius = GAME.synergy.directorAuraRadius;
    m.revBonus = 0.0;
    m.aberrRisk = 0.0;
    m.bonusSlots = 0;
    m.harvestFlat = 0.0;
    m.twinBud = false;
    m.ventMult = 1.0;
    m.nightImmune = false;
    m.energyDrainCut = 0.0;
    m.sensorBonus = 0.0;
    m.speedBonus = 0.0;
    m.stormImmune = false;
    m.salvageBonus = 0.0;
    m.wreckSpawnsSoldier = false;
    m.masteryXpMult = 0.0;
    m.driftCut = 0.0;
    m.fidelityAnchor = false;
    m.tameAberrations = false;
    m.autoVentRelay = false;
    m.lifespanMult = 1.0;
    m.chokeBonus = 0.0;
    m.bridgeSpan = false;
    m.thermalBall = false;
    m.skyScoutBoost = false;
    m.quarantineSmelt = false;
    m.pingCdCut = 0.0;
    m.vortexLure = false;
    m.quorumCapMult = 1.0;
    m.shockCut = 0.0;
    m.blackBoxLifeMult = 1.0;
    m.soldierCombatMult = 1.0;
    m.salvageHaulSlow = 0.0;
    m.volatileRevBonus = 0.0;

    // Delegation pings (zero-sum global attention pool)
    this.pings = []; // { id, x, y, delegation (0.05..1.0; lower = more focus), weight }
    this.pingSeq = 1;
    this.observedFunctions.fill(0);
    this.observedCategories.fill(0);
    this.observedAberrations = 0;

    // 3x3 Doctrine Matrix & Temporary Gambits (pre-populate keys so zero dynamic property adds!)
    this.riskIdx = 1;     // 0=low, 1=med, 2=high
    this.priorityIdx = 1; // 0=consolidate, 1=self-determination, 2=operate
    this.activeGambits = {};
    this.gambitCooldowns = {};
    for (let g = 0; g < GAME.gambits.length; g++) {
      const gid = GAME.gambits[g].id;
      this.activeGambits[gid] = 0.5; this.activeGambits[gid] = 0;
      this.gambitCooldowns[gid] = 0.5; this.gambitCooldowns[gid] = 0;
    }

    // First-Miracle Camera Focus
    this.firstMiracleSeen = false;
    this.miraclePrompt = null; // { probeIdx, x, y, tier, cat }

    // Weather, Solar Storms & Tectonic Quakes (R19)
    this.weather.solarStormTimer = 0;
    this.weather.nextSolarStorm = 48 / Math.max(0.2, this.config.stormRate);
    this.weather.localStorm.x = 0.2;
    this.weather.localStorm.y = -0.1;
    this.weather.localStorm.r = 0.16;
    this.weather.localStorm.kind = 'dust';
    this.weather.localStorm.active = false;
    this.weather.localStorm.timer = 0;
    this.weather.nextLocalStorm = 28 / Math.max(0.2, this.config.stormRate);
    this.weather.quake.active = false;
    this.weather.quake.x = 0;
    this.weather.quake.y = 0;
    this.weather.quake.r = 0.11;
    this.weather.quake.timer = 0;
    this.weather.quake.maxTimer = 4.5;
    this.weather.nextQuake = 58 / Math.max(0.2, this.config.stormRate);

    // Stigmergic trails (persisted across dormancy)
    this.trails = []; // { x1, y1, x2, y2, strength, kind }

    // Introspection state & Meta-insights
    this.introspectionOffers = [];
    this.bankedIntrospections = 0;
    this.bankedDraftQueue = [];
    this.currentDraftEra = 'early';
    this._internal.currentDraftIsBanked = false;
    this._internal.pendingWindowAdvance = false;
    this._deferredMiraclePrompt = null;
    this.exhaustion = 0;
    this.aggressionStreak = 0;
    this.gambleFailStreak = 0;
    this.failureSchemaXpThisWindow = 0;
    this.fragmentationMemory = 0;
    this.convergenceState = 'contested';
    this.convergenceRoute = null;
    this.launched = false;
    this.spaceTransition = null;
    this.windowTelemetry.harvested = 0;
    this.windowTelemetry.replications = 0;
    this.windowTelemetry.insights = 0;
    this.windowTelemetry.revelations = 0;
    this.windowTelemetry.anomalies = 0;
    this.windowTelemetry.aberrations = 0;
    this.windowTelemetry.assimilations = 0;
    this.windowTelemetry.dominantFunction = 'COLLECTION';
    this.windowTelemetry.dominantCategory = 'COLLECTOR';
    this.events = []; // concise telemetry log
    this.m2.cardRanks = Object.create(null);
    this.m2.passiveSchemas = [];
    this.m2.swapsUsedThisIntrospection = 0;
    this.m2.twinRepCounter = 0;
    const rm = this.m2.rawMods;
    rm.repMult = 0;
    rm.speedBonus = 0;
    rm.harvestFlat = 0;
    rm.combatMult = 0;
    rm.soldierCombatMult = 0;
    rm.fidelityFlat = 0;
    rm.energyDrainCut = 0;
    rm.haulMult = 0;
    rm.sensorBonus = 0;
    rm.xpGainMult = 0;
    this.m2.supplyFactor = 1.0;
    this.m2.deployedAggroCount = 0;
    this.m2.garrisonSoldierCount = 0;
    this.m2.transmutedThisWindow = 0;
    this.m2.coreHpLossThisWindow = 0;
    this.m2.nearOrbitNeveniteThisWindow = 0;
    this.m2.huskReclaimCount = 0;
    this.m2.cargoMeta.fill(0);
    this.m2.windowExhaustion = 0;
    this.m2.playerPeakProbes = 1;
    this.m2.overshootIntegral = 0;
    this.m2.windowElapsed = 0;
    this.m2.playerCoreBesieged = false;
    this.m2.rivalDeployedAggro.fill(0);
    this.m2.rivalGarrisonSoldiers.fill(0);
    this.m2.rivalCounterRaiders.fill(0);
    this.m2.counterAdaptTimer = 1.5;
    this.m2.convergence = {
      conqueredCores: 0,
      playerWindowMass: 0,
      rivalWindowMass: Object.create(null),
      lastConsolidatedShare: 0,
      lastLargestRivalShare: 0,
      metabolicStreak: 0,
      massDriverRing: {
        built: false,
        destroyed: false,
        hp: 0,
        maxHp: GAME.convergence.massDriverRingHp,
        x: -0.32,
        y: 0.08
      },
      launchTetherUnlocked: false,
      triggerWindow: 0,
      splitFrozen: false,
      splitResults: [],
      sabotageAttackers: [],
      holdoutIds: [],
      sabotageDuration: 0,
      sabotageElapsed: 0,
      sabotagePaused: false,
      assaultCount: 0,
      convergedAwarded: false,
      stateHistory: ['contested']
    };
    const sw = this.m2.swarm;
    sw.millId.fill(255);
    sw.shimT.fill(-10);
    sw.routeEdge.fill(-1);
    sw.routeGen.fill(0);
    sw.infectTimer.fill(0);
    sw.cargoCorrupt.fill(0);
    sw.millActive.fill(0);
    sw.millCx.fill(0);
    sw.millCy.fill(0);
    sw.millR.fill(0);
    sw.millOmega.fill(0);
    sw.millCount.fill(0);
    sw.millTtl.fill(0);
    sw.millFaction.fill(0);
    sw.millLureOwner.fill(-1);
    sw.millRollTimer = 0;
    sw.lureCooldown = 0;
    sw.millFactionCounts.fill(0);
    sw.anCount = 0;
    sw.anX.fill(0);
    sw.anY.fill(0);
    sw.anKind.fill(0);
    sw.anFaction.fill(0);
    sw.anNextHop.fill(65535);
    sw.anAltHop.fill(65535);
    sw.anDist.fill(1e9);
    sw.anDirty.fill(0);
    sw.aeCount = 0;
    sw.aeA.fill(0);
    sw.aeB.fill(0);
    sw.aeLen.fill(0);
    sw.aeFlow.fill(0);
    sw.aeFlowAcc.fill(0);
    sw.aeD.fill(0);
    sw.aeState.fill(0);
    sw.aeGen.fill(0);
    sw.aeLowTimer.fill(0);
    sw.aeSeverTimer.fill(0);
    sw.anAdjHead.fill(-1);
    sw.aeAdjNextA.fill(-1);
    sw.aeAdjNextB.fill(-1);
    sw.bfsHead = 0;
    sw.bfsTail = 0;
    sw.bfsInQueue.fill(0);
    sw.bfsDirty = false;
    sw.arteryTimer = 0;
    sw.arteryGraphBuilt = false;
    sw.arteryActiveCount = 0;
    sw.aeSpeedMul.fill(1.0);
    sw.shimActiveCount = 0;
    sw.shimActiveLen = 0;
    sw.shimCellMark.fill(0);
    sw.shimMarkTag = 255;
    sw.sinkActive.fill(0);
    sw.sinkCx.fill(0);
    sw.sinkCy.fill(0);
    sw.sinkTargetId.fill(-1);
    sw.sinkHeat.fill(0);
    sw.sinkCount.fill(0);
    sw.sinkTtl.fill(0);
    sw.sinkFaction.fill(0);
    sw.targetShutdownT.fill(0);
    sw.targetSinkCd.fill(0);
    sw.targetBaseHeat.fill(0);
    sw.chaosSpike = 0;
    sw.infectWindowT = 0;
    sw.infectOdds = 0;
    sw.allowRawCorruptOverride = false;
    sw.smelterTimer = 0;
    sw.infectCount = 0;
    sw.shutdownCount = 0;
    sw.sinkCdCount = 0;
    sw.baseHeatCount = 0;
    sw.activeMillSlots = 0;
    sw.activeSinkSlots = 0;
    sw.cleanWreckTick = -1;
    sw.hasCleanWreck = false;
    sw._canPickCorrupt = false;
    sw._wMinX = 9;
    sw._wMaxX = -9;
    sw._wMinY = 9;
    sw._wMaxY = -9;
    sw.rng = createRng((((this.seed >>> 0) ^ 0x51A2C3D4) >>> 0));

    // R82: initialize m25 & resolve mutators BEFORE worldgen so ARCH / PANTHEON / TIDAL / SANDBOX apply during generation
    this.m25 = initM25State(this.seed, this.config);
    if (this.m25.enabled) {
      this.m25.mutators = resolveConfigMutators(this.config);
      if (this.m25.mutators.includes('SANDBOX')) {
        this.interactiveCollapse = false;
      }
    }

    this._generateWorld();
    if (this.bivouacs && this.bivouacs[0]) {
      this.m2.convergence.massDriverRing.x = this.bivouacs[0].x;
      this.m2.convergence.massDriverRing.y = this.bivouacs[0].y;
    }
    this._curDir = this.getDirective();
    // Under M2.5+M4, hold Unit #0001 until first draft commits so the lone Split-Obsidian Core replicates it visibly
    const deferFirstProbe = Boolean(this.m25.enabled && (this.config?.m4 ?? GAME.m4));
    if (!deferFirstProbe) {
      this.spawnProbe(this.bivouacs[0].x + 0.003, this.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
    }
    this._seedInitialTrialBlueprint();
    if (typeof this._rebuildArteryGraph === 'function') this._rebuildArteryGraph();
    if (this.m25.enabled) {
      this._initM25Subsystems();
    }
    this.m4 = initM4State(this.seed, this.config);
    if (this.m4.enabled) {
      syncM4AfterReset(this);
    }
  },

  _initM25Subsystems() {
    const m = this.m25;
    if (!m || !m.enabled) return;
    const cap = (this.config && Number.isFinite(this.config.maxProbes) && this.config.maxProbes > 0)
      ? Math.min(GAME.m25Config.stretchMaxProbes || 524288, this.config.maxProbes | 0)
      : (GAME.m25Config.maxProbes || 262144);
    m.swarm64k = createSwarm64kPool(cap);
    m.swarm64k.activeHives = 1 + (this.rivals ? this.rivals.length : 0);
    // R70/R54: populate lineageOfFaction[0..15] from player + rivals across the 7 lineages (0..4 base, 5 mycelia, 6 myxococcus)
    m.swarm64k.lineageOfFaction[0] = _speciesToLineageIdx(this.playerSpecies);
    if (this.rivals) {
      for (let r = 0; r < this.rivals.length && r < 15; r++) {
        const rv = this.rivals[r];
        m.swarm64k.lineageOfFaction[r + 1] = rv ? _speciesToLineageIdx(rv.species || rv.archetype) : 0;
      }
    }
    m.presence = initM25PresenceState(cap);
    m.coop = initM25CoopState(16);
    m.engines = initM25EnginesState(16);
    m.chains = initM25ChainsState(16);
    m._swapCb = (from, to) => onSwarmProbeSwapped(m.chains, from, to);
    m.terrTex = new Uint8Array(M25_FLOW_CELLS * 2);
    const isTidal = Array.isArray(m.mutators) && m.mutators.includes('TIDAL');
    if (!m.sunVec) m.sunVec = { x: 0.9, y: 0.27, z: 0.34, angle: 0.45 };
    computeSunVector(this.totalTime || 0, Boolean(this.config?.reducedMotion), isTidal, m.sunVec);
    initM25MassLedgers(this, true);
    buildM25Passability(this);
    if (this.bivouacs && this.bivouacs.length > 0) {
      // R45: initial docQ field from the Core (+ relays); doctrine field starts at the current posture
      rebuildDoctrineDistanceField(this, 0, this.bivouacs);
      const d0 = this.riskIdx * 3 + this.priorityIdx;
      m.presence.docBase[0] = d0;
      m.presence.docFloor[0] = d0;
      m.presence.docCell.fill(d0, 0, M25_FLOW_CELLS);
      m.presence.docEmitSig[0] = this.bivouacs.length * 4096 + worldToFlowCell(this.bivouacs[0].x, this.bivouacs[0].y);
    }
    seedAbyssalThermalVents(this);
    // S5 world events: Precursor Spire cell, rifts and their thermalMu, Rogue Visitor time
    this._m25WorldInit();
    if (this.bivouacs && this.bivouacs[0]) {
      requestM25FlowGoal(this, 'core:0', this.bivouacs[0].x, this.bivouacs[0].y, false, 0);
    }
    if (this.rivals) {
      for (let r = 0; r < this.rivals.length && r < 15; r++) {
        const rv = this.rivals[r];
        if (rv && rv.alive) requestM25FlowGoal(this, `core:${r + 1}`, rv.x, rv.y, false, r + 1);
      }
    }
    // Mirror any awakening probe(s) already spawned before subsystem hydration
    if (this.activeCount > 0 && m.swarm64k.activeCount === 0) {
      for (let i = 0; i < this.maxProbes && m.swarm64k.activeCount < this.activeCount; i++) {
        if (this.alive[i]) {
          spawnSwarm64kProbe(m.swarm64k, this.px[i], this.py[i], this.faction[i] & 15, this.cat[i] & 7, Math.max(0, (this.tier[i] | 0) - 1), 0);
        }
      }
    }
  },

  getDirectiveRank(id = this.windowDirective) {
    const xp = (this.directiveMastery && this.directiveMastery[id]) || 0;
    if (xp >= 360) return 5;
    if (xp >= 210) return 4;
    if (xp >= 105) return 3;
    if (xp >= 35) return 2;
    return 1;
  },

  getDirective(id = this.windowDirective) {
    const rank = this.getDirectiveRank(id);
    const intl = this._internal;
    if (id === intl.cachedDirId && rank === intl.cachedDirRank && intl.cachedDirObj) {
      return intl.cachedDirObj;
    }
    const base = SIM_DIR_MAP[id] || GAME.directives[0];
    const scale = 1 + (rank - 1) * 0.35; // Rank I = 1.0x -> Rank V = 2.4x bonus potency!
    const boost = (v) => 1 + (v - 1) * scale;
    const obj = {
      ...base,
      rank,
      harvestMult: boost(base.harvestMult),
      sensorMult: boost(base.sensorMult),
      combatMult: boost(base.combatMult),
      salvageMult: boost(base.salvageMult),
      haulCapMult: boost(base.haulCapMult),
      schemaMult: boost(base.schemaMult),
      improvMult: boost(base.improvMult)
    };
    if (id === this.windowDirective) {
      intl.cachedDirId = id;
      intl.cachedDirRank = rank;
      intl.cachedDirObj = obj;
    }
    return obj;
  },

  chooseDirective(id) {
    if (this.directiveLocked) return false;
    const found = SIM_DIR_MAP[id];
    if (!found) return false;
    this.windowDirective = found.id;
    this.directiveLocked = true;
    this.directivePrompt = false;
    this._internal.cachedDirId = '';
    const rank = this.getDirectiveRank(found.id);
    if (found.id === 'aggression' && this.windowNum >= 7) {
      const hw = Math.min(this.maxProbes, this._highWaterSlot);
      for (let i = 0; i < hw; i++) {
        if (this.alive[i] && this.faction[i] === 0 && this.cat[i] === CAT_SOLDIER) this.isAerial[i] = 1;
      }
    }
    this.logEvent(`DIRECTIVE LOCKED (W${this.windowNum}): ${found.name} RANK ${['I','II','III','IV','V'][rank - 1]}`);
    if (this.playerProbeCount === 0 && this.bivouacs && this.bivouacs[0]) {
      const c0 = this.bivouacs[0];
      const idx = this.spawnProbe(c0.x + 0.003, c0.y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
      if (idx >= 0) {
        this.repChannel[idx] = 0.05;
        this.repDuration[idx] = 1.6;
        this.repChildX[idx] = c0.x + 0.005;
        this.repChildY[idx] = c0.y + 0.003;
      }
      if (this.fxRipples) {
        this.fxRipples.push({ x: c0.x, y: c0.y, r: 0.004, maxR: 0.042, life: 1.4, maxLife: 1.4, color: '#84d8ff' });
      }
      this.logEvent('CORE REPLICATED UNIT #0001 — AUTONOMOUS WORK BEGUN', c0.x, c0.y);
    }
    return true;
  },

  getProbeTargetPos(idx) {
    if (idx < 0 || idx >= this.maxProbes || !this.alive[idx]) return null;
    if (this.action[idx] === ACT_HAUL || this.cargo[idx] > 2.2) {
      const home = this.bivouacs[0];
      return home ? { x: home.x, y: home.y, label: 'Core' } : null;
    }
    if (this.targetVent[idx] >= 0 && this.vents[this.targetVent[idx]]) {
      const vt = this.vents[this.targetVent[idx]];
      return { x: vt.x, y: vt.y, label: 'Thermal Vent' };
    }
    if (this.targetNode[idx] >= 0 && this.nodes[this.targetNode[idx]]) {
      const nd = this.nodes[this.targetNode[idx]];
      return { x: nd.x, y: nd.y, label: GAME.resources[nd.tier].name };
    }
    return { x: this.px[idx] + this.vx[idx] * 2.2, y: this.py[idx] + this.vy[idx] * 2.2, label: 'Sector sweep' };
  },

  getTerritoryRadius(factionId = 0, useLastSeen = false) {
    if (factionId === 0) {
      const lp = Math.max(1, this.getLogicalPlayerProbes());
      const relCnt = Math.max(0, (this.bivouacs ? this.bivouacs.length : 1) - 1);
      const cacCnt = this.caches ? this.caches.length : 0;
      return Math.min(0.42, 0.068 + Math.sqrt(lp) * 0.0078 + relCnt * 0.022 + cacCnt * 0.009);
    }
    const rv = this.rivals && this.rivals[factionId - 1];
    if (!rv) return 0.065;
    const src = (useLastSeen && rv.lastSeen) ? rv.lastSeen : rv;
    const probes = Math.max(1, src.probes || 1);
    const relCnt = typeof src.relays === 'number' ? src.relays : (Array.isArray(src.relays) ? src.relays.length : 0);
    const cacCnt = typeof src.caches === 'number' ? src.caches : (Array.isArray(src.caches) ? src.caches.length : 0);
    return Math.min(0.38, 0.065 + Math.sqrt(probes) * 0.0075 + relCnt * 0.020 + cacCnt * 0.009);
  },

  getPingPullRadius(ping) {
    const base = (GAME.delegation && GAME.delegation.pingRadius) || 0.22;
    if (!ping) return base;
    return base * (0.62 + (ping.tierIdx || 0) * 0.19);
  },

  getWindowDuration() {
    const arr = GAME.pacing.windowByScale;
    return arr[Math.min(arr.length - 1, Math.max(0, (this.windowNum || 1) - 1))];
  },

  // R44/R62 (M2.5): live swarm64k player probes above the legacy physical pool are real probes (0 when flag-off).
  getM25SwarmExtraProbes() {
    const m = this.m25;
    if (!m || !m.enabled || !m.swarm64k || !GAME.m25x.realSwarm64k) return 0;
    return getSwarm64kExtraCount(m.swarm64k, 0, this.playerProbeCount);
  },

  getLogicalPlayerProbes() {
    return Math.round((this.playerProbeCount + this.getM25SwarmExtraProbes()) * this.logicalMultiplier);
  },

  // 5A (M2.5): the swarm's share of the player's income = swarm income / total income = 1 - L / econMult, in [0, 1]
  // (0 when flag-off or with no swarm extra).
  getM25SwarmIncomeShare() {
    const econ = this.getPlayerEconMult();
    if (!(econ > this.logicalMultiplier)) return 0;
    const f = 1 - this.logicalMultiplier / econ;
    return f < 0 ? 0 : (f > 1 ? 1 : f);
  },

  // Logical weight of one physical player probe: logicalMultiplier flag-off; with M2.5 it also carries the swarm extra.
  getPlayerEconMult() {
    const extra = this.getM25SwarmExtraProbes();
    if (extra === 0) return this.logicalMultiplier;
    return this.logicalMultiplier * (this.playerProbeCount + extra) / Math.max(1, this.playerProbeCount);
  },

  skipIntro() {
    if (this.phase === 'intro' && this.phaseTime >= GAME.pacing.introSkipAfter) {
      this.phase = 'contemplation';
      this.phaseTime = 0;
      this.logEvent(`${this.playerSpecies.name} UNIT #0001 ONLINE · CONTEMPLATION`);
      return true;
    }
    if (this.m4 && this.m4.enabled && this.phase === 'orientation') {
      this.phase = 'contemplation';
      this.phaseTime = 0;
      return true;
    }
    return false;
  },

  setSpeed(mult) {
    if (GAME.pacing.speeds.includes(mult)) this.speedMult = mult;
  },

  setDoctrine(riskIdx, priorityIdx) {
    const m = this.m25;
    if (m && m.enabled && m.presence && GAME.m25x.presence && this.phase === 'accumulation') {
      // R45 SET_DOCTRINE: the Core switches when the wave is emitted; probes switch as the front reaches their cell
      const r = (riskIdx >= 0 && riskIdx <= 2) ? riskIdx : this.riskIdx;
      const p = (priorityIdx >= 0 && priorityIdx <= 2) ? priorityIdx : this.priorityIdx;
      const d = r * 3 + p;
      const pr = m.presence;
      if (d === pr.docBase[0] && pr.docPending[0] === 255) return;
      if (emitDoctrineWave(this, 0, d, m.tick).emitted) {
        this.riskIdx = r;
        this.priorityIdx = p;
      }
      return;
    }
    if (riskIdx >= 0 && riskIdx <= 2) this.riskIdx = riskIdx;
    if (priorityIdx >= 0 && priorityIdx <= 2) this.priorityIdx = priorityIdx;
  },

  getGlobalAttentionUsed() {
    let rawSum = 0;
    for (let k = 0; k < this.pings.length; k++) {
      const p = this.pings[k];
      const spec = GAME.delegation.tiers[p.tierIdx] || GAME.delegation.tiers[2];
      const baseSpan = Math.max(0.05, 1.0 - spec.delegation);
      const fracLeft = Math.max(0, Math.min(1, (1.0 - p.delegation) / baseSpan));
      const share = (spec.focusShare ?? 0.30) * fracLeft;
      p.effAttention = share;
      rawSum += share;
    }
    if (rawSum > 1.0) {
      const inv = 1.0 / rawSum;
      for (let k = 0; k < this.pings.length; k++) this.pings[k].effAttention *= inv;
      return 1.0;
    }
    return rawSum;
  }
};
