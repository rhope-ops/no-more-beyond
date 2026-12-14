// Phase B Wave B1 — Hydrate/Dehydrate Contract, Staggered Heartbeat & Offline Catch-Up
// Requirements: R37, E21, E28, E33, A23
// Zero circular imports: depends ONLY on catalog.js, sim/rng.js, sim/swarm.js, sim/state.js.

import { GAME } from '../../catalog.js';
import { createRng } from '../rng.js';
import { lutPow18 } from '../swarm.js';
import { CAT_COLLECTOR, CAT_SOLDIER, CAT_DIRECTOR, OUT_NORMAL } from '../state.js';
import { dehydrateM4, rehydrateM4, regionalTax, fluxAt, coherenceCapacityAt, tierHistogram } from '../m4.js';

const CONVERGENCE_CODES = Object.freeze({
  contested: 0,
  threshold: 1,
  sabotage: 2,
  converged: 3
});
const CODE_TO_CONVERGENCE = Object.freeze(['contested', 'threshold', 'sabotage', 'converged']);

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function nowMs() {
  return (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
}

// R57: Precomputed 256-entry LUT for g(q) = q^1.2 / (1 + q^1.2) on q in [0, 8] (zero Math.pow in hot path)
const PHYS_LUT_SIZE = 256;
const PHYS_LUT_MAX_Q = 8.0;
const PHYS_G_LUT = new Float32Array(PHYS_LUT_SIZE + 1);
for (let i = 0; i <= PHYS_LUT_SIZE; i++) {
  const q = (i / PHYS_LUT_SIZE) * PHYS_LUT_MAX_Q;
  const q12 = Math.pow(q, 1.2);
  PHYS_G_LUT[i] = q12 / (1.0 + q12);
}

export function evalPhysarumG(q) {
  if (!Number.isFinite(q) || q <= 0) return 0;
  if (q >= PHYS_LUT_MAX_Q) return PHYS_G_LUT[PHYS_LUT_SIZE];
  const f = (q / PHYS_LUT_MAX_Q) * PHYS_LUT_SIZE;
  const idx = f | 0;
  const frac = f - idx;
  return PHYS_G_LUT[idx] + (PHYS_G_LUT[idx + 1] - PHYS_G_LUT[idx]) * frac;
}

/**
 * Deterministic uint32 FNV-1a checksum over core mass, probe, Dyson, and M2.5 fields (R57 / A38).
 */
export function computePlanetRecordChecksum(rec) {
  if (!rec) return 0;
  let h = 2166136261 >>> 0;
  const mix = (v) => {
    const iv = Number.isFinite(v) ? Math.round(v * 1000) : 0;
    h ^= (iv & 0xFFFFFFFF);
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix(rec.planetId);
  mix(rec.initialMass);
  mix(rec.remainingMass);
  mix(rec.playerProbes);
  mix(rec.rivalTotalProbes);
  mix(rec.avatarBody);
  mix(rec.orbitalAspect);
  mix(rec.ringArc);
  mix(rec.cradleState);
  mix(rec.physCond);
  mix(rec.convMean);
  return h >>> 0;
}

// Canonical 64-scalar key map: 0..47 Phase B base + 48..63 M2.5 scalars (R57 / A37)
export const PLANET_RECORD_64_KEYS = Object.freeze([
  // 0..47 Phase B base (48 scalars)
  'planetId', 'seed', 'lastTick', 'rngCursor', 'windowNum', 'convergenceState',
  'initialMass', 'remainingMass', 'resCommon', 'resUncommon', 'resRare', 'resExotic', 'resNevenite', 'energy', 'energyCap',
  'playerProbes', 'playerSoldiers', 'playerDirectors', 'playerLogicalMult', 'playerInfectedCount', 'playerInfectedTimerMean',
  'rivalTotalProbes', 'rivalAliveCount', 'rivalPowerSum', 'rivalInfectedCount', 'coreHp', 'coreMaxHp',
  'playerRelays', 'playerCaches', 'playerQuarantineSmelters', 'rivalRelays', 'rivalCaches', 'territoryShare', 'exploredPct', 'massDriverBuilt',
  'arteryBin0', 'arteryBin1', 'arteryBin2', 'arteryBin3',
  'exhaustion', 'aggressionStreak', 'assaultActive', 'assaultResolveTick', 'assaultOutcomeCode',
  'shadeTimer', 'jamTimer', 'crustBurned', 'standingOrder',
  // 48..63 M2.5 scalars (16 scalars)
  'avatarBody', 'avatarPhase', 'lagSeconds', 'beamSrc', 'beamPower', 'beamEmitT', 'beamFocus',
  'orbitalAspect', 'aspectCharge', 'physFlux', 'physCond', 'ringArc', 'ringClosedT', 'cradleState', 'convMean', 'chk'
]);

/**
 * Packs a DehydratedPlanetRecord into an exact Float64Array(64) binary contract (0..47 Phase B + 48..63 M2.5).
 */
export function packPlanetRecord64(rec, out = new Float64Array(64)) {
  const dst = (out && out.length >= 64) ? out : new Float64Array(64);
  for (let i = 0; i < 64; i++) {
    const v = rec ? rec[PLANET_RECORD_64_KEYS[i]] : 0;
    dst[i] = Number.isFinite(v) ? v : 0;
  }
  return dst;
}

/**
 * Unpacks an exact Float64Array(64) back into a DehydratedPlanetRecord (preserving baseRec extra Phase B fields).
 */
export function unpackPlanetRecord64(arr, baseRec = null) {
  const rec = baseRec ? { ...baseRec } : {};
  if (!arr || arr.length < 64) return rec;
  for (let i = 0; i < 64; i++) {
    const v = arr[i];
    rec[PLANET_RECORD_64_KEYS[i]] = Number.isFinite(v) ? v : 0;
  }
  return rec;
}

/**
 * Creates a canonical ~57-scalar DehydratedPlanetRecord with fixed key order
 * so JSON.stringify(dehydrate(hydrate(r))) === JSON.stringify(r) is bit-exact.
 */
export function createDefaultPlanetRecord(body, engine) {
  const isHome = body.id === 0;
  const isRival = body.kind === 'rival';
  const baseSeed = ((engine?.seed ?? 20261209) ^ Math.imul((body.id + 1) | 0, 0x9E3779B1)) >>> 0;
  const rngCursor = (body.rngCursor >>> 0) || (baseSeed || 1);
  const prng = createRng(rngCursor);
  const initMass = body.massBudget || 100000;
  const rivalProbes = isRival ? Math.round(120 + prng() * 180) : 0;
  const rivalAlive = isRival ? 1 : 0;

  return {
    // Identity & Clocks (6)
    planetId: body.id | 0,
    seed: baseSeed,
    lastTick: engine?.space?.tickSeq ?? 0,
    rngCursor: prng.getState() >>> 0,
    windowNum: engine?.windowNum ?? 1,
    convergenceState: isHome ? (CONVERGENCE_CODES[engine?.convergenceState] ?? 0) : 0,
    // Mass & Resources (9)
    initialMass: initMass,
    remainingMass: body.remainingMass ?? initMass,
    resCommon: isRival ? 180 : 0,
    resUncommon: isRival ? 60 : 0,
    resRare: isRival ? 25 : 0,
    resExotic: 0,
    resNevenite: 0,
    energy: isHome ? (engine?.energy ?? 50) : 60,
    energyCap: isHome ? (engine?.energyCap ?? 100) : 100,
    // Player & Rival Probe Counts (12)
    playerProbes: isHome ? 1 : 0,
    playerSoldiers: 0,
    playerDirectors: 0,
    playerLogicalMult: 1.0,
    playerInfectedCount: 0,
    playerInfectedTimerMean: 0,
    rivalTotalProbes: rivalProbes,
    rivalAliveCount: rivalAlive,
    rivalPowerSum: isRival ? 1.25 : 0,
    rivalInfectedCount: 0,
    coreHp: 280,
    coreMaxHp: 280,
    // Structures & Territory (8)
    playerRelays: isHome ? 1 : 0,
    playerCaches: 0,
    playerQuarantineSmelters: 0,
    rivalRelays: isRival ? 2 : 0,
    rivalCaches: isRival ? 1 : 0,
    territoryShare: isHome ? 0.1 : 0,
    exploredPct: isHome ? 1.0 : 0,
    massDriverBuilt: 0,
    // Artery 4-Bin Histogram (4)
    arteryBin0: 0,
    arteryBin1: 0,
    arteryBin2: 0,
    arteryBin3: 0,
    // Exhaustion & Assault Continuity (10 — E21)
    exhaustion: 0,
    aggressionStreak: 0,
    assaultActive: 0,
    assaultAttackerFaction: -1,
    assaultTargetFaction: -1,
    assaultStartTick: 0,
    assaultResolveTick: 0,
    assaultAttackerPower: 0,
    assaultDefenderPower: 0,
    assaultOutcomeCode: 0,
    // Orbital Effects & Telemetry (8)
    shadeTimer: 0,
    jamTimer: 0,
    crustBurned: 0,
    lastHeartbeatTick: engine?.space?.tickSeq ?? 0,
    heartbeatLogCount: 0,
    outcomeChecksum: 0,
    lastSeenTick: engine?.space?.tickSeq ?? 0,
    standingOrder: 0,
    // M2.5 Space Scalars (16 — slots 48..63, R57)
    avatarBody: engine?.space?.avatar?.bodyId ?? 0,
    avatarPhase: engine?.space?.avatar?.phase ?? 0,
    lagSeconds: isHome ? 0 : 1,
    beamSrc: -1,
    beamPower: 0,
    beamEmitT: -1,
    beamFocus: 1.0,
    orbitalAspect: 0,
    aspectCharge: 0,
    physFlux: 0,
    physCond: 0.05,
    ringArc: 0,
    ringClosedT: -1,
    cradleState: 0,
    convMean: 0,
    chk: 0
  };
}

/**
 * Pure deterministic mid-assault resolution (E21).
 * Shared identically by both hydrated active planets and dehydrated heartbeats so
 * switching focus mid-assault produces the exact same outcome at the exact same tick.
 * Outcome codes: 1 = attacker victory, 2 = defender holds, 3 = mutual attrition draw.
 */
export function resolvePlanetAssault(rec, tickSeq) {
  if (!rec || rec.assaultActive !== 1) return 0;
  if (tickSeq < rec.assaultResolveTick) return 0;

  const atkPow = Math.max(0.01, rec.assaultAttackerPower || 1);
  const defPow = Math.max(0.01, rec.assaultDefenderPower || 1);
  // Deterministic Lanchester-ratio resolution (no Math.pow, pure ratio)
  const ratio = (atkPow * atkPow) / (atkPow * atkPow + defPow * defPow);
  let outcomeCode = 3;
  if (ratio >= 0.56) {
    outcomeCode = 1; // Attacker wins
    const lossFrac = clamp(0.15 + (1 - ratio) * 0.5, 0.1, 0.55);
    if (rec.assaultAttackerFaction === 0) {
      rec.playerProbes = Math.max(1, Math.round(rec.playerProbes * (1 - lossFrac)));
      rec.rivalTotalProbes = Math.max(0, Math.round(rec.rivalTotalProbes * 0.25));
      if (rec.rivalTotalProbes <= 0) rec.rivalAliveCount = 0;
    } else {
      rec.rivalTotalProbes = Math.max(1, Math.round(rec.rivalTotalProbes * (1 - lossFrac)));
      rec.playerProbes = Math.max(0, Math.round(rec.playerProbes * 0.35));
      rec.coreHp = Math.max(1, Math.round(rec.coreHp * 0.65));
    }
  } else if (ratio <= 0.44) {
    outcomeCode = 2; // Defender holds
    const lossFrac = clamp(0.15 + ratio * 0.5, 0.1, 0.55);
    if (rec.assaultAttackerFaction === 0) {
      rec.playerProbes = Math.max(0, Math.round(rec.playerProbes * (1 - lossFrac)));
      rec.rivalTotalProbes = Math.max(1, Math.round(rec.rivalTotalProbes * 0.85));
    } else {
      rec.rivalTotalProbes = Math.max(0, Math.round(rec.rivalTotalProbes * (1 - lossFrac)));
      rec.playerProbes = Math.max(1, Math.round(rec.playerProbes * 0.85));
    }
  } else {
    outcomeCode = 3; // Mutual attrition
    rec.playerProbes = Math.max(0, Math.round(rec.playerProbes * 0.65));
    rec.rivalTotalProbes = Math.max(0, Math.round(rec.rivalTotalProbes * 0.65));
  }

  rec.assaultActive = 0;
  rec.assaultOutcomeCode = outcomeCode;
  rec.heartbeatLogCount = (rec.heartbeatLogCount || 0) + 1;
  rec.outcomeChecksum = ((rec.outcomeChecksum * 31 + outcomeCode * 131 + (tickSeq | 0)) >>> 0);
  return outcomeCode;
}

/**
 * Extracts a compact ~57-scalar DehydratedPlanetRecord from the currently live NMBEngine.
 */
export function dehydratePlanet(engine, planetId) {
  const sp = engine.space;
  const pid = (planetId !== undefined ? planetId : (sp ? sp.focusedPlanetId : 0)) | 0;
  const prev = (sp && sp.planets && sp.planets[pid]) ? sp.planets[pid] : null;
  const meta = (sp && sp.activeMeta && sp.activeMeta[pid]) ? sp.activeMeta[pid] : prev;
  const sw = engine.m2 ? engine.m2.swarm : null;

  let playerProbes = 0;
  let playerSoldiers = 0;
  let playerDirectors = 0;
  let playerInfectedCount = 0;
  let playerInfectedTimerSum = 0;

  const hw = engine._highWaterSlot || 0;
  const alive = engine.alive;
  const fac = engine.faction;
  const cat = engine.cat;
  const infT = sw ? sw.infectTimer : null;

  for (let i = 0; i < hw; i++) {
    if (!alive[i]) continue;
    if (fac[i] === 0) {
      playerProbes++;
      if (cat[i] === CAT_SOLDIER) playerSoldiers++;
      else if (cat[i] === CAT_DIRECTOR) playerDirectors++;
      if (infT && infT[i] > 0) {
        playerInfectedCount++;
        playerInfectedTimerSum += infT[i];
      }
    }
  }

  // P7: Fold any remaining staged hydration or M2.5 overflow probes back in so delta === 0
  if (sp && sp.stagedHydration && sp.stagedHydration.planetId === pid) {
    const sh = sp.stagedHydration;
    let foldedInfected = 0;
    if (sh.active) {
      playerProbes += Math.max(0, sh.remainingProbes | 0);
      playerSoldiers += Math.max(0, sh.remainingSoldiers | 0);
      playerDirectors += Math.max(0, sh.remainingDirectors | 0);
      foldedInfected += Math.max(0, sh.remainingInfected | 0);
    }
    playerProbes += Math.max(0, sh.overflowProbes | 0);
    playerSoldiers += Math.max(0, sh.overflowSoldiers | 0);
    playerDirectors += Math.max(0, sh.overflowDirectors | 0);
    foldedInfected += Math.max(0, sh.overflowInfected | 0);
    if (foldedInfected > 0) {
      playerInfectedCount += foldedInfected;
      playerInfectedTimerSum += foldedInfected * Math.max(0, Number.isFinite(sh.infectTimerMean) ? sh.infectTimerMean : 0);
    }
    sh.active = false;
    sh.remainingProbes = 0;
    sh.remainingSoldiers = 0;
    sh.remainingDirectors = 0;
    sh.remainingInfected = 0;
    sh.overflowProbes = 0;
    sh.overflowSoldiers = 0;
    sh.overflowDirectors = 0;
    sh.overflowInfected = 0;
  }

  const playerInfectedTimerMean = playerInfectedCount > 0
    ? playerInfectedTimerSum / playerInfectedCount
    : 0;

  let rivalTotalProbes = 0;
  let rivalAliveCount = 0;
  let rivalPowerSum = 0;
  let rivalRelays = 0;
  let rivalCaches = 0;
  if (Array.isArray(engine.rivals)) {
    for (let r = 0; r < engine.rivals.length; r++) {
      const rv = engine.rivals[r];
      if (!rv || !rv.alive) continue;
      rivalAliveCount++;
      rivalTotalProbes += Math.round(rv.probes || 0);
      rivalPowerSum += (rv.power || 1.0);
      rivalRelays += rv.relays ? rv.relays.length : 0;
      rivalCaches += rv.caches ? rv.caches.length : 0;
    }
  }

  let playerQuarantineSmelters = 0;
  if (Array.isArray(engine.caches)) {
    for (let c = 0; c < engine.caches.length; c++) {
      if (engine.caches[c] && engine.caches[c].isQuarantine) playerQuarantineSmelters++;
    }
  }

  // Artery 4-bin conductance histogram
  let bin0 = meta ? (meta.arteryBin0 || 0) : 0;
  let bin1 = meta ? (meta.arteryBin1 || 0) : 0;
  let bin2 = meta ? (meta.arteryBin2 || 0) : 0;
  let bin3 = meta ? (meta.arteryBin3 || 0) : 0;
  if (sw && sw.arteryActiveCount > 0) {
    bin0 = 0; bin1 = 0; bin2 = 0; bin3 = 0;
    const aeD = sw.aeD;
    const activeEdges = sw.activeEdges;
    const ac = sw.arteryActiveCount;
    for (let k = 0; k < ac; k++) {
      const d = aeD[activeEdges[k]];
      if (d < 0.25) bin0++;
      else if (d < 0.50) bin1++;
      else if (d < 0.75) bin2++;
      else bin3++;
    }
  }

  const mdBuilt = (engine.m2 && engine.m2.convergence && engine.m2.convergence.massDriverRing && engine.m2.convergence.massDriverRing.built) ? 1 : 0;
  const rngCursor = engine.rng && engine.rng.world ? (engine.rng.world.getState() >>> 0) : (meta ? meta.rngCursor : 1);

  const rec = {
    // Identity & Clocks (6)
    planetId: pid,
    seed: meta ? meta.seed : (engine.seed >>> 0),
    lastTick: meta ? meta.lastTick : (sp ? sp.tickSeq : 0),
    rngCursor,
    windowNum: engine.windowNum | 0,
    convergenceState: CONVERGENCE_CODES[engine.convergenceState] ?? 0,
    // Mass & Resources (9)
    initialMass: engine.initialPlanetMass,
    remainingMass: engine.remainingPlanetMass,
    resCommon: engine.resources.common,
    resUncommon: engine.resources.uncommon,
    resRare: engine.resources.rare,
    resExotic: engine.resources.exotic,
    resNevenite: engine.resources.nevenite,
    energy: engine.energy,
    energyCap: engine.energyCap,
    // Player & Rival Probe Counts (12)
    playerProbes,
    playerSoldiers,
    playerDirectors,
    playerLogicalMult: engine.logicalMultiplier,
    playerInfectedCount,
    playerInfectedTimerMean,
    rivalTotalProbes,
    rivalAliveCount,
    rivalPowerSum,
    rivalInfectedCount: meta ? (meta.rivalInfectedCount || 0) : 0,
    coreHp: Number.isFinite(engine.coreHp) ? Math.max(0, engine.coreHp) : 100,
    coreMaxHp: (Number.isFinite(engine.coreMaxHp) && engine.coreMaxHp >= 1)
      ? engine.coreMaxHp
      : Math.max(1, Number.isFinite(engine.coreHp) ? engine.coreHp : 280),
    // Structures & Territory (8)
    playerRelays: Array.isArray(engine.bivouacs) ? engine.bivouacs.filter(b => b && b.active !== false).length : 0,
    playerCaches: Array.isArray(engine.caches) ? engine.caches.length : 0,
    playerQuarantineSmelters,
    rivalRelays,
    rivalCaches,
    territoryShare: meta ? (meta.territoryShare || 0) : 0,
    exploredPct: meta ? (meta.exploredPct || 0) : (typeof engine.getExploredPct === 'function' ? engine.getExploredPct() : 0),
    massDriverBuilt: mdBuilt,
    // Artery 4-Bin Histogram (4)
    arteryBin0: bin0,
    arteryBin1: bin1,
    arteryBin2: bin2,
    arteryBin3: bin3,
    // Exhaustion & Assault Continuity (10 — E21)
    exhaustion: engine.exhaustion || 0,
    aggressionStreak: engine.aggressionStreak || 0,
    assaultActive: meta ? (meta.assaultActive || 0) : 0,
    assaultAttackerFaction: meta ? (meta.assaultAttackerFaction ?? -1) : -1,
    assaultTargetFaction: meta ? (meta.assaultTargetFaction ?? -1) : -1,
    assaultStartTick: meta ? (meta.assaultStartTick || 0) : 0,
    assaultResolveTick: meta ? (meta.assaultResolveTick || 0) : 0,
    assaultAttackerPower: meta ? (meta.assaultAttackerPower || 0) : 0,
    assaultDefenderPower: meta ? (meta.assaultDefenderPower || 0) : 0,
    assaultOutcomeCode: meta ? (meta.assaultOutcomeCode || 0) : 0,
    // Orbital Effects & Telemetry (8)
    shadeTimer: meta ? (meta.shadeTimer || 0) : 0,
    jamTimer: meta ? (meta.jamTimer || 0) : 0,
    crustBurned: meta ? (meta.crustBurned || 0) : 0,
    lastHeartbeatTick: meta ? (meta.lastHeartbeatTick || 0) : (sp ? sp.tickSeq : 0),
    heartbeatLogCount: meta ? (meta.heartbeatLogCount || 0) : 0,
    outcomeChecksum: meta ? (meta.outcomeChecksum || 0) : 0,
    lastSeenTick: meta ? (meta.lastSeenTick || 0) : (sp ? sp.tickSeq : 0),
    standingOrder: meta ? (meta.standingOrder || 0) : 0,
    // M2.5 Space Scalars (16 — slots 48..63, R57; strictly finite)
    avatarBody: meta && Number.isFinite(meta.avatarBody) ? (meta.avatarBody | 0) : (sp?.avatar?.bodyId ?? 0),
    avatarPhase: meta && Number.isFinite(meta.avatarPhase) ? (meta.avatarPhase | 0) : (sp?.avatar?.phase ?? 0),
    lagSeconds: meta && Number.isFinite(meta.lagSeconds) ? meta.lagSeconds : 0,
    beamSrc: meta && Number.isFinite(meta.beamSrc) ? (meta.beamSrc | 0) : -1,
    beamPower: meta && Number.isFinite(meta.beamPower) ? meta.beamPower : 0,
    beamEmitT: meta && Number.isFinite(meta.beamEmitT) ? meta.beamEmitT : -1,
    beamFocus: meta && Number.isFinite(meta.beamFocus) ? meta.beamFocus : 1.0,
    orbitalAspect: meta && Number.isFinite(meta.orbitalAspect) ? (meta.orbitalAspect | 0) : 0,
    aspectCharge: meta && Number.isFinite(meta.aspectCharge) ? meta.aspectCharge : 0,
    physFlux: meta && Number.isFinite(meta.physFlux) ? meta.physFlux : 0,
    physCond: meta && Number.isFinite(meta.physCond) ? meta.physCond : 0.05,
    ringArc: meta && Number.isFinite(meta.ringArc) ? meta.ringArc : 0,
    ringClosedT: meta && Number.isFinite(meta.ringClosedT) ? meta.ringClosedT : -1,
    cradleState: meta && Number.isFinite(meta.cradleState) ? (meta.cradleState | 0) : 0,
    convMean: meta && Number.isFinite(meta.convMean) ? meta.convMean : 0,
    chk: 0
  };
  rec.chk = computePlanetRecordChecksum(rec);
  if (engine.m4 && engine.m4.enabled) {
    const m = engine.m4;
    const th = tierHistogram(engine, 0);
    const seamDry = dehydrateM4({
      scale: m.swarmScale === 'condensed' ? 1 : 0,
      tierHist: th,
      capacitorReserve: m.capacitorReserve || 0,
      lightIndependence: m.lightIndependence || 0,
      sysOcclusion: m.sysOcclusion || 0,
      lStar: m.lStarBase ?? 1.0,
      coherenceCapacity: coherenceCapacityAt(engine, 0),
      quota: m.quotas?.reservePerHive ?? m.maxProbesHeader ?? 131072
    });
    rec.m4Seam = Array.from(seamDry);
  }

  if (sp && sp.planets) {
    sp.planets[pid] = rec;
    if (sp.activeMeta) sp.activeMeta[pid] = { ...rec };
    // Sync body remainingMass
    const body = typeof engine.getSpaceBody === 'function' ? engine.getSpaceBody(pid) : null;
    if (body) body.remainingMass = rec.remainingMass;
  }
  return rec;
}

/**
 * Deterministically reconstructs live NMBEngine planetary state from a DehydratedPlanetRecord.
 * Preserves bit-exact round-trip (Inv 1), exact count/stock conservation (Inv 2),
 * infection timers (E28), and mid-assault state (E21), within <= 50 ms budget (A23).
 */
export function hydratePlanet(engine, planetId, recordOverride = null) {
  const t0 = nowMs();
  const sp = engine.space;
  const pid = (planetId | 0);
  const rec = recordOverride || (sp && sp.planets ? sp.planets[pid] : null);
  if (!rec) return false;

  // Store metadata mirror for bit-exact round-trip of non-live orbital/assault fields
  if (sp) {
    if (!sp.activeMeta) sp.activeMeta = Object.create(null);
    sp.activeMeta[pid] = { ...rec };
    sp.focusedPlanetId = pid;
  }

  const safeNum = (v, lo, hi, fb) => {
    const raw = (typeof v === 'number' && Number.isFinite(v)) ? v : fb;
    return Math.max(lo, Math.min(hi, raw));
  };

  // Restore scalar clocks, mass, resources, energy, exhaustion, convergence
  engine.windowNum = Math.max(1, Math.min(100000, (rec.windowNum | 0) || 1));
  engine.convergenceState = CODE_TO_CONVERGENCE[rec.convergenceState] || 'contested';
  engine.initialPlanetMass = safeNum(rec.initialMass, 1, 1e12, Number.isFinite(engine.initialPlanetMass) && engine.initialPlanetMass >= 1 ? engine.initialPlanetMass : 100000);
  engine.remainingPlanetMass = safeNum(rec.remainingMass, 0, engine.initialPlanetMass, Math.min(Number.isFinite(engine.remainingPlanetMass) ? Math.max(0, engine.remainingPlanetMass) : 0, engine.initialPlanetMass));
  engine.resources.common = safeNum(rec.resCommon, 0, 1e12, 0);
  engine.resources.uncommon = safeNum(rec.resUncommon, 0, 1e12, 0);
  engine.resources.rare = safeNum(rec.resRare, 0, 1e12, 0);
  engine.resources.exotic = safeNum(rec.resExotic, 0, 1e12, 0);
  engine.resources.nevenite = safeNum(rec.resNevenite, 0, 1e12, 0);
  engine.energyCap = safeNum(rec.energyCap, 1, 2000, Number.isFinite(engine.energyCap) && engine.energyCap >= 1 ? engine.energyCap : 60);
  engine.energy = safeNum(rec.energy, 0, engine.energyCap, Math.min(Number.isFinite(engine.energy) ? Math.max(0, engine.energy) : 0, engine.energyCap));
  engine.logicalMultiplier = safeNum(rec.playerLogicalMult, 1, 25000, 1);
  engine.coreMaxHp = safeNum(rec.coreMaxHp, 1, 5000, (Number.isFinite(engine.coreMaxHp) && engine.coreMaxHp >= 1) ? engine.coreMaxHp : Math.max(1, Number.isFinite(engine.coreHp) ? engine.coreHp : 280));
  engine.coreHp = safeNum(rec.coreHp, 0, engine.coreMaxHp, Math.min(Number.isFinite(engine.coreHp) ? Math.max(0, engine.coreHp) : 100, engine.coreMaxHp));
  engine.exhaustion = safeNum(rec.exhaustion, 0, 1, 0);
  engine.aggressionStreak = Math.round(safeNum(rec.aggressionStreak, 0, 1000, 0));

  if (engine.m4 && engine.m4.enabled && rec.m4Seam) {
    const seam = rehydrateM4(rec.m4Seam);
    engine.m4.swarmScale = seam.scale ? 'condensed' : 'swarm';
    if (engine.m4.factionScales) engine.m4.factionScales[0] = engine.m4.swarmScale;
    engine.m4.capacitorReserve = seam.capacitorReserve;
    engine.m4.lightIndependence = seam.lightIndependence;
    engine.m4.sysOcclusion = seam.sysOcclusion;
    engine.m4.lStarBase = seam.lStar;
    if (engine.m4.tierHistograms && engine.m4.tierHistograms[0]) {
      for (let t = 0; t < 5; t++) engine.m4.tierHistograms[0][t] = seam.tierHist[t];
    }
  }

  if (engine.m2 && engine.m2.convergence && engine.m2.convergence.massDriverRing) {
    engine.m2.convergence.massDriverRing.built = rec.massDriverBuilt === 1;
  }

  // Clear live probe pool cleanly (fast zero-GC reset)
  const N = engine.maxProbes;
  engine.alive.fill(0);
  engine._factionCounts.fill(0);
  engine._livePlayerPos.fill(-1);
  engine._livePlayerCount = 0;
  engine.playerProbeCount = 0;
  engine._playerDirectorCount = 0;
  engine._highWaterSlot = 0;
  for (let i = 0; i < N; i++) engine._freeStack[i] = N - 1 - i;
  engine._freeTop = N;

  const sw = engine.m2 ? engine.m2.swarm : null;
  if (sw) {
    sw.infectTimer.fill(0);
    sw.infectCount = 0;
    sw.arteryActiveCount = 0;
  }

  // Reconcile structures (bivouacs / caches / quarantine smelters)
  // Always keep bivouacs[0] as planetary anchor so probes.js never dereferences undefined
  const coreX = engine.bivouacs[0] ? engine.bivouacs[0].x : -0.32;
  const coreY = engine.bivouacs[0] ? engine.bivouacs[0].y : 0.08;
  const targetRelays = Math.max(0, Math.min(64, rec.playerRelays | 0));
  const keepLen = Math.max(1, targetRelays);
  if (engine.bivouacs.length > keepLen) {
    engine.bivouacs.length = keepLen;
  } else {
    while (engine.bivouacs.length < keepLen) {
      const idx = engine.bivouacs.length;
      engine.bivouacs.push({ id: idx, x: coreX + idx * 0.01, y: coreY, isCore: idx === 0, active: true });
    }
  }
  engine.bivouacs[0].active = targetRelays > 0;
  for (let b = 1; b < engine.bivouacs.length; b++) engine.bivouacs[b].active = true;
  const targetCaches = Math.max(0, Math.min(64, rec.playerCaches | 0));
  if (engine.caches.length > targetCaches) {
    engine.caches.length = targetCaches;
  } else {
    while (engine.caches.length < targetCaches) {
      const idx = engine.caches.length;
      engine.caches.push({ id: idx, x: coreX + 0.03 + idx * 0.01, y: coreY + 0.02, isQuarantine: false, qQueue: 0, qProgress: 0 });
    }
  }
  const targetSmelters = Math.min(engine.caches.length, Math.max(0, rec.playerQuarantineSmelters | 0));
  for (let c = 0; c < engine.caches.length; c++) {
    engine.caches[c].isQuarantine = c < targetSmelters;
  }

  // Seed deterministic planet RNGs from rec.rngCursor (never touches engine.rng.space!)
  const prevSwarmState = engine.rng && engine.rng.swarm ? engine.rng.swarm.getState() : 1;
  if (engine.rng && engine.rng.swarm) {
    engine.rng.swarm.setState(((rec.rngCursor ^ 0x51A2C3D4) >>> 0) || 1);
  }

  // Spawn exact player probes (soldiers, directors, collectors) and restore E28 infection timers
  // P7 Staged Hydration: <= 8,192 probes/tick when playerProbes > 8192 (preserves <= 1400 clamp when M2.5 off)
  const allowLargePool = Boolean(engine.m25?.enabled) || (engine.maxProbes > 1400);
  const swarmCap = engine.m25?.swarm64k?.maxProbes || engine.m25?.swarm64k?.cap || engine.config?.maxProbes || 65535;
  const maxAllowedP = allowLargePool ? Math.max(1400, Math.min(524288, Math.max(engine.maxProbes || 1400, swarmCap))) : 1400;
  const totalP = Math.floor(safeNum(rec.playerProbes, 0, maxAllowedP, 0));
  const numSoldiers = Math.floor(safeNum(rec.playerSoldiers, 0, totalP, 0));
  const numDirectors = Math.floor(safeNum(rec.playerDirectors, 0, totalP - numSoldiers, 0));
  const numInfected = Math.floor(safeNum(rec.playerInfectedCount, 0, totalP, 0));
  const infTVal = safeNum(rec.playerInfectedTimerMean, 0, 600, 0);

  const batchLimit = (sp && sp.stagedHydration && sp.stagedHydration.batchLimit > 0)
    ? sp.stagedHydration.batchLimit
    : 8192;
  const immediateP = Math.min(totalP, batchLimit);
  let spawnedSoldiers = 0;
  let spawnedDirectors = 0;
  let spawnedInfected = 0;
  let overflowP = 0;
  let overflowS = 0;
  let overflowD = 0;
  let overflowInf = 0;

  for (let k = 0; k < immediateP; k++) {
    const catIdx = k < numSoldiers ? CAT_SOLDIER
      : (k < numSoldiers + numDirectors ? CAT_DIRECTOR : CAT_COLLECTOR);
    if (catIdx === CAT_SOLDIER) spawnedSoldiers++;
    else if (catIdx === CAT_DIRECTOR) spawnedDirectors++;
    const angle = (k * 2.3999632) % (Math.PI * 2);
    const rad = 0.006 + (k % 12) * 0.002;
    const slot = engine.spawnProbe(
      coreX + Math.cos(angle) * rad,
      coreY + Math.sin(angle) * rad,
      catIdx,
      1,
      0,
      OUT_NORMAL,
      -1
    );
    if (slot >= 0) {
      if (sw && k < numInfected && infTVal > 0) {
        sw.infectTimer[slot] = infTVal;
        sw.infectCount++;
        spawnedInfected++;
      }
    } else if (allowLargePool) {
      overflowP++;
      if (catIdx === CAT_SOLDIER) overflowS++;
      else if (catIdx === CAT_DIRECTOR) overflowD++;
      if (k < numInfected && infTVal > 0) {
        overflowInf++;
        spawnedInfected++;
      }
    }
  }

  if (sp && sp.stagedHydration) {
    const remP = totalP - immediateP;
    sp.stagedHydration.planetId = pid;
    sp.stagedHydration.overflowProbes = overflowP;
    sp.stagedHydration.overflowSoldiers = overflowS;
    sp.stagedHydration.overflowDirectors = overflowD;
    sp.stagedHydration.overflowInfected = overflowInf;
    sp.stagedHydration.infectTimerMean = infTVal;
    sp.stagedHydration.spawnedSoFar = immediateP;
    if (remP > 0) {
      sp.stagedHydration.active = true;
      sp.stagedHydration.remainingProbes = remP;
      sp.stagedHydration.remainingSoldiers = Math.max(0, numSoldiers - spawnedSoldiers);
      sp.stagedHydration.remainingDirectors = Math.max(0, numDirectors - spawnedDirectors);
      sp.stagedHydration.remainingInfected = Math.max(0, numInfected - spawnedInfected);
    } else {
      sp.stagedHydration.active = false;
      sp.stagedHydration.remainingProbes = 0;
      sp.stagedHydration.remainingSoldiers = 0;
      sp.stagedHydration.remainingDirectors = 0;
      sp.stagedHydration.remainingInfected = 0;
    }
  }

  // Restore exact rival totals across alive rivals
  if (Array.isArray(engine.rivals)) {
    const targetAlive = Math.min(engine.rivals.length, Math.max(0, rec.rivalAliveCount | 0));
    const safeRivalTotal = Math.round(safeNum(rec.rivalTotalProbes, 0, 1200000, 0));
    const safeRivalPower = safeNum(rec.rivalPowerSum, 0, 1e6, targetAlive);
    const perRivalProbes = targetAlive > 0 ? Math.floor(safeRivalTotal / targetAlive) : 0;
    const remProbes = targetAlive > 0 ? (safeRivalTotal - perRivalProbes * targetAlive) : 0;
    const perRivalPower = targetAlive > 0 ? (safeRivalPower / targetAlive) : 1.0;
    const cappedRivalRelays = Math.max(0, Math.min(64, (rec.rivalRelays || 0) | 0));
    const cappedRivalCaches = Math.max(0, Math.min(64, (rec.rivalCaches || 0) | 0));
    const perRelays = targetAlive > 0 ? Math.floor(cappedRivalRelays / targetAlive) : 0;
    const remRelays = targetAlive > 0 ? (cappedRivalRelays - perRelays * targetAlive) : 0;
    const perCaches = targetAlive > 0 ? Math.floor(cappedRivalCaches / targetAlive) : 0;
    const remCaches = targetAlive > 0 ? (cappedRivalCaches - perCaches * targetAlive) : 0;

    for (let r = 0; r < engine.rivals.length; r++) {
      const rv = engine.rivals[r];
      if (r < targetAlive) {
        rv.alive = true;
        rv.probes = perRivalProbes + (r === 0 ? remProbes : 0);
        rv.power = perRivalPower;
        const rRel = perRelays + (r === 0 ? remRelays : 0);
        if (!Array.isArray(rv.relays)) rv.relays = [];
        rv.relays.length = rRel;
        for (let j = 0; j < rRel; j++) if (!rv.relays[j]) rv.relays[j] = { x: rv.x, y: rv.y };
        const rCac = perCaches + (r === 0 ? remCaches : 0);
        if (!Array.isArray(rv.caches)) rv.caches = [];
        rv.caches.length = rCac;
        for (let j = 0; j < rCac; j++) if (!rv.caches[j]) rv.caches[j] = { x: rv.x, y: rv.y };
      } else {
        rv.alive = false;
        rv.probes = 0;
      }
    }
  }

  // Restore exact world RNG cursor and keep swarm RNG isolated
  if (engine.rng && engine.rng.world) {
    engine.rng.world.setState((rec.rngCursor >>> 0) || 1);
  }
  if (engine.rng && engine.rng.swarm) {
    engine.rng.swarm.setState(prevSwarmState >>> 0);
  }

  const elapsedMs = nowMs() - t0;
  if (sp && sp.heartbeatStats) {
    sp.heartbeatStats.lastHydrateMs = elapsedMs;
  }
  return true;
}

/**
 * Pure zero-GC compressed planetary heartbeat (<= 0.05 ms/planet).
 * Advances a DehydratedPlanetRecord by `dt` seconds using LUT arithmetic (zero Math.pow).
 */
export function stepCompressedHeartbeat(rec, dt, globalCtx) {
  if (!rec || dt <= 0) return rec;
  const spCfg = GAME.space;
  const ctx = globalCtx || {};
  const tickSeq = ctx.tickSeq ?? (rec.lastTick + Math.round(dt * 10));
  const haulMult = ctx.haulMult ?? 1.0;
  const repMult = ctx.repMult ?? 1.0;
  const spaceOrbitMult = ctx.spaceOrbitMult ?? 1.0;
  const profile = ctx.resourceProfile || [0.65, 0.22, 0.10, 0.025, 0.005];

  // Advance per-planet deterministic PRNG cursor (strict zero-allocation inline Mulberry32 step)
  let _s = ((rec.rngCursor >>> 0) || 1);
  _s = (_s + 0x6D2B79F5) >>> 0;
  let _t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
  _t = (_t + Math.imul(_t ^ (_t >>> 7), 61 | _t)) ^ _t;
  const jitter = 0.98 + (((_t ^ (_t >>> 14)) >>> 0) / 4294967296) * 0.04;

  // 1. Extraction & Replication using physical cap + logistic overflow matching probes.js (zero Math.pow)
  const pProbes = rec.playerProbes;
  const logicalP = pProbes * (rec.playerLogicalMult || 1.0);
  const veinFrac = spCfg.heartbeatVeinAccessibleFrac ?? 0.246;
  const floorMass = rec.initialMass * (1 - veinFrac);
  const minableMass = rec.remainingMass > floorMass ? (rec.remainingMass - floorMass) : 0;

  if (logicalP > 0 && minableMass > 0) {
    const isM4 = Boolean(rec.m4Seam || ctx.m4Enabled);
    const harvestBase = (spCfg.heartbeatHarvestPerProbeSec ?? 0.57) * (isM4 ? (spCfg.heartbeatM4HarvestMult ?? 1.0) : 1.0);
    const activeMiners = pProbes < 650 ? pProbes : 650;
    const rawPull = activeMiners * harvestBase * haulMult * spaceOrbitMult * jitter * dt;
    const extracted = rawPull > minableMass ? minableMass : rawPull;
    rec.remainingMass -= extracted;
    if (rec.remainingMass < floorMass) rec.remainingMass = floorMass;

    rec.resCommon += extracted * profile[0];
    rec.resUncommon += extracted * profile[1];
    rec.resRare += extracted * profile[2];
    rec.resExotic += extracted * profile[3];
    rec.resNevenite += extracted * profile[4];

    // Replication growth: exponential up to physical cap (650), then logistic overflow (probes.js L54)
    const repBase = (spCfg.heartbeatRepPerProbeSec ?? 0.0505) * (isM4 ? (spCfg.heartbeatM4RepMult ?? 1.0) : 1.0);
    const energyFactor = rec.energyCap > 0 ? clamp(rec.energy / rec.energyCap, 0.55, 1.0) : 0.85;
    const damp = 1.0 / (1.0 + logicalP / 120000);
    const lutBonus = 0.96 + 0.08 * lutPow18(Math.min(1.0, pProbes / 650));
    const stepRate = repBase * repMult * energyFactor * damp * lutBonus * dt;
    // 2nd-order Taylor exp(stepRate) = 1 + x + 0.5*x^2 (zero Math.exp/Math.pow)
    const expStep = 1.0 + stepRate + 0.5 * stepRate * stepRate;
    const nextLogical = Math.min(650 * 4500, logicalP * expStep);
    if (nextLogical <= 650) {
      rec.playerProbes = Math.max(pProbes, Math.round(nextLogical));
    } else {
      rec.playerProbes = 650;
      rec.playerLogicalMult = Math.min(4500, nextLogical / 650);
    }
  }

  // 2. Rival growth on rival-occupied worlds (respects O2S shade_array & signal_jam timers)
  if (rec.rivalAliveCount > 0 && rec.rivalTotalProbes > 0 && rec.remainingMass > 0) {
    const shadeMult = rec.shadeTimer > 0 ? 0.5 : 1.0;
    const jamMult = rec.jamTimer > 0 ? 0.65 : 1.0;
    const rGrow = Math.floor(rec.rivalTotalProbes * 0.0025 * shadeMult * jamMult * dt);
    if (rGrow > 0) {
      rec.rivalTotalProbes = Math.min(1200000, rec.rivalTotalProbes + rGrow);
    }
    const rExtract = Math.min(rec.remainingMass, rec.rivalTotalProbes * 0.02 * shadeMult * dt);
    rec.remainingMass = Math.max(0, rec.remainingMass - rExtract);
  }

  // 3. E28 Infection Continuity (countdown timer toward defect/expiration; Quarantine Smelters cure)
  if (rec.playerInfectedCount > 0) {
    const cureRate = spCfg.quarantineCureRate ?? 0.5;
    if (rec.playerQuarantineSmelters > 0) {
      const cured = Math.min(
        rec.playerInfectedCount,
        Math.max(1, Math.floor(rec.playerInfectedCount * cureRate * (dt / 6.0)))
      );
      rec.playerInfectedCount = Math.max(0, rec.playerInfectedCount - cured);
      if (rec.playerInfectedCount === 0) rec.playerInfectedTimerMean = 0;
    } else {
      const remT = (rec.playerInfectedTimerMean > 0 ? rec.playerInfectedTimerMean : spCfg.infectionDefectSec) - dt;
      if (remT <= 0) {
        // Infected probes defect/expire deterministically
        const lost = rec.playerInfectedCount;
        rec.playerProbes = Math.max(0, rec.playerProbes - lost);
        rec.playerInfectedCount = 0;
        rec.playerInfectedTimerMean = 0;
        rec.heartbeatLogCount = (rec.heartbeatLogCount || 0) + 1;
      } else {
        rec.playerInfectedTimerMean = remT;
      }
    }
  }

  if (rec.rivalInfectedCount > 0) {
    const lostR = Math.min(rec.rivalInfectedCount, Math.max(1, Math.floor(rec.rivalInfectedCount * (dt / spCfg.infectionDefectSec))));
    rec.rivalInfectedCount = Math.max(0, rec.rivalInfectedCount - lostR);
    rec.rivalTotalProbes = Math.max(0, rec.rivalTotalProbes - lostR);
  }

  // 4. Orbital effect timer decay
  if (rec.shadeTimer > 0) rec.shadeTimer = rec.shadeTimer > dt ? rec.shadeTimer - dt : 0;
  if (rec.jamTimer > 0) rec.jamTimer = rec.jamTimer > dt ? rec.jamTimer - dt : 0;

  // 5. E21 Mid-Assault Resolution
  if (rec.assaultActive === 1 && tickSeq >= rec.assaultResolveTick) {
    resolvePlanetAssault(rec, tickSeq);
  }

  // 6. R57 M2.5 Closed-Form Updates (Physarum conductance, Lagged Focal Beam, Orbital Aspect charge)
  const qFlux = Math.abs(rec.physFlux || 0);
  if (qFlux > 0 || (rec.physCond !== undefined && rec.physCond > 0.05)) {
    const g = evalPhysarumG(qFlux);
    const curD = Number.isFinite(rec.physCond) ? rec.physCond : 0.05;
    rec.physCond = clamp(curD + (g - 0.05 * curD) * dt, 0.05, 1.0);
  }
  const simTime = ctx.simTime ?? (tickSeq * 0.1);
  if ((rec.beamSrc | 0) >= 0 && (rec.beamPower || 0) > 0) {
    const arriveT = (rec.beamEmitT || 0) + Math.max(0, rec.lagSeconds || 0);
    if (simTime >= arriveT) {
      const distFactor = 1.0 + Math.max(0, rec.lagSeconds || 0) * 0.05;
      const delivered = (rec.beamPower * Math.max(0.1, rec.beamFocus || 1.0)) / (distFactor * distFactor);
      if (rec.rivalAliveCount > 0 && rec.rivalTotalProbes > 0) {
        const eroded = Math.min(rec.rivalTotalProbes, Math.max(1, Math.round(delivered * 0.05 * dt)));
        rec.rivalTotalProbes = Math.max(0, rec.rivalTotalProbes - eroded);
      } else {
        rec.energy = Math.min(rec.energyCap || 100, (rec.energy || 0) + delivered * 0.1 * dt);
      }
    }
  }
  if ((rec.orbitalAspect | 0) > 0) {
    let chg = (rec.aspectCharge || 0) + dt;
    if (chg >= 120) {
      chg -= 120;
      rec.energy = Math.min(rec.energyCap || 100, (rec.energy || 0) + 15);
    }
    rec.aspectCharge = chg;
  }

  // 7. R102 / R104 Phase C (M4) 8-Scalar Seam: identical Regional Coherence Tax & Dyson/Shade Flux
  if (rec.m4Seam && rec.m4Seam.length >= 12) {
    const seam = rehydrateM4(rec.m4Seam);
    rec.m4RegionalTax = regionalTax({
      tierCount: seam.tierHist,
      quota: seam.quota,
      coherenceCapacity: seam.coherenceCapacity
    });
    const shadeOcc = rec.shadeTimer > 0 ? (GAME.space?.o2s?.tools?.shade_array?.supplyDrop ?? 0.5) : 0;
    const dryFlux = fluxAt({
      lStar: seam.lStar,
      sysOcclusion: seam.sysOcclusion,
      sunGeom: 0.5,
      occluders: shadeOcc > 0 ? [shadeOcc] : [],
      reflectors: []
    });
    rec.m4Flux = dryFlux;
    const solarShare = clamp(1 - seam.lightIndependence, 0, 1);
    const fluxScale = (1 - solarShare) + solarShare * clamp(0.30 + 0.70 * dryFlux, 0.30, 1.5);
    rec.energy = clamp((rec.energy || 0) * (1 - 0.05 * Math.min(1, dt)) + (rec.energyCap || 100) * 0.05 * fluxScale * Math.min(1, dt), 0, rec.energyCap || 100);
  }

  rec.rngCursor = _s >>> 0;
  rec.lastTick = tickSeq;
  rec.lastHeartbeatTick = tickSeq;
  rec.chk = computePlanetRecordChecksum(rec);
  return rec;
}

const _hbCtxScratch = {
  tickSeq: 0,
  haulMult: 1.0,
  repMult: 1.0,
  spaceOrbitMult: 1.0,
  resourceProfile: null
};

export const spaceHeartbeatMethods = {
  _initSystemPlanetRecords(_snapshot = null) {
    const sp = this.space;
    if (!sp || !sp.bodies) return;
    for (let i = 0; i < sp.bodies.length; i++) {
      const body = sp.bodies[i];
      if (!sp.planets[body.id]) {
        if (body.id === 0) {
          sp.planets[0] = dehydratePlanet(this, 0);
        } else {
          sp.planets[body.id] = createDefaultPlanetRecord(body, this);
        }
      }
    }
  },

  /**
   * Recorded deterministic planet focus switch (R37, E21, A23).
   * Pushes DEHYDRATE + HYDRATE commands into this.space.inputLog and executes them cleanly.
   */
  requestPlanetFocus(targetPlanetId) {
    const sp = this.space;
    if (!sp || !sp.unlocked) return false;
    const tid = targetPlanetId | 0;
    const body = this.getSpaceBody(tid);
    if (!body) return false;
    const prevId = sp.focusedPlanetId | 0;
    if (tid === prevId) return true;

    const maxLog = GAME.space.maxInputLog || 256;
    const cmdDehydrate = { tick: sp.tickSeq, type: 'DEHYDRATE', planetId: prevId, prevPlanetId: prevId };
    const cmdHydrate = { tick: sp.tickSeq, type: 'HYDRATE', planetId: tid, prevPlanetId: prevId };
    sp.inputLog.push(cmdDehydrate, cmdHydrate);
    if (sp.inputLog.length > maxLog) {
      sp.inputLog.splice(0, sp.inputLog.length - maxLog);
    }

    this.applySpaceInput(cmdDehydrate);
    this.applySpaceInput(cmdHydrate);
    return true;
  },

  applySpaceInput(cmd) {
    const sp = this.space;
    if (!sp || !cmd) return false;
    if (cmd.type === 'DEHYDRATE') {
      dehydratePlanet(this, cmd.planetId);
      return true;
    }
    if (cmd.type === 'HYDRATE') {
      return hydratePlanet(this, cmd.planetId);
    }
    return false;
  },

  /**
   * Starts a deterministic tracked planetary assault (E21) that resolves identically
   * whether the planet remains hydrated or is dehydrated mid-assault.
   */
  startPlanetAssault(planetId, attackerFaction, targetFaction, attackerPower, defenderPower, durationTicks = 60) {
    const sp = this.space;
    if (!sp || !sp.unlocked) return false;
    const pid = planetId | 0;
    const startTick = sp.tickSeq;
    const resolveTick = startTick + Math.max(1, durationTicks | 0);

    if (pid === sp.focusedPlanetId) {
      if (!sp.activeMeta[pid]) sp.activeMeta[pid] = dehydratePlanet(this, pid);
      const m = sp.activeMeta[pid];
      m.assaultActive = 1;
      m.assaultAttackerFaction = attackerFaction | 0;
      m.assaultTargetFaction = targetFaction | 0;
      m.assaultStartTick = startTick;
      m.assaultResolveTick = resolveTick;
      m.assaultAttackerPower = attackerPower;
      m.assaultDefenderPower = defenderPower;
      m.assaultOutcomeCode = 0;
      if (sp.planets[pid]) {
        sp.planets[pid].assaultActive = 1;
        sp.planets[pid].assaultAttackerFaction = m.assaultAttackerFaction;
        sp.planets[pid].assaultTargetFaction = m.assaultTargetFaction;
        sp.planets[pid].assaultStartTick = startTick;
        sp.planets[pid].assaultResolveTick = resolveTick;
        sp.planets[pid].assaultAttackerPower = attackerPower;
        sp.planets[pid].assaultDefenderPower = defenderPower;
        sp.planets[pid].assaultOutcomeCode = 0;
      }
      return true;
    }
    const rec = sp.planets[pid];
    if (!rec) return false;
    rec.assaultActive = 1;
    rec.assaultAttackerFaction = attackerFaction | 0;
    rec.assaultTargetFaction = targetFaction | 0;
    rec.assaultStartTick = startTick;
    rec.assaultResolveTick = resolveTick;
    rec.assaultAttackerPower = attackerPower;
    rec.assaultDefenderPower = defenderPower;
    rec.assaultOutcomeCode = 0;
    return true;
  },

  _tickSpaceHeartbeats(_dt) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.bodies || sp.bodies.length === 0) return;

    sp.tickSeq++;
    const tickSeq = sp.tickSeq;
    const mod = GAME.space.heartbeatMod || 60;
    const hbDt = GAME.space.heartbeatDt || 6.0;
    const slot = tickSeq % mod;
    const focusedId = sp.focusedPlanetId | 0;

    // P7: Drain staged hydration batch (<= 8,192 probes/tick) on focused planet
    if (sp.stagedHydration && sp.stagedHydration.active && sp.stagedHydration.planetId === focusedId) {
      const sh = sp.stagedHydration;
      const batch = Math.min(sh.remainingProbes, sh.batchLimit || 8192);
      const coreX = this.bivouacs[0] ? this.bivouacs[0].x : -0.32;
      const coreY = this.bivouacs[0] ? this.bivouacs[0].y : 0.08;
      const sw = this.m2 ? this.m2.swarm : null;
      for (let k = 0; k < batch; k++) {
        let catIdx = CAT_COLLECTOR;
        if (sh.remainingSoldiers > 0) {
          catIdx = CAT_SOLDIER;
          sh.remainingSoldiers--;
        } else if (sh.remainingDirectors > 0) {
          catIdx = CAT_DIRECTOR;
          sh.remainingDirectors--;
        }
        const idx = sh.spawnedSoFar + k;
        const angle = (idx * 2.3999632) % (Math.PI * 2);
        const rad = 0.006 + (idx % 12) * 0.002;
        const pSlot = this.spawnProbe(
          coreX + Math.cos(angle) * rad,
          coreY + Math.sin(angle) * rad,
          catIdx,
          1,
          0,
          OUT_NORMAL,
          -1
        );
        if (pSlot >= 0) {
          if (sw && sh.remainingInfected > 0 && sh.infectTimerMean > 0) {
            sw.infectTimer[pSlot] = sh.infectTimerMean;
            sw.infectCount++;
            sh.remainingInfected--;
          }
        } else {
          sh.overflowProbes = (sh.overflowProbes || 0) + 1;
          if (catIdx === CAT_SOLDIER) sh.overflowSoldiers = (sh.overflowSoldiers || 0) + 1;
          else if (catIdx === CAT_DIRECTOR) sh.overflowDirectors = (sh.overflowDirectors || 0) + 1;
          if (sh.remainingInfected > 0 && sh.infectTimerMean > 0) {
            sh.overflowInfected = (sh.overflowInfected || 0) + 1;
            sh.remainingInfected--;
          }
        }
      }
      sh.remainingProbes = Math.max(0, sh.remainingProbes - batch);
      sh.spawnedSoFar += batch;
      if (sh.remainingProbes <= 0) {
        sh.active = false;
      }
    }

    // Exact-tick E21 assault resolution for focused hydrated planet
    const activeMeta = sp.activeMeta ? sp.activeMeta[focusedId] : null;
    if (activeMeta && activeMeta.assaultActive === 1 && tickSeq >= activeMeta.assaultResolveTick) {
      const snap = dehydratePlanet(this, focusedId);
      const code = resolvePlanetAssault(snap, tickSeq);
      if (code > 0) {
        hydratePlanet(this, focusedId, snap);
        this.logEvent(`ASSAULT RESOLVED ON BODY #${focusedId} (OUTCOME ${code})`);
      }
    }

    _hbCtxScratch.tickSeq = tickSeq;
    _hbCtxScratch.simTime = this.totalTime || 0;
    _hbCtxScratch.haulMult = this.mods?.haulMult ?? 1.0;
    _hbCtxScratch.repMult = this.mods?.repMult ?? 1.0;
    _hbCtxScratch.spaceOrbitMult = sp.mods?.spaceOrbitMult ?? 1.0;

    const bodies = sp.bodies;
    const t0 = nowMs();
    let processed = 0;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.id === focusedId) continue;
      const rec = sp.planets[b.id];
      if (!rec) continue;

      // Exact-tick E21 assault resolution even between staggered heartbeat ticks
      if (rec.assaultActive === 1 && tickSeq >= rec.assaultResolveTick) {
        const code = resolvePlanetAssault(rec, tickSeq);
        if (code > 0) {
          this.logEvent(`ASSAULT RESOLVED ON BODY #${b.id} (OUTCOME ${code})`);
        }
      }

      if ((b.id % mod) === slot) {
        const pt0 = nowMs();
        _hbCtxScratch.resourceProfile = b.resourceProfile;
        const prevMass = rec.remainingMass;
        stepCompressedHeartbeat(rec, hbDt, _hbCtxScratch);
        const extracted = prevMass > rec.remainingMass ? (prevMass - rec.remainingMass) : 0;
        if (extracted > 0 && sp.ledger) sp.ledger.surfaceExtractedMass += extracted;
        b.remainingMass = rec.remainingMass;
        const pMs = nowMs() - pt0;
        if (pMs > sp.heartbeatStats.maxPlanetMs) sp.heartbeatStats.maxPlanetMs = pMs;
        processed++;
      }
    }

    if (processed > 0) {
      sp.heartbeatStats.lastMs = nowMs() - t0;
      sp.heartbeatStats.ticksProcessed += processed;
    }
    if (typeof this.syncSystemRecords === 'function') {
      this.syncSystemRecords();
    }
  },

  /**
   * Coarse bounded Space catch-up for backgrounded tabs / offline return (E33, < 500 ms).
   */
  _simulateSpaceOffline(elapsedSec, stepsHint = 60) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.bodies || sp.bodies.length === 0) return;
    const clamped = Math.max(0, Math.min(86400 * 7, Number.isFinite(elapsedSec) ? elapsedSec : 0));
    if (clamped <= 0) return;

    const maxSteps = GAME.space.maxOfflineCoarseSteps || 60;
    const steps = Math.max(1, Math.min(maxSteps, stepsHint > 0 ? stepsHint : Math.ceil(clamped / 60)));
    const dtCoarse = clamped / steps;
    const ticksAdded = Math.round(clamped * 10);
    const startTick = sp.tickSeq;
    const focusedId = sp.focusedPlanetId | 0;

    _hbCtxScratch.haulMult = this.mods?.haulMult ?? 1.0;
    _hbCtxScratch.repMult = this.mods?.repMult ?? 1.0;
    _hbCtxScratch.spaceOrbitMult = sp.mods?.spaceOrbitMult ?? 1.0;

    const bodies = sp.bodies;
    for (let s = 1; s <= steps; s++) {
      _hbCtxScratch.tickSeq = startTick + Math.round((ticksAdded * s) / steps);
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.id === focusedId) continue;
        const rec = sp.planets[b.id];
        if (!rec) continue;
        _hbCtxScratch.resourceProfile = b.resourceProfile;
        const prevMass = rec.remainingMass;
        stepCompressedHeartbeat(rec, dtCoarse, _hbCtxScratch);
        const extracted = prevMass > rec.remainingMass ? (prevMass - rec.remainingMass) : 0;
        if (extracted > 0 && sp.ledger) sp.ledger.surfaceExtractedMass += extracted;
        b.remainingMass = rec.remainingMass;
      }
    }

    sp.tickSeq = startTick + ticksAdded;
    if (typeof this._tickSpaceOrbits === 'function') {
      this._tickSpaceOrbits(0);
    }
  }
};
