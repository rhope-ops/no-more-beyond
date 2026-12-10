import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  CARGO_ENERGY, CARGO_SALVAGE
} from './state.js';
import { _simGeoDist2 } from './grid.js';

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
            if (this.m2 && this.m2.cargoMeta) {
              this.m2.cargoMeta[i] = ((Math.max(1, Math.min(5, wr.tier || 1)) & 7) << 3) | ((wr.cat || 0) & 7);
            }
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
};
