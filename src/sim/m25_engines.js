// Phase A.5 (M2.5) Wave A5.2:
// - R50 Mycelial Crust-Digestion (finite-emptying leach + per-faction window caps + P6 unified mass ledger)
// - R51 Ballistic Endospores (256 fixed SoA) & Orbital Rock Claims (K=8)
// - R54 Non-Insect Lineages (Mycelia acentric migration E36/E37 & Myxococcus wolf-pack)
// - R82 Shareable World Mutators & Sandbox Presets (E80/E81)
// - R87 Deterministic .nmb-replay.json Input-Log Recorder & Player (E87/E88)
// - R89 Oceanic / Abyssal Frontier (E90) & R91 Regional Ecotypes + Rogue Schism (E93/E94/P9)
// Zero circular imports; zero hot-loop GC allocations.

import { GAME } from '../catalog.js';
import { M25_VERSION, M25_FLOW_W, M25_FLOW_H, TEL, m25TelemetryRoll, requestM25FlowGoal } from './m25.js';
import { packPlasmid, unpackPlasmid, tryTransferPlasmid, stepQuorumLockdownNode, clearPlasmidsOnRecession } from './m25_presence.js';
import { attemptPhageInjection, applyBehaviouralPlasmid } from './m25_coop_avatar.js';
import { applyPhageScrambleToEngine, schismChildGenome } from './m4_genome.js';

export const ENDOSPORE_MAX = 256;
export const SPORE_FREE = 0;
export const SPORE_FLIGHT = 1;
export const SPORE_DORMANT = 2;

export const ECOTYPE_NONE = 0;
export const ECOTYPE_DEEP_EXCAVATOR = 1;
export const ECOTYPE_CRYO_HARDENED = 2;
export const ECOTYPE_ABYSSAL_SKIMMER = 3;

export const M25_LINEAGES = Object.freeze([
  { id: 'mycelia', name: 'Mycelia', maxMigrations: 2, hpScale: [0.80, 0.56, 0.40], fragPerMig: 0.12, maxFrag: 0.24, haulMult: 1.20, speedMult: 0.85 },
  { id: 'myxococcus', name: 'Myxococcus', phageCost: 8, phageCdSec: 75, crisprSec: 240, plasmidCap: 0.30, delCap: 0.12, wolfpackBonus: 1.10, soloRaid: 0.85 }
]);

const VALID_MUTATORS = new Set(['TIDAL', 'ARCH', 'BOMB', 'PANTHEON', 'SANDBOX', 'ZEN']);
const REPLAY_MAX_INPUTS = 2000;
const REPLAY_MAX_BYTES = 25600; // 25 KB cap (E87)

export function initM25EnginesState(maxFactions = 16) {
  return {
    // R50 Mycelial edge-property mats (0-6 probes/edge on 1024 artery edges)
    aeMat: new Uint8Array(1024),
    leachWindowUsed: new Int32Array(maxFactions * 3),
    // R51 Ballistic Endospores (256 fixed SoA) & Orbital Rock Claims (8 rocks)
    spX: new Float32Array(ENDOSPORE_MAX),
    spY: new Float32Array(ENDOSPORE_MAX),
    spTx: new Float32Array(ENDOSPORE_MAX),
    spTy: new Float32Array(ENDOSPORE_MAX),
    spT: new Uint16Array(ENDOSPORE_MAX),
    spState: new Uint8Array(ENDOSPORE_MAX),
    spOwner: new Uint8Array(ENDOSPORE_MAX),
    spCaste: new Uint8Array(ENDOSPORE_MAX),
    rockOwner: new Int8Array(8).fill(-1),
    rockClaimExpires: new Uint16Array(8),
    // R54 Mycelia migration state
    myceliaMigrations: new Uint8Array(maxFactions),
    myceliaExposedTicks: new Uint16Array(maxFactions),
    myceliaFrag: new Float32Array(maxFactions),
    // R89 Abyssal Thermal Vents (<= 64 ocean vents)
    ventCount: 0,
    ventCells: new Uint16Array(64),
    // R91 Rogue Schism telegraph & state
    schismTimer: new Uint16Array(maxFactions), // ticks toward 600 (60 s)
    schismRetagSlice: new Int8Array(maxFactions).fill(-1),
    schismTargetFac: new Int8Array(maxFactions).fill(-1),
    // S3 live wiring scratch (not saved; rebuilt every pass)
    spWin: new Uint16Array(ENDOSPORE_MAX),
    matCount: new Uint8Array(1024),
    nodeEdges: new Uint8Array(256),
    nodeDSum: new Float32Array(256),
    plateTimer: new Uint16Array(256),
    plateContested: new Uint8Array(256),
    quorumHostile: new Uint16Array(256),
    quorumFriendly: new Uint16Array(256),
    phageDwell: new Uint8Array(16 * 8),
    lastWindow: -1,
    lastAnCount: 0,
    lastSporeLaunchTick: -100000,
    lastSporeWakeTick: -100000,
    rockChannel: 0,
    phageMillBudget: 0
  };
}

// --- R50: Finite-Emptying Mycelial Crust-Digestion & P6 Unified Planet Mass Identity ---
export function resetMycelialLeachWindow(engState) {
  if (!engState || !engState.leachWindowUsed) return;
  engState.leachWindowUsed.fill(0);
}

export function stepMycelialLeachBlock(engine, faction, blockIdx, tierIdx, matProbes, Dc, leachMult = 1.0, dtSec = 0.5) {
  const m = engine?.m25;
  if (!m || !m.traceMu || !m.trace0Mu) return 0;
  if (
    !Number.isFinite(matProbes) || !Number.isFinite(Dc) ||
    !Number.isFinite(leachMult) || !Number.isFinite(dtSec) ||
    !Number.isFinite(blockIdx) || !Number.isFinite(tierIdx) ||
    matProbes <= 0 || Dc <= 0 || leachMult <= 0 || dtSec <= 0
  ) {
    return 0;
  }
  const bIdx = (((blockIdx | 0) % 192) + 192) % 192;
  const tIdx = (((tierIdx | 0) % 3) + 3) % 3;
  const off = bIdx * 3 + tIdx;
  const avail = m.traceMu[off];
  if (avail <= 0) return 0;
  const clampedD = Dc > 1.0 ? 1.0 : Dc;
  const orig = Math.max(1, m.trace0Mu[off]);
  const rf = Math.max(0.25, avail / orig); // 0.25 floor guarantees reservoirs empty cleanly (E20)
  const lambdaT = tIdx === 0 ? 120 : (tIdx === 1 ? 50 : 15); // milli-units / probe-s
  const effMult = Math.min(2.0, leachMult);
  const want = Math.max(0, Math.floor(lambdaT * Math.min(6, matProbes) * clampedD * effMult * rf * dtSec));
  if (want <= 0) return 0;

  // R50 per-faction per-tier window cap (base: 1500/600/150 mu, scaled up to 3000/1200/300 mu)
  let capRem = avail;
  const usedArr = m.engines?.leachWindowUsed;
  const fIdx = (((faction | 0) % 16) + 16) % 16;
  const capSlot = fIdx * 3 + tIdx;
  if (usedArr && capSlot < usedArr.length) {
    const baseCap = tIdx === 0 ? 1500 : (tIdx === 1 ? 600 : 150);
    const capScale = Math.min(2.0, Math.max(1.0, leachMult));
    const windowCap = Math.min(baseCap * 2, Math.floor(baseCap * capScale));
    capRem = Math.max(0, windowCap - usedArr[capSlot]);
  }

  const take = Math.max(0, Math.min(avail, want, capRem));
  if (take <= 0) return 0;
  m.traceMu[off] = avail - take;
  if (usedArr && capSlot < usedArr.length) {
    usedArr[capSlot] += take;
  }
  return take;
}

export function verifyPlanetMassLedger(ledger) {
  // P6 Unified Planet Mass Conservation Identity:
  // M0 + rockIn == veins + traceMu + ventMu + thermalMu + inventories + probeBodies + structures + wrecks + burned + exported
  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) {
    return { balanced: false, delta: NaN, lhs: 0, rhs: 0 };
  }
  const lhsKeys = ['M0', 'rockIn'];
  const rhsKeys = [
    'veins', 'traceMu', 'ventMu', 'thermalMu',
    'inventories', 'probeBodies', 'structures',
    'wrecks', 'burned', 'exported'
  ];
  let lhs = 0;
  let rhs = 0;
  let valid = true;
  for (let i = 0; i < lhsKeys.length; i++) {
    const raw = ledger[lhsKeys[i]];
    const v = raw === undefined ? 0 : raw;
    if (!Number.isSafeInteger(v) || v < 0) valid = false;
    else lhs += v;
  }
  for (let i = 0; i < rhsKeys.length; i++) {
    const raw = ledger[rhsKeys[i]];
    const v = raw === undefined ? 0 : raw;
    if (!Number.isSafeInteger(v) || v < 0) valid = false;
    else rhs += v;
  }
  if (!valid) return { balanced: false, delta: lhs - rhs, lhs, rhs };
  return { balanced: lhs === rhs, delta: lhs - rhs, lhs, rhs };
}

// --- R51: Ballistic Endospores & Orbital Rock Claims ---
export function launchEndospore(
  engState, owner, caste, sx, sy, tx, ty, hostileCoreDist,
  inHostileRelay = false, maxSporeCap = 12
) {
  // Payload restricted to MK-I Collector (0), Explorer (1), Architect (4);
  // forbidden inside 1.5x hostile Core radius (~0.12), hostile Relay coverage, or > 0.45 range.
  if (!engState || !engState.spState) return -1;
  if (caste !== 0 && caste !== 1 && caste !== 4) return -1;
  if (
    !Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(tx) || !Number.isFinite(ty) ||
    !Number.isFinite(Math.fround(sx)) || !Number.isFinite(Math.fround(sy)) ||
    !Number.isFinite(Math.fround(tx)) || !Number.isFinite(Math.fround(ty))
  ) return -1;
  if (!Number.isFinite(hostileCoreDist) || hostileCoreDist < 0.12) return -1;
  if (inHostileRelay) return -1;

  const dist = Math.hypot(tx - sx, ty - sy);
  if (dist > 0.45 + 1e-9) return -1;

  const own = owner & 15;
  const effCap = Number.isFinite(maxSporeCap) ? Math.max(0, Math.min(12, maxSporeCap | 0)) : 12;
  let facActive = 0;
  let slot = -1;
  for (let i = 0; i < ENDOSPORE_MAX; i++) {
    const st = engState.spState[i];
    if (st === SPORE_FREE) {
      if (slot === -1) slot = i;
    } else if (engState.spOwner[i] === own) {
      facActive++;
    }
  }
  if (facActive >= effCap || slot === -1) return -1;

  const clampedD = Math.min(0.45, dist);
  engState.spX[slot] = sx;
  engState.spY[slot] = sy;
  engState.spTx[slot] = tx;
  engState.spTy[slot] = ty;
  engState.spT[slot] = Math.max(1, Math.round((6 + 40 * (clampedD / 0.45)) * 10)); // 10Hz ticks
  engState.spState[slot] = SPORE_FLIGHT;
  engState.spOwner[slot] = own;
  engState.spCaste[slot] = caste & 7;
  return slot;
}

export function stepEndospores(engState) {
  if (!engState || !engState.spState) return 0;
  let landed = 0;
  for (let i = 0; i < ENDOSPORE_MAX; i++) {
    if (engState.spState[i] !== SPORE_FLIGHT) continue;
    if (engState.spT[i] > 1) {
      engState.spT[i]--;
    } else {
      engState.spT[i] = 0;
      engState.spX[i] = engState.spTx[i];
      engState.spY[i] = engState.spTy[i];
      engState.spState[i] = SPORE_DORMANT;
      landed++;
    }
  }
  return landed;
}

export function claimOrbitalRock(engState, faction, rockIdx, windowNum) {
  if (!engState || !engState.rockOwner || !engState.rockClaimExpires) return false;
  if (!Number.isInteger(rockIdx) || rockIdx < 0 || rockIdx >= 8) return false;
  if (!Number.isFinite(windowNum) || windowNum < 0) return false;
  const f = faction & 15;
  const r = rockIdx;
  const win = Math.min(0xFFFD, Math.floor(windowNum));
  let owned = 0;
  for (let i = 0; i < 8; i++) {
    if (engState.rockOwner[i] !== -1 && win >= engState.rockClaimExpires[i]) {
      engState.rockOwner[i] = -1;
    }
    if (engState.rockOwner[i] === f) owned++;
  }
  // Unexpired rival claim blocks takeover
  if (engState.rockOwner[r] !== -1 && engState.rockOwner[r] !== f) return false;
  // <= 3 claims/faction, but renewing an already-owned rock is allowed even at owned === 3
  if (engState.rockOwner[r] !== f && owned >= 3) return false;
  engState.rockOwner[r] = f;
  engState.rockClaimExpires[r] = win + 2;
  return true;
}

// --- R54: Mycelia Acentric Core Migration (E36/E37/E1) ---
export function attemptMyceliaMigration(
  engState, faction, eligibleBivouacs, overrunPct, inQuorumLockdown, fragStep = 0.12
) {
  if (!engState || !engState.myceliaMigrations) return { migrated: false, reason: 'invalid_state' };
  const f = faction & 15;
  // E1 overrun >= 50% bivouacs held skips migration
  if (!Number.isFinite(overrunPct) || overrunPct >= 0.50) return { migrated: false, reason: 'overrun' };
  if (engState.myceliaMigrations[f] >= 2) return { migrated: false, reason: 'max_migrations' };
  if (!Array.isArray(eligibleBivouacs) || eligibleBivouacs.length === 0) {
    return { migrated: false, reason: 'no_eligible_bivouac' };
  }
  // E36: re-evaluate eligibility at kill tick (>= 15% mass, uncontested, live conduit)
  let best = null;
  for (let i = 0; i < eligibleBivouacs.length; i++) {
    const bv = eligibleBivouacs[i];
    if (!bv || bv.contested || !bv.hasConduit) continue;
    const share = Number.isFinite(bv.massShare) ? bv.massShare : 0;
    if (share < 0.15) continue;
    if (!best || share > best.massShare) best = bv;
  }
  if (!best) return { migrated: false, reason: 'no_eligible_bivouac' };
  const step = Number.isFinite(fragStep) && fragStep > 0 ? fragStep : 0.12;
  engState.myceliaMigrations[f]++;
  engState.myceliaExposedTicks[f] = 450; // 45 s Exposed (+25% dmg, no siege-lock; E37 drops lockdown)
  engState.myceliaFrag[f] = Math.min(0.24, engState.myceliaFrag[f] + step);
  const nextHpMult = engState.myceliaMigrations[f] === 1 ? 0.56 : 0.40;
  return {
    migrated: true,
    newCoreId: best.id,
    nextHpMult,
    bountyPct: 0.35,
    lockdownDropped: Boolean(inQuorumLockdown),
    fragmentation: engState.myceliaFrag[f],
    archiveHalved: true,
    schemaXpTrimPct: 0.25,
    clearPlasmids: true,
    exposedTicks: 450
  };
}

// --- R82: Shareable World Mutators & Sandbox Presets (E80/E81) ---
export function formatMutatorSeed(seed, mutators = []) {
  const clean = [];
  if (Array.isArray(mutators)) {
    for (const m of mutators) {
      const up = String(m || '').toUpperCase();
      if (VALID_MUTATORS.has(up) && !clean.includes(up)) clean.push(up);
    }
  }
  return `NMB-${seed >>> 0}${clean.length ? '-' + clean.join('-') : ''}`;
}

export function parseMutatorSeed(str) {
  const fallback = { seed: 20261209, mutators: [], valid: false, warning: 'Fallback to Standard worldgen' };
  if (typeof str !== 'string') return fallback;
  const parts = str.trim().toUpperCase().split('-');
  if (parts.length < 2 || parts[0] !== 'NMB') return fallback;
  if (!/^\d+$/.test(parts[1])) return fallback;
  const seedNum = Number(parts[1]);
  if (!Number.isSafeInteger(seedNum) || seedNum < 0) return fallback;
  const muts = [];
  for (let i = 2; i < parts.length; i++) {
    if (!VALID_MUTATORS.has(parts[i])) {
      // E80: malformed/unknown token falls back safely to Standard
      return { seed: seedNum >>> 0, mutators: [], valid: false, warning: `Unknown mutator ${parts[i]}` };
    }
    if (!muts.includes(parts[i])) muts.push(parts[i]);
  }
  return { seed: seedNum >>> 0, mutators: muts, valid: true, warning: null };
}

export function resolveConfigMutators(config) {
  const out = [];
  if (!config || typeof config !== 'object') return out;
  if (typeof config.mutatorSeed === 'string' && config.mutatorSeed.length > 0) {
    const parsed = parseMutatorSeed(config.mutatorSeed);
    if (parsed.valid && Array.isArray(parsed.mutators)) {
      for (let i = 0; i < parsed.mutators.length; i++) {
        if (!out.includes(parsed.mutators[i])) out.push(parsed.mutators[i]);
      }
    }
  }
  if (Array.isArray(config.mutators)) {
    for (let i = 0; i < config.mutators.length; i++) {
      const tok = String(config.mutators[i] || '').toUpperCase();
      if (VALID_MUTATORS.has(tok) && !out.includes(tok)) out.push(tok);
    }
  }
  return out;
}

// --- R87: Deterministic .nmb-replay.json Input-Log Recorder & Validator (E87/E88) ---
export function createReplayRecorder(seed, mutators = []) {
  return {
    m25Version: M25_VERSION,
    seed: seed >>> 0,
    mutators: Array.isArray(mutators) ? [...mutators] : [],
    inputs: [] // compact tuples [tick, typeCode, a, b]
  };
}

export function recordReplayInput(rec, tick, typeCode, a = 0, b = 0) {
  if (!rec || !Array.isArray(rec.inputs) || rec.inputs.length >= REPLAY_MAX_INPUTS) return false;
  rec.inputs.push([tick | 0, typeCode | 0, a, b]);
  return true;
}

const _utf8Enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
function utf8ByteLength(str) {
  if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
    return Buffer.byteLength(str, 'utf8');
  }
  if (_utf8Enc) return _utf8Enc.encode(str).length;
  return str.length;
}

export function validateReplayPayload(rawJson) {
  try {
    if (typeof rawJson === 'string' && utf8ByteLength(rawJson) > REPLAY_MAX_BYTES) {
      return { ok: false, reason: 'too_large' };
    }
    const data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, reason: 'invalid_json' };
    }
    if (data.m25Version !== M25_VERSION) {
      return { ok: false, reason: 'version_mismatch', expected: M25_VERSION, actual: data.m25Version }; // E87
    }
    if (typeof data.seed !== 'number' || !Number.isFinite(data.seed) || !Array.isArray(data.inputs)) {
      return { ok: false, reason: 'malformed' };
    }
    if (data.inputs.length > REPLAY_MAX_INPUTS) {
      return { ok: false, reason: 'too_large' };
    }
    if (typeof rawJson !== 'string' && utf8ByteLength(JSON.stringify(data)) > REPLAY_MAX_BYTES) {
      return { ok: false, reason: 'too_large' };
    }
    return { ok: true, data };
  } catch (_) {
    return { ok: false, reason: 'parse_error' };
  }
}

// --- R89: Oceanic / Abyssal Frontier (E90/P6) ---
export function seedAbyssalThermalVents(engine, maxVents = 12) {
  const m = engine?.m25;
  const engS = m?.engines;
  if (!m || !m.ventMu || !engS || !engS.ventCells || !engine._geoGrid) return 0;
  const cap = Number.isFinite(maxVents) ? Math.max(0, Math.min(64, maxVents | 0)) : 12;
  engS.ventCells.fill(0);
  m.ventMu.fill(0);
  const geo = engine._geoGrid;
  const geoW = engine._geoW || 256;
  const geoH = engine._geoH || 192;
  let cnt = 0;
  for (let fy = 4; fy < M25_FLOW_H - 4 && cnt < cap; fy += 5) {
    for (let fx = 3; fx < M25_FLOW_W - 3 && cnt < cap; fx += 7) {
      const h = geo[Math.min(geoH - 1, fy * 4 + 2) * geoW + Math.min(geoW - 1, fx * 4 + 2)];
      if (h < -0.15) {
        engS.ventCells[cnt] = fy * M25_FLOW_W + fx;
        m.ventMu[cnt] = 4000; // 4.0 finite units per abyssal vent (P6)
        cnt++;
      }
    }
  }
  engS.ventCount = cnt; // E90: 0 on dry/landlocked seeds
  return cnt;
}

export function harvestAbyssalVent(engine, ventIdx, wantMu) {
  const m = engine?.m25;
  if (!m || !m.ventMu) return 0;
  if (!Number.isFinite(ventIdx) || !Number.isFinite(wantMu)) return 0;
  const idx = ventIdx | 0;
  if (idx < 0 || idx >= m.ventMu.length) return 0;
  const want = Math.floor(wantMu);
  if (want <= 0) return 0;
  const avail = m.ventMu[idx];
  if (avail <= 0) return 0;
  const take = Math.min(avail, want);
  m.ventMu[idx] = avail - take;
  return take;
}

// --- R91: Regional Ecotypes & Telegraphed Rogue Schism (E93/E94/P9) ---
export function resolveRegionalEcotype(inQuarryDepth, isNightCryo, isAbyssalMarine) {
  if (isAbyssalMarine) return ECOTYPE_ABYSSAL_SKIMMER;
  if (Number.isFinite(inQuarryDepth) && inQuarryDepth >= 4) return ECOTYPE_DEEP_EXCAVATOR;
  if (isNightCryo) return ECOTYPE_CRYO_HARDENED;
  return ECOTYPE_NONE;
}

export function stepRogueSchismCheck(engState, faction, lambda, fidelity, hasOwnedRelayOrBivouac, activeHives) {
  if (!engState || !engState.schismTimer) return { status: 'anchored', timer: 0 };
  const f = faction & 15;
  // E93: re-anchoring (lambda <= 0.75 or fidelity >= 0.65) or non-finite telemetry resets countdown cleanly
  if (!Number.isFinite(lambda) || !Number.isFinite(fidelity) || lambda <= 0.75 || fidelity >= 0.65) {
    engState.schismTimer[f] = 0;
    return { status: 'anchored', timer: 0 };
  }
  engState.schismTimer[f]++;
  if (engState.schismTimer[f] < 600) {
    return { status: 'telegraph', timer: engState.schismTimer[f], remainingTicks: 600 - engState.schismTimer[f] };
  }
  // P9/E94: Requires owned Relay/bivouac promoted to Core AND activeHives < 16 (never merges into rival)
  const hives = Number.isFinite(activeHives) ? activeHives : 16;
  if (!hasOwnedRelayOrBivouac || hives >= 16) {
    engState.schismTimer[f] = 600;
    return { status: 'aberration_only', reason: hives >= 16 ? 'hive_cap' : 'no_anchor' };
  }
  engState.schismTimer[f] = 0;
  engState.schismRetagSlice[f] = 0; // P9: re-tag across 8 ticks (tick & 7)
  if (engState.schismTargetFac) engState.schismTargetFac[f] = hives & 15;
  return {
    status: 'schism_spawned',
    bountyOnReconquest: 0,
    schemaOnReconquest: 0,
    imprintOnReconquest: 0,
    retagTicks: 8
  };
}

// =====================================================================================================
// M2.5 Stage 3 live wiring (R50-R54): called from NMBEngine._tickM25 (GAME.m25x.engines) and from the
// probe spawn / window-rollover / Core-overrun paths. Everything is flag-gated by the caller, uses the
// seeded `myco`, `spore` and `plasmid` substreams and allocates nothing in the per-tick path.
// Every number below that the spec does not give is marked PROVISIONAL S3 (they belong in GAME.m25Config).
// =====================================================================================================
// PROVISIONAL list (S3; each needs an Administrator decision, none is a spec value):
//  - Fruiting Spires do not exist yet: the Core and Forward Relays stand in as the launch sites (cap = min(12, 2 + 2 * sites)).
//  - Phage 12-mass carrier cost is charged as 12 common (the spec gives no unit for the player's "mass").
//  - Plasmid effects: the spec names PLAS_LUT but gives no values, so plasmids have no stat effect except 0.2 Applied XP per transfer.
//  - Lytic phage (ids 12-13): the spec effect is a faction Fidelity change, rivals have no Fidelity field, so Lytic has no live effect.
//  - plate hub spacing, plate growth, quorum only on plated hubs, spore range min, equal-share massShare for Mycelia migration.
const MB = Object.freeze({
  midEraWindow: 4, midEraLevel: 5,             // spec: engines active from W4+ or Level >= 5
  matMinD: 0.60, matVeinR: 0.05, matMaxEdges: 8, matMaxPerEdge: 6, matMaxProbes: 48, matFrac: 0.04,
  offDirectiveMult: 0.5,                       // spec: x1.0 when the matching Directive is active, x0.5 otherwise
  plateMinConduits: 3, plateMinD: 0.60, plateHoldTicks: 300, plateMaxPerFac: 6, plateHubR: 0.06, // hubR PROVISIONAL S3
  plateFullIntegrity: 100, plateContestedDecay: 15,
  quorumR: 0.08, quorumScanCap: 64,
  plasMaxTtl: 90, plasBeneficial: 7, plasDeleterious: 4, plasCarrierFrac: 0.25, plasDelFrac: 0.10,
  sporeCdTicks: 200, sporeRangeMin: 0.30, sporeRangeMax: 0.44, sporeSigma: 0.03, sporeMaxWindows: 3, // range min PROVISIONAL S3
  sporeEnergy: 2, sporeWakeCdTicks: 25,
  rockChannelTicks: 200,
  phageCostMass: 12, phageCostMassMyx: 8, phageDwellTicks: 40, phageScanEvery: 5, phageReach: 0.02, phageInfectCap: 6, phageMillP: 0.25, phageMillCap: 20
});

const SPORE_CASTES = [0, 1, 4];
const _WRAP = (v, n) => ((v % n) + n) % n;

function m25MidEra(engine) {
  return (engine.windowNum | 0) >= MB.midEraWindow || (engine.hivemindLevel | 0) >= MB.midEraLevel;
}

// Count probes of one side within r of (x, y) using the live spatial grid; bounded scan. side: 0 friendly, 1 hostile soldiers.
function gridCount(engine, x, y, r, hostile, cap) {
  const gW = engine._gridW, gH = engine._gridH;
  const head = engine._gridHead, next = engine._gridNext;
  if (!head || !next) return 0;
  const cgx = Math.max(0, Math.min(gW - 1, ((x + 1.0) * 0.5 * gW) | 0));
  const cgy = Math.max(0, Math.min(gH - 1, ((y + 0.85) / 1.70 * gH) | 0));
  const span = Math.max(1, Math.ceil(r * gW * 0.5));
  const spanY = Math.max(1, Math.ceil(r / 1.70 * gH));
  const r2 = r * r;
  let n = 0, seen = 0;
  for (let oy = -spanY; oy <= spanY && seen < cap; oy++) {
    const ny = cgy + oy;
    if (ny < 0 || ny >= gH) continue;
    for (let ox = -span; ox <= span && seen < cap; ox++) {
      let j = head[ny * gW + _WRAP(cgx + ox, gW)];
      while (j !== -1 && seen < cap) {
        seen++;
        if (engine.alive[j]) {
          const f = engine.faction[j];
          const dx = engine.px[j] - x, dy = engine.py[j] - y;
          if (dx * dx + dy * dy <= r2) {
            if (hostile ? (f !== 0 && engine.cat[j] === 3) : f === 0) n++;
          }
        }
        j = next[j];
      }
    }
  }
  return n;
}

// First live player probe within r of (x, y), or -1 (bounded grid scan).
function gridFirstFriendly(engine, x, y, r, cap) {
  const gW = engine._gridW, gH = engine._gridH;
  const head = engine._gridHead, next = engine._gridNext;
  if (!head || !next) return -1;
  const cgx = Math.max(0, Math.min(gW - 1, ((x + 1.0) * 0.5 * gW) | 0));
  const cgy = Math.max(0, Math.min(gH - 1, ((y + 0.85) / 1.70 * gH) | 0));
  const r2 = r * r;
  let seen = 0;
  for (let oy = -1; oy <= 1; oy++) {
    const ny = cgy + oy;
    if (ny < 0 || ny >= gH) continue;
    for (let ox = -1; ox <= 1; ox++) {
      let j = head[ny * gW + _WRAP(cgx + ox, gW)];
      while (j !== -1 && seen < cap) {
        seen++;
        if (engine.alive[j] && engine.faction[j] === 0) {
          const dx = engine.px[j] - x, dy = engine.py[j] - y;
          if (dx * dx + dy * dy <= r2) return j;
        }
        j = next[j];
      }
    }
  }
  return -1;
}

// R50: write aeMat (mat probes per conduit edge) from live attached collectors, then leach round-robin.
function stepMatsAndLeach(engine, eng, m) {
  const sw = engine.m2 && engine.m2.swarm;
  if (!sw || sw.aeCount === 0 || !m.traceMu) return;
  const tick = m.tick;
  if (tick % 10 === 0) {
    const cnt = eng.matCount;
    cnt.fill(0);
    const alive = engine.alive, fac = engine.faction, cat = engine.cat, re = sw.routeEdge;
    const N = Math.min(alive.length, engine._highWaterSlot | 0);
    for (let i = 0; i < N; i++) {
      if (alive[i] && fac[i] === 0 && cat[i] === 0) {
        const e = re[i];
        if (e >= 0 && e < 1024 && cnt[e] < 255) cnt[e]++;
      }
    }
    const aeMat = eng.aeMat;
    aeMat.fill(0);
    let budget = Math.min(MB.matMaxProbes, Math.floor(MB.matFrac * engine.playerProbeCount));
    let edges = 0;
    const nodes = engine.nodes;
    const eCount = sw.aeCount < 1024 ? sw.aeCount : 1024;
    for (let e = 0; e < eCount && budget > 0 && edges < MB.matMaxEdges; e++) {
      if (cnt[e] === 0 || sw.aeState[e] === 2 || !(sw.aeD[e] > MB.matMinD)) continue;
      const a = sw.aeA[e], b = sw.aeB[e];
      if (sw.anFaction[a] !== 0 || sw.anFaction[b] !== 0) continue;
      const mx = (sw.anX[a] + sw.anX[b]) * 0.5, my = (sw.anY[a] + sw.anY[b]) * 0.5;
      let near = false;
      for (let k = 0; k < nodes.length; k++) {
        const nd = nodes[k];
        if (nd.tier >= 2 && nd.tier <= 4) {
          const dx = nd.x - mx, dy = nd.y - my;
          if (dx * dx + dy * dy <= MB.matVeinR * MB.matVeinR) { near = true; break; }
        }
      }
      if (!near) continue;
      const take = Math.min(cnt[e], MB.matMaxPerEdge, budget);
      aeMat[e] = take;
      budget -= take;
      edges++;
    }
  }
  if (tick % 5 === 0) {
    // 0.5 s round-robin over the (<= 8) mat edges x 3 tiers, one edge-tier pass per 0.5 s
    const eCount = sw.aeCount < 1024 ? sw.aeCount : 1024;
    let nMat = 0;
    for (let k = 0; k < eCount; k++) if (eng.aeMat[k] > 0) nMat++;
    if (nMat === 0) return;
    const step = (tick / 5) | 0;
    let pick = step % nMat;
    const tIdx = ((step / nMat) | 0) % 3;
    let e = -1;
    for (let k = 0; k < eCount; k++) {
      if (eng.aeMat[k] > 0 && pick-- === 0) { e = k; break; }
    }
    const matN = eng.aeMat[e];
    if (matN > 0) {
      const a = sw.anX[sw.aeA[e]], b = sw.anX[sw.aeB[e]];
      const mx = (a + b) * 0.5, my = (sw.anY[sw.aeA[e]] + sw.anY[sw.aeB[e]]) * 0.5;
      const bx = Math.max(0, Math.min(15, (((mx + 1.0) * 0.5 - Math.floor((mx + 1.0) * 0.5)) * 16) | 0));
      const by = Math.max(0, Math.min(11, (((my + 0.85) / 1.70) * 12) | 0));
      const mult = engine.windowDirective === 'collection' ? 1.0 : MB.offDirectiveMult;
      const takeMu = stepMycelialLeachBlock(engine, 0, by * 16 + bx, tIdx, matN, sw.aeD[e], mult, 0.5);
      if (takeMu > 0) {
        const res = engine.resources;
        if (tIdx === 0) res.rare += takeMu / 1000;
        else if (tIdx === 1) res.exotic += takeMu / 1000;
        else res.nevenite += takeMu / 1000;
        eng.leachedMu = (eng.leachedMu || 0) + takeMu;
        if (m.telemetry) m.telemetry.v[TEL.LEACH_MU] += Math.round(takeMu); // R58
      }
    }
  }
}

// R52: biofilm plates (anPlate writer) and Quorum Lockdown (anQuorum) on artery nodes.
function stepBiofilm(engine, eng, m) {
  const sw = engine.m2 && engine.m2.swarm;
  const pr = m.presence;
  if (!sw || !pr) return;
  const tick = m.tick;
  const nN = sw.anCount < 256 ? sw.anCount : 256;
  if (sw.anCount < eng.lastAnCount) { // artery graph rebuilt: plate indices are stale
    pr.anPlate.fill(0); pr.anQuorum.fill(0); pr.anQuorumRefract.fill(0);
    eng.plateTimer.fill(0); eng.plateContested.fill(0);
  }
  eng.lastAnCount = sw.anCount;
  if (tick % 10 === 0) {
    const ne = eng.nodeEdges, ds = eng.nodeDSum;
    ne.fill(0); ds.fill(0);
    const eCount = sw.aeCount < 1024 ? sw.aeCount : 1024;
    for (let e = 0; e < eCount; e++) {
      if (sw.aeState[e] === 2) continue;
      const a = sw.aeA[e], b = sw.aeB[e];
      if (a < 256 && ne[a] < 255) { ne[a]++; ds[a] += Math.min(1, sw.aeD[e]); }
      if (b < 256 && ne[b] < 255) { ne[b]++; ds[b] += Math.min(1, sw.aeD[e]); }
    }
    let plates = 0;
    for (let u = 0; u < nN; u++) if (pr.anPlate[u] > 0 && sw.anFaction[u] === 0) plates++;
    for (let u = 0; u < nN; u++) {
      if (sw.anFaction[u] !== 0 || pr.anPlate[u] > 0) continue;
      const ok = ne[u] >= MB.plateMinConduits && ds[u] / ne[u] > MB.plateMinD
        && engine._isInsideFriendlyCoverage(0, sw.anX[u], sw.anY[u]);
      if (!ok) { eng.plateTimer[u] = 0; continue; }
      eng.plateTimer[u] = Math.min(65535, eng.plateTimer[u] + 10);
      if (eng.plateTimer[u] >= MB.plateHoldTicks && plates < MB.plateMaxPerFac) {
        let hub = false;
        for (let v = 0; v < nN; v++) {
          if (v !== u && pr.anPlate[v] > 0 && sw.anFaction[v] === 0) {
            const dx = sw.anX[v] - sw.anX[u], dy = sw.anY[v] - sw.anY[u];
            if (dx * dx + dy * dy < MB.plateHubR * MB.plateHubR) { hub = true; break; }
          }
        }
        if (!hub) { pr.anPlate[u] = MB.plateFullIntegrity; plates++; }
      }
    }
  }
  // Quorum Lockdown on plated hubs: re-count hostiles once a second, advance timers every tick
  const scan = tick % 10 === 0;
  for (let u = 0; u < nN; u++) {
    if (pr.anPlate[u] === 0 || sw.anFaction[u] !== 0) continue;
    if (scan) {
      eng.quorumHostile[u] = gridCount(engine, sw.anX[u], sw.anY[u], MB.quorumR, true, MB.quorumScanCap);
      eng.quorumFriendly[u] = gridCount(engine, sw.anX[u], sw.anY[u], MB.quorumR, false, MB.quorumScanCap);
    }
    stepQuorumLockdownNode(pr, u, eng.quorumHostile[u], eng.quorumFriendly[u]);
    if (pr.anQuorum[u] > 0) eng.plateContested[u] = 1;
  }
}

// R51: launch ballistic endospores from the Core / Forward Relays, wake dormant ones in Solar Storms,
// claim orbital rocks after the Spire-burst channel.
function stepExpansion(engine, eng, m) {
  const tick = m.tick;
  const bvs = engine.bivouacs;
  const expOn = engine.windowDirective === 'expansion';
  const cdMul = expOn ? 1 : 2; // spec x0.5 rate when the Expansion Directive is not active
  const rngS = engine.rng.spore;
  if (bvs && bvs.length > 0 && tick - eng.lastSporeLaunchTick >= MB.sporeCdTicks * cdMul) {
    const costC = (GAME.repCostByTier && GAME.repCostByTier[0] && GAME.repCostByTier[0].common) || 5.2;
    if (engine.resources.common >= costC && engine.energy >= MB.sporeEnergy + 1) {
      // PROVISIONAL (no Fruiting Spires yet; Administrator to decide): launch site = Core or Forward Relay
      const b = bvs[(rngS() * bvs.length) | 0];
      const ang = rngS() * Math.PI * 2;
      const rad = MB.sporeRangeMin + rngS() * (MB.sporeRangeMax - MB.sporeRangeMin);
      // blind fog scatter sigma ~ 0.03 (sum of 3 uniforms ~ normal), seeded `spore` stream
      const gx = (rngS() + rngS() + rngS() - 1.5) * 2 * MB.sporeSigma;
      const gy = (rngS() + rngS() + rngS() - 1.5) * 2 * MB.sporeSigma;
      const tx = b.x + Math.cos(ang) * rad + gx, ty = b.y + Math.sin(ang) * rad * 0.8 + gy;
      let coreDist = 9;
      let inRelay = false;
      const rivals = engine.rivals;
      for (let r = 0; r < rivals.length; r++) {
        const rv = rivals[r];
        if (!rv || !rv.alive) continue;
        const d = Math.hypot(tx - rv.x, ty - rv.y);
        if (d < coreDist) coreDist = d;
        if (!inRelay && engine._isInsideFriendlyCoverage(rv.id, tx, ty)) inRelay = true;
      }
      const caste = SPORE_CASTES[(rngS() * 3) | 0]; // R51 payload: MK-I Collector, Explorer or Architect
      // PROVISIONAL (no Fruiting Spires yet; Administrator to decide): Core + Forward Relays stand in as spire sites
      const sites = Math.min(4, bvs.length);
      const slot = launchEndospore(eng, 0, caste, b.x, b.y, tx, ty, coreDist, inRelay, Math.min(12, 2 + 2 * sites));
      eng.lastSporeLaunchTick = tick; // cooldown spent even on a refusal (no retry spam)
      if (slot >= 0) {
        engine.resources.common -= costC;
        engine.energy -= MB.sporeEnergy;
        eng.spWin[slot] = engine.windowNum & 0xFFFF;
        eng.sporesLaunched = (eng.sporesLaunched || 0) + 1;
        if (m.telemetry) m.telemetry.v[TEL.SPORES_LAUNCHED]++; // R58
      }
    }
  }
  stepEndospores(eng);
  // Wake: Solar Storm wakes dormant spores, staggered one per 2.5 s, becoming one real probe
  if (engine.weather && engine.weather.solarStormTimer > 0 && tick - eng.lastSporeWakeTick >= MB.sporeWakeCdTicks) {
    for (let i = 0; i < ENDOSPORE_MAX; i++) {
      if (eng.spState[i] === SPORE_DORMANT && eng.spOwner[i] === 0) {
        const idx = engine.spawnProbe(eng.spX[i], eng.spY[i], eng.spCaste[i], 1, 0);
        eng.spState[i] = SPORE_FREE;
        eng.lastSporeWakeTick = tick;
        if (idx >= 0) {
          eng.sporesWoken = (eng.sporesWoken || 0) + 1;
          if (m.telemetry) m.telemetry.v[TEL.SPORES_WOKEN]++; // R58
        }
        break;
      }
    }
  }
  // R51 rock claim: a Spire burst (any live player spore) + 20 s channel reserves the next free rock
  if (engine.lowOrbitUnlocked) {
    let burst = false;
    for (let i = 0; i < ENDOSPORE_MAX; i++) {
      if (eng.spState[i] !== SPORE_FREE && eng.spOwner[i] === 0) { burst = true; break; }
    }
    if (burst) {
      if (++eng.rockChannel >= MB.rockChannelTicks * cdMul) {
        eng.rockChannel = 0;
        const maxR = engine.nearOrbitUnlocked ? 8 : 5;
        for (let r = 0; r < maxR; r++) {
          const free = eng.rockOwner[r] === -1 || (engine.windowNum | 0) >= eng.rockClaimExpires[r];
          const mass = m.rockMassMu[r * 3] + m.rockMassMu[r * 3 + 1] + m.rockMassMu[r * 3 + 2];
          if (free && mass > 0 && claimOrbitalRock(eng, 0, r, engine.windowNum)) {
            eng.rocksClaimed = (eng.rocksClaimed || 0) + 1;
            break;
          }
        }
      }
    } else {
      eng.rockChannel = 0;
    }
  }
}

// R53: plasmid lifecycle (TTL decay, Mill phage resolution), Phage Sabotage Spores from the Player.
function stepImprovisation(engine, eng, m) {
  const pr = m.presence;
  const coop = m.coop;
  if (!pr) return;
  const tick = m.tick;
  if (tick % 5 === 0) { // 0.5 s plasmid ticks
    const N = Math.min(pr.plas.length, engine.alive.length, engine._highWaterSlot | 0);
    for (let i = 0; i < N; i++) {
      const b = pr.plas[i];
      if (b === 0) continue;
      if (!engine.alive[i]) {
        const id0 = b & 15;
        if (id0 < 12 && pr.plasTTL[i] > 0) { if (id0 >= 8) { if (pr.plasDelCount[0] > 0) pr.plasDelCount[0]--; } else if (pr.plasCarrierCount[0] > 0) pr.plasCarrierCount[0]--; }
        pr.plas[i] = 0; pr.plasTTL[i] = 0; continue;
      }
      if (pr.plasTTL[i] > 1) { pr.plasTTL[i]--; continue; }
      pr.plasTTL[i] = 0;
      pr.plas[i] = 0;
      const id = b & 15;
      const f = engine.faction[i];
      if (id >= 12) {
        // Mill mode (ids 14-15; PROVISIONAL S3): p = 0.25 Probe Mill check on TTL expiry, <= 20 lost/spore
        if (id >= 14 && f > 0 && f < 255 && eng.phageMillBudget > 0 && engine.rivals[f - 1] && engine.rivals[f - 1].probes > 40
            && engine.rng.plasmid() < MB.phageMillP) {
          eng.phageMillBudget--;
          engine.killProbe(i);
          eng.phageMillKills = (eng.phageMillKills || 0) + 1;
        }
      } else if (f === 0) {
        const ff = pr.plasCarrierCount, df = pr.plasDelCount;
        if (id >= 8) { if (df[0] > 0) df[0]--; } else if (ff[0] > 0) ff[0]--;
      }
    }
  }
  // Phage injection: the player's carrier dwells 4 s at a rival relay
  const isMyxPhage = Boolean(engine.playerSpecies && engine.playerSpecies.id === 'myxococcus');
  const unlocked = m.mods.unlocksPhage || isMyxPhage;
  if (unlocked && coop && tick % MB.phageScanEvery === 0 && m25MidEra(engine)) {
    const rivals = engine.rivals;
    for (let r = 0; r < rivals.length && r < 15; r++) { // faction ids 1..15 only: coop arrays are 16 wide
      const rv = rivals[r];
      if (!rv || !rv.alive || !rv.relays) continue;
      for (let k = 0; k < rv.relays.length && k < 8; k++) {
        const rl = rv.relays[k];
        const slot = r * 8 + k;
        const carrierIdx = gridFirstFriendly(engine, rl.x, rl.y, MB.phageReach, 24);
        if (carrierIdx < 0) { eng.phageDwell[slot] = 0; continue; }
        eng.phageDwell[slot] = Math.min(255, eng.phageDwell[slot] + MB.phageScanEvery);
        if (eng.phageDwell[slot] < MB.phageDwellTicks) continue;
        eng.phageDwell[slot] = 0;
        const phageCost = isMyxPhage ? MB.phageCostMassMyx : MB.phageCostMass; // R53 12 mass; R54 Myxococcus 8
        if (engine.resources.common < phageCost) continue; // R53: cost + the carrier
        const res = attemptPhageInjection(coop, 0, rv.id, tick, rv.probes | 0, engine.phase !== 'accumulation', false);
        if (!res.ok) continue;
        engine._m25WorldHostile(rv.id); // S5 R71/E67: a Phage spore breaks a truce on this tick
        engine.resources.common -= phageCost; // PROVISIONAL unit: 12 common stands in for 12 mass
        engine.killProbe(carrierIdx); // the carrier is consumed
        eng.phageInjections = (eng.phageInjections || 0) + 1;
        eng.phageMillBudget = MB.phageMillCap;
        infectVictimProbes(engine, pr, rv.id, rl.x, rl.y, Math.min(MB.phageInfectCap, res.maxInfected));
        if (engine.m4 && engine.m4.enabled) {
          applyPhageScrambleToEngine(engine, rv.id, engine.m4.phageTargetAxis ?? 0, 1);
        }
      }
    }
  }
}

function infectVictimProbes(engine, pr, fac, x, y, cap) {
  const gW = engine._gridW, gH = engine._gridH;
  const cgx = Math.max(0, Math.min(gW - 1, ((x + 1.0) * 0.5 * gW) | 0));
  const cgy = Math.max(0, Math.min(gH - 1, ((y + 0.85) / 1.70 * gH) | 0));
  let n = 0, seen = 0;
  const ttl = Math.max(1, Math.round(MB.plasMaxTtl * 0.7 * engine.m25.mods.phageTtlMult));
  for (let oy = -1; oy <= 1 && n < cap && seen < 64; oy++) {
    const ny = cgy + oy;
    if (ny < 0 || ny >= gH) continue;
    for (let ox = -1; ox <= 1 && n < cap && seen < 64; ox++) {
      let j = engine._gridHead[ny * gW + _WRAP(cgx + ox, gW)];
      while (j !== -1 && n < cap && seen < 64) {
        seen++;
        if (engine.alive[j] && engine.faction[j] === fac && j < pr.plas.length && pr.plas[j] === 0) {
          pr.plas[j] = packPlasmid(12 + ((engine.rng.plasmid() * 4) | 0), 1, 0);
          pr.plasTTL[j] = ttl;
          n++;
        }
        j = engine._gridNext[j];
      }
    }
  }
  return n;
}

// Hook for NMBEngine.spawnProbe (flag-on only): clears a reused slot and grants plasmids on Insight / Revelation
// (beneficial) and Aberration (deleterious) births, within the faction caps (25% / 10%).
export function m25OnProbeSpawn(engine, slot, faction, outcome) {
  const m = engine.m25;
  const pr = m && m.presence;
  if (!pr || slot >= pr.plas.length) return;
  if (pr.plas[slot] !== 0 && pr.plasTTL[slot] > 0 && (pr.plas[slot] & 15) < 12) { // a dead carrier's slot is reused
    const old = pr.plas[slot] & 15;
    if (old >= 8) { if (pr.plasDelCount[0] > 0) pr.plasDelCount[0]--; } else if (pr.plasCarrierCount[0] > 0) pr.plasCarrierCount[0]--;
  }
  pr.plas[slot] = 0;
  pr.plasTTL[slot] = 0;
  if (faction !== 0 || outcome === 0 || outcome === 3 || !m25MidEra(engine)) return;
  const n = Math.max(1, engine.playerProbeCount);
  const del = outcome === 4;
  if (del) {
    if (pr.plasDelCount[0] + 1 > MB.plasDelFrac * n) return;
  } else if (pr.plasCarrierCount[0] + 1 > MB.plasCarrierFrac * n) return;
  const r = engine.rng.plasmid();
  const id = del ? 8 + ((r * MB.plasDeleterious) | 0) : 1 + ((r * MB.plasBeneficial) | 0);
  pr.plas[slot] = packPlasmid(id, 0, 0);
  pr.plasTTL[slot] = Math.max(1, Math.round(MB.plasMaxTtl * m.mods.plasmidTtlMult));
  if (del) pr.plasDelCount[0]++; else pr.plasCarrierCount[0]++;
}

// Hook for the existing Trophallaxis contact event in swarm.js (flag-on only): 0 new neighbour scans.
export function m25OnTrophallaxis(engine, srcIdx, dstIdx) {
  const m = engine.m25;
  const pr = m && m.presence;
  if (!pr || srcIdx >= pr.plas.length || dstIdx >= pr.plas.length) return false;
  if (pr.plas[srcIdx] === 0 || !m25MidEra(engine)) return false;
  const isMyx = Boolean(engine.playerSpecies && engine.playerSpecies.id === 'myxococcus');
  const xp0 = pr.plasWindowXp[0];
  const ok = tryTransferPlasmid(pr, srcIdx, dstIdx, 0, engine.chainPrev ? engine.chainPrev[srcIdx] >= 0 : false,
    engine.chainPrev ? engine.chainPrev[dstIdx] >= 0 : false, isMyx, engine.rng.plasmid(),
    engine.windowDirective === 'improvisation');
  if (ok) {
    const dxp = pr.plasWindowXp[0] - xp0; // 0.2 Applied XP per transfer (<= 15 per window)
    if (dxp > 0) engine.appliedXp += dxp * engine.mods.xpGainMult;
    m.engines.plasmidTransfers = (m.engines.plasmidTransfers || 0) + 1;
    if (engine.m4 && engine.m4.enabled && engine.faction) {
      applyBehaviouralPlasmid(engine, engine.faction[srcIdx] | 0, engine.faction[dstIdx] | 0, ((engine.seed || 1) ^ (m.tick || 0) ^ srcIdx) >>> 0);
    }
  }
  return ok;
}

// Called once per window rollover (_enterIntrospection): plate decay, spore TTL, CD resets.
export function m25MicrobialWindowEnd(engine) {
  const m = engine.m25;
  const eng = m && m.engines;
  const pr = m && m.presence;
  if (!eng) return;
  const win = engine.windowNum | 0;
  if (pr) {
    for (let u = 0; u < 256; u++) {
      if (eng.plateContested[u]) {
        pr.anPlate[u] = Math.max(0, pr.anPlate[u] - MB.plateContestedDecay);
        eng.plateContested[u] = 0;
        if (pr.anPlate[u] === 0) eng.plateTimer[u] = 0;
      }
    }
  }
  for (let i = 0; i < ENDOSPORE_MAX; i++) {
    if (eng.spState[i] === SPORE_DORMANT && win - eng.spWin[i] >= MB.sporeMaxWindows) eng.spState[i] = SPORE_FREE; // burned
  }
  if (m.coop) m.coop.phageWindowCount.fill(0);
}

// Single entry from NMBEngine._tickM25.
export function stepM25Microbial(engine) {
  const m = engine.m25;
  const eng = m && m.engines;
  if (!eng) return;
  if (eng.lastWindow !== engine.windowNum) {
    if (eng.lastWindow >= 0) resetMycelialLeachWindow(eng);
    eng.lastWindow = engine.windowNum;
  }
  m25TelemetryRoll(engine); // R58: roll the per-window counters even when Focal Coherence is not stepping
  stepImprovisation(engine, eng, m); // plasmid TTL decay runs wherever plasmids can exist; phage inside is gated
  if (!m25MidEra(engine)) return;
  stepMatsAndLeach(engine, eng, m);
  if (m.presence) stepBiofilm(engine, eng, m);
  stepExpansion(engine, eng, m);
}

// R54: Mycelia Core overrun -> acentric migration instead of a Core reset. Returns true when it migrated.
export function m25TryMyceliaMigration(engine) {
  const m = engine.m25;
  const eng = m && m.engines;
  if (!eng || !engine.playerSpecies || engine.playerSpecies.id !== 'mycelia') return false;
  const bvs = engine.bivouacs;
  if (!bvs || bvs.length < 2) return false;
  const sw = engine.m2 && engine.m2.swarm;
  const cand = [];
  for (let b = 1; b < bvs.length; b++) {
    let hasConduit = false;
    if (sw) {
      for (let u = 0; u < sw.anCount && !hasConduit; u++) {
        const dx = sw.anX[u] - bvs[b].x, dy = sw.anY[u] - bvs[b].y;
        if (dx * dx + dy * dy < 0.0025 && sw.anAdjHead[u] !== -1) hasConduit = true;
      }
    }
    cand.push({ id: b, massShare: 1 / bvs.length, contested: false, hasConduit }); // PROVISIONAL S3: equal stored-mass share
  }
  const res = attemptMyceliaMigration(eng, 0, cand, 0, false, m.mods.myceliaFrag);
  if (!res.migrated) return false;
  const core = bvs[0], nb = bvs[res.newCoreId];
  bvs[0] = nb; bvs[res.newCoreId] = core;
  nb.kind = 'core'; core.kind = 'relay';
  engine.coreHp = 100 * res.nextHpMult;
  if (m.presence) {
    m.presence.archiveInterest[0] *= 0.5;
    clearPlasmidsOnRecession(m.presence);
  }
  engine.logEvent('MYCELIA CORE MIGRATED · NEW CORE AT RELAY ' + res.newCoreId);
  return true;
}

// R91: 10 Hz Rogue Schism telegraph, splinter promotion (E94/P9), and 8-tick probe re-tag slice.
export function m25StepRogueSchism(engine) {
  const m = engine.m25;
  const eng = m && m.engines;
  const pr = m && m.presence;
  if (!eng || !pr) return;

  const activeHives = m.swarm64k ? m.swarm64k.activeHives : (1 + (engine.rivals ? engine.rivals.filter(r => r && r.alive).length : 0));
  const bvs = engine.bivouacs;
  const hasAnchor = Boolean(bvs && bvs.length > 1);
  const curFid = typeof engine.getFidelityFor === 'function' ? engine.getFidelityFor(1, 0, false) : 1.0;
  const res = stepRogueSchismCheck(eng, 0, pr.lastLambda, curFid, hasAnchor, activeHives);

  if (res.status === 'telegraph' && res.timer === 1) {
    engine.logEvent('ROGUE SCHISM TELEGRAPH · LOW FIDELITY & OVEREXTENDED LAMBDA');
  } else if (res.status === 'schism_spawned' && bvs && bvs.length > 1) {
    // Pick the owned non-Core bivouac farthest from the Core to promote into a Rogue Splinter
    const c0 = bvs[0];
    let bestB = 1;
    let bestD2 = -1;
    for (let b = 1; b < bvs.length; b++) {
      const dx = bvs[b].x - c0.x;
      const dy = bvs[b].y - c0.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > bestD2) { bestD2 = d2; bestB = b; }
    }
    const anchor = bvs[bestB];
    bvs.splice(bestB, 1);

    // Allocate rival slot in 1..15 (reuse dead slot if rivals.length >= 15 so id stays <= 15)
    let slotIdx = -1;
    if (engine.rivals.length < 15) {
      slotIdx = engine.rivals.length;
    } else {
      for (let r = 0; r < 15; r++) {
        if (!engine.rivals[r] || !engine.rivals[r].alive) { slotIdx = r; break; }
      }
    }
    if (slotIdx >= 0) {
      const newId = slotIdx + 1;
      const sp = engine.playerSpecies || GAME.species[0];
      const splinter = {
        id: newId,
        name: `${sp.name}-SCHISM-${newId}`,
        species: sp,
        archetype: sp,
        personality: 'erratic',
        directive: 'aggression',
        x: anchor.x,
        y: anchor.y,
        hp: 160,
        maxHp: 160,
        probes: 8,
        logicalMultiplier: 1.0,
        senescenceAccum: 0,
        power: 1.0 * (engine.config?.rivalAggression || 1.0) * (sp.combatBias || 1.0),
        mass: 18,
        repAccum: 0,
        buildStructCd: 6,
        alive: true,
        dismantled: false,
        assimilatedBy: -1,
        isRogueSchism: true,
        bountyOnReconquest: 0,
        schemaOnReconquest: 0,
        imprintOnReconquest: 0,
        relays: [],
        caches: [],
        mods: {
          harvestFlat: 0, combatMult: 1.0, speedBonus: 0, repMult: 1.0,
          haulCapFlat: 0, haulMult: 1.0, lifespanMult: 1.0, chokeBonus: 0
        },
        _repSpeed: 1.0,
        _speedMult: 1.0,
        _haulCapMult: 1.0,
        _dirHarvestMult: 1.0,
        _canBuild: false,
        raidTarget: null,
        raidTimer: 12,
        drives: { hunger: 55, caution: 30, plasticity: 75, voracity: 55, paranoia: 30 },
        chronicle: [{ w: engine.windowNum, t: Math.round(engine.totalTime || 0), delta: 'Schism', reason: 'Splintered via Rogue Schism (P9)' }],
        lastSeen: null,
        res: { common: 18, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 },
        energy: 43,
        energyCap: 60,
        energyIn: 1.6,
        energyOut: 1.0,
        supplyFactor: 1.0,
        exhaustion: 0,
        windowExhaustion: 0,
        aggressionStreak: 0,
        peakProbesThisWindow: 8,
        overshootIntegral: 0,
        windowElapsed: 0,
        coreBesieged: false,
        transmutedThisWindow: 0,
        coreHpLossThisWindow: 0,
        level: 1,
        lastExhaustPulse: null
      };
      if (slotIdx === engine.rivals.length) engine.rivals.push(splinter);
      else engine.rivals[slotIdx] = splinter;
      eng.schismTargetFac[0] = newId & 15;
      if (engine.m4 && engine.m4.enabled && engine.m4.policyGenomes && newId < engine.m4.policyGenomes.length) {
        engine.m4.policyGenomes[newId] = schismChildGenome(engine.m4.policyGenomes[0], {
          seed: ((engine.seed || 1) ^ (newId * 2654435761) ^ (engine.windowNum || 1)) >>> 0
        });
      }
      if (m.swarm64k) {
        m.swarm64k.activeHives = Math.min(16, m.swarm64k.activeHives + 1);
        m.swarm64k.lineageOfFaction[newId] = m.swarm64k.lineageOfFaction[0];
      }
      requestM25FlowGoal(engine, `core:${newId}`, splinter.x, splinter.y, false, newId);
      engine.logEvent(`ROGUE SCHISM SPAWNED · ${splinter.name} SPLINTERED`, splinter.x, splinter.y);
    } else {
      eng.schismRetagSlice[0] = -1;
      eng.schismTargetFac[0] = -1;
    }
  }

  // Execute the 8-tick probe re-tag slice (P9)
  const slice = eng.schismRetagSlice[0];
  if (slice >= 0 && slice < 8) {
    const tFac = eng.schismTargetFac[0];
    const rv = (tFac > 0 && tFac <= engine.rivals.length) ? engine.rivals[tFac - 1] : null;
    if (rv && rv.alive) {
      const rx = rv.x;
      const ry = rv.y;
      const r2 = 0.18 * 0.18;
      // Physical pool slice (leave at least 1 player probe alive)
      const hw = Math.min(engine.maxProbes, engine._highWaterSlot | 0);
      for (let i = slice; i < hw; i += 8) {
        if (!engine.alive[i] || engine.faction[i] !== 0) continue;
        if (engine.playerProbeCount <= 1) break;
        const dx = engine.px[i] - rx;
        const dy = engine.py[i] - ry;
        if (dx * dx + dy * dy <= r2) {
          engine.faction[i] = tFac;
          if (engine._factionCounts[0] > 0) engine._factionCounts[0]--;
          if (tFac < 32) engine._factionCounts[tFac]++;
          if (engine.playerProbeCount > 0) engine.playerProbeCount--;
          if (typeof engine._removeLivePlayer === 'function') engine._removeLivePlayer(i);
          engine.targetNode[i] = -1;
          rv.probes++;
        }
      }
      // Swarm64k pool slice
      const pool = m.swarm64k;
      if (pool && pool.activeCount > 0) {
        const vboF = pool.vboFloat;
        const vboP = pool.vboPacked;
        const active = pool.activeCount;
        for (let i = slice; i < active; i += 8) {
          const w = vboP[i];
          if (((w >>> 6) & 15) !== 0) continue;
          const off = i << 2;
          const dx = vboF[off] - rx;
          const dy = vboF[off + 1] - ry;
          if (dx * dx + dy * dy <= r2) {
            vboP[i] = ((w & 0xFFFFFC3F) | ((tFac & 15) << 6)) >>> 0;
            if (pool.factionCounts[0] > 0) pool.factionCounts[0]--;
            pool.factionCounts[tFac]++;
            pool.goalSlot[i] = tFac & 63;
          }
        }
      }
    }
    if (slice + 1 >= 8) {
      eng.schismRetagSlice[0] = -1;
      eng.schismTargetFac[0] = -1;
    } else {
      eng.schismRetagSlice[0] = slice + 1;
    }
  }
}
