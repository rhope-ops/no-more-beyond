import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ROLE_IMPROVISATION,
  ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  CARGO_ENERGY, CARGO_SALVAGE
} from './state.js';
import { _simGeoDist2 } from './grid.js';
import { m25OnTrophallaxis } from './m25_engines.js';
import { softCap } from './economy.js';
import { addDeposit, FLAG_WRECK } from './m4.js';

// R24: Deterministic 257-entry lookup table for Q^1.8 over Q in [0, 8.0] (step 1/32).
// Precomputed once at module load so hot loops never invoke Math.pow (zero cross-engine drift).
const LUT_POW18_MAX_Q = 8.0;
const LUT_POW18_STEPS = 256;
const LUT_POW18_SCALE = LUT_POW18_STEPS / LUT_POW18_MAX_Q; // 32
const LUT_POW18 = new Float32Array(LUT_POW18_STEPS + 1);
for (let i = 0; i <= LUT_POW18_STEPS; i++) {
  LUT_POW18[i] = Math.pow(i / LUT_POW18_SCALE, 1.8);
}
const _ARTERY_BEST_IDX = new Int32Array(8);
const _ARTERY_BEST_D2 = new Float32Array(8);

export function lutPow18(q) {
  if (!(q > 0)) return 0;
  if (q >= LUT_POW18_MAX_Q) return LUT_POW18[LUT_POW18_STEPS];
  const f = q * LUT_POW18_SCALE;
  const lo = f | 0;
  const frac = f - lo;
  return LUT_POW18[lo] + (LUT_POW18[lo + 1] - LUT_POW18[lo]) * frac;
}

export const swarmMethods = {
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
  },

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
  },

  getPingCooldown() {
    return Math.max(0, this.pingCooldown || 0);
  },

  placePriorityPing(x, y, tierIdx = 2, bypassCooldown = false) {
    if (this.phase !== 'accumulation') return null;
    if (!bypassCooldown && this.pingCooldown > 0.01) return null;

    const clampedTier = Math.max(0, Math.min(2, Math.round(tierIdx)));
    const spec = GAME.delegation.tiers[clampedTier];

    // R23: Breaking a Probe Mill / Closed Loop with a Low-Delegation Ping rewards Schema XP
    let brokeAnyMill = false;
    const sw = this.m2 && this.m2.swarm;
    if (sw && spec.delegation <= 0.5) {
      for (let m = 0; m < sw.millPoolSize; m++) {
        if (sw.millActive[m] && sw.millLureOwner[m] === -1 && sw.millFaction[m] === 0) {
          if (_simGeoDist2(sw.millCx[m], sw.millCy[m], x, y) < 0.0256) {
            this._dissolveMillSlot(m);
            this.schemaXp += GAME.swarm.millBreakXp;
            this.fxRipples.push({ x, y, r: 0.004, maxR: 0.045, color: '#58b8a8', ttl: 1.0, maxTtl: 1.0 });
            this.logEvent(`Closed loop broken by Delegation — +${GAME.swarm.millBreakXp} Archival XP`, x, y);
            brokeAnyMill = true;
          }
        }
      }
    }
    if (!brokeAnyMill && this.antMill) {
      if (_simGeoDist2(this.antMill.x, this.antMill.y, x, y) < 0.0256) {
        this.antMill = null;
        this.schemaXp += GAME.swarm.millBreakXp;
        this.fxRipples.push({ x, y, r: 0.004, maxR: 0.045, color: '#58b8a8', ttl: 1.0, maxTtl: 1.0 });
        this.logEvent(`Closed loop broken by Delegation — +${GAME.swarm.millBreakXp} Archival XP`, x, y);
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
  },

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
  },

  // Backward-compatible wrapper (maps deltaDelegation to LOW/MEDIUM/HIGH tier)
  placePing(x, y, deltaDelegation = -0.25) {
    const tierIdx = deltaDelegation <= -0.4 ? 2 : (deltaDelegation <= -0.15 ? 1 : 0);
    return this.placePriorityPing(x, y, tierIdx, true);
  },

  removePingAt(x, y) {
    const idx = this.pings.findIndex(p => _simGeoDist2(p.x, p.y, x, y) < 0.0196);
    if (idx >= 0) {
      this.pings.splice(idx, 1);
      return true;
    }
    return false;
  },

  // =========================================================================
  // WAVE A5: EMERGENT SWARM SYSTEMS (R23, R24, R25, R26)
  // =========================================================================

  // --- Shared R23/R25 Pool Precedence: sink ball (3) > lure (2) > mill (1) > none (0) ---
  _swarmPoolPriority(sw, id) {
    if (id === 255) return 0;
    if ((id & 128) !== 0) {
      const s = id & 7;
      return (s < sw.sinkPoolSize && sw.sinkActive[s]) ? 3 : 0;
    }
    if (id < sw.millPoolSize && sw.millActive[id]) {
      return sw.millLureOwner[id] >= 0 ? 2 : 1;
    }
    return 0;
  },

  _releaseSwarmPool(probeIdx) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return;
    const cur = sw.millId[probeIdx];
    if (cur === 255) return;
    if ((cur & 128) !== 0) {
      const s = cur & 7;
      if (s < sw.sinkPoolSize && sw.sinkCount[s] > 0) sw.sinkCount[s]--;
    } else if (cur < sw.millPoolSize) {
      if (sw.millCount[cur] > 0) sw.millCount[cur]--;
      if (sw.millLureOwner[cur] === -1) {
        const mf = sw.millFaction[cur];
        if (mf < 32 && sw.millFactionCounts[mf] > 0) sw.millFactionCounts[mf]--;
      }
    }
    sw.millId[probeIdx] = 255;
    this._goalF[probeIdx] = 0;
  },

  _assignSwarmPool(probeIdx, newId) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || !this.alive[probeIdx]) return false;
    const curId = sw.millId[probeIdx];
    if (curId === newId) return true;
    const curPrio = this._swarmPoolPriority(sw, curId);
    const newPrio = this._swarmPoolPriority(sw, newId);
    if (newPrio <= curPrio) return false;
    if (curId !== 255) this._releaseSwarmPool(probeIdx);
    sw.millId[probeIdx] = newId;
    if ((newId & 128) !== 0) {
      const s = newId & 7;
      sw.sinkCount[s]++;
    } else if (newId < sw.millPoolSize) {
      sw.millCount[newId]++;
      if (sw.millLureOwner[newId] === -1) {
        const mf = sw.millFaction[newId];
        if (mf < 32) sw.millFactionCounts[mf]++;
      }
    }
    this._goalF[probeIdx] = 0;
    return true;
  },

  _syncAntMillMirror() {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return;
    for (let m = 0; m < sw.millPoolSize; m++) {
      if (sw.millActive[m] && sw.millLureOwner[m] === -1 && sw.millFaction[m] === 0) {
        if (!this.antMill) {
          this.antMill = { x: sw.millCx[m], y: sw.millCy[m], r: sw.millR[m], ttl: sw.millTtl[m], _fromPool: true };
        } else {
          this.antMill.x = sw.millCx[m];
          this.antMill.y = sw.millCy[m];
          this.antMill.r = sw.millR[m];
          this.antMill.ttl = sw.millTtl[m];
          this.antMill._fromPool = true;
        }
        return;
      }
    }
    this.antMill = null;
  },

  _dissolveMillSlot(m) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || m < 0 || m >= sw.millPoolSize) return;
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    const millId = sw.millId;
    for (let p = 0; p < hw; p++) {
      if (millId[p] === m) {
        millId[p] = 255;
        this._goalF[p] = 0;
      }
    }
    if (sw.millLureOwner[m] === -1) {
      const mf = sw.millFaction[m];
      if (mf < 32) {
        sw.millFactionCounts[mf] = sw.millFactionCounts[mf] > sw.millCount[m]
          ? (sw.millFactionCounts[mf] - sw.millCount[m])
          : 0;
      }
    }
    if (sw.millActive[m] && sw.activeMillSlots > 0) sw.activeMillSlots--;
    sw.millActive[m] = 0;
    sw.millCount[m] = 0;
    sw.millTtl[m] = 0;
    sw.millLureOwner[m] = -1;
    this._syncAntMillMirror();
  },

  _dissolveSinkSlot(s) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || s < 0 || s >= sw.sinkPoolSize) return;
    const poolCode = 128 + s;
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    const millId = sw.millId;
    for (let p = 0; p < hw; p++) {
      if (millId[p] === poolCode) {
        millId[p] = 255;
        this._goalF[p] = 0;
      }
    }
    if (sw.sinkActive[s] && sw.activeSinkSlots > 0) sw.activeSinkSlots--;
    sw.sinkActive[s] = 0;
    sw.sinkTargetId[s] = -1;
    sw.sinkCount[s] = 0;
    sw.sinkHeat[s] = 0;
    sw.sinkTtl[s] = 0;
  },

  // --- R23: Probe Mills & Vortex Lures ---
  _localDelegationAt(x, y) {
    const pings = this.pings;
    if (!pings || pings.length === 0) return 0.85;
    let minDel = 0.85;
    for (let k = 0; k < pings.length; k++) {
      const p = pings[k];
      const r = this.getPingPullRadius(p);
      if (_simGeoDist2(x, y, p.x, p.y) <= r * r) {
        if (p.delegation < minDel) minDel = p.delegation;
      }
    }
    return minDel;
  },

  _isNearChokeOrSmelter(x, y) {
    if (this._geoChoke && this._geoChoke[this._geoIndex(x, y)] === 1) return true;
    const caches = this.caches;
    if (caches) {
      for (let c = 0; c < caches.length; c++) {
        const dx = x - caches[c].x, dy = y - caches[c].y;
        if (dx * dx + dy * dy < 0.0016) return true;
      }
    }
    if (this.bivouacs && this.bivouacs.length > 0) {
      for (let b = 0; b < this.bivouacs.length; b++) {
        const dx = x - this.bivouacs[b].x, dy = y - this.bivouacs[b].y;
        if (dx * dx + dy * dy < 0.0016) return true;
      }
    }
    return false;
  },

  spawnProbeMill(cx, cy, faction = 0, r = 0.022) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return -1;
    let activeNatural = 0;
    let freeSlot = -1;
    for (let m = 0; m < sw.millPoolSize; m++) {
      if (sw.millActive[m]) {
        if (sw.millLureOwner[m] === -1) activeNatural++;
      } else if (freeSlot < 0) {
        freeSlot = m;
      }
    }
    if (activeNatural >= GAME.swarm.millMaxActive || freeSlot < 0) return -1;
    sw.millActive[freeSlot] = 1;
    sw.activeMillSlots++;
    sw.millCx[freeSlot] = cx;
    sw.millCy[freeSlot] = cy;
    sw.millR[freeSlot] = r;
    sw.millOmega[freeSlot] = (freeSlot & 1) ? 0.9 : -0.9;
    sw.millCount[freeSlot] = 0;
    sw.millTtl[freeSlot] = GAME.swarm.millTtlSec;
    sw.millFaction[freeSlot] = faction;
    sw.millLureOwner[freeSlot] = -1;
    if (faction === 0) {
      this._syncAntMillMirror();
      this.logEvent('PROBE MILL DEATH SPIRAL DETECTED · DROP LOW-DELEGATION PING TO BREAK', cx, cy);
    }
    this._captureMillMembers(freeSlot);
    return freeSlot;
  },

  _captureMillMembers(m) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || !sw.millActive[m] || sw.millLureOwner[m] !== -1) return;
    const fac = sw.millFaction[m];
    const facTotal = fac === 0 ? this.playerProbeCount : (fac < 32 ? this._factionCounts[fac] : 0);
    const facCap = Math.floor(facTotal * GAME.swarm.millFactionCapFrac);
    if (facCap <= 0 || sw.millFactionCounts[fac] >= facCap) return;
    const cx = sw.millCx[m], cy = sw.millCy[m];
    const damped = this._isNearChokeOrSmelter(cx, cy);
    const capR = sw.millR[m] * (damped ? 0.90 : 1.50);
    const capR2 = capR * capR;
    const gW = this._gridW, gH = this._gridH;
    const cgx = Math.max(0, Math.min(gW - 1, ((cx + 1.0) * 0.5 * gW) | 0));
    const cgy = Math.max(0, Math.min(gH - 1, ((cy + 0.85) / 1.70 * gH) | 0));
    for (let oy = -1; oy <= 1 && sw.millFactionCounts[fac] < facCap; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      for (let ox = -1; ox <= 1 && sw.millFactionCounts[fac] < facCap; ox++) {
        const nx = ((cgx + ox) % gW + gW) % gW;
        let p = this._gridHead[ny * gW + nx];
        while (p !== -1 && sw.millFactionCounts[fac] < facCap) {
          if (this.alive[p] && this.faction[p] === fac && !this.isAerial[p] && this.repChannel[p] === 0 && sw.millId[p] === 255) {
            const dx = this.px[p] - cx, dy = this.py[p] - cy;
            if (dx * dx + dy * dy <= capR2) {
              this._assignSwarmPool(p, m);
            }
          }
          p = this._gridNext[p];
        }
      }
    }
  },

  castVortexLure(x, y, ownerFac = 0, bypassUnlock = false) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return -1;
    if (ownerFac === 0 && !bypassUnlock && !this.mods.vortexLure) return -1;
    if (ownerFac === 0 && !bypassUnlock && sw.lureCooldown > 0.01) return -1;
    let slot = -1;
    let oldestNat = -1, oldestTtl = 1e9;
    for (let m = 0; m < sw.millPoolSize; m++) {
      if (!sw.millActive[m]) { slot = m; break; }
      if (sw.millLureOwner[m] === -1 && sw.millTtl[m] < oldestTtl) {
        oldestTtl = sw.millTtl[m];
        oldestNat = m;
      }
    }
    if (slot < 0) {
      if (oldestNat < 0) return -1;
      this._dissolveMillSlot(oldestNat);
      slot = oldestNat;
    }
    const lureR = GAME.swarm.lureRadius;
    sw.millActive[slot] = 1;
    sw.activeMillSlots++;
    sw.millCx[slot] = x;
    sw.millCy[slot] = y;
    sw.millR[slot] = lureR;
    sw.millOmega[slot] = 2.2;
    sw.millCount[slot] = 0;
    sw.millTtl[slot] = GAME.swarm.lureDurationSec;
    sw.millFaction[slot] = ownerFac;
    sw.millLureOwner[slot] = ownerFac;
    if (ownerFac === 0) sw.lureCooldown = GAME.swarm.lureCooldownSec;

    // Capture up to <= 24 rival probes within radius 0.12 (strict precedence: sink ball > lure > mill)
    const maxCap = GAME.swarm.lureMaxRivalProbes;
    const r2 = lureR * lureR;
    const gW = this._gridW, gH = this._gridH;
    const cgx = Math.max(0, Math.min(gW - 1, ((x + 1.0) * 0.5 * gW) | 0));
    const cgy = Math.max(0, Math.min(gH - 1, ((y + 0.85) / 1.70 * gH) | 0));
    const spanX = Math.max(2, Math.ceil(lureR * gW * 0.55));
    const spanY = Math.max(2, Math.ceil(lureR * gH * 0.65));
    for (let oy = -spanY; oy <= spanY && sw.millCount[slot] < maxCap; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      for (let ox = -spanX; ox <= spanX && sw.millCount[slot] < maxCap; ox++) {
        const nx = ((cgx + ox) % gW + gW) % gW;
        let p = this._gridHead[ny * gW + nx];
        while (p !== -1 && sw.millCount[slot] < maxCap) {
          const pf = this.faction[p];
          if (this.alive[p] && pf !== ownerFac && pf !== 255) {
            const dx = this.px[p] - x, dy = this.py[p] - y;
            if (dx * dx + dy * dy <= r2) {
              this._assignSwarmPool(p, slot);
            }
          }
          p = this._gridNext[p];
        }
      }
    }
    if (this.fxRipples) {
      this.fxRipples.push({ x, y, r: 0.008, maxR: lureR, color: '#38d9c0', ttl: 1.0, maxTtl: 1.0 });
    }
    this.logEvent(`Vortex Lure deployed — ${sw.millCount[slot]} rival probes ensnared`, x, y);
    return slot;
  },

  _tickProbeMills(dtStep) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return;

    // 1. Director break check & elite half-duration release on active lures
    const dirIds = this._directorIds;
    const dirLen = dirIds ? dirIds.length : 0;
    const dirBreakR = Math.min(0.45, (this.mods.directorRadius || GAME.synergy.directorAuraRadius || 0.18)) * 0.65;
    const dirBreakR2 = dirBreakR * dirBreakR;
    let activeNatural = 0;

    for (let m = 0; m < sw.millPoolSize; m++) {
      if (!sw.millActive[m]) continue;
      if (sw.millLureOwner[m] === -1) {
        activeNatural++;
        // Nearby player Director breaks player natural mill cleanly (+Schema XP)
        if (sw.millFaction[m] === 0 && dirLen > 0) {
          let broken = false;
          for (let d = 0; d < dirLen; d++) {
            const di = dirIds[d];
            if (!this.alive[di]) continue;
            if (_simGeoDist2(this.px[di], this.py[di], sw.millCx[m], sw.millCy[m]) < dirBreakR2) {
              this._dissolveMillSlot(m);
              this.schemaXp += GAME.swarm.millDirectorBreakXp;
              this.logEvent(`Director broke Probe Mill — +${GAME.swarm.millDirectorBreakXp} Schema XP`, sw.millCx[m], sw.millCy[m]);
              activeNatural--;
              broken = true;
              break;
            }
          }
          if (broken) continue;
        }
      } else {
        // Vortex Lure: elites (tier >= 4 or Director) get half duration (6s out of 12s)
        if (sw.millTtl[m] <= GAME.swarm.lureDurationSec - GAME.swarm.lureEliteDurationSec) {
          const hw = Math.min(this.maxProbes, this._highWaterSlot);
          for (let p = 0; p < hw; p++) {
            if (sw.millId[p] === m && (this.tier[p] >= 4 || this.cat[p] === CAT_DIRECTOR)) {
              this._releaseSwarmPool(p);
            }
          }
        }
      }
    }

    // 2. Enforce <= 6% faction cap strictly on all factions and refresh capture
    for (let f = 0; f < 32; f++) {
      if (sw.millFactionCounts[f] === 0) continue;
      const facTotal = f === 0 ? this.playerProbeCount : this._factionCounts[f];
      const facCap = Math.floor(facTotal * GAME.swarm.millFactionCapFrac);
      if (sw.millFactionCounts[f] > facCap) {
        let excess = sw.millFactionCounts[f] - facCap;
        const hw = Math.min(this.maxProbes, this._highWaterSlot);
        for (let p = hw - 1; p >= 0 && excess > 0; p--) {
          const mid = sw.millId[p];
          if (mid < sw.millPoolSize && sw.millActive[mid] && sw.millLureOwner[mid] === -1 && sw.millFaction[mid] === f) {
            this._releaseSwarmPool(p);
            excess--;
          }
        }
      }
    }
    for (let m = 0; m < sw.millPoolSize; m++) {
      if (sw.millActive[m] && sw.millLureOwner[m] === -1) {
        this._captureMillMembers(m);
      }
    }

    // 3. Seeded spawn roll every 0.5s across strided occupied cells if activeNatural < 8
    if (activeNatural < GAME.swarm.millMaxActive && this._occCount > 0) {
      const occ = this._occCells;
      const occCnt = this._occCount;
      const stride = Math.max(1, (occCnt / 16) | 0);
      const start = (this._tickSeq >> 2) % stride;
      const stormActive = this.weather.solarStormTimer > 0;
      const sp = this.playerSpecies || GAME.species[0];
      const baseRoll = 0.004 * this.config.volatility * (sp.id === 'crematogaster' ? 1.8 : 1.0) * (stormActive ? 1.6 : 1.0);

      for (let k = start; k < occCnt && activeNatural < GAME.swarm.millMaxActive; k += stride) {
        const cell = occ[k];
        let p = this._gridHead[cell];
        let domFac = -1, domCnt = 0, anomCnt = 0;
        let sumX = 0, sumY = 0;
        let firstFac = -1, firstCnt = 0;
        while (p !== -1) {
          if (this.alive[p] && !this.isAerial[p]) {
            const pf = this.faction[p];
            if (pf < 32) {
              if (firstFac === -1) firstFac = pf;
              if (pf === firstFac) {
                firstCnt++;
                sumX += this.px[p];
                sumY += this.py[p];
              }
            }
            if (this.outcome[p] === OUT_ANOMALY || this.outcome[p] === OUT_ABERRATION || pf === 255) {
              anomCnt++;
            }
          }
          p = this._gridNext[p];
        }
        domFac = firstFac;
        domCnt = firstCnt;
        if (domFac < 0 || domCnt < GAME.swarm.millMinCellProbes) continue;
        const facTotal = domFac === 0 ? this.playerProbeCount : this._factionCounts[domFac];
        const facCap = Math.floor(facTotal * GAME.swarm.millFactionCapFrac);
        if (facCap < 2 || sw.millFactionCounts[domFac] >= facCap) continue;

        const cx = sumX / domCnt;
        const cy = sumY / domCnt;
        const localDel = domFac === 0 ? this._localDelegationAt(cx, cy) : 0.85;
        if (!(((localDel > GAME.swarm.millDelegationThresh || stormActive) && facTotal >= 120) || anomCnt >= 2)) continue;

        // Avoid stacking two mills on top of each other
        let overlap = false;
        for (let m = 0; m < sw.millPoolSize; m++) {
          if (sw.millActive[m] && _simGeoDist2(sw.millCx[m], sw.millCy[m], cx, cy) < 0.0025) {
            overlap = true;
            break;
          }
        }
        if (overlap) continue;

        if (this._geoGrid && (!this._isDryLandPos(cx, cy, 0.0, 0.42)
          || !this._isDryLandPos(cx + 0.024, cy, -0.02, 0.44)
          || !this._isDryLandPos(cx - 0.024, cy, -0.02, 0.44)
          || !this._isDryLandPos(cx, cy + 0.018, -0.02, 0.44)
          || !this._isDryLandPos(cx, cy - 0.018, -0.02, 0.44))) continue;
        if (sw.rng() < baseRoll * dtStep) {
          if (this.spawnProbeMill(cx, cy, domFac, 0.022) >= 0) {
            activeNatural++;
          }
        }
      }
    }

    this._syncAntMillMirror();
  },

  // --- R24: Physarum polycephalum Self-Pruning Arterial Networks ---
  _findArteryEdge(u, v) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || u < 0 || u >= sw.anCount) return -1;
    let e = sw.anAdjHead[u];
    while (e !== -1) {
      const a = sw.aeA[e], b = sw.aeB[e];
      const other = a === u ? b : a;
      if (other === v) return e;
      e = a === u ? sw.aeAdjNextA[e] : sw.aeAdjNextB[e];
    }
    return -1;
  },

  _enqueueArteryBfs(u) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || u >= sw.anCount || sw.bfsInQueue[u]) return;
    sw.bfsInQueue[u] = 1;
    sw.bfsQueue[sw.bfsTail] = u;
    sw.bfsTail = (sw.bfsTail + 1) & 255;
    sw.bfsDirty = true;
  },

  _rebuildArteryGraph() {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return;
    const maxN = GAME.swarm.arteryMaxNodes; // 256
    const maxE = GAME.swarm.arteryMaxEdges; // 1024
    const kNear = GAME.swarm.arteryKNearest; // 4

    // Reset graph arrays (zero-GC)
    let nCnt = 0;
    const addNode = (x, y, kind, fac) => {
      if (nCnt >= maxN) return -1;
      sw.anX[nCnt] = x;
      sw.anY[nCnt] = y;
      sw.anKind[nCnt] = kind;
      sw.anFaction[nCnt] = fac;
      sw.anNextHop[nCnt] = 65535;
      sw.anAltHop[nCnt] = 65535;
      sw.anDist[nCnt] = 1e9;
      sw.anDirty[nCnt] = 0;
      sw.anAdjHead[nCnt] = -1;
      return nCnt++;
    };

    // 0 = Core, 1 = Relay, 2 = Cache, 3 = Mineral Vein, 4 = Thermal Vent
    if (this.bivouacs) {
      for (let b = 0; b < this.bivouacs.length; b++) {
        addNode(this.bivouacs[b].x, this.bivouacs[b].y, b === 0 ? 0 : 1, 0);
      }
    }
    if (this.caches) {
      for (let c = 0; c < this.caches.length; c++) {
        addNode(this.caches[c].x, this.caches[c].y, 2, 0);
      }
    }
    const coreX = (this.bivouacs && this.bivouacs[0]) ? this.bivouacs[0].x : 0;
    const coreY = (this.bivouacs && this.bivouacs[0]) ? this.bivouacs[0].y : 0;
    if (this.nodes && nCnt < maxN - 16) {
      const candNodes = [];
      for (let n = 0; n < this.nodes.length; n++) {
        const nd = this.nodes[n];
        if (nd.amount <= 0.1) continue;
        const dx = nd.x - coreX, dy = nd.y - coreY;
        candNodes.push({ x: nd.x, y: nd.y, d2: dx * dx + dy * dy });
      }
      candNodes.sort((a, b) => a.d2 - b.d2);
      for (let k = 0; k < candNodes.length && nCnt < maxN - 16; k++) {
        addNode(candNodes[k].x, candNodes[k].y, 3, 0);
      }
    }
    if (this.vents && nCnt < maxN) {
      const candVents = [];
      for (let v = 0; v < this.vents.length; v++) {
        const vt = this.vents[v];
        const dx = vt.x - coreX, dy = vt.y - coreY;
        candVents.push({ x: vt.x, y: vt.y, d2: dx * dx + dy * dy });
      }
      candVents.sort((a, b) => a.d2 - b.d2);
      for (let k = 0; k < candVents.length && nCnt < maxN; k++) {
        addNode(candVents[k].x, candVents[k].y, 4, 0);
      }
    }

    sw.anCount = nCnt;
    sw.aeCount = 0;
    sw.bfsHead = 0;
    sw.bfsTail = 0;
    sw.bfsInQueue.fill(0);
    sw.bfsDirty = false;

    if (nCnt < 2) {
      sw.arteryGraphBuilt = true;
      sw.arteryActiveCount = 0;
      return;
    }

    // Connect each node to k=4 nearest passable neighbors (deduplicated undirected edges)
    const bestIdx = _ARTERY_BEST_IDX;
    const bestD2 = _ARTERY_BEST_D2;
    let eCnt = 0;

    for (let u = 0; u < nCnt && eCnt < maxE; u++) {
      bestIdx.fill(-1);
      bestD2.fill(1e9);
      const ux = sw.anX[u], uy = sw.anY[u];
      for (let v = 0; v < nCnt; v++) {
        if (v === u) continue;
        const dx = sw.anX[v] - ux, dy = sw.anY[v] - uy;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.25 || d2 >= bestD2[kNear - 1]) continue;
        // Insert into sorted top-k
        let pos = kNear - 1;
        while (pos > 0 && d2 < bestD2[pos - 1]) {
          bestD2[pos] = bestD2[pos - 1];
          bestIdx[pos] = bestIdx[pos - 1];
          pos--;
        }
        bestD2[pos] = d2;
        bestIdx[pos] = v;
      }

      for (let ki = 0; ki < kNear && eCnt < maxE; ki++) {
        const v = bestIdx[ki];
        if (v < 0) break;
        if (this._findArteryEdge(u, v) !== -1) continue;
        if (this._geoGrid && this._blockedMidpoints(ux, uy, sw.anX[v], sw.anY[v]) > 0) continue;
        const len = Math.sqrt(bestD2[ki]);
        sw.aeA[eCnt] = u;
        sw.aeB[eCnt] = v;
        sw.aeLen[eCnt] = len;
        sw.aeFlow[eCnt] = 0;
        sw.aeFlowAcc[eCnt] = 0;
        sw.aeD[eCnt] = 0.08;
        sw.aeState[eCnt] = 0;
        sw.aeGen[eCnt] = (sw.aeGen[eCnt] + 1) & 0xFFFF;
        sw.aeLowTimer[eCnt] = 0;
        sw.aeSeverTimer[eCnt] = 0;
        sw.aeAdjNextA[eCnt] = sw.anAdjHead[u];
        sw.anAdjHead[u] = eCnt;
        sw.aeAdjNextB[eCnt] = sw.anAdjHead[v];
        sw.anAdjHead[v] = eCnt;
        eCnt++;
      }
    }
    sw.aeCount = eCnt;

    // Initial full BFS from all home nodes (Core + Relays) to compute nextHop and altHop
    for (let u = 0; u < nCnt; u++) {
      if (sw.anKind[u] <= 1) {
        sw.anDist[u] = 0;
        sw.anNextHop[u] = u;
        sw.anAltHop[u] = 65535;
        this._enqueueArteryBfs(u);
      }
    }
    // Run initial relaxation completely (bounded <= 4 sweeps of 64 = 256 nodes)
    for (let pass = 0; pass < 8 && sw.bfsDirty; pass++) {
      this._tickArteryBfsRepair();
    }
    sw.arteryGraphBuilt = true;
    sw.arteryActiveCount = 0;
  },

  _addArteryNode(x, y, kind, fac = 0) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return -1;
    const maxN = GAME.swarm.arteryMaxNodes;
    const maxE = GAME.swarm.arteryMaxEdges;
    const kNear = GAME.swarm.arteryKNearest;
    if (sw.anCount >= maxN) return -1;
    const u = sw.anCount++;
    sw.anX[u] = x;
    sw.anY[u] = y;
    sw.anKind[u] = kind;
    sw.anFaction[u] = fac;
    sw.anNextHop[u] = kind <= 1 ? u : 65535;
    sw.anAltHop[u] = 65535;
    sw.anDist[u] = kind <= 1 ? 0 : 1e9;
    sw.anDirty[u] = 0;
    sw.anAdjHead[u] = -1;

    // Connect new node u to its k=4 nearest passable existing neighbors in O(anCount)
    const bestIdx = _ARTERY_BEST_IDX;
    const bestD2 = _ARTERY_BEST_D2;
    bestIdx.fill(-1, 0, kNear);
    bestD2.fill(1e9, 0, kNear);
    for (let v = 0; v < u; v++) {
      const dx = sw.anX[v] - x, dy = sw.anY[v] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.25 || d2 >= bestD2[kNear - 1]) continue;
      let pos = kNear - 1;
      while (pos > 0 && d2 < bestD2[pos - 1]) {
        bestD2[pos] = bestD2[pos - 1];
        bestIdx[pos] = bestIdx[pos - 1];
        pos--;
      }
      bestD2[pos] = d2;
      bestIdx[pos] = v;
    }
    for (let ki = 0; ki < kNear && sw.aeCount < maxE; ki++) {
      const v = bestIdx[ki];
      if (v < 0) break;
      if (this._geoGrid && this._blockedMidpoints(x, y, sw.anX[v], sw.anY[v]) > 0) continue;
      const e = sw.aeCount++;
      sw.aeA[e] = u;
      sw.aeB[e] = v;
      sw.aeLen[e] = Math.sqrt(bestD2[ki]);
      sw.aeFlow[e] = 0;
      sw.aeFlowAcc[e] = 0;
      sw.aeD[e] = 0.08;
      sw.aeState[e] = 0;
      sw.aeGen[e] = (sw.aeGen[e] + 1) & 0xFFFF;
      sw.aeLowTimer[e] = 0;
      sw.aeSeverTimer[e] = 0;
      sw.aeAdjNextA[e] = sw.anAdjHead[u];
      sw.anAdjHead[u] = e;
      sw.aeAdjNextB[e] = sw.anAdjHead[v];
      sw.anAdjHead[v] = e;
    }
    this._enqueueArteryBfs(u);
    return u;
  },

  _recordArteryFlow(fromX, fromY, amount) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || sw.anCount < 2 || sw.aeCount === 0 || !(amount > 0)) return -1;
    let bestU = -1, bestD2 = 0.0324; // r = 0.18
    for (let u = 0; u < sw.anCount; u++) {
      const dx = sw.anX[u] - fromX, dy = sw.anY[u] - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; bestU = u; }
    }
    if (bestU < 0) return -1;
    let cur = bestU;
    let firstEdge = -1;
    for (let hops = 0; hops < 8; hops++) {
      if (sw.anKind[cur] <= 1) break;
      const nxt = sw.anNextHop[cur];
      if (nxt === 65535 || nxt >= sw.anCount || nxt === cur) break;
      const e = this._findArteryEdge(cur, nxt);
      if (e < 0 || sw.aeState[e] === 2) break;
      sw.aeFlowAcc[e] += amount;
      if (firstEdge < 0) firstEdge = e;
      cur = nxt;
    }
    return firstEdge;
  },

  _tickPhysarumArteries(dtStep) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || sw.aeCount === 0) return;
    const cfg = GAME.swarm;
    const decay = cfg.arteryDecay;
    const actD = cfg.arteryActivateD;
    const deactD = cfg.arteryDeactivateD;
    const pruneD = cfg.arteryPruneD;
    const pruneSec = cfg.arteryPruneSec;
    const q0_18 = lutPow18(cfg.arteryQ0); // 1.0^1.8 = 1.0
    let activeCnt = 0;

    for (let e = 0; e < sw.aeCount; e++) {
      const st = sw.aeState[e];
      if (st === 2) {
        // Severed edge cooldown
        const nt = sw.aeSeverTimer[e] - dtStep;
        if (nt <= 0) {
          sw.aeSeverTimer[e] = 0;
          sw.aeState[e] = 0;
          sw.aeD[e] = 0.05;
          sw.aeGen[e] = (sw.aeGen[e] + 1) & 0xFFFF;
          this._enqueueArteryBfs(sw.aeA[e]);
          this._enqueueArteryBfs(sw.aeB[e]);
        } else {
          sw.aeSeverTimer[e] = nt;
        }
        sw.aeFlowAcc[e] = 0;
        continue;
      }

      const acc = sw.aeFlowAcc[e];
      if (st === 0 && acc === 0 && sw.aeFlow[e] === 0 && sw.aeD[e] === 0) continue;

      const Q = sw.aeFlow[e] * 0.72 + acc * 0.28;
      sw.aeFlow[e] = Q;
      sw.aeFlowAcc[e] = 0;

      const pQ = lutPow18(Q);
      let D = sw.aeD[e] + dtStep * (pQ / (q0_18 + pQ) - decay * sw.aeD[e]);
      if (D < 0) D = 0;
      else if (D > 1) D = 1;
      sw.aeD[e] = D;

      if (st === 0 && D > actD) {
        sw.aeState[e] = 1;
        sw.aeLowTimer[e] = 0;
      } else if (st === 1 && D < deactD) {
        sw.aeState[e] = 0;
      }

      if (D < pruneD) {
        sw.aeLowTimer[e] += dtStep;
        if (sw.aeLowTimer[e] >= pruneSec) {
          sw.aeD[e] = 0;
          sw.aeState[e] = 0;
          sw.aeFlow[e] = 0;
          sw.aeLowTimer[e] = pruneSec;
        }
      } else {
        sw.aeLowTimer[e] = 0;
      }

      if (sw.aeState[e] === 1) {
        sw.activeEdges[activeCnt++] = e;
        const rawSpd = this.m2.rawMods ? (this.m2.rawMods.speedBonus || 0) : 0;
        const baseS = 1 + softCap(rawSpd, 0.40);
        const boostedS = 1 + softCap(rawSpd + cfg.arterySpeedBonus * D, 0.40);
        sw.aeSpeedMul[e + 1] = Math.min(2.0, boostedS / Math.max(1e-4, baseS));
      } else {
        sw.aeSpeedMul[e + 1] = 1.0;
      }
    }
    sw.arteryActiveCount = activeCnt;
  },

  severArteryEdge(edgeIdx) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || edgeIdx < 0 || edgeIdx >= sw.aeCount) return false;
    if (sw.aeState[edgeIdx] === 2) return false;
    const wasActive = sw.aeState[edgeIdx] === 1;
    sw.aeState[edgeIdx] = 2;
    sw.aeD[edgeIdx] = 0;
    sw.aeFlow[edgeIdx] = 0;
    sw.aeFlowAcc[edgeIdx] = 0;
    sw.aeSeverTimer[edgeIdx] = GAME.swarm.arterySeverCooldownSec;
    sw.aeGen[edgeIdx] = (sw.aeGen[edgeIdx] + 1) & 0xFFFF;
    if (wasActive && sw.arteryActiveCount > 0) sw.arteryActiveCount--;

    // O(1) same-tick swap to altHop for both endpoints + enqueue dirty BFS
    const u = sw.aeA[edgeIdx], v = sw.aeB[edgeIdx];
    if (u < sw.anCount) {
      if (sw.anNextHop[u] === v) {
        sw.anNextHop[u] = sw.anAltHop[u];
        sw.anAltHop[u] = 65535;
      } else if (sw.anAltHop[u] === v) {
        sw.anAltHop[u] = 65535;
      }
      this._enqueueArteryBfs(u);
    }
    if (v < sw.anCount) {
      if (sw.anNextHop[v] === u) {
        sw.anNextHop[v] = sw.anAltHop[v];
        sw.anAltHop[v] = 65535;
      } else if (sw.anAltHop[v] === u) {
        sw.anAltHop[v] = 65535;
      }
      this._enqueueArteryBfs(v);
    }
    // E24: Immediately release mid-edge hauling probes on this severed edge (O(playerCount) only on sever)
    const lpSlots = this._livePlayerSlots;
    const lpCnt = this._livePlayerCount;
    for (let k = 0; k < lpCnt; k++) {
      const p = lpSlots[k];
      if (sw.routeEdge[p] === edgeIdx) {
        sw.routeEdge[p] = -1;
        this._goalF[p] = 0;
      }
    }
    return true;
  },

  _checkArteryCombatSever(midX, midY) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || sw.arteryActiveCount <= 0) return false;
    const r2 = 0.025 * 0.025;
    const actCnt = sw.arteryActiveCount;
    const actEdges = sw.activeEdges;
    for (let k = 0; k < actCnt; k++) {
      const e = actEdges[k];
      if (sw.aeState[e] !== 1) continue;
      const a = sw.aeA[e], b = sw.aeB[e];
      const mx = (sw.anX[a] + sw.anX[b]) * 0.5;
      const my = (sw.anY[a] + sw.anY[b]) * 0.5;
      const dx = midX - mx, dy = midY - my;
      if (dx * dx + dy * dy <= r2) {
        this.severArteryEdge(e);
        return true;
      }
    }
    return false;
  },

  _tickArteryBfsRepair() {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || !sw.bfsDirty) return 0;
    const budget = GAME.swarm.arteryBfsBudget; // 64 nodes/tick
    let processed = 0;

    while (processed < budget && sw.bfsHead !== sw.bfsTail) {
      const u = sw.bfsQueue[sw.bfsHead];
      sw.bfsHead = (sw.bfsHead + 1) & 255;
      sw.bfsInQueue[u] = 0;
      processed++;

      if (u >= sw.anCount) continue;
      if (sw.anKind[u] <= 1) {
        // Home node: propagate to adjacent non-severed neighbors
        sw.anDist[u] = 0;
        sw.anNextHop[u] = u;
        sw.anAltHop[u] = 65535;
        let e = sw.anAdjHead[u];
        while (e !== -1) {
          const a = sw.aeA[e], b = sw.aeB[e];
          const w = a === u ? b : a;
          if (sw.aeState[e] !== 2 && w < sw.anCount && sw.anKind[w] > 1) {
            const cand = sw.aeLen[e];
            if (cand + 1e-4 < sw.anDist[w] || sw.anNextHop[w] === 65535 || sw.anAltHop[w] === 65535) {
              this._enqueueArteryBfs(w);
            }
          }
          e = a === u ? sw.aeAdjNextA[e] : sw.aeAdjNextB[e];
        }
        continue;
      }

      const oldDist = sw.anDist[u];
      const oldNext = sw.anNextHop[u];
      const oldAlt = sw.anAltHop[u];

      let bestN = 65535, bestD = 1e9;
      let altN = 65535, altD = 1e9;
      let e = sw.anAdjHead[u];
      while (e !== -1) {
        const a = sw.aeA[e], b = sw.aeB[e];
        const v = a === u ? b : a;
        if (sw.aeState[e] !== 2 && v < sw.anCount && sw.anNextHop[v] !== u) {
          const d = sw.anDist[v] + sw.aeLen[e];
          if (d < bestD) {
            altD = bestD; altN = bestN;
            bestD = d; bestN = v;
          } else if (d < altD && v !== bestN) {
            altD = d; altN = v;
          }
        }
        e = a === u ? sw.aeAdjNextA[e] : sw.aeAdjNextB[e];
      }

      sw.anDist[u] = bestN !== 65535 ? bestD : 1e9;
      sw.anNextHop[u] = bestN;
      sw.anAltHop[u] = altN;

      const changed = (bestN !== oldNext || altN !== oldAlt || Math.abs(sw.anDist[u] - oldDist) > 1e-4);
      if (changed) {
        let e2 = sw.anAdjHead[u];
        while (e2 !== -1) {
          const a = sw.aeA[e2], b = sw.aeB[e2];
          const w = a === u ? b : a;
          sw.aeGen[e2] = (sw.aeGen[e2] + 1) & 0xFFFF;
          if (sw.aeState[e2] !== 2 && w < sw.anCount && sw.anKind[w] > 1) {
            if (sw.anNextHop[w] === u || sw.anAltHop[w] === u || (sw.anDist[u] + sw.aeLen[e2] + 1e-4 < sw.anDist[w])) {
              this._enqueueArteryBfs(w);
            }
          }
          e2 = a === u ? sw.aeAdjNextA[e2] : sw.aeAdjNextB[e2];
        }
      }
    }

    if (sw.bfsHead === sw.bfsTail) {
      sw.bfsDirty = false;
    }
    return processed;
  },

  // --- R25: Shimmering Defense Waves & Thermal Sink Balls ---
  _triggerShimmer(probeIdx) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || probeIdx < 0 || !this.alive[probeIdx]) return false;
    const now = this.totalTime;
    if (now - sw.shimT[probeIdx] <= GAME.swarm.shimRefractorySec) return false;
    sw.shimT[probeIdx] = now;
    if (sw.shimActiveLen < sw.shimActiveIds.length) {
      sw.shimActiveIds[sw.shimActiveLen++] = probeIdx;
    }
    if (sw.shimCellMark && this.faction[probeIdx] === 0) {
      const gW = this._gridW, gH = this._gridH;
      const mgx = Math.max(0, Math.min(gW - 1, ((this.px[probeIdx] + 1.0) * 0.5 * gW) | 0));
      const mgy = Math.max(0, Math.min(gH - 1, ((this.py[probeIdx] + 0.85) / 1.70 * gH) | 0));
      if (sw.shimMarkTag === 255) sw.shimMarkTag = (this._tickSeq % 254) + 1;
      sw.shimCellMark[mgy * gW + mgx] = sw.shimMarkTag;
    }
    sw.shimActiveCount = sw.shimActiveLen;
    return true;
  },

  _tickShimmerWaves() {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || sw.shimActiveLen <= 0) return;

    const now = this.totalTime;
    const minAge = GAME.swarm.shimMinAge;
    const maxAge = GAME.swarm.shimMaxAge;
    const refrac = GAME.swarm.shimRefractorySec;
    const evasDur = GAME.swarm.shimEvasionDurSec;
    const shimT = sw.shimT;
    const ids = sw.shimActiveIds;
    const maxIds = ids.length;
    const gW = this._gridW, gH = this._gridH;
    const gridHead = this._gridHead, gridNext = this._gridNext;
    const alive = this.alive, faction = this.faction;
    const px = this.px, py = this.py;

    // Tick-parity scan order (even tick forward, odd tick backward) prevents directional wave bias
    const forward = (this._tickSeq & 1) === 0;
    const curLen = sw.shimActiveLen;
    let newAdd = curLen;

    for (let step = 0; step < curLen; step++) {
      const idx = forward ? step : (curLen - 1 - step);
      const p = ids[idx];
      if (!alive[p]) continue;
      const age = now - shimT[p];
      if (age < minAge || age > maxAge) continue;
      const pFac = faction[p];
      if (pFac === 255) continue;

      const cgx = Math.max(0, Math.min(gW - 1, ((px[p] + 1.0) * 0.5 * gW) | 0));
      const cgy = Math.max(0, Math.min(gH - 1, ((py[p] + 0.85) / 1.70 * gH) | 0));
      let checked = 0;
      for (let oy = -1; oy <= 1 && checked < 6; oy++) {
        const ny = cgy + oy;
        if (ny < 0 || ny >= gH) continue;
        const rowOff = ny * gW;
        for (let ox = -1; ox <= 1 && checked < 6; ox++) {
          const nx = ((cgx + ox) % gW + gW) % gW;
          let q = gridHead[rowOff + nx];
          while (q !== -1 && checked < 6) {
            checked++;
            if (q !== p && alive[q] && faction[q] === pFac && (now - shimT[q]) > refrac) {
              shimT[q] = now;
              if (newAdd < maxIds) ids[newAdd++] = q;
            }
            q = gridNext[q];
          }
        }
      }
    }

    // Compact expired entries (> evasDur) in-place (zero-GC) & mark shimmering cells for O(1) raider slow lookup
    const cellMark = sw.shimCellMark;
    const tickTag = (this._tickSeq % 254) + 1;
    let write = 0;
    for (let r = 0; r < newAdd; r++) {
      const p = ids[r];
      if (alive[p] && (now - shimT[p]) <= evasDur) {
        ids[write++] = p;
        if (cellMark && faction[p] === 0) {
          const mgx = Math.max(0, Math.min(gW - 1, ((px[p] + 1.0) * 0.5 * gW) | 0));
          const mgy = Math.max(0, Math.min(gH - 1, ((py[p] + 0.85) / 1.70 * gH) | 0));
          cellMark[mgy * gW + mgx] = tickTag;
        }
      }
    }
    sw.shimMarkTag = write > 0 ? tickTag : 255;
    sw.shimActiveLen = write;
    sw.shimActiveCount = write;
  },

  tryTriggerThermalSinkBall(targetIdx) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw || targetIdx < 0 || !this.alive[targetIdx]) return -1;
    if (sw.targetSinkCd[targetIdx] > 0 || sw.targetShutdownT[targetIdx] > 0) return -1;
    if (sw.targetBaseHeat[targetIdx] <= GAME.swarm.sinkTriggerHeat) return -1;
    const tFac = this.faction[targetIdx];
    const isEligibleTarget = (tFac === 255 || this.tier[targetIdx] >= 4 || this.cat[targetIdx] === CAT_DIRECTOR);
    if (!isEligibleTarget) return -1;

    // Check if target already has an active sink ball or find free slot
    let freeSlot = -1;
    for (let s = 0; s < sw.sinkPoolSize; s++) {
      if (sw.sinkActive[s]) {
        if (sw.sinkTargetId[s] === targetIdx) return s;
      } else if (freeSlot < 0) {
        freeSlot = s;
      }
    }
    if (freeSlot < 0) return -1;

    const tx = this.px[targetIdx], ty = this.py[targetIdx];
    const r = GAME.swarm.sinkTriggerRadius;
    const r2 = r * r;
    const gW = this._gridW, gH = this._gridH;
    const cgx = Math.max(0, Math.min(gW - 1, ((tx + 1.0) * 0.5 * gW) | 0));
    const cgy = Math.max(0, Math.min(gH - 1, ((ty + 0.85) / 1.70 * gH) | 0));

    // Count hostile probes within 0.05 (cap 40 participants)
    const maxP = GAME.swarm.sinkMaxParticipants;
    const picked = [];
    let swarmFac = 0;
    for (let oy = -2; oy <= 2 && picked.length < maxP; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      for (let ox = -2; ox <= 2 && picked.length < maxP; ox++) {
        const nx = ((cgx + ox) % gW + gW) % gW;
        let p = this._gridHead[ny * gW + nx];
        while (p !== -1 && picked.length < maxP) {
          if (p !== targetIdx && this.alive[p] && this.faction[p] !== tFac && this.faction[p] !== 255) {
            const dx = this.px[p] - tx, dy = this.py[p] - ty;
            if (dx * dx + dy * dy <= r2) {
              if (picked.length === 0) swarmFac = this.faction[p];
              picked.push(p);
            }
          }
          p = this._gridNext[p];
        }
      }
    }

    if (picked.length < GAME.swarm.sinkTriggerCount) return -1;

    sw.sinkActive[freeSlot] = 1;
    sw.activeSinkSlots++;
    sw.sinkCx[freeSlot] = tx;
    sw.sinkCy[freeSlot] = ty;
    sw.sinkTargetId[freeSlot] = targetIdx;
    sw.sinkHeat[freeSlot] = sw.targetBaseHeat[targetIdx];
    sw.sinkCount[freeSlot] = 0;
    sw.sinkTtl[freeSlot] = GAME.swarm.sinkTtlSec;
    sw.sinkFaction[freeSlot] = swarmFac;

    const poolCode = 128 + freeSlot;
    for (let k = 0; k < picked.length; k++) {
      this._assignSwarmPool(picked[k], poolCode);
    }
    this.logEvent(`Thermal Sink Ball formed (${sw.sinkCount[freeSlot]} probes)`, tx, ty);
    return freeSlot;
  },

  _tickThermalSinkBalls(dt) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return;

    // 1. Update active sink balls (<= 8 slots)
    const cfg = GAME.swarm;
    if (sw.activeSinkSlots > 0) for (let s = 0; s < sw.sinkPoolSize; s++) {
      if (!sw.sinkActive[s]) continue;
      const tIdx = sw.sinkTargetId[s];
      if (
        tIdx < 0 ||
        !this.alive[tIdx] ||
        sw.targetShutdownT[tIdx] > 0 ||
        this.faction[tIdx] === sw.sinkFaction[s] ||
        !(this.faction[tIdx] === 255 || this.tier[tIdx] >= 4 || this.cat[tIdx] === CAT_DIRECTOR)
      ) {
        this._dissolveSinkSlot(s);
        continue;
      }
      sw.sinkCx[s] = this.px[tIdx];
      sw.sinkCy[s] = this.py[tIdx];

      const upgraded = Boolean(this.mods.thermalBall && sw.sinkFaction[s] === 0);
      const heatRate = cfg.sinkHeatPerProbeSec * (upgraded ? 1.35 : 1.0);
      const attrRate = cfg.sinkAttritionPerSec * (upgraded ? 0.65 : 1.0);

      // Apply participant attrition and recount live participants
      const poolCode = 128 + s;
      const hw = Math.min(this.maxProbes, this._highWaterSlot);
      let liveCount = 0;
      for (let p = 0; p < hw; p++) {
        if (sw.millId[p] === poolCode) {
          if (!this.alive[p]) {
            sw.millId[p] = 255;
          } else {
            liveCount++;
            const pMaxHp = 10 + this.tier[p] * 5 + (this.cat[p] === CAT_SOLDIER ? 10 : 0) + (this.cat[p] === CAT_DIRECTOR ? 12 : 0);
            this.hp[p] -= pMaxHp * attrRate * dt;
            if (this.hp[p] <= 0) {
              this.killProbe(p);
              liveCount--;
            }
          }
        }
      }
      sw.sinkCount[s] = liveCount;
      if (liveCount === 0) {
        if (sw.targetSinkCd[tIdx] <= 0) sw.sinkCdCount++;
        sw.targetSinkCd[tIdx] = cfg.sinkCooldownSec;
        this._dissolveSinkSlot(s);
        continue;
      }

      sw.sinkHeat[s] += heatRate * liveCount * dt;
      if (sw.sinkHeat[s] >= 1.0) {
        if (sw.targetShutdownT[tIdx] <= 0) sw.shutdownCount++;
        sw.targetShutdownT[tIdx] = cfg.sinkShutdownSec;
        if (sw.targetSinkCd[tIdx] <= 0) sw.sinkCdCount++;
        sw.targetSinkCd[tIdx] = cfg.sinkCooldownSec;
        if (sw.targetBaseHeat[tIdx] > 0 && sw.baseHeatCount > 0) sw.baseHeatCount--;
        sw.targetBaseHeat[tIdx] = 0;
        this._pushFloater(this.px[tIdx], this.py[tIdx], 'THERMAL SHUTDOWN (6s)', '#f59e0b');
        this.logEvent('Thermal Sink Ball induced 6s target shutdown', this.px[tIdx], this.py[tIdx]);
        this._dissolveSinkSlot(s);
        continue;
      }

      sw.sinkTtl[s] -= dt;
      if (sw.sinkTtl[s] <= 0) {
        if (sw.targetSinkCd[tIdx] <= 0) sw.sinkCdCount++;
        sw.targetSinkCd[tIdx] = cfg.sinkCooldownSec;
        this._dissolveSinkSlot(s);
      }
    }

    // 2. Staggered 0.5s scan of contested cells for new Thermal Sink Ball triggers
    if ((this._tickSeq % 5) === 2 && this._occCount > 0 && this.conflicts && this.conflicts.length > 0) {
      const occ = this._occCells;
      const occCnt = this._occCount;
      for (let k = 0; k < occCnt; k++) {
        const cell = occ[k];
        if (!this._gridContested[cell]) continue;
        let p = this._gridHead[cell];
        while (p !== -1) {
          if (this.alive[p] && sw.targetBaseHeat[p] > cfg.sinkTriggerHeat && sw.targetSinkCd[p] <= 0 && sw.targetShutdownT[p] <= 0) {
            if (this.faction[p] === 255 || this.tier[p] >= 4 || this.cat[p] === CAT_DIRECTOR) {
              this.tryTriggerThermalSinkBall(p);
            }
          }
          p = this._gridNext[p];
        }
      }
    }
  },

  // --- R26: Corrupted Salvage & Quarantine Smelter Rings ---
  upgradeCacheToQuarantine(cacheIdx, free = false) {
    if (!this.caches || cacheIdx < 0 || cacheIdx >= this.caches.length) return false;
    const ca = this.caches[cacheIdx];
    if (ca.isQuarantine) return true;
    if (!free) {
      if ((this.resources.common || 0) < 12 || (this.resources.uncommon || 0) < 4) return false;
      this.resources.common -= 12;
      this.resources.uncommon -= 4;
    }
    ca.isQuarantine = true;
    ca.qQueue = ca.qQueue || 0;
    ca.qProgress = ca.qProgress || 0;
    ca.qAlloyBuf = ca.qAlloyBuf || 0;
    this.logEvent('Field Cache upgraded to Quarantine Smelter (cap 64, 0.5x safe refine)', ca.x, ca.y);
    return true;
  },

  setAllowRawCorruptOverride(enabled) {
    if (this.m2 && this.m2.swarm) {
      this.m2.swarm.allowRawCorruptOverride = Boolean(enabled);
    }
  },

  _hasAnyQuarantineSmelter() {
    if (!this.caches) return false;
    for (let c = 0; c < this.caches.length; c++) {
      if (this.caches[c].isQuarantine) return true;
    }
    return false;
  },

  _hasOpenQuarantineSmelter() {
    if (!this.caches) return false;
    const cap = GAME.swarm.quarantineQueueCap;
    for (let c = 0; c < this.caches.length; c++) {
      const ca = this.caches[c];
      if (ca.isQuarantine && (ca.qQueue || 0) < cap) return true;
    }
    return false;
  },

  _isInQuarantineCell(x, y) {
    if (!this.caches) return false;
    const r2 = GAME.swarm.quarantineCureRadius * GAME.swarm.quarantineCureRadius;
    for (let c = 0; c < this.caches.length; c++) {
      const ca = this.caches[c];
      if (!ca.isQuarantine) continue;
      const dx = x - ca.x, dy = y - ca.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  },

  _tickQuarantineSmelters(dtStep) {
    const cfg = GAME.swarm;
    if (this.caches) {
      for (let c = 0; c < this.caches.length; c++) {
        const ca = this.caches[c];
        if (!ca.isQuarantine || !(ca.qQueue > 0)) continue;
        ca.qProgress = (ca.qProgress || 0) + dtStep * cfg.quarantineSpeedMult;
        while (ca.qProgress >= 1.0 && ca.qQueue > 0) {
          ca.qProgress -= 1.0;
          ca.qQueue--;
          // Full Uncommon / Rare alloy yield, zero Chaos spike, zero infection
          this.resources.uncommon = (this.resources.uncommon || 0) + 3.0;
          this.resources.rare = (this.resources.rare || 0) + 1.5;
          this.discoveredResources.uncommon = true;
          this.discoveredResources.rare = true;
        }
      }
    }
    // Decay wrecks on the ground cleanly (E27 overflow decays without silent routing)
    if (this.wrecks && this.wrecks.length > 0) {
      for (let w = this.wrecks.length - 1; w >= 0; w--) {
        const wr = this.wrecks[w];
        if (wr.ttl === undefined) wr.ttl = cfg.wreckDecaySec;
        wr.ttl -= dtStep;
        if (wr.ttl <= 0) {
          if (this.m4 && this.m4.enabled && wr.alloy > 0) {
            addDeposit(this.m4.depositPool, { x: wr.x || 0, y: wr.y || 0, mass: wr.alloy, flags: FLAG_WRECK, owner: -1 });
          }
          this.wrecks.splice(w, 1);
        }
      }
    }
  },

  _defectInfectedProbe(i) {
    if (!this.alive[i] || this.faction[i] !== 0) return;
    const sw = this.m2 && this.m2.swarm;
    this._detachPlayerLinks(i);
    this._releaseSwarmPool(i);
    this.playerProbeCount = Math.max(0, this.playerProbeCount - 1);
    if (this.m25 && this.m25.enabled) this._m25SwarmDebit(0);
    this._removeLivePlayer(i);
    if (this.cat[i] === CAT_DIRECTOR) {
      this._playerDirectorCount = Math.max(0, this._playerDirectorCount - 1);
    }
    if (this._factionCounts[0] > 0) this._factionCounts[0]--;
    this.faction[i] = 255;
    this.outcome[i] = OUT_ABERRATION;
    this.cargo[i] = 0;
    this.cargoType[i] = 0;
    this.repChannel[i] = 0;
    this.isReplete[i] = 0;
    if (sw) {
      if (sw.infectTimer[i] > 0 && sw.infectCount > 0) sw.infectCount--;
      sw.infectTimer[i] = 0;
      sw.cargoCorrupt[i] = 0;
      sw.routeEdge[i] = -1;
    }
    this._goalF[i] = 0;
    this.logEvent('Infected probe defected to Aberration!', this.px[i], this.py[i]);
  },

  // Out-of-line per-probe helpers (keeps _tickProbes compact for V8 TurboFan!)
  _tickProbeSwarmFlags(i, fac, cat, tier, dt) {
    const sw = this.m2.swarm;
    if (fac !== 255 && (tier >= 4 || cat === CAT_DIRECTOR)) {
      if (sw.targetSinkCd[i] > 0) {
        sw.targetSinkCd[i] = sw.targetSinkCd[i] > dt ? sw.targetSinkCd[i] - dt : 0;
        if (sw.targetSinkCd[i] <= 0 && sw.sinkCdCount > 0) sw.sinkCdCount--;
      }
      if (sw.targetBaseHeat[i] > 0) {
        sw.targetBaseHeat[i] = sw.targetBaseHeat[i] > 0.03 * dt ? sw.targetBaseHeat[i] - 0.03 * dt : 0;
        if (sw.targetBaseHeat[i] <= 0 && sw.baseHeatCount > 0) sw.baseHeatCount--;
      }
      if (sw.targetShutdownT[i] > 0) {
        sw.targetShutdownT[i] = sw.targetShutdownT[i] > dt ? sw.targetShutdownT[i] - dt : 0;
        if (sw.targetShutdownT[i] <= 0 && sw.shutdownCount > 0) sw.shutdownCount--;
        this.vx[i] = 0; this.vy[i] = 0;
        return true;
      }
    }
    if (fac === 0) {
      if (sw.infectTimer[i] > 0) {
        if (this._isInQuarantineCell(this.px[i], this.py[i])) {
          sw.infectTimer[i] = 0;
          if (sw.infectCount > 0) sw.infectCount--;
        } else {
          sw.infectTimer[i] -= dt;
          if (sw.infectTimer[i] <= 0) {
            this._defectInfectedProbe(i);
            return true;
          }
        }
      }
      const re = sw.routeEdge[i];
      if (re >= 0 && (sw.aeState[re] === 2 || sw.aeGen[re] !== sw.routeGen[i])) {
        sw.routeEdge[i] = -1;
        this._goalF[i] = 0;
      }
    }
    return false;
  },

  _getProbeSwarmSpeedMul(i, fac, cell, spModSpeed) {
    const sw = this.m2.swarm;
    let mul = 1.0;
    if (fac === 0 && sw.routeEdge[i] >= 0) {
      const ae = sw.routeEdge[i];
      if (sw.aeState[ae] === 1 && sw.aeGen[ae] === sw.routeGen[i]) {
        const rawSpd = this.m2.rawMods ? (this.m2.rawMods.speedBonus || 0) : 0;
        const baseS = 1 + softCap(rawSpd, 0.40);
        const boostedS = 1 + softCap(rawSpd + GAME.swarm.arterySpeedBonus * sw.aeD[ae], 0.40);
        mul *= Math.min(2.0 / Math.max(0.5, spModSpeed), boostedS / Math.max(1e-4, baseS));
      }
    } else if (fac > 0 && sw.shimActiveCount > 0 && this._gridContested[cell] === 1) {
      let kS = this._gridHead[cell];
      let chkS = 0;
      const nowS = this.totalTime;
      const eDurS = GAME.swarm.shimEvasionDurSec;
      while (kS !== -1 && chkS < 8) {
        chkS++;
        if (this.alive[kS] && this.faction[kS] !== fac && (nowS - sw.shimT[kS]) <= eDurS) {
          mul *= GAME.swarm.shimRaiderSlow;
          break;
        }
        kS = this._gridNext[kS];
      }
    }
    return mul;
  },

  // --- Master Wave A5 Tick Orchestrator (called once per sim step) ---
  _tickEmergentSwarm(dt) {
    const sw = this.m2 && this.m2.swarm;
    if (!sw) return;

    // 1. Lightweight per-tick scalar decays
    if (sw.lureCooldown > 0) sw.lureCooldown = sw.lureCooldown > dt ? sw.lureCooldown - dt : 0;
    if (sw.chaosSpike > 0) {
      const dec = GAME.swarm.corruptChaosDecayPerSec * dt;
      sw.chaosSpike = sw.chaosSpike > dec ? sw.chaosSpike - dec : 0;
    }
    if (sw.infectWindowT > 0) {
      sw.infectWindowT = sw.infectWindowT > dt ? sw.infectWindowT - dt : 0;
      if (sw.infectWindowT <= 0) sw.infectOdds = 0;
    }

    // 2. Per-tick TTL countdown on active mill/lure slots (skip when 0 active)
    if (sw.activeMillSlots > 0) {
      for (let m = 0; m < sw.millPoolSize; m++) {
        if (!sw.millActive[m]) continue;
        sw.millTtl[m] -= dt;
        if (sw.millTtl[m] <= 0) {
          this._dissolveMillSlot(m);
        }
      }
    }

    // 3. Per-tick fast O(active) systems: Shimmer wave, dirty-BFS repair, active Thermal Sink Balls
    if (sw.shimActiveCount > 0) this._tickShimmerWaves();
    if (sw.bfsDirty) this._tickArteryBfsRepair();
    this._tickThermalSinkBalls(dt);

    // 4. Tick-staggered 0.5s updates (10 Hz sim -> mod 5)
    const phase = this._tickSeq % 5;
    if (phase === 0) {
      this._tickProbeMills(0.5);
    } else if (phase === 1) {
      this._tickPhysarumArteries(0.5);
    } else if (phase === 3) {
      this._tickQuarantineSmelters(0.5);
    }
  },

  _tickPlayerSynergies(i, cat, cgx, cgy, haulingHome, cellRisk) {
    const dt = this._f64[0];
    const localFocus = this._f64[8];
    const dir = this._curDir;
    const risk = cellRisk || this._curRisk; // R45: the probe's cell doctrine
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
        if (bestA >= 0) {
          this.chainPrev[i] = bestA;
          this._internal.linkedTarget[bestA] = 1;
        }
      }
    }
    if (((i + this._tickSeq) & 3) === 0 && this.cargo[i] > 1.4 && this.playerProbeCount >= 3 && this.fxPulses.length < 18) {
      const tCell = cgy * gW + cgx;
      const cellReady = !this._trophCellLastT || (this.totalTime - this._trophCellLastT[tCell]) >= 1.6;
      if (cellReady) {
        const trophRadMul = (this.playerSpecies?.trophRadiusMult || 1.0) * (this.mods.trophRadiusMult || 1.0);
        const trophMaxD2 = 0.000121 * trophRadMul * trophRadMul;
        const xpRelayScale = 1 + (this.mods.xpRelayMult || 0);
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
                if (d2 > 1e-6 && d2 < trophMaxD2) {
                  const xfer = this.cargo[i] * 0.45;
                  this.cargo[i] -= xfer; this.cargo[j] += xfer; this.cargoType[j] = this.cargoType[i];
                  if (this.xpCarry[i] > 0) {
                    const xpXfer = this.xpCarry[i] * 0.45;
                    this.xpCarry[i] -= xpXfer;
                    this.xpCarry[j] += xpXfer * xpRelayScale;
                  }
                  if (this._trophCellLastT) this._trophCellLastT[tCell] = this.totalTime;
                  this.trophCd = 1.6;
                  if (this.m25 && this.m25.enabled && this.m25.presence && this.m25.engines && GAME.m25x.engines) m25OnTrophallaxis(this, i, j);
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
        this.role[i] = ROLE_IMPROVISATION;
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
                if (dxR * dxR + dyR * dyR < 0.000484 && this.rng.improv() < 0.65) {
                  this.improvTimer[j] = 3.8;
                  this.role[j] = ROLE_IMPROVISATION;
                }
              }
              j = this._gridNext[j];
            }
          }
        }
      }
    }
    if (this.cargo[i] < 0.5 && this.wrecks.length > 0) {
      const sw = this.m2 && this.m2.swarm;
      let canPickCorrupt = true;
      let hasClean = true;
      if (sw) {
        if (sw.cleanWreckTick !== this._tickSeq) {
          sw.cleanWreckTick = this._tickSeq;
          canPickCorrupt = Boolean(sw.allowRawCorruptOverride || this._hasOpenQuarantineSmelter());
          sw._canPickCorrupt = canPickCorrupt;
          let found = canPickCorrupt;
          let minX = 9, maxX = -9, minY = 9, maxY = -9;
          for (let wi = 0; wi < this.wrecks.length; wi++) {
            const wr = this.wrecks[wi];
            if (!canPickCorrupt && (wr.corrupt || 0) > 0) continue;
            found = true;
            if (wr.x < minX) minX = wr.x;
            if (wr.x > maxX) maxX = wr.x;
            if (wr.y < minY) minY = wr.y;
            if (wr.y > maxY) maxY = wr.y;
          }
          sw.hasCleanWreck = found;
          sw._wMinX = minX - 0.033;
          sw._wMaxX = maxX + 0.033;
          sw._wMinY = minY - 0.033;
          sw._wMaxY = maxY + 0.033;
        }
        canPickCorrupt = sw._canPickCorrupt;
        hasClean = sw.hasCleanWreck && pxI >= sw._wMinX && pxI <= sw._wMaxX && pyI >= sw._wMinY && pyI <= sw._wMaxY;
      }
      if (hasClean) {
        for (let wIdx = this.wrecks.length - 1; wIdx >= 0; wIdx--) {
          const wr = this.wrecks[wIdx];
          const corruptVal = wr.corrupt || 0;
          if (corruptVal > 0 && !canPickCorrupt) continue;
          const dxW = pxI - wr.x;
          if (dxW > -0.032 && dxW < 0.032) {
            const dyW = pyI - wr.y;
            if (dxW * dxW + dyW * dyW < 0.001024) {
              if (this.m4 && this.m4.enabled && this.cargo[i] > 0 && this.cargoType[i] !== CARGO_ENERGY) {
                addDeposit(this.m4.depositPool, { x: pxI, y: pyI, mass: this.cargo[i], flags: FLAG_WRECK, owner: 0 });
              }
              this.cargo[i] = wr.alloy; this.cargoType[i] = CARGO_SALVAGE;
              if (this.m2 && this.m2.cargoMeta) {
                this.m2.cargoMeta[i] = ((Math.max(1, Math.min(5, wr.tier || 1)) & 7) << 3) | ((wr.cat || 0) & 7);
              }
              if (sw) {
                sw.cargoCorrupt[i] = corruptVal;
                if (corruptVal > 0) {
                  this._goalF[i] = 0;
                  this._homeCacheX[i] = 0;
                  this._homeCacheId[i] = -1;
                }
              }
              this.wrecks.splice(wIdx, 1); break;
            }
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
};
