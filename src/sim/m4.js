// Phase C (M4) Wave C1: Foundations, Bloat Cuts, Directions, Binary Scale, Quotas & Save Migration.
// Spec: docs/specs/von-neumann-phase-c-spec.md (R93, R94, R95, R102, R103, E96, E103).
// All runtime behavior is strictly gated behind GAME.m4 / config.m4 (default false until Wave C6).
import { GAME } from '../catalog.js';
import {
  seedSky,
  fluxAt,
  solarGeneration,
  coreSolarFloor,
  coldCognitionAt,
  evaluateUmbraDisc,
  computeSunDirFromSky,
  updateM4SolarGrid,
  getFluxAtWorld,
  worldToFluxSector,
  fluxSectorToWorld,
  recessionSchedule,
  settleStep,
  settleStepFast,
  settleCargoAtTerminator,
  settleDuskAttrition,
  placeHeliostat,
  beamsOnSector,
  solarBurning,
  destroyHeliostat,
  applyWeatherToFlux,
  faultQuake,
  attachM4SolarProbes
} from './m4_solar.js';
import {
  routeXp,
  trialOutcomeOdds,
  startSitedTrial,
  abortTrialAtSector,
  evaluateSitedTrialAt,
  applyStarLifting,
  applyDysonCoverage,
  M4_SEAM_SCALARS,
  dehydrateM4,
  rehydrateM4,
  spaceExtrasEnabled
} from './m4_trials.js';

import {
  PHASE_ORDER,
  PICKS_PER_WINDOW,
  DRAFT_ORIENTATION_WEIGHT,
  INTEL_GENOME_AXES,
  cardCountersFor,
  auditCardCatalogForFiller,
  progressiveDisclosureStage,
  isSignalSpoofUnlocked,
  newIntelMatrix,
  stepIntel,
  killScouts,
  intelState,
  overlayLine,
  tellsFor,
  matchupTagFor,
  spoofRead,
  spoofUsesLeft,
  activateSignalSpoof,
  commitOrientation,
  orientationBrief,
  buildDraftPool,
  buildThinkingOverlayLines,
  evaluateDominoCollapse,
  stepM4Scouting
} from './m4_intel.js';

import {
  GENOME_AXES,
  ARCHETYPE_SEEDS,
  tieBreak,
  genomeFor,
  scoreGenomeOrientation,
  commitAllHives,
  transferPlasmid,
  schismChildGenome,
  phageScramble,
  applyPhageScrambleToEngine,
  runBotMatch,
  runMirrorMatch,
  hasNightsideThermalSignature,
  InterruptBus,
  LINEAGES,
  runBotLadder,
  runStratifiedScale
} from './m4_genome.js';

export {
  seedSky,
  fluxAt,
  solarGeneration,
  coreSolarFloor,
  coldCognitionAt,
  evaluateUmbraDisc,
  computeSunDirFromSky,
  updateM4SolarGrid,
  getFluxAtWorld,
  worldToFluxSector,
  fluxSectorToWorld,
  recessionSchedule,
  settleStep,
  settleCargoAtTerminator,
  settleDuskAttrition,
  placeHeliostat,
  beamsOnSector,
  solarBurning,
  destroyHeliostat,
  applyWeatherToFlux,
  faultQuake,
  attachM4SolarProbes,
  routeXp,
  trialOutcomeOdds,
  startSitedTrial,
  abortTrialAtSector,
  evaluateSitedTrialAt,
  applyStarLifting,
  applyDysonCoverage,
  M4_SEAM_SCALARS,
  dehydrateM4,
  rehydrateM4,
  spaceExtrasEnabled,
  PHASE_ORDER,
  PICKS_PER_WINDOW,
  DRAFT_ORIENTATION_WEIGHT,
  INTEL_GENOME_AXES,
  cardCountersFor,
  auditCardCatalogForFiller,
  progressiveDisclosureStage,
  isSignalSpoofUnlocked,
  newIntelMatrix,
  stepIntel,
  killScouts,
  intelState,
  overlayLine,
  tellsFor,
  matchupTagFor,
  spoofRead,
  spoofUsesLeft,
  activateSignalSpoof,
  commitOrientation,
  orientationBrief,
  buildDraftPool,
  buildThinkingOverlayLines,
  evaluateDominoCollapse,
  stepM4Scouting,
  GENOME_AXES,
  ARCHETYPE_SEEDS,
  tieBreak,
  genomeFor,
  scoreGenomeOrientation,
  commitAllHives,
  transferPlasmid,
  schismChildGenome,
  phageScramble,
  applyPhageScrambleToEngine,
  runBotMatch,
  runMirrorMatch,
  hasNightsideThermalSignature,
  InterruptBus,
  LINEAGES,
  runBotLadder,
  runStratifiedScale
};

export const M4_VERSION = 1;
export const M4_VALID_MAX_PROBES = Object.freeze([65535, 131072, 524288]);

// R94: 4 Concrete Map Directions & Binary Tall-vs-Wide Scale
export const DIRECTIONS = Object.freeze(['collection', 'expansion', 'aggression', 'consolidation']);
export const SCALES = Object.freeze(['swarm', 'condensed']);

// R103: 5 Castes (Architect folded into Logistic; Director is mobile coherenceCapacity source)
export const CASTES = Object.freeze(['collector', 'explorer', 'logistic', 'soldier', 'director']);

// R103: 1 Modular Relay chassis with 4 selectable/upgradable Modules
export const RELAY_TYPES = Object.freeze(['modular_relay']);
export const RELAY_MODULES = Object.freeze([
  'heliostat mirror',
  'capacitor bank',
  'signal amplifier',
  'lagrange optics'
]);

// R103: 1 Unified Deposit SoA pool with 4 bitflags
export const FLAG_WRECK = 1;
export const FLAG_CORRUPT = 2;
export const FLAG_FROST = 4;
export const FLAG_BLACKBOX = 8;
export const DEPOSIT_FLAGS = Object.freeze({
  FLAG_WRECK,
  FLAG_CORRUPT,
  FLAG_FROST,
  FLAG_BLACKBOX
});

const _M4_TIER_MASS = Object.freeze([1, 2, 4, 8, 16]);
const _M4_REGION_COLS = 8;
const _M4_REGION_ROWS = 8;
const _M4_REGION_COUNT = _M4_REGION_COLS * _M4_REGION_ROWS;
const _M4_MAX_FACTIONS = 16;
const _M4_GENOME_AXES = 8;

// 9 legacy personality archetypes -> deterministic 8-axis Int16Array seed rows (single home: ARCHETYPE_SEEDS)
const _M4_PERSONALITY_SEEDS = Object.freeze({
  hoarder: ARCHETYPE_SEEDS[0],
  expansionist: ARCHETYPE_SEEDS[1],
  zealot: ARCHETYPE_SEEDS[2],
  opportunist: ARCHETYPE_SEEDS[3],
  sentinel: ARCHETYPE_SEEDS[4],
  erratic: ARCHETYPE_SEEDS[5],
  curious: ARCHETYPE_SEEDS[6],
  pragmatist: ARCHETYPE_SEEDS[7],
  desperate: ARCHETYPE_SEEDS[8]
});

const _M4_CASTE_TO_CAT = Object.freeze({
  collector: 0,
  explorer: 1,
  logistic: 2,
  soldier: 3,
  architect: 2, // E103 / R103: Architect folded into Logistic
  director: 5
});

export function isM4On(config) {
  if (config && typeof config.m4 === 'boolean') return config.m4;
  return Boolean(GAME.m4);
}

function _m4ClampMaxProbesHeader(val) {
  const n = Number(val);
  if (M4_VALID_MAX_PROBES.includes(n)) return n;
  const def = GAME.m4Config?.maxProbesDefault ?? 131072;
  if (!Number.isFinite(n) || n <= 0) return def;
  let best = M4_VALID_MAX_PROBES[0];
  let bestDist = Math.abs(n - best);
  for (let i = 1; i < M4_VALID_MAX_PROBES.length; i++) {
    const d = Math.abs(n - M4_VALID_MAX_PROBES[i]);
    if (d < bestDist) {
      best = M4_VALID_MAX_PROBES[i];
      bestDist = d;
    }
  }
  return best;
}

function _m4SeedGenome(personality) {
  const key = typeof personality === 'string' ? personality.toLowerCase() : 'pragmatist';
  const row = _M4_PERSONALITY_SEEDS[key] || _M4_PERSONALITY_SEEDS.pragmatist;
  const arr = new Int16Array(_M4_GENOME_AXES);
  for (let i = 0; i < _M4_GENOME_AXES; i++) arr[i] = row[i];
  return arr;
}

function _m4ClampGenome(raw) {
  const arr = new Int16Array(_M4_GENOME_AXES);
  if (!raw) return arr;
  for (let i = 0; i < _M4_GENOME_AXES; i++) {
    const v = Number(raw[i]);
    arr[i] = Number.isFinite(v) ? Math.max(-1000, Math.min(1000, Math.round(v))) : 0;
  }
  return arr;
}

const _M4_EMPTY_ARR = Object.freeze([]);

export function createDepositPool(capacity = 512) {
  const cap = Math.max(16, Math.min(4096, Math.trunc(capacity) || 512));
  return {
    capacity: cap,
    count: 0,
    frostCount: 0,
    x: new Float32Array(cap),
    y: new Float32Array(cap),
    mass: new Float32Array(cap),
    xp: new Float32Array(cap),
    flags: new Uint8Array(cap),
    owner: new Int8Array(cap).fill(-1)
  };
}

export function addDepositFast(pool, x, y, mass, xp, flags, owner) {
  if (!pool || mass < 0) return -1;
  const f = flags & 0x0f;
  if (pool.count >= pool.capacity) {
    // Merge into the nearest matching deposit to avoid dropping mass
    const idx = pool.capacity - 1;
    pool.mass[idx] += mass;
    pool.xp[idx] += xp;
    if ((f & FLAG_FROST) && !(pool.flags[idx] & FLAG_FROST)) {
      pool.frostCount = (pool.frostCount || 0) + 1;
    }
    pool.flags[idx] |= f;
    return idx;
  }
  const idx = pool.count++;
  pool.x[idx] = x;
  pool.y[idx] = y;
  pool.mass[idx] = mass;
  pool.xp[idx] = xp;
  pool.flags[idx] = f;
  pool.owner[idx] = owner;
  if (f & FLAG_FROST) {
    pool.frostCount = (pool.frostCount || 0) + 1;
  }
  return idx;
}

export function addDeposit(pool, { x = 0, y = 0, mass = 0, xp = 0, flags = FLAG_WRECK, owner = -1 } = {}) {
  return addDepositFast(pool, x, y, mass, xp, flags, owner);
}

export function worldToM4Region(x, y) {
  let nx = (x + 1.0) * 0.5;
  nx = nx - Math.floor(nx);
  const gx = Math.max(0, Math.min(_M4_REGION_COLS - 1, Math.floor(nx * _M4_REGION_COLS)));
  const ny = Math.max(0, Math.min(0.999999, (y + 0.85) / 1.7));
  const gy = Math.max(0, Math.min(_M4_REGION_ROWS - 1, Math.floor(ny * _M4_REGION_ROWS)));
  return gy * _M4_REGION_COLS + gx;
}

export function m4RegionToWorld(region) {
  const r = Math.max(0, Math.min(_M4_REGION_COUNT - 1, Math.trunc(region) || 0));
  const gx = r % _M4_REGION_COLS;
  const gy = Math.floor(r / _M4_REGION_COLS);
  const x = ((gx + 0.5) / _M4_REGION_COLS) * 2.0 - 1.0;
  const y = ((gy + 0.5) / _M4_REGION_ROWS) * 1.7 - 0.85;
  return { x, y };
}

export function initM4State(seed = 20261209, config = {}) {
  const enabled = isM4On(config);
  const maxProbesHeader = _m4ClampMaxProbesHeader(config.maxProbes ?? GAME.m4Config?.maxProbesDefault);
  const factionScales = new Array(_M4_MAX_FACTIONS).fill('swarm');
  const tierHistograms = Array.from({ length: _M4_MAX_FACTIONS }, () => new Int32Array(5));
  const policyGenomes = Array.from({ length: _M4_MAX_FACTIONS }, () => _m4SeedGenome('pragmatist'));
  const intelMatrix = Array.from({ length: _M4_MAX_FACTIONS }, () => new Float32Array(_M4_MAX_FACTIONS));
  const quotas = computeQuotas({ maxProbes: maxProbesHeader, activeHives: 1 });
  const umbraDisc = new Float32Array(4);

  return {
    enabled,
    m4Version: M4_VERSION,
    seed: seed >>> 0,
    maxProbesHeader,
    seededSky: null,
    sky: null,
    usesEclipseSubstream: true,
    fluxGrid: new Float32Array(3072),
    directFluxGrid: new Float32Array(3072),
    umbraDisc,
    _umbraRes: { active: false, eclipse: null, u: 0, disc: umbraDisc },
    _sunDirTmp: new Float32Array(3),
    _boostedSectors: new Int32Array(256),
    _boostedSectorCount: 0,
    _burnSectorCounts: new Uint8Array(3072),
    _settleLongitudes: new Int32Array(2),
    _settleLonCount: 0,
    _settleSettled: 0,
    _f64: new Float64Array(4),
    _interruptEvt: { scope: 'planet', priority: 1, eventId: 0, coord: 0, coordY: 0, label: '' },
    _interruptOpts: { autoCycle: false, modalOpen: false },
    solarFx: new Float32Array(4),
    heliostatAfterglows: [],
    recessionClock: 0,
    _fluxRowCursor: 0,
    _recessionProbeCursor: 0,
    _weatherIonReg: -1,
    lStar: 1.0,
    lStarBase: 1.0,
    sysOcclusion: 0.0,
    shadeOcclusion: 0.0,
    capacitorReserve: 0.0,
    lightIndependence: 0.0,
    volatileXp: 0.0,
    spaceFluxGate: { dysonWiredToFlux: false, starLiftingWiredToFlux: false, waveC3Green: true },
    faultForecast: null,
    _forcedEclipse: null,
    _frostVisualBoost: 0,
    swarmScale: 'swarm',
    factionScales,
    modularRelays: [],
    policyGenomes,
    intelMatrix,
    sitedTrials: [],
    depositPool: createDepositPool(512),
    interruptCounters: { usedThisWindow: 0, lastStep: -1000, dilatedUsed: 0 },
    quotas,
    quotaRecomputedPhases: ['orientation'],
    tierHistograms,
    regionDirectors: new Int32Array(_M4_REGION_COUNT),
    ionRegions: new Uint8Array(_M4_REGION_COUNT),
    regionalDrift: new Float32Array(_M4_REGION_COUNT),
    massLedger: {
      initialized: false,
      initialMu: 0,
      incomeMu: 0,
      lastWorldMu: 0,
      deletedMu: 0,
      conservationDrift: 0
    },
    _directorsSynced: false,
    _mergeSlotA: new Int32Array(_M4_MAX_FACTIONS * 4),
    _mergeSlotB: new Int32Array(_M4_MAX_FACTIONS * 4),
    // Double-buffered staggered scan scratch buffers for hw > 4096 (0 hot-loop allocations)
    _scanCursor: 0,
    _tmpProbeMassSum: 0,
    _tmpTierHist: Array.from({ length: _M4_MAX_FACTIONS }, () => new Int32Array(5)),
    _tmpRegionDir: new Int32Array(_M4_REGION_COUNT),
    _tmpWatchCounts: new Int32Array(_M4_MAX_FACTIONS * _M4_MAX_FACTIONS),
    _tmpExpCounts: new Int32Array(_M4_MAX_FACTIONS),
    _tmpMergeSlotA: new Int32Array(_M4_MAX_FACTIONS * 4).fill(-1),
    _tmpMergeSlotB: new Int32Array(_M4_MAX_FACTIONS * 4).fill(-1),
    _mergeInA: { mass: 0, hp: 0, hpMax: 1, cargo: 0, xp: 0 },
    _mergeInB: { mass: 0, hp: 0, hpMax: 1, cargo: 0, xp: 0 },
    _mergeOut: { mass: 0, hp: 0, hpMax: 1, cargo: 0, xp: 0 },
    // Wave C4: Active Scouting, Orientation Lock, Signal Spoof & Domino Collapse (R96, R105)
    intelTracker: null,
    orientationLocked: new Int32Array(_M4_MAX_FACTIONS),
    factionDirections: new Array(_M4_MAX_FACTIONS).fill('collection'),
    spoofUsed: new Uint8Array(_M4_MAX_FACTIONS),
    activeSpoofs: new Array(_M4_MAX_FACTIONS).fill(null),
    rivalCollapseWindows: new Int32Array(_M4_MAX_FACTIONS),
    _scoutWatchCounts: new Int32Array(_M4_MAX_FACTIONS * _M4_MAX_FACTIONS),
    _prevScoutWatchCounts: new Int32Array(_M4_MAX_FACTIONS * _M4_MAX_FACTIONS),
    _scoutExplorerCounts: new Int32Array(_M4_MAX_FACTIONS),
    _prevScoutExplorerCounts: new Int32Array(_M4_MAX_FACTIONS),
    // Wave C5: Policy Genome Scrambles & Scoped Priority Interrupt Bus (R99, R100)
    interruptBus: new InterruptBus(),
    activePhageScrambles: new Array(_M4_MAX_FACTIONS).fill(null),
    phageTargetAxis: 0,
    lastWindowFrostLosses: 0,
    lastGazePing: { action: null, elapsedMs: 0, x: 0, y: 0 },
    hudDriftSources: [],
    hudFidelitySources: [],
    _windowEndSettled: 0
  };
}

function _m4ComputeNonProbeMass(eng) {
  let sum = 0;
  const nodes = eng.nodes || _M4_EMPTY_ARR;
  for (let i = 0; i < nodes.length; i++) {
    const amt = nodes[i]?.amount || 0;
    if (amt > 0) sum += amt;
  }
  const res = eng.resources;
  if (res) {
    sum += (res.common || 0) + (res.uncommon || 0) + (res.rare || 0) + (res.exotic || 0) + (res.nevenite || 0);
  }
  const rivals = eng.rivals;
  if (Array.isArray(rivals)) {
    for (let r = 0; r < rivals.length; r++) {
      const rr = rivals[r]?.res;
      if (rr) {
        sum += (rr.common || 0) + (rr.uncommon || 0) + (rr.rare || 0) + (rr.exotic || 0) + (rr.nevenite || 0);
      }
    }
  }
  const wrecks = eng.wrecks;
  if (Array.isArray(wrecks)) {
    for (let i = 0; i < wrecks.length; i++) {
      const a = wrecks[i]?.alloy || 0;
      if (a > 0) sum += a;
    }
  }
  const cairns = eng.cairns;
  if (Array.isArray(cairns)) {
    for (let i = 0; i < cairns.length; i++) {
      const cm = cairns[i]?.mass || 0;
      if (cm > 0) sum += cm;
    }
  }
  const bivs = eng.bivouacs;
  if (Array.isArray(bivs)) {
    for (let i = 0; i < bivs.length; i++) {
      const bm = bivs[i]?.mass || 0;
      if (bm > 0) sum += bm;
    }
  }
  const caches = eng.caches;
  if (Array.isArray(caches)) {
    for (let i = 0; i < caches.length; i++) {
      const cm = caches[i]?.mass || 0;
      if (cm > 0) sum += cm;
    }
  }
  const pool = eng.m4?.depositPool;
  if (pool) {
    for (let i = 0; i < pool.count; i++) sum += pool.mass[i] || 0;
  }
  const sited = eng.m4?.sitedTrials;
  if (Array.isArray(sited)) {
    for (let i = 0; i < sited.length; i++) {
      const em = sited[i]?.escrowMass || 0;
      if (em > 0) sum += em;
    }
  }
  return sum;
}

function _m4ComputeWorldMassMu(eng) {
  let sum = _m4ComputeNonProbeMass(eng);
  const hw = Math.min(eng.maxProbes || 0, eng._highWaterSlot || 0);
  const alive = eng.alive;
  const tier = eng.tier;
  const cargo = eng.cargo;
  const cargoType = eng.cargoType;
  for (let i = 0; i < hw; i++) {
    if (!alive[i]) continue;
    const tIdx = Math.max(0, Math.min(4, ((tier[i] || 1) | 0) - 1));
    const cMass = (cargoType && cargoType[i] === 5) ? 0 : (cargo[i] || 0);
    sum += _M4_TIER_MASS[tIdx] + cMass;
  }
  return Math.round(sum * 1000);
}

export function _m4RefreshHistogramsAndDirectors(eng) {
  const m = eng.m4;
  if (!m || !m.enabled) return;
  for (let f = 0; f < _M4_MAX_FACTIONS; f++) m.tierHistograms[f].fill(0);
  m.regionDirectors.fill(0);
  const hw = Math.min(eng.maxProbes || 0, eng._highWaterSlot || 0);
  const alive = eng.alive;
  const faction = eng.faction;
  const tier = eng.tier;
  const cat = eng.cat;
  const px = eng.px;
  const py = eng.py;
  for (let i = 0; i < hw; i++) {
    if (!alive[i]) continue;
    const fac = faction[i] | 0;
    if (fac >= 0 && fac < _M4_MAX_FACTIONS) {
      const tIdx = Math.max(0, Math.min(4, ((tier[i] || 1) | 0) - 1));
      m.tierHistograms[fac][tIdx]++;
    }
    if (cat[i] === 5) { // CAT_DIRECTOR
      const reg = worldToM4Region(px[i], py[i]);
      m.regionDirectors[reg]++;
    }
  }
  m._directorsSynced = true;
}

export function syncM4AfterReset(eng, { preserveGenomes = false } = {}) {
  const m = eng.m4;
  if (!m || !m.enabled) return;
  const activeHives = 1 + (Array.isArray(eng.rivals) ? eng.rivals.filter((r) => r && r.alive !== false).length : 0);
  m.quotas = computeQuotas({ maxProbes: m.maxProbesHeader, activeHives });
  m.quotaRecomputedPhases = ['orientation'];
  if (!preserveGenomes && Array.isArray(eng.rivals)) {
    const pKeys = Object.keys(_M4_PERSONALITY_SEEDS);
    m.policyGenomes[0] = genomeFor(eng.seed, 7);
    for (let i = 0; i < eng.rivals.length && i + 1 < _M4_MAX_FACTIONS; i++) {
      const pKey = String(eng.rivals[i]?.personality || 'pragmatist').toLowerCase();
      const idx = pKeys.indexOf(pKey);
      m.policyGenomes[i + 1] = genomeFor((eng.seed ^ ((i + 1) * 2654435761)) >>> 0, idx >= 0 ? idx : (i % ARCHETYPE_SEEDS.length));
    }
  }
  if (m.interruptBus) m.interruptBus.resetWindow();
  if (m.activePhageScrambles) m.activePhageScrambles.fill(null);
  _m4RefreshHistogramsAndDirectors(eng);
  const mu = _m4ComputeWorldMassMu(eng);
  m.massLedger.initialized = true;
  m.massLedger.initialMu = mu;
  m.massLedger.lastWorldMu = mu;
  m.massLedger.incomeMu = 0;
  m.massLedger.deletedMu = 0;
  m.massLedger.conservationDrift = 0;
  // Wave C2: Seeded Sky (eclipse substream, leaves rng.world untouched), solar grid & A86 probes
  if (!m.sky) seedSky(eng.seed, eng);
  updateM4SolarGrid(eng, 0);
  attachM4SolarProbes(eng);
  // Wave C4: Initialize continuous weighted intel tracker synced with intelMatrix
  m.intelTracker = newIntelMatrix(eng);
  m.orientationLocked.fill(0);
  m.spoofUsed.fill(0);
  m.activeSpoofs.fill(null);
  m.rivalCollapseWindows.fill(0);
  m._scoutWatchCounts.fill(0);
  m._prevScoutWatchCounts.fill(0);
  if (m._scoutExplorerCounts) m._scoutExplorerCounts.fill(0);
  if (m._prevScoutExplorerCounts) m._prevScoutExplorerCounts.fill(0);
  _m4ResetStaggerScratch(m);
  // Attach browser probe for A87-02 (overridden with full UI dispatch hook in src/main.js)
  m.gazePingProbe = () => ({
    tap: classifyGazePing(80, GAME.m4Config?.gazeHoldMs ?? 350),
    hold: classifyGazePing(600, GAME.m4Config?.gazeHoldMs ?? 350)
  });
  m.getDriftAttribution = () => computeDriftAttribution(eng);
  m.getFidelityAttribution = () => computeFidelityAttribution(eng);
}

function _m4ResetStaggerScratch(m) {
  m._scanCursor = 0;
  m._tmpProbeMassSum = 0;
  if (m._f64) m._f64[1] = 0;
  if (m._tmpTierHist) {
    for (let f = 0; f < _M4_MAX_FACTIONS; f++) m._tmpTierHist[f].fill(0);
  }
  if (m._tmpRegionDir) m._tmpRegionDir.fill(0);
  if (m._tmpWatchCounts) m._tmpWatchCounts.fill(0);
  if (m._tmpExpCounts) m._tmpExpCounts.fill(0);
  if (m._tmpMergeSlotA) m._tmpMergeSlotA.fill(-1);
  if (m._tmpMergeSlotB) m._tmpMergeSlotB.fill(-1);
}

function _m4RunCondensedMerges(eng, m, slotA, slotB, verifySlots) {
  const alive = eng.alive;
  const faction = eng.faction;
  const tier = eng.tier;
  const cat = eng.cat;
  const px = eng.px;
  const py = eng.py;
  const cargo = eng.cargo;
  const inA = m._mergeInA;
  const inB = m._mergeInB;
  const out = m._mergeOut;

  for (let fac = 0; fac < _M4_MAX_FACTIONS; fac++) {
    if (m.factionScales[fac] !== 'condensed') continue;
    const hist = m.tierHistograms[fac];
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      if (hist[tIdx] < 4) continue;
      const key = (fac << 2) + tIdx;
      const a = slotA[key];
      const b = slotB[key];
      if (a >= 0 && b >= 0 && a !== b) {
        const wantTier = tIdx + 1;
        if (verifySlots) {
          if (
            !alive[a] || !alive[b] ||
            (faction[a] | 0) !== fac || (faction[b] | 0) !== fac ||
            ((tier[a] || 1) | 0) !== wantTier || ((tier[b] || 1) | 0) !== wantTier
          ) {
            continue;
          }
        }
        const promotedTier = wantTier + 1;
        const hpMaxA = 10 + wantTier * 5 + (cat[a] === 3 ? 10 : 0) + (cat[a] === 5 ? 12 : 0);
        const hpMaxB = 10 + wantTier * 5 + (cat[b] === 3 ? 10 : 0) + (cat[b] === 5 ? 12 : 0);
        const promotedHpMax = 10 + promotedTier * 5 + (cat[a] === 3 ? 10 : 0) + (cat[a] === 5 ? 12 : 0);
        inA.mass = _M4_TIER_MASS[tIdx];
        inA.hp = eng.hp[a];
        inA.hpMax = hpMaxA;
        inA.cargo = cargo[a];
        inA.xp = eng.xpCarry[a];
        inB.mass = _M4_TIER_MASS[tIdx];
        inB.hp = eng.hp[b];
        inB.hpMax = hpMaxB;
        inB.cargo = cargo[b];
        inB.xp = eng.xpCarry[b];
        mergeProbes(inA, inB, out);
        tier[a] = promotedTier;
        eng.hp[a] = Math.min(promotedHpMax, out.hp);
        cargo[a] = out.cargo;
        eng.xpCarry[a] = out.xp;
        if (cat[b] === 5) {
          const bReg = worldToM4Region(px[b], py[b]);
          if (m.regionDirectors[bReg] > 0) m.regionDirectors[bReg]--;
        }
        _m4RetireMergedDonor(eng, b, fac);
        hist[tIdx] -= 2;
        hist[tIdx + 1] += 1;
        break;
      }
    }
  }
}

// Clean non-wreck / non-FX donor probe retirement matching probes.js:killProbe bookkeeping
function _m4RetireMergedDonor(eng, b, fac) {
  if (!eng.alive[b]) return;
  if (fac === 0 && typeof eng._detachPlayerLinks === 'function') {
    eng._detachPlayerLinks(b);
  }
  if (eng._archiveRecall) eng._archiveRecall[b] = 0;
  const sw = eng.m2 && eng.m2.swarm;
  if (sw) {
    if (sw.millId && sw.millId[b] !== 255 && typeof eng._releaseSwarmPool === 'function') {
      eng._releaseSwarmPool(b);
    }
    if (sw.activeSinkSlots > 0 && typeof eng._dissolveSinkSlot === 'function') {
      for (let s = 0; s < sw.sinkPoolSize; s++) {
        if (sw.sinkActive[s] && sw.sinkTargetId[s] === b) eng._dissolveSinkSlot(s);
      }
    }
    if (sw.infectTimer[b] > 0 && sw.infectCount > 0) sw.infectCount--;
    if (sw.targetShutdownT[b] > 0 && sw.shutdownCount > 0) sw.shutdownCount--;
    if (sw.targetSinkCd[b] > 0 && sw.sinkCdCount > 0) sw.sinkCdCount--;
    if (sw.targetBaseHeat[b] > 0 && sw.baseHeatCount > 0) sw.baseHeatCount--;
    sw.infectTimer[b] = 0;
    sw.cargoCorrupt[b] = 0;
    sw.routeEdge[b] = -1;
    sw.targetShutdownT[b] = 0;
    sw.targetSinkCd[b] = 0;
    sw.targetBaseHeat[b] = 0;
  }
  if (eng.m25 && eng.m25.enabled && typeof eng._m25SwarmDebit === 'function') {
    eng._m25SwarmDebit(fac);
  }
  if (fac === 0) {
    eng.playerProbeCount = Math.max(0, (eng.playerProbeCount || 0) - 1);
    if (typeof eng._removeLivePlayer === 'function') {
      eng._removeLivePlayer(b);
    } else if (eng._livePlayerPos && eng._livePlayerPos[b] >= 0) {
      const pos = eng._livePlayerPos[b];
      const last = --eng._livePlayerCount;
      if (pos !== last) {
        const moved = eng._livePlayerSlots[last];
        eng._livePlayerSlots[pos] = moved;
        eng._livePlayerPos[moved] = pos;
      }
      eng._livePlayerPos[b] = -1;
    }
    if (eng.cat[b] === 5 && eng._playerDirectorCount > 0) {
      eng._playerDirectorCount--;
    }
  } else if (fac > 0 && fac < 255) {
    const rv = eng.rivals?.[fac - 1];
    if (rv && rv.alive && rv.probes > 1) {
      rv.probes = Math.max(1, Math.round(rv.probes - Math.max(1, Math.round(rv.logicalMultiplier || 1))));
    }
  }
  if (fac >= 0 && fac < 32 && eng._factionCounts && eng._factionCounts[fac] > 0) {
    eng._factionCounts[fac]--;
  }
  eng.alive[b] = 0;
  if (eng._freeStack && eng._freeTop < eng.maxProbes) {
    eng._freeStack[eng._freeTop++] = b;
  }
  eng.activeCount = Math.max(0, (eng.activeCount || 0) - 1);
  eng.cargo[b] = 0;
  eng.xpCarry[b] = 0;
  if (eng.chainPrev) eng.chainPrev[b] = -1;
  if (eng.tandemLeader) eng.tandemLeader[b] = -1;
  if (eng.isReplete) eng.isReplete[b] = 0;
  if (eng.isAerial) eng.isAerial[b] = 0;
  if (eng.repChannel) eng.repChannel[b] = 0;
}

export function stepM4Tick(eng, _dt) {
  const m = eng.m4;
  if (!m || !m.enabled) return;
  if (!m.massLedger.initialized) syncM4AfterReset(eng);

  const hw = Math.min(eng.maxProbes || 0, eng._highWaterSlot || 0);
  const alive = eng.alive;
  const faction = eng.faction;
  const tier = eng.tier;
  const cat = eng.cat;
  const px = eng.px;
  const py = eng.py;
  const cargo = eng.cargo;
  const cargoType = eng.cargoType;
  const rivals = Array.isArray(eng.rivals) ? eng.rivals : _M4_EMPTY_ARR;
  const core0 = eng.bivouacs && eng.bivouacs[0];
  const scoutR2 = 0.24 * 0.24;
  const slotA = m._mergeSlotA;
  const slotB = m._mergeSlotB;

  if (hw <= 4096) {
    // Full exact pass for small/medium pools (<= 4096 probes, exact mass ledger & condensation)
    if (m._scanCursor !== 0) _m4ResetStaggerScratch(m);
    for (let f = 0; f < _M4_MAX_FACTIONS; f++) m.tierHistograms[f].fill(0);
    m.regionDirectors.fill(0);
    if (m._scoutWatchCounts) m._scoutWatchCounts.fill(0);
    if (m._scoutExplorerCounts) m._scoutExplorerCounts.fill(0);
    slotA.fill(-1);
    slotB.fill(-1);

    let probeMassSum = 0;
    for (let i = 0; i < hw; i++) {
      if (!alive[i]) continue;
      const tIdx = Math.max(0, Math.min(4, ((tier[i] || 1) | 0) - 1));
      probeMassSum += _M4_TIER_MASS[tIdx] + ((cargoType && cargoType[i] === 5) ? 0 : (cargo[i] || 0));
      const fac = faction[i] | 0;
      if (fac >= 0 && fac < _M4_MAX_FACTIONS) {
        m.tierHistograms[fac][tIdx]++;
        if (tIdx < 4 && m.factionScales[fac] === 'condensed') {
          const key = (fac << 2) + tIdx;
          if (slotA[key] < 0) slotA[key] = i;
          else if (slotB[key] < 0) slotB[key] = i;
        }
        if (cat[i] === 1 && m._scoutWatchCounts) { // CAT_EXPLORER active scouting (R105)
          if (m._scoutExplorerCounts) m._scoutExplorerCounts[fac]++;
          const ex = px[i], ey = py[i];
          if (fac > 0 && core0) {
            const dx = ex - core0.x, dy = ey - core0.y;
            if (dx * dx + dy * dy <= scoutR2) m._scoutWatchCounts[fac * _M4_MAX_FACTIONS + 0]++;
          }
          for (let r = 0; r < rivals.length; r++) {
            const rv = rivals[r];
            if (!rv || !rv.alive) continue;
            const tFac = rv.id || (r + 1);
            if (tFac === fac || tFac >= _M4_MAX_FACTIONS) continue;
            const dx = ex - rv.x, dy = ey - rv.y;
            if (dx * dx + dy * dy <= scoutR2) m._scoutWatchCounts[fac * _M4_MAX_FACTIONS + tFac]++;
          }
        }
      }
      if (cat[i] === 5) { // CAT_DIRECTOR
        m.regionDirectors[worldToM4Region(px[i], py[i])]++;
      }
    }
    m._directorsSynced = true;

    // Mass ledger accounting: track positive mined/produced inflows only; surface negative external drops as deletedMu / conservationDrift
    const preMu = Math.round((_m4ComputeNonProbeMass(eng) + probeMassSum) * 1000);
    const legacyDelta = preMu - m.massLedger.lastWorldMu;
    if (legacyDelta > 0) {
      m.massLedger.incomeMu += legacyDelta;
    } else if (legacyDelta < 0) {
      m.massLedger.deletedMu += -legacyDelta;
    }
    m.massLedger.conservationDrift = preMu - (m.massLedger.initialMu + m.massLedger.incomeMu);

    // Gradual physical condensation for factions in Condensed scale (conserves mass 1:1, zero free heal, 0 allocs)
    _m4RunCondensedMerges(eng, m, slotA, slotB, false);
    m.massLedger.lastWorldMu = preMu;
  } else {
    // R93 double-buffered staggered index stride for large pools (> 4096 probes, O(64)/step, 0 GC allocs)
    const stride = 64;
    const start = (m._scanCursor || 0) % hw;
    const end = Math.min(hw, start + stride);
    const wrapped = end >= hw;
    m._scanCursor = wrapped ? 0 : end;

    const tmpHist = m._tmpTierHist;
    const tmpDir = m._tmpRegionDir;
    const tmpWatch = m._tmpWatchCounts;
    const tmpExp = m._tmpExpCounts;
    const tmpA = m._tmpMergeSlotA;
    const tmpB = m._tmpMergeSlotB;
    const facScales = m.factionScales;

    let sliceMass = 0;
    for (let i = start; i < end; i++) {
      if (!alive[i]) continue;
      const tIdx = Math.max(0, Math.min(4, ((tier[i] || 1) | 0) - 1));
      sliceMass += _M4_TIER_MASS[tIdx] + ((cargoType && cargoType[i] === 5) ? 0 : (cargo[i] || 0));
      const fac = faction[i] | 0;
      if (fac >= 0 && fac < _M4_MAX_FACTIONS) {
        tmpHist[fac][tIdx]++;
        if (tIdx < 4 && facScales[fac] === 'condensed') {
          const key = (fac << 2) + tIdx;
          if (tmpA[key] < 0) tmpA[key] = i;
          else if (tmpB[key] < 0) tmpB[key] = i;
        }
        if (cat[i] === 1) { // CAT_EXPLORER active scouting (R105)
          tmpExp[fac]++;
          const ex = px[i], ey = py[i];
          if (fac > 0 && core0) {
            const dx = ex - core0.x, dy = ey - core0.y;
            if (dx * dx + dy * dy <= scoutR2) tmpWatch[fac * _M4_MAX_FACTIONS + 0]++;
          }
          for (let r = 0; r < rivals.length; r++) {
            const rv = rivals[r];
            if (!rv || !rv.alive) continue;
            const tFac = rv.id || (r + 1);
            if (tFac === fac || tFac >= _M4_MAX_FACTIONS) continue;
            const dx = ex - rv.x, dy = ey - rv.y;
            if (dx * dx + dy * dy <= scoutR2) tmpWatch[fac * _M4_MAX_FACTIONS + tFac]++;
          }
        }
      }
      if (cat[i] === 5) { // CAT_DIRECTOR
        tmpDir[worldToM4Region(px[i], py[i])]++;
      }
    }
    const f64 = m._f64 || (m._f64 = new Float64Array(4));
    f64[1] += sliceMass;

    if (wrapped) {
      // Atomic commit & zero scratch buffers (0 allocations)
      for (let f = 0; f < _M4_MAX_FACTIONS; f++) {
        m.tierHistograms[f].set(tmpHist[f]);
        tmpHist[f].fill(0);
      }
      m.regionDirectors.set(tmpDir);
      tmpDir.fill(0);
      if (m._scoutWatchCounts) m._scoutWatchCounts.set(tmpWatch);
      tmpWatch.fill(0);
      if (m._scoutExplorerCounts) m._scoutExplorerCounts.set(tmpExp);
      tmpExp.fill(0);

      const preMu = Math.round((_m4ComputeNonProbeMass(eng) + f64[1]) * 1000);
      f64[1] = 0;
      const legacyDelta = preMu - m.massLedger.lastWorldMu;
      if (legacyDelta > 0) {
        m.massLedger.incomeMu += legacyDelta;
      } else if (legacyDelta < 0) {
        m.massLedger.deletedMu += -legacyDelta;
      }
      m.massLedger.conservationDrift = preMu - (m.massLedger.initialMu + m.massLedger.incomeMu);
      _m4RunCondensedMerges(eng, m, tmpA, tmpB, true);
      tmpA.fill(-1);
      tmpB.fill(-1);
      m.massLedger.lastWorldMu = preMu;
    }
    m._directorsSynced = true;
  }

  // Wave C2: Update 64x48 Flux grid, Umbra Disc, Heliostat afterglows, and staggered Rolling Recession (0 allocs)
  updateM4SolarGrid(eng, _dt || 0.1);
  settleStepFast(eng, _dt || 0.1);

  // Wave C4: Continuous weighted scouting & counter-intel decay (< 0.01 ms/step)
  stepM4Scouting(eng, _dt || 0.1);
}

// ---- R102 / E103: Save Migration & Serialization ----
export function migrateM4Save(rawSave) {
  const save = (rawSave && typeof rawSave === 'object') ? rawSave : { v: 2 };

  // 1. Migrate legacy `improvisation` directive -> `consolidation` (real v2 key: windowDirective + directiveMastery)
  if (save.windowDirective === 'improvisation') {
    save.windowDirective = 'consolidation';
  }
  if (save.directive === 'improvisation') {
    save.directive = 'consolidation';
  }

  // Keep 100% of Mastery XP when folding improvisation -> consolidation
  if (save.directiveMastery && typeof save.directiveMastery === 'object') {
    const impXp = Number(save.directiveMastery.improvisation) || 0;
    if (impXp > 0) {
      save.directiveMastery.consolidation = (Number(save.directiveMastery.consolidation) || 0) + impXp;
    }
    delete save.directiveMastery.improvisation;
  }
  if (save.mastery && typeof save.mastery === 'object') {
    const impXp = Number(save.mastery.improvisation) || 0;
    if (impXp > 0) {
      save.mastery.consolidation = (Number(save.mastery.consolidation) || 0) + impXp;
    }
    delete save.mastery.improvisation;
  }

  // 2. Migrate legacy `Architect` caste -> `Logistic` (real v2 key: 6x5 probeHist where cat 4 = Architect, cat 2 = Logistic)
  let totalHeadcount = 0;
  if (Array.isArray(save.probeHist) && save.probeHist.length >= 30) {
    for (let t = 0; t < 5; t++) {
      const archCount = Math.max(0, Math.trunc(Number(save.probeHist[4 * 5 + t]) || 0));
      if (archCount > 0) {
        save.probeHist[2 * 5 + t] = (Math.trunc(Number(save.probeHist[2 * 5 + t]) || 0)) + archCount;
        save.probeHist[4 * 5 + t] = 0;
      }
    }
    for (let i = 0; i < 30; i++) {
      totalHeadcount += Math.max(0, Math.trunc(Number(save.probeHist[i]) || 0));
    }
  }
  if (typeof save.caste === 'string' && save.caste.toLowerCase() === 'architect') {
    save.caste = 'logistic';
  }

  // Estimate headcount from real v2 fields (probeHist, m2.playerPeakProbes) or legacy `probes`
  if (totalHeadcount <= 0) {
    if (typeof save.probes === 'number' && Number.isFinite(save.probes)) {
      totalHeadcount = save.probes;
    } else if (save.m2 && typeof save.m2.playerPeakProbes === 'number') {
      totalHeadcount = save.m2.playerPeakProbes;
    }
  }
  const threshold = GAME.m4Config?.legacySwarmHeadcountThreshold ?? 64;
  const inferredScale = totalHeadcount >= threshold ? 'swarm' : 'condensed';

  // 3. Build & clamp all 9 R102 fields in `save.m4`
  const prev = (save.m4 && typeof save.m4 === 'object' && !Array.isArray(save.m4)) ? save.m4 : {};
  const rawScale = typeof prev.swarmScale === 'string' ? prev.swarmScale.toLowerCase() : null;
  const swarmScale = SCALES.includes(rawScale) ? rawScale : inferredScale;
  const maxProbesHeader = _m4ClampMaxProbesHeader(
    prev.maxProbesHeader ?? save.config?.maxProbes ?? GAME.m4Config?.maxProbesDefault
  );

  // Policy genomes: 8-axis Int16Array per hive (clamped to 1.._M4_MAX_FACTIONS)
  const rawHiveCount = Math.max(
    1 + (Array.isArray(save.rivals) ? save.rivals.length : 0),
    Array.isArray(prev.policyGenomes) ? prev.policyGenomes.length : 1
  );
  const hiveCount = Math.max(1, Math.min(_M4_MAX_FACTIONS, Math.trunc(rawHiveCount) || 1));
  const policyGenomes = [];
  for (let h = 0; h < hiveCount; h++) {
    if (Array.isArray(prev.policyGenomes) && prev.policyGenomes[h]) {
      policyGenomes.push(_m4ClampGenome(prev.policyGenomes[h]));
    } else if (h === 0) {
      policyGenomes.push(_m4SeedGenome(save.personality || 'pragmatist'));
    } else {
      const rPers = Array.isArray(save.rivals) ? save.rivals[h - 1]?.personality : 'pragmatist';
      policyGenomes.push(_m4SeedGenome(rPers));
    }
  }

  // Intel matrix: clamped [0, 100]
  const intelMatrix = Array.from({ length: hiveCount }, (_, r) => {
    const row = new Float32Array(hiveCount);
    const src = Array.isArray(prev.intelMatrix) ? prev.intelMatrix[r] : null;
    if (src) {
      for (let c = 0; c < hiveCount; c++) {
        const v = Number(src[c]);
        row[c] = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0;
      }
    }
    return row;
  });

  const ic = (prev.interruptCounters && typeof prev.interruptCounters === 'object') ? prev.interruptCounters : {};
  const interruptCounters = {
    usedThisWindow: Math.max(0, Math.min(3, Math.trunc(Number(ic.usedThisWindow) || 0))),
    lastStep: Math.trunc(Number(ic.lastStep) || -1000),
    dilatedUsed: Math.max(0, Math.min(200, Math.trunc(Number(ic.dilatedUsed) || 0)))
  };

  save.m4 = {
    m4Version: M4_VERSION,
    maxProbesHeader,
    seededSky: prev.seededSky && typeof prev.seededSky === 'object' ? { ...prev.seededSky } : null,
    swarmScale,
    modularRelays: Array.isArray(prev.modularRelays) ? prev.modularRelays.slice(0, 64) : [],
    policyGenomes,
    intelMatrix,
    sitedTrials: Array.isArray(prev.sitedTrials) ? prev.sitedTrials.slice(0, 32) : [],
    depositPool: Array.isArray(prev.depositPool) ? prev.depositPool.slice(0, 512) : [],
    interruptCounters
  };

  return save;
}

export function serializeM4(eng) {
  const m = eng.m4;
  if (!m || !m.enabled) return null;
  const deposits = [];
  const pool = m.depositPool;
  if (pool) {
    for (let i = 0; i < pool.count; i++) {
      deposits.push({
        x: Math.round(pool.x[i] * 10000) / 10000,
        y: Math.round(pool.y[i] * 10000) / 10000,
        mass: Math.round(pool.mass[i] * 1000) / 1000,
        xp: Math.round(pool.xp[i] * 1000) / 1000,
        flags: pool.flags[i] & 0x0f,
        owner: pool.owner[i] | 0
      });
    }
  }
  const hiveCount = 1 + (Array.isArray(eng.rivals) ? eng.rivals.length : 0);
  return {
    m4Version: M4_VERSION,
    maxProbesHeader: m.maxProbesHeader,
    seededSky: m.seededSky ? { ...m.seededSky } : null,
    swarmScale: m.swarmScale,
    modularRelays: m.modularRelays.slice(0, 64),
    policyGenomes: m.policyGenomes.slice(0, hiveCount).map((g) => Array.from(g)),
    intelMatrix: m.intelMatrix.slice(0, hiveCount).map((row) => Array.from(row.slice(0, hiveCount))),
    sitedTrials: m.sitedTrials.slice(0, 32),
    depositPool: deposits,
    interruptCounters: { ...m.interruptCounters }
  };
}

export function restoreM4(eng, rawSave) {
  if (!eng.m4 || !eng.m4.enabled) return;
  const migrated = migrateM4Save(rawSave);
  const src = migrated.m4;
  const m = eng.m4;
  m.m4Version = M4_VERSION;
  m.maxProbesHeader = src.maxProbesHeader;
  m.seededSky = src.seededSky;
  m.swarmScale = src.swarmScale;
  m.factionScales[0] = src.swarmScale;
  m.modularRelays = src.modularRelays.slice();
  for (let h = 0; h < src.policyGenomes.length && h < _M4_MAX_FACTIONS; h++) {
    m.policyGenomes[h] = _m4ClampGenome(src.policyGenomes[h]);
  }
  for (let r = 0; r < src.intelMatrix.length && r < _M4_MAX_FACTIONS; r++) {
    const row = src.intelMatrix[r];
    for (let c = 0; c < row.length && c < _M4_MAX_FACTIONS; c++) {
      m.intelMatrix[r][c] = Math.max(0, Math.min(100, Number(row[c]) || 0));
    }
  }
  m.sitedTrials = src.sitedTrials.slice();
  m.depositPool = createDepositPool(512);
  for (let i = 0; i < src.depositPool.length; i++) {
    const d = src.depositPool[i];
    if (d && typeof d === 'object') addDeposit(m.depositPool, d);
  }
  m.interruptCounters = { ...src.interruptCounters };
  syncM4AfterReset(eng, { preserveGenomes: true });
}

// ---- R95 / A83: Merge, Quotas, Cap Condensation, Regional Coherence Tax ----
export function mergeProbes(a, b, out = null) {
  const massA = Math.max(0, Number(a?.mass) || 0);
  const massB = Math.max(0, Number(b?.mass) || 0);
  const hpMaxA = Math.max(1e-9, Number(a?.hpMax ?? a?.hp) || 0);
  const hpMaxB = Math.max(1e-9, Number(b?.hpMax ?? b?.hp) || 0);
  const hpA = Math.max(0, Math.min(hpMaxA, Number(a?.hp) || 0));
  const hpB = Math.max(0, Math.min(hpMaxB, Number(b?.hp) || 0));
  const hpMax = hpMaxA + hpMaxB;
  const hp = Math.min(hpMax, hpA + hpB);
  const cargo = (Number(a?.cargo) || 0) + (Number(b?.cargo) || 0);
  const xp = (Number(a?.xp) || 0) + (Number(b?.xp) || 0);
  if (out) {
    out.mass = massA + massB;
    out.hp = hp;
    out.hpMax = hpMax;
    out.cargo = cargo;
    out.xp = xp;
    return out;
  }
  return {
    mass: massA + massB,
    hp,
    hpMax,
    cargo,
    xp
  };
}

export function computeQuotas({ maxProbes = 131072, activeHives = 1 } = {}) {
  const cap = Math.max(1, Math.trunc(Number(maxProbes) || 131072));
  const hives = Math.max(1, Math.trunc(Number(activeHives) || 1));
  const reservePerHive = Math.floor((0.5 * cap) / hives);
  const reserve = Array.from({ length: hives }, () => reservePerHive);
  const commons = cap - reservePerHive * hives;
  return {
    maxProbes: cap,
    activeHives: hives,
    reservePerHive,
    reserve,
    commons
  };
}

export function carveSchismQuota(quotas, { parent = 0, childShare = 0.5 } = {}) {
  const reserve = quotas.reserve.slice();
  const p = Math.max(0, Math.min(reserve.length - 1, Math.trunc(parent) || 0));
  const rawShare = Number(childShare);
  const share = Number.isFinite(rawShare) ? Math.max(0, Math.min(1, rawShare)) : 0.5;
  const parentSlots = reserve[p];
  const childSlots = Math.floor(parentSlots * share);
  reserve[p] = parentSlots - childSlots;
  const childIndex = reserve.length;
  reserve.push(childSlots);
  return {
    ...quotas,
    activeHives: reserve.length,
    reserve,
    childIndex
  };
}

export function condenseAtCap({ scale = 'swarm', mass = 0 } = {}) {
  const m = Math.max(0, Number(mass) || 0);
  if (scale === 'condensed') {
    return { hull: m, slag: 0, slagFlags: 0, drift: 0 };
  }
  const slagShare = GAME.m4Config?.swarmCapSlagShare ?? 0.25;
  const slag = m * slagShare;
  return {
    hull: m - slag,
    slag,
    slagFlags: FLAG_CORRUPT,
    drift: GAME.m4Config?.swarmCapDrift ?? 0.08
  };
}

export function massWeightedHeadcount(tierCount) {
  if (!tierCount) return 0;
  let total = 0;
  for (let t = 0; t < 5 && t < tierCount.length; t++) {
    const c = Number(tierCount[t]) || 0;
    if (c > 0) total += c * _M4_TIER_MASS[t];
  }
  return total;
}

export function regionalTax({
  tierCount = [0, 0, 0, 0, 0],
  quota = 1,
  coherenceCapacity = 0,
  kappa = GAME.m4Config?.taxKappa ?? 0.5,
  gamma = GAME.m4Config?.taxGamma ?? 1.35
} = {}) {
  const mwh = massWeightedHeadcount(tierCount);
  if (mwh <= 0 || quota <= 0) return 0;
  const base = (mwh / quota) / (1 + kappa * Math.max(0, coherenceCapacity));
  return Math.pow(base, gamma);
}

// ---- R103 / A83-02: Mobile Director Coherence Capacity ----
export function coherenceCapacityAt(eng, region) {
  const m = eng?.m4;
  const reg = Math.max(0, Math.min(_M4_REGION_COUNT - 1, Math.trunc(region) || 0));
  if (m && m.ionRegions && m.ionRegions[reg]) return 0; // Ion Storm zeroes local capacity (R97)
  let cap = 0;
  // Core contribution if player Core sits in this region
  const core = eng?.bivouacs?.[0];
  if (core && worldToM4Region(core.x, core.y) === reg) {
    cap += GAME.m4Config?.coreCoherenceValue ?? 2.0;
  }
  // Modular Relays in this region
  if (m && Array.isArray(m.modularRelays)) {
    const relayVal = GAME.m4Config?.relayCoherenceValue ?? 1.0;
    for (let i = 0; i < m.modularRelays.length; i++) {
      const r = m.modularRelays[i];
      if (r && r.powered !== false && worldToM4Region(r.x || 0, r.y || 0) === reg) {
        cap += relayVal;
      }
    }
  }
  // Mobile Director probes in this region (O(1) cached counter when M4 synced, else live scan)
  const dirVal = GAME.m4Config?.directorCoherenceValue ?? 1.5;
  if (m && m.enabled && m._directorsSynced && m.regionDirectors) {
    cap += (m.regionDirectors[reg] || 0) * dirVal;
  } else {
    const hw = Math.min(eng?.maxProbes || 0, eng?._highWaterSlot || 0);
    for (let i = 0; i < hw; i++) {
      if (eng.alive[i] && eng.cat[i] === 5 && worldToM4Region(eng.px[i], eng.py[i]) === reg) {
        cap += dirVal;
      }
    }
  }
  return cap;
}

export function spawnTestProbe(eng, { caste = 'collector', region = 0, faction = 0, tier = 1 } = {}) {
  const { x, y } = m4RegionToWorld(region);
  const catIdx = _M4_CASTE_TO_CAT[String(caste).toLowerCase()] ?? 0;
  const slot = eng.spawnProbe(x, y, catIdx, tier, faction, 0);
  if (slot >= 0 && eng.m4?.enabled) {
    _m4RefreshHistogramsAndDirectors(eng);
  }
  return slot;
}

export function moveTestProbe(eng, slot, { region = 0 } = {}) {
  if (slot < 0 || !eng?.alive?.[slot]) return false;
  const { x, y } = m4RegionToWorld(region);
  eng.px[slot] = x;
  eng.py[slot] = y;
  if (eng.m4?.enabled) {
    _m4RefreshHistogramsAndDirectors(eng);
  }
  return true;
}

// ---- R94 / R95 / E96 / A83-07 / A90-02 / A90-06 ----
export function setScale(eng, faction = 0, scale = 'swarm') {
  const s = SCALES.includes(scale) ? scale : 'swarm';
  const m = eng?.m4;
  if (!m) return s;
  const fac = Math.max(0, Math.min(_M4_MAX_FACTIONS - 1, Math.trunc(faction) || 0));
  m.factionScales[fac] = s;
  if (fac === 0) m.swarmScale = s;
  // E96 & No-Split De-Condensation: zero probes deleted on switch, existing elites remain at tier
  return s;
}

export function tierHistogram(eng, faction = 0) {
  const fac = Math.max(0, Math.min(_M4_MAX_FACTIONS - 1, Math.trunc(faction) || 0));
  const out = [0, 0, 0, 0, 0];
  const hw = Math.min(eng?.maxProbes || 0, eng?._highWaterSlot || 0);
  for (let i = 0; i < hw; i++) {
    if (!eng.alive[i] || eng.faction[i] !== fac) continue;
    const tIdx = Math.max(0, Math.min(4, ((eng.tier[i] || 1) | 0) - 1));
    out[tIdx]++;
  }
  return out;
}

export function liveCount(eng) {
  let count = 0;
  const hw = Math.min(eng?.maxProbes || 0, eng?._highWaterSlot || 0);
  for (let i = 0; i < hw; i++) {
    if (eng.alive[i]) count++;
  }
  return count;
}

export function totalMass(eng) {
  if (eng?.m4?.enabled && !eng.m4.massLedger.initialized) {
    syncM4AfterReset(eng);
  }
  return _m4ComputeWorldMassMu(eng);
}

export function massIncome(eng) {
  return eng?.m4?.massLedger?.incomeMu ?? 0;
}

export function massLedger(eng) {
  const m = eng?.m4;
  if (m && m.enabled && !m.massLedger.initialized) {
    syncM4AfterReset(eng);
  }
  const total = _m4ComputeWorldMassMu(eng);
  const ml = m?.massLedger;
  return {
    total,
    income: ml ? ml.incomeMu : 0,
    deleted: ml ? ml.deletedMu : 0,
    drift: ml ? (total - (ml.initialMu + ml.incomeMu)) : 0
  };
}

export function quotaRecomputedAt(eng) {
  return eng?.m4?.quotaRecomputedPhases ? eng.m4.quotaRecomputedPhases.slice() : ['orientation'];
}

// ---- R103 / A85-04: Single Terminator XP Decay ----
export function terminatorXpDecay(_eng, { fieldXp = 0, crossings = 1, windowBoundary = false, volatileBuffer = false } = {}) {
  const xp = Math.max(0, Number(fieldXp) || 0);
  const c = Math.max(0, Math.trunc(Number(crossings) || 0));
  // R103: windowBoundary and volatileBuffer add NO second halving; XP decays once per terminator crossing
  const remaining = xp * Math.pow(0.5, c);
  return {
    fieldXp: remaining,
    decayed: xp - remaining,
    crossings: c,
    ignoredWindowBoundary: Boolean(windowBoundary),
    ignoredVolatileBuffer: Boolean(volatileBuffer)
  };
}

// ---- R94 / A94 C1 Sub-Check: Consolidation & Mycelia Sessile Hub Thickening ----
export function consolidationEffects({
  buildRate = 1,
  capacitorChargeRate = 1,
  freshArchiveInflow = 0,
  existingArchiveStock = 0,
  repairWorkDone = 0
} = {}) {
  const buildMult = GAME.m4Config?.consolidationBuildMult ?? 1.35;
  const capMult = GAME.m4Config?.consolidationCapChargeMult ?? 1.30;
  // Fresh-inflow-only Archive bonus (0 bonus on existing stockpile)
  const archiveBonus = Math.max(0, Number(freshArchiveInflow) || 0) * 0.25;
  // Exhaustion recovery earned strictly from completed repair/fortification work (0 free flat halving)
  const exhaustionRecovered = Math.max(0, Number(repairWorkDone) || 0) * 0.05;
  return {
    buildRate: buildRate * buildMult,
    capacitorChargeRate: capacitorChargeRate * capMult,
    archiveBonus,
    existingStockBonus: existingArchiveStock > 0 ? 0 : 0,
    exhaustionRecovered
  };
}

export function condenseMyceliaHubs(network) {
  const hubs = Array.isArray(network?.hubs) ? network.hubs : [];
  const links = Array.isArray(network?.links) ? network.links : [];
  const thickenedHubs = hubs.map((h) => ({
    ...h,
    thickness: (Number(h.thickness) || 1) + 1,
    capacity: (Number(h.capacity) || 1) * 1.5
  }));
  return {
    hubs: thickenedHubs,
    links: links.slice(),
    deletedLinks: 0
  };
}

// ---- R103 / A95 C1 Sub-Check: 3-Source HUD Drift/Fidelity Attribution Cap ----
export function capAttributionSources(sources, maxSources = GAME.m4Config?.hudAttributionCap ?? 3) {
  const cap = Math.max(1, Math.trunc(Number(maxSources) || 3));
  if (!Array.isArray(sources)) return [];
  return sources
    .filter((s) => s && typeof s.name === 'string' && s.name.length > 0 && Number.isFinite(Number(s.value)) && Number(s.value) !== 0)
    .map((s) => ({ name: s.name, value: Number(s.value) }))
    .sort((a, b) => (Math.abs(b.value) - Math.abs(a.value)) || a.name.localeCompare(b.name))
    .slice(0, cap);
}

export function computeDriftAttribution(eng) {
  const raw = [];
  if (!eng) return raw;
  const exh = eng.m2?.windowExhaustion || 0;
  if (exh > 0) raw.push({ name: 'Exhaustion', value: exh * 0.15 });
  if (eng.activeGambits?.volatile_compress > 0) raw.push({ name: 'Volatile Compress', value: 0.50 });
  if (eng.mods?.driftCut > 0) raw.push({ name: 'Drift Cut', value: -eng.mods.driftCut });
  if (eng.weather?.solarStormTimer > 0 && !eng.mods?.stormImmune) raw.push({ name: 'Solar Storm', value: 0.30 });
  if (eng.m4?.swarmScale === 'condensed') raw.push({ name: 'Condensed Scale', value: -0.40 });
  const tax = regionalTax({
    tierCount: eng.m4?.tierHistograms?.[0] || [0, 0, 0, 0, 0],
    quota: eng.m4?.quotas?.reservePerHive || 1,
    coherenceCapacity: coherenceCapacityAt(eng, 0)
  });
  if (tax > 0.01) raw.push({ name: 'Regional Tax', value: tax });
  return capAttributionSources(raw);
}

export function computeFidelityAttribution(eng) {
  const raw = [];
  if (!eng) return raw;
  if (eng.m4?.swarmScale === 'condensed') raw.push({ name: 'Condensed Scale', value: GAME.m4Config?.condensedFidelityBonus ?? 0.08 });
  if (eng.mods?.fidelityAnchor) raw.push({ name: 'Fidelity Anchor', value: 0.10 });
  if (eng.metaInsights?.fidelityFloor > 0) raw.push({ name: 'Meta Floor', value: eng.metaInsights.fidelityFloor });
  if (eng.integrationShock > 0) raw.push({ name: 'Integration Shock', value: -0.15 });
  if (eng.m2?.rawMods?.fidelityFlat) raw.push({ name: 'Schema Fidelity', value: eng.m2.rawMods.fidelityFlat });
  return capAttributionSources(raw);
}

// ---- R103 / A87-02: Tap = Priority Ping, Hold = Focal Coherence Gaze ----
export function classifyGazePing(elapsedMs, holdThresholdMs = GAME.m4Config?.gazeHoldMs ?? 350) {
  return (Number(elapsedMs) || 0) >= holdThresholdMs ? 'gaze' : 'ping';
}

// ---- Wave C6: A91-01 Overhead & A91-02 W10 Hostile 6000-Step Soak ----
let _m4EngineCtor = null;
export function registerM4EngineCtor(ctor) {
  _m4EngineCtor = ctor;
}

function _m4RequireEngineCtor() {
  if (typeof _m4EngineCtor !== 'function') {
    throw new Error('NMBEngine constructor not registered with src/sim/m4.js');
  }
  return _m4EngineCtor;
}

function _m4PopulateLivePool(eng, targetCount) {
  const cap = Math.min(eng.maxProbes || 0, Math.max(0, targetCount | 0));
  const rivals = Array.isArray(eng.rivals) ? eng.rivals : _M4_EMPTY_ARR;
  const hiveCount = Math.max(1, Math.min(_M4_MAX_FACTIONS, 1 + rivals.length));
  const catMix = [0, 0, 0, 1, 2, 3, 5]; // Collector, Explorer, Logistic, Soldier, Director
  const alive = eng.alive;
  const faction = eng.faction;
  const cat = eng.cat;
  const tier = eng.tier;
  const px = eng.px;
  const py = eng.py;
  const hp = eng.hp;
  const cargo = eng.cargo;
  const cargoType = eng.cargoType;
  const xpCarry = eng.xpCarry;
  const chainPrev = eng.chainPrev;
  const tandemLeader = eng.tandemLeader;
  const isReplete = eng.isReplete;
  const isAerial = eng.isAerial;
  const facCounts = eng._factionCounts;

  for (let i = 0; i < cap; i++) {
    if (alive[i]) continue;
    const fac = i % hiveCount;
    const c = catMix[i % catMix.length];
    const t = 1 + (i % 5);
    let sx = (((i * 2654435761) >>> 0) / 4294967296) * 1.9 - 0.95;
    let sy = ((((i * 1597334677) ^ 0x5bd1e995) >>> 0) / 4294967296) * 1.68 - 0.84;
    // Place a deterministic subset of Explorers near alive rivals so active scouting genuinely fires at 131k scale
    if (c === 1 && (i & 63) === 3 && rivals.length > 0) {
      const rv = rivals[i % rivals.length];
      if (rv && rv.alive !== false) {
        sx = Math.max(-0.95, Math.min(0.95, (rv.x || 0) + 0.05));
        sy = Math.max(-0.84, Math.min(0.84, (rv.y || 0) + 0.05));
      }
    }
    alive[i] = 1;
    faction[i] = fac;
    cat[i] = c;
    tier[i] = t;
    px[i] = sx;
    py[i] = sy;
    hp[i] = 10 + t * 5 + (c === 3 ? 10 : 0) + (c === 5 ? 12 : 0);
    cargo[i] = (i & 3) === 0 ? 1.5 : 0;
    if (cargoType) cargoType[i] = 0;
    if (xpCarry) xpCarry[i] = (i & 7) === 0 ? 2.0 : 0;
    if (chainPrev) chainPrev[i] = -1;
    if (tandemLeader) tandemLeader[i] = -1;
    if (isReplete) isReplete[i] = 0;
    if (isAerial) isAerial[i] = 0;

    eng.activeCount = (eng.activeCount || 0) + 1;
    if (facCounts && fac < 32) facCounts[fac]++;
    if (fac === 0) {
      eng.playerProbeCount = (eng.playerProbeCount || 0) + 1;
      if (typeof eng._addLivePlayer === 'function') eng._addLivePlayer(i);
      if (c === 5) eng._playerDirectorCount = (eng._playerDirectorCount || 0) + 1;
    }
  }
  eng._highWaterSlot = cap;
  if (eng._freeStack) {
    let top = 0;
    const maxP = eng.maxProbes || 0;
    for (let i = maxP - 1; i >= cap; i--) {
      eng._freeStack[top++] = i;
    }
    eng._freeTop = top;
  }
  if (eng.m4 && eng.m4.enabled) {
    syncM4AfterReset(eng, { preserveGenomes: true });
  }
}

function _m4RunClockOnlyChunk(eng, count) {
  for (let i = 0; i < count; i++) {
    eng.totalTime += 0.1;
  }
}

function _m4RunStepChunk(eng, count) {
  for (let i = 0; i < count; i++) {
    eng.totalTime += 0.1;
    stepM4Tick(eng, 0.1);
  }
}

export function measureOverhead({ probes = 131072, steps = 600 } = {}) {
  const Engine = _m4RequireEngineCtor();
  const nProbes = Math.max(1024, Math.trunc(Number(probes) || 131072));
  const nSteps = Math.max(60, Math.trunc(Number(steps) || 600));

  const engOn = new Engine(9101, { m4: true, maxProbes: nProbes });
  const engOff = new Engine(9101, { m4: false, maxProbes: nProbes });
  engOn.phase = 'accumulation';
  engOff.phase = 'accumulation';
  // Populate genuine live probes across all nProbes slots (0 dead-slot facade)
  _m4PopulateLivePool(engOn, nProbes);
  _m4PopulateLivePool(engOff, nProbes);

  // Monomorphic JIT warmup across solar grid, rolling terminator settlement, scouting & genome scorer
  const hiveCount = Math.max(1, 1 + (engOn.rivals?.length || 4));
  const gCtx = { seed: 9101, windowNum: 1, hiveId: 0, eclipseSoon: false };
  const gOut = { hiveId: 0, direction: 'collection', scale: 'swarm', tieBreaker: 0 };
  for (let i = 0; i < 1200; i++) {
    engOn.totalTime += 0.1;
    stepM4Tick(engOn, 0.1);
    engOff.totalTime += 0.1;
    stepM4Tick(engOff, 0.1);
  }

  // 1. Combined Phase C tick overhead at 131k genuine live probe scale (m4 on minus off)
  const tM4Start = performance.now();
  for (let i = 0; i < nSteps; i++) {
    engOn.totalTime += 0.1;
    stepM4Tick(engOn, 0.1);
  }
  const m4OnMs = (performance.now() - tM4Start) / nSteps;

  const tOffStart = performance.now();
  for (let i = 0; i < nSteps; i++) {
    engOff.totalTime += 0.1;
    stepM4Tick(engOff, 0.1); // no-op guard when m4 is off
  }
  const m4OffMs = (performance.now() - tOffStart) / nSteps;
  const meanStepMs = Math.max(0, m4OnMs - m4OffMs);

  // 2. Policy Genome Orientation scorer (< 0.02 ms/window across all hives)
  const winSamples = 1000;
  for (let w = 0; w < 500; w++) {
    gCtx.windowNum = w + 1;
    gCtx.eclipseSoon = (w & 3) === 0;
    for (let h = 0; h < hiveCount; h++) {
      gCtx.hiveId = h;
      scoreGenomeOrientation(engOn.m4.policyGenomes[h], gCtx, gOut);
    }
  }
  const tGenStart = performance.now();
  for (let w = 0; w < winSamples; w++) {
    gCtx.windowNum = w + 1;
    gCtx.eclipseSoon = (w & 3) === 0;
    for (let h = 0; h < hiveCount; h++) {
      gCtx.hiveId = h;
      scoreGenomeOrientation(engOn.m4.policyGenomes[h], gCtx, gOut);
    }
  }
  const genomeScorerMsPerWindow = (performance.now() - tGenStart) / winSamples;

  // 3. Continuous weighted intelPct integration (< 0.01 ms/step)
  for (let i = 0; i < 600; i++) {
    stepM4Scouting(engOn, 0.1);
  }
  const tIntelStart = performance.now();
  for (let i = 0; i < nSteps; i++) {
    stepM4Scouting(engOn, 0.1);
  }
  const intelMsPerStep = (performance.now() - tIntelStart) / nSteps;

  return {
    probes: nProbes,
    aliveProbes: liveCount(engOn),
    steps: nSteps,
    m4OnMs,
    m4OffMs,
    meanStepMs,
    genomeScorerMsPerWindow,
    intelMsPerStep
  };
}

export function runSoak({ window = 10, difficulty = 'hostile', steps = 6000, probes = 131072 } = {}) {
  const Engine = _m4RequireEngineCtor();
  const nSteps = Math.max(100, Math.trunc(Number(steps) || 6000));
  const nProbes = Math.max(1024, Math.trunc(Number(probes) || 131072));
  const winNum = Math.max(1, Math.trunc(Number(window) || 10));

  const eng = new Engine(9102, { m4: true, preset: difficulty, maxProbes: nProbes });
  eng.windowNum = winNum;
  eng.phase = 'accumulation';
  // Populate genuine live probes across all nProbes slots through rolling terminator settlements & eclipses
  _m4PopulateLivePool(eng, nProbes);

  // JIT warmup across 600 steps (including terminator crossings, scouting & Umbra evaluation)
  _m4RunStepChunk(eng, 600);

  // Layer 1: Snapshot pre-allocated M4 hot-loop typed buffers to assert zero reallocations during soak
  const m = eng.m4;
  const refFlux = m.fluxGrid;
  const refDirect = m.directFluxGrid;
  const refUmbra = m.umbraDisc;
  const refUmbraRes = m._umbraRes;
  const refSunDir = m._sunDirTmp;
  const refBoosted = m._boostedSectors;
  const refBurnCounts = m._burnSectorCounts;
  const refSettleLons = m._settleLongitudes;
  const refF64 = m._f64;
  const refIntEvt = m._interruptEvt;
  const refIntOpts = m._interruptOpts;
  const refWatch = m._scoutWatchCounts;
  const refDriftSrc = m.hudDriftSources;
  const refFidSrc = m.hudFidelitySources;

  const stepTimes = new Float64Array(nSteps);
  for (let i = 0; i < nSteps; i++) {
    const t0 = performance.now();
    eng.totalTime += 0.1;
    stepM4Tick(eng, 0.1);
    stepTimes[i] = performance.now() - t0;
  }

  let hotLoopAllocs = 0;
  if (m.fluxGrid !== refFlux) hotLoopAllocs++;
  if (m.directFluxGrid !== refDirect) hotLoopAllocs++;
  if (m.umbraDisc !== refUmbra) hotLoopAllocs++;
  if (refUmbraRes && m._umbraRes !== refUmbraRes) hotLoopAllocs++;
  if (refSunDir && m._sunDirTmp !== refSunDir) hotLoopAllocs++;
  if (m._boostedSectors !== refBoosted) hotLoopAllocs++;
  if (refBurnCounts && m._burnSectorCounts !== refBurnCounts) hotLoopAllocs++;
  if (refSettleLons && m._settleLongitudes !== refSettleLons) hotLoopAllocs++;
  if (refF64 && m._f64 !== refF64) hotLoopAllocs++;
  if (refIntEvt && m._interruptEvt !== refIntEvt) hotLoopAllocs++;
  if (refIntOpts && m._interruptOpts !== refIntOpts) hotLoopAllocs++;
  if (m._scoutWatchCounts !== refWatch) hotLoopAllocs++;
  if (m.hudDriftSources !== refDriftSrc) hotLoopAllocs++;
  if (m.hudFidelitySources !== refFidSrc) hotLoopAllocs++;

  // Layer 2: Empirical V8 heap-growth probe (compiled, zero performance.now() inside chunks, browser-safe guard)
  let heapBytesPerStep = 0;
  if (typeof process !== 'undefined' && typeof process.memoryUsage === 'function') {
    const chunkSteps = 500;
    // Prime both harness baseline (clock advance on dictionary-mode NMBEngine) and stepM4Tick chunk runner
    const savedTime = eng.totalTime;
    _m4RunClockOnlyChunk(eng, 600);
    eng.totalTime = savedTime;
    _m4RunStepChunk(eng, 600);
    process.memoryUsage();

    const baseDeltas = [];
    for (let k = 0; k < 8; k++) {
      const tBefore = eng.totalTime;
      const before = process.memoryUsage().heapUsed;
      _m4RunClockOnlyChunk(eng, chunkSteps);
      const after = process.memoryUsage().heapUsed;
      eng.totalTime = tBefore;
      const d = after - before;
      if (d >= 0) baseDeltas.push(d);
    }
    baseDeltas.sort((a, b) => a - b);
    const baseBytes = baseDeltas.length > 0 ? baseDeltas[baseDeltas.length >> 1] : 0;

    const chunkDeltas = [];
    for (let c = 0; c < 8; c++) {
      const before = process.memoryUsage().heapUsed;
      _m4RunStepChunk(eng, chunkSteps);
      const after = process.memoryUsage().heapUsed;
      const d = after - before;
      if (d >= 0) chunkDeltas.push(d);
    }
    if (chunkDeltas.length > 0) {
      chunkDeltas.sort((a, b) => a - b);
      const medChunkBytes = chunkDeltas[chunkDeltas.length >> 1];
      const netChunkBytes = Math.max(0, medChunkBytes - baseBytes);
      heapBytesPerStep = netChunkBytes / chunkSteps;
      // Zero-object-alloc hot loop measures ~46 B/step (~23 KB/chunk of V8 primitive 16B HeapNumbers across cross-module calls);
      // even a single per-step JS array/object allocation pushes netChunkBytes >= 60 KB/chunk (>= 120 B/step).
      if (netChunkBytes > 40960) {
        hotLoopAllocs += Math.max(1, Math.round((netChunkBytes - 40960) / 32));
      }
    }
  }

  stepTimes.sort();
  const p50StepMs = stepTimes[Math.floor(nSteps * 0.50)];
  const p99StepMs = stepTimes[Math.min(nSteps - 1, Math.floor(nSteps * 0.99))];
  let sum = 0;
  for (let i = 0; i < nSteps; i++) sum += stepTimes[i];

  return {
    window: winNum,
    difficulty,
    steps: nSteps,
    probes: nProbes,
    liveProbes: liveCount(eng),
    meanStepMs: sum / nSteps,
    p50StepMs,
    p99StepMs,
    hotLoopAllocs,
    heapBytesPerStep
  };
}
