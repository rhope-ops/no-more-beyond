// Phase A.5 (M2.5) Wave A5.3c: R55 Living Probe Chains + Orbital Trophallaxis + Pilobolus Whip-Sling
// Edge cases: E38 (anchor conquered -> break at k=0), E39 (break cancels Whip-Sling without consuming CD),
// E40 (plasmid preserved on carrier while transfer blocked in CHAIN).
// Zero circular imports (imports only ./m25.js); zero hot-loop GC allocations.

import { M25_FLOW_CELLS } from './m25.js';

export const CHAIN_MAX_SLOTS = 16;          // Global chain instances (<= 2 per faction)
export const CHAIN_MAX_PER_FAC = 2;
export const CHAIN_MAX_LINKS = 192;         // <= 192 links/chain
export const CHAIN_MAX_GLOBAL_PROBES = 768; // <= 768 CHAIN probes globally
export const CHAIN_RETRACT_SEC = 2.0;       // < k retract duration -> FREE
export const CHAIN_SLING_MIN_LINKS = 96;    // 112 with S10 Sporangiophore
export const CHAIN_SLING_CHARGE_SEC = 3.0;
export const CHAIN_SLING_CD_SEC = 60.0;     // 45 with S10 Sporangiophore
export const CHAIN_SLING_MAX_LAUNCH = 12;   // +4 with S10; <= 16 pre-dormant Endospores for Myxococcus
export const CHAIN_V_MAX = 0.35;
export const CHAIN_V_ESC = 0.30;

export const BIT_AIRBORNE = 0x00800000;
export const BIT_CHAIN = 0x08000000;

export function initM25ChainsState(maxFactions = 16) {
  return {
    // Chain records (CHAIN_MAX_SLOTS = 16)
    active: new Uint8Array(CHAIN_MAX_SLOTS),
    faction: new Uint8Array(CHAIN_MAX_SLOTS),
    rockIdx: new Int8Array(CHAIN_MAX_SLOTS).fill(-1),
    anchorBivIdx: new Int16Array(CHAIN_MAX_SLOTS).fill(-1),
    anchorConquered: new Uint8Array(CHAIN_MAX_SLOTS),
    anchorX: new Float32Array(CHAIN_MAX_SLOTS),
    anchorY: new Float32Array(CHAIN_MAX_SLOTS),
    dirX: new Float32Array(CHAIN_MAX_SLOTS),
    dirY: new Float32Array(CHAIN_MAX_SLOTS),
    linkCount: new Uint16Array(CHAIN_MAX_SLOTS),
    linkLen: new Float32Array(CHAIN_MAX_SLOTS).fill(0.0022),
    omega: new Float32Array(CHAIN_MAX_SLOTS).fill(1.4),
    phase: new Float32Array(CHAIN_MAX_SLOTS),
    slingCharging: new Uint8Array(CHAIN_MAX_SLOTS),
    slingChargeT: new Float32Array(CHAIN_MAX_SLOTS),
    slingCd: new Float32Array(CHAIN_MAX_SLOTS),
    packetLink: new Int16Array(CHAIN_MAX_SLOTS).fill(-1),
    packetMassMu: new Int32Array(CHAIN_MAX_SLOTS),
    packetTier: new Uint8Array(CHAIN_MAX_SLOTS),
    facChainCount: new Uint8Array(maxFactions),
    totalChainProbes: 0,
    // Link table (16 * 192 = 3072)
    linkProbes: new Int32Array(CHAIN_MAX_SLOTS * CHAIN_MAX_LINKS).fill(-1),
    // Retracting pool (768)
    retCount: 0,
    retProbe: new Int32Array(CHAIN_MAX_GLOBAL_PROBES),
    retT: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    retAx: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    retAy: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    // Ballistic pool (768)
    balCount: 0,
    balProbe: new Int32Array(CHAIN_MAX_GLOBAL_PROBES),
    balVx: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    balVy: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    balAlt: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    balTtl: new Float32Array(CHAIN_MAX_GLOBAL_PROBES),
    balFac: new Uint8Array(CHAIN_MAX_GLOBAL_PROBES),
    balMassMu: new Int32Array(CHAIN_MAX_GLOBAL_PROBES),
    // Conservation & telemetry counters
    totalDebitedMu: 0,
    totalCreditedMu: 0,
    totalRefundedMu: 0,
    creditedByFacMu: new Int32Array(maxFactions),
    lastLaunchEvent: null
  };
}

function getChainMods(engine, faction) {
  const mods = engine?.m25?.mods;
  const isPlayer = (faction & 15) === 0;
  const species = isPlayer ? (engine?.config?.playerSpecies || engine?.playerSpecies?.id || engine?.playerSpecies || '') : '';
  const isMyxococcus = species === 'myxococcus';
  return {
    minLinks: (isPlayer && mods && mods.minChainLinks) ? mods.minChainLinks : CHAIN_SLING_MIN_LINKS,
    slingCd: (isPlayer && mods && mods.slingCdSec) ? mods.slingCdSec : CHAIN_SLING_CD_SEC,
    slingCountAdd: (isPlayer && mods && mods.slingCountAdd) ? mods.slingCountAdd : 0,
    retractBothHalves: Boolean(isPlayer && mods && mods.retractBothHalves),
    isMyxococcus
  };
}

function findNearestOwnedBivouac(engine, faction, fallbackX, fallbackY) {
  const f = faction & 15;
  if (f === 0 && Array.isArray(engine?.bivouacs) && engine.bivouacs.length > 0) {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < engine.bivouacs.length; i++) {
      const bv = engine.bivouacs[i];
      if (!bv || (bv.hp !== undefined && bv.hp <= 0)) continue;
      const dx = (bv.x || 0) - fallbackX;
      const dy = (bv.y || 0) - fallbackY;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = bv; }
    }
    if (best) return { x: best.x, y: best.y };
  }
  return { x: fallbackX, y: fallbackY };
}

function creditFactionStock(engine, chains, faction, massMu, tierIdx) {
  if (massMu <= 0) return;
  const f = faction & 15;
  chains.totalCreditedMu += massMu;
  chains.creditedByFacMu[f] += massMu;
  if (f === 0 && engine?.resources) {
    const units = massMu / 1000;
    if (tierIdx === 2) engine.resources.nevenite = (engine.resources.nevenite || 0) + units;
    else if (tierIdx === 1) engine.resources.exotic = (engine.resources.exotic || 0) + units;
    else engine.resources.rare = (engine.resources.rare || 0) + units;
  }
}

export function createLivingChain(engine, faction, anchorX, anchorY, rockIdx = -1, dirX = 0, dirY = 1, anchorBivIdx = -1) {
  const chains = engine?.m25?.chains;
  if (!chains) return -1;
  if (!Number.isInteger(faction) || faction < 0 || faction >= chains.facChainCount.length) return -1;
  if (!Number.isFinite(anchorX) || !Number.isFinite(anchorY)) return -1;
  const f = faction;
  if (chains.facChainCount[f] >= CHAIN_MAX_PER_FAC) return -1;

  let slot = -1;
  for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
    if (chains.active[c] === 0) {
      slot = c;
      break;
    }
  }
  if (slot === -1) return -1;

  const dxIn = Number.isFinite(dirX) ? dirX : 0;
  const dyIn = Number.isFinite(dirY) ? dirY : 1;
  const mag = Math.hypot(dxIn, dyIn);
  const ux = mag > 1e-6 ? dxIn / mag : 0;
  const uy = mag > 1e-6 ? dyIn / mag : 1;

  chains.active[slot] = 1;
  chains.faction[slot] = f;
  chains.rockIdx[slot] = (Number.isInteger(rockIdx) && rockIdx >= 0 && rockIdx < 8) ? rockIdx : -1;
  chains.anchorBivIdx[slot] = Number.isInteger(anchorBivIdx) ? anchorBivIdx : -1;
  chains.anchorConquered[slot] = 0;
  chains.anchorX[slot] = anchorX;
  chains.anchorY[slot] = anchorY;
  chains.dirX[slot] = ux;
  chains.dirY[slot] = uy;
  chains.linkCount[slot] = 0;
  chains.linkLen[slot] = 0.0022;
  chains.omega[slot] = 1.4;
  chains.phase[slot] = 0;
  chains.slingCharging[slot] = 0;
  chains.slingChargeT[slot] = 0;
  chains.packetLink[slot] = -1;
  chains.packetMassMu[slot] = 0;
  chains.packetTier[slot] = 0;
  chains.facChainCount[f]++;
  return slot;
}

export function attachProbeToChain(engine, chainId, probeIdx) {
  const m = engine?.m25;
  const chains = m?.chains;
  const pool = m?.swarm64k;
  if (!chains || !pool) return false;
  if (!Number.isInteger(chainId) || chainId < 0 || chainId >= CHAIN_MAX_SLOTS || chains.active[chainId] === 0) return false;
  if (!Number.isInteger(probeIdx) || probeIdx < 0 || probeIdx >= pool.activeCount) return false;
  const curLen = chains.linkCount[chainId];
  if (curLen >= CHAIN_MAX_LINKS) return false;
  if (chains.totalChainProbes >= CHAIN_MAX_GLOBAL_PROBES) return false;
  if (pool.vboPacked[probeIdx] & BIT_CHAIN) return false; // already attached to a chain

  // Set bit 27 (CHAIN), clear bit 23 (airborne); E40: leave m25.presence.plas[probeIdx] untouched!
  pool.vboPacked[probeIdx] = ((pool.vboPacked[probeIdx] | BIT_CHAIN) & (~BIT_AIRBORNE)) >>> 0;
  const base = chainId * CHAIN_MAX_LINKS;
  chains.linkProbes[base + curLen] = probeIdx;
  chains.linkCount[chainId] = curLen + 1;
  chains.totalChainProbes++;
  return true;
}

export function markChainAnchorConquered(chains, chainId) {
  if (!chains || !Number.isInteger(chainId) || chainId < 0 || chainId >= CHAIN_MAX_SLOTS) return;
  chains.anchorConquered[chainId] = 1;
}

function pushRetracting(chains, probeIdx, ax, ay) {
  if (chains.retCount >= CHAIN_MAX_GLOBAL_PROBES) return false;
  const r = chains.retCount++;
  chains.retProbe[r] = probeIdx;
  chains.retT[r] = CHAIN_RETRACT_SEC;
  chains.retAx[r] = ax;
  chains.retAy[r] = ay;
  return true;
}

function pushBallistic(chains, pool, probeIdx, vx, vy, alt, fac, massMu = 0) {
  if (chains.balCount >= CHAIN_MAX_GLOBAL_PROBES) return false;
  // Clear bit 27 (CHAIN), set bit 23 (airborne)
  pool.vboPacked[probeIdx] = ((pool.vboPacked[probeIdx] & (~BIT_CHAIN)) | BIT_AIRBORNE) >>> 0;
  const b = chains.balCount++;
  chains.balProbe[b] = probeIdx;
  chains.balVx[b] = vx;
  chains.balVy[b] = vy;
  chains.balAlt[b] = alt > 0.005 ? alt : 0.005;
  chains.balTtl[b] = 6.0;
  chains.balFac[b] = fac & 15;
  chains.balMassMu[b] = massMu | 0;
  return true;
}

export function breakLivingChain(engine, chainId, breakK) {
  const m = engine?.m25;
  const chains = m?.chains;
  const pool = m?.swarm64k;
  if (!chains || !pool) return { broken: false, retracted: 0, ballistic: 0 };
  if (!Number.isInteger(chainId) || chainId < 0 || chainId >= CHAIN_MAX_SLOTS || chains.active[chainId] === 0) {
    return { broken: false, retracted: 0, ballistic: 0 };
  }
  if (!Number.isInteger(breakK)) {
    return { broken: false, retracted: 0, ballistic: 0 };
  }

  const f = chains.faction[chainId];
  const n = chains.linkCount[chainId];
  const base = chainId * CHAIN_MAX_LINKS;
  const k = Math.max(0, Math.min(n, breakK));
  const mods = getChainMods(engine, f);

  // E39: Cancel Whip-Sling charge immediately WITHOUT consuming slingCd
  chains.slingCharging[chainId] = 0;
  chains.slingChargeT[chainId] = 0;

  // Exact mass conservation for any in-flight Orbital Trophallaxis packet
  const pktMu = chains.packetMassMu[chainId];
  if (pktMu > 0) {
    const rIdx = chains.rockIdx[chainId];
    const pTier = chains.packetTier[chainId];
    if (chains.packetLink[chainId] > k && rIdx >= 0 && m.rockMassMu) {
      m.rockMassMu[rIdx * 3 + pTier] += pktMu;
      chains.totalRefundedMu += pktMu;
    } else {
      creditFactionStock(engine, chains, f, pktMu, pTier);
    }
    chains.packetMassMu[chainId] = 0;
    chains.packetLink[chainId] = -1;
  }

  // E38: If broken at anchor (k === 0), retract fallback target is nearest owned bivouac
  const retTarget = k === 0
    ? findNearestOwnedBivouac(engine, f, chains.anchorX[chainId], chains.anchorY[chainId])
    : { x: chains.anchorX[chainId], y: chains.anchorY[chainId] };

  const om = chains.omega[chainId];
  const lLen = chains.linkLen[chainId];
  const tx = -chains.dirY[chainId]; // tangential unit vector
  const ty = chains.dirX[chainId];

  let retracted = 0;
  let ballistic = 0;

  for (let i = 0; i < n; i++) {
    const p = chains.linkProbes[base + i];
    chains.linkProbes[base + i] = -1;
    if (p < 0 || p >= pool.activeCount || !(pool.vboPacked[p] & BIT_CHAIN)) continue;

    if (i < k) {
      // Lower half (< k): retract over 2 s -> FREE
      if (pushRetracting(chains, p, retTarget.x, retTarget.y)) {
        retracted++;
      } else {
        pool.vboPacked[p] = (pool.vboPacked[p] & (~BIT_CHAIN)) >>> 0;
      }
    } else {
      // Upper half (> k, or k=0 anchor conquest): retract with S11 Tensile Lattice, else BALLISTIC
      if (mods.retractBothHalves) {
        if (pushRetracting(chains, p, retTarget.x, retTarget.y)) {
          retracted++;
        } else {
          pool.vboPacked[p] = (pool.vboPacked[p] & (~BIT_CHAIN)) >>> 0;
        }
      } else {
        const vMag = Math.min(CHAIN_V_MAX, om * (i + 1) * lLen);
        const alt = (i + 1) * lLen * 0.6;
        if (pushBallistic(chains, pool, p, tx * vMag, ty * vMag, alt, f, 0)) {
          ballistic++;
        } else {
          pool.vboPacked[p] = (pool.vboPacked[p] & (~BIT_CHAIN)) >>> 0;
        }
      }
    }
  }

  chains.totalChainProbes = Math.max(0, chains.totalChainProbes - n);
  chains.linkCount[chainId] = 0;
  chains.active[chainId] = 0;
  chains.anchorConquered[chainId] = 0;
  if (chains.facChainCount[f] > 0) chains.facChainCount[f]--;

  return { broken: true, retracted, ballistic };
}

export function triggerWhipSling(engine, chainId) {
  const chains = engine?.m25?.chains;
  if (!chains || !Number.isInteger(chainId) || chainId < 0 || chainId >= CHAIN_MAX_SLOTS) return false;
  if (chains.active[chainId] === 0) return false;
  if (chains.slingCharging[chainId] !== 0) return false;
  if (chains.slingCd[chainId] > 0) return false;
  const mods = getChainMods(engine, chains.faction[chainId]);
  if (chains.linkCount[chainId] < mods.minLinks) return false;
  chains.slingCharging[chainId] = 1;
  chains.slingChargeT[chainId] = 0;
  return true;
}

export function onSwarmProbeSwapped(chains, fromIdx, toIdx) {
  if (!chains || !Number.isInteger(fromIdx) || !Number.isInteger(toIdx) || fromIdx < 0 || toIdx < -1 || fromIdx === toIdx) return;
  if (toIdx === -1) {
    for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
      if (chains.active[c] === 0) continue;
      const base = c * CHAIN_MAX_LINKS;
      const n = chains.linkCount[c];
      for (let i = 0; i < n; i++) {
        if (chains.linkProbes[base + i] === fromIdx) {
          chains.linkProbes[base + i] = -1;
        }
      }
    }
    for (let r = 0; r < chains.retCount; r++) {
      if (chains.retProbe[r] === fromIdx) chains.retProbe[r] = -1;
    }
    for (let b = 0; b < chains.balCount; b++) {
      if (chains.balProbe[b] === fromIdx) chains.balProbe[b] = -1;
    }
    return;
  }
  for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
    if (chains.active[c] === 0) continue;
    const base = c * CHAIN_MAX_LINKS;
    const n = chains.linkCount[c];
    for (let i = 0; i < n; i++) {
      const cur = chains.linkProbes[base + i];
      if (cur === toIdx) chains.linkProbes[base + i] = -1;
      else if (cur === fromIdx) chains.linkProbes[base + i] = toIdx;
    }
  }
  for (let r = 0; r < chains.retCount; r++) {
    const cur = chains.retProbe[r];
    if (cur === toIdx) chains.retProbe[r] = -1;
    else if (cur === fromIdx) chains.retProbe[r] = toIdx;
  }
  for (let b = 0; b < chains.balCount; b++) {
    const cur = chains.balProbe[b];
    if (cur === toIdx) chains.balProbe[b] = -1;
    else if (cur === fromIdx) chains.balProbe[b] = toIdx;
  }
}

export function stepM25Chains(engine, dt) {
  const m = engine?.m25;
  const chains = m?.chains;
  const pool = m?.swarm64k;
  if (!chains || !pool || !Number.isFinite(dt) || dt <= 0) return;

  const vboF = pool.vboFloat;
  const vboP = pool.vboPacked;
  const reducedMotion = Boolean(engine?.config?.reducedMotion);

  // Step A: Prefix-Alive Break Scan FIRST (enforces E38 & E39 on the exact same tick)
  for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
    if (chains.slingCd[c] > 0) {
      chains.slingCd[c] = Math.max(0, chains.slingCd[c] - dt);
    }
    if (chains.active[c] === 0) continue;

    // E38: Anchor conquered / destroyed -> immediate break at k = 0
    let anchorLost = chains.anchorConquered[c] === 1;
    if (!anchorLost && chains.anchorBivIdx[c] >= 0 && chains.faction[c] === 0) {
      const bv = engine.bivouacs ? engine.bivouacs[chains.anchorBivIdx[c]] : null;
      if (!bv || (bv.hp !== undefined && bv.hp <= 0)) anchorLost = true;
    }
    if (anchorLost) {
      breakLivingChain(engine, c, 0);
      continue;
    }

    const base = c * CHAIN_MAX_LINKS;
    const n = chains.linkCount[c];
    let brokenAt = -1;
    for (let i = 0; i < n; i++) {
      const p = chains.linkProbes[base + i];
      if (p < 0 || p >= pool.activeCount || !(vboP[p] & BIT_CHAIN)) {
        brokenAt = i;
        break;
      }
    }
    if (brokenAt >= 0) {
      breakLivingChain(engine, c, brokenAt);
      continue;
    }

    // Step B: Pilobolus Whip-Sling Charge & Release
    if (chains.slingCharging[c] === 1) {
      chains.slingChargeT[c] += dt;
      if (chains.slingChargeT[c] >= CHAIN_SLING_CHARGE_SEC) {
        const f = chains.faction[c];
        const mods = getChainMods(engine, f);
        const maxN = mods.isMyxococcus ? 16 : (CHAIN_SLING_MAX_LAUNCH + mods.slingCountAdd);
        const launchN = Math.min(maxN, n);
        // Dawn terminator tangent from m25.sunVec (or chain tangent fallback)
        const sv = m.sunVec;
        let lx = sv ? -sv.z : -chains.dirY[c];
        let ly = sv ? sv.x : chains.dirX[c];
        const lm = Math.hypot(lx, ly);
        if (lm > 1e-6) { lx /= lm; ly /= lm; } else { lx = 1; ly = 0; }
        const vLaunch = Math.min(1.15 * CHAIN_V_ESC, Math.max(CHAIN_V_ESC, chains.omega[c] * n * chains.linkLen[c]));

        for (let j = 0; j < launchN; j++) {
          const linkIdx = n - 1 - j;
          const p = chains.linkProbes[base + linkIdx];
          chains.linkProbes[base + linkIdx] = -1;
          if (p >= 0 && p < pool.activeCount) {
            const alt = (linkIdx + 1) * chains.linkLen[c] * 0.8;
            if (!pushBallistic(chains, pool, p, lx * vLaunch, ly * vLaunch, alt, f, 0)) {
              vboP[p] = (vboP[p] & (~BIT_CHAIN)) >>> 0;
            }
          }
        }
        chains.linkCount[c] = n - launchN;
        chains.totalChainProbes = Math.max(0, chains.totalChainProbes - launchN);
        chains.slingCharging[c] = 0;
        chains.slingChargeT[c] = 0;
        chains.slingCd[c] = mods.slingCd;
        chains.lastLaunchEvent = {
          chainId: c,
          faction: f,
          launched: launchN,
          vLaunch,
          isMyxococcusSpores: mods.isMyxococcus,
          tick: m.tick
        };
      }
    }

    // Step C: Harmonic Sway & Orbital Trophallaxis Packet Transfer (strictly from finite rockMassMu)
    const curN = chains.linkCount[c];
    if (curN === 0) continue;
    chains.phase[c] += chains.omega[c] * dt;
    const ph = chains.phase[c];
    const ax = chains.anchorX[c];
    const ay = chains.anchorY[c];
    const dx = chains.dirX[c];
    const dy = chains.dirY[c];
    const lLen = chains.linkLen[c];
    const swayAmp = reducedMotion ? 0 : (0.03 * lLen);

    for (let i = 0; i < curN; i++) {
      const p = chains.linkProbes[base + i];
      if (p < 0 || p >= pool.activeCount) continue;
      const dist = (i + 1) * lLen;
      const sway = swayAmp * Math.sin(ph + i * 0.15);
      const px = ax + dx * dist - dy * sway;
      const py = ay + dy * dist + dx * sway;
      const alt = dist * 0.65;
      const off = p << 2;
      vboF[off] = px;
      vboF[off + 1] = py;
      vboF[off + 2] = alt;
      vboF[off + 3] = ph;
    }

    // Orbital Trophallaxis packet debit & step down chain
    const rIdx = chains.rockIdx[c];
    if (chains.packetLink[c] < 0) {
      if (rIdx >= 0 && m.rockMassMu) {
        for (let t = 0; t < 3; t++) {
          const avail = m.rockMassMu[rIdx * 3 + t];
          if (avail > 0) {
            const take = Math.min(250, avail);
            m.rockMassMu[rIdx * 3 + t] = avail - take;
            chains.totalDebitedMu += take;
            chains.packetMassMu[c] = take;
            chains.packetTier[c] = t;
            chains.packetLink[c] = curN - 1;
            break;
          }
        }
      }
    } else {
      const stepLinks = Math.max(1, Math.round(dt * 30));
      chains.packetLink[c] -= stepLinks;
      if (chains.packetLink[c] <= 0) {
        creditFactionStock(engine, chains, chains.faction[c], chains.packetMassMu[c], chains.packetTier[c]);
        chains.packetMassMu[c] = 0;
        chains.packetLink[c] = -1;
      }
    }
  }

  // Step D1: Retracting Pool (lerp to anchor over 2.0 s -> clear bit 27 FREE)
  for (let r = chains.retCount - 1; r >= 0; r--) {
    const p = chains.retProbe[r];
    if (p < 0 || p >= pool.activeCount || !(vboP[p] & BIT_CHAIN)) {
      const last = --chains.retCount;
      if (r !== last) {
        chains.retProbe[r] = chains.retProbe[last];
        chains.retT[r] = chains.retT[last];
        chains.retAx[r] = chains.retAx[last];
        chains.retAy[r] = chains.retAy[last];
      }
      continue;
    }
    const rem = chains.retT[r] - dt;
    const off = p << 2;
    const frac = Math.min(1, dt / Math.max(0.05, chains.retT[r]));
    vboF[off] += (chains.retAx[r] - vboF[off]) * frac;
    vboF[off + 1] += (chains.retAy[r] - vboF[off + 1]) * frac;
    vboF[off + 2] = Math.max(0, vboF[off + 2] * (1 - frac));
    if (rem <= 0) {
      // Transition cleanly back to FREE
      vboP[p] = (vboP[p] & (~BIT_CHAIN)) >>> 0;
      vboF[off + 2] = 0;
      vboF[off + 3] = 0;
      const last = --chains.retCount;
      if (r !== last) {
        chains.retProbe[r] = chains.retProbe[last];
        chains.retT[r] = chains.retT[last];
        chains.retAx[r] = chains.retAx[last];
        chains.retAy[r] = chains.retAy[last];
      }
    } else {
      chains.retT[r] = rem;
    }
  }

  // Step D2: Ballistic Pool (advance + gravity decay -> recover FREE on landing)
  for (let b = chains.balCount - 1; b >= 0; b--) {
    const p = chains.balProbe[b];
    if (p < 0 || p >= pool.activeCount || !(vboP[p] & BIT_AIRBORNE)) {
      if (chains.balMassMu[b] > 0) {
        creditFactionStock(engine, chains, chains.balFac[b], chains.balMassMu[b], 0);
      }
      const last = --chains.balCount;
      if (b !== last) {
        chains.balProbe[b] = chains.balProbe[last];
        chains.balVx[b] = chains.balVx[last];
        chains.balVy[b] = chains.balVy[last];
        chains.balAlt[b] = chains.balAlt[last];
        chains.balTtl[b] = chains.balTtl[last];
        chains.balFac[b] = chains.balFac[last];
        chains.balMassMu[b] = chains.balMassMu[last];
      }
      continue;
    }
    const off = p << 2;
    let px = vboF[off] + chains.balVx[b] * dt;
    let py = vboF[off + 1] + chains.balVy[b] * dt;
    if (px > 1.0) px -= 2.0;
    else if (px < -1.0) px += 2.0;
    if (py > 0.84) py = 0.84;
    else if (py < -0.84) py = -0.84;
    const nextAlt = chains.balAlt[b] - 0.045 * dt;
    const nextTtl = chains.balTtl[b] - dt;
    vboF[off] = px;
    vboF[off + 1] = py;
    vboF[off + 2] = nextAlt > 0 ? nextAlt : 0;

    if (nextAlt <= 0 || nextTtl <= 0) {
      // Landed -> clear airborne bit 23 -> FREE
      vboP[p] = (vboP[p] & (~BIT_AIRBORNE)) >>> 0;
      vboF[off + 2] = 0;
      vboF[off + 3] = 0;
      if (chains.balMassMu[b] > 0) {
        creditFactionStock(engine, chains, chains.balFac[b], chains.balMassMu[b], 0);
      }
      const last = --chains.balCount;
      if (b !== last) {
        chains.balProbe[b] = chains.balProbe[last];
        chains.balVx[b] = chains.balVx[last];
        chains.balVy[b] = chains.balVy[last];
        chains.balAlt[b] = chains.balAlt[last];
        chains.balTtl[b] = chains.balTtl[last];
        chains.balFac[b] = chains.balFac[last];
        chains.balMassMu[b] = chains.balMassMu[last];
      }
    } else {
      chains.balAlt[b] = nextAlt;
      chains.balTtl[b] = nextTtl;
    }
  }
}

export function countOrphanChainProbes(engine) {
  const m = engine?.m25;
  const chains = m?.chains;
  const pool = m?.swarm64k;
  if (!chains || !pool) return 0;
  // Count probes with BIT_CHAIN set that are NOT in any active chain or retracting pool
  let flagged = 0;
  for (let i = 0; i < pool.activeCount; i++) {
    if (pool.vboPacked[i] & BIT_CHAIN) flagged++;
  }
  let tracked = chains.retCount;
  for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
    if (chains.active[c]) tracked += chains.linkCount[c];
  }
  return Math.max(0, flagged - tracked);
}
