// Phase A.5 (M2.5) Wave A5.2:
// - R50 Mycelial Crust-Digestion (finite-emptying leach + per-faction window caps + P6 unified mass ledger)
// - R51 Ballistic Endospores (256 fixed SoA) & Orbital Rock Claims (K=8)
// - R54 Non-Insect Lineages (Mycelia acentric migration E36/E37 & Myxococcus wolf-pack)
// - R82 Shareable World Mutators & Sandbox Presets (E80/E81)
// - R87 Deterministic .nmb-replay.json Input-Log Recorder & Player (E87/E88)
// - R89 Oceanic / Abyssal Frontier (E90) & R91 Regional Ecotypes + Rogue Schism (E93/E94/P9)
// Zero circular imports; zero hot-loop GC allocations.

import { M25_VERSION, M25_FLOW_W, M25_FLOW_H } from './m25.js';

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
    schismTargetFac: new Int8Array(maxFactions).fill(-1)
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
