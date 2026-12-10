// Deterministic, zero-GC SoA headless simulation core for No More Beyond (Milestone 1).
// Runs identically in Node.js 22 (headless tests) and the browser (100 FPS WebGL2/Canvas loop).

import { GAME } from './catalog.js';

const SIM_DIR_MAP = Object.create(null);
for (let _sdi = 0; _sdi < GAME.directives.length; _sdi++) {
  SIM_DIR_MAP[GAME.directives[_sdi].id] = GAME.directives[_sdi];
}

// Precomputed spherical trig tables for 256x192 _geoGrid baking (exact match to samplePlanetGeography)
const SIM_GEO_W = 256;
const SIM_GEO_H = 192;
const SIM_SIN_LON = new Float64Array(SIM_GEO_W);
const SIM_COS_LON = new Float64Array(SIM_GEO_W);
for (let _sgx = 0; _sgx < SIM_GEO_W; _sgx++) {
  const _lon = (((_sgx + 0.5) / SIM_GEO_W) * 2.0 - 1.0) * Math.PI;
  SIM_SIN_LON[_sgx] = Math.sin(_lon);
  SIM_COS_LON[_sgx] = Math.cos(_lon);
}
const SIM_SIN_LAT = new Float64Array(SIM_GEO_H);
const SIM_COS_LAT = new Float64Array(SIM_GEO_H);
for (let _sgy = 0; _sgy < SIM_GEO_H; _sgy++) {
  const _lat = (((_sgy + 0.5) / SIM_GEO_H) * 1.70 - 0.85) * ((Math.PI * 0.44) / 0.85);
  SIM_SIN_LAT[_sgy] = Math.sin(_lat);
  SIM_COS_LAT[_sgy] = Math.cos(_lat);
}
// Precomputed per-slot golden-angle & 256-entry trig LUTs (eliminates 20k+ Math.sin/cos calls per tick!)
const SIM_SLOT_COS = new Float32Array(GAME.maxRenderedProbes);
const SIM_SLOT_SIN = new Float32Array(GAME.maxRenderedProbes);
for (let _si = 0; _si < GAME.maxRenderedProbes; _si++) {
  const _sa = _si * 2.39996;
  SIM_SLOT_COS[_si] = Math.cos(_sa);
  SIM_SLOT_SIN[_si] = Math.sin(_sa);
}
const SIM_SIN_LUT = new Float32Array(256);
for (let _sl = 0; _sl < 256; _sl++) {
  SIM_SIN_LUT[_sl] = Math.sin((_sl / 256) * Math.PI * 2);
}
const SIM_RAD_TO_LUT = 256 / (Math.PI * 2);
const SIM_LAT_SCALE = 1.626245;
export const SIM_X_ASPECT = Math.PI / SIM_LAT_SCALE;

function _simGeoDist2(x1, y1, x2, y2) {
  let dLon = x2 - x1;
  if (dLon > 1.0) dLon -= 2.0;
  else if (dLon < -1.0) dLon += 2.0;
  const u = (y1 + y2) * (0.5 * SIM_LAT_SCALE);
  const u2 = u * u;
  const c = 1.0 - 0.5 * u2 + 0.0416667 * u2 * u2;
  const cosLat = c > 0.28 ? c : 0.28;
  const dx = dLon * cosLat * SIM_X_ASPECT;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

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

export const CARGO_ENERGY = 5;
export const CARGO_SALVAGE = 6;

export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  const fn = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  fn.getState = () => s >>> 0;
  fn.setState = (next) => { s = (next >>> 0) || 1; };
  return fn;
}

export function createRngStreams(seed) {
  const base = (seed >>> 0) || 1;
  return {
    world: createRng((base ^ 0x9E3779B9) >>> 0),
    improv: createRng((base ^ 0x85EBCA6B) >>> 0),
    combat: createRng((base ^ 0xC2B2AE35) >>> 0),
    swarm: createRng((base ^ 0x27D4EB2F) >>> 0),
    weather: createRng((base ^ 0x165667B1) >>> 0),
    draft: createRng((base ^ 0xA24BAED5) >>> 0),
    space: createRng((base ^ 0xD1B54A35) >>> 0)
  };
}

// Deterministic 3D spherical geography matching PLANET_FS (continents, brine lakes, alpine mountain choke points)
function _fract(x) { return x - Math.floor(x); }
function _hash31(x, y, z) {
  let px = x * 0.1031; px -= Math.floor(px);
  let py = y * 0.1031; py -= Math.floor(py);
  let pz = z * 0.1031; pz -= Math.floor(pz);
  const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33);
  px += d; py += d; pz += d;
  const v = (px + py) * pz;
  return v - Math.floor(v);
}
function _noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const ix1 = ix + 1, iy1 = iy + 1, iz1 = iz + 1;
  let px0 = ix * 0.1031; px0 -= Math.floor(px0);
  let px1 = ix1 * 0.1031; px1 -= Math.floor(px1);
  let py0 = iy * 0.1031; py0 -= Math.floor(py0);
  let py1 = iy1 * 0.1031; py1 -= Math.floor(py1);
  let pz0 = iz * 0.1031; pz0 -= Math.floor(pz0);
  let pz1 = iz1 * 0.1031; pz1 -= Math.floor(pz1);

  let d, a, b, c, v;
  d = px0 * (py0 + 33.33) + py0 * (pz0 + 33.33) + pz0 * (px0 + 33.33);
  a = px0 + d; b = py0 + d; c = pz0 + d; v = (a + b) * c; const n000 = v - Math.floor(v);
  d = px1 * (py0 + 33.33) + py0 * (pz0 + 33.33) + pz0 * (px1 + 33.33);
  a = px1 + d; b = py0 + d; c = pz0 + d; v = (a + b) * c; const n100 = v - Math.floor(v);
  d = px0 * (py1 + 33.33) + py1 * (pz0 + 33.33) + pz0 * (px0 + 33.33);
  a = px0 + d; b = py1 + d; c = pz0 + d; v = (a + b) * c; const n010 = v - Math.floor(v);
  d = px1 * (py1 + 33.33) + py1 * (pz0 + 33.33) + pz0 * (px1 + 33.33);
  a = px1 + d; b = py1 + d; c = pz0 + d; v = (a + b) * c; const n110 = v - Math.floor(v);
  d = px0 * (py0 + 33.33) + py0 * (pz1 + 33.33) + pz1 * (px0 + 33.33);
  a = px0 + d; b = py0 + d; c = pz1 + d; v = (a + b) * c; const n001 = v - Math.floor(v);
  d = px1 * (py0 + 33.33) + py0 * (pz1 + 33.33) + pz1 * (px1 + 33.33);
  a = px1 + d; b = py0 + d; c = pz1 + d; v = (a + b) * c; const n101 = v - Math.floor(v);
  d = px0 * (py1 + 33.33) + py1 * (pz1 + 33.33) + pz1 * (px0 + 33.33);
  a = px0 + d; b = py1 + d; c = pz1 + d; v = (a + b) * c; const n011 = v - Math.floor(v);
  d = px1 * (py1 + 33.33) + py1 * (pz1 + 33.33) + pz1 * (px1 + 33.33);
  a = px1 + d; b = py1 + d; c = pz1 + d; v = (a + b) * c; const n111 = v - Math.floor(v);

  const nx00 = n000 + (n100 - n000) * fx, nx10 = n010 + (n110 - n010) * fx;
  const nx01 = n001 + (n101 - n001) * fx, nx11 = n011 + (n111 - n011) * fx;
  const nxy0 = nx00 + (nx10 - nx00) * fy, nxy1 = nx01 + (nx11 - nx01) * fy;
  return nxy0 + (nxy1 - nxy0) * fz;
}
function _ridged2(x, y, z) {
  const n1 = 1 - Math.abs(_noise3(x, y, z) * 2 - 1);
  const n2 = 1 - Math.abs(_noise3(x * 2.13 + 11.3, y * 2.13 + 7.1, z * 2.13 + 17.9) * 2 - 1);
  return n1 * n1 * 0.62 + n2 * n2 * 0.38;
}
function _smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function _simSampleGeoUnit(sx, sy, sz) {
  const cont = _noise3(sx * 4.2, sy * 4.2, sz * 4.2) * 0.65 + _noise3(sx * 8.6, sy * 8.6, sz * 8.6) * 0.35 - 0.48;
  const mtnChain = Math.pow(_ridged2(sx * 9.5, sy * 9.5, sz * 9.5), 1.65) * 0.68;
  const rWave = Math.abs(_noise3(sx * 18.0 + 3.1, sy * 18.0 - 2.4, sz * 18.0 + 5.7) - 0.5);
  const river = 1 - _smoothstep(0.012, 0.052, rWave);
  return cont + mtnChain * _smoothstep(-0.12, 0.22, cont) - river * 0.14;
}
export function samplePlanetGeography(wx, wy, seedPhase) {
  const lon = wx * Math.PI;
  const lat = wy * ((Math.PI * 0.44) / 0.85);
  const cLat = Math.cos(lat);
  const sx = cLat * Math.sin(lon) + seedPhase * 0.13;
  const sy = Math.sin(lat) - seedPhase * 0.09;
  const sz = cLat * Math.cos(lon) + seedPhase * 0.17;
  return _simSampleGeoUnit(sx, sy, sz);
}

export class NMBEngine {
  constructor(seed = 20261209, config = {}) {
    this.seed = seed >>> 0;
    this.rng = createRngStreams(this.seed);
    this.rand = this.rng.world;
    this.config = {
      ...GAME.presets.standard,
      ...config
    };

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
    this.chainPrev = new Int16Array(N); // -1 if unlinked, else index of anchor probe behind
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
    this.tandemLeader = new Int16Array(N); // -1 if solo, else index of veteran leader probe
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
    this._probeCell = new Int16Array(N);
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
    this._activeIds = [];
    this._playerIds = [];
    this._directorIds = [];
    this._foeIds = [];
    this._catCounts = new Int32Array(6);
    this._nodeCounts = new Uint16Array(1500);
    this._nodeHarvCounts = new Uint16Array(1500);
    this._ventCounts = new Uint16Array(256);
    this._isRatchetAnchor = new Uint8Array(N);
    this._archiveRecall = new Uint8Array(N);
    this._livePlayerSlots = new Int16Array(N);
    this._livePlayerPos = new Int16Array(N);
    this._livePlayerCount = 0;
    this._playerDirectorCount = 0;
    this._highWaterSlot = 0;
    this._interactCd = 0.5;
    this._fogTickCursor = 0;
    this._fogBand = 0;
    this._fogBandDt = new Float32Array(4);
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
    this._gridHead = new Int16Array(gridCells);
    this._gridNext = new Int16Array(N);
    this._gridMask = new Uint32Array(gridCells);
    this._gridContested = new Uint8Array(gridCells);
    this._occCells = new Int16Array(gridCells);
    this._occCount = 0;
    this._trailGrid = new Uint8Array(gridCells);
    this._chokeFrontP = new Uint8Array(gridCells);
    this._chokeFrontE = new Uint8Array(gridCells);
    this._trophCellLastT = new Float32Array(gridCells).fill(-10);
    this._windowXpStart = 0;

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
    this._cachedDirId = '';
    this._cachedDirRank = -1;
    this._cachedDirObj = null;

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
    this._limbAlertSeq = 1;
    this.audioEvents = [];
    this._audioLastT = Object.create(null);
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
    this._rateTimer = 0.5;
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
    this._freeStack = new Int16Array(N);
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
    this._currentDraftIsBanked = false;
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

    this.resetWorld(true);
  }

  resetWorld(includeIntro = true) {
    this.rng = createRngStreams(this.seed);
    this.rand = this.rng.world;
    this.alive.fill(0);
    this._isRatchetAnchor.fill(0);
    this._archiveRecall.fill(0);
    this._trophCellLastT.fill(-10);
    this._windowXpStart = 0;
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
    this._activeIds.length = 0;
    this._playerIds.length = 0;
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
    this._fogBand = 0;
    this._fogBandDt.fill(0);
    this._structFogCd = 0;
    this._cachedDirId = '';
    this._cachedDirRank = -1;
    this._cachedDirObj = null;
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
    this._limbAlertSeq = 1;
    this.audioEvents = []; // Contract A.8 deterministic audio event queue (<= 32, zero RNG)
    this._audioLastT = Object.create(null);
    this.trophCd = 0;
    this.activeCount = 0;

    // Player Race (Myrmidon by default; Random or any of the 5 Races selectable in World settings)
    const wantSp = this.config.playerSpecies || 'myrmidon';
    const pickedSp = wantSp !== 'random' ? GAME.species.find(s => s.id === wantSp) : null;
    this.playerSpecies = pickedSp || GAME.species[Math.floor(this.rng.world() * GAME.species.length)];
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
    this._rateTimer = 0;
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

    this.phase = includeIntro ? 'intro' : 'contemplation';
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
    this._currentDraftIsBanked = false;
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

    this._generateWorld();
    this._curDir = this.getDirective();
    // Spawn single awakening probe at Hivemind core
    this.spawnProbe(this.bivouacs[0].x + 0.003, this.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
    this._seedInitialTrialBlueprint();
  }

  getDirectiveRank(id = this.windowDirective) {
    const xp = (this.directiveMastery && this.directiveMastery[id]) || 0;
    if (xp >= 360) return 5;
    if (xp >= 210) return 4;
    if (xp >= 105) return 3;
    if (xp >= 35) return 2;
    return 1;
  }

  getDirective(id = this.windowDirective) {
    const rank = this.getDirectiveRank(id);
    if (id === this._cachedDirId && rank === this._cachedDirRank && this._cachedDirObj) {
      return this._cachedDirObj;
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
      this._cachedDirId = id;
      this._cachedDirRank = rank;
      this._cachedDirObj = obj;
    }
    return obj;
  }

  chooseDirective(id) {
    if (this.directiveLocked) return false;
    const found = SIM_DIR_MAP[id];
    if (!found) return false;
    this.windowDirective = found.id;
    this.directiveLocked = true;
    this.directivePrompt = false;
    this._cachedDirId = '';
    const rank = this.getDirectiveRank(found.id);
    this.logEvent(`DIRECTIVE LOCKED (W${this.windowNum}): ${found.name} RANK ${['I','II','III','IV','V'][rank - 1]}`);
    return true;
  }

  revealFog(wx, wy, rad) {
    const fogW = this.fogW, fogH = this.fogH;
    const latIdx = Math.max(0, Math.min(SIM_GEO_H - 1, Math.floor(((wy + 0.85) / 1.70) * SIM_GEO_H)));
    const cosLat = Math.max(0.28, SIM_COS_LAT[latIdx]);
    const lonScale = cosLat * SIM_X_ASPECT;
    const invLonScale = 1.0 / lonScale;
    const cy = ((wy + 0.85) / 1.70) * fogH;
    const ry = Math.ceil((rad / 1.70) * fogH) + 1;
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(fogH - 1, Math.ceil(cy + ry));
    const r2 = rad * rad;
    const invH17 = 1.70 / fogH;
    const halfFogW = fogW * 0.5;
    const fog = this.fog;
    const lv = this.liveVision;
    const litFlag = this._litFlag;
    const litCells = this._litCells;
    let litCount = this._litCount;
    let newlyRevealed = 0;
    for (let gy = y0; gy <= y1; gy++) {
      const ny = (gy + 0.5) * invH17 - 0.85;
      const dy = ny - wy;
      const dy2 = dy * dy;
      if (dy2 > r2) continue;
      const spanLon = Math.sqrt(r2 - dy2) * invLonScale;
      const minGx = Math.ceil((wx - spanLon + 1.0) * halfFogW - 0.5);
      const maxGx = Math.floor((wx + spanLon + 1.0) * halfFogW - 0.5);
      if (maxGx < minGx) continue;
      const rowOff = gy * fogW;
      if (maxGx - minGx + 1 >= fogW) {
        const end = rowOff + fogW;
        for (let idx = rowOff; idx < end; idx++) {
          if (fog[idx] === 0) { fog[idx] = 1; newlyRevealed++; }
          if (lv) {
            lv[idx] = 1.0;
            if (litFlag[idx] === 0) { litFlag[idx] = 1; litCells[litCount++] = idx; }
          }
        }
      } else if (minGx >= 0 && maxGx < fogW) {
        const start = rowOff + minGx;
        const end = rowOff + maxGx;
        for (let idx = start; idx <= end; idx++) {
          if (fog[idx] === 0) { fog[idx] = 1; newlyRevealed++; }
          if (lv) {
            lv[idx] = 1.0;
            if (litFlag[idx] === 0) { litFlag[idx] = 1; litCells[litCount++] = idx; }
          }
        }
      } else {
        for (let gxr = minGx; gxr <= maxGx; gxr++) {
          let gx = gxr;
          if (gx < 0) gx = ((gx % fogW) + fogW) % fogW;
          else if (gx >= fogW) gx = gx % fogW;
          const idx = rowOff + gx;
          if (fog[idx] === 0) { fog[idx] = 1; newlyRevealed++; }
          if (lv) {
            lv[idx] = 1.0;
            if (litFlag[idx] === 0) { litFlag[idx] = 1; litCells[litCount++] = idx; }
          }
        }
      }
    }
    this._litCount = litCount;
    // Expansion Focus Reward: charting new sectors awards Mass & Applied XP!
    if (newlyRevealed > 0 && this.phase === 'accumulation') {
      const mult = this.windowDirective === 'expansion' ? 1.0 : 0.25;
      this.resources.common += newlyRevealed * 0.40 * mult;
      this.appliedXp += newlyRevealed * 0.30 * mult;
    }
    return newlyRevealed;
  }

  _probeFogRadius(i, dir) {
    // Contract A.1 exact radii: ground probes 0.018, ground Explorers 0.036, Sky-Scouts 0.054; card sensor bonuses scale up to 1.65x
    const baseRad = this.isAerial[i] ? 0.054 : (this.cat[i] === CAT_EXPLORER ? 0.036 : 0.018);
    const rawSensor = (dir.sensorMult + this.mods.sensorBonus) * this.statSensor[i];
    const sensorMult = Math.max(0.80, Math.min(1.65, 1.0 + (rawSensor - 1.0) * 0.85));
    return baseRad * sensorMult;
  }

  isRevealed(wx, wy) {
    const gx = Math.max(0, Math.min(this.fogW - 1, ((wx + 1.0) * 0.5 * this.fogW) | 0));
    const gy = Math.max(0, Math.min(this.fogH - 1, ((wy + 0.85) / 1.70 * this.fogH) | 0));
    return this.fog[gy * this.fogW + gx] === 1;
  }

  isLiveVisible(wx, wy) {
    const gx = Math.max(0, Math.min(this.fogW - 1, ((wx + 1.0) * 0.5 * this.fogW) | 0));
    const gy = Math.max(0, Math.min(this.fogH - 1, ((wy + 0.85) / 1.70 * this.fogH) | 0));
    return this.liveVision ? this.liveVision[gy * this.fogW + gx] > 0.08 : this.fog[gy * this.fogW + gx] === 1;
  }

  _pushFloater(x, y, text, color = '#7dd3fc') {
    if (!this.fxFloaters || this.fxFloaters.length > 24) return;
    this.fxFloaters.push({ x, y, text, color, ttl: 2.6, maxTtl: 2.6 });
  }

  _pushLimbAlert(x, y, color, label, kind, ttl = 8.0) {
    if (!this.limbAlerts || !Number.isFinite(x) || !Number.isFinite(y)) return;
    for (let k = 0; k < this.limbAlerts.length; k++) {
      const a = this.limbAlerts[k];
      if (a.kind === kind) {
        const dx = a.x - x, dy = a.y - y;
        if (dx * dx + dy * dy < 0.01) {
          a.x = x; a.y = y; a.label = label; a.ttl = Math.max(a.ttl, ttl);
          return;
        }
      }
    }
    if (this.limbAlerts.length >= 8) this.limbAlerts.shift();
    this.limbAlerts.push({ id: this._limbAlertSeq++, x, y, color, label, kind, ttl });
  }

  _emitAudio(type, x = null, y = null, intensity = 1.0, meta = 0, minGapSec = 0) {
    if (!this.audioEvents) return;
    // Reserve top 8 slots (24..31) for rare high-priority events (minGapSec === 0)
    const cap = minGapSec > 0 ? 24 : 32;
    if (this.audioEvents.length >= cap) return;
    if (minGapSec > 0) {
      const last = this._audioLastT[type];
      if (last !== undefined && (this.totalTime - last) < minGapSec) return;
      this._audioLastT[type] = this.totalTime;
    }
    this.audioEvents.push({ type, x, y, intensity, meta });
  }

  drainAudioEvents() {
    if (!this.audioEvents || this.audioEvents.length === 0) return [];
    const out = this.audioEvents;
    this.audioEvents = [];
    return out;
  }

  getExploredPct() {
    let n = 0;
    for (let i = 0; i < this.fog.length; i++) if (this.fog[i] === 1) n++;
    return (n / Math.max(1, this.fog.length)) * 100;
  }

  _geoIndex(wx, wy) {
    const gx = Math.max(0, Math.min(255, ((wx + 1.0) * 128) | 0));
    const gy = Math.max(0, Math.min(191, ((wy + 0.85) * 112.94) | 0));
    return gy * 256 + gx;
  }

  _isDryLandPos(wx, wy, minH = 0.02, maxH = 0.44) {
    if (wx < -0.95 || wx > 0.95 || wy < -0.82 || wy > 0.82) return false;
    const sp = this._terrainSeedPhase || 0;
    const hs = samplePlanetGeography(wx, wy, sp);
    if (hs < minH || hs > maxH) return false;
    if (!this._geoGrid) return true;
    const hg = this._geoGrid[this._geoIndex(wx, wy)];
    return hg >= minH && hg <= maxH;
  }

  // Deterministic expanding grid spiral — ZERO RNG calls, guaranteed passable dry land!
  _findDryLandGridNearest(baseX, baseY, minH = 0.02, maxH = 0.44, maxCells = 32) {
    if (!this._geoGrid) return { x: Math.max(-0.95, Math.min(0.95, baseX)), y: Math.max(-0.82, Math.min(0.82, baseY)) };
    const cx = Math.max(0, Math.min(255, ((baseX + 1.0) * 128) | 0));
    const cy = Math.max(0, Math.min(191, ((baseY + 0.85) * 112.94) | 0));
    const h0 = this._geoGrid[cy * 256 + cx];
    if (h0 >= minH && h0 <= maxH) {
      const clampedX = Math.max(-0.95, Math.min(0.95, baseX));
      const clampedY = Math.max(-0.82, Math.min(0.82, baseY));
      const hs = samplePlanetGeography(clampedX, clampedY, this._terrainSeedPhase || 0);
      if (hs >= minH && hs <= maxH) return { x: clampedX, y: clampedY };
      const cellX = ((cx + 0.5) / 256) * 2.0 - 1.0;
      const cellY = ((cy + 0.5) / 192) * 1.70 - 0.85;
      return { x: cellX, y: cellY };
    }
    for (let r = 1; r <= maxCells; r++) {
      for (let oy = -r; oy <= r; oy++) {
        const gy = cy + oy;
        if (gy < 1 || gy >= 191) continue;
        for (let ox = -r; ox <= r; ox++) {
          if (Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const gx = cx + ox;
          if (gx < 1 || gx >= 255) continue;
          const h = this._geoGrid[gy * 256 + gx];
          if (h >= minH && h <= maxH) {
            return { x: ((gx + 0.5) / 256) * 2.0 - 1.0, y: ((gy + 0.5) / 192) * 1.70 - 0.85 };
          }
        }
      }
    }
    const core = this.bivouacs && this.bivouacs[0];
    return core ? { x: core.x, y: core.y } : { x: 0, y: 0 };
  }

  _clampPassableScalar(x, y, fbX, fbY, allowBridge = false) {
    const cx = x < -0.95 ? -0.95 : (x > 0.95 ? 0.95 : x);
    const cy = y < -0.85 ? -0.85 : (y > 0.85 ? 0.85 : y);
    const minH = allowBridge ? (this.mods.bridgeSpan ? -0.20 : -0.14) : -0.05;
    const geo = this._geoGrid;
    if (!geo) { this._snapX = cx; this._snapY = cy; return; }
    const h = geo[this._geoIndex(cx, cy)];
    if (h >= minH && h <= 0.48) { this._snapX = cx; this._snapY = cy; return; }
    if (fbX !== undefined && fbY !== undefined) {
      const fh = geo[this._geoIndex(fbX, fbY)];
      if (fh >= minH && fh <= 0.48) { this._snapX = fbX; this._snapY = fbY; return; }
    }
    const dry = this._findDryLandGridNearest(cx, cy, 0.0, 0.44, 16);
    this._snapX = dry.x;
    this._snapY = dry.y;
  }

  _clampPassablePos(x, y, fbX, fbY, allowBridge = false) {
    this._clampPassableScalar(x, y, fbX, fbY, allowBridge);
    return { x: this._snapX, y: this._snapY };
  }

  _blockedMidpoints(x0, y0, x1, y1, minH = -0.05, maxH = 0.48) {
    const g = this._geoGrid;
    if (!g) return 0;
    let b = 0;
    const dx = x1 - x0, dy = y1 - y0;
    let h = g[this._geoIndex(x0 + dx * 0.06, y0 + dy * 0.06)];
    if (h < minH || h > maxH) b++;
    h = g[this._geoIndex(x0 + dx * 0.15, y0 + dy * 0.15)];
    if (h < minH || h > maxH) b++;
    h = g[this._geoIndex(x0 + dx * 0.30, y0 + dy * 0.30)];
    if (h < minH || h > maxH) b++;
    h = g[this._geoIndex(x0 + dx * 0.50, y0 + dy * 0.50)];
    if (h < minH || h > maxH) b++;
    h = g[this._geoIndex(x0 + dx * 0.72, y0 + dy * 0.72)];
    if (h < minH || h > maxH) b++;
    h = g[this._geoIndex(x0 + dx * 0.88, y0 + dy * 0.88)];
    if (h < minH || h > maxH) b++;
    return b;
  }

  _addNodeToGrid(nodeIdx) {
    if (!this._nodeGridHead || !this.nodes[nodeIdx]) return;
    if (!this._nodeGridNext || nodeIdx >= this._nodeGridNext.length) {
      const nextArr = new Int16Array(Math.max(nodeIdx + 64, this.nodes.length + 64)).fill(-1);
      if (this._nodeGridNext) nextArr.set(this._nodeGridNext);
      this._nodeGridNext = nextArr;
    }
    const nd = this.nodes[nodeIdx];
    const gx = Math.max(0, Math.min(this._nodeGridW - 1, ((nd.x + 1.0) * 0.5 * this._nodeGridW) | 0));
    const gy = Math.max(0, Math.min(this._nodeGridH - 1, ((nd.y + 0.85) / 1.70 * this._nodeGridH) | 0));
    const c = gy * this._nodeGridW + gx;
    this._nodeGridNext[nodeIdx] = this._nodeGridHead[c];
    this._nodeGridHead[c] = nodeIdx;
  }

  _generateWorld() {
    this._terrainSeedPhase = createRng((this.seed ^ 0x51a7c3) >>> 0)() * 100.0;
    const sp = this._terrainSeedPhase;

    // 1. Pre-bake 256 x 192 planetary geography lookup grid, wall-slide normals & choke map FIRST (0 RNG calls!)
    //    Reuses pre-allocated typed arrays & precomputed trig tables (bit-identical to samplePlanetGeography!)
    const gW = SIM_GEO_W, gH = SIM_GEO_H;
    this._geoW = gW;
    this._geoH = gH;
    const geoGrid = this._geoGrid;
    const geoGradX = this._geoGradX;
    const geoGradY = this._geoGradY;
    const geoChoke = this._geoChoke;
    geoGradX.fill(0);
    geoGradY.fill(0);
    geoChoke.fill(0);
    this._geoRidgeFactor.fill(0);
    this._geoRidgeNX.fill(0);
    this._geoRidgeNY.fill(0);

    const spX = sp * 0.13, spY = -sp * 0.09, spZ = sp * 0.17;
    for (let gy = 0; gy < gH; gy++) {
      const sLat = SIM_SIN_LAT[gy], cLat = SIM_COS_LAT[gy];
      const sy = sLat + spY;
      const rowOff = gy * gW;
      for (let gx = 0; gx < gW; gx++) {
        geoGrid[rowOff + gx] = _simSampleGeoUnit(cLat * SIM_SIN_LON[gx] + spX, sy, cLat * SIM_COS_LON[gx] + spZ);
      }
    }
    for (let gy = 0; gy < gH; gy++) {
      const rowOff = gy * gW;
      const ym1 = (gy > 0 ? gy - 1 : 0) * gW;
      const yp1 = (gy < gH - 1 ? gy + 1 : gH - 1) * gW;
      const ym2 = (gy >= 2 ? gy - 2 : 0) * gW;
      const yp2 = (gy <= gH - 3 ? gy + 2 : gH - 1) * gW;
      for (let gx = 0; gx < gW; gx++) {
        const idx = rowOff + gx;
        const xm1 = (gx - 1) & 255;
        const xp1 = (gx + 1) & 255;
        const hr = geoGrid[rowOff + xp1], hl = geoGrid[rowOff + xm1];
        const hd = geoGrid[yp1 + gx], hu = geoGrid[ym1 + gx];
        const dx = ((hr >= -0.05 && hr <= 0.48) ? 1 : 0) - ((hl >= -0.05 && hl <= 0.48) ? 1 : 0);
        const dy = ((hd >= -0.05 && hd <= 0.48) ? 1 : 0) - ((hu >= -0.05 && hu <= 0.48) ? 1 : 0);
        if (dx !== 0 || dy !== 0) {
          const invM = (dx !== 0 && dy !== 0) ? 0.7071067811865476 : 1.0;
          geoGradX[idx] = dx * invM;
          geoGradY[idx] = dy * invM;
        }
        const hc = geoGrid[idx];
        if (hc >= -0.05 && hc <= 0.48) {
          const xm2 = (gx - 2) & 255;
          const xp2 = (gx + 2) & 255;
          let h;
          h = geoGrid[rowOff + xm2]; const w = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[rowOff + xp2]; const e = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[ym2 + gx]; const n = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[yp2 + gx]; const s = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[ym2 + xm2]; const nw = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[ym2 + xp2]; const ne = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[yp2 + xm2]; const sw = (h < -0.05 || h > 0.48) ? 1 : 0;
          h = geoGrid[yp2 + xp2]; const se = (h < -0.05 || h > 0.48) ? 1 : 0;
          if ((w && e) || (n && s) || (nw && se) || (ne && sw) || (w + e + n + s + nw + ne + sw + se >= 3)) {
            geoChoke[idx] = 1;
          }
        }
      }
    }

    // 2. Ensure player Core starts on a walkable dry-land continental basin (0.04..0.36 + >= 6/8 walkable neighbors)
    const hasWalkableBasin = (wx, wy) => {
      if (!this._isDryLandPos(wx, wy, 0.04, 0.36)) return false;
      const gx0 = Math.max(2, Math.min(253, ((wx + 1.0) * 128) | 0));
      const gy0 = Math.max(2, Math.min(189, ((wy + 0.85) * 112.94) | 0));
      let ok = 0;
      for (let oy = -2; oy <= 2; oy += 2) {
        for (let ox = -2; ox <= 2; ox += 2) {
          if (ox === 0 && oy === 0) continue;
          const nh = geoGrid[(gy0 + oy) * 256 + (gx0 + ox)];
          if (nh >= 0.02 && nh <= 0.44) ok++;
        }
      }
      return ok >= 6;
    };
    let cx0 = this.bivouacs[0].x, cy0 = this.bivouacs[0].y;
    if (!hasWalkableBasin(cx0, cy0)) {
      let foundCore = false;
      for (let t = 0; t < 80; t++) {
        const tx = -0.60 + this.rng.world() * 1.20;
        const ty = -0.45 + this.rng.world() * 0.90;
        if (hasWalkableBasin(tx, ty)) { cx0 = tx; cy0 = ty; foundCore = true; break; }
      }
      if (!foundCore) {
        const fb = this._findDryLandGridNearest(0, 0, 0.04, 0.36, 96);
        cx0 = fb.x; cy0 = fb.y;
      }
    }
    this.bivouacs[0].x = cx0;
    this.bivouacs[0].y = cy0;
    const cairnPos = this._findNearbyDryLand(cx0, cy0, 0.012, 0.024, 0.02, 0.44);
    this.cairns[0].x = cairnPos.x;
    this.cairns[0].y = cairnPos.y;
    // Unconditionally reset 3-state Fog of War and reveal exact Core radius (0.052)
    this.fog.fill(0);
    this.liveVision.fill(0);
    this._litFlag.fill(0);
    this._litCount = 0;
    this.revealFog(cx0, cy0, 0.052);

    this.nodes = [];
    const totalNodes = Math.round(900 * this.config.worldSize);
    const makeNode = (id, x, y, tier, baseAmt, size, owner = -1, chokepoint = false) => ({
      id, x, y, tier,
      amount: baseAmt * size,
      maxAmount: baseAmt * size,
      size,
      maxSlots: Math.max(4, Math.round(3.5 + size * 5.0)),
      chokepoint,
      owner,
      contested: false,
      contestedWindows: 0
    });

    // Intimate starting basin on a vast 3x continental globe — strictly verified 0.02 <= h <= 0.44
    const a0 = this.rng.world() * Math.PI * 2;
    const d0 = 0.012 + this.rng.world() * 0.005;
    const a1 = a0 + 1.8 + this.rng.world() * 1.1;
    const d1 = 0.015 + this.rng.world() * 0.006;
    const a2 = a0 + 3.6 + this.rng.world() * 1.1;
    const d2 = 0.030 + this.rng.world() * 0.014;
    const a3 = a1 + 2.4 + this.rng.world() * 1.2;
    const d3 = 0.044 + this.rng.world() * 0.018;
    const pickBasinPos = (ang, dist, minR, maxR) => {
      const px = Math.max(-0.92, Math.min(0.92, cx0 + Math.cos(ang) * dist));
      const py = Math.max(-0.79, Math.min(0.79, cy0 + Math.sin(ang) * dist));
      if (this._isDryLandPos(px, py, 0.02, 0.44)) return { x: px, y: py };
      return this._findNearbyDryLand(cx0, cy0, minR, maxR, 0.02, 0.44);
    };
    const p0 = pickBasinPos(a0, d0, 0.010, 0.024);
    const p1 = pickBasinPos(a1, d1, 0.012, 0.028);
    const p2 = pickBasinPos(a2, d2, 0.024, 0.046);
    const p3 = pickBasinPos(a3, d3, 0.036, 0.064);
    this.nodes.push(makeNode(0, p0.x, p0.y, 0, 820 * this.config.richness, +(1.05 + this.rng.world() * 0.35).toFixed(2), 0, false));
    this.nodes.push(makeNode(1, p1.x, p1.y, 1, 680 * this.config.richness, +(1.00 + this.rng.world() * 0.30).toFixed(2), 0, false));
    this.nodes.push(makeNode(2, p2.x, p2.y, 0, 900 * this.config.richness, +(1.15 + this.rng.world() * 0.35).toFixed(2), -1, false));
    this.nodes.push(makeNode(3, p3.x, p3.y, 2, 950 * this.config.richness, +(1.25 + this.rng.world() * 0.35).toFixed(2), -1, false));

    // Mid-basin mineral belt strictly on passable dry land (0.02..0.44)
    for (let k = 0; k < 14; k++) {
      let nx = cx0, ny = cy0, foundMid = false;
      for (let tr = 0; tr < 16; tr++) {
        const ang = a0 + (k / 14) * Math.PI * 2 + (this.rng.world() - 0.5) * 0.45;
        const dist = 0.055 + this.rng.world() * 0.12;
        const tx = Math.max(-0.94, Math.min(0.94, cx0 + Math.cos(ang) * dist));
        const ty = Math.max(-0.80, Math.min(0.80, cy0 + Math.sin(ang) * dist));
        if (this._isDryLandPos(tx, ty, 0.02, 0.44)) { nx = tx; ny = ty; foundMid = true; break; }
      }
      if (!foundMid) {
        const fb = this._findNearbyDryLand(cx0, cy0, 0.055, 0.175, 0.02, 0.44);
        nx = fb.x; ny = fb.y;
      }
      const tier = k % 4 === 0 ? 2 : (k % 2 === 0 ? 1 : 0);
      const baseAmt = [820, 720, 960][tier] * this.config.richness;
      this.nodes.push(makeNode(4 + k, nx, ny, tier, baseAmt, +(0.95 + this.rng.world() * 0.65).toFixed(2), -1, tier >= 2));
    }

    // Global world mineral deposits strictly on passable dry land (0.02..0.44)
    // R17 Scarcity: exactly 2-4 Exotic per hemisphere (west/east) and 1-2 Nevenite per planet!
    const exoticWestCount = 2 + Math.floor(this.rng.world() * 3);
    const exoticEastCount = 2 + Math.floor(this.rng.world() * 3);
    const neveniteCount = 1 + Math.floor(this.rng.world() * 2);
    const scarceStart = totalNodes - (exoticWestCount + exoticEastCount + neveniteCount);
    const exoticEastStart = totalNodes - (exoticEastCount + neveniteCount);
    const neveniteStart = totalNodes - neveniteCount;
    for (let i = 18; i < totalNodes; i++) {
      const roll = this.rng.world();
      let tier = 0;
      let hemi = 0; // 0 = any, -1 = west (<0), 1 = east (>=0)
      if (i >= neveniteStart) tier = 4; // T5 Nevenite (1-2 singular planetary focal points)
      else if (i >= exoticEastStart) { tier = 3; hemi = 1; }
      else if (i >= scarceStart) { tier = 3; hemi = -1; }
      else if (roll > 0.72) tier = 2; // T3 Rare
      else if (roll > 0.36) tier = 1; // T2 Uncommon
      let x = hemi < 0 ? (-0.94 + this.rng.world() * 0.90) : (hemi > 0 ? (0.04 + this.rng.world() * 0.90) : (-0.94 + this.rng.world() * 1.88));
      let y = -0.80 + this.rng.world() * 1.60;
      let foundGlobal = false;
      // Place veins on dry land; concentrate Rare/Exotic/Nevenite near mountain passes & shorelines!
      for (let tr = 0; tr < 28; tr++) {
        const tx = hemi < 0 ? (-0.94 + this.rng.world() * 0.90) : (hemi > 0 ? (0.04 + this.rng.world() * 0.90) : (-0.94 + this.rng.world() * 1.88));
        const ty = -0.80 + this.rng.world() * 1.60;
        if (!this._isDryLandPos(tx, ty, 0.02, 0.44)) continue;
        if (tier >= 2 && tr < 14) {
          const hg = this._geoGrid[this._geoIndex(tx, ty)];
          if (hg > 0.09 && hg < 0.24) continue; // bias high-tier toward passes/shores
        }
        x = tx; y = ty; foundGlobal = true; break;
      }
      if (!foundGlobal) {
        const fb = this._findDryLandGridNearest(x, y, 0.02, 0.44, 48);
        x = fb.x; y = fb.y;
      }
      const baseAmt = [860, 780, 1050, 1450, 2200][tier] * this.config.richness;
      const size = +(0.90 + this.rng.world() * 1.05 + tier * 0.08).toFixed(2);
      this.nodes.push(makeNode(i, x, y, tier, baseAmt, size, -1, tier >= 2 && this.rng.world() > 0.35));
    }

    // Build 32 x 24 Spatial Vein Index (pre-sized with headroom for rival & R19 Quake veins!)
    this._nodeGridW = 32;
    this._nodeGridH = 24;
    this._nodeGridHead = new Int16Array(this._nodeGridW * this._nodeGridH).fill(-1);
    this._nodeGridNext = new Int16Array(this.nodes.length + 128).fill(-1);
    for (let i = 0; i < this.nodes.length; i++) this._addNodeToGrid(i);

    // Dynamic Thermal Vents (Vent 0 sits inside opening basin dry land; 120+ across the planet, all 0.02..0.44)
    const av0 = a0 - 1.9 - this.rng.world() * 0.9;
    const dv0 = 0.011 + this.rng.world() * 0.005;
    const v0Pos = pickBasinPos(av0, dv0, 0.011, 0.026);
    this.vents = [
      { id: 0, x: v0Pos.x, y: v0Pos.y, output: +(1.8 + this.rng.world() * 0.4).toFixed(1), activeRelay: false }
    ];
    const extraVents = Math.max(72, Math.round(120 * this.config.worldSize));
    for (let v = 1; v <= extraVents; v++) {
      let vx = -0.94 + this.rng.world() * 1.88, vy = -0.79 + this.rng.world() * 1.58;
      let foundV = false;
      for (let tr = 0; tr < 20; tr++) {
        const tx = -0.94 + this.rng.world() * 1.88, ty = -0.79 + this.rng.world() * 1.58;
        if (this._isDryLandPos(tx, ty, 0.02, 0.44)) { vx = tx; vy = ty; foundV = true; break; }
      }
      if (!foundV) {
        const fb = this._findDryLandGridNearest(vx, vy, 0.02, 0.44, 48);
        vx = fb.x; vy = fb.y;
      }
      this.vents.push({
        id: v,
        x: vx,
        y: vy,
        output: +(1.7 + this.rng.world() * 0.9).toFixed(1),
        activeRelay: false
      });
    }

    // True 3D spherical great-circle helper (local scope — never hoist LAT_SCALE to top level!)
    const LAT_SCALE = (Math.PI * 0.44) / 0.85;
    const toSphere = (wx, wy) => {
      const lon = wx * Math.PI;
      const lat = wy * LAT_SCALE;
      const cLat = Math.cos(lat);
      return [cLat * Math.sin(lon), Math.sin(lat), cLat * Math.cos(lon)];
    };
    const coreS = toSphere(cx0, cy0);
    const maxPlayerDot = Math.cos(58 * Math.PI / 180); // >= 58 degrees great-circle clearance from player Core
    const maxRivalDot = Math.cos(24 * Math.PI / 180);  // >= 24 degrees clearance between rival Hiveminds

    // 14+ Equal-Parity Rival Hiveminds spread across distant continents on passable dry land (0.02..0.44)
    const rivalCount = Math.max(12, Math.min(24, Math.round(14 * this.config.worldSize)));
    const defaultPersonalities = ['curious', 'territorial', 'voracious', 'ascetic', 'erratic'];
    this.rivals = [];
    const rivalSpheres = [];
    for (let r = 0; r < rivalCount; r++) {
      const rSpObj = GAME.species[Math.floor(this.rng.world() * GAME.species.length)];
      const persId = defaultPersonalities[Math.floor(this.rng.world() * defaultPersonalities.length)];
      let rx = 0.5, ry = 0.0, bestS = toSphere(0.5, 0.0);
      let bestMinDist = -1;
      let placedRival = false;
      for (let tries = 0; tries < 90; tries++) {
        const cx = -0.94 + this.rng.world() * 1.88;
        const cy = -0.74 + this.rng.world() * 1.48;
        if (!this._isDryLandPos(cx, cy, 0.02, 0.44)) continue;
        const s = toSphere(cx, cy);
        const dotCore = s[0] * coreS[0] + s[1] * coreS[1] + s[2] * coreS[2];
        if (dotCore > maxPlayerDot) continue;
        let maxPeerDot = -1;
        for (let k = 0; k < rivalSpheres.length; k++) {
          const ps = rivalSpheres[k];
          const dPeer = s[0] * ps[0] + s[1] * ps[1] + s[2] * ps[2];
          if (dPeer > maxPeerDot) maxPeerDot = dPeer;
        }
        if (maxPeerDot <= maxRivalDot) {
          rx = cx; ry = cy; bestS = s; placedRival = true; break;
        }
        const sep = 1 - Math.max(dotCore, maxPeerDot);
        if (sep > bestMinDist) { bestMinDist = sep; rx = cx; ry = cy; bestS = s; placedRival = true; }
      }
      if (!placedRival || !this._isDryLandPos(rx, ry, 0.02, 0.44)) {
        const fb = this._findDryLandGridNearest(rx, ry, 0.02, 0.44, 64);
        rx = fb.x; ry = fb.y; bestS = toSphere(rx, ry);
      }
      rivalSpheres.push(bestS);
      const rivalMaxHp = Math.round(280 * this.config.rivalAggression);
      const rvObj = {
        id: r + 1,
        name: `${rSpObj.name}-${r + 1}`,
        species: rSpObj,
        archetype: rSpObj,
        personality: persId,
        directive: GAME.directives[r % GAME.directives.length].id,
        x: rx,
        y: ry,
        hp: rivalMaxHp + 0.5,
        maxHp: rivalMaxHp,
        probes: Math.round(8 * this.config.rivalAggression),
        logicalMultiplier: 1.5,
        senescenceAccum: 0.5,
        power: 1.0 * this.config.rivalAggression * rSpObj.combatBias + 0.0001,
        mass: 16.5,
        repAccum: 0.5,
        buildStructCd: 4 + this.rng.world() * 4,
        alive: true,
        dismantled: false,
        assimilatedBy: -1,
        relays: [],
        caches: [],
        mods: {
          harvestFlat: 0.5,
          combatMult: 1.5,
          speedBonus: 0.5,
          repMult: 1.5,
          haulCapFlat: 0.5,
          haulMult: 1.5,
          lifespanMult: 1.5,
          chokeBonus: 0.5
        },
        _repSpeed: 1.5,
        _speedMult: 1.5,
        _haulCapMult: 1.5,
        _dirHarvestMult: 1.5,
        _canBuild: false,
        raidTarget: null,
        raidTimer: 8 + this.rng.world() * 12,
        drives: {
          hunger: persId === 'voracious' ? 75.5 : 45.5,
          caution: persId === 'territorial' ? 70.5 : 30.5,
          plasticity: persId === 'erratic' ? 75.5 : 40.5,
          voracity: persId === 'voracious' ? 75.5 : 45.5,
          paranoia: persId === 'territorial' ? 70.5 : 30.5
        },
        chronicle: [{ w: 1, t: 0, delta: GAME.personalities[persId]?.label || persId, reason: `${rSpObj.name} awakened (${GAME.personalities[persId]?.label || persId})` }],
        lastSeen: null
      };
      rvObj.hp = rivalMaxHp;
      rvObj.logicalMultiplier = 1.0;
      rvObj.senescenceAccum = 0;
      rvObj.power = 1.0 * this.config.rivalAggression * rSpObj.combatBias;
      rvObj.mass = 18;
      rvObj.repAccum = 0;
      rvObj.mods.harvestFlat = 0;
      rvObj.mods.combatMult = 1.0;
      rvObj.mods.speedBonus = 0;
      rvObj.mods.repMult = 1.0;
      rvObj.mods.haulCapFlat = 0;
      rvObj.mods.haulMult = 1.0;
      rvObj.mods.lifespanMult = 1.0;
      rvObj.mods.chokeBonus = 0;
      rvObj._repSpeed = 1.0;
      rvObj._speedMult = 1.0;
      rvObj._haulCapMult = 1.0;
      rvObj._dirHarvestMult = 1.0;
      rvObj.drives.hunger = persId === 'voracious' ? 75 : 45;
      rvObj.drives.caution = persId === 'territorial' ? 70 : 30;
      rvObj.drives.plasticity = persId === 'erratic' ? 75 : 40;
      rvObj.drives.voracity = rvObj.drives.hunger;
      rvObj.drives.paranoia = rvObj.drives.caution;
      this.rivals.push(rvObj);
      // Guarantee a dry-land local deposit inside each rival's basin & register via _addNodeToGrid
      const rNodeId = this.nodes.length;
      const rvNodePos = this._findNearbyDryLand(rx, ry, 0.026, 0.052, 0.02, 0.44);
      this.nodes.push({
        id: rNodeId,
        x: rvNodePos.x,
        y: rvNodePos.y,
        tier: 0,
        amount: 720 * this.config.richness,
        maxAmount: 720 * this.config.richness,
        size: 1.25,
        maxSlots: 6,
        chokepoint: false,
        owner: r + 1,
        contested: false,
        contestedWindows: 0
      });
      this._addNodeToGrid(rNodeId);
      // Seed equal-parity rival starter probes (Collector + Architect; expands organically across all 6 castes)
      const rCats = [CAT_COLLECTOR, CAT_ARCHITECT];
      for (let p = 0; p < rCats.length; p++) {
        this.spawnProbe(
          rx + (this.rng.world() - 0.5) * 0.02,
          ry + (this.rng.world() - 0.5) * 0.02,
          rCats[p], 1, r + 1, OUT_NORMAL
        );
      }
    }

    // Low-Orbit (1c) & Near-Orbit (1d) celestial mineral rocks for R17 orbital tether mining (Contract A.3)
    this.orbitalNodes = [];
    for (let o = 0; o < 10; o++) {
      const isNear = o >= 6;
      const amt = (isNear ? 950 : 650) * this.config.richness;
      this.orbitalNodes.push({
        id: o,
        angle: isNear ? ((o - 6) / 4) * Math.PI * 2 + 0.4 : (o / 6) * Math.PI * 2,
        inclination: (this.rng.world() - 0.5) * 0.85,
        speed: isNear ? 0.045 : 0.085,
        alt: isNear ? 0.34 : 0.16,
        tier: isNear ? (o === 9 ? 4 : 3) : (o % 2 === 0 ? 1 : 2),
        isNearOrbit: isNear,
        amount: amt,
        maxAmount: amt,
        tethered: false,
        anchorX: cx0,
        anchorY: cy0
      });
    }

    // Procedural basalt ridges & escarpments (exclude actual player Core (cx0, cy0), never hardcoded (-0.32, 0.08)!)
    this.ridges = [];
    const ridgeCount = Math.max(8, Math.round(14 * this.config.worldSize));
    for (let g = 0; g < ridgeCount; g++) {
      let cx = 0, cy = 0;
      for (let tTry = 0; tTry < 16; tTry++) {
        cx = -0.84 + this.rng.world() * 1.68;
        cy = -0.70 + this.rng.world() * 1.40;
        const dcx = cx - cx0, dcy = cy - cy0;
        if (dcx * dcx + dcy * dcy >= 0.0169) break;
      }
      const ang = this.rng.world() * Math.PI;
      const halfLen = 0.055 + this.rng.world() * 0.095;
      const width = 0.018 + this.rng.world() * 0.016;
      this.ridges.push({
        x1: cx - Math.cos(ang) * halfLen,
        y1: cy - Math.sin(ang) * halfLen,
        x2: cx + Math.cos(ang) * halfLen,
        y2: cy + Math.sin(ang) * halfLen,
        width,
        elev: 0.65 + this.rng.world() * 0.35
      });
    }

    // Pre-bake ridge field + choke zones into _geoRidgeFactor/_geoRidgeNX/_geoRidgeNY/_geoChoke (O(1) hot-loop lookup!)
    for (let k = 0; k < this.ridges.length; k++) {
      const rg = this.ridges[k];
      const dx = rg.x2 - rg.x1, dy = rg.y2 - rg.y1;
      const len2 = dx * dx + dy * dy || 0.0001;
      const invLen = 1 / Math.sqrt(len2);
      const rnx = dx * invLen, rny = dy * invLen;
      const minX = Math.min(rg.x1, rg.x2) - rg.width;
      const maxX = Math.max(rg.x1, rg.x2) + rg.width;
      const minY = Math.min(rg.y1, rg.y2) - rg.width;
      const maxY = Math.max(rg.y1, rg.y2) + rg.width;
      const gx0 = Math.max(0, ((minX + 1.0) * 128) | 0);
      const gx1 = Math.min(255, Math.ceil((maxX + 1.0) * 128));
      const gy0 = Math.max(0, ((minY + 0.85) * 112.94) | 0);
      const gy1 = Math.min(191, Math.ceil((maxY + 0.85) * 112.94));
      for (let gy = gy0; gy <= gy1; gy++) {
        const wy = ((gy + 0.5) / this._geoH) * 1.70 - 0.85;
        const rowOff = gy * this._geoW;
        for (let gx = gx0; gx <= gx1; gx++) {
          const wx = ((gx + 0.5) / this._geoW) * 2.0 - 1.0;
          const u = Math.max(0, Math.min(1, ((wx - rg.x1) * dx + (wy - rg.y1) * dy) / len2));
          const px = rg.x1 + u * dx, py = rg.y1 + u * dy;
          const d = Math.sqrt((wx - px) * (wx - px) + (wy - py) * (wy - py));
          if (d < rg.width) {
            const f = (1 - d / rg.width) * rg.elev;
            const idx = rowOff + gx;
            if (f > this._geoRidgeFactor[idx]) {
              this._geoRidgeFactor[idx] = f;
              this._geoRidgeNX[idx] = rnx;
              this._geoRidgeNY[idx] = rny;
            }
            if (f > 0.12) this._geoChoke[idx] = 1;
          }
        }
      }
    }
    // Stamp radius-4 choke zones around flagged chokepoint mineral nodes
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (!nd.chokepoint) continue;
      const cgx = Math.max(0, Math.min(255, ((nd.x + 1.0) * 128) | 0));
      const cgy = Math.max(0, Math.min(191, ((nd.y + 0.85) * 112.94) | 0));
      for (let oy = -4; oy <= 4; oy++) {
        const gy = cgy + oy;
        if (gy < 0 || gy >= this._geoH) continue;
        const rowOff = gy * this._geoW;
        for (let ox = -4; ox <= 4; ox++) {
          if (ox * ox + oy * oy > 16) continue;
          const gx = cgx + ox;
          if (gx < 0 || gx >= this._geoW) continue;
          this._geoChoke[rowOff + gx] = 1;
        }
      }
    }
  }

  getRidgeFactor(wx, wy) {
    if (this._geoRidgeFactor) {
      const idx = this._geoIndex(wx, wy);
      return { factor: this._geoRidgeFactor[idx], nx: this._geoRidgeNX[idx], ny: this._geoRidgeNY[idx] };
    }
    return { factor: 0, nx: 0, ny: 0 };
  }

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
  }

  _seedInitialTrialBlueprint() {
    this.activeTrials = [this._createBlueprint(1, CAT_COLLECTOR, 'TRIAL')];
  }

  _createBlueprint(tier, catIdx, origin = 'TRIAL') {
    const tInfo = GAME.specTiers[Math.min(4, Math.max(0, tier - 1))];
    const catInfo = GAME.categories[catIdx];
    // Trial-and-error: not guaranteed to be good!
    const qualityRoll = this.rng.improv() + (origin === 'REVELATION' ? 0.42 : origin === 'INSIGHT' ? 0.24 : 0);
    const isFlawed = qualityRoll < 0.34;
    const eff = isFlawed ? +(0.72 + this.rng.improv() * 0.18).toFixed(2) : +(1.12 + tier * 0.14 + this.rng.improv() * 0.20).toFixed(2);
    const anomDelta = isFlawed ? +(0.08 + this.rng.improv() * 0.12).toFixed(2) : 0;
    return {
      id: `BP-${String(this.bpSeq++).padStart(2, '0')}`,
      name: `${catInfo.short}-${tInfo.label} ${isFlawed ? 'Drift' : 'Matrix'}`,
      tier,
      cat: catIdx,
      cost: tInfo.bpCost,
      efficiency: eff,
      anomalyDelta: anomDelta,
      flawed: isFlawed,
      diagnosed: false,
      diagProgress: 0,
      decay: 1.0,
      origin
    };
  }

  logEvent(msg, x = null, y = null) {
    this.events.unshift({ t: Math.round(this.totalTime), msg, x, y });
    if (this.events.length > 18) this.events.length = 18;
  }

  getEffectiveCapacity() {
    this.hivemindLevel = 1 + Math.floor(Math.sqrt(Math.max(0, this.schemaXp + this.appliedXp) / 45));
    let cap = this.capacityBase + this.capacityCards + this.metaInsights.permanentCapacity + (this.hivemindLevel - 1) * 4;
    cap += (this.bivouacs.length - 1) * GAME.memory.bivouacCapacityGain;
    // Director hubs contribute to capacity (exact O(1) counter maintained in spawnProbe/killProbe/fracture)
    cap += Math.min(8, this._playerDirectorCount) * GAME.memory.directorCapacityGain;
    if (this.activeGambits.cannibalize > 0) cap *= 0.75;
    if (this.activeGambits.volatile_compress > 0) cap *= 1.50;
    return Math.max(40, Math.round(cap));
  }

  discardTrial(bpId) {
    const idx = this.activeTrials.findIndex(b => b.id === bpId);
    if (idx < 0) return false;
    const bp = this.activeTrials.splice(idx, 1)[0];
    this.schemaXp += 14;
    this.logEvent(`TRIAL DISCARDED (${bp.id}) · +14 FAILURE SCHEMA XP`);
    return true;
  }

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
  }

  getPingPullRadius(ping) {
    const base = (GAME.delegation && GAME.delegation.pingRadius) || 0.22;
    if (!ping) return base;
    return base * (0.62 + (ping.tierIdx || 0) * 0.19);
  }

  getArchiveUsed() {
    let sum = 0;
    for (const bp of this.archivedBlueprints) sum += bp.cost;
    return sum;
  }

  getFidelityFor(tier, catIdx, nearDirector = false) {
    const tInfo = GAME.specTiers[Math.min(4, Math.max(0, tier - 1))];
    const cInfo = GAME.categories[catIdx];
    const complexity = tInfo.complexity * cInfo.complexityMult;
    const capRatio = this.getEffectiveCapacity() / Math.max(1, complexity);
    const risk = GAME.doctrine.risks[this.riskIdx];
    let fid = 0.25 + capRatio * 0.42 + this.mods.fidelityFlat + this.metaInsights.fidelityFloor + risk.fidelityMod;
    if (nearDirector && !(this.activeGambits.unfiltered_mut > 0)) fid += GAME.synergy.directorStabilityBonus;
    if (this.activeGambits.overclock_rep > 0) fid += GAME.gambits[0].fidelityDelta;
    if (this.weather.solarStormTimer > 0) fid -= 0.14;
    if (this.integrationShock > 0) fid -= 0.12;
    return Math.max(0.03, Math.min(0.98, fid));
  }

  getWindowDuration() {
    return GAME.pacing.windowByScale[Math.min(3, Math.max(0, (this.windowNum || 1) - 1))];
  }

  getLogicalPlayerProbes() {
    return Math.round(this.playerProbeCount * this.logicalMultiplier);
  }

  getCrustRemainingPct() {
    return Math.max(0, (this.remainingPlanetMass / Math.max(1, this.initialPlanetMass)) * 100);
  }

  getPlanetControlPct() {
    const aliveRivals = this.rivals.filter(r => r.alive);
    if (aliveRivals.length === 0) return 100;
    let rivalTotal = 0;
    for (const r of aliveRivals) rivalTotal += Math.max(1, r.probes);
    const mine = Math.max(1, this.getLogicalPlayerProbes());
    return Math.min(99, (mine / (mine + rivalTotal)) * 100);
  }

  _addLivePlayer(slot) {
    if (this._livePlayerPos[slot] < 0) {
      const pos = this._livePlayerCount++;
      this._livePlayerSlots[pos] = slot;
      this._livePlayerPos[slot] = pos;
    }
  }

  _removeLivePlayer(slot) {
    const pos = this._livePlayerPos[slot];
    if (pos >= 0) {
      const last = --this._livePlayerCount;
      if (pos !== last) {
        const moved = this._livePlayerSlots[last];
        this._livePlayerSlots[pos] = moved;
        this._livePlayerPos[moved] = pos;
      }
      this._livePlayerPos[slot] = -1;
    }
  }

  _detachPlayerLinks(idx) {
    const slots = this._livePlayerSlots;
    const cnt = this._livePlayerCount;
    for (let k = 0; k < cnt; k++) {
      const p = slots[k];
      if (this.chainPrev[p] === idx) this.chainPrev[p] = -1;
      if (this.tandemLeader[p] === idx) this.tandemLeader[p] = -1;
    }
  }

  _canChainLink(childIdx, anchorIdx) {
    if (anchorIdx < 0 || anchorIdx === childIdx || !this.alive[anchorIdx]) return false;
    if (this.faction[anchorIdx] !== 0 || this.isAerial[anchorIdx] || this.repChannel[anchorIdx] > 0) return false;
    let cur = anchorIdx;
    for (let hops = 0; hops < 6; hops++) {
      if (cur === childIdx) return false;
      cur = this.chainPrev[cur];
      if (cur < 0) return true;
    }
    return false;
  }

  _hasThermalBallSwarm(targetIdx, selfIdx) {
    if (!this.mods.thermalBall) return false;
    const tx = this.px[targetIdx], ty = this.py[targetIdx];
    const gW = this._gridW, gH = this._gridH;
    const cgx = Math.max(0, Math.min(gW - 1, ((tx + 1.0) * 0.5 * gW) | 0));
    const cgy = Math.max(0, Math.min(gH - 1, ((ty + 0.85) / 1.70 * gH) | 0));
    const r2 = 0.036 * 0.036;
    let allies = (selfIdx >= 0 && this.faction[selfIdx] === 0) ? 1 : 0;
    for (let oy = -1; oy <= 1; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const nx = ((cgx + ox) % gW + gW) % gW;
        let k = this._gridHead[ny * gW + nx];
        while (k !== -1) {
          if (k !== selfIdx && this.alive[k] && this.faction[k] === 0) {
            const dx = this.px[k] - tx, dy = this.py[k] - ty;
            if (dx * dx + dy * dy < r2) {
              if (++allies >= 3) return true;
            }
          }
          k = this._gridNext[k];
        }
      }
    }
    return false;
  }

  spawnProbe(x, y, catIdx, tier, faction, outcome = OUT_NORMAL, parentIdx = -1) {
    // High-density physical pool: up to 650 player + 950 rival active probes (1,600 total); mathematically invariant logical overflow to 100k+!
    if (faction === 0 && ((parentIdx >= 0 && this.playerProbeCount >= 650) || this.playerProbeCount >= 1400)) {
      const curM = this.logicalMultiplier || 1.0;
      const cap = Math.max(650, this.playerProbeCount);
      const logicalN = cap * curM;
      const dM = (curM / cap) / (1.0 + logicalN / 120000);
      this.logicalMultiplier = Math.min(2500, curM + dM);
      return -1;
    }
    if (this._freeTop <= 0) {
      if (faction === 0) {
        const curM = this.logicalMultiplier || 1.0;
        const dM = curM / Math.max(200, this.playerProbeCount);
        this.logicalMultiplier = Math.min(2500, curM + (dM < 0.002 ? 0.002 : (dM > 0.12 ? 0.12 : dM)));
      }
      return -1;
    }
    const slot = this._freeStack[--this._freeTop];
    this._homeCacheId[slot] = -1;
    this._homeCacheX[slot] = 0;
    this._homeCacheY[slot] = 0;
    this._goalF[slot] = 0;
    this._boidX[slot] = 0;
    this._boidY[slot] = 0;
    if (slot >= this._highWaterSlot) this._highWaterSlot = slot + 1;
    this.alive[slot] = 1;
    if (faction < 32) this._factionCounts[faction]++;
    this.lastFogX[slot] = 99;
    this.lastFogY[slot] = 99;
    x = Math.max(-0.95, Math.min(0.95, x));
    y = Math.max(-0.84, Math.min(0.84, y));
    if (this._geoGrid) {
      const sh = this._geoGrid[this._geoIndex(x, y)];
      if (sh < -0.05 || sh > 0.48) {
        // Snap locally first (keeps localized deployments & sieges local rather than teleporting across the planet!)
        const localDry = this._findDryLandGridNearest(x, y, 0.0, 0.44, 10);
        const lh = this._geoGrid[this._geoIndex(localDry.x, localDry.y)];
        if (lh >= -0.05 && lh <= 0.48) {
          x = localDry.x;
          y = localDry.y;
        } else if (parentIdx >= 0 && this.alive[parentIdx] && !this.isAerial[parentIdx]) {
          const ph = this._geoGrid[this._geoIndex(this.px[parentIdx], this.py[parentIdx])];
          if (ph >= -0.05 && ph <= 0.48) { x = this.px[parentIdx]; y = this.py[parentIdx]; }
        } else if (faction === 0 && this.bivouacs[0]) {
          x = this.bivouacs[0].x;
          y = this.bivouacs[0].y;
        } else if (faction > 0 && faction <= this.rivals.length) {
          x = this.rivals[faction - 1].x;
          y = this.rivals[faction - 1].y;
        }
      }
    }
    this.px[slot] = x;
    this.py[slot] = y;
    this.vx[slot] = 0;
    this.vy[slot] = 0;
    this.ang[slot] = 0;
    this.hp[slot] = 10 + tier * 5 + (catIdx === CAT_SOLDIER ? 10 : 0) + (catIdx === CAT_DIRECTOR ? 12 : 0);
    this.cargo[slot] = 0;
    this.cargoType[slot] = 0;
    this.xpCarry[slot] = 0;
    this.repTimer[slot] = 4.2 + this.rng.swarm() * 3.0;
    this.repChannel[slot] = 0;
    this.cat[slot] = catIdx;
    this.tier[slot] = Math.max(1, Math.min(5, tier));
    this.role[slot] = catIdx < 5 ? catIdx : ROLE_COLLECTION;
    this.action[slot] = ACT_IDLE;
    this.outcome[slot] = outcome;
    this.faction[slot] = faction;
    this.targetNode[slot] = -1;
    this.targetVent[slot] = -1;
    this.chainPrev[slot] = -1;
    this.improvTimer[slot] = 0;

    // Generational lineage & heritable per-probe attributes
    const hasParent = parentIdx >= 0 && parentIdx < this.maxProbes && this.alive[parentIdx];
    const gen = hasParent ? Math.min(999, this.gen[parentIdx] + 1) : 1;
    this.gen[slot] = gen;

    let s0 = 1.0, s1 = 1.0, s2 = 1.0, s3 = 1.0, s4 = 1.0;
    if (hasParent) {
      s0 = this.statYield[parentIdx] * (0.97 + this.rng.swarm() * 0.06);
      s1 = this.statSpeed[parentIdx] * (0.97 + this.rng.swarm() * 0.06);
      s2 = this.statCap[parentIdx] * (0.97 + this.rng.swarm() * 0.06);
      s3 = this.statLife[parentIdx] * (0.97 + this.rng.swarm() * 0.06);
      s4 = this.statSensor[parentIdx] * (0.97 + this.rng.swarm() * 0.06);
    }

    // Improvisation / Insight / Revelation permanently mutate child attributes upward!
    const parentImprov = hasParent && this.improvTimer[parentIdx] > 0;
    if (outcome === OUT_REVELATION) {
      for (let k = 0; k < 3; k++) {
        const sIdx = Math.floor(this.rng.swarm() * 5);
        const mult = 1.35 + this.rng.swarm() * 0.25;
        if (sIdx === 0) s0 *= mult; else if (sIdx === 1) s1 *= mult; else if (sIdx === 2) s2 *= mult; else if (sIdx === 3) s3 *= mult; else s4 *= mult;
      }
    } else if (outcome === OUT_INSIGHT || parentImprov) {
      const picks = outcome === OUT_INSIGHT && parentImprov ? 2 : 1;
      for (let k = 0; k < picks; k++) {
        const sIdx = Math.floor(this.rng.swarm() * 5);
        const mult = 1.18 + this.rng.swarm() * 0.14;
        if (sIdx === 0) s0 *= mult; else if (sIdx === 1) s1 *= mult; else if (sIdx === 2) s2 *= mult; else if (sIdx === 3) s3 *= mult; else s4 *= mult;
      }
    } else if (outcome === OUT_ANOMALY) {
      const downIdx = Math.floor(this.rng.swarm() * 5);
      const upIdx = (downIdx + 1 + Math.floor(this.rng.swarm() * 4)) % 5;
      if (downIdx === 0) s0 *= 0.84; else if (downIdx === 1) s1 *= 0.84; else if (downIdx === 2) s2 *= 0.84; else if (downIdx === 3) s3 *= 0.84; else s4 *= 0.84;
      if (upIdx === 0) s0 *= 1.12; else if (upIdx === 1) s1 *= 1.12; else if (upIdx === 2) s2 *= 1.12; else if (upIdx === 3) s3 *= 1.12; else s4 *= 1.12;
    }

    this.statYield[slot] = s0 < 0.65 ? 0.65 : (s0 > 4.0 ? 4.0 : s0);
    this.statSpeed[slot] = s1 < 0.65 ? 0.65 : (s1 > 3.0 ? 3.0 : s1);
    this.statCap[slot] = s2 < 0.65 ? 0.65 : (s2 > 4.0 ? 4.0 : s2);
    this.statLife[slot] = s3 < 0.65 ? 0.65 : (s3 > 4.0 ? 4.0 : s3);
    this.statSensor[slot] = s4 < 0.65 ? 0.65 : (s4 > 3.5 ? 3.5 : s4);

    // Equal-parity finite lifespan: player & rival probes inherit species & card lifespan multipliers
    this.age[slot] = 0;
    const rvObj = (faction > 0 && faction <= this.rivals.length) ? this.rivals[faction - 1] : null;
    const spLife = faction === 0 ? (this.playerSpecies?.lifespanMult || 1.0) : (rvObj?.species?.lifespanMult || 1.0);
    const lifeMod = faction === 0 ? this.mods.lifespanMult : (rvObj?.mods?.lifespanMult || 1.0);
    const genBonus = 1 + Math.min(2.0, (gen - 1) * 0.08);
    const tierBonus = 1 + (this.tier[slot] - 1) * 0.22;
    this.maxAge[slot] = (145 + this.rng.swarm() * 35) * genBonus * tierBonus * this.statLife[slot] * spLife * lifeMod;

    // Tandem Running & Flying SKY-SCOUT Explorer morph (O(1) 5x5 grid search; never inherits unrevealed targets!)
    this.tandemLeader[slot] = -1;
    this.isReplete[slot] = 0;
    this.stuckTimer[slot] = 0;
    this.stuckCheckAge[slot] = (slot & 7) * 0.1;
    this.avoidNode[slot] = -1;
    this.wallHand[slot] = (slot & 1) ? 1 : -1;
    this.prevCheckX[slot] = this.px[slot];
    this.prevCheckY[slot] = this.py[slot];
    this.patrolX[slot] = 99;
    this.patrolY[slot] = 99;
    const skyProb = (faction === 0 && this.mods.skyScoutBoost) ? 0.44 : 0.22;
    this.isAerial[slot] = (catIdx === CAT_EXPLORER && (tier >= 2 || (this.playerProbeCount >= 10 && this.rng.swarm() < skyProb))) ? 1 : 0;
    if (faction === 0 && !this.isAerial[slot] && this.playerProbeCount >= 2 && this.rng.swarm() < 0.45) {
      const gW = this._gridW, gH = this._gridH;
      const cgx = Math.max(0, Math.min(gW - 1, ((x + 1.0) * 0.5 * gW) | 0));
      const cgy = Math.max(0, Math.min(gH - 1, ((y + 0.85) / 1.70 * gH) | 0));
      let foundLeader = false;
      for (let oy = -2; oy <= 2 && !foundLeader; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        for (let ox = -2; ox <= 2 && !foundLeader; ox++) {
          const nx = ((cgx + ox) % gW + gW) % gW;
          let j = this._gridHead[ny * gW + nx];
          while (j !== -1) {
            if (j !== slot && this.alive[j] && this.faction[j] === 0 && this.repChannel[j] === 0) {
              const tn = this.targetNode[j];
              if (tn >= 0 && this.nodes[tn] && this.nodes[tn].amount > 0.1) {
                const nd = this.nodes[tn];
                if (catIdx === CAT_EXPLORER || this.isRevealed(nd.x, nd.y)) {
                  const dx = this.px[j] - x, dy = this.py[j] - y;
                  if (dx * dx + dy * dy < 0.0036) {
                    this.tandemLeader[slot] = j;
                    this.targetNode[slot] = tn;
                    foundLeader = true;
                    break;
                  }
                }
              }
            }
            j = this._gridNext[j];
          }
        }
      }
    }

    this.activeCount++;
    if (faction === 0) {
      this.playerProbeCount++;
      this._addLivePlayer(slot);
      if (catIdx === CAT_DIRECTOR) this._playerDirectorCount++;
    }
    return slot;
  }

  killProbe(idx) {
    if (!this.alive[idx]) return;
    const f = this.faction[idx];
    if (this.fxBursts && this.fxBursts.length < 24 && this.isLiveVisible(this.px[idx], this.py[idx])) {
      const col = f === 0 ? '#38bdf8' : '#fb7185';
      this.fxBursts.push({ x: this.px[idx], y: this.py[idx], color: col, ttl: 0.35, maxTtl: 0.35 });
    }
    // Edge case E3: synchronously snap Force Ratchet / Tandem links referencing this player probe
    // Rivals & Aberrations never anchor player chains -> strictly O(1) skip!
    if (f === 0) this._detachPlayerLinks(idx);
    // Edge case E9: drop salvageable Black-Box Signal if carrying unconsolidated XP or high-tier outcome (skip on intentional Archive decompile)
    const intentionalArchive = f === 0 && this._archiveRecall && this._archiveRecall[idx] === 1;
    if (f === 0 && !intentionalArchive && (this.xpCarry[idx] > 0.5 || this.outcome[idx] === OUT_REVELATION || this.tier[idx] >= 4)) {
      this.blackBoxes.push({
        x: this.px[idx], y: this.py[idx],
        xp: Math.max(8, this.xpCarry[idx] + this.tier[idx] * 6),
        tier: this.tier[idx], cat: this.cat[idx],
        ttl: GAME.memory.blackBoxLifetime * (this.mods.blackBoxLifeMult || 1)
      });
      this._pushLimbAlert(this.px[idx], this.py[idx], '#8ab5db', 'Black-Box Signal', 'blackbox', 10.0);
    }
    if (this._archiveRecall) this._archiveRecall[idx] = 0;
    // Necrophoresis: expired/fallen player probes add recyclable husk mass to the Scrap Cairn!
    if (f === 0 && this.cairns && this.cairns.length > 0) {
      this.cairns[0].mass += 2.6;
      this.cairns[0].husks++;
    }
    // Drop physical Salvage Wreck when an enemy/aberrant probe is destroyed (Aggression recycling reward!)
    if (f > 0 && this.wrecks.length < 40) {
      this.wrecks.push({
        id: this.wreckSeq++,
        x: this.px[idx],
        y: this.py[idx],
        alloy: 4 + this.tier[idx] * 2.5,
        tier: this.tier[idx]
      });
    }
    if (f === 0) {
      this.playerProbeCount = Math.max(0, this.playerProbeCount - 1);
      this._removeLivePlayer(idx);
      if (this.cat[idx] === CAT_DIRECTOR) this._playerDirectorCount = Math.max(0, this._playerDirectorCount - 1);
    } else if (f > 0 && f < 255) {
      const rv = this.rivals[f - 1];
      if (rv && rv.alive && rv.probes > 1) {
        rv.probes = Math.max(1, Math.round(rv.probes - Math.max(1, Math.round(rv.logicalMultiplier || 1))));
      }
    }
    if (f < 32 && this._factionCounts[f] > 0) this._factionCounts[f]--;
    if (this.alive[idx]) {
      this.alive[idx] = 0;
      if (this._freeTop < this.maxProbes) this._freeStack[this._freeTop++] = idx;
      this.activeCount = Math.max(0, this.activeCount - 1);
    }
    this.chainPrev[idx] = -1;
    this.tandemLeader[idx] = -1;
    this.isReplete[idx] = 0;
    this.isAerial[idx] = 0;
    this.repChannel[idx] = 0;
  }

  // Player controls
  skipIntro() {
    if (this.phase === 'intro' && this.phaseTime >= GAME.pacing.introSkipAfter) {
      this.phase = 'contemplation';
      this.phaseTime = 0;
      this.logEvent(`${this.playerSpecies.name} UNIT #0001 ONLINE · CONTEMPLATION`);
      return true;
    }
    return false;
  }

  setSpeed(mult) {
    if (GAME.pacing.speeds.includes(mult)) this.speedMult = mult;
  }

  setDoctrine(riskIdx, priorityIdx) {
    if (riskIdx >= 0 && riskIdx <= 2) this.riskIdx = riskIdx;
    if (priorityIdx >= 0 && priorityIdx <= 2) this.priorityIdx = priorityIdx;
  }

  getPingCooldown() {
    return Math.max(0, this.pingCooldown || 0);
  }

  placePriorityPing(x, y, tierIdx = 2, bypassCooldown = false) {
    if (this.phase !== 'accumulation') return null;
    if (!bypassCooldown && this.pingCooldown > 0.01) return null;

    const clampedTier = Math.max(0, Math.min(2, Math.round(tierIdx)));
    const spec = GAME.delegation.tiers[clampedTier];

    // Breaking a Closed Loop with a locked Delegation Ping rewards Archival XP
    if (this.antMill) {
      if (_simGeoDist2(this.antMill.x, this.antMill.y, x, y) < 0.0256) {
        this.antMill = null;
        this.schemaXp += 25;
        this.fxRipples.push({ x, y, r: 0.004, maxR: 0.045, color: '#58b8a8', ttl: 1.0, maxTtl: 1.0 });
        this.logEvent('Closed loop broken by Delegation — +25 Archival XP', x, y);
      }
    }

    // 3 unique priority slots (one HIGH, one MEDIUM, one LOW):
    // Assigning a tier to a new ping overwrites any older ping holding that tier.
    this.pings = this.pings.filter(p => p.tierIdx !== clampedTier && _simGeoDist2(p.x, p.y, x, y) >= 0.0081);
    if (this.pings.length >= GAME.delegation.maxActivePings) {
      this.pings.shift();
    }
    const ping = {
      id: this.pingSeq++,
      x,
      y,
      tierIdx: clampedTier,
      tierId: spec.id,
      label: spec.label,
      color: spec.color,
      delegation: spec.delegation,
      pullWeight: spec.pullWeight,
      dispatchShare: spec.dispatchShare,
      placedAt: this.totalTime
    };
    this.pings.push(ping);
    if (!bypassCooldown) {
      this.pingCooldown = GAME.delegation.cooldownSec * Math.max(0.25, 1 - (this.mods.pingCdCut || 0));
    }

    // Visual Hivemind neural pulse from Core to locked Ping + active swarm dispatch!
    const core = this.bivouacs[0];
    if (core && this.fxWaves) {
      this.fxWaves.push({ x1: core.x, y1: core.y, x2: x, y2: y, color: spec.color, ttl: 1.4, maxTtl: 1.4 });
    }
    if (this.fxRipples) {
      this.fxRipples.push({ x, y, r: 0.006, maxR: 0.055, color: spec.color, ttl: 1.2, maxTtl: 1.2 });
    }
    const dispatched = this._dispatchPingToSwarm(ping);
    this.logEvent(`${spec.label} Priority Ping locked — ${dispatched} probes dispatched`, x, y);
    return ping;
  }

  _dispatchPingToSwarm(ping) {
    // Actively re-route nearby/idle player probes (iterates _livePlayerSlots only; never assigns unrevealed veins to non-Explorers!)
    const candidates = [];
    const slots = this._livePlayerSlots;
    const pCnt = this._livePlayerCount;
    for (let k = 0; k < pCnt; k++) {
      const i = slots[k];
      if (!this.alive[i] || this.faction[i] !== 0) continue;
      if (this.repChannel[i] > 0 || this.isReplete[i] || (this._archiveRecall && this._archiveRecall[i] === 1)) continue;
      if (this.cargo[i] > 0.5 && this.action[i] === ACT_HAUL) continue;
      candidates.push({ idx: i, d2: _simGeoDist2(this.px[i], this.py[i], ping.x, ping.y) });
    }
    candidates.sort((a, b) => a.d2 - b.d2);
    const maxDispatch = Math.max(2, Math.round(candidates.length * ping.dispatchShare));
    const pullR = this.getPingPullRadius(ping);
    let nearRevNode = -1, nearRevNodeD2 = Math.max(0.24 * 0.24, pullR * pullR);
    let nearAnyNode = -1, nearAnyNodeD2 = Math.max(0.24 * 0.24, pullR * pullR);
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (nd.amount <= 0.1) continue;
      const d2 = _simGeoDist2(nd.x, nd.y, ping.x, ping.y);
      if (d2 < nearAnyNodeD2) { nearAnyNodeD2 = d2; nearAnyNode = n; }
      if (d2 < nearRevNodeD2 && this.isRevealed(nd.x, nd.y)) { nearRevNodeD2 = d2; nearRevNode = n; }
    }
    let nearVent = -1, nearVentD2 = 0.22 * 0.22;
    for (let v = 0; v < this.vents.length; v++) {
      const vt = this.vents[v];
      if (!this.isRevealed(vt.x, vt.y)) continue;
      const d2 = _simGeoDist2(vt.x, vt.y, ping.x, ping.y);
      if (d2 < nearVentD2) { nearVentD2 = d2; nearVent = v; }
    }

    let count = 0;
    for (let k = 0; k < Math.min(maxDispatch, candidates.length); k++) {
      const i = candidates[k].idx;
      const cat = this.cat[i];
      const dx = ping.x - this.px[i];
      const dy = ping.y - this.py[i];
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      this.avoidNode[i] = -1;
      this.stuckTimer[i] = 0;
      this._goalF[i] = 0;
      if (nearVent >= 0 && (this.energy < this.energyCap * 0.6 || k % 4 === 0)) {
        this.action[i] = ACT_SIPHON;
        this.targetVent[i] = nearVent;
        this.targetNode[i] = -1;
        this.patrolX[i] = 99;
      } else if (nearRevNode >= 0 && cat !== CAT_EXPLORER) {
        this.action[i] = ACT_HARVEST;
        this.targetNode[i] = nearRevNode;
        this.targetVent[i] = -1;
        this.patrolX[i] = 99;
      } else if (cat === CAT_EXPLORER) {
        this.action[i] = ACT_EXPLORE;
        this.targetNode[i] = nearAnyNode >= 0 ? nearAnyNode : -1;
        this.targetVent[i] = -1;
        this.patrolX[i] = ping.x;
        this.patrolY[i] = ping.y;
      } else {
        // Non-Explorer dispatched into fog marches toward ping waypoint without knowing hidden vein coordinates
        this.action[i] = ACT_EXPLORE;
        this.targetNode[i] = -1;
        this.targetVent[i] = -1;
        const pPos = this._clampPassablePos(ping.x, ping.y);
        this.patrolX[i] = pPos.x;
        this.patrolY[i] = pPos.y;
      }
      this.vx[i] = (dx / dist) * 0.032;
      this.vy[i] = (dy / dist) * 0.032;
      count++;
    }
    return count;
  }

  // Backward-compatible wrapper (maps deltaDelegation to LOW/MEDIUM/HIGH tier)
  placePing(x, y, deltaDelegation = -0.25) {
    const tierIdx = deltaDelegation <= -0.4 ? 2 : (deltaDelegation <= -0.15 ? 1 : 0);
    return this.placePriorityPing(x, y, tierIdx, true);
  }

  removePingAt(x, y) {
    const idx = this.pings.findIndex(p => _simGeoDist2(p.x, p.y, x, y) < 0.0196);
    if (idx >= 0) {
      this.pings.splice(idx, 1);
      return true;
    }
    return false;
  }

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

  activateGambit(id, free = false) {
    if (this.phase !== 'accumulation') return false;
    const g = GAME.gambits.find(x => x.id === id);
    if (!g || (this.gambitCooldowns[id] || 0) > 0 || (this.activeGambits[id] || 0) > 0) return false;
    const exoCost = (!free && g.exoticCost) ? g.exoticCost : 0;
    if (exoCost > 0 && (this.resources.exotic || 0) < exoCost) return false;
    if (exoCost > 0) this.resources.exotic -= exoCost;
    this.activeGambits[id] = g.duration;
    this.gambitCooldowns[id] = g.cooldown;
    this.logEvent(`Override active: ${g.name} (${g.duration}s${exoCost > 0 ? ` · −${exoCost} Exotic` : ''})`, this.bivouacs[0].x, this.bivouacs[0].y);
    return true;
  }

  _applyApexDisposition(choice, probeIdx, tier, cat, x, y, updateDoctrine = true) {
    const validProbe = Number.isInteger(probeIdx) && probeIdx >= 0 && probeIdx < this.maxProbes && this.alive[probeIdx] && this.faction[probeIdx] === 0;
    if (choice === 'consolidate' || choice === 'archive') {
      if (updateDoctrine) this.priorityIdx = 0;
      this.schemaXp += 28 * tier;
      const bp = this._createBlueprint(tier, cat, 'REVELATION');
      this.volatileBuffer.push(bp);
      if (validProbe) {
        this._archiveRecall[probeIdx] = 1;
        this.repChannel[probeIdx] = 0;
        this.targetNode[probeIdx] = -1;
        this.targetVent[probeIdx] = -1;
        this.patrolX[probeIdx] = 99;
        this._goalF[probeIdx] = 0;
        const core = this.bivouacs[0];
        if (core && _simGeoDist2(this.px[probeIdx], this.py[probeIdx], core.x, core.y) <= 0.018 * 0.018) {
          this.killProbe(probeIdx);
        }
      }
      this.logEvent(`Apex archived — +${28 * tier} Archival XP, ${bp.id} buffered`, x, y);
    } else if (choice === 'operate' || choice === 'field') {
      if (updateDoctrine) this.priorityIdx = 2;
      this.appliedXp += 32 * tier;
      if (validProbe) this.hp[probeIdx] *= 1.5;
      this.logEvent(`Apex remains in the field — +${32 * tier} Field XP`, x, y);
    } else {
      if (updateDoctrine) this.priorityIdx = 1;
      this.schemaXp += 16 * tier;
      this.appliedXp += 16 * tier;
      this.logEvent('Apex granted Autonomy — balanced Archival and Field XP', x, y);
    }
  }

  _promoteDeferredMiraclePrompt() {
    if (!this.miraclePrompt && !this.collapsePrompt && this._deferredMiraclePrompt) {
      const mp = this._deferredMiraclePrompt;
      this._deferredMiraclePrompt = null;
      this.miraclePrompt = mp;
      this._emitAudio('apex', mp.x, mp.y, 1.0, mp.tier, 0);
      this.logEvent(`Apex ${GAME.categories[mp.cat]?.name || 'Probe'} (MK-${mp.tier}) emerged`, mp.x, mp.y);
    }
  }

  resolveMiracleChoice(choice) {
    if (!this.miraclePrompt) return false;
    const { probeIdx, tier, cat, x, y } = this.miraclePrompt;
    this._applyApexDisposition(choice, probeIdx, tier, cat, x, y, true);
    this.miraclePrompt = null;
    return true;
  }

  resolveCollapseChoice(choice) {
    if (!this.collapsePrompt) return false;
    const rA = this.rivals.find(r => r.id === this.collapsePrompt.rivalId);
    this.collapsePrompt = null;
    if (!rA || !rA.alive) {
      this._promoteDeferredMiraclePrompt();
      return false;
    }
    rA.alive = false;
    rA.hp = 0;

    if (choice === 'dismantle') {
      rA.assimilatedBy = -1;
      rA.dismantled = true;
      // Clear surviving probes and node claims belonging to the dismantled hive
      for (let p = 0; p < this._highWaterSlot; p++) {
        if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
      }
      for (let n = 0; n < this.nodes.length; n++) {
        if (this.nodes[n].owner === rA.id) this.nodes[n].owner = -1;
      }
      const uncGain = Math.round(45 + rA.probes * 6);
      const rarGain = Math.round(18 + rA.probes * 2.5);
      const exoGain = Math.round(4 + rA.probes * 0.6);
      this.resources.uncommon += uncGain;
      this.resources.rare += rarGain;
      this.resources.exotic += exoGain;
      this.discoveredResources.uncommon = true;
      this.discoveredResources.rare = true;
      this.discoveredResources.exotic = true;
      if (this.fxWaves) this.fxWaves.push({ x1: rA.x, y1: rA.y, x2: this.bivouacs[0].x, y2: this.bivouacs[0].y, color: '#d8a657', ttl: 2.2, maxTtl: 2.2 });
      this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '+ Salvage', reason: `Dismantled ${rA.name} (+${uncGain} Uncommon, +${rarGain} Rare, +${exoGain} Exotic)` });
      this._pushFloater(rA.x, rA.y, `+${rarGain} Rare`, '#d8a657');
      this._emitAudio('dismantle', rA.x, rA.y, 1.0, rA.id, 0);
      this.logEvent(`${rA.name} dismantled — +${uncGain} Uncommon, +${rarGain} Rare, +${exoGain} Exotic`, rA.x, rA.y);
      this._promoteDeferredMiraclePrompt();
      return true;
    }

    // Assimilate: absorb probes, gain forward Relay + absorbed Caches + foreign blueprint, endure Integration Shock
    rA.assimilatedBy = 0;
    rA.dismantled = false;
    this.windowTelemetry.assimilations++;
    // Clear surviving hostile probes of the assimilated hive (no orphaned rival units!)
    for (let p = 0; p < this._highWaterSlot; p++) {
      if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
    }
    for (let n = 0; n < this.nodes.length; n++) {
      if (this.nodes[n].owner === rA.id) this.nodes[n].owner = 0;
    }
    const gainedProbes = Math.min(8, Math.max(2, Math.round(rA.probes * 0.25)));
    for (let k = 0; k < gainedProbes; k++) {
      this.spawnProbe(rA.x + (this.rng.world() - 0.5) * 0.05, rA.y + (this.rng.world() - 0.5) * 0.05, k === 0 ? CAT_DIRECTOR : CAT_SOLDIER, 2, 0, OUT_INSIGHT);
    }
    this.bivouacs.push({ x: rA.x, y: rA.y, hp: 100, kind: 'relay' });
    this._buildStructCd = Math.max(this._buildStructCd || 0, 26.0);
    this.revealFog(rA.x, rA.y, 0.044);
    if (rA.caches && rA.caches.length > 0) {
      for (let c = 0; c < Math.min(2, rA.caches.length) && this.caches.length < 24; c++) {
        const rc = rA.caches[c];
        this.caches.push({ x: rc.x, y: rc.y, stored: 0, cap: rc.cap || 120, faction: 0 });
        this.revealFog(rc.x, rc.y, 0.028);
      }
    }
    this.volatileBuffer.push(this._createBlueprint(3, CAT_SOLDIER, 'ASSIMILATION'));
    this.integrationShock = 22.0 * Math.max(0.2, 1 - (this.mods.shockCut || 0));
    if (this.fxWaves) this.fxWaves.push({ x1: this.bivouacs[0].x, y1: this.bivouacs[0].y, x2: rA.x, y2: rA.y, color: '#58b8a8', ttl: 2.6, maxTtl: 2.6 });
    this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '+ Assimilation', reason: `Assimilated ${rA.name} (+Relay, foreign blueprint)` });
    this._pushFloater(this.bivouacs[0].x, this.bivouacs[0].y, '+ Assimilation', '#58b8a8');
    this._emitAudio('assimilation', rA.x, rA.y, 1.0, rA.id, 0);
    this.logEvent(`${rA.name} assimilated — new Relay and foreign blueprint acquired`, rA.x, rA.y);
    this._promoteDeferredMiraclePrompt();
    return true;
  }

  forceDormancy() {
    if (this.phase === 'accumulation') {
      this._enterIntrospection();
      return true;
    }
    return false;
  }

  _sampleUnique(arr, count, weightFn = null) {
    const copy = arr.slice();
    const out = [];
    while (out.length < count && copy.length > 0) {
      if (!weightFn) {
        const idx = Math.floor(this.rng.draft() * copy.length);
        out.push(copy.splice(idx, 1)[0]);
      } else {
        let totalW = 0;
        for (const item of copy) totalW += Math.max(0.1, weightFn(item));
        let r = this.rng.draft() * totalW;
        let pick = copy.length - 1;
        for (let k = 0; k < copy.length; k++) {
          r -= Math.max(0.1, weightFn(copy[k]));
          if (r <= 0) { pick = k; break; }
        }
        out.push(copy.splice(pick, 1)[0]);
      }
    }
    return out;
  }

  getEraForWindow(w = this.windowNum) {
    const wn = Number.isFinite(w) ? w : 1;
    return wn <= 3 ? 'early' : (wn <= 6 ? 'mid' : 'late');
  }

  _syncBankedQueue() {
    if (!Array.isArray(this.bankedDraftQueue)) this.bankedDraftQueue = [];
    const maxBank = GAME.memory.maxBankedIntrospections;
    if (this.bankedDraftQueue.length > maxBank) {
      this.bankedDraftQueue.length = maxBank;
    }
    const target = Math.min(maxBank, Math.max(0, Math.round(this.bankedIntrospections || 0)));
    while (this.bankedDraftQueue.length < target) {
      this.bankedDraftQueue.push({ windowNum: this.windowNum, era: this.getEraForWindow(this.windowNum) });
    }
    this.bankedIntrospections = this.bankedDraftQueue.length;
  }

  drainNextBankedIntrospection() {
    this._syncBankedQueue();
    if (this.bankedDraftQueue.length === 0) return false;
    const next = this.bankedDraftQueue.shift();
    this.bankedIntrospections = this.bankedDraftQueue.length;
    this._enterIntrospection({
      era: next?.era || this.getEraForWindow(next?.windowNum || this.windowNum),
      bankedWindowNum: next?.windowNum || this.windowNum,
      isBanked: true
    });
    return true;
  }

  _enterIntrospection(opts = {}) {
    this.currentDraftEra = opts.era || this.getEraForWindow(this.windowNum);
    this._currentDraftIsBanked = Boolean(opts.isBanked);
    this.phase = 'introspection';
    this.phaseTime = 0;
    this.pings = [];
    this._emitAudio('dormancy', this.bivouacs[0]?.x ?? 0, this.bivouacs[0]?.y ?? 0, 1.0, this.windowNum, 0);

    // Award Mastery XP using sublinear sqrt(harvested) + window XP delta, capped at +1 Rank per window (M3)
    const windowXpDelta = Math.max(0, (this.schemaXp + this.appliedXp) - (this._windowXpStart || 0));
    const masteryGain = Math.round((18 + Math.sqrt(Math.max(0, this.windowTelemetry.harvested)) * 1.5 + windowXpDelta * 0.02) * (1 + this.mods.masteryXpMult));
    const prevRank = this.getDirectiveRank(this.windowDirective);
    const curMastery = this.directiveMastery[this.windowDirective] || 0;
    const rankCaps = [104, 209, 359, 99999, 99999]; // prevents skipping more than +1 rank per window (thresholds: 35, 105, 210, 360)
    const nextCap = rankCaps[Math.min(4, Math.max(0, prevRank - 1))];
    this.directiveMastery[this.windowDirective] = Math.min(nextCap, curMastery + masteryGain);
    const newRank = this.getDirectiveRank(this.windowDirective);
    if (newRank > prevRank) {
      this.logEvent(`DIRECTIVE RANK UP: ${this.windowDirective.toUpperCase()} REACHED RANK ${['I','II','III','IV','V'][newRank - 1]}`);
    }

    // E7 Stalemate Escalation: track multi-window contested veins
    let contestedCount = 0;
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (nd.contested && nd.amount > 0.1) {
        nd.contestedWindows = Math.min(10, (nd.contestedWindows || 0) + 1);
        contestedCount++;
      } else {
        nd.contestedWindows = 0;
      }
      nd.contested = false;
    }

    // Decay Volatile Buffer (R15)
    const decayRate = Math.max(0.10, GAME.memory.volatileDecayPerWindow * this.config.decayRate * (1 - this.decayCut));
    for (const bp of this.volatileBuffer) bp.decay -= decayRate;
    this.volatileBuffer = this.volatileBuffer.filter(bp => bp.decay > 0.05);

    // Compute dominant observed function/category for causal telemetry & pool weighting
    const fNames = ['COLLECTION', 'EXPANSION', 'AGGRESSION', 'CONSOLIDATION', 'IMPROVISATION'];
    const cNames = GAME.categories.map(c => c.name.toUpperCase());
    let maxF = 0, maxC = 0;
    for (let i = 1; i < 5; i++) if (this.observedFunctions[i] > this.observedFunctions[maxF]) maxF = i;
    for (let i = 1; i < 6; i++) if (this.observedCategories[i] > this.observedCategories[maxC]) maxC = i;
    this.windowTelemetry.dominantFunction = fNames[maxF];
    this.windowTelemetry.dominantCategory = cNames[maxC];

    const domFunc = fNames[maxF];
    const domCatId = GAME.categories[maxC].id;
    const dirTag = this.windowDirective.toUpperCase();
    const obsAberr = this.observedAberrations || 0;
    const cardWeight = (card) => {
      let w = 1.0;
      const tUp = (card.tag || '').toUpperCase();
      if (tUp === domFunc || tUp === dirTag) w += 1.8;
      if (card.cat === domCatId) w += 1.0;
      if (contestedCount > 0 && (tUp === 'AGGRESSION' || tUp === 'IMPROVISATION')) w += Math.min(2.0, contestedCount * 0.45);
      if (card.rarity === 'Aberrant' || tUp === 'ABERRANT') {
        w = obsAberr > 0.35 ? (w + 1.6 + Math.min(2.0, obsAberr * 0.4)) : 0.25;
      }
      return w;
    };

    // Build 3 Introspection Draft Pools — 5 cards each, filtering already-owned unique cards & weighted by Delegation focus
    const availAcc = GAME.accumulationPool.filter(c => !c.unique || !this.ownedUniqueIds.has(c.id));
    const availHiv = GAME.hivemindPool.filter(c => !c.unique || !this.ownedUniqueIds.has(c.id));
    const availBp = GAME.blueprintPool.filter(c => !c.unique || !this.ownedUniqueIds.has(c.id));

    const accOffers = this._sampleUnique(availAcc.length >= 5 ? availAcc : GAME.accumulationPool, 5, cardWeight);
    const hivOffers = this._sampleUnique(availHiv.length >= 5 ? availHiv : GAME.hivemindPool, 5, cardWeight);

    // Blueprint Pool: inject up to 2 discovered Volatile Blueprints + fill to 5 from typed Blueprints
    const bpOffers = [];
    const freeCap = Math.max(0, this.getEffectiveCapacity() - this.getArchiveUsed());
    for (let b = 0; b < Math.min(2, this.volatileBuffer.length); b++) {
      const topBp = this.volatileBuffer[b];
      const fidelityPct = topBp.cost <= freeCap ? 100 : Math.max(12, Math.round((freeCap / Math.max(1, topBp.cost)) * 100));
      bpOffers.push({
        id: `codify_${topBp.id}`,
        pool: 'blueprint',
        rarity: 'Volatile',
        bpType: 'Volatile',
        kind: 'blueprint_gamble',
        title: `Codify ${topBp.name}`,
        desc: fidelityPct === 100
          ? `${topBp.cost} Memory · Archive ${topBp.id} permanently (${topBp.efficiency}× output).`
          : `${topBp.cost} Memory · Archive ${topBp.id} (${topBp.efficiency}× output).`,
        tradeoff: fidelityPct < 100 ? `${fidelityPct}% fidelity — exceeds free Memory (${freeCap}/${topBp.cost}).` : '',
        bpId: topBp.id,
        cost: topBp.cost,
        fidelityPct
      });
    }
    const staticBps = this._sampleUnique(availBp.length >= 5 ? availBp : GAME.blueprintPool, 5 - bpOffers.length);
    for (const sbp of staticBps) bpOffers.push(sbp);

    this.introspectionPools = {
      accumulation: accOffers,
      hivemind: hivOffers,
      blueprint: bpOffers
    };
    this.introspectionPicks = {
      accumulation: [],
      hivemind: [],
      blueprint: []
    };
    // Contract A.6: Guarantee 1 reroll slot (>= 0) per non-empty pool (prefer static BP slot over Volatile gamble slot 0)
    const bpVolatileCount = bpOffers.filter(c => c.kind === 'blueprint_gamble').length;
    const bpRerollIdx = bpOffers.length === 0
      ? -1
      : (bpOffers.length > bpVolatileCount
        ? bpVolatileCount + Math.floor(this.rng.draft() * (bpOffers.length - bpVolatileCount))
        : Math.floor(this.rng.draft() * bpOffers.length));
    this.introspectionRerolls = {
      accumulation: accOffers.length > 0 ? Math.floor(this.rng.draft() * accOffers.length) : -1,
      hivemind: hivOffers.length > 0 ? Math.floor(this.rng.draft() * hivOffers.length) : -1,
      blueprint: bpRerollIdx
    };

    // Compatibility alias for existing single-pick headless tests
    this.introspectionOffers = [bpOffers[0], hivOffers[0], accOffers[0]];

    if (this.autoCycle) {
      this.introspectionPicks = { accumulation: [0, 1], hivemind: [0, 1], blueprint: [0, 1] };
      this.confirmIntrospectionPools();
    }
  }

  rerollPoolCard(poolName, idx) {
    if (this.phase !== 'introspection') return false;
    if (!this.introspectionRerolls || this.introspectionRerolls[poolName] !== idx) return false;
    const pool = this.introspectionPools[poolName];
    if (!pool || idx < 0 || idx >= pool.length) return false;
    const sourcePool = poolName === 'accumulation' ? GAME.accumulationPool
      : poolName === 'hivemind' ? GAME.hivemindPool
      : GAME.blueprintPool;
    const shownIds = new Set(pool.map(c => c.id));
    const currentId = pool[idx].id;
    // 3-tier exhaustion-safe candidate search
    let candidates = sourcePool.filter(c => !shownIds.has(c.id) && (!c.unique || !this.ownedUniqueIds.has(c.id)));
    if (candidates.length === 0) {
      candidates = sourcePool.filter(c => c.id !== currentId && !c.unique);
    }
    if (candidates.length === 0) {
      candidates = sourcePool.filter(c => c.id !== currentId);
    }
    if (candidates.length === 0) {
      this.introspectionRerolls[poolName] = -1;
      return false;
    }
    const nextCard = candidates[Math.floor(this.rng.draft() * candidates.length)];
    pool[idx] = { ...nextCard };
    // Keep legacy introspectionOffers synchronized if slot 0 was rerolled
    if (idx === 0 && this.introspectionOffers && this.introspectionOffers.length === 3) {
      const legacySlot = poolName === 'blueprint' ? 0 : (poolName === 'hivemind' ? 1 : 2);
      this.introspectionOffers[legacySlot] = pool[0];
    }
    // Unselect if that slot was selected
    const picks = this.introspectionPicks[poolName];
    const pPos = picks.indexOf(idx);
    if (pPos >= 0) picks.splice(pPos, 1);
    this.introspectionRerolls[poolName] = -1;
    return true;
  }

  pickPoolCard(poolName, idx) {
    if (this.phase !== 'introspection') return false;
    const pool = this.introspectionPools[poolName];
    const picks = this.introspectionPicks[poolName];
    if (!pool || !picks || idx < 0 || idx >= pool.length) return false;
    const pos = picks.indexOf(idx);
    if (pos >= 0) {
      picks.splice(pos, 1);
      return true;
    }
    if (picks.length >= 2) picks.shift();
    picks.push(idx);
    return true;
  }

  isIntrospectionReady() {
    return this.introspectionPicks.accumulation.length === 2
      && this.introspectionPicks.hivemind.length === 2
      && this.introspectionPicks.blueprint.length === 2;
  }

  _findNearbyDryLand(baseX, baseY, minR, maxR, minH = 0.02, maxH = 0.44) {
    for (let tries = 0; tries < 40; tries++) {
      const ang = this.rng.world() * Math.PI * 2;
      const dist = minR + this.rng.world() * (maxR - minR);
      const tx = Math.max(-0.92, Math.min(0.92, baseX + Math.cos(ang) * dist));
      const ty = Math.max(-0.79, Math.min(0.79, baseY + Math.sin(ang) * dist));
      if (this._isDryLandPos(tx, ty, minH, maxH)) return { x: tx, y: ty };
    }
    return this._findDryLandGridNearest(baseX, baseY, minH, maxH, 32);
  }

  _applyCard(card) {
    if (!card) return;
    if (card.kind === 'blueprint_gamble') {
      const bpIdx = this.volatileBuffer.findIndex(b => b.id === card.bpId);
      if (bpIdx >= 0) {
        const bp = this.volatileBuffer.splice(bpIdx, 1)[0];
        const freeCap = Math.max(0, this.getEffectiveCapacity() - this.getArchiveUsed());
        const liveFid = bp.cost <= freeCap ? 100 : Math.max(12, Math.round((freeCap / Math.max(1, bp.cost)) * 100));
        const roll = this.rng.draft() * 100;
        if (roll <= liveFid) {
          this.archivedBlueprints.push(bp);
          this.appliedCards.push({ id: card.id, title: bp.name, pool: 'blueprint', tag: 'Volatile', rarity: 'Volatile' });
          this.logEvent(`ARCHIVED ${bp.id} (${bp.name}) · PERMANENT`);
        } else {
          const failXp = Math.round(bp.cost * 0.25);
          this.schemaXp += failXp;
          this.logEvent(`RETENTION GAMBLE FAILED (${bp.id} @ ${liveFid}%) · +${failXp} FAILURE SCHEMA XP`);
        }
      }
      return;
    }

    // Typed Blueprint archival & live over-cap Fidelity % gamble (M3 / E10)
    if (card.pool === 'blueprint' && card.bpType) {
      const freeCap = Math.max(0, this.getEffectiveCapacity() - this.getArchiveUsed());
      const cost = card.cost || 16;
      if (cost > freeCap) {
        const liveFid = Math.max(12, Math.round((freeCap / Math.max(1, cost)) * 100));
        if (this.rng.draft() * 100 > liveFid) {
          const failXp = Math.round(cost * 0.25);
          this.schemaXp += failXp;
          this.logEvent(`BLUEPRINT OVERFLOW FAILED (${card.title} @ ${liveFid}%) · +${failXp} FAILURE SCHEMA XP`);
          return;
        }
      }
      this.archivedBlueprints.push({
        id: `BP-${this.bpSeq++}`,
        name: card.title,
        bpType: card.bpType,
        cost,
        efficiency: card.efficiency || 1.2,
        anomalyDelta: 0,
        flawed: false,
        origin: card.bpType,
        decay: 1.0
      });
    }

    if (card.unique) this.ownedUniqueIds.add(card.id);
    this.appliedCards.push({
      id: card.id,
      title: card.title,
      pool: card.pool || 'core',
      tag: card.bpType || card.tag || 'Core',
      rarity: card.rarity || 'Core'
    });

    if (card.effect) {
      const e = card.effect;
      const coreX = this.bivouacs[0] ? this.bivouacs[0].x : 0;
      const coreY = this.bivouacs[0] ? this.bivouacs[0].y : 0;
      if (e.ratchetUnlock) this.mods.ratchetUnlock = true;
      if (e.ratchetBonus) this.mods.ratchetExp += e.ratchetBonus;
      if (e.haulMult) this.mods.haulMult = Math.max(0.40, this.mods.haulMult + e.haulMult);
      if (e.haulCapFlat) this.mods.haulCapFlat += e.haulCapFlat;
      if (e.xpRelayMult) this.mods.xpRelayMult += e.xpRelayMult;
      if (e.capacityFlat) this.capacityCards += e.capacityFlat;
      if (e.decayCut) this.decayCut = Math.max(-0.3, Math.min(0.65, this.decayCut + e.decayCut));
      if (e.fidelityFlat) this.mods.fidelityFlat += e.fidelityFlat;
      if (e.repMult) this.mods.repMult = Math.max(0.4, this.mods.repMult + e.repMult);
      if (e.xpGainMult) this.mods.xpGainMult += e.xpGainMult;
      if (e.diagSpeed) this.mods.diagSpeed += e.diagSpeed;
      if (e.combatMult) this.mods.combatMult = Math.max(0.35, this.mods.combatMult + e.combatMult);
      if (e.soldierCombatMult) this.mods.soldierCombatMult = Math.max(0.35, (this.mods.soldierCombatMult || 1.0) + e.soldierCombatMult);
      if (e.salvageHaulSlow) this.mods.salvageHaulSlow = Math.max(0, Math.min(0.5, (this.mods.salvageHaulSlow || 0) + e.salvageHaulSlow));
      if (e.volatileRevBonus) this.mods.volatileRevBonus = (this.mods.volatileRevBonus || 0) + e.volatileRevBonus;
      if (e.surrenderBonus) this.mods.surrenderBonus += e.surrenderBonus;
      if (e.orbitMult) this.mods.orbitMult += e.orbitMult;
      if (e.directorRadius) this.mods.directorRadius = Math.min(0.45, this.mods.directorRadius + GAME.synergy.directorAuraRadius * e.directorRadius);
      if (e.revBonus) this.mods.revBonus = Math.max(-0.75, this.mods.revBonus + e.revBonus);
      if (e.aberrRisk) this.mods.aberrRisk += e.aberrRisk;
      if (e.bonusSlots) this.mods.bonusSlots += e.bonusSlots;
      if (e.harvestFlat) this.mods.harvestFlat += e.harvestFlat;
      if (e.twinBud) this.mods.twinBud = true;
      if (e.ventMult) this.mods.ventMult += e.ventMult;
      if (e.energyCapFlat) this.energyCap = Math.min(400, this.energyCap + e.energyCapFlat);
      if (e.nightImmune) this.mods.nightImmune = true;
      if (e.energyDrainCut) this.mods.energyDrainCut = Math.max(-0.6, Math.min(0.6, this.mods.energyDrainCut + e.energyDrainCut));
      if (e.sensorBonus) this.mods.sensorBonus += e.sensorBonus;
      if (e.speedBonus) this.mods.speedBonus = Math.max(-0.45, Math.min(3.0, this.mods.speedBonus + e.speedBonus));
      if (e.stormImmune) this.mods.stormImmune = true;
      if (e.salvageBonus) this.mods.salvageBonus += e.salvageBonus;
      if (e.wreckSpawnsSoldier) this.mods.wreckSpawnsSoldier = true;
      if (e.masteryXpMult) this.mods.masteryXpMult += e.masteryXpMult;
      if (e.driftCut) this.mods.driftCut = Math.min(0.6, this.mods.driftCut + e.driftCut);
      if (e.fidelityAnchor) this.mods.fidelityAnchor = true;
      if (e.tameAberrations) this.mods.tameAberrations = true;
      if (e.autoVentRelay) this.mods.autoVentRelay = true;
      if (e.lifespanMult) this.mods.lifespanMult = Math.max(0.30, Math.min(4.0, this.mods.lifespanMult + e.lifespanMult));
      if (e.chokeBonus) this.mods.chokeBonus += e.chokeBonus;
      if (e.bridgeSpan) this.mods.bridgeSpan = true;
      if (e.thermalBall) this.mods.thermalBall = true;
      if (e.skyScoutBoost) this.mods.skyScoutBoost = true;
      if (e.quarantineSmelt) this.mods.quarantineSmelt = true;
      if (e.pingCdCut) this.mods.pingCdCut = Math.min(0.6, this.mods.pingCdCut + e.pingCdCut);
      if (e.vortexLure) this.mods.vortexLure = true;
      if (e.quorumCapMult) this.mods.quorumCapMult = Math.min(4.0, (this.mods.quorumCapMult || 1.0) * e.quorumCapMult);
      if (e.shockCut) this.mods.shockCut = Math.min(0.80, (this.mods.shockCut || 0) + e.shockCut);
      if (e.blackBoxLifeMult) this.mods.blackBoxLifeMult = Math.min(4.0, (this.mods.blackBoxLifeMult || 1.0) * e.blackBoxLifeMult);
      if (e.addBivouac) {
        for (let k = 0; k < e.addBivouac; k++) {
          const pos = this._findNearbyDryLand(coreX, coreY, 0.08, 0.16, 0.02, 0.44);
          this.bivouacs.push({ x: pos.x, y: pos.y, hp: 100, kind: 'relay' });
          this.revealFog(pos.x, pos.y, 0.044);
          this._emitAudio('build_relay', pos.x, pos.y, 1.0, this.bivouacs.length, 0.25);
        }
      }
      if (e.addCaches) {
        for (let k = 0; k < e.addCaches; k++) {
          const pos = this._findNearbyDryLand(coreX, coreY, 0.04, 0.11, 0.02, 0.44);
          this.caches.push({ x: pos.x, y: pos.y, stored: 0, cap: 120, faction: 0 });
          this.revealFog(pos.x, pos.y, 0.028);
          this._emitAudio('build_cache', pos.x, pos.y, 0.85, this.caches.length, 0.25);
        }
      }
      if (e.spawnDirectors) {
        for (let k = 0; k < e.spawnDirectors; k++) {
          const pos = this._findNearbyDryLand(coreX, coreY, 0.008, 0.022, 0.02, 0.44);
          this.spawnProbe(pos.x, pos.y, CAT_DIRECTOR, 2, 0, OUT_INSIGHT);
        }
      }
      this.logEvent(`APPLIED: ${card.title}`);
    }
  }

  _finishIntrospectionConfirmation() {
    this._syncBankedQueue();
    if (this.bankedDraftQueue.length > 0) {
      this.drainNextBankedIntrospection();
      return;
    }
    if (this._currentDraftIsBanked) {
      this._currentDraftIsBanked = false;
      this.directiveLocked = false;
      this.directivePrompt = true;
      this.phase = 'contemplation';
      this.phaseTime = 0;
      if (this.autoCycle) {
        this.chooseDirective(this.windowDirective);
      }
      return;
    }
    this._advanceNextWindow();
  }

  confirmIntrospectionPools() {
    if (this.phase !== 'introspection') return false;
    for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
      for (const idx of this.introspectionPicks[poolName]) {
        this._applyCard(this.introspectionPools[poolName][idx]);
      }
    }
    this._finishIntrospectionConfirmation();
    return true;
  }

  chooseIntrospectionCard(index) {
    if (this.phase !== 'introspection') return false;
    const card = this.introspectionOffers[index];
    if (!card) return false;
    this._applyCard(card);
    this._finishIntrospectionConfirmation();
    return true;
  }

  _advanceNextWindow() {
    // Prepare next window (unlock fresh Window Directive choice for next Contemplation)
    this.windowNum++;
    this.directiveLocked = false;
    this.directivePrompt = true;
    this._windowXpStart = this.schemaXp + this.appliedXp;
    this.observedFunctions.fill(0);
    this.observedCategories.fill(0);
    this.observedAberrations = 0;
    this.windowTelemetry.harvested = 0;
    this.windowTelemetry.replications = 0;
    this.windowTelemetry.insights = 0;
    this.windowTelemetry.revelations = 0;
    this.windowTelemetry.anomalies = 0;
    this.windowTelemetry.aberrations = 0;

    // Assign fresh trial-and-error Blueprint for next Contemplation
    if (this.activeTrials.length < GAME.memory.maxActiveTrials) {
      const nextTier = Math.min(5, 1 + Math.floor(this.windowNum / 3));
      this.activeTrials.push(this._createBlueprint(nextTier, Math.floor(this.rng.improv() * 6), 'TRIAL'));
    }

    // Rivals ACTUALLY play Introspection between windows: personality-aware Directive + real optimizations!
    for (const r of this.rivals) {
      if (!r.alive) continue;
      if (!r.mods) {
        r.mods = {
          harvestFlat: 0, combatMult: 1.0, speedBonus: 0, repMult: 1.0,
          haulCapFlat: 0, haulMult: 1.0, lifespanMult: 1.0, chokeBonus: 0
        };
      }
      const persPref = (r.personality === 'territorial' || r.personality === 'hegemon' || r.personality === 'paranoid') ? 'aggression'
        : (r.personality === 'voracious' || r.personality === 'desperate') ? 'collection'
        : (r.personality === 'architect' || r.personality === 'ascetic') ? 'consolidation'
        : (r.personality === 'curious') ? 'expansion' : 'improvisation';
      r.directive = this.rng.world() < 0.55 ? persPref : GAME.directives[Math.floor(this.rng.world() * GAME.directives.length)].id;
      r.mods.harvestFlat = Math.min(2.4, (r.mods.harvestFlat || 0) + 0.20);
      r.mods.combatMult = Math.min(3.8, (r.mods.combatMult || 1.0) + 0.18 * this.config.rivalAggression);
      r.mods.speedBonus = Math.min(0.95, (r.mods.speedBonus || 0) + 0.10);
      r.mods.repMult = Math.min(3.2, (r.mods.repMult || 1.0) + 0.16);
      r.mods.haulCapFlat = Math.min(1.5, (r.mods.haulCapFlat || 0) + 0.15);
      r.mods.haulMult = Math.min(2.5, (r.mods.haulMult || 1.0) + 0.10);
      r.mods.lifespanMult = Math.min(2.2, (r.mods.lifespanMult || 1.0) + 0.08);
      if (this.windowNum >= 2 && (r.personality === 'territorial' || r.personality === 'architect' || r.personality === 'paranoid')) {
        r.mods.chokeBonus = Math.min(0.45, (r.mods.chokeBonus || 0) + 0.15);
      }
      r.power = Math.min(8.0, r.power + 0.14 * this.config.rivalAggression);
      r.probes = Math.min(1200000, Math.round(r.probes * (1.06 + 0.04 * (r.species?.repBias || 1.0))));
      if (r.chronicle) {
        const dObj = GAME.directives.find(d => d.id === r.directive);
        r.chronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: `W${this.windowNum} Draft`, reason: `Directive: ${dObj?.name || r.directive}` });
        if (r.chronicle.length > 12) r.chronicle.length = 12;
      }
    }

    // Edge case E1: if zero player probes remain, spawn minimal seed from core
    if (this.playerProbeCount === 0 && this.coreHp > 0 && this.bivouacs[0]) {
      this.spawnProbe(this.bivouacs[0].x + 0.004, this.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
      this.logEvent('CORE RESERVES DEPLOYED · SEED PROBE AWAKENED', this.bivouacs[0].x, this.bivouacs[0].y);
    }

    this.phase = 'contemplation';
    this.phaseTime = 0;
    // C2 / R21: Hands-off Auto-Cycle automatically carries forward the active Directive so idle play never stalls
    if (this.autoCycle) {
      this.chooseDirective(this.windowDirective);
    }
    return true;
  }

  step(rawDt, dilatedScale = 0) {
    const promptOpen = Boolean(this.miraclePrompt || this.collapsePrompt);
    if (promptOpen && dilatedScale <= 0) return; // Headless pause during decision beats
    const dt = Math.min(0.1, rawDt) * (promptOpen ? dilatedScale : (this.phase === 'accumulation' ? this.speedMult : 1));

    this.totalTime += dt;
    this.phaseTime += dt;

    if (this.phase === 'intro') {
      if (this.phaseTime >= GAME.pacing.introDuration) {
        this.phase = 'contemplation';
        this.phaseTime = 0;
        this.logEvent('Unit #0001 awakened — Contemplation begun', this.bivouacs[0].x, this.bivouacs[0].y);
      }
      return;
    }

    if (this.phase === 'contemplation') {
      if (this.phaseTime >= GAME.pacing.contemplationDuration) {
        this.phase = 'accumulation';
        this.phaseTime = 0;
        this._emitAudio('awakening', this.bivouacs[0]?.x ?? 0, this.bivouacs[0]?.y ?? 0, 1.0, this.windowNum, 0);
        this.logEvent(`Window ${this.windowNum} — Accumulation begun`, this.bivouacs[0].x, this.bivouacs[0].y);
      }
      return;
    }

    if (this.phase !== 'accumulation') return;

    // Rolling 0.5s net/s resource flow & silent bottleneck flags (O(playerCount) via _livePlayerSlots)
    this._rateTimer += dt;
    if (this._rateTimer >= 0.5) {
      const inv = 1 / this._rateTimer;
      for (const r of GAME.resources) {
        const inst = (this.resources[r.id] - (this._prevRes[r.id] ?? this.resources[r.id])) * inv;
        this.resRates[r.id] = this.resRates[r.id] * 0.55 + inst * 0.45;
        this._prevRes[r.id] = this.resources[r.id];
      }
      this._rateTimer = 0;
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
      const driftStep = GAME.delegation.baseDriftPerSec * (this.activeGambits.volatile_compress > 0 ? 1.5 : 1.0) * (1 - this.mods.driftCut) * dt;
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
          this.schemaXp += 14;
          this.logEvent(`FLAWED BLUEPRINT DIAGNOSED (${bp.id}) · DISCARDED (+14 FAILURE XP)`);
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

    // Tick Rival Hivemind wars & Voluntary Surrender / Assimilation (R18)
    this._tickRivals(dt);

    // Check Planet Conquest (requires all rival Hiveminds to be eliminated or assimilated — no Window 1 instant-win!)
    let aliveRivals = 0;
    for (let r = 0; r < this.rivals.length; r++) if (this.rivals[r].alive) aliveRivals++;
    if (aliveRivals === 0) {
      this.orbitalMiningUnlocked = true;
      this.metaInsights.planetsConquered++;
      this.metaInsights.permanentCapacity += 20;
      this.metaInsights.worldsSeeded.push({ seed: this.seed, windows: this.windowNum, crustLeftPct: +this.getCrustRemainingPct().toFixed(1) });
      this._deferredMiraclePrompt = null;
      this.phase = 'victory';
      this.logEvent('PLANET CONQUERED · ORBITAL MINING & SEED LAUNCH UNLOCKED');
      return;
    }

    // Check Core Overrun Reset (E1 / R22)
    if (this.coreHp <= 0) {
      this.metaInsights.resets++;
      this.metaInsights.permanentCapacity += 10;
      this.metaInsights.fidelityFloor = Math.min(0.25, this.metaInsights.fidelityFloor + 0.03);
      this._deferredMiraclePrompt = null;
      this.phase = 'core_reset';
      this.logEvent('CORE OVERRUN · ENTERING DORMANCY WITH META-INSIGHTS');
      return;
    }

    // Check window end (solar terminator sweep complete; hold while a blocking decision prompt awaits player choice)
    if (this.phaseTime >= this.getWindowDuration() && !this.miraclePrompt && !this.collapsePrompt) {
      this._enterIntrospection();
    }
  }

  _tickOrbitalNodes(dt) {
    if (!this.orbitalNodes || this.orbitalNodes.length === 0) return;
    const TWO_PI = Math.PI * 2;
    const anchors = this.bivouacs && this.bivouacs.length > 0 ? this.bivouacs : [{ x: 0, y: 0 }];
    const core = anchors[0];
    const orbitMult = this.mods.orbitMult || 1.0;

    for (let o = 0; o < this.orbitalNodes.length; o++) {
      const on = this.orbitalNodes[o];
      on.angle = (on.angle + on.speed * dt) % TWO_PI;
      const unlocked = on.isNearOrbit ? this.nearOrbitUnlocked : this.lowOrbitUnlocked;
      if (!unlocked || on.amount <= 0.05) {
        on.tethered = false;
        on.anchorX = core.x;
        on.anchorY = core.y;
        continue;
      }
      // Sub-orbital surface point matching spherical orbit projection
      let subWx = (on.angle / Math.PI) - 1.0;
      if (subWx > 1.0) subWx -= 2.0;
      else if (subWx < -1.0) subWx += 2.0;
      const subWy = Math.max(-0.82, Math.min(0.82, Math.sin(on.angle) * on.inclination * 0.85));

      // Anchor to nearest player Core or Relay (with longitude wrap)
      let bestAnchor = core;
      let bestD2 = 1e9;
      for (let b = 0; b < anchors.length; b++) {
        const bv = anchors[b];
        let dl = subWx - bv.x;
        if (dl > 1.0) dl -= 2.0;
        else if (dl < -1.0) dl += 2.0;
        const dy = subWy - bv.y;
        const d2 = dl * dl + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestAnchor = bv; }
      }
      on.anchorX = bestAnchor.x;
      on.anchorY = bestAnchor.y;

      // Lock mining tether when within line-of-sight horizon (dist <= 0.85 -> guarantees >= 1 rock tethered on unlock)
      if (bestD2 <= 0.7225) {
        on.tethered = true;
        const baseRate = on.isNearOrbit ? (on.tier === 4 ? 0.08 : 0.22) : 0.28;
        const pulled = Math.min(on.amount, baseRate * orbitMult * dt);
        on.amount -= pulled;
        const resId = GAME.resources[Math.min(4, on.tier)].id;
        this.resources[resId] += pulled;
        this.discoveredResources[resId] = true;
        this.windowTelemetry.harvested += pulled;
      } else {
        on.tethered = false;
      }
    }
  }

  _tickWeather(dt) {
    const w = this.weather;
    if (w.solarStormTimer > 0) {
      w.solarStormTimer = Math.max(0, w.solarStormTimer - dt);
    } else {
      w.nextSolarStorm -= dt;
      if (w.nextSolarStorm <= 0) {
        w.solarStormTimer = 18.0;
        w.nextSolarStorm = (65 + this.rng.weather() * 45) / Math.max(0.2, this.config.stormRate);
        this._emitAudio('solar_storm', null, null, 1.0, 0, 0);
        this.logEvent('SOLAR STORM INCOMING · IMPROVISATION & ABERRATION SPIKE');
      }
    }
    if (w.localStorm.active) {
      w.localStorm.timer -= dt;
      w.localStorm.x += 0.015 * dt;
      if (w.localStorm.timer <= 0) {
        w.localStorm.active = false;
        w.nextLocalStorm = (36 + this.rng.weather() * 28) / Math.max(0.2, this.config.stormRate);
      }
    } else {
      w.nextLocalStorm = (w.nextLocalStorm ?? (28 / Math.max(0.2, this.config.stormRate))) - dt;
      if (w.nextLocalStorm <= 0) {
        w.localStorm = { x: (this.rng.weather() - 0.5) * 1.2, y: (this.rng.weather() - 0.5) * 1.0, r: 0.18, kind: this.rng.weather() > 0.5 ? 'dust' : 'ion', active: true, timer: 22 };
      }
    }
    // R19 Deterministic Tectonic Quakes
    if (w.quake && w.quake.active) {
      w.quake.timer -= dt;
      if (w.quake.timer <= 0) {
        w.quake.active = false;
        w.quake.timer = 0;
      }
    } else {
      w.nextQuake = (w.nextQuake ?? (58 / Math.max(0.2, this.config.stormRate))) - dt;
      if (w.nextQuake <= 0) {
        this._triggerTectonicQuake();
      }
    }
  }

  _triggerTectonicQuake() {
    const w = this.weather;
    const core = this.bivouacs[0] || { x: 0, y: 0 };
    let qx = core.x, qy = core.y, found = false;

    // 24 attempts biased near player theater, then 24 global attempts — strictly passable dry land (0.02 <= h <= 0.44)
    for (let tries = 0; tries < 48; tries++) {
      let tx, ty;
      if (tries < 24) {
        const ang = this.rng.weather() * Math.PI * 2;
        const dist = 0.06 + this.rng.weather() * 0.28;
        tx = Math.max(-0.92, Math.min(0.92, core.x + Math.cos(ang) * dist));
        ty = Math.max(-0.78, Math.min(0.78, core.y + Math.sin(ang) * dist));
      } else {
        tx = -0.92 + this.rng.weather() * 1.84;
        ty = -0.78 + this.rng.weather() * 1.56;
      }
      if (this._isDryLandPos(tx, ty, 0.02, 0.44)) {
        qx = tx; qy = ty; found = true; break;
      }
    }

    const qRad = 0.11;
    const maxT = 4.5;
    w.quake = { active: true, x: qx, y: qy, r: qRad, timer: maxT, maxTimer: maxT };
    w.nextQuake = (70 + this.rng.weather() * 50) / Math.max(0.2, this.config.stormRate);
    if (!found) return;

    // Spawn fresh Rare (tier 2) or Exotic (tier 3) vein on dry land and register in _nodeGrid (do NOT alter remainingPlanetMass!)
    const tier = (this.windowNum >= 2 && this.rng.weather() < 0.42) ? 3 : 2;
    if (this.nodes.length < 1400) {
      const baseAmt = (tier === 3 ? 1180 : 960) * this.config.richness;
      const size = +(1.05 + this.rng.weather() * 0.45).toFixed(2);
      const newId = this.nodes.length;
      this.nodes.push({
        id: newId, x: qx, y: qy, tier,
        amount: baseAmt * size,
        maxAmount: baseAmt * size,
        size,
        maxSlots: Math.max(5, Math.round(3.5 + size * 5.0)),
        chokepoint: true,
        owner: -1,
        contested: false,
        quakeSpawned: true
      });
      this._addNodeToGrid(newId);
    }

    // Visual shockwave & beacon pillar
    if (this.fxRipples) this.fxRipples.push({ x: qx, y: qy, r: 0.005, maxR: qRad, color: '#d8a657', ttl: 2.4, maxTtl: 2.4 });
    if (this.fxPillars) this.fxPillars.push({ x: qx, y: qy, color: tier === 3 ? '#b48fd8' : '#8ab5db', ttl: 3.4, maxTtl: 3.4 });

    // O(1) spatial-grid nudge of nearby ground probes — strictly clamped to passable _geoGrid (-0.05 <= h <= 0.48)!
    if (this._gridHead && this._geoGrid) {
      const gW = this._gridW, gH = this._gridH;
      const cgx = Math.max(0, Math.min(gW - 1, ((qx + 1.0) * 0.5 * gW) | 0));
      const cgy = Math.max(0, Math.min(gH - 1, ((qy + 0.85) / 1.70 * gH) | 0));
      const rCellsX = Math.ceil(qRad * 0.5 * gW) + 1;
      const rCellsY = Math.ceil((qRad / 1.70) * gH) + 1;
      const qRad2 = qRad * qRad;
      for (let oy = -rCellsY; oy <= rCellsY; oy++) {
        const gy = cgy + oy;
        if (gy < 0 || gy >= gH) continue;
        for (let ox = -rCellsX; ox <= rCellsX; ox++) {
          const gx = ((cgx + ox) % gW + gW) % gW;
          let j = this._gridHead[gy * gW + gx];
          while (j !== -1) {
            if (this.alive[j] && !this.isAerial[j] && !this.isReplete[j]) {
              const dx = this.px[j] - qx, dy = this.py[j] - qy;
              const d2 = dx * dx + dy * dy;
              if (d2 > 1e-8 && d2 < qRad2) {
                const d = Math.sqrt(d2);
                const push = (1 - d / qRad) * 0.012;
                const candX = Math.max(-0.95, Math.min(0.95, this.px[j] + (dx / d) * push));
                const candY = Math.max(-0.84, Math.min(0.84, this.py[j] + (dy / d) * push));
                const ch = this._geoGrid[this._geoIndex(candX, candY)];
                if (ch >= -0.05 && ch <= 0.48) {
                  this.px[j] = candX;
                  this.py[j] = candY;
                }
              }
            }
            j = this._gridNext[j];
          }
        }
      }
    }

    const rName = GAME.resources[tier].name;
    this._pushLimbAlert(qx, qy, '#d8a657', `Quake · ${rName} vein`, 'quake', 9.0);
    this._emitAudio('tectonic_quake', qx, qy, 1.0, tier, 0);
    this.logEvent(`Tectonic quake exposed ${rName} vein`, qx, qy);
  }

  _assignExplorerFrontier(i) {
    const px = this.px[i], py = this.py[i];
    const aerial = this.isAerial[i] === 1;
    const stepR = aerial ? 0.16 : 0.085;
    const core = this.bivouacs[0] || { x: 0, y: 0 };
    const nearBorder = Math.abs(py) > 0.73 || Math.abs(px) > 0.86;
    const vSpd2 = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i];
    const baseAng = (i * 2.39996 + this.totalTime * 0.05);
    const odx = nearBorder ? (core.x - px) : (px - core.x);
    const ody = nearBorder ? (core.y - py) : (py - core.y);
    const olen = Math.sqrt(odx * odx + ody * ody);
    const outAng = (olen > 0.01 ? Math.atan2(ody, odx) : baseAng) + ((i % 7) - 3) * 0.30;
    // Prefer correlated forward heading when moving away from map edges so scouts sweep smoothly instead of 180-deg U-turning
    const fwdAng = (!nearBorder && vSpd2 > 1e-8) ? Math.atan2(this.vy[i], this.vx[i]) : outAng;
    const fog = this.fog, fogW = this.fogW, fogH = this.fogH;
    // 1. Prefer an unobstructed uncharted fog cell (fog === 0), scanning forward/flanking bearings first
    for (let k = 0; k < 8; k++) {
      const offset = k === 0 ? 0 : (k === 7 ? 3.141593 : ((k & 1) ? 0.785398 * ((k + 1) >> 1) : -0.785398 * (k >> 1)));
      const ang = fwdAng + offset;
      const wx = Math.max(-0.92, Math.min(0.92, px + Math.cos(ang) * stepR));
      const wy = Math.max(-0.79, Math.min(0.79, py + Math.sin(ang) * stepR));
      if ((wx - px) * (wx - px) + (wy - py) * (wy - py) < 0.000625) continue;
      if (!aerial && this._geoGrid) {
        const h = this._geoGrid[this._geoIndex(wx, wy)];
        if (h < 0.0 || h > 0.45) continue;
        if (this._blockedMidpoints(px, py, wx, wy) > 0) continue;
      }
      const fgx = Math.max(0, Math.min(fogW - 1, ((wx + 1.0) * 0.5 * fogW) | 0));
      const fgy = Math.max(0, Math.min(fogH - 1, ((wy + 0.85) / 1.70 * fogH) | 0));
      if (fog[fgy * fogW + fgx] === 0) {
        this.patrolX[i] = wx;
        this.patrolY[i] = wy;
        return true;
      }
    }
    // 2. Correlated forward walk (or inward reflection near borders) onto an unobstructed waypoint >= 0.025 away
    for (let k = 0; k < 8; k++) {
      const a = fwdAng + (k === 0 ? 0 : (k === 7 ? 3.141593 : ((k & 1) ? 0.785398 * ((k + 1) >> 1) : -0.785398 * (k >> 1))));
      const wx = Math.max(-0.92, Math.min(0.92, px + Math.cos(a) * stepR));
      const wy = Math.max(-0.79, Math.min(0.79, py + Math.sin(a) * stepR));
      if ((wx - px) * (wx - px) + (wy - py) * (wy - py) < 0.000625) continue;
      if (aerial || !this._geoGrid) {
        this.patrolX[i] = wx;
        this.patrolY[i] = wy;
        return true;
      }
      const h = this._geoGrid[this._geoIndex(wx, wy)];
      if (h >= 0.0 && h <= 0.45 && this._blockedMidpoints(px, py, wx, wy) === 0) {
        this.patrolX[i] = wx;
        this.patrolY[i] = wy;
        return true;
      }
    }
    // 3. Fallback: unobstructed multi-radius step >= 0.022 away, forward bearings first
    for (let rPass = 0; rPass < 2; rPass++) {
      const rStep = rPass === 0 ? 0.048 : 0.028;
      for (let k = 0; k < 8; k++) {
        const a = fwdAng + (k === 0 ? 0 : (k === 7 ? 3.141593 : ((k & 1) ? 0.785398 * ((k + 1) >> 1) : -0.785398 * (k >> 1))));
        const wx = Math.max(-0.92, Math.min(0.92, px + Math.cos(a) * rStep));
        const wy = Math.max(-0.79, Math.min(0.79, py + Math.sin(a) * rStep));
        if ((wx - px) * (wx - px) + (wy - py) * (wy - py) < 0.000484) continue;
        if (aerial || !this._geoGrid || (this._geoGrid[this._geoIndex(wx, wy)] >= 0.0 && this._geoGrid[this._geoIndex(wx, wy)] <= 0.45 && this._blockedMidpoints(px, py, wx, wy) === 0)) {
          this.patrolX[i] = wx;
          this.patrolY[i] = wy;
          return true;
        }
      }
    }
    const nearDry = this._findDryLandGridNearest(core.x, core.y, 0.01, 0.44, 14);
    this.patrolX[i] = nearDry.x;
    this.patrolY[i] = nearDry.y;
    return true;
  }

  _decayFxQueue(arr, dt) {
    if (!arr) return;
    for (let k = arr.length - 1; k >= 0; k--) {
      arr[k].ttl -= dt;
      if (arr[k].ttl <= 0) arr.splice(k, 1);
    }
  }

  _tickProbesPrep(dt, dir, attnUsed, sp, winDur) {
    // Sparse exact O(litCells) 3-state Fog liveVision decay (exact 0.08*dt; 0.667x with skyScoutBoost)
    if (this.liveVision) {
      const decay = 0.08 * (this.mods.skyScoutBoost ? 0.667 : 1.0) * dt;
      const lv = this.liveVision;
      const litCells = this._litCells;
      const litFlag = this._litFlag;
      let litN = this._litCount;
      for (let k = 0; k < litN; ) {
        const idx = litCells[k];
        const v = lv[idx] - decay;
        if (v > 0) {
          lv[idx] = v;
          k++;
        } else {
          lv[idx] = 0;
          litFlag[idx] = 0;
          litCells[k] = litCells[--litN];
        }
      }
      this._litCount = litN;

      // Throttled Core (0.052) / Relay (0.044) / Cache (0.028) liveVision anchor refresh (every 0.4s)
      this._structFogCd -= dt;
      if (this._structFogCd <= 0) {
        this._structFogCd = 0.4;
        for (let b = 0; b < this.bivouacs.length; b++) {
          const bv = this.bivouacs[b];
          this.revealFog(bv.x, bv.y, b === 0 ? 0.052 : 0.044);
        }
        if (this.caches) {
          for (let c = 0; c < this.caches.length; c++) {
            this.revealFog(this.caches[c].x, this.caches[c].y, 0.028);
          }
        }
      }
    }

    // Decay transient visual FX queues & R20 Equatorial Limb Alerts
    this._decayFxQueue(this.fxFloaters, dt);
    this._decayFxQueue(this.fxShots, dt);
    this._decayFxQueue(this.fxBursts, dt);
    this._decayFxQueue(this.fxWaves, dt);
    this._decayFxQueue(this.fxPillars, dt);
    this._decayFxQueue(this.conflicts, dt);
    this._decayFxQueue(this.limbAlerts, dt);

    if (this.caches && this.caches.length > 0) {
      for (let c = 0; c < this.caches.length; c++) {
        if (this.caches[c].stored > 0) this.caches[c].stored = Math.max(0, this.caches[c].stored - 4.0 * dt);
      }
    }

    // Emergent Player Hivemind Temperament + Drives
    let nextPers = 'Balanced', shiftDelta = '+ Balance', shiftReason = 'Measured Doctrine and Delegation', shiftCol = '#8ab5db';
    if (this.riskIdx === 2 || this.windowDirective === 'improvisation' || sp.id === 'crematogaster') {
      nextPers = 'Catalytic'; shiftDelta = '+ Plasticity'; shiftCol = '#b48fd8';
      shiftReason = this.riskIdx === 2 ? 'Bold posture heightened Plasticity' : 'Improvisation directive raised Plasticity';
      this.playerDrives.plasticity = Math.min(100, this.playerDrives.plasticity + 6 * dt);
    } else if (this.windowDirective === 'aggression' || sp.nomadic) {
      nextPers = 'Predatory'; shiftDelta = '+ Hunger · + Caution'; shiftCol = '#d96b6b';
      shiftReason = 'Aggression directive escalated Hunger and border Caution';
      this.playerDrives.hunger = Math.min(100, (this.playerDrives.hunger ?? 45) + 5 * dt);
      this.playerDrives.caution = Math.min(100, (this.playerDrives.caution ?? 25) + 4 * dt);
    } else if (this.priorityIdx === 0 || attnUsed > 0.45) {
      nextPers = 'Methodical'; shiftDelta = '− Caution'; shiftCol = '#58b8a8';
      shiftReason = attnUsed > 0.45 ? 'Tight Delegation focus steadied the frontier' : 'Archive priority anchored core memory';
      this.playerDrives.caution = Math.max(12, (this.playerDrives.caution ?? 25) - 3 * dt);
    } else if (this.windowDirective === 'collection' || this.windowDirective === 'consolidation') {
      nextPers = 'Methodical'; shiftDelta = '+ Hunger'; shiftCol = '#58b8a8';
      shiftReason = `${dir.name} directive deepened extraction Hunger`;
      this.playerDrives.hunger = Math.min(100, (this.playerDrives.hunger ?? 45) + 4 * dt);
    }
    this.playerDrives.voracity = this.playerDrives.hunger;
    this.playerDrives.paranoia = this.playerDrives.caution;
    if (nextPers !== this.playerPersonality) {
      this.playerPersonality = nextPers;
      this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: shiftDelta, reason: `${shiftReason} → ${nextPers}` });
      if (this.playerChronicle.length > 12) this.playerChronicle.length = 12;
      this._pushFloater(this.bivouacs[0].x, this.bivouacs[0].y, shiftDelta, shiftCol);
    }

    // SINGLE pass over 0.._highWaterSlot: builds activeIds, playerIds, directorIds, foeIds,
    // spatial hash grid (_gridHead/_gridNext/_gridMask), nodeCounts, ventCounts, catCounts & Replete tracking
    const nodesLen = this.nodes.length;
    const ventsLen = Math.max(1, this.vents.length);
    if (this._nodeCounts.length < nodesLen) this._nodeCounts = new Uint16Array(nodesLen + 64);
    if (this._nodeHarvCounts.length < nodesLen) this._nodeHarvCounts = new Uint16Array(nodesLen + 64);
    if (this._ventCounts.length < ventsLen) this._ventCounts = new Uint16Array(ventsLen + 32);
    const nodeCounts = this._nodeCounts;
    const nodeHarvCounts = this._nodeHarvCounts;
    const ventCounts = this._ventCounts;
    nodeCounts.fill(0, 0, nodesLen);
    nodeHarvCounts.fill(0, 0, nodesLen);
    ventCounts.fill(0, 0, ventsLen);

    const activeIds = this._activeIds;
    const playerIds = this._playerIds;
    const directorIds = this._directorIds;
    const catCounts = this._catCounts;
    let aLen = 0, pLen = 0, dLen = 0;
    catCounts.fill(0);

    const gW = this._gridW, gH = this._gridH;
    const gridHead = this._gridHead;
    const gridNext = this._gridNext;
    const gridMask = this._gridMask;
    const occCells = this._occCells;
    const probeCell = this._probeCell;
    const probeGx = this._probeGx;
    const probeGy = this._probeGy;
    const isRatchetAnchor = this._isRatchetAnchor;
    gridHead.fill(-1);
    gridMask.fill(0);
    let occCount = 0;

    let totalVentWorkers = 0;
    let repleteCount = 0;
    let repleteCand = -1;
    let lastAlive = -1;
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    isRatchetAnchor.fill(0, 0, hw);
    const alive = this.alive, px = this.px, py = this.py, faction = this.faction;
    const catArr = this.cat, isRepArr = this.isReplete, tVent = this.targetVent, tNode = this.targetNode;
    const actArr = this.action, chainPrevArr = this.chainPrev, nodesArr = this.nodes;
    const vCountMax = this.vents.length;
    const invW = 0.5 * gW;
    const invH = gH / 1.70;

    for (let i = 0; i < hw; i++) {
      if (!alive[i]) continue;
      lastAlive = i;
      activeIds[aLen++] = i;
      let gx = ((px[i] + 1.0) * invW) | 0;
      if (gx < 0) gx = 0; else if (gx >= gW) gx = gW - 1;
      let gy = ((py[i] + 0.85) * invH) | 0;
      if (gy < 0) gy = 0; else if (gy >= gH) gy = gH - 1;
      const cell = gy * gW + gx;
      probeGx[i] = gx;
      probeGy[i] = gy;
      probeCell[i] = cell;
      if (gridMask[cell] === 0) occCells[occCount++] = cell;
      gridNext[i] = gridHead[cell];
      gridHead[cell] = i;
      const f = faction[i];
      gridMask[cell] |= (f === 255 ? (1 << 30) : (1 << (f & 31)));
      if (f === 0) {
        playerIds[pLen++] = i;
        const c = catArr[i];
        catCounts[c]++;
        if (c === CAT_DIRECTOR) directorIds[dLen++] = i;
        const cp = chainPrevArr[i];
        if (cp >= 0 && cp < hw && alive[cp] && faction[cp] === 0) {
          isRatchetAnchor[i] = 1;
          isRatchetAnchor[cp] = 1;
        }
        if (isRepArr[i]) {
          repleteCount++;
        } else if (repleteCand < 0 && !this._archiveRecall[i] && (c === CAT_ARCHITECT || c === CAT_LOGISTIC)) {
          repleteCand = i;
        }
        const tv = tVent[i];
        if (tv >= 0 && tv < vCountMax) {
          ventCounts[tv]++;
          totalVentWorkers++;
        } else {
          const tn = tNode[i];
          if (tn >= 0 && tn < nodesLen) {
            nodeCounts[tn]++;
            if (actArr[i] === ACT_HARVEST) {
              const ndH = nodesArr[tn];
              const dnx = ndH.x - px[i], dny = ndH.y - py[i];
              if (dnx * dnx + dny * dny <= 0.000256) nodeHarvCounts[tn]++;
            }
          }
        }
      }
    }
    activeIds.length = aLen;
    playerIds.length = pLen;
    directorIds.length = dLen;
    this._highWaterSlot = lastAlive + 1;
    this._occCount = occCount;
    this._playerDirectorCount = dLen;
    this._totalVentWorkers = totalVentWorkers;

    // Sparse O(occCount) 3x3 _gridContested scan matching _resolveProbeCombat's exact 3x3 neighborhood!
    const gridContested = this._gridContested;
    gridContested.fill(0);
    for (let k = 0; k < occCount; k++) {
      const cell = occCells[k];
      const m = gridMask[cell];
      let contested = (m & (m - 1)) !== 0;
      if (!contested) {
        const gy = (cell / gW) | 0;
        const gx = cell - gy * gW;
        const y0 = gy > 0 ? gy - 1 : 0;
        const y1 = gy < gH - 1 ? gy + 1 : gH - 1;
        const xm1 = (gx - 1 + gW) % gW;
        const xp1 = (gx + 1) % gW;
        for (let ny = y0; ny <= y1; ny++) {
          const nRow = ny * gW;
          let nm = gridMask[nRow + xm1];
          if (nm !== 0 && nm !== m) { contested = true; break; }
          nm = gridMask[nRow + gx];
          if (nm !== 0 && nm !== m) { contested = true; break; }
          nm = gridMask[nRow + xp1];
          if (nm !== 0 && nm !== m) { contested = true; break; }
        }
      }
      if (contested) gridContested[cell] = 1;
    }

    if ((sp.repleteCapable || this.mods.autoVentRelay) && repleteCount < 2 && this.playerProbeCount >= 4 && repleteCand >= 0) {
      this.isReplete[repleteCand] = 1;
      repleteCount++;
    }

    // Energy Grid tick (cache passive energy lowered to 0.15 so Thermal Vents matter — M2)
    const termProg = Math.min(1, this.phaseTime / winDur);
    const solarMult = this.weather.solarStormTimer > 0 ? 2.2 : (termProg > 0.68 && !this.mods.nightImmune ? 0.42 : 1.0);
    let passiveThermal = repleteCount * 0.75;
    for (let v = 0; v < this.vents.length; v++) {
      if (this.vents[v].activeRelay) passiveThermal += this.vents[v].output * 0.45 * this.mods.ventMult;
    }
    const infraEnergy = Math.max(0, (this.bivouacs?.length || 1) - 1) * 1.25 + (this.caches?.length || 0) * 0.15;
    this.energyIn = 1.65 * solarMult + passiveThermal + infraEnergy;
    this.energyOut = 0.62 + Math.sqrt(Math.max(1, this.playerProbeCount)) * 0.24 * (1 - this.mods.energyDrainCut) + this.activeTrials.length * 0.16 + this.getEffectiveCapacity() * 0.002;
    this.energyNet = this.energyIn - this.energyOut;
    this.energy = Math.max(0, Math.min(this.energyCap, this.energy + this.energyNet * dt));
    this.energyBrownout = this.energy <= 0.25;

    if (this.resources.common < 10 && this.cairns && this.cairns[0] && this.cairns[0].mass >= 4) {
      const take = Math.min(6, this.cairns[0].mass);
      this.cairns[0].mass -= take;
      this.resources.common += take;
    }

    if (sp.nomadic && this.nodes[0] && this.nodes[0].amount < this.nodes[0].maxAmount * 0.65) {
      let bestNd = null, bestAmt = 0;
      for (let n = 0; n < nodesLen; n++) {
        const nd = this.nodes[n];
        if (nd.amount > bestAmt && this.isRevealed(nd.x, nd.y)) { bestAmt = nd.amount; bestNd = nd; }
      }
      if (bestNd) {
        const dxC = bestNd.x - this.bivouacs[0].x, dyC = bestNd.y - this.bivouacs[0].y;
        const dC = Math.sqrt(dxC * dxC + dyC * dyC);
        if (dC > 0.04) {
          const nx = this.bivouacs[0].x + (dxC / dC) * 0.0018 * dt;
          const ny = this.bivouacs[0].y + (dyC / dC) * 0.0018 * dt;
          if (this._isDryLandPos(nx, ny, 0.02, 0.44)) {
            this.bivouacs[0].x = nx;
            this.bivouacs[0].y = ny;
          }
        }
      }
    }

    // Active trial & archived blueprint multipliers (respects bp.decay and typed/flawed efficiency — M3)
    let bpEff = 1.0, bpAnom = 0.0;
    for (let k = 0; k < this.activeTrials.length; k++) {
      bpEff *= this.activeTrials[k].efficiency;
      bpAnom += this.activeTrials[k].anomalyDelta;
    }
    for (let k = 0; k < this.archivedBlueprints.length; k++) {
      const bp = this.archivedBlueprints[k];
      const dec = Math.max(0.1, Math.min(1.0, bp.decay ?? 1.0));
      const rawEff = Number.isFinite(bp.efficiency) ? bp.efficiency : 1.15;
      if (bp.origin === 'INSIGHT' || bp.origin === 'REVELATION' || bp.origin === 'ASSIMILATION' || bp.origin === 'TRIAL') {
        bpEff *= (1.0 + (rawEff - 1.0) * dec);
        if (bp.flawed && bp.anomalyDelta) bpAnom += bp.anomalyDelta * dec;
      } else {
        // Archived typed blueprints (Chassis / Protocol / Cognition / Structure) contribute scaled permanent efficiency
        bpEff *= (1.0 + (rawEff - 1.0) * 0.20 * dec);
      }
    }
    this._bpEff = Math.max(0.55, Math.min(3.5, bpEff));
    this._bpAnom = bpAnom;

    // Decay Stigmergic Trails & stamp O(1) _trailGrid
    this._trailGrid.fill(0);
    for (let k = this.trails.length - 1; k >= 0; k--) {
      const tr = this.trails[k];
      tr.strength -= 0.006 * dt;
      if (tr.strength <= 0.06) {
        this.trails.splice(k, 1);
      } else {
        const mx = (tr.x1 + tr.x2) * 0.5, my = (tr.y1 + tr.y2) * 0.5;
        const tgx1 = Math.max(0, Math.min(gW - 1, ((tr.x1 + 1.0) * 0.5 * gW) | 0));
        const tgy1 = Math.max(0, Math.min(gH - 1, ((tr.y1 + 0.85) / 1.70 * gH) | 0));
        const tgxm = Math.max(0, Math.min(gW - 1, ((mx + 1.0) * 0.5 * gW) | 0));
        const tgym = Math.max(0, Math.min(gH - 1, ((my + 0.85) / 1.70 * gH) | 0));
        const tgx2 = Math.max(0, Math.min(gW - 1, ((tr.x2 + 1.0) * 0.5 * gW) | 0));
        const tgy2 = Math.max(0, Math.min(gH - 1, ((tr.y2 + 0.85) / 1.70 * gH) | 0));
        this._trailGrid[tgy1 * gW + tgx1] = 1;
        this._trailGrid[tgym * gW + tgxm] = 1;
        this._trailGrid[tgy2 * gW + tgx2] = 1;
      }
    }

    if (this.quorumBeacon) {
      this.quorumBeacon.timer -= dt;
      if (this.quorumBeacon.timer <= 0) this.quorumBeacon = null;
    }
    if (this.antMill) {
      this.antMill.ttl -= dt;
      if (this.antMill.ttl <= 0) this.antMill = null;
    } else if (this.playerProbeCount >= 7 && (this.weather.solarStormTimer > 0 || this.riskIdx === 2 || sp.id === 'crematogaster')) {
      const millRate = 0.004 * this.config.volatility * (sp.id === 'crematogaster' ? 2.0 : 1.0);
      if (this.rng.swarm() < millRate * dt) {
        this.antMill = { x: this.bivouacs[0].x + 0.018, y: this.bivouacs[0].y + 0.008, r: 0.014, ttl: 14.0 };
        this.logEvent('ANT-MILL DEATH SPIRAL DETECTED · DROP A PING TO BREAK VORTEX');
      }
    }

    this.trophCd = Math.max(0, this.trophCd - dt);
    for (let k = this.fxRipples.length - 1; k >= 0; k--) {
      const rp = this.fxRipples[k];
      rp.ttl -= dt;
      rp.r = rp.maxR * (1 - Math.max(0, rp.ttl / rp.maxTtl));
      if (rp.ttl <= 0) this.fxRipples.splice(k, 1);
    }
    for (let k = this.fxPulses.length - 1; k >= 0; k--) {
      this.fxPulses[k].ttl -= dt;
      if (this.fxPulses[k].ttl <= 0) this.fxPulses.splice(k, 1);
    }

    // Once-per-tick Rival setup, choke frontage reset & cached energy/mineral utilities
    this._tickSeq = (this._tickSeq + 1) | 0;
    this._chokeFrontP.fill(0);
    this._chokeFrontE.fill(0);
    this._buildStructCd = Math.max(0, (this._buildStructCd || 0) - dt);
    let aliveRivalsCnt = 0;
    const numRivals = this.rivals.length;
    this._rivalDirs.length = numRivals;
    this._rivalCombatMults.length = numRivals;
    for (let r = 0; r < numRivals; r++) {
      const rv = this.rivals[r];
      if (rv.alive) {
        aliveRivalsCnt++;
        rv.buildStructCd = Math.max(0, (rv.buildStructCd || 0) - dt);
        const rDir = SIM_DIR_MAP[rv.directive] || GAME.directives[0];
        this._rivalDirs[r] = rDir;
        const rPers = GAME.personalities[rv.personality] || GAME.personalities.curious;
        const rSp = rv.species || rv.archetype;
        const rMods = rv.mods;
        this._rivalCombatMults[r] = (rMods ? rMods.combatMult : 1.0) * rDir.combatMult * (rSp ? rSp.combatBias : 1.0) * rPers.combatMult * this.config.rivalAggression;
        rv._repSpeed = (rMods ? rMods.repMult : 1.0) * (rSp ? rSp.repBias : 1.0) * rPers.repMult;
        rv._speedMult = (rSp ? rSp.speedMult : 1.0) * (1 + (rMods ? rMods.speedBonus : 0));
        rv._haulCapMult = rDir.haulCapMult + (rMods ? (rMods.haulCapFlat || 0) : 0);
        rv._dirHarvestMult = rDir.harvestMult + (rMods ? rMods.harvestFlat : 0);
        const rMass = rv.mass || 0;
        const rCaches = rv.caches;
        const rRelays = rv.relays;
        const rCacLen = rCaches ? rCaches.length : 0;
        const rRelLen = rRelays ? rRelays.length : 0;
        rv._canBuild = rv.buildStructCd <= 0 && ((rCacLen < 8 && rMass >= 8) || (rRelLen < 5 && rMass >= 28 && rv.probes >= 18 + rRelLen * 24));
        if (rCacLen > 0) {
          for (let rc = 0; rc < rCacLen; rc++) {
            if (rCaches[rc].stored > 0) rCaches[rc].stored = Math.max(0, rCaches[rc].stored - 4.0 * dt);
          }
        }
      } else {
        this._rivalDirs[r] = GAME.directives[0];
        this._rivalCombatMults[r] = 1.0;
        rv._canBuild = false;
      }
    }
    this._rivalFairPhysCap = Math.min(200, Math.floor(950 / Math.max(1, aliveRivalsCnt)));
    this._playerCombatMult = this.mods.combatMult * dir.combatMult * (this.activeGambits.cannibalize > 0 ? 1.35 : 1.0) * (sp.combatBias || 1.0);
    // Boost Common priority sharply when replication is Common-starved (M2)
    this._needByTier[0] = this.resources.common < 22 ? 1.6 : Math.max(0.36, 0.72 - this.resources.common * 0.006);
    this._needByTier[1] = this.resources.uncommon < 10 ? 0.95 : Math.max(0.34, 0.64 - this.resources.uncommon * 0.006);
    this._needByTier[2] = (this.resources.rare < 12 || this.archivedBlueprints.length + this.volatileBuffer.length > 0) ? 0.85 : 0.44;
    this._needByTier[3] = this.resources.exotic < 8 ? 0.92 : 0.58;
    this._needByTier[4] = 0.98;
    this._maxVentWorkers = Math.max(1, Math.min(36, Math.ceil(this.playerProbeCount * 0.16)));
    const eRatio = this.energy / Math.max(1, this.energyCap);
    let eUrg = 0;
    if (eRatio < 0.88) {
      eUrg = Math.max(0, Math.min(0.85, (0.88 - eRatio) * 1.15));
      if (this.energyNet < -0.05) eUrg += Math.min(0.35, (-this.energyNet) * 0.18);
    }
    this._energyUrgency = eUrg;
  }

  _findBestHome(i, fac, avoidBlocked) {
    const pxI = this.px[i], pyI = this.py[i];
    const g = (!this.isAerial[i] && this._geoGrid) ? this._geoGrid : null;
    const blkCost = (cx, cy) => {
      if (!g) return 0;
      if (avoidBlocked) return this._blockedMidpoints(pxI, pyI, cx, cy) * 0.55;
      const dx = cx - pxI, dy = cy - pyI;
      let b = 0;
      const h1 = g[this._geoIndex(pxI + dx * 0.35, pyI + dy * 0.35)];
      if (h1 < -0.05 || h1 > 0.48) b++;
      const h2 = g[this._geoIndex(pxI + dx * 0.70, pyI + dy * 0.70)];
      if (h2 < -0.05 || h2 > 0.48) b++;
      return b * 0.30;
    };
    let hx, hy, hCacheIdx = -1;
    if (fac === 0) {
      const core = this.bivouacs[0];
      hx = core.x; hy = core.y;
      let bestScore = (hx - pxI) * (hx - pxI) + (hy - pyI) * (hy - pyI) + blkCost(hx, hy);
      for (let b = 1; b < this.bivouacs.length; b++) {
        const bv = this.bivouacs[b];
        let sc = (bv.x - pxI) * (bv.x - pxI) + (bv.y - pyI) * (bv.y - pyI);
        if (sc < bestScore) {
          sc += blkCost(bv.x, bv.y);
          if (sc < bestScore) { bestScore = sc; hx = bv.x; hy = bv.y; hCacheIdx = -1; }
        }
      }
      const caches = this.caches;
      if (caches && caches.length > 0) {
        for (let c = 0; c < caches.length; c++) {
          const ch = caches[c];
          let sc = (ch.x - pxI) * (ch.x - pxI) + (ch.y - pyI) * (ch.y - pyI);
          if (sc < bestScore) {
            sc += blkCost(ch.x, ch.y);
            if (sc < bestScore) { bestScore = sc; hx = ch.x; hy = ch.y; hCacheIdx = c; }
          }
        }
      }
    } else {
      const rv = (fac > 0 && fac <= this.rivals.length) ? this.rivals[fac - 1] : null;
      hx = rv ? rv.x : 0.65;
      hy = rv ? rv.y : 0.0;
      let bestScore = (hx - pxI) * (hx - pxI) + (hy - pyI) * (hy - pyI) + blkCost(hx, hy);
      if (rv && rv.relays && rv.relays.length > 0) {
        for (let rb = 0; rb < rv.relays.length; rb++) {
          const rl = rv.relays[rb];
          let sc = (rl.x - pxI) * (rl.x - pxI) + (rl.y - pyI) * (rl.y - pyI);
          if (sc < bestScore) {
            sc += blkCost(rl.x, rl.y);
            if (sc < bestScore) { bestScore = sc; hx = rl.x; hy = rl.y; hCacheIdx = -1; }
          }
        }
      }
      if (rv && rv.caches && rv.caches.length > 0) {
        for (let rc = 0; rc < rv.caches.length; rc++) {
          const ch = rv.caches[rc];
          let sc = (ch.x - pxI) * (ch.x - pxI) + (ch.y - pyI) * (ch.y - pyI);
          if (sc < bestScore) {
            sc += blkCost(ch.x, ch.y);
            if (sc < bestScore) { bestScore = sc; hx = ch.x; hy = ch.y; hCacheIdx = rc; }
          }
        }
      }
    }
    this._homeX = hx;
    this._homeY = hy;
    this._homeCacheIdx = hCacheIdx;
    this._homeCacheX[i] = hx;
    this._homeCacheY[i] = hy;
    this._homeCacheId[i] = hCacheIdx;
  }

  _pickNeedTarget(i, fac, cat, homeX, homeY) {
    const px0 = this.px[i], py0 = this.py[i];
    const ngW = this._nodeGridW || 32, ngH = this._nodeGridH || 24;
    const ncx = Math.max(0, Math.min(ngW - 1, ((px0 + 1.0) * 0.5 * ngW) | 0));
    const ncy = Math.max(0, Math.min(ngH - 1, ((py0 + 0.85) / 1.70 * ngH) | 0));
    const avoid = this.avoidNode[i];
    const aerial = this.isAerial[i] === 1;
    const head = this._nodeGridHead;
    const next = this._nodeGridNext;
    const nodes = this.nodes;

    if (fac > 0) {
      const rvDir = fac <= this.rivals.length ? this._rivalDirs[fac - 1] : null;
      const rivalRange = cat === CAT_SOLDIER ? 0.65 : (cat === CAT_EXPLORER ? 0.55 : 0.42);
      const rivalRange2 = rivalRange * rivalRange;
      const aggrDir = rvDir && rvDir.id === 'aggression';
      const distWt = (rvDir && rvDir.id === 'collection') ? 4.4 : 3.8;
      let bestN = -1, bestScore = -1e9;
      for (let pass = 0; pass < 2; pass++) {
        const rad = pass === 0 ? 2 : 5;
        for (let oy = -rad; oy <= rad; oy++) {
          const gy = ncy + oy;
          if (gy < 0 || gy >= ngH) continue;
          const rowOff = gy * ngW;
          for (let ox = -rad; ox <= rad; ox++) {
            if (pass === 1 && ox >= -2 && ox <= 2 && oy >= -2 && oy <= 2) continue;
            const gx = ((ncx + ox) % ngW + ngW) % ngW;
            let n = head[rowOff + gx];
            while (n !== -1) {
              if (n !== avoid) {
                const nd = nodes[n];
                if (nd.amount > 0.1) {
                  if (_simGeoDist2(nd.x, nd.y, homeX, homeY) <= rivalRange2) {
                    const dSelf = Math.sqrt(_simGeoDist2(nd.x, nd.y, px0, py0));
                    const raidBias = ((cat === CAT_SOLDIER || aggrDir) && nd.tier >= 2) ? 0.45 : 0;
                    const rawScore = nd.tier * 0.18 + raidBias - dSelf * distWt + (this.rng.swarm() - 0.5) * 0.08;
                    if (rawScore > bestScore) {
                      const blocked = aerial ? 0 : this._blockedMidpoints(px0, py0, nd.x, nd.y);
                      const score = rawScore - blocked * 0.85;
                      if (score > bestScore) { bestScore = score; bestN = n; }
                    }
                  }
                }
              }
              n = next[n];
            }
          }
        }
        if (bestN >= 0) break;
      }
      this.targetVent[i] = -1;
      this.targetNode[i] = bestN;
      return;
    }

    const pings = this.pings;
    const pCount = pings.length;

    // Thermal Vent selection when Energy urgency warrants it
    const ventRoleBias = (cat === CAT_ARCHITECT || cat === CAT_LOGISTIC) ? 0.26 : (cat === CAT_COLLECTOR ? -0.14 : -0.08);
    if (this.vents.length > 0 && this._energyUrgency > 0.26 && this._totalVentWorkers < this._maxVentWorkers) {
      let bestV = -1, bestVScore = -1e9;
      for (let v = 0; v < this.vents.length; v++) {
        const vt = this.vents[v];
        if (!this.isRevealed(vt.x, vt.y)) continue;
        const d2 = _simGeoDist2(vt.x, vt.y, px0, py0);
        if (d2 > 0.09) continue;
        const d = Math.sqrt(d2);
        const blocked = aerial ? 0 : this._blockedMidpoints(px0, py0, vt.x, vt.y);
        let pingPull = 0;
        for (let pk = 0; pk < pCount; pk++) {
          const p = pings[pk];
          const pullR = this.getPingPullRadius(p);
          if (_simGeoDist2(vt.x, vt.y, p.x, p.y) < pullR * pullR) pingPull += (1 - p.delegation) * 0.85;
        }
        const score = this._energyUrgency * 0.65 + ventRoleBias + vt.output * 0.10 + pingPull - d * 5.2 - this._ventCounts[v] * 0.42 - blocked * 0.75;
        if (score > bestVScore) { bestVScore = score; bestV = v; }
      }
      if (bestV >= 0 && bestVScore > 0.25) {
        this.targetVent[i] = bestV;
        this._ventCounts[bestV]++;
        this._totalVentWorkers++;
        return;
      }
    }

    // O(1) Expanding Spatial Ring Vein Search (Ring 1: 5x5 -> Ping cells -> Ring 2: 11x11 -> Fallback)
    let bestN = -1, bestScore = -1e9;
    const expMaxD = 0.26 + this.scaleTier * 0.18;
    const expMaxD2 = expMaxD * expMaxD;
    const curTarget = this.targetNode[i];
    const crowdMul = this.mods.ratchetUnlock ? 0.03 : 0.14;
    const bonusSlots = this.mods.bonusSlots + 2;
    const nodeCounts = this._nodeCounts;
    const needByTier = this._needByTier;

    for (let pass = 0; pass < 2; pass++) {
      const rad = pass === 0 ? 2 : 5;
      for (let oy = -rad; oy <= rad; oy++) {
        const gy = ncy + oy;
        if (gy < 0 || gy >= ngH) continue;
        const rowOff = gy * ngW;
        for (let ox = -rad; ox <= rad; ox++) {
          if (pass === 1 && ox >= -2 && ox <= 2 && oy >= -2 && oy <= 2) continue;
          const gx = ((ncx + ox) % ngW + ngW) % ngW;
          let n = head[rowOff + gx];
          while (n !== -1) {
            if (n !== avoid) {
              const nd = nodes[n];
              if (nd.amount > 0.1) {
                const rev = this.isRevealed(nd.x, nd.y);
                if (rev || cat === CAT_EXPLORER) {
                  const d2 = _simGeoDist2(nd.x, nd.y, px0, py0);
                  if ((rev || d2 <= expMaxD2) && (nodeCounts[n] < (nd.maxSlots || 5) + bonusSlots || curTarget === n)) {
                    const d = Math.sqrt(d2);
                    let pingPull = 0;
                    for (let pk = 0; pk < pCount; pk++) {
                      const p = pings[pk];
                      const pullR = this.getPingPullRadius(p);
                      if (_simGeoDist2(nd.x, nd.y, p.x, p.y) < pullR * pullR) pingPull += (p.pullWeight || (1 - p.delegation) * 2.4);
                    }
                    const scoutBonus = (cat === CAT_EXPLORER && !rev) ? 0.65 : 0;
                    const collectBonus = (cat === CAT_COLLECTOR && rev) ? 0.14 : 0;
                    const soldierBonus = (cat === CAT_SOLDIER && (nd.tier >= 2 || pingPull > 0.2)) ? 0.28 : 0;
                    const rawScore = needByTier[nd.tier] + pingPull + scoutBonus + collectBonus + soldierBonus - d * 6.5 - nodeCounts[n] * crowdMul;
                    if (rawScore > bestScore) {
                      const blocked = aerial ? 0 : this._blockedMidpoints(px0, py0, nd.x, nd.y);
                      if (!aerial && blocked >= 2) { n = next[n]; continue; }
                      const score = rawScore - blocked * 2.6;
                      if (score > bestScore) { bestScore = score; bestN = n; }
                    }
                  }
                }
              }
            }
            n = next[n];
          }
        }
      }
      if (pass === 0 && pCount > 0) {
        for (let pk = 0; pk < pCount; pk++) {
          const p = pings[pk];
          const pullR = this.getPingPullRadius(p);
          const pullR2 = pullR * pullR;
          const radP = Math.min(2, Math.max(1, Math.ceil(pullR / 0.065)));
          const pgx = Math.max(0, Math.min(ngW - 1, ((p.x + 1.0) * 0.5 * ngW) | 0));
          const pgy = Math.max(0, Math.min(ngH - 1, ((p.y + 0.85) / 1.70 * ngH) | 0));
          for (let oy = -radP; oy <= radP; oy++) {
            const gy = pgy + oy;
            if (gy < 0 || gy >= ngH) continue;
            const rowOff = gy * ngW;
            for (let ox = -radP; ox <= radP; ox++) {
              const gx = ((pgx + ox) % ngW + ngW) % ngW;
              let n = head[rowOff + gx];
              while (n !== -1) {
                if (n !== avoid) {
                  const nd = nodes[n];
                  if (nd.amount > 0.1 && (cat === CAT_EXPLORER || this.isRevealed(nd.x, nd.y))) {
                    if (_simGeoDist2(nd.x, nd.y, p.x, p.y) >= pullR2) { n = next[n]; continue; }
                    const d = Math.sqrt(_simGeoDist2(nd.x, nd.y, px0, py0));
                    const blocked = aerial ? 0 : this._blockedMidpoints(px0, py0, nd.x, nd.y);
                    if (!aerial && blocked >= 2) { n = next[n]; continue; }
                    const score = needByTier[nd.tier] + (p.pullWeight || 2.4) - d * 6.5 - nodeCounts[n] * crowdMul - blocked * 2.6;
                    if (score > bestScore) { bestScore = score; bestN = n; }
                  }
                }
                n = next[n];
              }
            }
          }
        }
      }
      if (bestN >= 0 && bestScore >= -0.5) break;
    }

    if (bestN < 0) {
      let nearScore = 1e9;
      for (let n = 0; n < nodes.length; n++) {
        if (n === avoid) continue;
        const nd = nodes[n];
        if (nd.amount <= 0.1 || !this.isRevealed(nd.x, nd.y)) continue;
        const d2 = _simGeoDist2(nd.x, nd.y, px0, py0);
        if (!aerial && d2 > 0.25) continue;
        const blk = aerial ? 0 : this._blockedMidpoints(px0, py0, nd.x, nd.y);
        if (!aerial && blk > 0) continue;
        const sc = d2;
        if (sc < nearScore) { nearScore = sc; bestN = n; }
      }
    }
    this.targetVent[i] = -1;
    this.targetNode[i] = bestN;
    if (bestN >= 0) nodeCounts[bestN]++;
  }

  _tickAberrationProbe(i, dt, cgx, cgy, localFocus) {
    this.action[i] = ACT_FIGHT;
    const gW = this._gridW, gH = this._gridH;
    const gridHead = this._gridHead, gridNext = this._gridNext, gridMask = this._gridMask;
    const abBit = 1 << 30;
    let best = -1, bestD2 = 0.0256;
    const pxI = this.px[i], pyI = this.py[i];
    let checkedA = 0;
    for (let oy = -4; oy <= 4 && checkedA < 96; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      const rowOff = ny * gW;
      for (let ox = -4; ox <= 4 && checkedA < 96; ox++) {
        const nx = ((cgx + ox) % gW + gW) % gW;
        const nCell = rowOff + nx;
        if ((gridMask[nCell] & ~abBit) === 0) continue;
        let j = gridHead[nCell];
        while (j !== -1 && checkedA < 96) {
          checkedA++;
          if (j !== i && this.alive[j] && this.faction[j] !== 255 && (!this.mods.tameAberrations || this.faction[j] > 0)) {
            const dxA = this.px[j] - pxI, dyA = this.py[j] - pyI;
            const d2 = dxA * dxA + dyA * dyA;
            if (d2 < bestD2) { bestD2 = d2; best = j; }
          }
          j = gridNext[j];
        }
      }
    }
    if (best >= 0) {
      const dx = this.px[best] - pxI, dy = this.py[best] - pyI;
      const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
      this.vx[i] = (dx / len) * 0.055;
      this.vy[i] = (dy / len) * 0.055;
      if (len < 0.022) {
        let aberrDmg = 14 * dt;
        let counterDmg = 7 * dt;
        if (this.faction[best] === 0) {
          if (this.cat[best] === CAT_SOLDIER && this.mods.chokeBonus > 0 && this._geoChoke && this._geoChoke[this._geoIndex(this.px[best], this.py[best])] === 1) {
            aberrDmg *= 0.65;
            counterDmg *= (1 + this.mods.chokeBonus);
          }
          if (this.mods.thermalBall && this._hasThermalBallSwarm(i, best)) {
            counterDmg *= 1.60;
          }
        }
        this.hp[best] -= aberrDmg;
        this.hp[i] -= counterDmg;
        if (this.hp[best] <= 0) this.killProbe(best);
      }
    } else {
      this.vx[i] = Math.cos(this.totalTime * 2.5 + i) * 0.035;
      this.vy[i] = Math.sin(this.totalTime * 3.1 + i) * 0.035;
    }
    const candAX = Math.max(-0.95, Math.min(0.95, pxI + this.vx[i] * dt));
    const candAY = Math.max(-0.85, Math.min(0.85, pyI + this.vy[i] * dt));
    if (!this._geoGrid) {
      this.px[i] = candAX; this.py[i] = candAY;
    } else {
      const ah = this._geoGrid[this._geoIndex(candAX, candAY)];
      if (ah >= -0.05 && ah <= 0.48) {
        this.px[i] = candAX; this.py[i] = candAY;
      } else {
        const fbA = this._clampPassablePos(candAX, candAY, pxI, pyI, false);
        this.px[i] = fbA.x; this.py[i] = fbA.y;
      }
    }
    this.ang[i] = Math.max(-0.14, Math.min(0.14, this.vx[i] * 2.2));
    if (localFocus > 0.35) this.observedAberrations += dt;
    if (this.hp[i] <= 0) this.killProbe(i);
  }

  _resolveWallOrBridge(i, fac, cat, nIdxGeo, pGeoIdx, cgx, cgy) {
    const f64 = this._f64;
    const dt = f64[0];
    let dirX = f64[1], dirY = f64[2];
    const step = f64[3];
    let nextX = f64[4], nextY = f64[5];
    let minPassH = f64[6];
    const maxPassH = f64[7], bridgeDepth = f64[9];
    const geoGrid = this._geoGrid;
    const gW = this._gridW, gH = this._gridH;
    const gridHead = this._gridHead, gridNext = this._gridNext;
    const px = this.px, py = this.py;
    const pxI = px[i], pyI = py[i];
    const ngh = geoGrid[nIdxGeo];

    if (fac === 0 && ngh < -0.05 && ngh >= bridgeDepth && this.chainPrev[i] < 0) {
      // Only form a Living Bridge across narrow straits where dry land lies within 0.055 ahead (never bridge into open ocean!)
      let hasFarShore = false;
      for (let stepF = 1; stepF <= 4; stepF++) {
        const fx = Math.max(-0.95, Math.min(0.95, pxI + dirX * (stepF * 0.014)));
        const fy = Math.max(-0.85, Math.min(0.85, pyI + dirY * (stepF * 0.014)));
        const fh = geoGrid[this._geoIndex(fx, fy)];
        if (fh >= 0.0 && fh <= 0.45) { hasFarShore = true; break; }
      }
      if (hasFarShore) {
        const wantAnchorR2 = cat === CAT_ARCHITECT ? 0.000576 : 0.000324;
        let bestAnch = -1, bestAnchD2 = wantAnchorR2, checkedB = 0;
        for (let oy = -1; oy <= 1 && checkedB < 12; oy++) {
          const ny = cgy + oy;
          if (ny < 0 || ny >= gH) continue;
          const rowOff = ny * gW;
          for (let ox = -1; ox <= 1 && checkedB < 12; ox++) {
            const nx = ((cgx + ox) % gW + gW) % gW;
            let j = gridHead[rowOff + nx];
            while (j !== -1 && checkedB < 12) {
              checkedB++;
              if (j !== i && this.alive[j] && this.faction[j] === 0 && !this.isAerial[j]) {
                if (cat === CAT_ARCHITECT || this.cat[j] === CAT_ARCHITECT || this.chainPrev[j] >= 0) {
                  const adx = px[j] - pxI, ady = py[j] - pyI;
                  const ad2 = adx * adx + ady * ady;
                  if (ad2 < bestAnchD2 && this._canChainLink(i, j)) { bestAnchD2 = ad2; bestAnch = j; }
                }
              }
              j = gridNext[j];
            }
          }
        }
        if (bestAnch >= 0) {
          this.chainPrev[i] = bestAnch;
          minPassH = bridgeDepth;
        } else if (cat === CAT_ARCHITECT) {
          minPassH = -0.095;
        }
      }
    }

    if (ngh >= minPassH && ngh <= maxPassH) {
      f64[4] = nextX; f64[5] = nextY; f64[1] = dirX; f64[2] = dirY;
      return;
    }

    const origDX = dirX, origDY = dirY;
    const wnx = this._geoGradX[nIdxGeo], wny = this._geoGradY[nIdxGeo];
    const handed = this.wallHand[i] || 1;
    let moved = false;
    // Full-cell lookahead (0.009 > 0.0078 geo cell width) prevents probes from oscillating on a single blocked cell corner
    const lookD = step > 0.009 ? step : 0.009;
    const trySlide = (ux, uy) => {
      let lx = pxI + ux * lookD; if (lx < -0.95) lx = -0.95; else if (lx > 0.95) lx = 0.95;
      let ly = pyI + uy * lookD; if (ly < -0.85) ly = -0.85; else if (ly > 0.85) ly = 0.85;
      const lh = geoGrid[this._geoIndex(lx, ly)];
      if (lh < minPassH || lh > maxPassH) return false;
      let cx = pxI + ux * step; if (cx < -0.95) cx = -0.95; else if (cx > 0.95) cx = 0.95;
      let cy = pyI + uy * step; if (cy < -0.85) cy = -0.85; else if (cy > 0.85) cy = 0.85;
      const ch = geoGrid[this._geoIndex(cx, cy)];
      if (ch < minPassH || ch > maxPassH) return false;
      nextX = cx; nextY = cy; dirX = ux; dirY = uy;
      return true;
    };

    // 1. Primary contour tangent along steady wallHand (NEVER flip wallHand per-tick — prevents left-right ping-pong!)
    let sx = -wny * handed * 0.88 + wnx * 0.42;
    let sy = wnx * handed * 0.88 + wny * 0.42;
    const sm = Math.sqrt(sx * sx + sy * sy);
    if (sm > 1e-4) { sx /= sm; sy /= sm; }
    else { sx = -dirY * handed; sy = dirX * handed; }
    moved = trySlide(sx, sy);

    // 2. Pure handed perpendicular (+90 deg) and opposite perpendicular (-90 deg) BEFORE any backward turn
    if (!moved) moved = trySlide(-dirY * handed, dirX * handed);
    if (!moved) moved = trySlide(dirY * handed, -dirX * handed);

    // 3. Handed backward-diagonal (+135 deg / -135 deg) to peel out of deep concave pockets
    if (!moved) {
      const b1x = (-dirY * handed - dirX) * 0.7071;
      const b1y = (dirX * handed - dirY) * 0.7071;
      moved = trySlide(b1x, b1y);
    }
    if (!moved) {
      const b2x = (dirY * handed - dirX) * 0.7071;
      const b2y = (-dirX * handed - dirY) * 0.7071;
      moved = trySlide(b2x, b2y);
    }

    // 4. Outward wall normal or straight reverse escape
    if (!moved && (wnx !== 0 || wny !== 0)) moved = trySlide(wnx, wny);
    if (!moved) moved = trySlide(-dirX, -dirY);

    // 5. If probe itself is sitting inside an impassable cell, walk directly back to nearest dry land
    if (!moved) {
      const curH = geoGrid[pGeoIdx];
      if (curH < minPassH || curH > maxPassH) {
        const dry = this._findDryLandGridNearest(pxI, pyI, 0.01, 0.44, 16);
        const rdx = dry.x - pxI, rdy = dry.y - pyI;
        const rlen = Math.sqrt(rdx * rdx + rdy * rdy) || 1;
        const escStep = curH < -0.095 ? rlen : (step * 1.4);
        nextX = Math.max(-0.95, Math.min(0.95, pxI + (rdx / rlen) * escStep));
        nextY = Math.max(-0.85, Math.min(0.85, pyI + (rdy / rlen) * escStep));
        dirX = rdx / rlen; dirY = rdy / rlen;
      } else {
        // Fallback: pick any open cardinal/diagonal step so probe NEVER stalls in place
        let escaped = false;
        for (let k = 0; k < 8; k++) {
          const ang = (k * 0.785398) + (handed > 0 ? 0.39 : -0.39);
          if (trySlide(Math.cos(ang), Math.sin(ang))) { escaped = true; break; }
        }
        if (!escaped) {
          // Tight pass fallback: check immediate step cell without 0.009 lookahead
          for (let k = 0; k < 8; k++) {
            const ang = (k * 0.785398) + (handed > 0 ? 0.39 : -0.39);
            const ux = Math.cos(ang), uy = Math.sin(ang);
            let cx = pxI + ux * step; if (cx < -0.95) cx = -0.95; else if (cx > 0.95) cx = 0.95;
            let cy = pyI + uy * step; if (cy < -0.85) cy = -0.85; else if (cy > 0.85) cy = 0.85;
            const ch = geoGrid[this._geoIndex(cx, cy)];
            if (ch >= minPassH && ch <= maxPassH) {
              nextX = cx; nextY = cy; dirX = ux; dirY = uy;
              escaped = true; break;
            }
          }
        }
        if (!escaped) {
          // Marooned on a 1-cell micro-shelf: local step toward nearest open dry cell (never long-range teleport)
          const refHub = (fac === 0 ? this.bivouacs[0] : this.rivals[fac - 1]) || this.bivouacs[0] || { x: 0, y: 0 };
          const hdx = refHub.x - pxI, hdy = refHub.y - pyI;
          const hlen = Math.sqrt(hdx * hdx + hdy * hdy) || 1;
          const biasStep = hlen > 0.015 ? 0.015 : hlen;
          const openDry = this._findDryLandGridNearest(pxI + (hdx / hlen) * biasStep, pyI + (hdy / hlen) * biasStep, 0.01, 0.42, 6);
          const odx = openDry.x - pxI, ody = openDry.y - pyI;
          const olen = Math.sqrt(odx * odx + ody * ody) || 1;
          if (olen > 0.004 && olen <= 0.055) {
            nextX = openDry.x; nextY = openDry.y;
            dirX = odx / olen; dirY = ody / olen;
          } else {
            nextX = pxI; nextY = pyI;
            this.stuckTimer[i] += dt * 3.0;
          }
        }
      }
    }

    // Anti-ping-pong commitment: if probe deflected sharply off a ridge/bay corner, commit a tangential dry-land detour (avoiding 180-deg U-turn back over tracks)
    const dotOrig = dirX * origDX + dirY * origDY;
    if (moved && dotOrig < 0.35) {
      this.stuckTimer[i] += dt * (this.cargo[i] >= 2.8 ? 3.5 : 1.8);
      if (this.cargo[i] < 2.8 && this.patrolX[i] > 50 && (dotOrig > -0.55 || this.stuckTimer[i] >= 0.45)) {
        if (this.targetNode[i] >= 0) {
          this.avoidNode[i] = this.targetNode[i];
          this.targetNode[i] = -1;
        }
        // Prefer sideways tangential angle around the wall over straight reversal
        const escAng = dotOrig > -0.55 ? Math.atan2(dirY, dirX) : Math.atan2(origDX * handed, -origDY * handed);
        for (let rPass = 0; rPass < 2; rPass++) {
          const detR = rPass === 0 ? 0.085 : 0.045;
          let gotDet = false;
          for (let k = 0; k < 5; k++) {
            const a = escAng + (k === 0 ? 0 : (k % 2 === 1 ? 0.55 * ((k + 1) >> 1) : -0.55 * (k >> 1)));
            const wx = Math.max(-0.92, Math.min(0.92, pxI + Math.cos(a) * detR));
            const wy = Math.max(-0.79, Math.min(0.79, pyI + Math.sin(a) * detR));
            if ((wx - pxI) * (wx - pxI) + (wy - pyI) * (wy - pyI) < 0.0005) continue;
            const wh = geoGrid[this._geoIndex(wx, wy)];
            if (wh >= 0.0 && wh <= 0.45 && this._blockedMidpoints(pxI, pyI, wx, wy) === 0) {
              this.patrolX[i] = wx;
              this.patrolY[i] = wy;
              this._goalF[i] = 0;
              gotDet = true;
              break;
            }
          }
          if (gotDet) break;
        }
      }
    }
    f64[4] = nextX; f64[5] = nextY; f64[1] = dirX; f64[2] = dirY;
  }

  _recoverStuckProbe(i, fac, cat, flags) {
    const f64 = this._f64;
    const nextX = f64[10], nextY = f64[11];
    const haulingHome = (flags & 1) !== 0;
    const isSiegeMove = (flags & 2) !== 0;
    const rv = (fac > 0 && fac < 255) ? this.rivals[fac - 1] : null;
    if (isSiegeMove) {
      this.wallHand[i] = -(this.wallHand[i] || 1);
      // Give stuck soldier an unobstructed local dry-land patrol waypoint around current position
      const baseA = (i * 2.39996 + this.totalTime * 1.1);
      let picked = false;
      for (let k = 0; k < 8; k++) {
        const a = baseA + k * 0.785398;
        const wx = Math.max(-0.92, Math.min(0.92, nextX + Math.cos(a) * 0.055));
        const wy = Math.max(-0.79, Math.min(0.79, nextY + Math.sin(a) * 0.055));
        if (!this._geoGrid || (this._geoGrid[this._geoIndex(wx, wy)] >= 0.0 && this._geoGrid[this._geoIndex(wx, wy)] <= 0.45 && this._blockedMidpoints(nextX, nextY, wx, wy) === 0)) {
          this.patrolX[i] = wx;
          this.patrolY[i] = wy;
          picked = true;
          break;
        }
      }
      if (!picked) { this.patrolX[i] = 99; this.patrolY[i] = 99; }
      this._goalF[i] = 0;
      this.stuckTimer[i] = 0;
      return;
    }
    if (!haulingHome) {
      if (this.targetNode[i] >= 0) this.avoidNode[i] = this.targetNode[i];
      this.targetNode[i] = -1;
      this.targetVent[i] = -1;
      this.tandemLeader[i] = -1;
      this.patrolX[i] = 99;
      this.patrolY[i] = 99;
      this._goalF[i] = 0;
      this.wallHand[i] = -(this.wallHand[i] || 1);
      this.stuckTimer[i] = 0;
      this._findBestHome(i, fac, true);
      this._pickNeedTarget(i, fac, cat, this._homeX, this._homeY);
      // If newly picked vein is STILL behind a terrain wall (or none found), switch to an unobstructed dry waypoint
      const tnNow = this.targetNode[i];
      const needDetour = !this.isAerial[i] && this._geoGrid && (
        tnNow < 0 || (this.nodes[tnNow] && this._blockedMidpoints(nextX, nextY, this.nodes[tnNow].x, this.nodes[tnNow].y) > 0)
      );
      if (needDetour) {
        if (tnNow >= 0) { this.avoidNode[i] = tnNow; this.targetNode[i] = -1; }
        const baseA = (i * 2.39996 + this.totalTime * 0.9);
        let pickedDet = false;
        for (let rPass = 0; rPass < 2 && !pickedDet; rPass++) {
          const detR = rPass === 0 ? 0.065 : 0.030;
          for (let k = 0; k < 8; k++) {
            const a = baseA + k * 0.785398;
            const wx = Math.max(-0.92, Math.min(0.92, nextX + Math.cos(a) * detR));
            const wy = Math.max(-0.79, Math.min(0.79, nextY + Math.sin(a) * detR));
            const h = this._geoGrid[this._geoIndex(wx, wy)];
            if (h >= 0.0 && h <= 0.45 && this._blockedMidpoints(nextX, nextY, wx, wy) === 0) {
              this.patrolX[i] = wx; this.patrolY[i] = wy; pickedDet = true; break;
            }
          }
        }
      }
      if (this.targetNode[i] < 0 && this.patrolX[i] > 50 && fac === 0 && cat === CAT_EXPLORER) {
        this._assignExplorerFrontier(i);
      }
      return;
    }
    // Archived Apex recall heads strictly to Core (bivouacs[0]); flip wallHand without resetting stuckTimer so emergencyFord (4.2s) can cross narrow barriers, and cleanly decompile if persistently trapped (>= 6.0s).
    if (fac === 0 && this._archiveRecall && this._archiveRecall[i] === 1) {
      if (this.stuckTimer[i] >= 6.0) {
        this.cargo[i] = 0;
        this.xpCarry[i] = 0;
        this.killProbe(i);
        return;
      }
      this.wallHand[i] = -(this.wallHand[i] || 1);
      this._goalF[i] = 0;
      return;
    }
    // Hauling home: only reset stuckTimer if _findBestHome switches to a DIFFERENT reachable depot!
    const prevHX = this._homeCacheX[i], prevHY = this._homeCacheY[i];
    this._findBestHome(i, fac, true);
    this._goalF[i] = 0;
    const switchedHome = (Math.abs(this._homeX - prevHX) > 0.015 || Math.abs(this._homeY - prevHY) > 0.015);
    if (switchedHome && !this.isAerial[i] && this._geoGrid && this._blockedMidpoints(nextX, nextY, this._homeX, this._homeY) === 0) {
      this.stuckTimer[i] = 0;
      return;
    }
    let droppedCache = false;
    const geoGrid = this._geoGrid;
    const sh = geoGrid ? geoGrid[this._geoIndex(nextX, nextY)] : 0.1;
    if (!this.isAerial[i] && sh >= 0.02 && sh <= 0.44) {
      if (fac === 0 && this.caches.length < 24 && (this.resources.common >= 8 || this.resources.uncommon >= 4)) {
        let tooClose = false;
        for (let c = 0; c < this.caches.length; c++) {
          const dcx = nextX - this.caches[c].x, dcy = nextY - this.caches[c].y;
          if (dcx * dcx + dcy * dcy < 0.001296) { tooClose = true; break; }
        }
        if (!tooClose && this._isDryLandPos(nextX, nextY, 0.02, 0.44)) {
          if (this.resources.common >= 8) this.resources.common -= 8; else this.resources.uncommon -= 4;
          this.caches.push({ x: nextX, y: nextY, stored: 0, cap: 120, faction: 0 });
          this.revealFog(nextX, nextY, 0.028);
          this._emitAudio('build_cache', nextX, nextY, 0.85, this.caches.length, 0.25);
          this.stuckTimer[i] = 0;
          droppedCache = true;
        }
      } else if (fac > 0 && rv && rv.alive && rv.caches && rv.caches.length < 8 && (rv.mass || 0) >= 8) {
        let tooClose = false;
        for (let rc = 0; rc < rv.caches.length; rc++) {
          const dcx = nextX - rv.caches[rc].x, dcy = nextY - rv.caches[rc].y;
          if (dcx * dcx + dcy * dcy < 0.001296) { tooClose = true; break; }
        }
        if (!tooClose && this._isDryLandPos(nextX, nextY, 0.02, 0.44)) {
          rv.mass -= 8;
          rv.caches.push({ x: nextX, y: nextY, stored: 0, cap: 120, faction: rv.id });
          this.stuckTimer[i] = 0;
          droppedCache = true;
        }
      }
    }
    if (!droppedCache && this.stuckTimer[i] >= 1.2) {
      if (fac === 0) {
        const tid = Math.min(4, this.cargoType[i]);
        if (this.cargoType[i] === CARGO_ENERGY) this.energy = Math.min(this.energyCap, this.energy + this.cargo[i] * 1.8);
        else if (this.cargoType[i] < 5) this.resources[GAME.resources[tid].id] += this.cargo[i] * 0.80;
      } else if (rv && rv.alive) {
        rv.mass = (rv.mass || 0) + this.cargo[i] * 0.80;
      }
      this.cargo[i] = 0;
      this.xpCarry[i] = 0;
      this.stuckTimer[i] = 0;
      this.avoidNode[i] = -1;
      this._goalF[i] = 0;
      this.wallHand[i] = -(this.wallHand[i] || 1);
      // Point probe into unobstructed dry land away from the ridge/shore
      if (!this.isAerial[i] && geoGrid) {
        const baseA = (i * 2.39996 + this.totalTime * 0.7);
        for (let k = 0; k < 8; k++) {
          const a = baseA + k * 0.785398;
          const wx = Math.max(-0.92, Math.min(0.92, nextX + Math.cos(a) * 0.055));
          const wy = Math.max(-0.79, Math.min(0.79, nextY + Math.sin(a) * 0.055));
          const h = geoGrid[this._geoIndex(wx, wy)];
          if (h >= 0.0 && h <= 0.45 && this._blockedMidpoints(nextX, nextY, wx, wy) === 0) {
            this.patrolX[i] = wx; this.patrolY[i] = wy; break;
          }
        }
      }
    }
  }

  _steerProbeMove(i, fac, cat, cgx, cgy, pGeoIdx, flags) {
    const f64 = this._f64;
    const dt = f64[0], dx = f64[1], dy = f64[2], baseSpeed = f64[4];
    const ridgeF = f64[5], ridgeNX = f64[6], ridgeNY = f64[7];
    const haulingHome = (flags & 1) !== 0;

    const px = this.px, py = this.py, vx = this.vx, vy = this.vy, alive = this.alive;
    const pxI = px[i], pyI = py[i];
    const cosLatS = SIM_COS_LAT[pGeoIdx >> 8];
    const xAspect = SIM_X_ASPECT * (cosLatS > 0.25 ? cosLatS : 0.25);
    const invXAspect = 1.0 / xAspect;
    const gDx = dx * xAspect;
    const gDist = Math.sqrt(gDx * gDx + dy * dy) || 1e-6;
    const dist = f64[3];

    let dirX = gDx / gDist, dirY = dy / gDist;
    if (ridgeF > 0.15) {
      const sign = (dirX * ridgeNX + dirY * ridgeNY) >= 0 ? 1 : -1;
      dirX = dirX * 0.72 + ridgeNX * sign * 0.28;
      dirY = dirY * 0.72 + ridgeNY * sign * 0.28;
    }

    const gW = this._gridW, gH = this._gridH;
    const gridHead = this._gridHead, gridNext = this._gridNext;
    const cell = cgy * gW + cgx;

    // O(1) Spatial-Grid Boids Flocking: lean 1-cell fast path in peaceful cells, 3x3 + intercept in contested cells
    let sepX = 0, sepY = 0, aliX = 0, aliY = 0, aliN = 0;
    let chargeX = 0, chargeY = 0;
    const isContested = this._gridContested[cell] === 1;
    if (!isContested) {
      let j = gridHead[cell];
      const maxBoids = this.activeCount > 1600 ? 3 : 5;
      let checked = 0;
      while (j !== -1 && checked < maxBoids) {
        if (j !== i && alive[j]) {
          checked++;
          const rx = (pxI - px[j]) * xAspect, ry = pyI - py[j];
          const d2 = rx * rx + ry * ry;
          if (d2 < 0.00026) {
            aliX += vx[j] * xAspect; aliY += vy[j]; aliN++;
            if (d2 > 1e-8 && d2 < 0.000030) {
              const d = Math.sqrt(d2);
              const f = (0.0055 - d) / d;
              sepX += rx * f;
              sepY += ry * f;
            }
          }
        }
        j = gridNext[j];
      }
    } else {
      let bestFoeD2 = (cat === CAT_SOLDIER ? 0.001936 : 0.000484);
      const faction = this.faction;
      let checked = 0;
      for (let oy = -1; oy <= 1 && checked < 10; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        const rowOff = ny * gW;
        for (let ox = -1; ox <= 1 && checked < 10; ox++) {
          const nx = (cgx + ox + gW) % gW;
          let j = gridHead[rowOff + nx];
          while (j !== -1 && checked < 10) {
            if (j !== i && alive[j]) {
              checked++;
              const rx = (pxI - px[j]) * xAspect, ry = pyI - py[j];
              const d2 = rx * rx + ry * ry;
              if (faction[j] === fac) {
                if (d2 < 0.00026) {
                  aliX += vx[j] * xAspect; aliY += vy[j]; aliN++;
                  if (d2 > 1e-8 && d2 < 0.000030) {
                    const d = Math.sqrt(d2);
                    const f = (0.0055 - d) / d;
                    sepX += rx * f; sepY += ry * f;
                  }
                }
              } else if (d2 < bestFoeD2) {
                bestFoeD2 = d2; chargeX = -rx; chargeY = -ry;
              }
            }
            j = gridNext[j];
          }
        }
      }
    }

    const inActiveMelee = chargeX !== 0 || chargeY !== 0;
    if (inActiveMelee) {
      const cl = Math.sqrt(chargeX * chargeX + chargeY * chargeY) || 1;
      dirX = dirX * 0.15 + (chargeX / cl) * 0.85;
      dirY = dirY * 0.15 + (chargeY / cl) * 0.85;
      this.action[i] = ACT_FIGHT;
      if (sepX !== 0 || sepY !== 0) {
        const sepScale = dist < 0.018 ? 6.0 : 14.0;
        let sxF = sepX * sepScale, syF = sepY * sepScale;
        const sLen = Math.sqrt(sxF * sxF + syF * syF);
        if (sLen > 0.32) { sxF *= 0.32 / sLen; syF *= 0.32 / sLen; }
        dirX += sxF;
        dirY += syF;
      }
    } else {
      const weaveAmp = dist < 0.018 ? 0.04 : 0.10;
      const wIdx = (((this.totalTime * 2.1 + i * 1.73) * SIM_RAD_TO_LUT) | 0) & 255;
      const weave = SIM_SIN_LUT[wIdx] * weaveAmp;
      const wx = dirX - dirY * weave;
      const wy = dirY + dirX * weave;
      dirX = wx; dirY = wy;
      if (aliN > 0) {
        const al2 = aliX * aliX + aliY * aliY;
        if (al2 > 1e-12) {
          const invAl = 0.14 / Math.sqrt(al2);
          aliX *= invAl; aliY *= invAl;
        } else { aliX = 0; aliY = 0; }
      }
      const sepScale = dist < 0.018 ? 6.0 : 16.0;
      let sxF = sepX * sepScale, syF = sepY * sepScale;
      const sLen = Math.sqrt(sxF * sxF + syF * syF);
      if (sLen > 0.36) { sxF *= 0.36 / sLen; syF *= 0.36 / sLen; }
      let bx = aliX + sxF, by = aliY + syF;
      const bLen = Math.sqrt(bx * bx + by * by);
      if (bLen > 0.40) { bx *= 0.40 / bLen; by *= 0.40 / bLen; }
      dirX += bx;
      dirY += by;
      this._boidX[i] = bx;
      this._boidY[i] = by;
    }
    const norm = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    dirX /= norm; dirY /= norm;

    const chargeMult = inActiveMelee ? 1.28 : 1.0;
    const st = this.stuckTimer[i];
    const emergencyFord = haulingHome && st >= 4.2;
    const spd = baseSpeed * chargeMult * (emergencyFord ? 0.55 : 1.0);
    const step = (gDist + 0.004) < (spd * dt) ? (gDist + 0.004) : (spd * dt);
    let wDirX = dirX * invXAspect;
    let wDirY = dirY;
    let nextX = pxI + wDirX * step; if (nextX < -0.95) nextX = -0.95; else if (nextX > 0.95) nextX = 0.95;
    let nextY = pyI + wDirY * step; if (nextY < -0.85) nextY = -0.85; else if (nextY > 0.85) nextY = 0.85;

    // Fast inline dry-land pass check (~97% of steps pass immediately; cold wall/bridge handler handles the ~3%!)
    const geoGrid = this._geoGrid;
    if (!this.isAerial[i] && geoGrid) {
      let gx = ((nextX + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
      let gy = ((nextY + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
      const nIdxGeo = (gy << 8) + gx;
      const ngh = geoGrid[nIdxGeo];
      const bridgeDepth = (fac === 0 && this.mods.bridgeSpan) ? -0.20 : -0.14;
      const minPassH = this.chainPrev[i] >= 0 ? bridgeDepth : (emergencyFord ? -0.09 : -0.05);
      const maxPassH = emergencyFord ? 0.52 : 0.48;
      if (ngh < minPassH || ngh > maxPassH) {
        const wNorm = Math.sqrt(wDirX * wDirX + wDirY * wDirY) || 1;
        f64[1] = wDirX / wNorm; f64[2] = wDirY / wNorm; f64[3] = step * wNorm;
        f64[4] = nextX; f64[5] = nextY; f64[6] = minPassH; f64[7] = maxPassH; f64[9] = bridgeDepth;
        this._resolveWallOrBridge(i, fac, cat, nIdxGeo, pGeoIdx, cgx, cgy);
        wDirX = f64[1] * wNorm; wDirY = f64[2] * wNorm; nextX = f64[4]; nextY = f64[5];
      }
    }

    const vxi = wDirX * baseSpeed * chargeMult;
    vx[i] = vxi;
    vy[i] = wDirY * baseSpeed * chargeMult;
    px[i] = nextX;
    py[i] = nextY;
    const aCl = vxi * xAspect * 8.5;
    this.ang[i] = aCl < -0.12 ? -0.12 : (aCl > 0.12 ? 0.12 : aCl);

    if (!inActiveMelee) {
      const sca = this.stuckCheckAge[i] + dt;
      if (sca >= 0.6) {
        const mdx = (nextX - this.prevCheckX[i]) * xAspect, mdy = nextY - this.prevCheckY[i];
        const minMove = baseSpeed * sca * 0.35;
        const mm = minMove > 0.0020 ? minMove : 0.0020;
        let nst;
        if (mdx * mdx + mdy * mdy < mm * mm) nst = this.stuckTimer[i] + sca;
        else { nst = this.stuckTimer[i] - sca * 1.5; if (nst < 0) nst = 0; }
        this.stuckTimer[i] = nst;
        this.prevCheckX[i] = nextX;
        this.prevCheckY[i] = nextY;
        this.stuckCheckAge[i] = 0;
        if (nst >= 1.2) {
          f64[10] = nextX; f64[11] = nextY;
          this._recoverStuckProbe(i, fac, cat, flags);
        }
      } else {
        this.stuckCheckAge[i] = sca;
        if (this.stuckTimer[i] >= 1.2) {
          f64[10] = nextX; f64[11] = nextY;
          this._recoverStuckProbe(i, fac, cat, flags);
        }
      }
    } else {
      this.stuckTimer[i] = 0;
      this.prevCheckX[i] = nextX;
      this.prevCheckY[i] = nextY;
    }
  }

  _deliverProbeCargo(i, fac, cat, dir, prio, sp, rv, rvDir, rvSp, homeX, homeY, homeCache) {
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.ang[i] *= 0.85;
    this.stuckTimer[i] = 0;
    this.avoidNode[i] = -1;
    this.prevCheckX[i] = this.px[i];
    this.prevCheckY[i] = this.py[i];
    if (fac === 0 && this._archiveRecall && this._archiveRecall[i] === 1) {
      // R12 / M6: Apex Archive recall arrived at Core — decompile probe cleanly without Black-Box drop
      this.cargo[i] = 0;
      this.xpCarry[i] = 0;
      this.killProbe(i);
      return;
    }
    if (fac === 0) {
      const srcNode = this.targetNode[i] >= 0 ? this.nodes[this.targetNode[i]] : null;
      const srcVent = this.targetVent[i] >= 0 ? this.vents[this.targetVent[i]] : null;
      const sx = srcVent ? srcVent.x : (srcNode ? srcNode.x : null);
      const sy = srcVent ? srcVent.y : (srcNode ? srcNode.y : null);
      if (sx !== null) {
        let existing = null;
        for (let tr = 0; tr < this.trails.length; tr++) {
          const seg = this.trails[tr];
          if (((seg.x1 - sx) * (seg.x1 - sx) + (seg.y1 - sy) * (seg.y1 - sy)) < 0.000225 &&
              ((seg.x2 - homeX) * (seg.x2 - homeX) + (seg.y2 - homeY) * (seg.y2 - homeY)) < 0.0004) {
            existing = seg; break;
          }
        }
        if (existing) existing.strength = Math.min(1.0, existing.strength + 0.28);
        else if (this.trails.length < 48) {
          this.trails.push({ x1: sx, y1: sy, x2: homeX, y2: homeY, strength: 0.45, kind: srcVent ? 'energy' : 'mineral' });
        }
      }
      if (cat === CAT_EXPLORER && srcNode && srcNode.tier >= 1 && !this.quorumBeacon) {
        this.quorumBeacon = { x: homeX, y: homeY, targetNode: srcNode.id, timer: 4.5, aligned: 0 };
        this.fxRipples.push({ x: homeX, y: homeY, r: 0.002, maxR: 0.026, color: '#7dd3fc', ttl: 1.4, maxTtl: 1.4 });
      }
      if (this.cargoType[i] === CARGO_SALVAGE) {
        const salvageMult = (dir.salvageMult + this.mods.salvageBonus) * this.mods.haulMult * (sp.nomadic ? 1.25 : 1.0);
        const uncGain = this.cargo[i] * 0.65 * salvageMult;
        const rarGain = this.cargo[i] * 0.35 * salvageMult;
        this.resources.uncommon += uncGain;
        this.resources.rare += rarGain;
        this.discoveredResources.uncommon = true;
        this.discoveredResources.rare = true;
        this.schemaXp += this.cargo[i] * 0.45 * dir.schemaMult * this.mods.xpGainMult * (sp.parasite ? 1.35 : 1.0);
        if (this.mods.wreckSpawnsSoldier) {
          const sIdx = this.spawnProbe(homeX + 0.004, homeY + 0.002, CAT_SOLDIER, 2, 0, OUT_NORMAL);
          if (sIdx >= 0) this._pickNeedTarget(sIdx, 0, CAT_SOLDIER, homeX, homeY);
        }
        this._emitAudio('salvage', homeX, homeY, 0.85, 0, 0.20);
        this.logEvent(`ENEMY WRECK RECYCLED · +${Math.round(uncGain)} UNC +${Math.round(rarGain)} RAR`);
      } else if (this.cargoType[i] === CARGO_ENERGY) {
        const eMult = dir.id === 'consolidation' ? 1.30 : 1.0;
        const eGain = this.cargo[i] * 2.6 * this.mods.haulMult * eMult;
        this.energy = Math.min(this.energyCap, this.energy + eGain);
        this.schemaXp += (this.xpCarry[i] + eGain * 0.08) * prio.schemaXpMult * dir.schemaMult * this.mods.xpGainMult;
      } else {
        const tierIdx = Math.min(4, this.cargoType[i]);
        const resId = GAME.resources[tierIdx].id;
        const gain = this.cargo[i] * this.mods.haulMult * sp.harvestMult * (this.activeGambits.decapitation > 0 ? 0.65 : 1.0);
        this.resources[resId] += gain;
        this.discoveredResources[resId] = true;
        this.windowTelemetry.harvested += gain;
        if (homeCache) {
          homeCache.stored = Math.min(homeCache.cap || 120, (homeCache.stored || 0) + gain);
          if (this.mods.quarantineSmelt) {
            const smeltBonus = gain * 0.18;
            this.resources.uncommon += smeltBonus * 0.65;
            this.resources.rare += smeltBonus * 0.35;
            this.discoveredResources.uncommon = true;
            this.discoveredResources.rare = true;
          }
        }
        if (dir.id === 'collection') {
          this.resources.common += gain * 0.15;
          if (tierIdx >= 1) this.resources.uncommon += gain * 0.10;
        }
        if (tierIdx === 1 && this.energyCap < 180) this.energyCap = Math.min(180, this.energyCap + gain * 0.35);
        this.schemaXp += (this.xpCarry[i] + gain * 0.18) * prio.schemaXpMult * dir.schemaMult * this.mods.xpGainMult * this.mods.xpRelayMult * (sp.parasite ? 1.35 : 1.0);
      }
    } else if (fac > 0 && fac < 255 && rv && rv.alive) {
      const rvGain = this.cargo[i] * (rv.mods?.haulMult || 1.0) * (rvSp?.harvestMult || 1.0) * (rvDir?.id === 'collection' ? 1.15 : 1.0);
      rv.mass = (rv.mass || 0) + rvGain;
      if (homeCache) homeCache.stored = Math.min(homeCache.cap || 120, (homeCache.stored || 0) + rvGain);
    }
    this.cargo[i] = 0;
    this.xpCarry[i] = 0;
    this._goalF[i] = 0;
    this._pickNeedTarget(i, fac, cat, homeX, homeY);
  }

  _resolveProbeCombat(i, fac, cat, tier, cgx, cgy) {
    const dt = this._f64[0];
    const rv = (fac > 0 && fac < 255) ? this.rivals[fac - 1] : null;
    const gW = this._gridW, gH = this._gridH;
    const gridHead = this._gridHead, gridNext = this._gridNext, gridMask = this._gridMask;
    const myBit = fac === 255 ? (1 << 30) : (1 << (fac & 31));
    const isRareRanged = cat === CAT_SOLDIER && ((tier >= 3 && this.outcome[i] >= OUT_INSIGHT) || (tier >= 2 && (i % 19 === 0)));
    const er2 = isRareRanged ? 0.003136 : 0.000225;
    const px = this.px, py = this.py;
    const pxI = px[i], pyI = py[i];
    const geoGrid = this._geoGrid, geoChoke = this._geoChoke;

    for (let oy = -1; oy <= 1; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      const rowOff = ny * gW;
      for (let ox = -1; ox <= 1; ox++) {
        const nx = ((cgx + ox) % gW + gW) % gW;
        const nCell = rowOff + nx;
        // O(1) 1-instruction skip when NO other faction occupies this cell!
        if ((gridMask[nCell] & ~myBit) === 0) continue;
        let j = gridHead[nCell];
        let cellChecks = 0;
        while (j !== -1 && cellChecks < 32) {
          if (j !== i && this.alive[j] && this.faction[j] !== fac) {
            cellChecks++;
            const dxF = px[j] - pxI, dyF = py[j] - pyI;
            const d2 = dxF * dxF + dyF * dyF;
            if (d2 < er2) {
              this.action[i] = ACT_FIGHT;
              this.action[j] = ACT_FIGHT;
              const isMelee = d2 < 0.000256;
              const midX = (pxI + px[j]) * 0.5;
              const midY = (pyI + py[j]) * 0.5;
              const fJ = this.faction[j];
              const visibleClash = fac === 0 || fJ === 0 || this.isLiveVisible(midX, midY);

              if (isMelee) {
                const dLen = Math.max(0.0008, Math.sqrt(d2));
                const rxJ = Math.max(-0.95, Math.min(0.95, px[j] + (dxF / dLen) * 0.0014));
                const ryJ = Math.max(-0.85, Math.min(0.85, py[j] + (dyF / dLen) * 0.0014));
                if (this.isAerial[j] || !geoGrid) {
                  px[j] = rxJ; py[j] = ryJ;
                } else {
                  const minJH = this.chainPrev[j] >= 0 ? (fJ === 0 && this.mods.bridgeSpan ? -0.20 : -0.14) : -0.05;
                  const rh = geoGrid[this._geoIndex(rxJ, ryJ)];
                  if (rh >= minJH && rh <= 0.48) { px[j] = rxJ; py[j] = ryJ; }
                }
                if (visibleClash) {
                  if (this.fxBursts && this.fxBursts.length < 48 && this.rng.combat() < 0.32) {
                    this.fxBursts.push({ x: midX, y: midY, color: fac === 0 ? '#7dd3fc' : '#fb7185', ttl: 0.22, maxTtl: 0.22 });
                  }
                  this._emitAudio('melee_clash', midX, midY, cat === CAT_SOLDIER ? 0.9 : 0.6, tier, 0.12);
                }
              } else if (isRareRanged && visibleClash) {
                if (this.fxShots && this.fxShots.length < 18 && this.rng.combat() < 0.28) {
                  this.fxShots.push({ x1: pxI, y1: pyI, x2: px[j], y2: py[j], color: fac === 0 ? '#93c5fd' : '#fb7185', ttl: 0.14, maxTtl: 0.14 });
                }
                this._emitAudio('ranged_shot', pxI, pyI, 0.85, tier, 0.14);
              }
              if (visibleClash && this.conflicts && this.conflicts.length < 18 && this.rng.combat() < 0.06) {
                this.conflicts.push({ x: midX, y: midY, facA: fac, facB: fJ, colA: '#8ab5db', colB: '#d96b6b', ttl: 2.2 });
                if (fac === 0 || fJ === 0) {
                  this._pushLimbAlert(midX, midY, '#d96b6b', 'Border skirmish', 'skirmish', 6.5);
                }
              }

              const inChoke = geoChoke ? geoChoke[this._geoIndex(midX, midY)] === 1 : false;
              let myFrontMult = 1.0, foeFrontMult = 1.0;
              if (inChoke && isMelee) {
                const cCell = cgy * gW + cgx;
                const myFrontArr = fac === 0 ? this._chokeFrontP : this._chokeFrontE;
                const foeFrontArr = fJ === 0 ? this._chokeFrontP : this._chokeFrontE;
                if (myFrontArr[cCell] >= 3) myFrontMult = 0.15; else myFrontArr[cCell]++;
                if (foeFrontArr[cCell] >= 3) foeFrontMult = 0.15; else foeFrontArr[cCell]++;
              }

              const myCM = (fac === 0 ? this._playerCombatMult * (cat === CAT_SOLDIER ? (this.mods.soldierCombatMult || 1.0) : 1.0) : (fac > 0 && fac < 255 ? (this._rivalCombatMults[fac - 1] || 1.0) : 1.0));
              const foeCM = (fJ === 0 ? this._playerCombatMult * (this.cat[j] === CAT_SOLDIER ? (this.mods.soldierCombatMult || 1.0) : 1.0) : (fJ > 0 && fJ < 255 ? (this._rivalCombatMults[fJ - 1] || 1.0) : 1.0));
              // E7 Stalemate escalation: +10% combat attrition per sustained contested window on active node
              let stalemateMult = 1.0;
              const tnC = this.targetNode[i] >= 0 ? this.targetNode[i] : this.targetNode[j];
              if (tnC >= 0 && this.nodes[tnC]) {
                const ndC = this.nodes[tnC];
                ndC.contested = true;
                if (ndC.contestedWindows > 0) stalemateMult = 1.0 + Math.min(1.0, ndC.contestedWindows * 0.10);
              }
              let myDmg = (cat === CAT_SOLDIER ? 22 : 9) * myCM * (1 + (tier - 1) * 0.28) * myFrontMult * stalemateMult * dt;
              let foeDmg = (this.cat[j] === CAT_SOLDIER ? 16 : 7) * foeCM * (1 + (this.tier[j] - 1) * 0.28) * foeFrontMult * stalemateMult * dt;

              if (inChoke) {
                if (fac === 0 && cat === CAT_SOLDIER && this.mods.chokeBonus > 0) {
                  myDmg *= (1 + this.mods.chokeBonus);
                  foeDmg *= 0.65;
                } else if (fac > 0 && fac < 255 && cat === CAT_SOLDIER && (rv?.mods?.chokeBonus || 0) > 0) {
                  myDmg *= (1 + rv.mods.chokeBonus);
                  foeDmg *= 0.65;
                }
                if (fJ === 0 && this.cat[j] === CAT_SOLDIER && this.mods.chokeBonus > 0) {
                  foeDmg *= (1 + this.mods.chokeBonus);
                  myDmg *= 0.65;
                } else if (fJ > 0 && fJ < 255 && this.cat[j] === CAT_SOLDIER) {
                  const rvJ = this.rivals[fJ - 1];
                  if (rvJ && (rvJ.mods?.chokeBonus || 0) > 0) {
                    foeDmg *= (1 + rvJ.mods.chokeBonus);
                    myDmg *= 0.65;
                  }
                }
              }

              if (this.mods.thermalBall) {
                if (fac === 0 && (fJ === 255 || this.tier[j] >= 3) && this._hasThermalBallSwarm(j, i)) {
                  myDmg *= 1.60;
                  if (this.fxBursts && this.fxBursts.length < 48 && this.rng.combat() < 0.16) {
                    this.fxBursts.push({ x: px[j], y: py[j], color: '#f59e0b', ttl: 0.24, maxTtl: 0.24 });
                  }
                } else if (fJ === 0 && (fac === 255 || tier >= 3) && this._hasThermalBallSwarm(i, j)) {
                  foeDmg *= 1.60;
                }
              }

              this.hp[j] -= myDmg;
              this.hp[i] -= foeDmg;
              if (this.hp[j] <= 0) this.killProbe(j);
              if (this.hp[i] <= 0) this.killProbe(i);
              return;
            }
          }
          j = gridNext[j];
        }
      }
    }
  }

  _tryBuildStructure(i, fac, cat, pGeoIdx, rv, rvSp) {
    const pxI = this.px[i], pyI = this.py[i];
    const sh = this._geoGrid ? this._geoGrid[pGeoIdx] : 0.1;
    if (sh < 0.02 || sh > 0.44) return;

    if (fac === 0) {
      let minBivD2 = 99;
      for (let b = 0; b < this.bivouacs.length; b++) {
        const dbx = pxI - this.bivouacs[b].x, dby = pyI - this.bivouacs[b].y;
        const d2 = dbx * dbx + dby * dby;
        if (d2 < minBivD2) minBivD2 = d2;
      }
      if (minBivD2 > 0.011025 && this.bivouacs.length < 14 && this.resources.common >= 42 && this.resources.uncommon >= 10 && this.resources.rare >= 6
          && (cat === CAT_ARCHITECT || cat === CAT_EXPLORER || cat === CAT_LOGISTIC)) {
        if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
        this.resources.common -= 42;
        this.resources.uncommon -= 10;
        this.resources.rare -= 6;
        this.bivouacs.push({ x: pxI, y: pyI, hp: 100, kind: 'relay' });
        this.revealFog(pxI, pyI, 0.044);
        this._buildStructCd = 9.0;
        this._pushFloater(pxI, pyI, '+ Forward Relay', '#38d9c0');
        this._emitAudio('build_relay', pxI, pyI, 1.0, this.bivouacs.length, 0.25);
        this.logEvent('Forward Relay Pylon constructed in outer sector', pxI, pyI);
      } else if (minBivD2 > 0.0009 && this.caches.length < 24 && (this.resources.common >= 8 || this.resources.uncommon >= 4)
          && (this.action[i] === ACT_HARVEST || this.action[i] === ACT_HAUL)) {
        for (let c = 0; c < this.caches.length; c++) {
          const dcx = pxI - this.caches[c].x, dcy = pyI - this.caches[c].y;
          if (dcx * dcx + dcy * dcy < 0.001296) return;
        }
        if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
        if (this.resources.common >= 8) this.resources.common -= 8;
        else this.resources.uncommon -= 4;
        this.caches.push({ x: pxI, y: pyI, stored: 0, cap: 120, faction: 0 });
        this.revealFog(pxI, pyI, 0.028);
        this._buildStructCd = this.mods.bridgeSpan ? 3.0 : 5.0;
        this._pushFloater(pxI, pyI, '+ Resource Cache', '#d8a657');
        this._emitAudio('build_cache', pxI, pyI, 0.85, this.caches.length, 0.25);
        this.logEvent('Field Resource Cache constructed beside active vein', pxI, pyI);
      }
      return;
    }

    // Equal-parity Rival Forward Relays & Field Caches (check all cheap gates BEFORE _isDryLandPos!)
    if (!rv || !rv.alive) return;
    if (!rv.relays) rv.relays = [];
    if (!rv.caches) rv.caches = [];
    const wantRelay = rv.relays.length < 5 && (rv.mass || 0) >= 28 && rv.probes >= 18 + rv.relays.length * 24
      && (cat === CAT_ARCHITECT || cat === CAT_LOGISTIC || cat === CAT_EXPLORER);
    const wantCache = rv.caches.length < 8 && (rv.mass || 0) >= 8
      && (cat === CAT_ARCHITECT || cat === CAT_LOGISTIC || this.action[i] === ACT_HARVEST || this.action[i] === ACT_HAUL);
    if (!wantRelay && !wantCache) return;

    let minRelD2 = (pxI - rv.x) * (pxI - rv.x) + (pyI - rv.y) * (pyI - rv.y);
    for (let rb = 0; rb < rv.relays.length; rb++) {
      const dxR = pxI - rv.relays[rb].x, dyR = pyI - rv.relays[rb].y;
      const d2 = dxR * dxR + dyR * dyR;
      if (d2 < minRelD2) minRelD2 = d2;
    }
    if (wantRelay && minRelD2 > 0.009025) {
      if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
      rv.mass -= 28;
      rv.relays.push({ x: pxI, y: pyI });
      rv.buildStructCd = 9.0;
      if (this.isLiveVisible(pxI, pyI)) {
        this._pushFloater(pxI, pyI, '+ Rival Relay', rvSp?.rivalColor || '#d96b6b');
      }
    } else if (wantCache && minRelD2 > 0.000576) {
      for (let rc = 0; rc < rv.caches.length; rc++) {
        const dxC = pxI - rv.caches[rc].x, dyC = pyI - rv.caches[rc].y;
        if (dxC * dxC + dyC * dyC < 0.001296) return;
      }
      if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
      rv.mass -= 8;
      rv.caches.push({ x: pxI, y: pyI, stored: 0, cap: 120, faction: rv.id });
      rv.buildStructCd = 5.0;
      if (this.isLiveVisible(pxI, pyI)) {
        this._pushFloater(pxI, pyI, '+ Rival Cache', rvSp?.rivalColor || '#d96b6b');
      }
    }
  }

  _canAffordRepTier(tIdx, isDirector = false) {
    const table = GAME.repCostByTier;
    const cost = table[Math.min(4, Math.max(0, isDirector ? Math.max(tIdx, 4) : tIdx))];
    if (!cost) return false;
    if (cost.common && this.resources.common < cost.common) return false;
    if (cost.uncommon && this.resources.uncommon < cost.uncommon) return false;
    if (cost.rare && this.resources.rare < cost.rare) return false;
    if (cost.exotic && this.resources.exotic < cost.exotic) return false;
    if (cost.nevenite && this.resources.nevenite < cost.nevenite) return false;
    return true;
  }

  _spendRepTier(tIdx, isDirector = false) {
    const table = GAME.repCostByTier;
    const cost = table[Math.min(4, Math.max(0, isDirector ? Math.max(tIdx, 4) : tIdx))];
    if (!cost) return;
    if (cost.common) this.resources.common -= cost.common;
    if (cost.uncommon) this.resources.uncommon -= cost.uncommon;
    if (cost.rare) this.resources.rare -= cost.rare;
    if (cost.exotic) this.resources.exotic -= cost.exotic;
    if (cost.nevenite) this.resources.nevenite -= cost.nevenite;
  }

  _tickPlayerReplication(i, dt, cat, tier, nearDir, senescence, dir, risk, prio, autonomyBoost) {
    if (this._archiveRecall && this._archiveRecall[i] === 1) return;
    const repSpeed = this.mods.repMult * (nearDir ? 1.28 : 1.0) * (this.activeGambits.overclock_rep > 0 ? 2.2 : 1.0) * (this.energyBrownout ? 0.50 : 1.0);
    const geoGrid = this._geoGrid;
    if (this.repChannel[i] > 0) {
      this.repChannel[i] += dt * Math.max(0.6, repSpeed);
    } else {
      if (this.repTimer[i] > 0) this.repTimer[i] -= dt * repSpeed;
      // Pick highest affordable replication tier <= parent tier (gracefully drops to MK-I if higher tier alloys scarce, never deadlocks!)
      const canCloneDirector = cat === CAT_DIRECTOR && (this._catCounts[CAT_DIRECTOR] || 0) < 8 && this._canAffordRepTier(4, true);
      let affordTier = 0;
      if (canCloneDirector) {
        affordTier = Math.min(5, tier);
      } else {
        for (let tCand = Math.min(5, tier); tCand >= 1; tCand--) {
          if (this._canAffordRepTier(tCand - 1, false)) {
            affordTier = tCand;
            break;
          }
        }
      }
      const onWorkSite = this.action[i] === ACT_HARVEST || this.action[i] === ACT_SIPHON;
      if (this.repTimer[i] <= 0 && affordTier >= 1 && (onWorkSite || this.playerProbeCount < 40 || this.repTimer[i] <= -8.0)) {
        const spentDirector = canCloneDirector;
        this._spendRepTier(affordTier - 1, spentDirector);
        this.repChannel[i] = 0.01;
        this.action[i] = ACT_REPLICATE;

        const sideAng = (i * 1.9 + this.totalTime * 0.7);
        let rcx = Math.max(-0.94, Math.min(0.94, this.px[i] + Math.cos(sideAng) * 0.0034));
        let rcy = Math.max(-0.84, Math.min(0.84, this.py[i] + Math.sin(sideAng) * 0.0022));
        if (!this.isAerial[i] && geoGrid) {
          const ch = geoGrid[this._geoIndex(rcx, rcy)];
          if (ch < -0.05 || ch > 0.48) { rcx = this.px[i]; rcy = this.py[i]; }
        }
        this.repChildX[i] = rcx;
        this.repChildY[i] = rcy;

        const fidelity = Math.max(0.03, this.getFidelityFor(tier, cat, nearDir) - senescence * 0.38);
        const stormBoost = this.weather.solarStormTimer > 0 ? 1.85 : 1.0;
        const improvChance = 0.14 * risk.improvMod * prio.emergenceMod * dir.improvMult * autonomyBoost * stormBoost * this.config.volatility;
        const roll = this.rng.improv();
        let pOut = OUT_NORMAL, pCat = spentDirector ? CAT_DIRECTOR : (cat === CAT_DIRECTOR ? CAT_COLLECTOR : cat), pTier = affordTier, dur = 2.5;

        if (roll > fidelity) {
          const aberrChance = (0.35 + this.mods.aberrRisk + this._bpAnom + senescence * 0.45) * risk.aberrMod * (this.activeGambits.unfiltered_mut > 0 ? 2.2 : 1.0);
          if (this.playerProbeCount >= 6 && this.rng.improv() < aberrChance) {
            pOut = OUT_ABERRATION; dur = 2.1;
          } else {
            pOut = OUT_ANOMALY; dur = 2.9;
          }
        } else {
          const catCounts = this._catCounts;
          const totP = Math.max(1, this.playerProbeCount);
          const tCol = dir.id === 'collection' ? 0.40 : 0.34;
          const tExp = dir.id === 'expansion' ? 0.22 : 0.14;
          const tLog = dir.id === 'consolidation' ? 0.22 : 0.16;
          const tSol = dir.id === 'aggression' ? 0.34 : (this.windowNum >= 2 ? 0.24 : 0.18);
          if (!spentDirector && this.playerProbeCount === 2) {
            pCat = CAT_EXPLORER;
          } else if (!spentDirector && this.playerProbeCount === 4 && catCounts[CAT_SOLDIER] === 0) {
            pCat = CAT_SOLDIER;
          } else if (!spentDirector && (this.rng.improv() < 0.72 || pCat === CAT_DIRECTOR || (pCat === CAT_LOGISTIC && catCounts[CAT_LOGISTIC] / totP > 0.22))) {
            const invTot = 1 / totP;
            let bestDef = tCol - catCounts[0] * invTot, pickCat = 0;
            let d = tExp - catCounts[1] * invTot; if (d > bestDef) { bestDef = d; pickCat = 1; }
            d = tLog - catCounts[2] * invTot; if (d > bestDef) { bestDef = d; pickCat = 2; }
            d = tSol - catCounts[3] * invTot; if (d > bestDef) { bestDef = d; pickCat = 3; }
            d = 0.10 - catCounts[4] * invTot; if (d > bestDef) { pickCat = 4; }
            pCat = pickCat;
          }
          // Conditional Volatile Overdrive bonus applies ONLY when volatileBuffer holds an unarchived discovery (M4)
          const condVolRev = this.volatileBuffer.length > 0 ? (this.mods.volatileRevBonus || 0) : 0;
          const revMult = (1 + this.mods.revBonus + condVolRev) * (this.activeGambits.unfiltered_mut > 0 ? 3.5 : 1.0);
          const apexUnlocked = this.windowNum >= 2 || (this.totalTime >= 65 && this.playerProbeCount >= 40) || this.activeGambits.unfiltered_mut > 0;
          if (apexUnlocked && this.rng.improv() < improvChance * 0.038 * revMult) {
            pOut = OUT_REVELATION;
            pTier = Math.min(5, affordTier + 2);
            if (catCounts[CAT_DIRECTOR] < 5 && this.rng.improv() < 0.25) pCat = CAT_DIRECTOR;
            dur = 3.6;
          } else if (this.rng.improv() < improvChance) {
            pOut = OUT_INSIGHT;
            if (this.rng.improv() < GAME.specTiers[affordTier - 1].promotionChance * 1.5 && this._canAffordRepTier(Math.min(4, affordTier), false)) {
              pTier = Math.min(5, affordTier + 1);
            }
            dur = 2.0;
          } else {
            if (this.rng.improv() < GAME.specTiers[affordTier - 1].promotionChance && this._canAffordRepTier(Math.min(4, affordTier), false)) {
              pTier = Math.min(5, affordTier + 1);
            }
            dur = 2.5;
          }
        }
        this.repPendingOut[i] = pOut;
        this.repPendingCat[i] = pCat;
        this.repPendingTier[i] = pTier;
        this.repDuration[i] = dur * (this.mods.twinBud ? 1.30 : 1.0);
        this._emitAudio('rep_start', this.px[i], this.py[i], 0.6 + pTier * 0.08, pOut, 0.22);
      }
    }

    if (this.repChannel[i] >= this.repDuration[i] && this.repDuration[i] > 0) {
      this.repChannel[i] = 0;
      this.repTimer[i] = 12.5 + this.rng.improv() * 6.5;
      this.windowTelemetry.replications++;

      const cx = this.repChildX[i], cy = this.repChildY[i];
      const pOut = this.repPendingOut[i];
      const pCat = this.repPendingCat[i];
      const pTier = this.repPendingTier[i];
      let spawnedIdx = -1;
      let twinIdx = -1;

      if (pOut === OUT_ABERRATION) {
        this.windowTelemetry.aberrations++;
        spawnedIdx = this.spawnProbe(cx, cy, pCat, pTier, 255, OUT_ABERRATION, i);
        this._emitAudio('aberration', cx, cy, 0.9, pTier, 0.30);
        this.logEvent(`ABERRATION FRACTURE (${GAME.categories[pCat].short} MK-${pTier})`);
        if ((tier >= 4 || cat === CAT_DIRECTOR) && !this.mods.fidelityAnchor) this.killProbe(i);
      } else if (pOut === OUT_ANOMALY) {
        this.windowTelemetry.anomalies++;
        if ((tier >= 4 || cat === CAT_DIRECTOR) && !this.mods.fidelityAnchor) {
          this.logEvent(`REPLICATION COLLAPSE · UNSUPPORTED ${GAME.categories[cat].short} MK-${tier} LOST`);
          this.killProbe(i);
        } else {
          spawnedIdx = this.spawnProbe(cx, cy, pCat, pTier, 0, OUT_ANOMALY, i);
          if (spawnedIdx >= 0) this._emitAudio('rep_complete', cx, cy, pTier / 5, pOut, 0.18);
        }
      } else if (pOut === OUT_REVELATION) {
        this.windowTelemetry.revelations++;
        this.volatileBuffer.push(this._createBlueprint(pTier, pCat, 'REVELATION'));
        spawnedIdx = this.spawnProbe(cx, cy, pCat, pTier, 0, OUT_REVELATION, i);
        if (this.fxPillars) this.fxPillars.push({ x: cx, y: cy, color: '#f5be41', ttl: 3.2, maxTtl: 3.2 });
        this._emitAudio('revelation', cx, cy, 1.0, pTier, 0.40);
        this._pushLimbAlert(cx, cy, '#d8a657', `Apex ${GAME.categories[pCat].short} MK-${pTier}`, 'apex', 11.0);
        if (dir.id === 'improvisation') {
          this.energy = Math.min(this.energyCap, this.energy + 12);
          this.appliedXp += 18;
        }
        if (!this.firstMiracleSeen && spawnedIdx >= 0) {
          this.firstMiracleSeen = true;
          const promptData = { probeIdx: spawnedIdx, x: cx, y: cy, tier: pTier, cat: pCat };
          if (this.collapsePrompt || this.miraclePrompt) {
            this._deferredMiraclePrompt = promptData;
          } else {
            this.miraclePrompt = promptData;
            this._emitAudio('apex', cx, cy, 1.0, pTier, 0);
            this.logEvent(`Apex ${GAME.categories[pCat].name} (MK-${pTier}) emerged`, cx, cy);
          }
        } else if (spawnedIdx >= 0) {
          // R12 / M6: Subsequent Revelations automatically follow the active Doctrine Priority (Archive / Autonomy / Field)
          const autoChoice = this.priorityIdx === 0 ? 'archive' : (this.priorityIdx === 2 ? 'field' : 'autonomy');
          this._applyApexDisposition(autoChoice, spawnedIdx, pTier, pCat, cx, cy, false);
          if (pTier >= 4) this._emitAudio('apex', cx, cy, 1.0, pTier, 0);
        }
      } else if (pOut === OUT_INSIGHT) {
        this.windowTelemetry.insights++;
        this.volatileBuffer.push(this._createBlueprint(pTier, pCat, 'INSIGHT'));
        spawnedIdx = this.spawnProbe(cx, cy, pCat, pTier, 0, OUT_INSIGHT, i);
        this._emitAudio('insight', cx, cy, pTier / 5, pCat, 0.35);
        if (dir.id === 'improvisation') {
          this.energy = Math.min(this.energyCap, this.energy + 6);
          this.appliedXp += 10;
        }
      } else {
        spawnedIdx = this.spawnProbe(cx, cy, pCat, pTier, 0, OUT_NORMAL, i);
        if (spawnedIdx >= 0) this._emitAudio('rep_complete', cx, cy, pTier / 5, pOut, 0.18);
      }

      if (this.mods.twinBud && spawnedIdx >= 0 && this.faction[spawnedIdx] === 0 && pOut !== OUT_ANOMALY && pOut !== OUT_ABERRATION) {
        let tx2 = Math.max(-0.94, Math.min(0.94, cx + 0.0028));
        let ty2 = Math.max(-0.84, Math.min(0.84, cy - 0.0018));
        if (geoGrid && (geoGrid[this._geoIndex(tx2, ty2)] < -0.05 || geoGrid[this._geoIndex(tx2, ty2)] > 0.48)) {
          tx2 = cx; ty2 = cy;
        }
        twinIdx = this.spawnProbe(tx2, ty2, pCat, pTier, 0, OUT_NORMAL, i);
      }

      if (spawnedIdx >= 0 && this.alive[spawnedIdx] && this.faction[spawnedIdx] === 0 && !this._archiveRecall[spawnedIdx]) {
        this._findBestHome(spawnedIdx, 0, false);
        this._pickNeedTarget(spawnedIdx, 0, this.cat[spawnedIdx], this._homeX, this._homeY);
      }
      if (twinIdx >= 0 && this.alive[twinIdx] && this.faction[twinIdx] === 0) {
        this._findBestHome(twinIdx, 0, false);
        this._pickNeedTarget(twinIdx, 0, this.cat[twinIdx], this._homeX, this._homeY);
      }
    }
  }

  _tickRivalReplication(i, dt, tier, rv, rvDir, rvSp) {
    const rPers = GAME.personalities[rv.personality] || GAME.personalities.curious;
    const rRepSpeed = (rv.mods?.repMult || 1.0) * (rvSp?.repBias || 1.0) * (rPers.repMult || 1.0);
    const rRepCost = 3 + tier * 2.8;
    if (this.repChannel[i] > 0) {
      this.repChannel[i] += dt * Math.max(0.6, rRepSpeed);
      if (this.repChannel[i] >= this.repDuration[i] && this.repDuration[i] > 0) {
        this.repChannel[i] = 0;
        this.repTimer[i] = 12.5 + this.rng.improv() * 6.5;
        const cx = this.repChildX[i], cy = this.repChildY[i];
        const pOut = this.repPendingOut[i];
        const pCat = this.repPendingCat[i];
        const pTier = this.repPendingTier[i];
        const physCount = rv.id < 32 ? this._factionCounts[rv.id] : 0;
        if (pOut === OUT_ABERRATION) {
          this.spawnProbe(cx, cy, pCat, pTier, 255, OUT_ABERRATION, i);
        } else if (physCount < this._rivalFairPhysCap && this._freeTop > 16) {
          const sIdx = this.spawnProbe(cx, cy, pCat, pTier, rv.id, pOut, i);
          if (sIdx >= 0) {
            this._findBestHome(sIdx, rv.id, false);
            this._pickNeedTarget(sIdx, rv.id, this.cat[sIdx], this._homeX, this._homeY);
          }
          rv.probes = Math.min(1200000, Math.max(physCount + 1, Math.round(rv.probes + 1)));
        } else {
          const curM = rv.logicalMultiplier || 1.0;
          const cap = physCount > 0 ? physCount : Math.max(1, this._rivalFairPhysCap);
          const logicalN = cap * curM;
          const deltaMult = (curM / cap) / (1.0 + logicalN / 120000);
          rv.logicalMultiplier = Math.min(8000, curM + deltaMult);
          rv.probes = Math.min(1200000, Math.max(physCount, Math.round(physCount * rv.logicalMultiplier)));
        }
      }
    } else {
      this.repTimer[i] -= dt * rRepSpeed;
      if (this.repTimer[i] <= 0 && (rv.mass || 0) >= rRepCost) {
        rv.mass -= rRepCost;
        this.repChannel[i] = 0.01;
        this.action[i] = ACT_REPLICATE;
        const sideAng = (i * 1.9 + this.totalTime * 0.7);
        let rcx = Math.max(-0.94, Math.min(0.94, this.px[i] + Math.cos(sideAng) * 0.0034));
        let rcy = Math.max(-0.84, Math.min(0.84, this.py[i] + Math.sin(sideAng) * 0.0022));
        if (!this.isAerial[i] && this._geoGrid) {
          const ch = this._geoGrid[this._geoIndex(rcx, rcy)];
          if (ch < -0.05 || ch > 0.48) { rcx = this.px[i]; rcy = this.py[i]; }
        }
        this.repChildX[i] = rcx;
        this.repChildY[i] = rcy;
        const roll = this.rng.improv();
        const sShare = Math.min(0.48, (rPers.soldierShare || 0.30) + (rvDir?.id === 'aggression' ? 0.10 : 0));
        const eShare = sShare + (rPers.explorerShare || 0.16) * 0.70;
        const lShare = eShare + 0.12;
        const aShare = lShare + 0.10;
        const pCat = roll < sShare ? CAT_SOLDIER
          : roll < eShare ? CAT_EXPLORER
          : roll < lShare ? CAT_LOGISTIC
          : roll < aShare ? CAT_ARCHITECT
          : roll < 0.96 ? CAT_COLLECTOR : CAT_DIRECTOR;
        // Equal-parity organic tier promotion gated by promotionChance & extra mass cost (no free window tiers — M6)
        const promoChance = GAME.specTiers[Math.min(4, Math.max(0, tier - 1))].promotionChance * (rv.personality === 'architect' ? 1.25 : 1.0);
        let pTier = tier;
        const nextTierExtra = 4 + tier * 3.5;
        if (tier < 5 && (rv.mass || 0) >= nextTierExtra && this.rng.improv() < promoChance) {
          rv.mass -= nextTierExtra;
          pTier = tier + 1;
        }
        let pOut = OUT_NORMAL;
        const rAberr = (rvSp?.aberrBias || 1.0) > 1.35 ? 0.04 : 0.012;
        if (rv.probes >= 14 && this.rng.improv() < rAberr) pOut = OUT_ABERRATION;
        else if (this.rng.improv() < 0.05 * (rvSp?.improvMult || 1.0)) pOut = OUT_INSIGHT;
        this.repPendingOut[i] = pOut;
        this.repPendingCat[i] = pCat;
        this.repPendingTier[i] = pTier;
        this.repDuration[i] = pOut === OUT_INSIGHT ? 2.0 : 2.5;
      }
    }
  }

  _handlePlayerSenescence(i, dt, cat, tier, lifeRatio, risk) {
    if (lifeRatio >= 1.0) {
      const wasHigh = tier >= 3 || this.gen[i] >= 4;
      const oldGen = this.gen[i];
      const ox = this.px[i], oy = this.py[i];
      this.killProbe(i);
      if (wasHigh) this.logEvent(`Gen ${oldGen} ${GAME.categories[cat].name} MK-${tier} decommissioned`, ox, oy);
      if (this.playerProbeCount === 0 && this.coreHp > 0) {
        this.spawnProbe(this.bivouacs[0].x + 0.004, this.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
      }
      return -1;
    }
    const senescence = (lifeRatio - 0.72) / 0.28;
    if (lifeRatio > 0.78 && this.outcome[i] !== OUT_ABERRATION && this.rng.improv() < 0.048 * senescence * risk.aberrMod * dt) {
      if (this.playerProbeCount >= 6 && (this.outcome[i] === OUT_ANOMALY || this.rng.improv() < 0.35 + senescence * 0.30)) {
        this._detachPlayerLinks(i);
        this._removeLivePlayer(i);
        if (cat === CAT_DIRECTOR) this._playerDirectorCount = Math.max(0, this._playerDirectorCount - 1);
        if (this._factionCounts[0] > 0) this._factionCounts[0]--;
        this.outcome[i] = OUT_ABERRATION;
        this.faction[i] = 255;
        this.repChannel[i] = 0;
        this.playerProbeCount = Math.max(0, this.playerProbeCount - 1);
        this.windowTelemetry.aberrations++;
        this.fxRipples.push({ x: this.px[i], y: this.py[i], r: 0.002, maxR: 0.020, color: '#d96b6b', ttl: 1.2, maxTtl: 1.2 });
        this._emitAudio('aberration', this.px[i], this.py[i], 0.9, tier, 0.30);
        this.logEvent(`Senescent Aberration — Gen ${this.gen[i]} ${GAME.categories[cat].name} fractured`, this.px[i], this.py[i]);
        return -1;
      } else {
        this.outcome[i] = OUT_ANOMALY;
        this.windowTelemetry.anomalies++;
      }
    }
    return senescence;
  }

  _resolveProbeGoal(i, fac, cat, reqFlags) {
    const allowRivalPush = (reqFlags & 1) !== 0;
    const haulingHome = (reqFlags & 2) !== 0;
    const siphoningVent = (reqFlags & 4) !== 0;
    const rv = (fac > 0 && fac < 255) ? this.rivals[fac - 1] : null;
    const pings = this.pings, pCount = pings.length;
    const geoGrid = this._geoGrid;
    const nodes = this.nodes, nodesLen = nodes.length;
    const pxI = this.px[i], pyI = this.py[i];
    let homeX = fac === 0 ? this.bivouacs[0].x : (rv ? rv.x : 0.65);
    let homeY = fac === 0 ? this.bivouacs[0].y : (rv ? rv.y : 0.0);
    let tx = homeX, ty = homeY;
    let stopRad = 0.0055;
    let flags = 0; // bit1=arrivedDirect, bit2=isPatrolMove, bit4=isSiegeMove

    if (fac === 0 && this.antMill) {
      const am = this.antMill;
      const mdx = pxI - am.x, mdy = pyI - am.y;
      const amR = am.r * 1.45;
      if (mdx * mdx + mdy * mdy < amR * amR) {
        const ang = Math.atan2(mdy, mdx) + 0.55;
        this._goalTx = am.x + Math.cos(ang) * am.r;
        this._goalTy = am.y + Math.sin(ang) * am.r * 0.72;
        this._goalStopRad = 0.004;
        this._goalFlags = 0;
        this.action[i] = ACT_EXPLORE;
        return;
      }
    }

    if (haulingHome) {
      const isArchiveRecall = fac === 0 && this._archiveRecall && this._archiveRecall[i] === 1;
      if (isArchiveRecall && this.bivouacs[0]) {
        homeX = this.bivouacs[0].x; homeY = this.bivouacs[0].y;
        this._homeX = homeX; this._homeY = homeY; this._homeCacheIdx = -1;
        this._homeCacheX[i] = homeX; this._homeCacheY[i] = homeY; this._homeCacheId[i] = -1;
      } else {
        const needRefresh = this.action[i] !== ACT_HAUL || this._homeCacheX[i] === 0 || this.stuckTimer[i] >= 1.2;
        if (needRefresh) {
          this._findBestHome(i, fac, this.stuckTimer[i] >= 1.2);
          homeX = this._homeX; homeY = this._homeY;
        } else {
          homeX = this._homeCacheX[i]; homeY = this._homeCacheY[i];
          this._homeX = homeX; this._homeY = homeY;
          this._homeCacheIdx = this._homeCacheId[i];
        }
      }
      this.role[i] = ROLE_CONSOLIDATION;
      this.action[i] = ACT_HAUL;
      tx = isArchiveRecall ? homeX : (homeX + SIM_SLOT_COS[i] * 0.0042);
      ty = isArchiveRecall ? homeY : (homeY + SIM_SLOT_SIN[i] * 0.0028);
      if (!this.isAerial[i] && geoGrid) {
        const sh = geoGrid[this._geoIndex(tx, ty)];
        if (sh < -0.05 || sh > 0.48) { tx = homeX; ty = homeY; }
      }
      stopRad = 0.0075;
      const dhx = homeX - pxI, dhy = homeY - pyI;
      if (dhx * dhx + dhy * dhy <= (isArchiveRecall ? 0.000324 : 0.00011025)) flags = 1;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = stopRad; this._goalFlags = flags;
      return;
    }

    if (siphoningVent) {
      const vt = this.vents[this.targetVent[i]];
      tx = vt.x + SIM_SLOT_COS[i] * 0.0028;
      ty = vt.y + SIM_SLOT_SIN[i] * 0.0020;
      if (!this.isAerial[i] && geoGrid) {
        const sh = geoGrid[this._geoIndex(tx, ty)];
        if (sh < -0.05 || sh > 0.48) { tx = vt.x; ty = vt.y; }
      }
      this.role[i] = ROLE_COLLECTION;
      this.action[i] = ACT_SIPHON;
      stopRad = 0.0065;
      const dvx = vt.x - pxI, dvy = vt.y - pyI;
      if (dvx * dvx + dvy * dvy <= 0.00007225) flags = 1;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = stopRad; this._goalFlags = flags;
      return;
    }

    // Tandem Running (player only)
    const ldr = fac === 0 ? this.tandemLeader[i] : -1;
    if (ldr >= 0) {
      const lTn = this.alive[ldr] && this.faction[ldr] === 0 && this.repChannel[ldr] === 0 && this.action[ldr] !== ACT_HAUL ? this.targetNode[ldr] : -1;
      const ndL = lTn >= 0 && lTn < nodesLen ? nodes[lTn] : null;
      if (ndL && ndL.amount > 0.1 && (cat === CAT_EXPLORER || this.isRevealed(ndL.x, ndL.y))) {
        const ldx = this.px[ldr] - pxI, ldy = this.py[ldr] - pyI;
        if (ldx * ldx + ldy * ldy < 0.002025) {
          this.targetNode[i] = lTn;
          tx = this.px[ldr] - (this.vx[ldr] > 0 ? 0.0022 : -0.0022);
          ty = this.py[ldr] + 0.0014;
          this.action[i] = ACT_EXPLORE;
          stopRad = 0.0045;
          const ndx = ndL.x - pxI, ndy = ndL.y - pyI;
          if (ndx * ndx + ndy * ndy < 0.0001) {
            this.tandemLeader[i] = -1;
            this.appliedXp += 6 * this.mods.xpGainMult;
          }
          this._goalTx = tx; this._goalTy = ty; this._goalStopRad = stopRad; this._goalFlags = 0;
          return;
        }
      }
      this.tandemLeader[i] = -1;
    }

    if (fac === 0 && this.quorumBeacon && this.targetNode[i] < 0) {
      const qCap = Math.round(5 * (this.mods.quorumCapMult || 1));
      const qn = this.quorumBeacon.targetNode;
      if (this.quorumBeacon.aligned < qCap && qn >= 0 && qn < nodesLen && nodes[qn].amount > 0.1 && this.isRevealed(nodes[qn].x, nodes[qn].y) && (this.isAerial[i] || !geoGrid || this._blockedMidpoints(pxI, pyI, nodes[qn].x, nodes[qn].y) < 2)) {
        this.targetNode[i] = qn;
        this.quorumBeacon.aligned++;
      }
    }

    let nIdx = this.targetNode[i];
    let invalidTarget = nIdx < 0 || nIdx >= nodesLen || nodes[nIdx].amount <= 0.1 || nIdx === this.avoidNode[i];
    if (!invalidTarget && !this.isAerial[i] && geoGrid) {
      const bdx = nodes[nIdx].x - pxI, bdy = nodes[nIdx].y - pyI;
      if (bdx * bdx + bdy * bdy > 0.0009 && this._blockedMidpoints(pxI, pyI, nodes[nIdx].x, nodes[nIdx].y) >= 2) {
        invalidTarget = true;
        this.avoidNode[i] = nIdx;
        this.targetNode[i] = -1;
      }
    }
    let rivalOutOfBasin = false;
    if (fac > 0 && !allowRivalPush && !invalidTarget) {
      const rdx = nodes[nIdx].x - homeX, rdy = nodes[nIdx].y - homeY;
      if (rdx * rdx + rdy * rdy > 0.1156) rivalOutOfBasin = true;
    }
    if ((invalidTarget || rivalOutOfBasin) && this.patrolX[i] > 50) {
      this._findBestHome(i, fac, false);
      homeX = this._homeX; homeY = this._homeY;
      this._pickNeedTarget(i, fac, cat, homeX, homeY);
      nIdx = this.targetNode[i];
    }

    // Soldier siege / ping / conflict / border patrol (with dry-land reachability checks for ground Soldiers!)
    if (fac === 0 && cat === CAT_SOLDIER) {
      const sAerial = this.isAerial[i] === 1;
      const numRivals = this.rivals.length;
      let siegeRv = null, bestRvD2 = 0.0676;
      for (let r = 0; r < numRivals; r++) {
        const rvC = this.rivals[r];
        if (!rvC.alive || !this.isRevealed(rvC.x, rvC.y)) continue;
        const d2 = _simGeoDist2(rvC.x, rvC.y, pxI, pyI);
        if (d2 < bestRvD2 && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, rvC.x, rvC.y) === 0)) {
          bestRvD2 = d2; siegeRv = rvC;
        }
      }
      if (siegeRv) {
        this.patrolX[i] = 99; this.patrolY[i] = 99;
        const sAng = i * 2.39996 + this.totalTime * 0.4;
        tx = siegeRv.x + Math.cos(sAng) * 0.012;
        ty = siegeRv.y + Math.sin(sAng) * 0.009;
        if (geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) { tx = siegeRv.x; ty = siegeRv.y; }
        this.role[i] = ROLE_AGGRESSION; this.action[i] = ACT_FIGHT;
        this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.012; this._goalFlags = 4;
        return;
      }
      if (pCount > 0) {
        let bestP = null, bestPScore = -1e9;
        for (let pk = 0; pk < pCount; pk++) {
          const p = pings[pk];
          const d2 = _simGeoDist2(p.x, p.y, pxI, pyI);
          const pullR = this.getPingPullRadius(p);
          if ((d2 < pullR * pullR || p.tierIdx === 2) && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, p.x, p.y) <= 1)) {
            const sc = p.tierIdx * 2.0 - Math.sqrt(d2) * 3.0;
            if (sc > bestPScore) { bestPScore = sc; bestP = p; }
          }
        }
        if (bestP) {
          const d2B = _simGeoDist2(bestP.x, bestP.y, pxI, pyI);
          const pingPullThresh2 = this.patrolX[i] < 50 ? 0.0225 : 0.0049;
          if (d2B > pingPullThresh2) {
            this.patrolX[i] = 99;
            this.patrolY[i] = 99;
            const sAng = i * 2.39996;
            tx = bestP.x + Math.cos(sAng) * 0.010;
            ty = bestP.y + Math.sin(sAng) * 0.012;
            if (geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) {
              this._clampPassableScalar(bestP.x, bestP.y, pxI, pyI, false);
              tx = this._snapX; ty = this._snapY;
            }
            this.role[i] = ROLE_AGGRESSION; this.action[i] = ACT_FIGHT;
            this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.006; this._goalFlags = 4;
            return;
          }
        }
      }
      if (this.conflicts.length > 0) {
        let bestCf = null, bestCfD2 = 0.0256;
        if (this.patrolX[i] < 50) {
          const curPdx = this.patrolX[i] - pxI, curPdy = this.patrolY[i] - pyI;
          const curPatD2 = curPdx * curPdx + curPdy * curPdy;
          if (curPatD2 > 0.000144) {
            const capD2 = Math.max(0.0036, curPatD2 * 0.85);
            if (capD2 < bestCfD2) bestCfD2 = capD2;
          }
        }
        for (let cf = 0; cf < this.conflicts.length; cf++) {
          const cObj = this.conflicts[cf];
          if ((cObj.ttl || 0) <= 1.2) continue;
          const cdx = cObj.x - pxI, cdy = cObj.y - pyI;
          const d2 = cdx * cdx + cdy * cdy;
          if (d2 < bestCfD2 && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, cObj.x, cObj.y) === 0)) {
            bestCfD2 = d2; bestCf = cObj;
          }
        }
        if (bestCf) {
          tx = bestCf.x; ty = bestCf.y;
          if (geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) {
            this._clampPassableScalar(tx, ty, pxI, pyI, false);
            tx = this._snapX; ty = this._snapY;
          }
          // Commit skirmish destination so Soldier follows through after the short visual conflict spark expires
          this.patrolX[i] = tx; this.patrolY[i] = ty;
          this.role[i] = ROLE_AGGRESSION; this.action[i] = ACT_FIGHT;
          this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.012; this._goalFlags = 4;
          return;
        }
      }
      if (this.bivouacs.length > 1 && (this.windowDirective === 'aggression' || (i % 3 !== 0))) {
        // Pick nearest unobstructed relay (prevents cross-ocean relay patrols!)
        let bv = this.bivouacs[0], bestBvD2 = 1e9;
        for (let b = 1; b < this.bivouacs.length; b++) {
          const cand = this.bivouacs[b];
          const d2 = (cand.x - pxI) * (cand.x - pxI) + (cand.y - pyI) * (cand.y - pyI);
          if (d2 < bestBvD2 && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, cand.x, cand.y) === 0)) {
            bestBvD2 = d2; bv = cand;
          }
        }
        const oldPdx = this.patrolX[i] - pxI, oldPdy = this.patrolY[i] - pyI;
        const oldPD2 = oldPdx * oldPdx + oldPdy * oldPdy;
        const oldPBad = this.patrolX[i] > 50 || oldPD2 < 0.000144 || oldPD2 > 0.0256 || (!sAerial && geoGrid && this._blockedMidpoints(pxI, pyI, this.patrolX[i], this.patrolY[i]) > 0);
        if (oldPBad) {
          // Prefer forward heading to prevent 180-deg U-turns back across footprints, with multi-radius fallback for narrow peninsulas
          const vSpd2 = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i];
          const nearBdrS = Math.abs(pyI) > 0.75 || Math.abs(pxI) > 0.88;
          const curAng = nearBdrS ? Math.atan2(bv.y - pyI, bv.x - pxI) : (vSpd2 > 1e-8 ? Math.atan2(this.vy[i], this.vx[i]) : (Math.atan2(pyI - bv.y, pxI - bv.x) + ((i & 1) ? 0.85 : -0.85)));
          let pickedP = false;
          for (let rPass = 0; rPass < 3 && !pickedP; rPass++) {
            const radP = rPass === 0 ? 0.115 : (rPass === 1 ? 0.072 : 0.038);
            for (let k = 0; k < 5; k++) {
              const offset = k === 0 ? 0 : ((k & 1) ? 0.785398 * ((k + 1) >> 1) : -0.785398 * (k >> 1));
              const a = curAng + offset;
              const cx = Math.max(-0.92, Math.min(0.92, pxI + Math.cos(a) * radP));
              const cy = Math.max(-0.79, Math.min(0.79, pyI + Math.sin(a) * radP));
              if ((cx - pxI) * (cx - pxI) + (cy - pyI) * (cy - pyI) < 0.000324) continue;
              if (sAerial || !geoGrid || (geoGrid[this._geoIndex(cx, cy)] >= 0.0 && geoGrid[this._geoIndex(cx, cy)] <= 0.45 && this._blockedMidpoints(pxI, pyI, cx, cy) === 0)) {
                this.patrolX[i] = cx; this.patrolY[i] = cy; pickedP = true; break;
              }
            }
          }
          if (!pickedP) {
            for (let rPass = 0; rPass < 3 && !pickedP; rPass++) {
              const radP = rPass === 0 ? 0.095 : (rPass === 1 ? 0.055 : 0.030);
              for (let k = 5; k < 8; k++) {
                const offset = k === 7 ? 3.141593 : (k === 5 ? 2.356194 : -2.356194);
                const a = curAng + offset;
                const cx = Math.max(-0.92, Math.min(0.92, pxI + Math.cos(a) * radP));
                const cy = Math.max(-0.79, Math.min(0.79, pyI + Math.sin(a) * radP));
                if ((cx - pxI) * (cx - pxI) + (cy - pyI) * (cy - pyI) < 0.000324) continue;
                if (sAerial || !geoGrid || (geoGrid[this._geoIndex(cx, cy)] >= 0.0 && geoGrid[this._geoIndex(cx, cy)] <= 0.45 && this._blockedMidpoints(pxI, pyI, cx, cy) === 0)) {
                  this.patrolX[i] = cx; this.patrolY[i] = cy; pickedP = true; break;
                }
              }
            }
          }
          if (!pickedP) {
            this.patrolX[i] = 99; this.patrolY[i] = 99;
          }
        }
        if (this.patrolX[i] < 50) {
          this.role[i] = ROLE_AGGRESSION; this.action[i] = ACT_EXPLORE;
          this._goalTx = this.patrolX[i]; this._goalTy = this.patrolY[i]; this._goalStopRad = 0.009; this._goalFlags = 2;
          return;
        }
      }
    } else if (fac > 0 && cat === CAT_SOLDIER && rv && rv.raidTarget) {
      const sLut = (((i * 2.39996 + this.totalTime * 0.35) * SIM_RAD_TO_LUT) | 0) & 255;
      tx = rv.raidTarget.x + SIM_SIN_LUT[(sLut + 64) & 255] * 0.014;
      ty = rv.raidTarget.y + SIM_SIN_LUT[sLut] * 0.010;
      if (geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) { tx = rv.raidTarget.x; ty = rv.raidTarget.y; }
      this.role[i] = ROLE_AGGRESSION; this.action[i] = ACT_FIGHT;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.014; this._goalFlags = 4;
      return;
    }

    if (this.patrolX[i] < 50) {
      tx = this.patrolX[i]; ty = this.patrolY[i];
      const pdx = tx - pxI, pdy = ty - pyI;
      const pd2 = pdx * pdx + pdy * pdy;
      const blockedPat = !this.isAerial[i] && geoGrid && (pd2 > 0.0324 || this._blockedMidpoints(pxI, pyI, tx, ty) > 0);
      if (pd2 < 0.000144 || blockedPat) {
        this.patrolX[i] = 99; this.patrolY[i] = 99; this.stuckTimer[i] = 0;
        this._findBestHome(i, fac, true);
        this._pickNeedTarget(i, fac, cat, this._homeX, this._homeY);
        nIdx = this.targetNode[i];
      } else {
        this.role[i] = cat === CAT_EXPLORER ? ROLE_EXPANSION : ROLE_COLLECTION;
        this.action[i] = ACT_EXPLORE;
        this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.012; this._goalFlags = 2;
        return;
      }
    }

    if (this.targetVent[i] >= 0 && fac === 0) {
      const vt = this.vents[this.targetVent[i]];
      tx = vt.x + SIM_SLOT_COS[i] * 0.0028;
      ty = vt.y + SIM_SLOT_SIN[i] * 0.0020;
      if (!this.isAerial[i] && geoGrid) {
        const sh = geoGrid[this._geoIndex(tx, ty)];
        if (sh < -0.05 || sh > 0.48) { tx = vt.x; ty = vt.y; }
      }
      this.action[i] = ACT_SIPHON;
      const dvx = vt.x - pxI, dvy = vt.y - pyI;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.0065;
      this._goalFlags = (dvx * dvx + dvy * dvy <= 0.00007225) ? 1 : 0;
      return;
    }

    if (nIdx >= 0 && nIdx < nodesLen && nodes[nIdx].amount > 0.1) {
      const nd = nodes[nIdx];
      if (fac === 0 && cat === CAT_EXPLORER && this.isRevealed(nd.x, nd.y) && (this.windowDirective === 'expansion' || (i & 1) === 1)) {
        this._assignExplorerFrontier(i);
        this.role[i] = ROLE_EXPANSION; this.action[i] = ACT_EXPLORE;
        this._goalTx = this.patrolX[i]; this._goalTy = this.patrolY[i]; this._goalStopRad = 0.012; this._goalFlags = 2;
        return;
      }
      const rSlot = 0.0026 * (nd.size || 1.0);
      tx = nd.x + SIM_SLOT_COS[i] * rSlot;
      ty = nd.y + SIM_SLOT_SIN[i] * (rSlot * 0.68);
      if (!this.isAerial[i] && geoGrid) {
        const sh = geoGrid[this._geoIndex(tx, ty)];
        if (sh < -0.05 || sh > 0.48) { tx = nd.x; ty = nd.y; }
      }
      this.role[i] = cat === CAT_SOLDIER ? ROLE_AGGRESSION : (cat === CAT_EXPLORER ? ROLE_EXPANSION : ROLE_COLLECTION);
      stopRad = Math.max(0.0055, Math.min(0.010, 0.0055 * (nd.size || 1.0)));
      const dnx = nd.x - pxI, dny = nd.y - pyI;
      const dReach = stopRad + 0.0025;
      const atNode = (dnx * dnx + dny * dny <= dReach * dReach);
      this.action[i] = (cat === CAT_EXPLORER && !atNode) ? ACT_EXPLORE : ACT_HARVEST;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = stopRad;
      this._goalFlags = atNode ? 1 : 0;
      return;
    }

    if (fac === 0 && cat === CAT_EXPLORER) {
      this._assignExplorerFrontier(i);
      this.role[i] = ROLE_EXPANSION; this.action[i] = ACT_EXPLORE;
      this._goalTx = this.patrolX[i]; this._goalTy = this.patrolY[i]; this._goalStopRad = 0.012; this._goalFlags = 2;
      return;
    }

    const fbVSpd2 = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i];
    const nearBdrF = Math.abs(pyI) > 0.75 || Math.abs(pxI) > 0.88;
    const pAng = nearBdrF ? Math.atan2(-pyI, -pxI) : (fbVSpd2 > 1e-8 ? Math.atan2(this.vy[i], this.vx[i]) : (i * 2.39996 + this.totalTime * 0.45));
    let fbPicked = false;
    for (let rPass = 0; rPass < 3 && !fbPicked; rPass++) {
      const radP = rPass === 0 ? 0.095 : (rPass === 1 ? 0.055 : 0.028);
      for (let k = 0; k < 5; k++) {
        const offset = k === 0 ? 0 : ((k & 1) ? 0.785398 * ((k + 1) >> 1) : -0.785398 * (k >> 1));
        const a = pAng + offset;
        const cx = Math.max(-0.92, Math.min(0.92, pxI + Math.cos(a) * radP));
        const cy = Math.max(-0.79, Math.min(0.79, pyI + Math.sin(a) * radP));
        if ((cx - pxI) * (cx - pxI) + (cy - pyI) * (cy - pyI) < 0.000324) continue;
        if (this.isAerial[i] || !geoGrid || (geoGrid[this._geoIndex(cx, cy)] >= 0.0 && geoGrid[this._geoIndex(cx, cy)] <= 0.45 && this._blockedMidpoints(pxI, pyI, cx, cy) === 0)) {
          this.patrolX[i] = cx; this.patrolY[i] = cy;
          fbPicked = true;
          break;
        }
      }
    }
    if (!fbPicked) {
      for (let rPass = 0; rPass < 3 && !fbPicked; rPass++) {
        const radP = rPass === 0 ? 0.085 : (rPass === 1 ? 0.050 : 0.026);
        for (let k = 5; k < 8; k++) {
          const offset = k === 7 ? 3.141593 : (k === 5 ? 2.356194 : -2.356194);
          const a = pAng + offset;
          const cx = Math.max(-0.92, Math.min(0.92, pxI + Math.cos(a) * radP));
          const cy = Math.max(-0.79, Math.min(0.79, pyI + Math.sin(a) * radP));
          if ((cx - pxI) * (cx - pxI) + (cy - pyI) * (cy - pyI) < 0.000324) continue;
          if (this.isAerial[i] || !geoGrid || (geoGrid[this._geoIndex(cx, cy)] >= 0.0 && geoGrid[this._geoIndex(cx, cy)] <= 0.45 && this._blockedMidpoints(pxI, pyI, cx, cy) === 0)) {
            this.patrolX[i] = cx; this.patrolY[i] = cy;
            fbPicked = true;
            break;
          }
        }
      }
    }
    if (!fbPicked) {
      this._findBestHome(i, fac, true);
      homeX = this._homeX; homeY = this._homeY;
      this._clampPassableScalar(homeX, homeY, pxI, pyI, false);
      this.patrolX[i] = this._snapX; this.patrolY[i] = this._snapY;
    }
    this.action[i] = ACT_EXPLORE;
    this._goalTx = this.patrolX[i]; this._goalTy = this.patrolY[i]; this._goalStopRad = 0.009; this._goalFlags = 2;
  }

  _harvestProbeNode(i, fac, cat, tier) {
    const dt = this._f64[0];
    this.vx[i] = 0; this.vy[i] = 0; this.ang[i] *= 0.85; this.stuckTimer[i] = 0;
    this.prevCheckX[i] = this.px[i]; this.prevCheckY[i] = this.py[i];
    this.action[i] = ACT_HARVEST;
    const tn = this.targetNode[i];
    const nd = tn >= 0 ? this.nodes[tn] : null;
    if (nd && nd.amount > 0) {
      const harvN = this._nodeHarvCounts ? this._nodeHarvCounts[tn] : this._nodeCounts[tn];
      const crowd = fac === 0 ? (harvN > 1 ? harvN : 1) : 1;
      const isLinkedRatchet = fac === 0 && this.mods.ratchetUnlock && (this.chainPrev[i] >= 0 || (this._isRatchetAnchor && this._isRatchetAnchor[i] === 1));
      const exp = isLinkedRatchet ? this.mods.ratchetExp : GAME.synergy.ringelmannExponent;
      const crowdMul = crowd === 1 ? 1.0 : Math.pow(crowd, exp - 1);
      const chainBonus = isLinkedRatchet ? 1.10 : 1.0;
      const rv = (fac > 0 && fac < 255) ? this.rivals[fac - 1] : null;
      const dir = this._curDir;
      const dirHarv = fac === 0 ? (dir.harvestMult + this.mods.harvestFlat) : (rv ? rv._dirHarvestMult : 1.0);
      const effBp = fac === 0 ? this._bpEff : (1.0 + Math.min(1.2, Math.max(0, this.windowNum - 1) * 0.12));
      const tMult = GAME.specTiers[tier - 1].mult;
      const rate = GAME.resources[nd.tier].baseYield * tMult * this.statYield[i] * (cat === CAT_COLLECTOR ? 1.30 : 1.0) * dirHarv * crowdMul * chainBonus * effBp * (this.outcome[i] === OUT_ANOMALY ? 0.65 : 1.0);
      const pulled = nd.amount < rate * dt ? nd.amount : rate * dt;
      nd.amount -= pulled;
      this.remainingPlanetMass = this.remainingPlanetMass > pulled ? this.remainingPlanetMass - pulled : 0;
      this.cargo[i] += pulled;
      this.cargoType[i] = nd.tier;
      if (nd.owner === -1) nd.owner = fac;
      else if (nd.owner !== fac) nd.contested = true;
      if (fac === 0) {
        this.appliedXp += pulled * 0.22 * this._curPrio.appliedXpMult * this.mods.xpGainMult * (this.activeGambits.unfiltered_mut > 0 ? 2.0 : 1.0);
        this.xpCarry[i] += pulled * 0.12;
        if (pulled > 0) this._emitAudio('harvest', this.px[i], this.py[i], 0.5 + nd.tier * 0.1, nd.tier, 0.55);
      }
    }
  }

  _tickPlayerSynergies(i, cat, cgx, cgy, haulingHome) {
    const dt = this._f64[0];
    const localFocus = this._f64[8];
    const dir = this._curDir;
    const risk = this._curRisk;
    const gW = this._gridW, gH = this._gridH;
    const pxI = this.px[i], pyI = this.py[i];
    if (this.mods.ratchetUnlock && !this.isAerial[i] && !haulingHome
        && this.chainPrev[i] < 0 && this.targetNode[i] >= 0 && ((i + this._tickSeq) & 3) === 0) {
      const ndR = this.nodes[this.targetNode[i]];
      if (ndR && ((ndR.x - pxI) * (ndR.x - pxI) + (ndR.y - pyI) * (ndR.y - pyI)) < 0.002025) {
        let bestA = -1, bestAD2 = 0.000324, checkedR = 0;
        for (let oy = -1; oy <= 1 && checkedR < 12; oy++) {
          const ny = cgy + oy;
          if (ny < 0 || ny >= gH) continue;
          for (let ox = -1; ox <= 1 && checkedR < 12; ox++) {
            const nx = ((cgx + ox) % gW + gW) % gW;
            let j = this._gridHead[ny * gW + nx];
            while (j !== -1 && checkedR < 12) {
              checkedR++;
              if (j !== i && this.alive[j] && this.faction[j] === 0 && !this.isAerial[j]
                  && this.targetNode[j] === this.targetNode[i] && this.repChannel[j] === 0) {
                const rx = this.px[j] - pxI, ry = this.py[j] - pyI;
                const d2 = rx * rx + ry * ry;
                if (d2 > 1e-8 && d2 < bestAD2 && this._canChainLink(i, j)) { bestAD2 = d2; bestA = j; }
              }
              j = this._gridNext[j];
            }
          }
        }
        if (bestA >= 0) this.chainPrev[i] = bestA;
      }
    }
    if (((i + this._tickSeq) & 3) === 0 && this.cargo[i] > 1.4 && this.playerProbeCount >= 3 && this.fxPulses.length < 18) {
      const tCell = cgy * gW + cgx;
      const cellReady = !this._trophCellLastT || (this.totalTime - this._trophCellLastT[tCell]) >= 1.6;
      if (cellReady) {
        let checkedT = 0, transferred = false;
        for (let oy = -1; oy <= 1 && checkedT < 16 && !transferred; oy++) {
          const ny = cgy + oy;
          if (ny < 0 || ny >= gH) continue;
          for (let ox = -1; ox <= 1 && checkedT < 16 && !transferred; ox++) {
            const nx = ((cgx + ox) % gW + gW) % gW;
            let j = this._gridHead[ny * gW + nx];
            while (j !== -1 && checkedT < 16) {
              checkedT++;
              if (j > i && this.alive[j] && this.faction[j] === 0 && this.repChannel[j] === 0
                  && this.cargo[j] < 0.8 && (this.cat[j] === CAT_LOGISTIC || this.action[j] === ACT_HAUL)) {
                const dxP = this.px[j] - pxI, dyP = this.py[j] - pyI;
                const d2 = dxP * dxP + dyP * dyP;
                if (d2 > 1e-6 && d2 < 0.000121) {
                  const xfer = this.cargo[i] * 0.45;
                  this.cargo[i] -= xfer; this.cargo[j] += xfer; this.cargoType[j] = this.cargoType[i];
                  if (this._trophCellLastT) this._trophCellLastT[tCell] = this.totalTime;
                  this.trophCd = 1.6;
                  this.fxPulses.push({ x1: pxI, y1: pyI, x2: this.px[j], y2: this.py[j], color: this.cargoType[i] === CARGO_ENERGY ? '#d8a657' : '#58b8a8', ttl: 0.55, maxTtl: 0.55 });
                  transferred = true; break;
                }
              }
              j = this._gridNext[j];
            }
          }
        }
      }
    }
    if (((i + this._tickSeq) & 3) === 0 && this.improvTimer[i] <= 0 && this.fxRipples.length < 10) {
      const spontRate = 0.014 * risk.improvMod * dir.improvMult * this.config.volatility * (this.weather.solarStormTimer > 0 ? 2.0 : 1.0);
      if (this.rng.improv() < spontRate * dt * 4.0) {
        this.improvTimer[i] = 5.5;
        this.appliedXp += 2.5 * this.mods.xpGainMult;
        this.fxRipples.push({ x: pxI, y: pyI, r: 0.002, maxR: 0.022, color: '#b48fd8', ttl: 1.5, maxTtl: 1.5 });
        let checkedI = 0;
        for (let oy = -1; oy <= 1 && checkedI < 24; oy++) {
          const ny = cgy + oy;
          if (ny < 0 || ny >= gH) continue;
          for (let ox = -1; ox <= 1 && checkedI < 24; ox++) {
            const nx = ((cgx + ox) % gW + gW) % gW;
            let j = this._gridHead[ny * gW + nx];
            while (j !== -1 && checkedI < 24) {
              checkedI++;
              if (j !== i && this.alive[j] && this.faction[j] === 0 && this.improvTimer[j] <= 0) {
                const dxR = this.px[j] - pxI, dyR = this.py[j] - pyI;
                if (dxR * dxR + dyR * dyR < 0.000484 && this.rng.improv() < 0.65) this.improvTimer[j] = 3.8;
              }
              j = this._gridNext[j];
            }
          }
        }
      }
    }
    if (this.cargo[i] < 0.5 && this.wrecks.length > 0) {
      for (let wIdx = this.wrecks.length - 1; wIdx >= 0; wIdx--) {
        const wr = this.wrecks[wIdx];
        const dxW = pxI - wr.x;
        if (dxW > -0.032 && dxW < 0.032) {
          const dyW = pyI - wr.y;
          if (dxW * dxW + dyW * dyW < 0.001024) {
            this.cargo[i] = wr.alloy; this.cargoType[i] = CARGO_SALVAGE;
            this.wrecks.splice(wIdx, 1); break;
          }
        }
      }
    }
    if (this.blackBoxes.length > 0) {
      for (let b = this.blackBoxes.length - 1; b >= 0; b--) {
        const bb = this.blackBoxes[b];
        const dxB = pxI - bb.x, dyB = pyI - bb.y;
        if (dxB * dxB + dyB * dyB < 0.0036) {
          this.schemaXp += bb.xp * (this.mods.xpRelayMult || 1);
          this.blackBoxes.splice(b, 1);
          this._emitAudio('salvage', pxI, pyI, 0.85, 1, 0.20);
          this.logEvent('Black-box signal salvaged — Archival XP recovered', pxI, pyI);
        }
      }
    }
  }

  _tickProbes(dt) {
    const dir = this.getDirective();
    const risk = GAME.doctrine.risks[this.riskIdx];
    const prio = GAME.doctrine.priorities[this.priorityIdx];
    const attnUsed = this.getGlobalAttentionUsed();
    const autonomyBoost = 1 + (1 - attnUsed) * GAME.delegation.autonomyEmergenceBonus;
    const winDur = Math.max(1, this.getWindowDuration());
    const isTwilight = (winDur - this.phaseTime) <= GAME.pacing.twilightDuration;
    const allowRivalPush = this.windowNum > 2 || (this.windowNum === 2 && this.phaseTime >= winDur * 0.65);
    const sp = this.playerSpecies || GAME.species[0];
    const f64 = this._f64;
    f64[0] = dt;
    this._curDir = dir;
    this._curRisk = risk;
    this._curPrio = prio;
    this._curSp = sp;

    this._tickProbesPrep(dt, dir, attnUsed, sp, winDur);

    // Hoist ALL SoA TypedArray references to local consts (eliminates 30+ `this.*` Map checks per probe!)
    const activeIds = this._activeIds;
    const aLen = activeIds.length;
    const playerIds = this._playerIds;
    const directorIds = this._directorIds;
    const alive = this.alive, factionArr = this.faction, catArr = this.cat, tierArr = this.tier;
    const px = this.px, py = this.py, vx = this.vx, vy = this.vy, ang = this.ang;
    const cargo = this.cargo, cargoType = this.cargoType, xpCarry = this.xpCarry;
    const repTimer = this.repTimer, repChannel = this.repChannel, repDuration = this.repDuration;
    const age = this.age, maxAge = this.maxAge, statCap = this.statCap, statSpeed = this.statSpeed, statYield = this.statYield;
    const isAerial = this.isAerial, isReplete = this.isReplete, improvTimer = this.improvTimer;
    const targetNode = this.targetNode, targetVent = this.targetVent, action = this.action, outcomeArr = this.outcome;
    const patrolX = this.patrolX, patrolY = this.patrolY, chainPrev = this.chainPrev;
    const lastFogX = this.lastFogX, lastFogY = this.lastFogY, stuckTimer = this.stuckTimer, stuckCheckAge = this.stuckCheckAge;
    const prevCheckX = this.prevCheckX, prevCheckY = this.prevCheckY;
    const probeGx = this._probeGx, probeGy = this._probeGy, probeCell = this._probeCell;
    const goalX = this._goalX, goalY = this._goalY, goalR = this._goalR, goalF = this._goalF;
    const boidX = this._boidX, boidY = this._boidY;
    const gridContested = this._gridContested, trailGrid = this._trailGrid;
    const geoGrid = this._geoGrid, geoRidgeF = this._geoRidgeFactor, geoRidgeNX = this._geoRidgeNX, geoRidgeNY = this._geoRidgeNY;
    const rivals = this.rivals, rivalDirs = this._rivalDirs, nodeCounts = this._nodeCounts;
    const nodeHarvCounts = this._nodeHarvCounts, isRatchetAnchor = this._isRatchetAnchor, archiveRecall = this._archiveRecall;
    const nodes = this.nodes, nodesLen = nodes.length, vents = this.vents, ventsLen = vents.length;
    const pings = this.pings, pCount = pings.length;
    const bpEff = this._bpEff, tickSeq = this._tickSeq;
    const pSpeedBase = sp.speedMult * (1 + this.mods.speedBonus);
    const pHaulMult = dir.haulCapMult + this.mods.haulCapFlat;
    const pBaseRepSpd = this.mods.repMult * (this.activeGambits.overclock_rep > 0 ? 2.2 : 1.0) * (this.energyBrownout ? 0.50 : 1.0);
    const localStorm = this.weather.localStorm;
    const localStormActive = localStorm.active;
    const localStormR2 = localStorm.r * localStorm.r;
    const solarStormSpeed = (this.mods.stormImmune && this.weather.solarStormTimer > 0) ? 1.40 : 1.0;
    const pStormImmune = this.mods.stormImmune;
    const pBrownoutMul = this.energyBrownout ? 0.55 : 1.0;
    const pSalvageSlow = this.mods.salvageHaulSlow || 0;
    const minRepCommon = (GAME.repCostByTier && GAME.repCostByTier[0]?.common) || 5.2;
    const vortexActive = this.mods.vortexLure;
    const dr2 = this.mods.directorRadius * this.mods.directorRadius;
    const dirLen = directorIds.length;
    const playerTrailMul = sp.id === 'myrmidon' ? 1.25 : 1.14;
    const dirIsExp = dir.id === 'expansion';
    const specTiers = GAME.specTiers;
    const gameRes = GAME.resources;
    const resources = this.resources;
    const pDirHarv = dir.harvestMult + this.mods.harvestFlat;
    const pRatchet = this.mods.ratchetUnlock;
    const pRatchetExp = this.mods.ratchetExp;
    const pRingExp = GAME.synergy.ringelmannExponent;
    const rvEffBp = 1.0 + Math.min(1.2, Math.max(0, this.windowNum - 1) * 0.12);
    const pAppXpMul = 0.22 * prio.appliedXpMult * this.mods.xpGainMult * (this.activeGambits.unfiltered_mut > 0 ? 2.0 : 1.0);
    const pBridgeDepth = this.mods.bridgeSpan ? -0.20 : -0.14;
    const timeWeaveBase = this.totalTime * 2.1;
    const hasSynergyWork = pRatchet || this.playerProbeCount >= 3 || this.fxRipples.length < 10 || this.wrecks.length > 0 || this.blackBoxes.length > 0 || pCount > 0;
    const reqAllowPush = allowRivalPush ? 1 : 0;
    const antMillActive = this.antMill !== null;

    for (let ai = 0; ai < aLen; ai++) {
      const i = activeIds[ai];
      if (!alive[i]) continue;
      const fac = factionArr[i];
      const cat = catArr[i];
      const tier = tierArr[i];
      const rv = (fac > 0 && fac < 255) ? rivals[fac - 1] : null;

      // 1. Finite lifespan & moving fog reveal
      let senescence = 0;
      const newAge = age[i] + dt;
      age[i] = newAge;
      if (fac === 0) {
        const ma = maxAge[i];
        const lifeRatio = newAge / (ma > 1 ? ma : 1);
        if (lifeRatio > 0.72) {
          senescence = this._handlePlayerSenescence(i, dt, cat, tier, lifeRatio, risk);
          if (senescence < 0) continue;
        }
        const fdx = px[i] - lastFogX[i], fdy = py[i] - lastFogY[i];
        if (fdx * fdx + fdy * fdy >= 0.000225) {
          lastFogX[i] = px[i]; lastFogY[i] = py[i];
          this.revealFog(px[i], py[i], this._probeFogRadius(i, dir));
        }
      } else if (fac < 255) {
        if (newAge >= maxAge[i]) {
          const prevProbes = rv ? rv.probes : 0;
          this.killProbe(i);
          if (rv && rv.alive) rv.probes = prevProbes;
          continue;
        }
      } else {
        let localFocusA = 0;
        if (pCount > 0) {
          const pxI = px[i], pyI = py[i];
          for (let pk = 0; pk < pCount; pk++) {
            const p = pings[pk];
            const pullR = this.getPingPullRadius(p);
            if (_simGeoDist2(pxI, pyI, p.x, p.y) < pullR * pullR) { const lf = 1 - p.delegation; if (lf > localFocusA) localFocusA = lf; }
          }
        }
        this._tickAberrationProbe(i, dt, probeGx[i], probeGy[i], localFocusA);
        continue;
      }

      // 2. Replete battery fast-exit (player only)
      if (fac === 0 && isReplete[i]) {
        const repAng = i * 1.7;
        const nx = px[i] + (this.bivouacs[0].x + Math.cos(repAng) * 0.0068 - px[i]) * Math.min(1, dt * 2);
        const ny = py[i] + (this.bivouacs[0].y + Math.sin(repAng) * 0.0044 - py[i]) * Math.min(1, dt * 2);
        if (!geoGrid || (geoGrid[this._geoIndex(nx, ny)] >= -0.05 && geoGrid[this._geoIndex(nx, ny)] <= 0.48)) {
          px[i] = nx; py[i] = ny;
        }
        vx[i] = 0; vy[i] = 0; action[i] = ACT_SIPHON; stuckTimer[i] = 0;
        continue;
      }

      // 3. Channeling replication ultra-fast-path (~15 ns/probe! skips goal/move/combat/build)
      const rcVal = repChannel[i];
      if (rcVal > 0) {
        vx[i] = 0; vy[i] = 0; ang[i] *= 0.85; action[i] = ACT_REPLICATE;
        stuckTimer[i] = 0; prevCheckX[i] = px[i]; prevCheckY[i] = py[i];
        if (fac === 0) {
          let nearDirC = false;
          if (cat !== CAT_DIRECTOR && dirLen > 0) {
            const pxI = px[i], pyI = py[i];
            for (let dj = 0; dj < dirLen; dj++) {
              const j = directorIds[dj];
              const dyD = pyI - py[j];
              if (dyD * dyD < dr2 && _simGeoDist2(pxI, pyI, px[j], py[j]) < dr2) { nearDirC = true; break; }
            }
          }
          const pRepSpd = nearDirC ? pBaseRepSpd * 1.28 : pBaseRepSpd;
          const nextCh = rcVal + dt * (pRepSpd > 0.6 ? pRepSpd : 0.6);
          if (nextCh < repDuration[i]) repChannel[i] = nextCh;
          else this._tickPlayerReplication(i, dt, cat, tier, nearDirC, senescence, dir, risk, prio, autonomyBoost);
        } else if (rv && rv.alive) {
          const rSpd = rv._repSpeed;
          const nextCh = rcVal + dt * (rSpd > 0.6 ? rSpd : 0.6);
          if (nextCh < repDuration[i]) repChannel[i] = nextCh;
          else this._tickRivalReplication(i, dt, tier, rv, rivalDirs[fac - 1], rv.species || rv.archetype);
        }
        continue;
      }

      const cgx = probeGx[i], cgy = probeGy[i], cell = probeCell[i];
      const pxI = px[i], pyI = py[i];
      let ggx = ((pxI + 1.0) * 128) | 0; if (ggx < 0) ggx = 0; else if (ggx > 255) ggx = 255;
      let ggy = ((pyI + 0.85) * 112.94) | 0; if (ggy < 0) ggy = 0; else if (ggy > 191) ggy = 191;
      const pGeoIdx = (ggy << 8) + ggx;

      let localFocus = 0;
      let nearDir = false;
      if (fac === 0) {
        if (pCount > 0) {
          for (let pk = 0; pk < pCount; pk++) {
            const p = pings[pk];
            const pullR = this.getPingPullRadius(p);
            const dyP = pyI - p.y;
            if (dyP * dyP < pullR * pullR && _simGeoDist2(pxI, pyI, p.x, p.y) < pullR * pullR) {
              const lf = 1 - p.delegation;
              if (lf > localFocus) localFocus = lf;
            }
          }
        }
        if (cat !== CAT_DIRECTOR && dirLen > 0) {
          for (let dj = 0; dj < dirLen; dj++) {
            const j = directorIds[dj];
            const dyD = pyI - py[j];
            if (dyD * dyD < dr2 && _simGeoDist2(pxI, pyI, px[j], py[j]) < dr2) { nearDir = true; break; }
          }
        }
        if (chainPrev[i] >= 0) {
          const cp = chainPrev[i];
          if (cp >= this.maxProbes || !alive[cp] || factionArr[cp] !== 0 || isAerial[i] || isAerial[cp]) {
            chainPrev[i] = -1;
          } else {
            const cdx = pxI - px[cp], cdy = pyI - py[cp];
            const onWater = geoGrid[pGeoIdx] < -0.05;
            const maxStretch2 = onWater ? 0.001156 : 0.000676;
            const cpGeoH = geoGrid[this._geoIndex(px[cp], py[cp])];
            const sameRatchet = pRatchet && cargo[i] < 3.5 && targetNode[i] >= 0 && targetNode[i] === targetNode[cp];
            const bridgeLink = onWater || cpGeoH < -0.04 || catArr[cp] === CAT_ARCHITECT || cat === CAT_ARCHITECT;
            if (cdx * cdx + cdy * cdy > maxStretch2 || (!sameRatchet && !bridgeLink)) chainPrev[i] = -1;
          }
          // If a Living Bridge probe just detached over deep water, retract safely onto nearest dry shore
          if (chainPrev[i] < 0 && !isAerial[i] && geoGrid && geoGrid[pGeoIdx] < -0.05) {
            const shore = this._findDryLandGridNearest(pxI, pyI, 0.01, 0.44, 14);
            px[i] = shore.x;
            py[i] = shore.y;
          }
        }
      }

      const rvDir = rv ? rivalDirs[fac - 1] : null;
      const tMult = specTiers[tier - 1].mult;
      const haulCap = 3.5 * (fac === 0 ? pHaulMult : (rv ? rv._haulCapMult : 1.0)) * statCap[i];
      const isArchiveRecall = fac === 0 && archiveRecall && archiveRecall[i] === 1;
      const haulingHome = isArchiveRecall || cargo[i] >= haulCap || (cargoType[i] === CARGO_SALVAGE && cargo[i] > 0.5) || (isTwilight && fac === 0 && (cargo[i] > 0.5 || xpCarry[i] > 0.5));
      const siphoningVent = !haulingHome && fac === 0 && targetVent[i] >= 0 && targetVent[i] < ventsLen;

      // 4. Inline Stationary Harvester ultra-fast-path (~25 ns/probe — zero method call overhead!)
      let handledWork = false;
      if (!haulingHome && !siphoningVent && action[i] === ACT_HARVEST && (cat !== CAT_SOLDIER) && (cat !== CAT_EXPLORER || fac > 0)) {
        const tn = targetNode[i];
        if (tn >= 0 && tn < nodesLen) {
          const nd = nodes[tn];
          if (nd.amount > 0.1) {
            const dnx = nd.x - pxI, dny = nd.y - pyI;
            if (dnx * dnx + dny * dny <= 0.000156) {
              vx[i] = 0; vy[i] = 0; ang[i] *= 0.85; stuckTimer[i] = 0;
              prevCheckX[i] = pxI; prevCheckY[i] = pyI;
              const harvN = nodeHarvCounts ? nodeHarvCounts[tn] : nodeCounts[tn];
              const crowd = fac === 0 ? (harvN > 1 ? harvN : 1) : 1;
              const isLinkedRatchet = fac === 0 && pRatchet && (chainPrev[i] >= 0 || (isRatchetAnchor && isRatchetAnchor[i] === 1));
              const exp = isLinkedRatchet ? pRatchetExp : pRingExp;
              const crowdMul = crowd === 1 ? 1.0 : Math.pow(crowd, exp - 1);
              const chainBonus = isLinkedRatchet ? 1.10 : 1.0;
              const dirHarv = fac === 0 ? pDirHarv : (rv ? rv._dirHarvestMult : 1.0);
              const effBp = fac === 0 ? bpEff : rvEffBp;
              const rate = gameRes[nd.tier].baseYield * tMult * statYield[i] * (cat === CAT_COLLECTOR ? 1.30 : 1.0) * dirHarv * crowdMul * chainBonus * effBp * (outcomeArr[i] === OUT_ANOMALY ? 0.65 : 1.0);
              const pulled = nd.amount < rate * dt ? nd.amount : rate * dt;
              nd.amount -= pulled;
              this.remainingPlanetMass = this.remainingPlanetMass > pulled ? this.remainingPlanetMass - pulled : 0;
              cargo[i] += pulled;
              cargoType[i] = nd.tier;
              if (nd.owner === -1) nd.owner = fac;
              else if (nd.owner !== fac) nd.contested = true;
              if (fac === 0) {
                this.appliedXp += pulled * pAppXpMul;
                xpCarry[i] += pulled * 0.12;
                if (pulled > 0) this._emitAudio('harvest', pxI, pyI, 0.5 + nd.tier * 0.1, nd.tier, 0.55);
              }
              handledWork = true;
            }
          }
        }
      }

      if (!handledWork) {
        // 5. Cached SoA Goal Fast-Path (covers haulers, harvesters, patrollers, and throttled Soldiers!)
        const gf = goalF[i];
        let tx, ty, stopRad, gFlags;
        const isPatrolCached = (gf & 2) !== 0 && patrolX[i] < 50;
        const isSoldierCached = cat === CAT_SOLDIER && ((i + tickSeq) & 7) !== 0;
        const canUseCachedGoal = (gf & 8) !== 0 && !siphoningVent && !isArchiveRecall && !(fac === 0 && antMillActive)
          && (((gf & 16) !== 0) === haulingHome)
          && (
            (cat === CAT_SOLDIER && isSoldierCached && !haulingHome) ||
            (cat !== CAT_SOLDIER && ((i + tickSeq) & 7) !== 0 && (
              haulingHome ||
              isPatrolCached ||
              (patrolX[i] > 50 && targetNode[i] >= 0 && targetNode[i] < nodesLen && nodes[targetNode[i]].amount > 0.1)
            ))
          );
        if (canUseCachedGoal) {
          tx = goalX[i]; ty = goalY[i]; stopRad = goalR[i]; gFlags = gf & 7;
          if (haulingHome) {
            this._homeX = this._homeCacheX[i]; this._homeY = this._homeCacheY[i]; this._homeCacheIdx = this._homeCacheId[i];
            const dhx = this._homeX - pxI, dhy = this._homeY - pyI;
            if (dhx * dhx + dhy * dhy <= 0.00011025) gFlags |= 1;
          } else if (isPatrolCached) {
            const dpx = tx - pxI, dpy = ty - pyI;
            if (dpx * dpx + dpy * dpy <= 0.000144) gFlags |= 1;
          } else if (cat !== CAT_SOLDIER && targetNode[i] >= 0 && targetNode[i] < nodesLen) {
            const ndC = nodes[targetNode[i]];
            const dnx = ndC.x - pxI, dny = ndC.y - pyI;
            const dReach = stopRad + 0.0025;
            if (dnx * dnx + dny * dny <= dReach * dReach) gFlags |= 1;
          }
        } else {
          this._resolveProbeGoal(i, fac, cat, reqAllowPush | (haulingHome ? 2 : 0) | (siphoningVent ? 4 : 0));
          tx = this._goalTx; ty = this._goalTy; stopRad = this._goalStopRad; gFlags = this._goalFlags;
          goalX[i] = tx; goalY[i] = ty; goalR[i] = stopRad;
          goalF[i] = (gFlags & 7) | 8 | (haulingHome ? 16 : 0);
        }
        const arrivedDirect = (gFlags & 1) !== 0;
        const isPatrolMove = (gFlags & 2) !== 0;
        const isSiegeMove = (gFlags & 4) !== 0;

        if (improvTimer[i] > 0) improvTimer[i] = improvTimer[i] > dt ? improvTimer[i] - dt : 0;
        const dx = tx - pxI, dy = ty - pyI;
        const dist2 = dx * dx + dy * dy;

        if (!arrivedDirect && dist2 > stopRad * stopRad) {
          const dist = Math.sqrt(dist2);
          let speedMod = fac === 0 ? (pBrownoutMul * solarStormSpeed) : 1.0;
          if (isArchiveRecall) speedMod *= 1.35;
          if (fac === 0 && cargoType[i] === CARGO_SALVAGE && pSalvageSlow > 0) speedMod *= (1 - pSalvageSlow);
          if (localStormActive && !(fac === 0 && pStormImmune)) {
            const ldx = pxI - localStorm.x, ldy = pyI - localStorm.y;
            if (ldx * ldx + ldy * ldy < localStormR2) speedMod *= 0.65;
          }
          const trailBoost = (fac === 0 && trailGrid[cell] === 1) ? playerTrailMul : 1.0;
          const expSpeedBoost = (cat === CAT_EXPLORER && ((fac === 0 && dirIsExp) || (rvDir && rvDir.id === 'expansion'))) ? 1.25 : 1.0;
          const improvBoost = improvTimer[i] > 0 ? 1.28 : 1.0;
          const spModSpeed = fac === 0 ? pSpeedBase : (rv ? rv._speedMult : 1.0);

          let vortexSlow = 1.0;
          if (vortexActive && fac > 0) {
            for (let b = 0; b < this.bivouacs.length; b++) {
              const dxV = pxI - this.bivouacs[b].x, dyV = pyI - this.bivouacs[b].y;
              if (dxV * dxV + dyV * dyV < 0.0324) { vortexSlow = 0.75; break; }
            }
            if (vortexSlow === 1.0 && pCount > 0) {
              for (let pk = 0; pk < pCount; pk++) {
                if (_simGeoDist2(pxI, pyI, pings[pk].x, pings[pk].y) < 0.0324) { vortexSlow = 0.75; break; }
              }
            }
          }

          const aerial = isAerial[i] === 1;
          const ridgeF = aerial ? 0 : geoRidgeF[pGeoIdx];
          const ridgeNX = aerial ? 0 : geoRidgeNX[pGeoIdx];
          const ridgeNY = aerial ? 0 : geoRidgeNY[pGeoIdx];
          const gh = !aerial ? geoGrid[pGeoIdx] : 0.1;
          const geoDrag = (gh < -0.04 || gh > 0.48) ? 0.72 : 1.0;
          const baseSpeed = (0.0112 + (cat === CAT_EXPLORER ? 0.0038 : 0) + (cat === CAT_LOGISTIC ? 0.0024 : 0) + (cat === CAT_SOLDIER ? 0.0018 : 0))
            * speedMod * expSpeedBoost * improvBoost * trailBoost * spModSpeed * (1 - ridgeF * 0.28) * geoDrag * statSpeed[i] * vortexSlow;

          // 6. Inline Open-Land Uncontested Fast-Mover (7/8 ticks -> ~35 ns! Isotropic geodesic step + exact wall check!)
          const isCont = gridContested[cell] === 1;
          const scaNext = stuckCheckAge[i] + dt;
          if (!isCont && stuckTimer[i] < 0.8 && ((i + tickSeq) & 7) !== 0 && scaNext < 0.6) {
            const cosLatF = SIM_COS_LAT[ggy];
            const xAspect = SIM_X_ASPECT * (cosLatF > 0.25 ? cosLatF : 0.25);
            const invXAspect = 1.0 / xAspect;
            const gDx = dx * xAspect;
            const gDist = Math.sqrt(gDx * gDx + dy * dy) || 1e-6;
            let dirX = gDx / gDist, dirY = dy / gDist;
            if (ridgeF > 0.15) {
              const sign = (dirX * ridgeNX + dirY * ridgeNY) >= 0 ? 1 : -1;
              dirX = dirX * 0.72 + ridgeNX * sign * 0.28;
              dirY = dirY * 0.72 + ridgeNY * sign * 0.28;
            }
            const weaveAmp = dist < 0.018 ? 0.04 : 0.10;
            const weave = SIM_SIN_LUT[(((timeWeaveBase + i * 1.73) * SIM_RAD_TO_LUT) | 0) & 255] * weaveAmp;
            const wx = dirX - dirY * weave + boidX[i];
            const wy = dirY + dirX * weave + boidY[i];
            const norm = Math.sqrt(wx * wx + wy * wy) || 1;
            dirX = wx / norm; dirY = wy / norm;
            const emFord = haulingHome && stuckTimer[i] >= 4.8;
            const spd = emFord ? baseSpeed * 0.55 : baseSpeed;
            const step = (gDist + 0.004) < (spd * dt) ? (gDist + 0.004) : (spd * dt);
            let wDirX = dirX * invXAspect;
            let wDirY = dirY;
            let nextX = pxI + wDirX * step; if (nextX < -0.95) nextX = -0.95; else if (nextX > 0.95) nextX = 0.95;
            let nextY = pyI + wDirY * step; if (nextY < -0.85) nextY = -0.85; else if (nextY > 0.85) nextY = 0.85;
            let passable = true;
            if (!aerial) {
              let ngx = ((nextX + 1.0) * 128) | 0; if (ngx < 0) ngx = 0; else if (ngx > 255) ngx = 255;
              let ngy = ((nextY + 0.85) * 112.94) | 0; if (ngy < 0) ngy = 0; else if (ngy > 191) ngy = 191;
              const nIdxGeo = (ngy << 8) + ngx;
              const ngh = geoGrid[nIdxGeo];
              const bDepth = fac === 0 ? pBridgeDepth : -0.14;
              const minPassH = chainPrev[i] >= 0 ? bDepth : (emFord ? -0.09 : -0.05);
              const maxPassH = emFord ? 0.52 : 0.48;
              if (ngh < minPassH || ngh > maxPassH) {
                const wNorm = Math.sqrt(wDirX * wDirX + wDirY * wDirY) || 1;
                f64[1] = wDirX / wNorm; f64[2] = wDirY / wNorm; f64[3] = step * wNorm;
                f64[4] = nextX; f64[5] = nextY; f64[6] = minPassH; f64[7] = maxPassH; f64[9] = bDepth;
                this._resolveWallOrBridge(i, fac, cat, nIdxGeo, pGeoIdx, cgx, cgy);
                wDirX = f64[1] * wNorm; wDirY = f64[2] * wNorm; nextX = f64[4]; nextY = f64[5];
                passable = true;
              }
            }
            if (passable) {
              const vxi = wDirX * baseSpeed;
              vx[i] = vxi; vy[i] = wDirY * baseSpeed;
              px[i] = nextX; py[i] = nextY;
              const aCl = vxi * xAspect * 8.5;
              ang[i] = aCl < -0.12 ? -0.12 : (aCl > 0.12 ? 0.12 : aCl);
              stuckCheckAge[i] = scaNext;
            }
          } else {
            f64[1] = dx; f64[2] = dy; f64[3] = dist; f64[4] = baseSpeed;
            f64[5] = ridgeF; f64[6] = ridgeNX; f64[7] = ridgeNY;
            this._steerProbeMove(i, fac, cat, cgx, cgy, pGeoIdx, (haulingHome ? 1 : 0) | (isSiegeMove ? 2 : 0));
          }
        } else if (isPatrolMove || isSiegeMove) {
          if (!isPatrolMove) { vx[i] = 0; vy[i] = 0; }
          stuckTimer[i] = 0;
          prevCheckX[i] = pxI; prevCheckY[i] = pyI;
          goalF[i] = 0;
          if (isPatrolMove) {
            patrolX[i] = 99; patrolY[i] = 99;
            if (cat !== CAT_SOLDIER) {
              this._findBestHome(i, fac, false);
              this._pickNeedTarget(i, fac, cat, this._homeX, this._homeY);
            }
          }
        } else if (haulingHome) {
          const hcIdx = this._homeCacheIdx;
          const hCache = hcIdx >= 0 ? (fac === 0 ? (this.caches[hcIdx] || null) : (rv && rv.caches ? (rv.caches[hcIdx] || null) : null)) : null;
          this._deliverProbeCargo(i, fac, cat, dir, prio, sp, rv, rvDir, rv ? (rv.species || rv.archetype) : null, this._homeX, this._homeY, hCache);
          if (!alive[i]) continue;
        } else if (targetVent[i] >= 0 && fac === 0) {
          vx[i] = 0; vy[i] = 0; ang[i] *= 0.85; stuckTimer[i] = 0;
          prevCheckX[i] = pxI; prevCheckY[i] = pyI;
          action[i] = ACT_SIPHON;
          const vt = vents[targetVent[i]];
          if (cat === CAT_ARCHITECT || this.mods.autoVentRelay) vt.activeRelay = true;
          const pulled = vt.output * this.mods.ventMult * tMult * statYield[i] * bpEff * dt;
          cargo[i] += pulled;
          cargoType[i] = CARGO_ENERGY;
          xpCarry[i] += pulled * 0.10;
        } else {
          this._harvestProbeNode(i, fac, cat, tier);
        }
      }

      if (fac === 0) {
        if (localFocus > 0.15) {
          this.observedFunctions[this.role[i]] += localFocus * dt;
          this.observedCategories[cat] += localFocus * dt;
        }
        if (hasSynergyWork && (((i + tickSeq) & 3) === 0 || this.wrecks.length > 0 || this.blackBoxes.length > 0)) {
          f64[8] = localFocus;
          this._tickPlayerSynergies(i, cat, cgx, cgy, haulingHome ? 1 : 0);
        }
      }

      // O(1) Precomputed _gridContested Combat Gate (exact 3x3 match -> skips ~99% of probes in 1 byte read!)
      if (gridContested[cell] === 1) {
        this._resolveProbeCombat(i, fac, cat, tier, cgx, cgy);
        if (!alive[i]) continue;
      }

      // Automated Structure Construction (staggered 1/16 probes per tick + cheap pre-gates)
      if (!isAerial[i] && ((i + tickSeq) & 15) === 0) {
        if (fac === 0) {
          if (this._buildStructCd <= 0 && this.playerProbeCount >= 14 && (resources.common >= 8 || resources.uncommon >= 4)) {
            this._tryBuildStructure(i, 0, cat, pGeoIdx, null, null);
          }
        } else if (rv && rv._canBuild) {
          this._tryBuildStructure(i, fac, cat, pGeoIdx, rv, rv.species || rv.archetype);
          if (rv.buildStructCd > 0) rv._canBuild = false;
        }
      }

      // Visible 3D Replication start timer countdown (channeling handled in step 3 fast-path!)
      if (fac === 0 && !isArchiveRecall) {
        const pRepSpd = nearDir ? pBaseRepSpd * 1.28 : pBaseRepSpd;
        const nt = repTimer[i] - dt * pRepSpd;
        const clampedNt = nt < -10 ? -10 : nt;
        repTimer[i] = clampedNt;
        if (clampedNt <= 0 && resources.common >= minRepCommon) {
          const actNow = this.action[i];
          if (actNow === ACT_HARVEST || actNow === ACT_SIPHON || this.playerProbeCount < 40 || clampedNt <= -8.0) {
            this._tickPlayerReplication(i, dt, cat, tier, nearDir, senescence, dir, risk, prio, autonomyBoost);
          }
        }
      } else if (rv && rv.alive) {
        const nt = repTimer[i] - dt * rv._repSpeed;
        if (nt <= 0) {
          repTimer[i] = 0;
          if ((rv.mass || 0) >= 3 + tier * 2.8) {
            this._tickRivalReplication(i, dt, tier, rv, rvDir, rv.species || rv.archetype);
          }
        } else {
          repTimer[i] = nt;
        }
      }
    }

    // Strided stationary/working player probe liveVision keepalive (full sweep ~2.2s, zero RNG!)
    const pLen = playerIds.length;
    if (pLen > 0) {
      const batch = Math.min(pLen, Math.max(8, Math.ceil(pLen * dt * 0.45)));
      let cur = this._fogTickCursor % pLen;
      for (let k = 0; k < batch; k++) {
        const idx = playerIds[cur];
        if (++cur >= pLen) cur = 0;
        if (!alive[idx]) continue;
        this.revealFog(px[idx], py[idx], this._probeFogRadius(idx, dir));
      }
      this._fogTickCursor = cur;
    }

    if (this.playerProbeCount === 0 && this.coreHp > 0 && this.bivouacs[0]) {
      this.spawnProbe(this.bivouacs[0].x + 0.004, this.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
      this.logEvent('CORE RESERVES DEPLOYED · REPLACEMENT SEED AWAKENED', this.bivouacs[0].x, this.bivouacs[0].y);
    }
  }

  _shiftRivalPers(rA, nextId, deltaText, reason, col = '#d8a657') {
    if (rA.personality === nextId) return;
    const prev = GAME.personalities[rA.personality]?.label || rA.personality;
    rA.personality = nextId;
    if (!rA.chronicle) rA.chronicle = [];
    rA.chronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: deltaText, reason: `${reason} (${prev} → ${GAME.personalities[nextId].label})` });
    if (rA.chronicle.length > 12) rA.chronicle.length = 12;
    if (rA.drives) {
      if (nextId === 'paranoid') rA.drives.caution = Math.min(100, (rA.drives.caution ?? 30) + 32);
      if (nextId === 'hegemon') rA.drives.hunger = Math.min(100, (rA.drives.hunger ?? 45) + 30);
      if (nextId === 'desperate') rA.drives.plasticity = Math.min(100, (rA.drives.plasticity ?? 40) + 35);
      if (nextId === 'architect') rA.drives.caution = Math.max(15, (rA.drives.caution ?? 30) - 18);
      rA.drives.voracity = rA.drives.hunger;
      rA.drives.paranoia = rA.drives.caution;
    }
    if (this.isRevealed(rA.x, rA.y)) {
      this._pushFloater(rA.x, rA.y, deltaText, col);
      this.logEvent(`${rA.name} shifted: ${prev} → ${GAME.personalities[nextId].label}`, rA.x, rA.y);
    }
  }

  _assimilateRival(winner, loser, rivalFairPhysCap) {
    if (!loser.alive) return;
    loser.alive = false;
    loser.hp = 0;
    loser.assimilatedBy = winner.id;
    winner.probes = Math.min(1200000, Math.round(winner.probes + Math.round(loser.probes * 0.6)));
    winner.mass = (winner.mass || 0) + (loser.mass || 0) * 0.5;
    winner.power = Math.min(8.0, winner.power * 1.25);
    winner.personality = 'hegemon';
    if (!winner.relays) winner.relays = [];
    if (!winner.caches) winner.caches = [];
    if (winner.relays.length < 6 && this._isDryLandPos(loser.x, loser.y, 0.02, 0.44)) {
      winner.relays.push({ x: loser.x, y: loser.y });
    }
    if (loser.caches && loser.caches.length > 0) {
      for (let c = 0; c < Math.min(2, loser.caches.length) && winner.caches.length < 10; c++) {
        winner.caches.push({ x: loser.caches[c].x, y: loser.caches[c].y, stored: 0, cap: loser.caches[c].cap || 120, faction: winner.id });
      }
    }
    // Cleanly reassign or cull loser's physical probes so zero orphaned faction units remain
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    for (let p = 0; p < hw; p++) {
      if (!this.alive[p] || this.faction[p] !== loser.id) continue;
      const winPhys = winner.id < 32 ? this._factionCounts[winner.id] : 0;
      if (winPhys < rivalFairPhysCap) {
        if (loser.id < 32 && this._factionCounts[loser.id] > 0) this._factionCounts[loser.id]--;
        this.faction[p] = winner.id;
        if (winner.id < 32) this._factionCounts[winner.id]++;
        this.targetNode[p] = -1;
      } else {
        const prevW = winner.probes;
        this.killProbe(p);
        winner.probes = prevW;
      }
    }
    for (let n = 0; n < this.nodes.length; n++) {
      if (this.nodes[n].owner === loser.id) this.nodes[n].owner = winner.id;
    }
    if (winner.chronicle) {
      winner.chronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '→ HEGEMON', reason: `Assimilated ${loser.name}` });
      if (winner.chronicle.length > 12) winner.chronicle.length = 12;
    }
    if (this.fxWaves) this.fxWaves.push({ x1: winner.x, y1: winner.y, x2: loser.x, y2: loser.y, color: winner.species?.rivalColor || '#fb923c', ttl: 2.4, maxTtl: 2.4 });
    // M6: Gate rival assimilation broadcasts behind fog-of-war so unseen wars never leak
    if (this.isRevealed(winner.x, winner.y) || this.isRevealed(loser.x, loser.y)) {
      this._pushFloater(winner.x, winner.y, '+ HEGEMON', '#fb923c');
      this._pushLimbAlert(loser.x, loser.y, '#58b8a8', `${loser.name} assimilated`, 'collapse', 10.0);
      this._emitAudio('rival_collapse', loser.x, loser.y, 1.0, loser.id, 0);
      this.logEvent(`RIVAL ASSIMILATION: ${winner.name} (HEGEMON) ABSORBED ${loser.name}`, loser.x, loser.y);
    }
  }

  _tickRivals(dt) {
    const surrenderMult = 1 + this.mods.surrenderBonus + (this.activeGambits.decapitation > 0 ? 0.65 : 0);
    const numRivals = this.rivals.length;
    let aliveRivalsCnt = 0;
    for (let r = 0; r < numRivals; r++) if (this.rivals[r].alive) aliveRivalsCnt++;
    const rivalFairPhysCap = Math.min(1200, Math.floor(5600 / Math.max(1, aliveRivalsCnt)));
    const gW = this._gridW, gH = this._gridH;
    if (!this._siegeCnt) {
      this._siegeCnt = new Int32Array(32);
      this._siegePow = new Float64Array(32);
    }
    const siegeCnt = this._siegeCnt;
    const siegePow = this._siegePow;
    const soldierMult = this.mods.soldierCombatMult || 1.0;

    for (let a = 0; a < numRivals; a++) {
      const rA = this.rivals[a];
      if (!rA.alive) continue;
      const rSp = rA.species || rA.archetype;
      const rPers = GAME.personalities[rA.personality] || GAME.personalities.curious;

      // C1: Clamp HP while a collapse prompt is open for this rival
      if (this.collapsePrompt && this.collapsePrompt.rivalId === rA.id) {
        rA.hp = Math.max(1, rA.hp);
      }

      if (rA.hp < rA.maxHp * 0.72 && rA.personality !== 'paranoid' && rA.personality !== 'desperate') {
        this._shiftRivalPers(rA, 'paranoid', '+ Caution', 'Border attrition below 72% integrity', '#d96b6b');
      } else if ((rA.mass || 0) < 3 && this.windowNum >= 2 && rA.personality !== 'desperate') {
        this._shiftRivalPers(rA, 'desperate', '+ Plasticity', 'Local reserves depleted; risk escalated', '#d8a657');
      } else if (this.windowNum >= 3 && rA.hp >= rA.maxHp * 0.96 && rA.personality !== 'hegemon' && rA.personality !== 'architect') {
        this._shiftRivalPers(rA, 'architect', '− Caution', 'Uncontested expansion steadied architecture', '#58b8a8');
      }

      // Eciton Nomadic Rivals drift strictly across passable dry land (0.02..0.44)!
      if (rSp.nomadic && this._geoGrid) {
        const nx = Math.max(-0.88, Math.min(0.88, rA.x + Math.cos(this.totalTime * 0.12 + a) * 0.0012 * dt));
        const ny = Math.max(-0.74, Math.min(0.74, rA.y + Math.sin(this.totalTime * 0.15 + a) * 0.0012 * dt));
        if (this._isDryLandPos(nx, ny, 0.02, 0.44)) {
          rA.x = nx;
          rA.y = ny;
        }
      }

      // Decision 4A: Equal-Parity Rival Economy, Integer Senescence & E1 Seed Recovery
      if (!rA.logicalMultiplier) rA.logicalMultiplier = 1.0;
      const physCount = rA.id < 32 ? this._factionCounts[rA.id] : 0;
      // Living rival Core deploys replacement seed if all physical probes wiped (mirrors player E1)
      if (physCount === 0 && rA.hp > 0 && this._freeTop > 8) {
        this.spawnProbe(rA.x, rA.y, CAT_COLLECTOR, 1, rA.id, OUT_NORMAL);
      }
      // Physical Collectors haul into rA.mass; offscreen logical probes (> max(8, physCount)) contribute bounded basin yield
      const offscreenProbes = Math.max(0, rA.probes - Math.max(8, physCount));
      const offscreenHarvest = (offscreenProbes > 0 ? Math.min(320, offscreenProbes * 0.012) : 0.05) * (rSp.repBias || 1.0) * (rPers.repMult || 1.0) * (1 + (rA.mods?.harvestFlat || 0)) * this.config.rivalAggression;
      rA.mass = (rA.mass || 0) + offscreenHarvest * dt;
      // Integer-clean senescence attrition (rA.probes ALWAYS stays an exact integer!)
      if (rA.probes > 6) {
        rA.senescenceAccum = (rA.senescenceAccum || 0) + rA.probes * 0.0046 * dt;
        const lost = Math.floor(rA.senescenceAccum);
        if (lost > 0) {
          rA.senescenceAccum -= lost;
          rA.probes = Math.max(6, Math.round(rA.probes - lost));
        }
      }
      if (rA.probes < physCount) rA.probes = physCount;
      rA.probes = Math.round(rA.probes);
      if (physCount > 0) {
        rA.logicalMultiplier = Math.min(8000, Math.max(1.0, rA.probes / physCount));
      }
      rA.power = Math.max(0.8, rA.power * 0.98 + (rSp.combatBias * rPers.combatMult * this.config.rivalAggression) * 0.02);

      // Dry-land fallback Forward Relay ONLY if a landlocked/cove rival has 0 relays despite maturing
      if (!rA.relays) rA.relays = [];
      if (!rA.caches) rA.caches = [];
      if (rA.relays.length === 0 && rA.probes >= 30 && (rA.mass || 0) >= 28 && (rA.buildStructCd || 0) <= 0) {
        const relPos = this._findNearbyDryLand(rA.x, rA.y, 0.09, 0.14, 0.02, 0.44);
        if (this._isDryLandPos(relPos.x, relPos.y, 0.02, 0.44)) {
          rA.mass -= 28;
          rA.relays.push({ x: relPos.x, y: relPos.y });
          rA.buildStructCd = 9.0;
        }
      }

      // Coordinated Rival Raiding Columns (geodesic distances; W2+ aggressive rivals can raid player border/Core!)
      rA.raidTimer = (rA.raidTimer ?? 10) - dt;
      if (rA.raidTimer <= 0) {
        rA.raidTimer = 14 + this.rng.world() * 10;
        let bestTgt = null, bestD2 = 0.56 * 0.56;
        for (let b = 0; b < numRivals; b++) {
          if (b === a || !this.rivals[b].alive) continue;
          const d2 = _simGeoDist2(this.rivals[b].x, this.rivals[b].y, rA.x, rA.y);
          if (d2 < bestD2) { bestD2 = d2; bestTgt = { x: this.rivals[b].x, y: this.rivals[b].y, rivalId: this.rivals[b].id }; }
        }
        // In W2+, aggressive/hegemon/voracious rivals also evaluate raiding nearby player Relays or Core
        if (this.windowNum >= 2 && (rA.personality === 'hegemon' || rA.personality === 'voracious' || rA.personality === 'territorial' || rA.directive === 'aggression')) {
          const raidPlR2 = 0.48 * 0.48;
          for (let b = 0; b < this.bivouacs.length; b++) {
            const bv = this.bivouacs[b];
            const d2 = _simGeoDist2(bv.x, bv.y, rA.x, rA.y);
            if (d2 < raidPlR2 && d2 < bestD2) { bestD2 = d2; bestTgt = { x: bv.x, y: bv.y, rivalId: 0 }; }
          }
        }
        if (!bestTgt) {
          for (let n = 0; n < this.nodes.length; n += 3) {
            const nd = this.nodes[n];
            if (nd.tier < 2 || nd.amount <= 0.1) continue;
            const d2 = _simGeoDist2(nd.x, nd.y, rA.x, rA.y);
            if (d2 < bestD2) { bestD2 = d2; bestTgt = { x: nd.x, y: nd.y }; }
          }
        }
        rA.raidTarget = bestTgt;
      }

      // Unified O(1) Spatial-Grid Physical Siege Scan around rA's Core (handles BOTH Rival-vs-Rival and Player-vs-Rival physically — M5/M6!)
      if (((a + this._tickSeq) & 1) !== 0) continue;
      const siegeDt = dt * 2.0;
      const gridMask = this._gridMask;
      const cgx = Math.max(0, Math.min(gW - 1, ((rA.x + 1.0) * 0.5 * gW) | 0));
      const cgy = Math.max(0, Math.min(gH - 1, ((rA.y + 0.85) / 1.70 * gH) | 0));
      const uLat = rA.y * SIM_LAT_SCALE;
      const uLat2 = uLat * uLat;
      const cosLatA = Math.max(0.28, 1.0 - 0.5 * uLat2 + 0.0416667 * uLat2 * uLat2);
      const rx = Math.min(8, Math.ceil(0.16 / (cosLatA * SIM_X_ASPECT * (2.0 / gW))) + 1);
      const ry = Math.min(5, Math.ceil(0.16 / (1.70 / gH)) + 1);
      const selfAndAberrMask = (1 << (rA.id & 31)) | (1 << 30);
      let hasHostileCell = false;
      for (let oy = -ry; oy <= ry && !hasHostileCell; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        const rowOff = ny * gW;
        for (let ox = -rx; ox <= rx; ox++) {
          const nx = ((cgx + ox) % gW + gW) % gW;
          if ((gridMask[rowOff + nx] & ~selfAndAberrMask) !== 0) { hasHostileCell = true; break; }
        }
      }
      if (!hasHostileCell) {
        if (rA.hp > 0 && rA.hp < rA.maxHp && !(this.collapsePrompt && this.collapsePrompt.rivalId === rA.id)) {
          rA.hp = Math.min(rA.maxHp, rA.hp + 0.20 * siegeDt);
        }
        continue;
      }

      siegeCnt.fill(0);
      siegePow.fill(0);
      let nearbyPlayerTotal = 0;
      let nearbyPlayerPow = 0;
      let nearbyRivalDef = 0;
      const siegeR2 = 0.16 * 0.16;
      for (let oy = -ry; oy <= ry; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        const rowOff = ny * gW;
        for (let ox = -rx; ox <= rx; ox++) {
          const nx = ((cgx + ox) % gW + gW) % gW;
          if (gridMask[rowOff + nx] === 0) continue;
          let i = this._gridHead[rowOff + nx];
          while (i !== -1) {
            if (this.alive[i]) {
              if (_simGeoDist2(this.px[i], this.py[i], rA.x, rA.y) < siegeR2) {
                const f = this.faction[i];
                const tPow = GAME.specTiers[(this.tier[i] || 1) - 1].mult;
                if (f === 0) {
                  nearbyPlayerTotal++;
                  nearbyPlayerPow += (this.cat[i] === CAT_SOLDIER ? 2.8 * soldierMult : 1.0) * tPow;
                } else if (f === rA.id) {
                  nearbyRivalDef += (this.cat[i] === CAT_SOLDIER ? 2.2 : 1.0) * tPow;
                } else if (f > 0 && f < 32) {
                  siegeCnt[f]++;
                  siegePow[f] += (this.cat[i] === CAT_SOLDIER ? 2.6 : 1.0) * tPow;
                }
              }
            }
            i = this._gridNext[i];
          }
        }
      }

      let underSiege = false;
      const rLogM = Math.max(1.0, rA.logicalMultiplier || 1.0);

      // 1) Physical Rival-vs-Rival Siege (M6: requires >= 3 real attacking rival probes at rA's Core — no distance-only drain!)
      let topAttId = -1, topAttScore = 0;
      for (let b = 0; b < numRivals; b++) {
        const rB = this.rivals[b];
        if (!rB.alive || rB.id === rA.id || rB.id >= 32) continue;
        if (siegeCnt[rB.id] >= 3 && siegePow[rB.id] > topAttScore) {
          topAttScore = siegePow[rB.id];
          topAttId = b;
        }
      }
      if (topAttId >= 0) {
        const rB = this.rivals[topAttId];
        const bLogM = Math.max(1.0, rB.logicalMultiplier || 1.0);
        const poolScaleB = Math.pow(rLogM / bLogM, 0.35);
        const attPower = topAttScore * rB.power * (rB.mods?.combatMult || 1.0);
        const defPower = Math.max(6, (nearbyRivalDef * poolScaleB + Math.min(18, rA.probes * 0.008)) * rA.power * (rA.mods?.combatMult || 1.0) * 0.50);
        const rRatio = attPower / defPower;
        if (rRatio > 1.05) {
          underSiege = true;
          const rSiegeDps = Math.min(24.0, (rRatio - 0.95) * 5.2);
          rA.hp -= rSiegeDps * siegeDt;
          if (this.conflicts && this.conflicts.length < 16 && this.rng.combat() < 0.14) {
            const mx = rA.x, my = rA.y;
            if (this.isLiveVisible(mx, my)) {
              this.conflicts.push({
                x: mx, y: my,
                facA: rB.id, facB: rA.id,
                colA: rB.species?.rivalColor || '#fb7185', colB: rSp.rivalColor || '#f5be41', ttl: 2.8
              });
            }
            if (this.isRevealed(rA.x, rA.y)) {
              this._pushLimbAlert(mx, my, '#d99a5b', 'Rival siege', 'skirmish', 6.5);
            }
          }
          if ((rA.hp <= rA.maxHp * 0.22 && rRatio > 1.25) || rA.hp <= 0) {
            if (!(this.collapsePrompt && this.collapsePrompt.rivalId === rA.id)) {
              this._assimilateRival(rB, rA, rivalFairPhysCap);
              continue;
            } else {
              rA.hp = Math.max(1, rA.hp);
            }
          }
        }
      }
      if (!rA.alive) continue;

      // 2) Physical Player vs. Rival Siege (requires >= 3 real physical player probes within 0.16 geodesic radius + revealed Core)
      if (this.isRevealed(rA.x, rA.y) && nearbyPlayerTotal >= 3) {
        const decapMult = this.activeGambits.decapitation > 0 ? 1.65 : 1.0;
        const pLogM = Math.max(1.0, this.logicalMultiplier || 1.0);
        const poolScaleR = Math.pow(rLogM / pLogM, 0.35);
        const localPower = nearbyPlayerPow * this.mods.combatMult * (this.playerSpecies.combatBias || 1.0) * decapMult;
        const rivalDefense = Math.max(8, (nearbyRivalDef * poolScaleR + Math.min(20, rA.probes * 0.008)) * rA.power * (rA.mods?.combatMult || 1.0) * 0.55);
        const ratio = localPower / rivalDefense;
        if (ratio > 1.15) {
          underSiege = true;
          // C1 / R36d: Never damage past 1 HP or auto-resolve while any collapsePrompt or miraclePrompt is open!
          if (this.collapsePrompt || this.miraclePrompt) {
            rA.hp = Math.max(1, rA.hp);
            continue;
          }
          const siegeDps = Math.min(28.0, (ratio - 1.0) * 6.0 * surrenderMult);
          rA.hp -= siegeDps * siegeDt;
          if (rA.hp <= rA.maxHp * 0.22) {
            if (this.interactiveCollapse) {
              rA.hp = Math.max(1, rA.hp);
              this.collapsePrompt = {
                rivalId: rA.id,
                name: rA.name,
                species: rSp,
                personality: GAME.personalities[rA.personality]?.label || rA.personality,
                probes: rA.probes,
                x: rA.x,
                y: rA.y
              };
              this._pushLimbAlert(rA.x, rA.y, '#58b8a8', `${rA.name} collapsing`, 'collapse', 10.0);
              this._emitAudio('rival_collapse', rA.x, rA.y, 1.0, rA.id, 0);
              this.logEvent(`${rA.name} core failing — choose Assimilate or Dismantle`, rA.x, rA.y);
              return;
            }
            // Headless or fallback automatic assimilation
            this._pushLimbAlert(rA.x, rA.y, '#58b8a8', `${rA.name} collapsing`, 'collapse', 10.0);
            this._emitAudio('rival_collapse', rA.x, rA.y, 1.0, rA.id, 0);
            this.collapsePrompt = { rivalId: rA.id };
            this.resolveCollapseChoice('assimilate');
            continue;
          }
        }
      }

      // 3) Passive Core integrity regeneration when unbesieged (M6: 0.20 hp/s)
      if (!underSiege && rA.hp > 0 && rA.hp < rA.maxHp && !(this.collapsePrompt && this.collapsePrompt.rivalId === rA.id)) {
        rA.hp = Math.min(rA.maxHp, rA.hp + 0.20 * siegeDt);
      }
    }

    // O(1) Physical Rival Siege on Player Home Core (bivouacs[0]) — ONCE per tick with gridMask early-out!
    // Contract A.2: Player coreHp takes siege damage ONLY from >= 3 live rival physical probes within 0.12 geodesic radius of bivouacs[0]!
    const core = this.bivouacs && this.bivouacs[0];
    if (core) {
      const gridMask = this._gridMask;
      const cgx = Math.max(0, Math.min(gW - 1, ((core.x + 1.0) * 0.5 * gW) | 0));
      const cgy = Math.max(0, Math.min(gH - 1, ((core.y + 0.85) / 1.70 * gH) | 0));
      const uCore = core.y * SIM_LAT_SCALE;
      const uCore2 = uCore * uCore;
      const cosLatC = Math.max(0.28, 1.0 - 0.5 * uCore2 + 0.0416667 * uCore2 * uCore2);
      const rxC = Math.min(6, Math.ceil(0.12 / (cosLatC * SIM_X_ASPECT * (2.0 / gW))) + 1);
      const ryC = Math.min(4, Math.ceil(0.12 / (1.70 / gH)) + 1);
      const playerMask = (1 << 0) | (1 << 30);
      let hasCoreThreat = false;
      for (let oy = -ryC; oy <= ryC && !hasCoreThreat; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        const rowOff = ny * gW;
        for (let ox = -rxC; ox <= rxC; ox++) {
          const nx = ((cgx + ox) % gW + gW) % gW;
          if ((gridMask[rowOff + nx] & ~playerMask) !== 0) { hasCoreThreat = true; break; }
        }
      }
      if (!hasCoreThreat) {
        if (this.coreHp > 0 && this.coreHp < 100) {
          this.coreHp = Math.min(100, this.coreHp + 0.35 * dt);
          core.hp = this.coreHp;
        }
        return;
      }
      const coreSiegeR2 = 0.12 * 0.12;
      let enemyTotal = 0, enemyPower = 0, defPower = 0;
      for (let oy = -ryC; oy <= ryC; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        const rowOff = ny * gW;
        for (let ox = -rxC; ox <= rxC; ox++) {
          const nx = ((cgx + ox) % gW + gW) % gW;
          if (gridMask[rowOff + nx] === 0) continue;
          let i = this._gridHead[rowOff + nx];
          while (i !== -1) {
            if (this.alive[i]) {
              if (_simGeoDist2(this.px[i], this.py[i], core.x, core.y) < coreSiegeR2) {
                const f = this.faction[i];
                if (f === 0) {
                  defPower += (this.cat[i] === CAT_SOLDIER ? 2.6 * soldierMult : 1.0) * this.logicalMultiplier;
                } else if (f > 0 && f < 255) {
                  const rvE = this.rivals[f - 1];
                  if (rvE && rvE.alive) {
                    enemyTotal++;
                    enemyPower += (this.cat[i] === CAT_SOLDIER ? 2.6 : 1.0) * (rvE.logicalMultiplier || 1.0) * (this._rivalCombatMults[f - 1] || 1.0);
                  }
                }
              }
            }
            i = this._gridNext[i];
          }
        }
      }
      if (enemyTotal >= 3) {
        const playerDef = Math.max(12, defPower * this.mods.combatMult * (this.playerSpecies.combatBias || 1.0));
        const siegeRatio = enemyPower / playerDef;
        if (siegeRatio > 1.15) {
          this.coreHp = Math.max(0, this.coreHp - Math.min(18.0, (siegeRatio - 1.0) * 3.8) * dt);
          core.hp = this.coreHp;
          this._pushLimbAlert(core.x, core.y, '#d96b6b', 'Core under siege', 'skirmish', 6.5);
        }
      } else if (enemyTotal === 0 && this.coreHp > 0 && this.coreHp < 100) {
        this.coreHp = Math.min(100, this.coreHp + 0.35 * dt);
        core.hp = this.coreHp;
      }
    }
  }

  // Coarse offline catch-up simulator (R21, E4, C2): < 500 ms for 24h, capped windowNum, advances alive rivals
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
      this.resources.common += pulled * 0.65;
      this.resources.uncommon += pulled * 0.22;
      this.resources.rare += pulled * 0.10;
      this.resources.exotic += pulled * 0.025;
      this.resources.nevenite += pulled * 0.005;
      const prio = GAME.doctrine.priorities[this.priorityIdx];
      this.schemaXp += pulled * 0.10 * prio.schemaXpMult * this.mods.xpGainMult;
      this.appliedXp += pulled * 0.10 * prio.appliedXpMult * this.mods.xpGainMult;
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

    if (remSec > 0 && this.phase === 'accumulation') {
      const smallSteps = Math.min(40, Math.ceil(remSec / 1.5));
      const dt = remSec / Math.max(1, smallSteps);
      for (let s = 0; s < smallSteps; s++) this.step(dt);
    }
    return { fullCycles, bankedIntrospections: this.bankedIntrospections };
  }

  _encodeFogRle() {
    const fog = this.fog;
    const len = fog.length;
    if (len === 0) return [];
    const out = [fog[0] ? 1 : 0];
    let cur = fog[0] ? 1 : 0;
    let run = 1;
    for (let i = 1; i < len; i++) {
      const v = fog[i] ? 1 : 0;
      if (v === cur) {
        run++;
      } else {
        out.push(run);
        cur = v;
        run = 1;
      }
    }
    out.push(run);
    return out;
  }

  serialize() {
    // Build 6x5 player probe category/tier histogram for faithful respawn on load (C3)
    const probeHist = new Array(30).fill(0);
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    for (let i = 0; i < hw; i++) {
      if (this.alive[i] && this.faction[i] === 0) {
        const c = Math.max(0, Math.min(5, this.cat[i]));
        const t = Math.max(0, Math.min(4, (this.tier[i] || 1) - 1));
        probeHist[c * 5 + t]++;
      }
    }
    const nodeState = [];
    const extraNodes = [];
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (nd.quakeSpawned) {
        extraNodes.push({
          x: Math.round(nd.x * 10000) / 10000,
          y: Math.round(nd.y * 10000) / 10000,
          tier: nd.tier,
          amount: Math.round((nd.amount || 0) * 100) / 100,
          maxAmount: Math.round((nd.maxAmount || nd.amount || 0) * 100) / 100,
          size: nd.size || 1.1,
          maxSlots: nd.maxSlots || 6,
          owner: nd.owner ?? -1,
          contestedWindows: nd.contestedWindows || 0
        });
      } else {
        nodeState.push([
          Math.round((nd.amount || 0) * 100) / 100,
          nd.owner ?? -1,
          nd.contestedWindows || 0
        ]);
      }
    }
    const rivalState = this.rivals.map(r => ({
      id: r.id,
      x: Math.round(r.x * 10000) / 10000,
      y: Math.round(r.y * 10000) / 10000,
      hp: Math.round((r.hp || 0) * 100) / 100,
      maxHp: r.maxHp || 280,
      probes: Math.round(r.probes || 0),
      logicalMultiplier: Math.round((r.logicalMultiplier || 1) * 1000) / 1000,
      mass: Math.round((r.mass || 0) * 100) / 100,
      power: Math.round((r.power || 1) * 1000) / 1000,
      mods: r.mods || null,
      personality: r.personality,
      drives: r.drives ? {
        hunger: Math.round(r.drives.hunger ?? 50),
        caution: Math.round(r.drives.caution ?? 40),
        plasticity: Math.round(r.drives.plasticity ?? 45)
      } : null,
      directive: r.directive,
      relays: Array.isArray(r.relays) ? r.relays.map(rl => ({ x: Math.round(rl.x * 10000) / 10000, y: Math.round(rl.y * 10000) / 10000 })) : [],
      caches: Array.isArray(r.caches) ? r.caches.map(rc => ({ x: Math.round(rc.x * 10000) / 10000, y: Math.round(rc.y * 10000) / 10000, stored: Math.round((rc.stored || 0) * 10) / 10, cap: rc.cap || 120, faction: r.id })) : [],
      alive: Boolean(r.alive),
      assimilatedBy: r.assimilatedBy ?? -1,
      dismantled: Boolean(r.dismantled),
      lastSeen: r.lastSeen || null,
      chronicle: Array.isArray(r.chronicle) ? r.chronicle.slice(0, 12) : []
    }));

    const introspectionPending = (this.phase === 'introspection' && this.introspectionPools)
      ? {
          accIds: (this.introspectionPools.accumulation || []).map(c => c.id),
          hivIds: (this.introspectionPools.hivemind || []).map(c => c.id),
          bpItems: (this.introspectionPools.blueprint || []).map(c => c.kind === 'blueprint_gamble' ? { kind: 'blueprint_gamble', bpId: c.bpId } : { id: c.id }),
          picks: {
            accumulation: Array.isArray(this.introspectionPicks?.accumulation) ? [...this.introspectionPicks.accumulation] : [],
            hivemind: Array.isArray(this.introspectionPicks?.hivemind) ? [...this.introspectionPicks.hivemind] : [],
            blueprint: Array.isArray(this.introspectionPicks?.blueprint) ? [...this.introspectionPicks.blueprint] : []
          },
          rerolls: this.introspectionRerolls ? { ...this.introspectionRerolls } : { accumulation: -1, hivemind: -1, blueprint: -1 }
        }
      : null;

    this._syncBankedQueue();
    const rngState = {
      main: this.rand.getState(),
      world: this.rng.world.getState(),
      improv: this.rng.improv.getState(),
      combat: this.rng.combat.getState(),
      swarm: this.rng.swarm.getState(),
      weather: this.rng.weather.getState(),
      draft: this.rng.draft.getState(),
      space: this.rng.space.getState()
    };

    return JSON.stringify({
      v: 2,
      seed: this.seed,
      savedAt: Date.now(),
      config: this.config,
      phase: this.phase,
      phaseTime: Math.round((this.phaseTime || 0) * 100) / 100,
      totalTime: Math.round((this.totalTime || 0) * 100) / 100,
      coreHp: Math.round((this.coreHp ?? 100) * 100) / 100,
      autoCycle: Boolean(this.autoCycle),
      bankedIntrospections: this.bankedIntrospections || 0,
      bankedDraftQueue: this.bankedDraftQueue.slice(0, GAME.memory.maxBankedIntrospections).map(b => ({
        windowNum: b.windowNum,
        era: b.era
      })),
      currentDraftEra: this.currentDraftEra || this.getEraForWindow(this.windowNum),
      _currentDraftIsBanked: Boolean(this._currentDraftIsBanked),
      directiveLocked: Boolean(this.directiveLocked),
      orbitalMiningUnlocked: Boolean(this.orbitalMiningUnlocked),
      firstMiracleSeen: Boolean(this.firstMiracleSeen),
      bpSeq: this.bpSeq || 2,
      windowNum: this.windowNum,
      scaleTier: this.scaleTier,
      resources: this.resources,
      discoveredResources: this.discoveredResources,
      remainingPlanetMass: this.remainingPlanetMass,
      logicalMultiplier: this.logicalMultiplier,
      schemaXp: this.schemaXp,
      appliedXp: this.appliedXp,
      capacityCards: this.capacityCards,
      decayCut: this.decayCut,
      riskIdx: this.riskIdx,
      priorityIdx: this.priorityIdx,
      mods: this.mods,
      directiveMastery: this.directiveMastery,
      windowDirective: this.windowDirective,
      archivedBlueprints: this.archivedBlueprints,
      volatileBuffer: this.volatileBuffer,
      activeTrials: this.activeTrials,
      metaInsights: this.metaInsights,
      appliedCards: this.appliedCards,
      ownedUniqueIds: Array.from(this.ownedUniqueIds || []),
      caches: this.caches,
      bivouacs: this.bivouacs,
      energy: this.energy,
      energyCap: this.energyCap,
      lowOrbitUnlocked: this.lowOrbitUnlocked,
      nearOrbitUnlocked: this.nearOrbitUnlocked,
      exhaustion: this.exhaustion || 0,
      aggressionStreak: this.aggressionStreak || 0,
      gambleFailStreak: this.gambleFailStreak || 0,
      failureSchemaXpThisWindow: this.failureSchemaXpThisWindow || 0,
      fragmentationMemory: this.fragmentationMemory || 0,
      convergenceState: this.convergenceState || 'contested',
      convergenceRoute: this.convergenceRoute || null,
      launched: Boolean(this.launched),
      spaceTransition: this.spaceTransition || null,
      rngState,
      nodeState,
      extraNodes,
      fogRle: this._encodeFogRle(),
      rivals: rivalState,
      probeHist,
      introspectionPending
    });
  }

  static safeLoad(rawJson) {
    try {
      const data = JSON.parse(rawJson);
      if (!data || data.v !== 2 || typeof data.seed !== 'number' || !Number.isFinite(data.seed)) return null;
      const numClamp = (v, lo, hi, fb) => (typeof v === 'number' && Number.isFinite(v)) ? Math.max(lo, Math.min(hi, v)) : fb;
      const rawCfg = (data.config && typeof data.config === 'object' && !Array.isArray(data.config)) ? data.config : {};
      const safeCfg = {
        worldSize: numClamp(rawCfg.worldSize, 0.6, 1.6, GAME.presets.standard.worldSize),
        rivalAggression: numClamp(rawCfg.rivalAggression, 0.4, 2.0, GAME.presets.standard.rivalAggression),
        richness: numClamp(rawCfg.richness, 0.5, 2.0, GAME.presets.standard.richness),
        stormRate: numClamp(rawCfg.stormRate, 0.0, 2.5, GAME.presets.standard.stormRate),
        volatility: numClamp(rawCfg.volatility, 0.4, 2.5, GAME.presets.standard.volatility),
        decayRate: numClamp(rawCfg.decayRate, 0.2, 2.5, GAME.presets.standard.decayRate),
        playerSpecies: (typeof rawCfg.playerSpecies === 'string' && (rawCfg.playerSpecies === 'random' || GAME.species.some(s => s.id === rawCfg.playerSpecies)))
          ? rawCfg.playerSpecies
          : GAME.presets.standard.playerSpecies
      };
      const eng = new NMBEngine(data.seed >>> 0, safeCfg);
      eng.windowNum = Math.round(numClamp(data.windowNum, 1, 9999, 1));
      eng.scaleTier = Math.round(numClamp(data.scaleTier, 0, 3, 0));
      eng.totalTime = numClamp(data.totalTime, 0, 1e9, 0);
      eng.coreHp = numClamp(data.coreHp, data.phase === 'core_reset' ? 0 : 1, 100, 100);
      eng.autoCycle = Boolean(data.autoCycle);
      const validEras = new Set(['early', 'mid', 'late']);
      eng.bankedDraftQueue = [];
      if (Array.isArray(data.bankedDraftQueue)) {
        for (const item of data.bankedDraftQueue) {
          if (eng.bankedDraftQueue.length >= GAME.memory.maxBankedIntrospections) break;
          if (!item || typeof item !== 'object') continue;
          const wn = Math.round(numClamp(item.windowNum, 1, 9999, eng.windowNum));
          const era = (typeof item.era === 'string' && validEras.has(item.era)) ? item.era : eng.getEraForWindow(wn);
          eng.bankedDraftQueue.push({ windowNum: wn, era });
        }
      }
      const rawBankedCount = Math.round(numClamp(data.bankedIntrospections, 0, GAME.memory.maxBankedIntrospections, eng.bankedDraftQueue.length));
      while (eng.bankedDraftQueue.length < rawBankedCount) {
        eng.bankedDraftQueue.push({ windowNum: eng.windowNum, era: eng.getEraForWindow(eng.windowNum) });
      }
      eng.bankedIntrospections = eng.bankedDraftQueue.length;
      eng.currentDraftEra = (typeof data.currentDraftEra === 'string' && validEras.has(data.currentDraftEra))
        ? data.currentDraftEra
        : eng.getEraForWindow(eng.windowNum);
      eng._currentDraftIsBanked = Boolean(data._currentDraftIsBanked);
      eng.exhaustion = numClamp(data.exhaustion, 0, 1, 0);
      eng.aggressionStreak = Math.round(numClamp(data.aggressionStreak, 0, 999, 0));
      eng.gambleFailStreak = Math.round(numClamp(data.gambleFailStreak, 0, 20, 0));
      eng.failureSchemaXpThisWindow = numClamp(data.failureSchemaXpThisWindow, 0, 40, 0);
      eng.fragmentationMemory = numClamp(data.fragmentationMemory, 0, 500, 0);
      const validConvStates = new Set(['contested', 'converging', 'split', 'sabotage', 'converged']);
      eng.convergenceState = (typeof data.convergenceState === 'string' && validConvStates.has(data.convergenceState))
        ? data.convergenceState
        : 'contested';
      const validConvRoutes = new Set(['hegemony', 'metabolic', 'cognitive']);
      eng.convergenceRoute = (typeof data.convergenceRoute === 'string' && validConvRoutes.has(data.convergenceRoute))
        ? data.convergenceRoute
        : null;
      eng.launched = Boolean(data.launched);
      if (data.spaceTransition && typeof data.spaceTransition === 'object' && !Array.isArray(data.spaceTransition)) {
        const st = data.spaceTransition;
        eng.spaceTransition = {
          v: Math.round(numClamp(st.v, 1, 10, 1)),
          route: (typeof st.route === 'string' && validConvRoutes.has(st.route)) ? st.route : null,
          crustMass: numClamp(st.crustMass, 0, 1e12, 0),
          level: Math.round(numClamp(st.level, 1, 999, 1)),
          holdouts: Math.round(numClamp(st.holdouts, 0, 16, 0)),
          archivedBlueprints: Math.round(numClamp(st.archivedBlueprints, 0, 100, 0))
        };
      } else {
        eng.spaceTransition = null;
      }
      eng.directiveLocked = Boolean(data.directiveLocked);
      eng.directivePrompt = !eng.directiveLocked;
      eng.orbitalMiningUnlocked = Boolean(data.orbitalMiningUnlocked);
      eng.firstMiracleSeen = Boolean(data.firstMiracleSeen);

      if (data.resources && typeof data.resources === 'object') {
        for (const r of GAME.resources) {
          eng.resources[r.id] = numClamp(data.resources[r.id], 0, 1e12, eng.resources[r.id]);
        }
      }
      if (data.discoveredResources && typeof data.discoveredResources === 'object') {
        for (const r of GAME.resources) {
          if (r.id in data.discoveredResources) eng.discoveredResources[r.id] = Boolean(data.discoveredResources[r.id]);
        }
      }
      eng.remainingPlanetMass = numClamp(data.remainingPlanetMass, 0, eng.initialPlanetMass, eng.initialPlanetMass);
      eng.schemaXp = numClamp(data.schemaXp, 0, 1e12, 0);
      eng.appliedXp = numClamp(data.appliedXp, 0, 1e12, 0);
      eng._windowXpStart = eng.schemaXp + eng.appliedXp;
      eng.capacityCards = numClamp(data.capacityCards, 0, 5000, 0);
      eng.decayCut = numClamp(data.decayCut, -0.3, 0.65, 0);
      eng.riskIdx = Math.round(numClamp(data.riskIdx, 0, 2, 1));
      eng.priorityIdx = Math.round(numClamp(data.priorityIdx, 0, 2, 1));

      if (data.mods && typeof data.mods === 'object' && !Array.isArray(data.mods)) {
        const modBounds = {
          ratchetExp: [1.0, 2.5], haulMult: [0.4, 12], haulCapFlat: [0, 20], xpRelayMult: [0.2, 12],
          fidelityFlat: [-0.5, 2.0], repMult: [0.4, 12], xpGainMult: [0.2, 12], diagSpeed: [0.2, 12],
          combatMult: [0.35, 12], soldierCombatMult: [0.35, 12], surrenderBonus: [0, 10], orbitMult: [0.2, 12],
          directorRadius: [0.05, 0.45], revBonus: [-0.75, 12], aberrRisk: [0, 5], bonusSlots: [0, 40],
          harvestFlat: [0, 20], ventMult: [0.2, 12], energyDrainCut: [-0.6, 0.6], sensorBonus: [0, 10],
          speedBonus: [-0.45, 3.0], salvageBonus: [0, 12], masteryXpMult: [0, 12], driftCut: [0, 0.6],
          lifespanMult: [0.3, 6.0], chokeBonus: [0, 10], pingCdCut: [0, 0.6], quorumCapMult: [1.0, 4.0],
          shockCut: [0, 0.8], blackBoxLifeMult: [1.0, 4.0], salvageHaulSlow: [0, 0.5], volatileRevBonus: [0, 12]
        };
        for (const k of Object.keys(eng.mods)) {
          if (typeof eng.mods[k] === 'boolean' && typeof data.mods[k] === 'boolean') {
            eng.mods[k] = data.mods[k];
          } else if (typeof eng.mods[k] === 'number' && typeof data.mods[k] === 'number' && Number.isFinite(data.mods[k])) {
            const b = modBounds[k];
            eng.mods[k] = b ? numClamp(data.mods[k], b[0], b[1], eng.mods[k]) : numClamp(data.mods[k], -10, 50, eng.mods[k]);
          }
        }
      }
      if (data.directiveMastery && typeof data.directiveMastery === 'object') {
        for (const d of GAME.directives) {
          eng.directiveMastery[d.id] = numClamp(data.directiveMastery[d.id], 0, 1e6, eng.directiveMastery[d.id]);
        }
      }
      if (typeof data.windowDirective === 'string' && GAME.directives.some(d => d.id === data.windowDirective)) {
        eng.windowDirective = data.windowDirective;
      }
      const sanitizeBp = (bp) => (bp && typeof bp === 'object' && typeof bp.id === 'string') ? {
        ...bp,
        cost: numClamp(bp.cost, 1, 500, 18),
        efficiency: numClamp(bp.efficiency, 0.5, 5.0, 1.1),
        decay: numClamp(bp.decay, 0.05, 1.0, 1.0),
        diagProgress: numClamp(bp.diagProgress, 0, 1.0, 0),
        anomalyDelta: numClamp(bp.anomalyDelta, -0.5, 0.5, 0)
      } : null;
      eng.archivedBlueprints = Array.isArray(data.archivedBlueprints) ? data.archivedBlueprints.map(sanitizeBp).filter(Boolean) : [];
      eng.volatileBuffer = Array.isArray(data.volatileBuffer) ? data.volatileBuffer.map(sanitizeBp).filter(Boolean) : [];
      if (Array.isArray(data.activeTrials)) {
        eng.activeTrials = data.activeTrials.map(sanitizeBp).filter(Boolean).slice(0, GAME.memory.maxActiveTrials);
      }
      // Rebase bpSeq above saved bpSeq and all loaded BP-<n> IDs so reloaded blueprints never collide
      let maxBpNum = Math.round(numClamp(data.bpSeq, 2, 1e7, eng.bpSeq || 2));
      for (const list of [eng.archivedBlueprints, eng.volatileBuffer, eng.activeTrials]) {
        for (const bp of list) {
          const m = /^BP-(\d+)$/.exec(bp.id);
          if (m) {
            const n = parseInt(m[1], 10);
            if (Number.isFinite(n) && n + 1 > maxBpNum) maxBpNum = n + 1;
          }
        }
      }
      eng.bpSeq = maxBpNum;

      if (data.metaInsights && typeof data.metaInsights === 'object') {
        eng.metaInsights = {
          planetsConquered: Math.round(numClamp(data.metaInsights.planetsConquered, 0, 1e6, 0)),
          resets: Math.round(numClamp(data.metaInsights.resets, 0, 1e6, 0)),
          permanentCapacity: numClamp(data.metaInsights.permanentCapacity, 0, 1e5, 0),
          fidelityFloor: numClamp(data.metaInsights.fidelityFloor, 0, 0.35, 0),
          worldsSeeded: Array.isArray(data.metaInsights.worldsSeeded) ? data.metaInsights.worldsSeeded.slice(-50) : []
        };
      }
      eng.appliedCards = Array.isArray(data.appliedCards)
        ? data.appliedCards
            .filter(c => c && typeof c.id === 'string')
            .map(c => ({
              id: c.id,
              title: String(c.title || c.id),
              pool: String(c.pool || 'core'),
              tag: String(c.tag || 'Core'),
              rarity: String(c.rarity || 'Core')
            }))
        : [];
      eng.ownedUniqueIds = new Set(
        Array.isArray(data.ownedUniqueIds) ? data.ownedUniqueIds.filter(id => typeof id === 'string') : []
      );

      // Restore node depletion & ownership (C3) without overwriting remainingPlanetMass (preserves initial crust scale + offline depletion)
      if (Array.isArray(data.nodeState) && data.nodeState.length > 0) {
        const nCount = Math.min(data.nodeState.length, eng.nodes.length);
        for (let n = 0; n < nCount; n++) {
          const st = data.nodeState[n];
          if (Array.isArray(st)) {
            const nd = eng.nodes[n];
            nd.amount = numClamp(st[0], 0, nd.maxAmount || 1e6, nd.amount);
            nd.owner = (typeof st[1] === 'number' && Number.isFinite(st[1])) ? Math.round(st[1]) : -1;
            nd.contestedWindows = Math.round(numClamp(st[2], 0, 10, 0));
          }
        }
      }
      if (Array.isArray(data.extraNodes) && data.extraNodes.length > 0) {
        for (let k = 0; k < data.extraNodes.length && eng.nodes.length < 1400; k++) {
          const ex = data.extraNodes[k];
          if (!ex || typeof ex !== 'object' || !Number.isFinite(ex.x) || !Number.isFinite(ex.y)) continue;
          const newId = eng.nodes.length;
          const maxAmt = numClamp(ex.maxAmount, 10, 1e6, 1200);
          eng.nodes.push({
            id: newId,
            x: numClamp(ex.x, -0.95, 0.95, 0),
            y: numClamp(ex.y, -0.84, 0.84, 0),
            tier: Math.round(numClamp(ex.tier, 0, 4, 2)),
            amount: numClamp(ex.amount, 0, maxAmt, maxAmt),
            maxAmount: maxAmt,
            size: numClamp(ex.size, 0.6, 2.5, 1.15),
            maxSlots: Math.round(numClamp(ex.maxSlots, 3, 20, 6)),
            chokepoint: true,
            owner: (typeof ex.owner === 'number' && Number.isFinite(ex.owner)) ? Math.round(ex.owner) : -1,
            contested: false,
            contestedWindows: Math.round(numClamp(ex.contestedWindows, 0, 10, 0)),
            quakeSpawned: true
          });
          eng._addNodeToGrid(newId);
        }
      }

      // Restore Bivouacs & Caches
      if (Array.isArray(data.bivouacs) && data.bivouacs.length > 0) {
        const validBiv = data.bivouacs
          .filter(b => b && Number.isFinite(b.x) && Number.isFinite(b.y))
          .map((b, idx) => ({
            x: numClamp(b.x, -0.95, 0.95, 0),
            y: numClamp(b.y, -0.84, 0.84, 0),
            hp: numClamp(b.hp, 0, 100, idx === 0 ? eng.coreHp : 100),
            kind: b.kind || (idx === 0 ? 'core' : 'relay')
          }));
        if (validBiv.length > 0) {
          validBiv[0].hp = eng.coreHp;
          eng.bivouacs = validBiv;
        }
      }
      if (Array.isArray(data.caches)) {
        eng.caches = data.caches
          .filter(c => c && Number.isFinite(c.x) && Number.isFinite(c.y))
          .map(c => ({
            x: numClamp(c.x, -0.95, 0.95, 0),
            y: numClamp(c.y, -0.84, 0.84, 0),
            stored: numClamp(c.stored, 0, 1e6, 0),
            cap: numClamp(c.cap, 20, 1e5, 120),
            faction: c.faction ?? 0
          }));
      }

      // Restore Fog-of-War RLE (C3) before re-lighting live structures/probes
      if (Array.isArray(data.fogRle) && data.fogRle.length >= 2) {
        eng.fog.fill(0);
        eng.liveVision.fill(0);
        let val = data.fogRle[0] ? 1 : 0;
        let ptr = 0;
        const fLen = eng.fog.length;
        for (let r = 1; r < data.fogRle.length && ptr < fLen; r++) {
          const run = Math.max(0, Math.min(fLen - ptr, Math.round(Number(data.fogRle[r]) || 0)));
          if (val === 1 && run > 0) eng.fog.fill(1, ptr, ptr + run);
          ptr += run;
          val = val ? 0 : 1;
        }
        eng.fogDirty = true;
      }
      if (eng.bivouacs[0]) eng.revealFog(eng.bivouacs[0].x, eng.bivouacs[0].y, 0.052);
      for (let b = 1; b < eng.bivouacs.length; b++) eng.revealFog(eng.bivouacs[b].x, eng.bivouacs[b].y, 0.044);
      for (const c of eng.caches) eng.revealFog(c.x, c.y, 0.028);

      const sanitizeChronicle = (arr) => {
        if (!Array.isArray(arr)) return [];
        const out = [];
        for (const item of arr) {
          if (out.length >= 12) break;
          if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
          out.push({
            w: Math.round(numClamp(item.w, 1, 9999, eng.windowNum)),
            t: Math.round(numClamp(item.t, 0, 1e9, 0)),
            delta: typeof item.delta === 'string' ? item.delta.slice(0, 64) : '',
            reason: typeof item.reason === 'string' ? item.reason.slice(0, 160) : ''
          });
        }
        return out;
      };

      const sanitizeLastSeen = (ls, fallbackPers) => {
        if (!ls || typeof ls !== 'object' || Array.isArray(ls)) return null;
        return {
          hpPct: Math.round(numClamp(ls.hpPct, 0, 100, 100)),
          probes: Math.round(numClamp(ls.probes, 0, 1200000, 1)),
          relays: Math.round(numClamp(ls.relays, 0, 16, 0)),
          caches: Math.round(numClamp(ls.caches, 0, 32, 0)),
          windowNum: Math.round(numClamp(ls.windowNum, 1, 9999, eng.windowNum)),
          t: Math.round(numClamp(ls.t, 0, 1e9, 0)),
          personality: (typeof ls.personality === 'string' && GAME.personalities[ls.personality]) ? ls.personality : fallbackPers,
          drives: (ls.drives && typeof ls.drives === 'object' && !Array.isArray(ls.drives))
            ? {
                hunger: Math.round(numClamp(ls.drives.hunger, 0, 100, 50)),
                caution: Math.round(numClamp(ls.drives.caution, 0, 100, 40)),
                plasticity: Math.round(numClamp(ls.drives.plasticity, 0, 100, 45))
              }
            : null,
          chronicle: sanitizeChronicle(ls.chronicle)
        };
      };

      // Restore Rivals & Reconcile Rival Physical Probes (C3)
      if (Array.isArray(data.rivals) && data.rivals.length > 0) {
        const byId = new Map();
        for (const rs of data.rivals) if (rs && typeof rs.id === 'number') byId.set(rs.id, rs);
        // Clear default constructor rival probes before repopulating exact saved state
        for (let p = 0; p < eng._highWaterSlot; p++) {
          if (eng.alive[p] && eng.faction[p] > 0) eng.killProbe(p);
        }
        eng.wrecks = [];
        for (const rv of eng.rivals) {
          const rs = byId.get(rv.id);
          if (!rs) continue;
          rv.x = numClamp(rs.x, -0.95, 0.95, rv.x);
          rv.y = numClamp(rs.y, -0.84, 0.84, rv.y);
          rv.maxHp = numClamp(rs.maxHp, 50, 2000, rv.maxHp || 280);
          rv.hp = numClamp(rs.hp, 0, rv.maxHp, rv.hp);
          rv.probes = Math.round(numClamp(rs.probes, 0, 1200000, rv.probes));
          rv.logicalMultiplier = numClamp(rs.logicalMultiplier, 1.0, 8000, 1.0);
          rv.mass = numClamp(rs.mass, 0, 1e9, rv.mass || 0);
          rv.power = numClamp(rs.power, 0.2, 8.0, rv.power || 1.0);
          if (rs.mods && typeof rs.mods === 'object' && rv.mods) {
            for (const mk of Object.keys(rv.mods)) {
              if (typeof rs.mods[mk] === 'number' && Number.isFinite(rs.mods[mk])) rv.mods[mk] = rs.mods[mk];
            }
          }
          if (typeof rs.personality === 'string' && GAME.personalities[rs.personality]) rv.personality = rs.personality;
          if (rs.drives && typeof rs.drives === 'object' && !Array.isArray(rs.drives) && rv.drives) {
            rv.drives.hunger = Math.round(numClamp(rs.drives.hunger, 0, 100, rv.drives.hunger));
            rv.drives.caution = Math.round(numClamp(rs.drives.caution, 0, 100, rv.drives.caution));
            rv.drives.plasticity = Math.round(numClamp(rs.drives.plasticity, 0, 100, rv.drives.plasticity));
            rv.drives.voracity = rv.drives.hunger;
            rv.drives.paranoia = rv.drives.caution;
          }
          if (typeof rs.directive === 'string' && GAME.directives.some(d => d.id === rs.directive)) rv.directive = rs.directive;
          rv.relays = Array.isArray(rs.relays)
            ? rs.relays.filter(rl => rl && Number.isFinite(rl.x) && Number.isFinite(rl.y)).slice(0, 8).map(rl => ({ x: numClamp(rl.x, -0.95, 0.95, rv.x), y: numClamp(rl.y, -0.84, 0.84, rv.y) }))
            : [];
          rv.caches = Array.isArray(rs.caches)
            ? rs.caches.filter(rc => rc && Number.isFinite(rc.x) && Number.isFinite(rc.y)).slice(0, 12).map(rc => ({ x: numClamp(rc.x, -0.95, 0.95, rv.x), y: numClamp(rc.y, -0.84, 0.84, rv.y), stored: numClamp(rc.stored, 0, 1e5, 0), cap: numClamp(rc.cap, 20, 1e5, 120), faction: rv.id }))
            : [];
          rv.alive = Boolean(rs.alive);
          rv.assimilatedBy = (typeof rs.assimilatedBy === 'number' && Number.isFinite(rs.assimilatedBy)) ? Math.round(rs.assimilatedBy) : -1;
          rv.dismantled = Boolean(rs.dismantled);
          rv.lastSeen = sanitizeLastSeen(rs.lastSeen, rv.personality);
          if (Array.isArray(rs.chronicle)) rv.chronicle = sanitizeChronicle(rs.chronicle);
          if (rv.alive && rv.probes > 0) {
            const wantPhys = Math.min(24, Math.max(1, rv.probes));
            const anchors = [{ x: rv.x, y: rv.y }, ...rv.relays];
            for (let k = 0; k < wantPhys; k++) {
              const anc = anchors[k % anchors.length];
              const ang = k * 2.39996;
              const catPick = k % 4 === 0 ? CAT_SOLDIER : (k % 5 === 1 ? CAT_EXPLORER : (k % 5 === 2 ? CAT_LOGISTIC : CAT_COLLECTOR));
              eng.spawnProbe(anc.x + Math.cos(ang) * 0.012, anc.y + Math.sin(ang) * 0.009, catPick, 1, rv.id, OUT_NORMAL);
            }
            const actualPhys = rv.id < 32 ? eng._factionCounts[rv.id] : wantPhys;
            if (actualPhys > 0) rv.logicalMultiplier = Math.min(8000, Math.max(1.0, rv.probes / actualPhys));
          }
        }
      }

      // Respawn player probes from saved category/tier histogram (C3)
      if (Array.isArray(data.probeHist) && data.probeHist.length === 30) {
        for (let p = 0; p < eng._highWaterSlot; p++) {
          if (eng.alive[p] && eng.faction[p] === 0) eng.killProbe(p);
        }
        eng.blackBoxes = [];
        if (eng.cairns && eng.cairns[0]) { eng.cairns[0].mass = 0; eng.cairns[0].husks = 0; }
        let totalWant = 0;
        for (let k = 0; k < 30; k++) totalWant += Math.max(0, Math.round(Number(data.probeHist[k]) || 0));
        const capSpawn = Math.min(650, totalWant);
        const scale = totalWant > capSpawn && totalWant > 0 ? capSpawn / totalWant : 1.0;
        const anchors = eng.bivouacs.length > 0 ? eng.bivouacs : [{ x: 0, y: 0 }];
        let spawned = 0;
        for (let c = 0; c < 6; c++) {
          for (let t = 0; t < 5; t++) {
            const rawN = Math.max(0, Math.round(Number(data.probeHist[c * 5 + t]) || 0));
            const n = Math.min(capSpawn - spawned, Math.round(rawN * scale));
            for (let k = 0; k < n; k++) {
              const anc = anchors[spawned % anchors.length];
              const ang = spawned * 2.39996;
              const rad = 0.005 + (spawned % 9) * 0.0014;
              eng.spawnProbe(anc.x + Math.cos(ang) * rad, anc.y + Math.sin(ang) * rad * 0.72, c, t + 1, 0, OUT_NORMAL);
              spawned++;
            }
          }
        }
        if (eng.playerProbeCount === 0 && eng.coreHp > 0 && eng.bivouacs[0]) {
          eng.spawnProbe(eng.bivouacs[0].x + 0.004, eng.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
        }
      }

      // Restore logicalMultiplier AFTER respawning probes so overflow never distorts it
      eng.logicalMultiplier = numClamp(data.logicalMultiplier, 1.0, 25000, 1.0);
      eng.energyCap = numClamp(data.energyCap, 40, 400, eng.energyCap);
      eng.energy = numClamp(data.energy, 0, eng.energyCap, eng.energy);
      eng.lowOrbitUnlocked = Boolean(data.lowOrbitUnlocked || eng.scaleTier >= 2);
      eng.nearOrbitUnlocked = Boolean(data.nearOrbitUnlocked || eng.scaleTier >= 3);

      // C3 / MAJOR #5: Preserve terminal states AND in-progress Introspection drafts without double-applying Mastery XP or decay
      if (data.phase === 'victory' || data.phase === 'core_reset') {
        eng.phase = data.phase;
      } else if (data.phase === 'introspection') {
        eng.phase = 'introspection';
        const pend = data.introspectionPending && typeof data.introspectionPending === 'object' ? data.introspectionPending : null;
        const mapById = (arr) => new Map(arr.map(c => [c.id, c]));
        const accMap = mapById(GAME.accumulationPool);
        const hivMap = mapById(GAME.hivemindPool);
        const bpMap = mapById(GAME.blueprintPool);
        const fillPool = (savedIds, srcArr, mapObj) => {
          const out = [];
          const seen = new Set();
          if (Array.isArray(savedIds)) {
            for (const id of savedIds) {
              const card = typeof id === 'string' ? mapObj.get(id) : null;
              if (card && !seen.has(card.id) && out.length < 5) { out.push(card); seen.add(card.id); }
            }
          }
          if (out.length < 5) {
            const avail = srcArr.filter(c => !seen.has(c.id) && (!c.unique || !eng.ownedUniqueIds.has(c.id)));
            for (const c of eng._sampleUnique(avail.length >= 5 - out.length ? avail : srcArr.filter(x => !seen.has(x.id)), 5 - out.length)) {
              out.push(c); seen.add(c.id);
            }
          }
          return out;
        };
        const accOffers = fillPool(pend?.accIds, GAME.accumulationPool, accMap);
        const hivOffers = fillPool(pend?.hivIds, GAME.hivemindPool, hivMap);
        const bpOffers = [];
        const bpSeen = new Set();
        const freeCap = Math.max(0, eng.getEffectiveCapacity() - eng.getArchiveUsed());
        if (Array.isArray(pend?.bpItems)) {
          for (const it of pend.bpItems) {
            if (!it || typeof it !== 'object' || bpOffers.length >= 5) continue;
            if (it.kind === 'blueprint_gamble' && typeof it.bpId === 'string') {
              const topBp = eng.volatileBuffer.find(b => b.id === it.bpId);
              if (topBp && !bpSeen.has(`codify_${topBp.id}`)) {
                const fidelityPct = topBp.cost <= freeCap ? 100 : Math.max(12, Math.round((freeCap / Math.max(1, topBp.cost)) * 100));
                bpOffers.push({
                  id: `codify_${topBp.id}`,
                  pool: 'blueprint',
                  rarity: 'Volatile',
                  bpType: 'Volatile',
                  kind: 'blueprint_gamble',
                  title: `Codify ${topBp.name}`,
                  desc: `${topBp.cost} Memory · Archive ${topBp.id} (${topBp.efficiency}× output).`,
                  tradeoff: fidelityPct < 100 ? `${fidelityPct}% fidelity — exceeds free Memory (${freeCap}/${topBp.cost}).` : '',
                  bpId: topBp.id,
                  cost: topBp.cost,
                  fidelityPct
                });
                bpSeen.add(`codify_${topBp.id}`);
              }
            } else if (typeof it.id === 'string') {
              const card = bpMap.get(it.id);
              if (card && !bpSeen.has(card.id)) { bpOffers.push(card); bpSeen.add(card.id); }
            }
          }
        }
        if (bpOffers.length < 5) {
          const availBp = GAME.blueprintPool.filter(c => !bpSeen.has(c.id) && (!c.unique || !eng.ownedUniqueIds.has(c.id)));
          for (const c of eng._sampleUnique(availBp.length >= 5 - bpOffers.length ? availBp : GAME.blueprintPool.filter(x => !bpSeen.has(x.id)), 5 - bpOffers.length)) {
            bpOffers.push(c); bpSeen.add(c.id);
          }
        }
        const clampPicks = (arr, maxLen) => Array.isArray(arr)
          ? [...new Set(arr.map(x => Math.round(Number(x))).filter(x => Number.isInteger(x) && x >= 0 && x < maxLen))].slice(0, 2)
          : [];
        const clampReroll = (v, maxLen, minIdx = 0) => (typeof v === 'number' && Number.isInteger(v) && v >= -1 && v < maxLen)
          ? v
          : (maxLen > minIdx ? minIdx : (maxLen > 0 ? 0 : -1));
        const bpVolCnt = bpOffers.filter(c => c.kind === 'blueprint_gamble').length;
        eng.introspectionPools = { accumulation: accOffers, hivemind: hivOffers, blueprint: bpOffers };
        eng.introspectionPicks = {
          accumulation: clampPicks(pend?.picks?.accumulation, accOffers.length),
          hivemind: clampPicks(pend?.picks?.hivemind, hivOffers.length),
          blueprint: clampPicks(pend?.picks?.blueprint, bpOffers.length)
        };
        eng.introspectionRerolls = {
          accumulation: clampReroll(pend?.rerolls?.accumulation, accOffers.length, 0),
          hivemind: clampReroll(pend?.rerolls?.hivemind, hivOffers.length, 0),
          blueprint: clampReroll(pend?.rerolls?.blueprint, bpOffers.length, bpVolCnt)
        };
        eng.introspectionOffers = [bpOffers[0], hivOffers[0], accOffers[0]];
      } else if (data.phase === 'accumulation' && eng.directiveLocked) {
        eng.phase = 'accumulation';
        eng.phaseTime = numClamp(data.phaseTime, 0, Math.max(0, eng.getWindowDuration() - 1), 0);
      } else {
        eng.phase = 'contemplation';
        eng.phaseTime = 0;
      }
      if (eng.phase !== 'accumulation') eng.phaseTime = 0;
      if (data.rngState && typeof data.rngState === 'object' && !Array.isArray(data.rngState)) {
        const rs = data.rngState;
        const restoreStream = (stream, val) => {
          if (stream && typeof stream.setState === 'function' && typeof val === 'number' && Number.isFinite(val)) {
            stream.setState((Math.trunc(val) >>> 0) || 1);
          }
        };
        if (typeof rs.main === 'number' && Number.isFinite(rs.main)) restoreStream(eng.rand, rs.main);
        for (const key of ['world', 'improv', 'combat', 'swarm', 'weather', 'draft', 'space']) {
          restoreStream(eng.rng[key], rs[key]);
        }
      }
      return eng;
    } catch (_) {
      return null;
    }
  }

  static loadFromStorage(storage, {
    saveKey = GAME.saveKey,
    now = Date.now,
    createFresh = null
  } = {}) {
    let raw = null;
    try { raw = storage ? storage.getItem(saveKey) : null; } catch (_) { raw = null; }
    if (!raw) {
      return { engine: createFresh ? createFresh() : null, status: 'empty', backupKey: null, raw: null };
    }
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (_) { parsed = null; }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.v === 1) {
      const backupKey = `${saveKey}.v1-backup-${now()}`;
      try {
        storage.setItem(backupKey, raw);
        storage.removeItem(saveKey);
      } catch (_) {}
      const fresh = createFresh ? createFresh() : null;
      if (fresh) {
        try { storage.setItem(saveKey, fresh.serialize()); } catch (_) {}
      }
      return { engine: fresh, status: 'v1_backed_up', backupKey, raw };
    }
    const loaded = NMBEngine.safeLoad(raw);
    if (loaded) {
      return { engine: loaded, status: 'loaded', backupKey: null, raw };
    }
    const backupKey = `${saveKey}.corrupt-${now()}`;
    try {
      storage.setItem(backupKey, raw);
      storage.removeItem(saveKey);
    } catch (_) {}
    const fresh = createFresh ? createFresh() : null;
    if (fresh) {
      try { storage.setItem(saveKey, fresh.serialize()); } catch (_) {}
    }
    return { engine: fresh, status: 'corrupt_backed_up', backupKey, raw };
  }
}
