// Phase A.5 (M2.5) Wave A5.1:
// - R48 Cooperative Multi-Probe Replication ("+1 Probe per Tier", Logical-Count SoA, Portable Seed Pattern; E52)
// - R49 Contextual Hivemind Avatar (Q16 Imprint Scoring, 5 Aspects, Memory Lock, Reabsorb; E51)
// - R53 Phage Sabotage Spores & 180 s Faction-Wide CRISPR Immunity (E34, E35, E48, E49)
// - R69 Orbital Bolide Impacts & Dormant Precursor Signal Spire (E65, E66, P6)
// - R71 Stigmergic Inter-Hive Ecology (E67, E68) & R90 Geo-Engineering (E91, E92, P5)
// - S1-S8 Strain Supplement Cards (flag-gated on GAME.m25)
// Zero circular imports; zero hot-loop GC allocations.

import { TEL, M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_SEA_LEVEL, M25_QUARRY_FLOOR_MIN, worldToFlowCell } from './m25.js';
import { transferPlasmid } from './m4_genome.js';

export const ASM_SLOTS_PER_FAC = 16;
export const ASM_FREE = 0;
export const ASM_GATHER = 1;
export const ASM_ASSEMBLE = 2;
export const ASM_SEED = 3;

export const AVATAR_ASPECTS = Object.freeze([
  { id: 'quarry_sovereign', name: 'Quarry Sovereign', exhWeight: 0.80, bAV: 0.10, energyMult: 1.0 },
  { id: 'vanguard_monolith', name: 'Vanguard Monolith', exhWeight: 1.60, bAV: 0.15, energyMult: 3.0 },
  { id: 'wayfinder_engine', name: 'Wayfinder Engine', exhWeight: 0.80, bAV: 0.10, energyMult: 1.0 },
  { id: 'nexus_loom', name: 'Nexus Loom', exhWeight: 1.00, bAV: 0.10, energyMult: 1.0 },
  { id: 'oracle_catalyst', name: 'Oracle Catalyst', exhWeight: 0.60, bAV: 0.10, energyMult: 1.0 }
]);

// S1-S12 Strain Supplement Catalog (flag-gated on GAME.m25 so A17 96-card count stays untouched)
export const M25_STRAIN_CARDS = Object.freeze([
  { id: 'S1', name: 'Conjugation Pilus', wave: 'A5.1', plasmidProbAdd: 0.10, plasmidTtlMult: 0.85 },
  { id: 'S2', name: 'Stable Episome', wave: 'A5.1', plasmidTtlMult: 1.40, plasmidMaxTransfers: 2 },
  { id: 'S3', name: 'Horizontal Archive', wave: 'A5.1', fixationCarriers: 24, volatileDecayMult: 1.20 },
  { id: 'S4', name: 'Restriction Enzymes', wave: 'A5.1', delProbMult: 0.50, benProbAdd: -0.05 },
  { id: 'S5', name: 'Thick Coat', wave: 'A5.1', sporeHullMult: 1.50, sporeWakeAddSec: 2.0 },
  { id: 'S6', name: 'Germination Burst', wave: 'A5.1', sporeWakeSpeedBonus: 0.20, sporeWakeFidDelta: -0.02 },
  { id: 'S7', name: 'Lytic Payload', wave: 'A5.1', unlocksPhage: true, aberrMult: 1.10 },
  { id: 'S8', name: 'CRISPR Memory', wave: 'A5.1', phageTtlMult: 0.50, crisprSec: 240, capDelta: -10 },
  { id: 'S9', name: 'Anastomosis', wave: 'A5.2', myceliaFrag: 0.08, edgeUpkeepMult: 0.90, speedMult: 0.95 },
  { id: 'S10', name: 'Sporangiophore', wave: 'A5.3', slingCountAdd: 4, slingCdSec: 45, minChainLinks: 112 },
  { id: 'S11', name: 'Tensile Lattice', wave: 'A5.3', retractBothHalves: true, chainUpkeepMult: 1.20 },
  { id: 'S12', name: 'Stigmergic Bloom', wave: 'A5.3', conversionDeposit: 8, shelterGainMult: 0.75 }
]);

export function getHelpersNeeded(tier, isDirector = false, isAvatar = false) {
  if (isAvatar) return 10; // 11 total choir (1 lead + 10..15 helpers)
  if (isDirector) return 5;
  return Math.max(0, Math.min(4, (tier | 0) - 1)); // MK-I=0, MK-II=1, MK-III=2, MK-IV=3, MK-V=4
}

export function initM25CoopState(maxFactions = 16) {
  const totalSlots = maxFactions * ASM_SLOTS_PER_FAC;
  return {
    // R48 Assembly Pool (logical counts only -> bit-exact logicalMultiplier & hydrate parity)
    asmCell: new Uint16Array(totalSlots),
    asmState: new Uint8Array(totalSlots),
    asmTier: new Uint8Array(totalSlots),
    asmNeed: new Uint8Array(totalSlots),
    asmHave: new Uint8Array(totalSlots),
    asmPosture: new Uint8Array(totalSlots), // 0=Conservative, 1=Measured, 2=Bold
    asmProgress: new Uint32Array(totalSlots),
    asmWork: new Uint32Array(totalSlots),
    asmDeadline: new Uint32Array(totalSlots),
    asmEscrow: new Uint32Array(totalSlots * 4),
    asmKappaMin: new Uint16Array(totalSlots),
    asmHasArchitect: new Uint8Array(totalSlots),
    facLogicalCarry: new Float32Array(maxFactions),
    facSeedCount: new Uint8Array(maxFactions),
    // R49 Avatar SoA (1 per faction)
    avAlive: new Uint8Array(maxFactions),
    avAspect: new Uint8Array(maxFactions),
    avStance: new Uint8Array(maxFactions), // 0=Anchor, 1=Patrol, 2=Follow
    avMemLock: new Uint8Array(maxFactions),
    avCell: new Uint16Array(maxFactions),
    avBornTick: new Uint32Array(maxFactions),
    avCooldownUntil: new Uint32Array(maxFactions),
    avImprintRaw: new Float32Array(maxFactions * 5),
    // R53 Phage Sabotage & CRISPR Immunity (180 s = 1800 ticks at 10Hz)
    phageCdUntil: new Uint32Array(maxFactions),
    crisprUntil: new Uint32Array(maxFactions),
    phageWindowCount: new Uint8Array(maxFactions),
    // R69 Precursor Signal Spire & Bolides
    spireCell: 0,
    spireProgress: 0, // 0..1000
    spireDecodedBy: -1,
    spireRelicGranted: false,
    bolideCount: 0,
    lastBolideCell: -1, // R80 Threat Ticker read-only hint (UI only, not serialized)
    lastBolideTick: 0,
    // R71 Stigmergic Ecology (pairwise truce/hostility)
    truceActive: new Uint8Array(maxFactions),
    truceHostileLock: new Uint8Array(maxFactions), // windows remaining
    apexCoalitionActive: false,
    // R90 Geo-Engineering (quakes <= 1/rift/window, storm steering refractory)
    riftQuakeWindow: new Int16Array(64).fill(-1),
    stormSteerRefractUntil: new Uint32Array(16)
  };
}

// --- R48: Cooperative Multi-Probe Replication ---
export function openCooperativeAssembly(coop, faction, cell, tier, posture, curTick, escrowMu = 1000, kappaQ = 0, isDirector = false, isAvatar = false) {
  const f = faction & 15;
  const base = f * ASM_SLOTS_PER_FAC;
  // <= 1 active assembly per spatial cell per faction
  let freeSlot = -1;
  for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
    const idx = base + s;
    if (coop.asmState[idx] === ASM_FREE) {
      if (freeSlot === -1) freeSlot = idx;
    } else if (coop.asmCell[idx] === cell) {
      return -1;
    }
  }
  if (freeSlot === -1) return -1;
  const need = getHelpersNeeded(tier, isDirector, isAvatar);
  coop.asmCell[freeSlot] = cell;
  coop.asmState[freeSlot] = need === 0 ? ASM_ASSEMBLE : ASM_GATHER;
  if (need === 0 && f === 0 && coop.telV) coop.telV[TEL.CHOIR_DONE]++; // R58: a choir that needs no helpers is complete at once
  coop.asmTier[freeSlot] = tier & 7;
  coop.asmNeed[freeSlot] = need;
  coop.asmHave[freeSlot] = 0;
  coop.asmPosture[freeSlot] = posture & 3;
  coop.asmProgress[freeSlot] = 0;
  coop.asmWork[freeSlot] = 1000 * Math.max(1, tier);
  coop.asmDeadline[freeSlot] = curTick + 200 + 100 * Math.max(1, tier);
  coop.asmEscrow[freeSlot * 4] = escrowMu >>> 0;
  coop.asmKappaMin[freeSlot] = kappaQ & 0xFFFF;
  coop.asmHasArchitect[freeSlot] = 0;
  return freeSlot;
}

export function contributeAssemblyHelper(coop, slotIdx, logicalMult = 1, isArchitect = false) {
  if (slotIdx < 0 || coop.asmState[slotIdx] !== ASM_GATHER) return 0;
  const need = coop.asmNeed[slotIdx];
  const have = coop.asmHave[slotIdx];
  if (have >= need) return 0;
  let contrib = Math.max(1, Math.floor(logicalMult));
  if (isArchitect && coop.asmHasArchitect[slotIdx] === 0) {
    contrib = Math.max(contrib, 2);
    coop.asmHasArchitect[slotIdx] = 1;
  }
  const add = Math.min(contrib, need - have);
  coop.asmHave[slotIdx] = have + add;
  if (coop.asmHave[slotIdx] >= need) {
    coop.asmState[slotIdx] = ASM_ASSEMBLE;
    if (coop.telV && ((slotIdx / ASM_SLOTS_PER_FAC) | 0) === 0) coop.telV[TEL.CHOIR_DONE]++; // R58: choir gathered in time
  }
  return add;
}

export function resolveAssemblyTimeout(coop, slotIdx, curTick) {
  const f = (slotIdx / ASM_SLOTS_PER_FAC) | 0;
  if (coop.asmState[slotIdx] !== ASM_GATHER || curTick < coop.asmDeadline[slotIdx]) {
    return { action: 'none', fidelityDelta: 0 };
  }
  const posture = coop.asmPosture[slotIdx];
  const need = coop.asmNeed[slotIdx];
  const have = coop.asmHave[slotIdx];
  if (f === 0 && coop.telV) coop.telV[TEL.CHOIR_TIMEOUT]++; // R58: every deadline miss counts once, whatever the posture does next

  if (posture === 0 || (posture === 1 && have < Math.ceil(need / 2))) {
    // Conservative (or Measured with < half): pack Portable Seed Pattern (<= 2 Seeds/faction; E52)
    if (coop.facSeedCount[f] < 2) {
      coop.asmState[slotIdx] = ASM_SEED;
      coop.asmDeadline[slotIdx] = curTick + 1800; // 180 s expiry with 50% refund
      coop.facSeedCount[f]++;
      return { action: 'seed', fidelityDelta: 0 };
    }
    coop.asmState[slotIdx] = ASM_FREE;
    return { action: 'cancel_refund', fidelityDelta: 0, refundMu: Math.floor(coop.asmEscrow[slotIdx * 4] * 0.9) };
  }
  if (posture === 1) {
    // Measured with >= half: 1 extension then Seed
    coop.asmState[slotIdx] = ASM_ASSEMBLE;
    return { action: 'extend', fidelityDelta: 0 };
  }
  // Bold: forced solo completion with Fidelity cliff (-0.08*(need-have) - 0.20 if have==0)
  coop.asmState[slotIdx] = ASM_ASSEMBLE;
  const fidLoss = -0.08 * (need - have) - (have === 0 ? 0.20 : 0);
  return { action: 'bold_solo', fidelityDelta: fidLoss };
}

// --- R49: Contextual Hivemind Avatar (Q16 Integer Imprint Scoring & Lifecycle) ---
// Role weights W[aspect][role] (roles: 0=Col, 1=Exp, 2=Log, 3=Sol, 4=Arc, 5=Dir)
const AV_ROLE_W = [
  [0.70, 0.05, 0.15, 0.00, 0.10, 0.00], // 0 Quarry Sovereign
  [0.05, 0.10, 0.05, 0.70, 0.05, 0.05], // 1 Vanguard Monolith
  [0.10, 0.65, 0.10, 0.05, 0.10, 0.00], // 2 Wayfinder Engine
  [0.10, 0.05, 0.45, 0.05, 0.25, 0.10], // 3 Nexus Loom
  [0.05, 0.05, 0.05, 0.05, 0.15, 0.65]  // 4 Oracle Catalyst
];
// Substrate affinities B[aspect][sub] (0=vein/quarry, 1=battlefield/wreck, 2=frontier/strait, 3=relay/conduit, 4=storm/spire)
const AV_SUB_W = [
  [0.80, 0.05, 0.05, 0.05, 0.05],
  [0.05, 0.80, 0.05, 0.05, 0.05],
  [0.05, 0.05, 0.80, 0.05, 0.05],
  [0.05, 0.05, 0.05, 0.80, 0.05],
  [0.05, 0.05, 0.05, 0.05, 0.80]
];

export function scoreAvatarImprint(roleCounts6, subFracs5) {
  let n = 0;
  for (let c = 0; c < 6; c++) n += Math.max(0, roleCounts6[c] || 0);
  const damp = Math.min(n, 8) / 8;
  const scoresQ16 = new Int32Array(5);
  let bestIdx = 0;
  let bestScore = -1;
  for (let a = 0; a < 5; a++) {
    let ra = 0;
    if (n > 0) {
      for (let c = 0; c < 6; c++) ra += AV_ROLE_W[a][c] * ((roleCounts6[c] || 0) / n);
    }
    const rPrime = damp * ra + (1 - damp) * 0.2;
    let ba = 0;
    for (let s = 0; s < 5; s++) ba += AV_SUB_W[a][s] * (subFracs5[s] || 0);
    const sa = Math.round((0.70 * rPrime + 0.30 * ba) * 65536);
    scoresQ16[a] = sa;
    if (sa > bestScore) { // ties -> lowest index deterministically
      bestScore = sa;
      bestIdx = a;
    }
  }
  return { aspectIdx: bestIdx, aspect: AVATAR_ASPECTS[bestIdx], scoresQ16 };
}

export function getAvatarMemoryLock(tier) {
  return Math.min(50, 35 + 5 * Math.max(0, (tier | 0) - 1));
}

export function reabsorbAvatar(coop, faction, curTick, forcedByGambleLoss = false) {
  const f = faction & 15;
  if (!coop.avAlive[f]) return { reabsorbed: false, imprintGain: 0 };
  const aspect = coop.avAspect[f];
  const activeSec = Math.max(0, (curTick - coop.avBornTick[f]) / 10);
  coop.avAlive[f] = 0;
  coop.avMemLock[f] = 0;
  if (forcedByGambleLoss || activeSec < 60) {
    // E51: over-cap gamble loss or < 60 s reabsorb yields 0 imprint (anti-farming)
    return { reabsorbed: true, imprintGain: 0 };
  }
  const gain = 0.02 * Math.min(5, Math.floor(activeSec / 60));
  const off = f * 5 + aspect;
  const prev = coop.avImprintRaw[off];
  coop.avImprintRaw[off] = Math.min(0.40, prev + gain);
  if (f === 0 && coop.telV) coop.telV[TEL.AV_IMPRINT_PM] += Math.round((coop.avImprintRaw[off] - prev) * 1000); // R58: permille
  return { reabsorbed: true, imprintGain: coop.avImprintRaw[off] - prev };
}

// --- R53: Phage Sabotage Spores & 180 s Faction-Wide CRISPR Immunity ---
export function attemptPhageInjection(coop, attackerFac, victimFac, curTick, victimProbeCount, victimInRecession, targetDehydrated) {
  const att = attackerFac & 15;
  const vic = victimFac & 15;
  if (targetDehydrated) return { ok: false, reason: 'dehydrated', refundPct: 1.0 }; // E49
  if (victimInRecession) return { ok: false, reason: 'recession', refundPct: 0.5 }; // E34
  if (victimProbeCount < 40) return { ok: false, reason: 'victim_small', refundPct: 1.0 };
  if (curTick < coop.phageCdUntil[att] || coop.phageWindowCount[att] >= 2) {
    return { ok: false, reason: 'attacker_cd', refundPct: 1.0 };
  }
  if (curTick < coop.crisprUntil[vic]) {
    return { ok: false, reason: 'crispr_immune', refundPct: 1.0 };
  }
  coop.phageCdUntil[att] = curTick + 900; // 90 s attacker CD
  coop.phageWindowCount[att]++;
  coop.crisprUntil[vic] = curTick + 1800; // 180 s faction-wide victim CRISPR immunity
  const maxInfected = Math.min(78, Math.floor(victimProbeCount * 0.10));
  return { ok: true, maxInfected, minVictimFloor: 40, fidelityFloor: 0.55 };
}

// --- R100 (Wave C5): Behavioural Plasmid copies 1 weighted genome row between hives (m4-gated) ---
export function applyBehaviouralPlasmid(engine, donorFac, recipientFac, seed = 1) {
  const m = engine && engine.m4;
  if (!m || !m.enabled || !m.policyGenomes) return null;
  const d = donorFac & 15;
  const r = recipientFac & 15;
  if (d === r || !m.policyGenomes[d] || !m.policyGenomes[r]) return null;
  const out = transferPlasmid(m.policyGenomes[d], m.policyGenomes[r], { seed });
  m.policyGenomes[r] = out.genome;
  return out;
}

// --- R69: Orbital Bolide Impact & Dormant Precursor Spire ---
export function resolveBolideImpact(engine, wx, wy, rockIdx, depositMu) {
  const m = engine.m25;
  if (!m || !m.rockMassMu) return { ok: false, reason: 'no_ledger' };
  // E65: Reject active Core zones (dist < 0.14) and deep ocean (h < -0.02)
  const anchors = engine.bivouacs || [];
  for (let b = 0; b < anchors.length; b++) {
    if (Math.hypot(wx - anchors[b].x, wy - anchors[b].y) < 0.14) {
      return { ok: false, reason: 'core_excluded' };
    }
  }
  const c = worldToFlowCell(wx, wy);
  if (m.coop && c === m.coop.spireCell) return { ok: false, reason: 'spire_excluded' };
  const fx = c % M25_FLOW_W, fy = (c / M25_FLOW_W) | 0;
  const gIdx = Math.min(191, fy * 4 + 2) * 256 + Math.min(255, fx * 4 + 2);
  const h0 = engine._geoGrid ? engine._geoGrid[gIdx] : 0.1;
  if (h0 < M25_SEA_LEVEL) return { ok: false, reason: 'ocean_excluded' };

  // P6: Debit strictly from one unclaimed orbital rock (0 minted mass)
  const rOff = (rockIdx & 7) * 3;
  const avail = m.rockMassMu[rOff + 1] + m.rockMassMu[rOff + 2];
  if (avail <= 0) return { ok: false, reason: 'empty_rock' };
  const take = Math.min(avail, Math.max(0, depositMu | 0));
  const takeNvn = Math.min(m.rockMassMu[rOff + 2], take);
  const takeExo = Math.min(m.rockMassMu[rOff + 1], take - takeNvn);
  m.rockMassMu[rOff + 2] -= takeNvn;
  m.rockMassMu[rOff + 1] -= takeExo;
  const floorH = Math.max(h0 - 0.12, M25_QUARRY_FLOOR_MIN);
  if (engine._geoGrid) engine._geoGrid[gIdx] = floorH;
  if (m.coop) {
    m.coop.bolideCount++;
    m.coop.lastBolideCell = c;
    m.coop.lastBolideTick = m.tick | 0;
  }
  return { ok: true, cell: c, floorH, depositedMu: takeNvn + takeExo };
}

export function advancePrecursorSpireDecode(coop, faction, deltaProgress) {
  if (!coop || coop.spireRelicGranted) return { decoded: false, progress: coop?.spireProgress || 0 };
  coop.spireProgress = Math.min(1000, coop.spireProgress + Math.max(0, deltaProgress | 0));
  if (coop.spireProgress >= 1000) {
    coop.spireDecodedBy = faction & 15;
    coop.spireRelicGranted = true;
    return { decoded: true, winner: coop.spireDecodedBy, progress: 1000 };
  }
  return { decoded: false, progress: coop.spireProgress };
}

// --- R71: Stigmergic Inter-Hive Ecology & R90: Geo-Engineering ---
export function updateTruceFrontier(coop, rivalFac, hostileAct, peacefulWindows) {
  const f = rivalFac & 15;
  if (hostileAct) {
    coop.truceActive[f] = 0;
    coop.truceHostileLock[f] = 2; // E67: 2-window hostility lock
    return false;
  }
  if (coop.truceHostileLock[f] > 0) return false;
  if (peacefulWindows >= 1) {
    coop.truceActive[f] = 1;
    return true;
  }
  return coop.truceActive[f] === 1;
}

export function triggerRiftSeismicQuake(engine, riftIdx, windowNum, targetCell, isCoreCell) {
  const m = engine.m25;
  const coop = m?.coop;
  if (!coop || isCoreCell) return { ok: false, reason: 'core_protected' }; // E91
  const ri = riftIdx & 63;
  // P5: <= 1 quake per rift per window
  if (coop.riftQuakeWindow[ri] === windowNum) return { ok: false, reason: 'window_cap' };
  coop.riftQuakeWindow[ri] = windowNum;
  // Debit finite thermalMu
  const energyMu = Math.min(m.thermalMu[ri], 250);
  m.thermalMu[ri] -= energyMu;
  return { ok: true, radiusCells: 2, energyMu, floorClamp: M25_QUARRY_FLOOR_MIN };
}

export function attemptStormSteering(coop, stormIdx, curTick, targetCoreDist, pinnedSec) {
  const si = stormIdx & 15;
  // E92: 1-window refractory cooldown & reject permanent Core pinning (> 30 s within 0.15)
  if (curTick < coop.stormSteerRefractUntil[si]) return { ok: false, reason: 'refractory' };
  if (targetCoreDist < 0.15 && pinnedSec > 30) return { ok: false, reason: 'core_pin_blocked' };
  coop.stormSteerRefractUntil[si] = curTick + 900; // 1-window refractory
  return { ok: true, refractoryUntil: coop.stormSteerRefractUntil[si] };
}
