import { GAME } from '../catalog.js';
import {
  SIM_DIR_MAP, SIM_GEO_W, SIM_GEO_H, SIM_SLOT_COS, SIM_SLOT_SIN, SIM_SIN_LUT, SIM_RAD_TO_LUT,
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ROLE_COLLECTION, ROLE_EXPANSION, ROLE_AGGRESSION, ROLE_CONSOLIDATION, ROLE_IMPROVISATION,
  ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  CARGO_ENERGY, CARGO_SALVAGE
} from './state.js';
import { SIM_COS_LAT, SIM_X_ASPECT, _simGeoDist2 } from './grid.js';
import { softCap } from './economy.js';
import { M25_UNREACHABLE, sampleM25Flow, worldToFlowCell } from './m25.js';
import { spawnSwarm64kProbe, debitSwarm64kProbe, getSwarm64kExtraCount, isPointNightside, applyNightsideSolarTrim, isMarineCapableProbe } from './swarm64k.js';
import { canContactHarvest, excavateQuarryCell } from './m25_presence.js';
import { m25OnProbeSpawn } from './m25_engines.js';
import { addDeposit, addDepositFast, FLAG_WRECK, getFluxAtWorld, solarGeneration, coreSolarFloor, coldCognitionAt } from './m4.js';
import {
  PK_FACTION_BIT_LUT, PK_WEAVE_DIST2_THRESH, PK_HIGH_DENSITY_THRESHOLD,
  pkGetAspectLut, pkMarkContestedFast
} from './probe_kernel.js';

// R45: resolved cell doctrine (0..8 = risk * 3 + priority) -> catalog rows, O(1) per probe
const DOC_RISK = Array.from({ length: 9 }, (_, d) => GAME.doctrine.risks[(d / 3) | 0]);
const DOC_PRIO = Array.from({ length: 9 }, (_, d) => GAME.doctrine.priorities[d % 3]);
const COV_CORE_R2 = (GAME.antiSnowball?.coreCoverRadius ?? 0.085) ** 2;
const COV_REL_R2 = (GAME.antiSnowball?.relayCoverRadius ?? 0.065) ** 2;
const _m25FlowOut = { dx: 0, dy: 0, dist: 0 };
const M25_CORE_KEYS = Array.from({ length: 16 }, (_, f) => `core:${f}`);
const _RING_EXP = GAME.synergy.ringelmannExponent;
const _RING_LUT = Float64Array.from({ length: 65 }, (_, c) => (c <= 1 ? 1.0 : Math.pow(c, _RING_EXP - 1)));
const _rivalSoldierCounts = new Uint16Array(32);

export const probesMethods = {
  _m25CanContactHarvest(d2, nd) {
    return canContactHarvest(Math.sqrt(d2), this.m25.presence.quarryDepth[worldToFlowCell(nd.x, nd.y)]);
  },
  _m25ExcavateQuarry(nd, fac) {
    const qRes = excavateQuarryCell(this, nd.x, nd.y, 1);
    if (qRes.traceExtractedMu > 0 && fac === 0) {
      this.resources.rare += qRes.traceExtractedMu / 1000;
    }
    if (fac === 0 && this.m25.world) this._m25WorldQuarry(nd.x, nd.y, qRes.depth); // S5 R90 rift siphon quake
  },
  // R44/R62: a legacy probe of faction f (< 16) left the physical pool; its swarm mirror leaves too.
  _m25SwarmDebit(f) {
    const m = this.m25;
    if (m && m.enabled && m.swarm64k && GAME.m25x.realSwarm64k && f < 16) debitSwarm64kProbe(m.swarm64k, f);
  },
  // R44/R62: a player replication past the physical cap. Same growth law as flag-off (one event adds
  // L / cap * damp logical probes), but paid as real swarm probes while the pool quota holds
  // (logicalMultiplier stays put); only the part the pool cannot take raises logicalMultiplier.
  _m25SwarmOverflow(x, y, catIdx, tier, cap) {
    const m = this.m25;
    const pool = m.swarm64k;
    const curM = this.logicalMultiplier || 1.0;
    const n = Math.max(1, this.playerProbeCount + getSwarm64kExtraCount(pool, 0, this.playerProbeCount));
    const damp = 1.0 / (1.0 + (n * curM) / 120000);
    m.swarmRepAcc += (n / Math.max(1, cap)) * damp;
    let want = m.swarmRepAcc | 0;
    m.swarmRepAcc -= want;
    const t = Math.max(0, (tier | 0) - 1);
    const marine = isMarineCapableProbe(catIdx, tier, this.playerSpecies?.id || '');
    while (want > 0 && pool.activeCount < pool.maxProbes) {
      if (spawnSwarm64kProbe(pool, x, y, 0, catIdx, t, 0, marine, 1) === pool.nullSentinel) break;
      want--;
    }
    if (want > 0) {
      const pMaxM = GAME.convergence?.playerMaxLogicalMult ?? 4500;
      this.logicalMultiplier = Math.min(pMaxM, curM + (want * curM) / n);
    }
  },
  _m25SteerFlow(fac, pxI, pyI) {
    sampleM25Flow(this, M25_CORE_KEYS[fac & 15], pxI, pyI, _m25FlowOut);
    return _m25FlowOut.dist > 0 && _m25FlowOut.dist < M25_UNREACHABLE;
  },
  _addLivePlayer(slot) {
    if (this._livePlayerPos[slot] < 0) {
      const pos = this._livePlayerCount++;
      this._livePlayerSlots[pos] = slot;
      this._livePlayerPos[slot] = pos;
    }
  },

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
  },

  _detachPlayerLinks(idx) {
    if (this._livePlayerCount >= PK_HIGH_DENSITY_THRESHOLD && !this._internal.linkedTarget[idx]) return;
    this._internal.linkedTarget[idx] = 0;
    const slots = this._livePlayerSlots;
    const cnt = this._livePlayerCount;
    for (let k = 0; k < cnt; k++) {
      const p = slots[k];
      if (this.chainPrev[p] === idx) this.chainPrev[p] = -1;
      if (this.tandemLeader[p] === idx) this.tandemLeader[p] = -1;
    }
  },

  spawnProbe(x, y, catIdx, tier, faction, outcome = OUT_NORMAL, parentIdx = -1) {
    // Dynamic maxProbes-aware physical quota (main, PR #84): direct spawns scale to full maxProbes;
    // replicated spawns respect config.playerRepPhysCap or dynamic per-hive quota (unlimitedSwarm) before overflow.
    // M2.5 (flag-gated): overflow goes to the real 64k+ swarm pool before logical overflow.
    if (faction === 0 && parentIdx >= 0) {
      const repCap = Math.min(this.maxProbes, this.config.playerRepPhysCap ?? (this.config.unlimitedSwarm
        ? Math.floor(this.maxProbes / Math.max(1, 1 + (this.rivals ? this.rivals.length : 0)))
        : 650));
      if (this.playerProbeCount >= repCap) {
        if (this.m25?.enabled && GAME.m25x.realSwarm64k && this.m25.swarm64k) {
          this._m25SwarmOverflow(x, y, catIdx, tier, repCap);
          return -1;
        }
        const curM = this.logicalMultiplier || 1.0;
        const cap = Math.max(650, this.playerProbeCount);
        const logicalN = cap * curM;
        const dM = (curM / cap) / (1.0 + logicalN / 120000);
        const pMaxM = GAME.convergence?.playerMaxLogicalMult ?? 4500;
        this.logicalMultiplier = Math.min(pMaxM, curM + dM);
        return -1;
      }
    }
    if (this._freeTop <= 0) {
      if (this.m25?.enabled && GAME.m25x.realSwarm64k && this.m25.swarm64k && this.m25.swarm64k.activeCount < this.m25.swarm64k.maxProbes) {
        const spId = faction === 0 ? (this.playerSpecies?.id || '') : (this.rivals?.[faction - 1]?.species?.id || '');
        const marine = isMarineCapableProbe(catIdx, tier, spId);
        spawnSwarm64kProbe(this.m25.swarm64k, x, y, faction, catIdx, Math.max(0, (tier | 0) - 1), 0, marine, parentIdx >= 0 ? 1 : 0);
        return -1;
      }
      if (faction === 0) {
        const curM = this.logicalMultiplier || 1.0;
        const dM = curM / Math.max(200, this.playerProbeCount);
        const pMaxM = GAME.convergence?.playerMaxLogicalMult ?? 4500;
        this.logicalMultiplier = Math.min(pMaxM, curM + (dM < 0.002 ? 0.002 : (dM > 0.12 ? 0.12 : dM)));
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
    if (this.m4 && this.m4.enabled && catIdx === CAT_ARCHITECT) catIdx = CAT_LOGISTIC;
    this.hp[slot] = 10 + tier * 5 + (catIdx === CAT_SOLDIER ? 10 : 0) + (catIdx === CAT_DIRECTOR ? 12 : 0);
    this.cargo[slot] = 0;
    this.cargoType[slot] = 0;
    this.xpCarry[slot] = 0;
    const m4EarlyPlayer = Boolean(this.m25 && this.m25.enabled && this.m4 && this.m4.enabled && faction === 0 && this.playerProbeCount < 16);
    this.repTimer[slot] = m4EarlyPlayer ? (2.2 + this.rng.swarm() * 1.4) : (4.2 + this.rng.swarm() * 3.0);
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
    const isOrbitalSoldier = catIdx === CAT_SOLDIER && (faction === 0 ? this.windowNum >= 7 : (tier >= 2 && this.windowNum >= 9));
    const groundRivalsEarly = Boolean((this.m25 && this.m25.enabled) || (this.m4 && this.m4.enabled));
    if (groundRivalsEarly && faction > 0) {
      this.isAerial[slot] = ((catIdx === CAT_EXPLORER && this.windowNum >= 3 && tier >= 2 && this.rng.swarm() < 0.12) || isOrbitalSoldier) ? 1 : 0;
    } else {
      this.isAerial[slot] = ((catIdx === CAT_EXPLORER && (tier >= 2 || (this.playerProbeCount >= 10 && this.rng.swarm() < skyProb))) || isOrbitalSoldier) ? 1 : 0;
    }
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
                    this._internal.linkedTarget[j] = 1;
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

    const sw = this.m2 && this.m2.swarm;
    if (sw) {
      sw.millId[slot] = 255;
      sw.shimT[slot] = -10;
      sw.routeEdge[slot] = -1;
      sw.routeGen[slot] = 0;
      sw.infectTimer[slot] = 0;
      sw.cargoCorrupt[slot] = 0;
      sw.targetShutdownT[slot] = 0;
      sw.targetSinkCd[slot] = 0;
      sw.targetBaseHeat[slot] = 0;
      // R26: Raw corrupted salvage infection odds roll on player probes built during 30s window
      if (faction === 0 && sw.infectWindowT > 0 && sw.infectOdds > 0) {
        if (sw.rng() < sw.infectOdds) {
          sw.infectTimer[slot] = GAME.swarm.corruptDefectSec;
          sw.infectCount++;
        }
      }
    }

    this.activeCount++;
    if (faction === 0) {
      this.playerProbeCount++;
      this._addLivePlayer(slot);
      if (catIdx === CAT_DIRECTOR) this._playerDirectorCount++;
    }
    if (this.m25 && this.m25.enabled && GAME.m25x.realSwarm64k && this.m25.swarm64k) {
      const spId = faction === 0 ? (this.playerSpecies?.id || '') : (this.rivals?.[faction - 1]?.species?.id || '');
      const marine = isMarineCapableProbe(catIdx, tier, spId);
      spawnSwarm64kProbe(this.m25.swarm64k, this.px[slot], this.py[slot], faction & 15, catIdx & 7, Math.max(0, (tier | 0) - 1), 0, marine, parentIdx >= 0 ? 1 : 0);
    }
    if (this.m25 && this.m25.enabled && this.m25.presence && this.m25.engines && GAME.m25x.engines) m25OnProbeSpawn(this, slot, faction, outcome);
    return slot;
  },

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
    let m4DroppedMass = 0;
    if (f === 0 && this.cairns && this.cairns.length > 0) {
      this.cairns[0].mass += 2.6;
      this.cairns[0].husks++;
      m4DroppedMass += 2.6;
    }
    const sw = this.m2 && this.m2.swarm;
    // Drop physical Salvage Wreck when an enemy/aberrant probe is destroyed (Aggression recycling reward + R26 corruption)
    if (f > 0 && this.wrecks.length < 40) {
      let corrupt = 0;
      const convHoldouts = this.m2?.convergence?.holdoutIds;
      const isHoldout = Boolean(convHoldouts && convHoldouts.includes(f));
      const swRand = sw && sw.rng ? sw.rng : this.rng.swarm;
      if (f === 255) {
        corrupt = 160 + Math.floor(swRand() * 96);
      } else if (isHoldout) {
        corrupt = 120 + Math.floor(swRand() * 136);
      } else if (this.tier[idx] >= 3 && this.conflicts && this.conflicts.length >= 4) {
        corrupt = swRand() < 0.45 ? (64 + Math.floor(swRand() * 160)) : 0;
      }
      const wreckAlloy = 4 + this.tier[idx] * 2.5;
      this.wrecks.push({
        id: this.wreckSeq++,
        x: this.px[idx],
        y: this.py[idx],
        alloy: wreckAlloy,
        tier: this.tier[idx],
        cat: this.cat[idx],
        corrupt,
        ttl: GAME.swarm.wreckDecaySec
      });
      m4DroppedMass += wreckAlloy;
      if (corrupt === 0 && sw) sw.hasCleanWreck = true;
    }
    if (this.m4 && this.m4.enabled) {
      const tIdx = Math.max(0, Math.min(4, ((this.tier[idx] || 1) | 0) - 1));
      const hullMass = 1 << tIdx;
      const cMass = (this.cargoType && this.cargoType[idx] === CARGO_ENERGY) ? 0 : (this.cargo[idx] || 0);
      const remMass = (hullMass + cMass) - m4DroppedMass;
      if (remMass > 0) {
        addDepositFast(this.m4.depositPool, this.px[idx], this.py[idx], remMass, 0, FLAG_WRECK, f);
      }
    }
    if (sw) {
      if (sw.millId[idx] !== 255) this._releaseSwarmPool(idx);
      if (sw.activeSinkSlots > 0) {
        for (let s = 0; s < sw.sinkPoolSize; s++) {
          if (sw.sinkActive[s] && sw.sinkTargetId[s] === idx) this._dissolveSinkSlot(s);
        }
      }
      if (sw.infectTimer[idx] > 0 && sw.infectCount > 0) sw.infectCount--;
      if (sw.targetShutdownT[idx] > 0 && sw.shutdownCount > 0) sw.shutdownCount--;
      if (sw.targetSinkCd[idx] > 0 && sw.sinkCdCount > 0) sw.sinkCdCount--;
      if (sw.targetBaseHeat[idx] > 0 && sw.baseHeatCount > 0) sw.baseHeatCount--;
      sw.infectTimer[idx] = 0;
      sw.cargoCorrupt[idx] = 0;
      sw.routeEdge[idx] = -1;
      sw.targetShutdownT[idx] = 0;
      sw.targetSinkCd[idx] = 0;
      sw.targetBaseHeat[idx] = 0;
    }
    if (this.m25 && this.m25.enabled) this._m25SwarmDebit(f);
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
  },

  // Player controls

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
  },

  _tickProbesPrep(dt, dir, attnUsed, sp, winDur) {
    // Sparse exact O(litCells) 3-state Fog liveVision decay (exact 0.08*dt; 0.667x with skyScoutBoost, stepped every 4 ticks)
    if (this.liveVision && (this._tickSeq & 3) === 0) {
      const decay = 0.32 * (this.mods.skyScoutBoost ? 0.667 : 1.0) * dt;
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
    }
    if (this.liveVision) {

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

    // SINGLE pass over 0.._highWaterSlot: builds activeIds, playerIds, directorIds, foeIds
    // spatial hash grid (_gridHead/_gridNext/_gridMask), nodeCounts, ventCounts, catCounts & Replete tracking
    const nodesLen = this.nodes.length;
    const ventsLen = Math.max(1, this.vents.length);
    if (this._nodeCounts.length < nodesLen) this._nodeCounts = new Uint32Array(nodesLen + 64);
    if (this._nodeHarvCounts.length < nodesLen) this._nodeHarvCounts = new Uint32Array(nodesLen + 64);
    if (this._ventCounts.length < ventsLen) this._ventCounts = new Uint32Array(ventsLen + 32);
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
    const gridContested = this._gridContested;
    gridHead.fill(-1);
    gridMask.fill(0);
    gridContested.fill(0);
    let occCount = 0;
    let occRowLo = 0;
    let occRowHi = 0;

    let totalVentWorkers = 0;
    let repleteCount = 0;
    let repleteCand = -1;
    let lastAlive = -1;
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    const hasRatchet = Boolean(this.mods.ratchetUnlock);
    if (hasRatchet) isRatchetAnchor.fill(0, 0, hw);
    const alive = this.alive, px = this.px, py = this.py, faction = this.faction;
    const catArr = this.cat, isRepArr = this.isReplete, tVent = this.targetVent, tNode = this.targetNode;
    const actArr = this.action, chainPrevArr = this.chainPrev, nodesArr = this.nodes;
    const roleArr = this.role, archRecArr = this._archiveRecall;
    const vCountMax = this.vents.length;
    const invW = 0.5 * gW;
    const invH = gH / 1.70;
    const gWMax = gW - 1;
    const gHMax = gH - 1;
    const isG64 = gW === 64;
    const fLut = PK_FACTION_BIT_LUT;
    const m2 = this.m2;
    const highDensPrep = this.activeCount >= PK_HIGH_DENSITY_THRESHOLD;
    const covMask = highDensPrep ? 15 : 3;
    const doCovTally = (this.windowNum <= 1 && this.activeCount < 200) || this._tickSeq <= 4 || (this._tickSeq & covMask) === 0;
    const rSolCounts = _rivalSoldierCounts;
    rSolCounts.fill(0);
    if (doCovTally) {
      m2.deployedAggroCount = 0;
      m2.garrisonSoldierCount = 0;
      m2.rivalDeployedAggro.fill(0);
      m2.rivalGarrisonSoldiers.fill(0);
    }

    for (let i = 0; i < hw; i++) {
      if (!alive[i]) continue;
      lastAlive = i;
      activeIds[aLen++] = i;
      let gx = ((px[i] + 1.0) * invW) | 0;
      if (gx < 0) gx = 0; else if (gx > gWMax) gx = gWMax;
      let gy = ((py[i] + 0.85) * invH) | 0;
      if (gy < 0) gy = 0; else if (gy > gHMax) gy = gHMax;
      const cell = isG64 ? ((gy << 6) | gx) : (gy * gW + gx);
      probeGx[i] = gx;
      probeGy[i] = gy;
      probeCell[i] = cell;
      const prevMask = gridMask[cell];
      if (prevMask === 0) {
        occCells[occCount++] = cell;
        if (gy < 32) occRowLo |= (1 << gy);
        else occRowHi |= (1 << (gy - 32));
      }
      gridNext[i] = gridHead[cell];
      gridHead[cell] = i;
      const f = faction[i];
      gridMask[cell] = prevMask | fLut[f];
      if (f === 0) {
        playerIds[pLen++] = i;
        const c = catArr[i];
        catCounts[c]++;
        if (c === CAT_DIRECTOR) directorIds[dLen++] = i;
        if (doCovTally && (!highDensPrep || (i & 3) === 0)) {
          const isAggP = roleArr[i] === ROLE_AGGRESSION || actArr[i] === ACT_FIGHT;
          if (isAggP || c === CAT_SOLDIER) {
            const inCov = this._isInsideFriendlyCoverage(0, px[i], py[i]);
            const w = highDensPrep ? 4 : 1;
            const offW = GAME.antiSnowball?.offCasteCombatCap ?? 0.30;
            if (isAggP && !inCov) m2.deployedAggroCount += (c === CAT_SOLDIER ? w : w * offW);
            else if (c === CAT_SOLDIER && inCov) m2.garrisonSoldierCount += w;
          }
        }
        if (hasRatchet) {
          const cp = chainPrevArr[i];
          if (cp >= 0 && cp < hw && alive[cp] && faction[cp] === 0) {
            isRatchetAnchor[i] = 1;
            isRatchetAnchor[cp] = 1;
          }
        }
        if (isRepArr[i]) {
          repleteCount++;
        } else if (repleteCand < 0 && !archRecArr[i] && (c === CAT_ARCHITECT || c === CAT_LOGISTIC)) {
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
      } else if (f > 0 && f < 32) {
        const cR = catArr[i];
        if (cR === CAT_SOLDIER) rSolCounts[f]++;
        if (doCovTally && (!highDensPrep || (i & 3) === 0)) {
          const isAggR = roleArr[i] === ROLE_AGGRESSION || (cR === CAT_SOLDIER && actArr[i] === ACT_FIGHT);
          if (isAggR || cR === CAT_SOLDIER) {
            const inCovR = this._isInsideFriendlyCoverage(f, px[i], py[i]);
            const wR = highDensPrep ? 4 : 1;
            const offW = GAME.antiSnowball?.offCasteCombatCap ?? 0.30;
            if (isAggR && !inCovR) m2.rivalDeployedAggro[f] += (cR === CAT_SOLDIER ? wR : wR * offW);
            else if (cR === CAT_SOLDIER && inCovR) m2.rivalGarrisonSoldiers[f] += wR;
          }
        }
      }
    }
    this._internal.activeLen = aLen;
    this._internal.playerLen = pLen;
    directorIds.length = dLen;
    this._highWaterSlot = lastAlive + 1;
    this._occCount = occCount;
    this._playerDirectorCount = dLen;
    this._totalVentWorkers = totalVentWorkers;

    // Clean-room hyper-optimized 3x3 _gridContested scan (LUT wrap + branchless OR + row-occupancy skip)
    if (occCount > 0) {
      pkMarkContestedFast(gW, gH, gridMask, gridContested, occCells, occCount, occRowLo, occRowHi);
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
    const exhEnPen = GAME.antiSnowball?.exhaustion?.energyPenalty ?? 0.35;
    const upExtra = (GAME.antiSnowball?.deployedUpkeepMult ?? 2.2) - 1.0;
    const pWinX = m2.windowExhaustion || 0;
    const exhaustEnergyMult = Math.max(0.65, 1 - exhEnPen * pWinX * Math.sqrt(pWinX));
    this.energyIn = (1.65 * solarMult + passiveThermal + infraEnergy) * exhaustEnergyMult;
    if (this.m4 && this.m4.enabled) {
      const core = this.bivouacs && this.bivouacs[0];
      const coreFlux = getFluxAtWorld(this, core ? core.x : 0, core ? core.y : 0);
      const coreTier = Math.max(1, Math.min(5, (this.scaleTier || 0) + 1));
      const solarBase = Math.max(coreSolarFloor(coreTier), solarGeneration({ flux: coreFlux, base: 1.65 * solarMult }));
      this.energyIn = Math.max(coreSolarFloor(coreTier), (solarBase + passiveThermal + infraEnergy) * exhaustEnergyMult);
    } else if (this.m25 && this.m25.enabled && this.m25.sunVec) {
      const core = this.bivouacs && this.bivouacs[0];
      const isNight = isPointNightside(core ? core.x : 0, core ? core.y : 0, this.m25.sunVec);
      this.energyIn = applyNightsideSolarTrim(this.energyIn, isNight, Boolean(this.mods.nightImmune));
    }
    const depRatio = m2.deployedAggroCount / Math.max(1, this.playerProbeCount);
    let probeUpkeep = Math.sqrt(Math.max(1, this.playerProbeCount)) * 0.24 * (1 + upExtra * depRatio) * Math.max(0.55, 1 - this.mods.energyDrainCut);
    if (this.m4 && this.m4.enabled && this.m4.swarmScale === 'condensed') {
      const core = this.bivouacs && this.bivouacs[0];
      if (getFluxAtWorld(this, core ? core.x : 0, core ? core.y : 0) < 0.25) {
        probeUpkeep *= (GAME.m4Config?.condensedNightSolarMult ?? 0.65);
      }
    }
    // 5A (M2.5): the swarm pays part of the upkeep; its part = its share of the player's income x the probe upkeep
    if (this.m25 && this.m25.enabled) probeUpkeep += probeUpkeep * this.getM25SwarmIncomeShare();
    this.energyOut = 0.62 + probeUpkeep + this.activeTrials.length * 0.16 + this.getEffectiveCapacity() * 0.002;
    m2.supplyFactor = Math.max(0, Math.min(1, this.energyIn / Math.max(0.01, this.energyOut)));
    this.energyNet = this.energyIn - this.energyOut;
    this.energy = Math.max(0, Math.min(this.energyCap, this.energy + this.energyNet * dt));
    this.energyBrownout = this.energy <= 0.25;

    // Deployed-Load Overshoot Integration (Player — R31, E13)
    m2.playerPeakProbes = Math.max(m2.playerPeakProbes || 1, this.playerProbeCount);
    const pDenom = Math.max(1, this.playerProbeCount, 0.75 * m2.playerPeakProbes);
    const pLoad = (m2.deployedAggroCount + 0.25 * m2.garrisonSoldierCount) / pDenom;
    const pSafe = this.getSafeMilitaryShare(this.hivemindLevel);
    const pOver = m2.playerCoreBesieged ? 0 : Math.max(0, pLoad - pSafe);
    m2.overshootIntegral += pOver * dt;
    m2.windowElapsed += dt;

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
    // R23: Legacy antMill mirror is managed by _tickProbeMills / _syncAntMillMirror.
    // Still decrement if externally injected without an active pool slot.
    if (this.antMill) {
      let hasPoolMill = false;
      const swM = this.m2 && this.m2.swarm;
      if (swM) {
        for (let m = 0; m < swM.millPoolSize; m++) {
          if (swM.millActive[m] && swM.millLureOwner[m] === -1 && swM.millFaction[m] === 0) { hasPoolMill = true; break; }
        }
      }
      if (!hasPoolMill) {
        this.antMill.ttl -= dt;
        if (this.antMill.ttl <= 0) this.antMill = null;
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
        const rvFrag = (this.m25 && this.m25.enabled && this.m25.engines && this.m25.engines.myceliaFrag && rv.id < 16) ? this.m25.engines.myceliaFrag[rv.id] : 0;
        rv._dirHarvestMult = (rDir.harvestMult + (rMods ? rMods.harvestFlat : 0)) * (rvFrag > 0 ? Math.max(0.1, 1 - rvFrag) : 1.0);
        const rMass = rv.mass || 0;
        const rCaches = rv.caches;
        const rRelays = rv.relays;
        const rCacLen = rCaches ? rCaches.length : 0;
        const rRelLen = rRelays ? rRelays.length : 0;
        // Equal-Parity Rival Energy, Deployed 2.2x Upkeep, Live Supply & Exhaustion Overshoot (R30, R31)
        const rWinX = rv.windowExhaustion || 0;
        const rExhMul = Math.max(0.65, 1 - exhEnPen * rWinX * Math.sqrt(rWinX));
        const rPhys = Math.max(1, rv.id < 32 ? this._factionCounts[rv.id] : 1);
        const rDep = rv.id < 32 ? m2.rivalDeployedAggro[rv.id] : 0;
        const rGar = rv.id < 32 ? m2.rivalGarrisonSoldiers[rv.id] : 0;
        const rDepRatio = rDep / rPhys;
        rv.energyIn = (1.65 * solarMult + rRelLen * 1.25 + rCacLen * 0.15) * rExhMul;
        if (this.m4 && this.m4.enabled) {
          const rvFlux = getFluxAtWorld(this, rv.x || 0, rv.y || 0);
          const rvTier = Math.max(1, Math.min(5, Math.ceil((rv.level || 1) / 3)));
          const rvSolar = Math.max(coreSolarFloor(rvTier), solarGeneration({ flux: rvFlux, base: 1.65 * solarMult }));
          rv.energyIn = Math.max(coreSolarFloor(rvTier), (rvSolar + rRelLen * 1.25 + rCacLen * 0.15) * rExhMul);
        } else if (this.m25 && this.m25.enabled && this.m25.sunVec) {
          const rvNight = isPointNightside(rv.x || 0, rv.y || 0, this.m25.sunVec);
          rv.energyIn = applyNightsideSolarTrim(rv.energyIn, rvNight, Boolean(rv.mods?.nightImmune));
        }
        rv.energyOut = 0.62 + Math.sqrt(rPhys) * 0.24 * (1 + upExtra * rDepRatio);
        rv.energy = Math.max(0, Math.min(rv.energyCap || 60, (rv.energy ?? 43) + (rv.energyIn - rv.energyOut) * dt));
        rv.supplyFactor = Math.max(0, Math.min(1, rv.energyIn / Math.max(0.01, rv.energyOut)));
        rv.peakProbesThisWindow = Math.max(rv.peakProbesThisWindow || 1, rPhys);
        const rDenom = Math.max(1, rPhys, 0.75 * rv.peakProbesThisWindow);
        const rLoad = (rDep + 0.25 * rGar) / rDenom;
        const rSafe = this.getSafeMilitaryShare(rv.level || 1);
        const rOver = rv.coreBesieged ? 0 : Math.max(0, rLoad - rSafe);
        rv.overshootIntegral = (rv.overshootIntegral || 0) + rOver * dt;
        rv.windowElapsed = (rv.windowElapsed || 0) + dt;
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
    const rBudget = this.config.rivalPhysBudget ?? (this.config.unlimitedSwarm ? Math.floor(this.maxProbes * 0.45) : 780);
    const rMaxPer = this.config.rivalPhysMaxPer ?? (this.config.unlimitedSwarm ? Math.floor(this.maxProbes / Math.max(2, aliveRivalsCnt + 1)) : 180);
    this._rivalFairPhysCap = Math.min(rMaxPer, Math.floor(rBudget / Math.max(1, aliveRivalsCnt)));
    this._playerCombatMult = Math.min(3.5, this.mods.combatMult * dir.combatMult * (this.activeGambits.cannibalize > 0 ? 1.35 : 1.0) * (sp.combatBias || 1.0));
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
  },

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
      const sw = this.m2 && this.m2.swarm;
      // R26 / E27: Corrupted Salvage routes strictly to an open Quarantine Smelter (<64);
      // if all Quarantine Smelters are full and allowRawCorruptOverride is false, drop wreck to decay cleanly.
      if (this.cargoType[i] === CARGO_SALVAGE && sw && sw.cargoCorrupt[i] > 0) {
        const caches = this.caches;
        const qCap = GAME.swarm.quarantineQueueCap;
        let bestQ = -1, bestQScore = 1e9;
        if (caches && caches.length > 0) {
          for (let c = 0; c < caches.length; c++) {
            const ch = caches[c];
            if (!ch.isQuarantine) continue;
            if ((ch.qQueue || 0) >= qCap) continue;
            const sc = (ch.x - pxI) * (ch.x - pxI) + (ch.y - pyI) * (ch.y - pyI) + blkCost(ch.x, ch.y);
            if (sc < bestQScore) { bestQScore = sc; bestQ = c; }
          }
        }
        if (bestQ >= 0) {
          hx = caches[bestQ].x; hy = caches[bestQ].y; hCacheIdx = bestQ;
          this._homeX = hx; this._homeY = hy; this._homeCacheIdx = hCacheIdx;
          this._homeCacheX[i] = hx; this._homeCacheY[i] = hy; this._homeCacheId[i] = hCacheIdx;
          return;
        }
        if (!sw.allowRawCorruptOverride) {
          // Drop corrupted salvage back onto ground so it decays cleanly (never silently route to normal smelter)
          if (this.wrecks.length < 40) {
            const meta = this.m2.cargoMeta ? this.m2.cargoMeta[i] : 0;
            this.wrecks.push({
              id: this.wreckSeq++,
              x: pxI, y: pyI,
              alloy: Math.max(4, this.cargo[i]),
              tier: Math.max(1, Math.min(5, (meta >> 3) || 1)),
              cat: meta & 7,
              corrupt: sw.cargoCorrupt[i],
              ttl: GAME.swarm.wreckDecaySec
            });
          }
          this.cargo[i] = 0;
          this.cargoType[i] = 0;
          sw.cargoCorrupt[i] = 0;
          if (this.m2.cargoMeta) this.m2.cargoMeta[i] = 0;
        }
      }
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
  },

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
      const earlyIsolate = Boolean(this.m25 && this.m25.enabled && this.m4 && this.m4.enabled && this.windowNum <= 2);
      const rivalRange = earlyIsolate ? 0.18 : (cat === CAT_SOLDIER ? 0.65 : (cat === CAT_EXPLORER ? 0.55 : 0.42));
      const rivalRange2 = rivalRange * rivalRange;
      const pCore = earlyIsolate && this.bivouacs && this.bivouacs[0] ? this.bivouacs[0] : null;
      const aggrDir = rvDir && rvDir.id === 'aggression';
      const distWt = (rvDir && rvDir.id === 'collection') ? 4.4 : 3.8;
      let bestN = -1, bestScore = -1e9;
      const capFar = this.windowNum >= 5;
      for (let pass = 0; pass < 2; pass++) {
        const rad = pass === 0 ? 2 : 5;
        let checked = 0;
        for (let oy = -rad; oy <= rad && (!capFar || checked < 24); oy++) {
          const gy = ncy + oy;
          if (gy < 0 || gy >= ngH) continue;
          const rowOff = gy * ngW;
          for (let ox = -rad; ox <= rad && (!capFar || checked < 24); ox++) {
            if (pass === 1 && ox >= -2 && ox <= 2 && oy >= -2 && oy <= 2) continue;
            let gx = ncx + ox;
            if (gx < 0) gx += ngW;
            else if (gx >= ngW) gx -= ngW;
            let n = head[rowOff + gx];
            while (n !== -1) {
              if (n !== avoid) {
                const nd = nodes[n];
                if (nd.amount > 0.1) {
                  if (pass === 1 && capFar && ++checked >= 24) break;
                  if (pCore && _simGeoDist2(nd.x, nd.y, pCore.x, pCore.y) < 0.0676) { n = next[n]; continue; }
                  const dyH = nd.y - homeY;
                  if (dyH * dyH <= rivalRange2 && _simGeoDist2(nd.x, nd.y, homeX, homeY) <= rivalRange2) {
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

    const capFarP = this.windowNum >= 5;
    for (let pass = 0; pass < 2; pass++) {
      const rad = pass === 0 ? 2 : 5;
      let checked = 0;
      for (let oy = -rad; oy <= rad && (!capFarP || checked < 24); oy++) {
        const gy = ncy + oy;
        if (gy < 0 || gy >= ngH) continue;
        const rowOff = gy * ngW;
        for (let ox = -rad; ox <= rad && (!capFarP || checked < 24); ox++) {
          if (pass === 1 && ox >= -2 && ox <= 2 && oy >= -2 && oy <= 2) continue;
          const gx = ((ncx + ox) % ngW + ngW) % ngW;
          let n = head[rowOff + gx];
          while (n !== -1) {
            if (n !== avoid) {
              const nd = nodes[n];
              if (nd.amount > 0.1) {
                const rev = this.isRevealed(nd.x, nd.y);
                if (rev || cat === CAT_EXPLORER) {
                  if (pass === 1 && capFarP && ++checked >= 24) break;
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
  },

  _tickAberrationProbe(i, dt, cgx, cgy, localFocus) {
    const sw = this.m2 && this.m2.swarm;
    if (sw) {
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
        return;
      }
    }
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
        if (sw) {
          this._triggerShimmer(best);
          if (sw.targetBaseHeat[i] <= 0) sw.baseHeatCount++;
          sw.targetBaseHeat[i] = Math.min(1.0, sw.targetBaseHeat[i] + 0.25 * dt);
          if (this.totalTime - sw.shimT[best] <= GAME.swarm.shimEvasionDurSec) {
            aberrDmg *= (1.0 - GAME.swarm.shimEvasionBonus);
          }
          // R25: 2x AoE vulnerability for tightly balled Thermal Sink Ball participants (128..135)
          const mb = sw.millId[best];
          if (mb >= 128 && mb < 136) {
            aberrDmg *= GAME.swarm.sinkAoeVulnMult;
          }
        }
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
  },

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
          this._internal.linkedTarget[bestAnch] = 1;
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
  },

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
          let cachePaid = 4;
          if (this.resources.common >= 8) { this.resources.common -= 8; cachePaid = 8; }
          else this.resources.uncommon -= 4;
          const cacheObj = { x: nextX, y: nextY, stored: 0, cap: 120, faction: 0 };
          if (this.m4 && this.m4.enabled) cacheObj.mass = cachePaid;
          this.caches.push(cacheObj);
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
        if (this.cargoType[i] === CARGO_ENERGY) {
          this.energy = Math.min(this.energyCap, this.energy + this.cargo[i] * 1.8);
          if (this.m4 && this.m4.enabled && this.cargo[i] > 0) {
            addDeposit(this.m4.depositPool, { x: nextX, y: nextY, mass: this.cargo[i], flags: FLAG_WRECK, owner: 0 });
          }
        } else if (this.cargoType[i] < 5) {
          this.resources[GAME.resources[tid].id] += this.cargo[i] * 0.80;
          if (this.m4 && this.m4.enabled && this.cargo[i] > 0) {
            addDeposit(this.m4.depositPool, { x: nextX, y: nextY, mass: this.cargo[i] * 0.20, flags: FLAG_WRECK, owner: 0 });
          }
        }
      } else if (rv && rv.alive) {
        rv.mass = (rv.mass || 0) + this.cargo[i] * 0.80;
        if (this.m4 && this.m4.enabled && this.cargo[i] > 0) {
          addDeposit(this.m4.depositPool, { x: nextX, y: nextY, mass: this.cargo[i], flags: FLAG_WRECK, owner: fac });
        }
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
  },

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
      this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : ROLE_AGGRESSION;
      if (sepX !== 0 || sepY !== 0) {
        const sepScale = dist < 0.018 ? 6.0 : 14.0;
        let sxF = sepX * sepScale, syF = sepY * sepScale;
        const sLen = Math.sqrt(sxF * sxF + syF * syF);
        if (sLen > 0.32) { sxF *= 0.32 / sLen; syF *= 0.32 / sLen; }
        dirX += sxF;
        dirY += syF;
      }
    } else {
      const baseDX = dirX, baseDY = dirY;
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
      // R8 3-Lane Traffic Streams: outbound unloaded (+1 right), laden hauler (0 center), returning/fast scout (-1 left)
      const lane = (haulingHome && this.cargo[i] > 0.5) ? 0 : ((haulingHome || cat === CAT_EXPLORER || this.action[i] === ACT_EXPLORE) ? -1 : 1);
      if (lane !== 0 && dist > 0.018 && ridgeF <= 0.15 && this.stuckTimer[i] < 0.3) {
        const crowdN = aliN < 6 ? aliN : 6;
        const lat = lane * (0.04 + crowdN * 0.022);
        dirX += -baseDY * lat;
        dirY += baseDX * lat;
      }
      this._boidX[i] = bx;
      this._boidY[i] = by;
    }
    const norm = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    dirX /= norm; dirY /= norm;

    const chargeMult = inActiveMelee ? 1.28 : 1.0;
    const st = this.stuckTimer[i];
    const emergencyFord = haulingHome && st >= 4.2;
    const spd = baseSpeed * chargeMult * (emergencyFord ? 0.55 : 1.0);
    const rawStep = (gDist + 0.004) < (spd * dt) ? (gDist + 0.004) : (spd * dt);
    const step = rawStep > 0.0039 ? 0.0039 : rawStep;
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
  },

  _tickPlayerReplication(i, dt, cat, tier, nearDir, senescence, dir, risk, prio, autonomyBoost) {
    if (this._archiveRecall && this._archiveRecall[i] === 1) {
      this.repChannel[i] = 0;
      return;
    }
    let repSpeed = Math.min(3.0, this.mods.repMult * (nearDir ? 1.28 : 1.0) * (this.activeGambits.overclock_rep > 0 ? 2.2 : 1.0) * (this.energyBrownout ? 0.50 : 1.0));
    // R47 Focal Coherence (M2.5 only): +0.30 * kappa * s * g replication speed inside the circle
    const fcB = (this.m25 && this.m25.player) ? this._m25FcBonusAt(this.px[i], this.py[i]) : 0;
    const avAspRep = (this.m25 && this.m25.enabled && typeof this._m25AvatarAspectAt === 'function') ? this._m25AvatarAspectAt(this.px[i], this.py[i]) : -1;
    if (fcB > 0) repSpeed = Math.min(3.0, repSpeed * (1 + GAME.m25Config.fcRepBonus * fcB));
    if (avAspRep === 3) repSpeed = Math.min(3.0, repSpeed * 1.20); // R49 Nexus Loom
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

        let fidelity = Math.max(0.03, this.getFidelityFor(tier, cat, nearDir) - senescence * 0.38);
        if (fcB > 0) fidelity += GAME.m25Config.fcFidBonus * fcB; // R47: Fidelity +0.10 * kappa * s * g
        if (avAspRep === 3) fidelity += 0.08; // R49 Nexus Loom
        const stormBoost = this.weather.solarStormTimer > 0 ? 1.85 : 1.0;
        const improvChance = 0.14 * risk.improvMod * prio.emergenceMod * dir.improvMult * autonomyBoost * stormBoost * this.config.volatility;
        const roll = this.rng.improv();
        let pOut = OUT_NORMAL, pCat = spentDirector ? CAT_DIRECTOR : (cat === CAT_DIRECTOR ? CAT_COLLECTOR : cat), pTier = affordTier, dur = 2.5;

        if (roll > fidelity) {
          const chaosAdd = (this.m2 && this.m2.swarm) ? this.m2.swarm.chaosSpike : 0;
          const aberrChance = (0.35 + this.mods.aberrRisk + this._bpAnom + chaosAdd + senescence * 0.45) * risk.aberrMod * (this.activeGambits.unfiltered_mut > 0 ? 2.2 : 1.0);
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
          const tSol = dir.id === 'aggression' ? 0.42 : (this.windowNum >= 2 ? 0.24 : 0.18);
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
          const coldRevMult = (this.m4 && this.m4.enabled)
            ? (1 + coldCognitionAt(getFluxAtWorld(this, this.px[i], this.py[i])).revelationBonus)
            : 1.0;
          const revMult = (1 + this.mods.revBonus + condVolRev) * coldRevMult * (this.activeGambits.unfiltered_mut > 0 ? 3.5 : 1.0);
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
        // Equal-parity Soldier Uncommon/Rare alloy sink + Core Transmutation auto-valve (R30)
        if (pCat === CAT_SOLDIER && pOut !== OUT_ABERRATION) {
          const sIdx = Math.max(0, Math.min(4, pTier - 1));
          if (!this._canAffordSoldierExtra(sIdx, this.resources) && pTier <= 2) {
            this.transmuteCommonToUncommon(0, 1);
          }
          if (this._canAffordSoldierExtra(sIdx, this.resources)) {
            this._spendSoldierExtra(sIdx, this.resources);
          } else {
            pCat = CAT_COLLECTOR;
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
      const m4EarlyRep = Boolean(this.m25 && this.m25.enabled && this.m4 && this.m4.enabled && this.playerProbeCount < 16);
      this.repTimer[i] = m4EarlyRep ? (5.2 + this.rng.improv() * 2.8) : (12.5 + this.rng.improv() * 6.5);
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
          const autoChoice = prio.id === 'consolidate' ? 'archive' : (prio.id === 'operate' ? 'field' : 'autonomy');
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
        this.m2.twinRepCounter = (this.m2.twinRepCounter || 0) + 1;
        if (this.m2.twinRepCounter >= 3) {
          this.m2.twinRepCounter = 0;
          const twinTierIdx = Math.max(0, Math.min(4, pTier - 1));
          const twinIsDir = pCat === CAT_DIRECTOR;
          const twinIsSol = pCat === CAT_SOLDIER;
          if (this._canAffordRepTierScaled(twinTierIdx, 0.6, twinIsDir, twinIsSol)) {
            this._spendRepTierScaled(twinTierIdx, 0.6, twinIsDir, twinIsSol);
            let tx2 = Math.max(-0.94, Math.min(0.94, cx + 0.0028));
            let ty2 = Math.max(-0.84, Math.min(0.84, cy - 0.0018));
            if (geoGrid && (geoGrid[this._geoIndex(tx2, ty2)] < -0.05 || geoGrid[this._geoIndex(tx2, ty2)] > 0.48)) {
              tx2 = cx; ty2 = cy;
            }
            twinIdx = this.spawnProbe(tx2, ty2, pCat, pTier, 0, OUT_NORMAL, i);
          }
        }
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
  },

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
          const maxRvP = GAME.convergence?.rivalMaxProbes ?? 360000;
          rv.probes = Math.min(maxRvP, Math.max(physCount + 1, Math.round(rv.probes + 1)));
        } else {
          const curM = rv.logicalMultiplier || 1.0;
          const cap = physCount > 0 ? physCount : Math.max(1, this._rivalFairPhysCap);
          const logicalN = cap * curM;
          const deltaMult = (curM / cap) / (1.0 + logicalN / 120000);
          const rMaxM = GAME.convergence?.rivalMaxLogicalMult ?? 1800;
          const maxRvP = GAME.convergence?.rivalMaxProbes ?? 360000;
          rv.logicalMultiplier = Math.min(rMaxM, curM + deltaMult);
          rv.probes = Math.min(maxRvP, Math.max(physCount, Math.round(physCount * rv.logicalMultiplier)));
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
        const rvSafe = this.getSafeMilitaryShare(rv.level || 1);
        const sMult = rPers.soldierShareMult ?? 0.80;
        let sShare = Math.min(0.48, rvSafe * sMult + (this.windowNum >= 2 && rvDir?.id === 'aggression' ? 0.06 : 0));
        if (this.windowNum === 1) sShare *= 0.80;
        const eShare = sShare + (rPers.explorerShare || 0.16) * 0.70;
        const lShare = eShare + 0.12;
        const aShare = lShare + 0.10;
        let pCat = roll < sShare ? CAT_SOLDIER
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
        // Equal-parity Soldier budget & Uncommon/Rare alloy sink + Core Transmutation auto-valve (R30, R31)
        if (pCat === CAT_SOLDIER) {
          const rPhysNow = Math.max(1, rv.id < 32 ? this._factionCounts[rv.id] : 1);
          const curMil = Math.max(
            rv.id < 32 ? (this.m2.rivalDeployedAggro[rv.id] + this.m2.rivalGarrisonSoldiers[rv.id]) : 0,
            rv.id < 32 ? _rivalSoldierCounts[rv.id] : 0
          );
          const effSMult = this.windowNum === 1 ? Math.min(sMult, 0.85) : sMult;
          if ((this.windowNum === 1 && rPhysNow < 10) || (effSMult <= 1.0 && curMil + 1 > Math.floor(Math.max(rPhysNow, 0.75 * (rv.peakProbesThisWindow || rPhysNow)) * rvSafe * effSMult))) {
            pCat = CAT_COLLECTOR;
          } else {
            if (!rv.res) rv.res = { common: rv.mass || 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
            const sIdx = Math.max(0, Math.min(4, pTier - 1));
            if (!this._canAffordSoldierExtra(sIdx, rv.res) && pTier <= 2) {
              this.transmuteCommonToUncommon(rv.id, 1);
            }
            if (this._canAffordSoldierExtra(sIdx, rv.res)) {
              this._spendSoldierExtra(sIdx, rv.res);
            } else {
              pCat = CAT_COLLECTOR;
            }
          }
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
  },

  _isInsideFriendlyCoverage(fac, x, y) {
    if (fac === 0) {
      const bvs = this.bivouacs;
      if (!bvs || bvs.length === 0) return false;
      const b0 = bvs[0];
      const dy0 = y - b0.y;
      if (dy0 * dy0 <= COV_CORE_R2) {
        const ax0 = x > b0.x ? x - b0.x : b0.x - x;
        if ((ax0 <= 0.18 || ax0 >= 1.82) && _simGeoDist2(x, y, b0.x, b0.y) <= COV_CORE_R2) return true;
      }
      for (let b = 1; b < bvs.length; b++) {
        const bv = bvs[b];
        const dy = y - bv.y;
        if (dy * dy <= COV_REL_R2) {
          const ax = x > bv.x ? x - bv.x : bv.x - x;
          if ((ax <= 0.15 || ax >= 1.85) && _simGeoDist2(x, y, bv.x, bv.y) <= COV_REL_R2) return true;
        }
      }
      return false;
    }
    if (fac > 0 && fac < 255) {
      const rv = this.rivals[fac - 1];
      if (!rv || !rv.alive) return false;
      const dy0 = y - rv.y;
      if (dy0 * dy0 <= COV_CORE_R2) {
        const ax0 = x > rv.x ? x - rv.x : rv.x - x;
        if ((ax0 <= 0.18 || ax0 >= 1.82) && _simGeoDist2(x, y, rv.x, rv.y) <= COV_CORE_R2) return true;
      }
      const rels = rv.relays;
      if (rels) {
        for (let b = 0; b < rels.length; b++) {
          const rl = rels[b];
          const dy = y - rl.y;
          if (dy * dy <= COV_REL_R2) {
            const ax = x > rl.x ? x - rl.x : rl.x - x;
            if ((ax <= 0.15 || ax >= 1.85) && _simGeoDist2(x, y, rl.x, rl.y) <= COV_REL_R2) return true;
          }
        }
      }
    }
    return false;
  },

  _getVortexSlow(pxI, pyI, bivMinX, bivMaxX, bivMinY, bivMaxY, pCount) {
    if (pxI >= bivMinX && pxI <= bivMaxX && pyI >= bivMinY && pyI <= bivMaxY) {
      const bvs = this.bivouacs;
      for (let b = 0; b < bvs.length; b++) {
        const bv = bvs[b];
        const dxV = pxI - bv.x, dyV = pyI - bv.y;
        if (dxV * dxV + dyV * dyV < 0.0324) return 0.75;
      }
    }
    if (pCount > 0) {
      const pings = this.pings;
      for (let pk = 0; pk < pCount; pk++) {
        if (_simGeoDist2(pxI, pyI, pings[pk].x, pings[pk].y) < 0.0324) return 0.75;
      }
    }
    return 1.0;
  },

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
        if (this.m25 && this.m25.enabled) this._m25SwarmDebit(0);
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
  },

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

    const sw = this.m2 && this.m2.swarm;
    if (sw && (sw.activeMillSlots > 0 || sw.activeSinkSlots > 0) && sw.millId[i] !== 255) {
      const mid = sw.millId[i];
      if ((mid & 128) !== 0) {
        const s = mid & 7;
        if (s < sw.sinkPoolSize && sw.sinkActive[s]) {
          const sdx = pxI - sw.sinkCx[s], sdy = pyI - sw.sinkCy[s];
          const ang = Math.atan2(sdy, sdx) + 0.65;
          this._goalTx = sw.sinkCx[s] + Math.cos(ang) * 0.014;
          this._goalTy = sw.sinkCy[s] + Math.sin(ang) * 0.010;
          this._goalStopRad = 0.003;
          this._goalFlags = 0;
          this.action[i] = ACT_FIGHT;
          return;
        }
        sw.millId[i] = 255;
      } else if (mid < sw.millPoolSize && sw.millActive[mid]) {
        const mcx = sw.millCx[mid], mcy = sw.millCy[mid], mr = sw.millR[mid];
        const mdx = pxI - mcx, mdy = pyI - mcy;
        const ang = Math.atan2(mdy, mdx) + sw.millOmega[mid] * 0.45;
        let mtx = mcx + Math.cos(ang) * mr;
        let mty = mcy + Math.sin(ang) * mr * 0.72;
        if (!this.isAerial[i] && geoGrid) {
          const mh = geoGrid[this._geoIndex(mtx, mty)];
          if (mh < -0.05 || mh > 0.48) {
            this._releaseSwarmPool(i);
            // Fall through to normal goal resolution so probe never oscillates at a shoreline
          } else {
            this._goalTx = mtx;
            this._goalTy = mty;
            this._goalStopRad = 0.004;
            this._goalFlags = 0;
            this.action[i] = ACT_EXPLORE;
            return;
          }
        } else {
          this._goalTx = mtx;
          this._goalTy = mty;
          this._goalStopRad = 0.004;
          this._goalFlags = 0;
          this.action[i] = ACT_EXPLORE;
          return;
        }
      } else {
        sw.millId[i] = 255;
      }
    }

    if (fac === 0 && this.antMill && !this.antMill._fromPool) {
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
      this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : ROLE_CONSOLIDATION;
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
      // R24: Attach player hauler to nearby active Physarum arterial conduit (with O(1) gen snapshot)
      if (fac === 0 && !isArchiveRecall && sw && sw.arteryActiveCount > 0 && sw.routeEdge[i] < 0 && ((i + this._tickSeq) & 3) === 0) {
        const actCnt = sw.arteryActiveCount < 16 ? sw.arteryActiveCount : 16;
        const actEdges = sw.activeEdges;
        for (let k = 0; k < actCnt; k++) {
          const e = actEdges[k];
          if (sw.aeState[e] !== 1) continue;
          const a = sw.aeA[e], b = sw.aeB[e];
          const mx = (sw.anX[a] + sw.anX[b]) * 0.5, my = (sw.anY[a] + sw.anY[b]) * 0.5;
          const ex = pxI - mx, ey = pyI - my;
          if (ex * ex + ey * ey <= 0.0144) {
            sw.routeEdge[i] = e;
            sw.routeGen[i] = sw.aeGen[e];
            break;
          }
        }
      }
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
      this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : ROLE_COLLECTION;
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
      const isAggDir = this.windowDirective === 'aggression';
      // 1) Explicit HIGH priority ping (tierIdx === 2) focuses orbital / W4+ Aggression player Soldiers on commanded target first
      if (pCount > 0 && (sAerial || (isAggDir && this.windowNum >= 4))) {
        let bestHigh = null, bestHighD2 = Infinity;
        for (let pk = 0; pk < pCount; pk++) {
          const p = pings[pk];
          if (p.tierIdx !== 2) continue;
          const d2 = _simGeoDist2(p.x, p.y, pxI, pyI);
          if (d2 < bestHighD2 && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, p.x, p.y) <= 1)) {
            bestHighD2 = d2; bestHigh = p;
          }
        }
        if (bestHigh && bestHighD2 > 0.0049) {
          this.patrolX[i] = 99; this.patrolY[i] = 99;
          const sAng = i * 2.39996;
          tx = bestHigh.x + Math.cos(sAng) * 0.010;
          ty = bestHigh.y + Math.sin(sAng) * 0.012;
          if (!sAerial && geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) {
            this._clampPassableScalar(bestHigh.x, bestHigh.y, pxI, pyI, false);
            tx = this._snapX; ty = this._snapY;
          }
          this.role[i] = ROLE_AGGRESSION; this.action[i] = ACT_FIGHT;
          this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.006; this._goalFlags = 4;
          return;
        }
      }
      let siegeRv = null, bestRvD2 = (isAggDir && (sAerial || this.windowNum >= 4)) ? 0.45 : 0.0676;
      const maxBlockRv = (isAggDir && this.windowNum >= 4) ? 1 : 0;
      for (let r = 0; r < numRivals; r++) {
        const rvC = this.rivals[r];
        if (!this.isRivalHostile(rvC) || !this.isRevealed(rvC.x, rvC.y)) continue;
        const d2 = _simGeoDist2(rvC.x, rvC.y, pxI, pyI);
        if (d2 < bestRvD2 && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, rvC.x, rvC.y) <= maxBlockRv)) {
          bestRvD2 = d2; siegeRv = rvC;
        }
      }
      if (siegeRv) {
        this.patrolX[i] = 99; this.patrolY[i] = 99;
        const sAng = i * 2.39996 + this.totalTime * 0.4;
        tx = siegeRv.x + Math.cos(sAng) * 0.012;
        ty = siegeRv.y + Math.sin(sAng) * 0.009;
        if (!sAerial && geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) { tx = siegeRv.x; ty = siegeRv.y; }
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
          const maxBlk = 1;
          if ((d2 < pullR * pullR || p.tierIdx === 2) && (sAerial || !geoGrid || this._blockedMidpoints(pxI, pyI, p.x, p.y) <= maxBlk)) {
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
            if (!sAerial && geoGrid && (geoGrid[this._geoIndex(tx, ty)] < -0.05 || geoGrid[this._geoIndex(tx, ty)] > 0.48)) {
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
        this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : (this.targetNode[i] < 0 || cat === CAT_EXPLORER || this.windowDirective === 'expansion' ? ROLE_EXPANSION : ROLE_COLLECTION);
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
      this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : ROLE_COLLECTION;
      this.action[i] = ACT_SIPHON;
      const dvx = vt.x - pxI, dvy = vt.y - pyI;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = 0.0065;
      this._goalFlags = (dvx * dvx + dvy * dvy <= 0.00007225) ? 1 : 0;
      return;
    }

    if (nIdx >= 0 && nIdx < nodesLen && nodes[nIdx].amount > 0.1) {
      const nd = nodes[nIdx];
      const dnx0 = nd.x - pxI, dny0 = nd.y - pyI;
      const ndD2 = dnx0 * dnx0 + dny0 * dny0;
      const improvActive = this.improvTimer[i] > 0;
      if (fac === 0 && cat === CAT_EXPLORER && this.isRevealed(nd.x, nd.y)) {
        // R6 Universal Plasticity: Explorers harvest/haul when near an active vein and reserves/directive/improv call for collection
        const wantCollect = this.resources.common < 22 || improvActive || (this.windowDirective === 'collection' && (i & 1) === 0);
        const nearVein = ndD2 <= 0.0144;
        if (!(wantCollect && nearVein) && (this.windowDirective === 'expansion' || (i & 1) === 1)) {
          this._assignExplorerFrontier(i);
          this.role[i] = improvActive ? ROLE_IMPROVISATION : ROLE_EXPANSION;
          this.action[i] = ACT_EXPLORE;
          this._goalTx = this.patrolX[i]; this._goalTy = this.patrolY[i]; this._goalStopRad = 0.012; this._goalFlags = 2;
          return;
        }
      }
      // R6 Universal Plasticity: Collectors/Directors/Logistics/Architects explore uncharted edges under Expansion or Improvisation when reserves are healthy
      if (fac === 0 && cat !== CAT_EXPLORER && cat !== CAT_SOLDIER && (this.windowDirective === 'expansion' || improvActive)
          && this.resources.common >= 30 && ((i & 7) === 0 || (improvActive && (i & 3) === 0))) {
        this._assignExplorerFrontier(i);
        this.role[i] = improvActive ? ROLE_IMPROVISATION : ROLE_EXPANSION;
        this.action[i] = ACT_EXPLORE;
        this._goalTx = this.patrolX[i]; this._goalTy = this.patrolY[i]; this._goalStopRad = 0.012; this._goalFlags = 2;
        return;
      }
      const m25Flush = Boolean(this.m25 && this.m25.enabled);
      const rSlot = (m25Flush ? 0.0014 : 0.0026) * (nd.size || 1.0);
      tx = nd.x + SIM_SLOT_COS[i] * rSlot;
      ty = nd.y + SIM_SLOT_SIN[i] * (rSlot * 0.68);
      if (!this.isAerial[i] && geoGrid) {
        const sh = geoGrid[this._geoIndex(tx, ty)];
        if (sh < -0.05 || sh > 0.48) { tx = nd.x; ty = nd.y; }
      }
      stopRad = m25Flush ? 0.0028 : Math.max(0.0055, Math.min(0.010, 0.0055 * (nd.size || 1.0)));
      const dReach = m25Flush ? (this.action[i] === ACT_HARVEST ? 0.0062 : 0.0044) : (stopRad + 0.0025);
      const atNode = (ndD2 <= dReach * dReach);
      this.role[i] = improvActive ? ROLE_IMPROVISATION : (atNode || cat !== CAT_EXPLORER || this.windowDirective === 'collection' ? ROLE_COLLECTION : ROLE_EXPANSION);
      this.action[i] = (cat === CAT_EXPLORER && !atNode && this.windowDirective !== 'collection' && !improvActive) ? ACT_EXPLORE : ACT_HARVEST;
      this._goalTx = tx; this._goalTy = ty; this._goalStopRad = stopRad;
      this._goalFlags = atNode ? 1 : 0;
      return;
    }

    if (fac === 0) {
      this._assignExplorerFrontier(i);
      this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : ROLE_EXPANSION;
      this.action[i] = ACT_EXPLORE;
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
  },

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
    const aLen = this._internal.activeLen;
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
    const gridHead = this._gridHead, gridNext = this._gridNext;
    const gridContested = this._gridContested, trailGrid = this._trailGrid;
    const geoGrid = this._geoGrid, geoRidgeF = this._geoRidgeFactor, geoRidgeNX = this._geoRidgeNX, geoRidgeNY = this._geoRidgeNY;
    const rivals = this.rivals, rivalDirs = this._rivalDirs, nodeCounts = this._nodeCounts;
    const nodeHarvCounts = this._nodeHarvCounts, isRatchetAnchor = this._isRatchetAnchor, archiveRecall = this._archiveRecall;
    const nodes = this.nodes, nodesLen = nodes.length, vents = this.vents, ventsLen = vents.length;
    const pings = this.pings, pCount = pings.length;
    const bpEff = this._bpEff, tickSeq = this._tickSeq;
    const pSpeedBase = Math.min(2.0, (sp.speedMult || 1.0) * (1 + this.mods.speedBonus));
    const pHaulMult = dir.haulCapMult + this.mods.haulCapFlat;
    const pBaseRepSpd = Math.min(3.0, this.mods.repMult * (this.activeGambits.overclock_rep > 0 ? 2.2 : 1.0) * (this.energyBrownout ? 0.50 : 1.0));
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
    const pFrag = (this.m25 && this.m25.enabled && this.m25.engines && this.m25.engines.myceliaFrag) ? this.m25.engines.myceliaFrag[0] : 0;
    const pDirHarv = Math.min(3.0, dir.harvestMult * (1 + this.mods.harvestFlat)) * (pFrag > 0 ? Math.max(0.1, 1 - pFrag) : 1.0);
    const pRatchet = this.mods.ratchetUnlock;
    const pRatchetExp = this.mods.ratchetExp;
    const pRingExp = GAME.synergy.ringelmannExponent;
    const rvEffBp = 1.0 + Math.min(1.2, Math.max(0, this.windowNum - 1) * 0.12);
    const m4On = Boolean(this.m4 && this.m4.enabled);
    const pAppXpMul = m4On
      ? (0.22 * this.mods.xpGainMult * (this.activeGambits.unfiltered_mut > 0 ? 2.0 : 1.0))
      : (0.22 * prio.appliedXpMult * this.mods.xpGainMult * (this.activeGambits.unfiltered_mut > 0 ? 2.0 : 1.0));
    const pBridgeDepth = this.mods.bridgeSpan ? -0.20 : -0.14;
    const maxMinPassH = pBridgeDepth > -0.05 ? pBridgeDepth : -0.05;
    const aspectLut = pkGetAspectLut(SIM_COS_LAT, SIM_X_ASPECT, SIM_GEO_H);
    const timeWeaveBase = this.totalTime * 2.1;
    const hasSynergyWork = pRatchet || this.playerProbeCount >= 3 || this.fxRipples.length < 10 || this.wrecks.length > 0 || this.blackBoxes.length > 0 || pCount > 0;
    const reqAllowPush = allowRivalPush ? 1 : 0;
    const antMillActive = this.antMill !== null && !this.antMill._fromPool;
    const sw = this.m2.swarm;
    const swMillId = sw.millId;
    const swRouteEdge = sw.routeEdge;
    const swAeSpd = sw.aeSpeedMul;
    const swShimMark = sw.shimCellMark;
    const swHasInfect = sw.infectCount !== 0;
    const swHasEliteFlags = (sw.shutdownCount | sw.sinkCdCount | sw.baseHeatCount) !== 0;
    const m25Flags = (this.m25 && this.m25.enabled)
      ? ((GAME.m25x.quarries && this.m25.presence ? 1 : 0) | (GAME.m25x.flow ? 2 : 0))
      : 0;
    // R45: player probes follow the doctrine of their flow cell (faction 0 = first M25_FLOW_CELLS entries)
    const docF = (this.m25 && this.m25.enabled && GAME.m25x.presence && this.m25.presence) ? this.m25.presence.docCell : null;
    // D72 parity-strided half-rate integration engages at >= 16,384 active probes (0 behavior change below 16,384)
    const highDensity = aLen >= PK_HIGH_DENSITY_THRESHOLD;
    const hdParity = tickSeq & 1;
    const stepDt = highDensity ? dt * 2 : dt;
    const cadenceMask = highDensity ? 31 : (aLen >= 900 ? 15 : 7);
    const buildMask = highDensity ? 31 : 15;
    const scaLimit = highDensity ? 2.4 : 0.6;
    if (highDensity) f64[0] = stepDt;
    let bivMinX = 2, bivMaxX = -2, bivMinY = 2, bivMaxY = -2;
    if (vortexActive) {
      const bvs = this.bivouacs;
      for (let b = 0; b < bvs.length; b++) {
        const bx = bvs[b].x, by = bvs[b].y;
        if (bx < bivMinX) bivMinX = bx; if (bx > bivMaxX) bivMaxX = bx;
        if (by < bivMinY) bivMinY = by; if (by > bivMaxY) bivMaxY = by;
      }
      bivMinX -= 0.181; bivMaxX += 0.181; bivMinY -= 0.181; bivMaxY += 0.181;
    }

    for (let ai = 0; ai < aLen; ai++) {
      const i = activeIds[ai];
      if (highDensity && ((i & 1) !== hdParity)) continue;
      if (!alive[i]) continue;
      const fac = factionArr[i];
      const cat = catArr[i];
      const tier = tierArr[i];
      const rv = (fac > 0 && fac < 255) ? rivals[fac - 1] : null;
      let pRisk = risk, pPrio = prio;
      if (docF !== null && fac === 0) {
        const dc = docF[worldToFlowCell(px[i], py[i])];
        pRisk = DOC_RISK[dc];
        pPrio = DOC_PRIO[dc];
      }

      if ((swHasInfect || (swHasEliteFlags && (tier >= 4 || cat === CAT_DIRECTOR))) && this._tickProbeSwarmFlags(i, fac, cat, tier, stepDt)) continue;

      // 1. Finite lifespan & moving fog reveal
      let senescence = 0;
      const newAge = age[i] + stepDt;
      age[i] = newAge;
      if (fac === 0) {
        const ma = maxAge[i];
        const lifeRatio = newAge / (ma > 1 ? ma : 1);
        if (lifeRatio > 0.72) {
          senescence = this._handlePlayerSenescence(i, stepDt, cat, tier, lifeRatio, pRisk);
          if (senescence < 0) continue;
        }
        if (!highDensity || ((i + tickSeq) & 7) === 0) {
          const fdx = px[i] - lastFogX[i], fdy = py[i] - lastFogY[i];
          if (fdx * fdx + fdy * fdy >= 0.000225) {
            lastFogX[i] = px[i]; lastFogY[i] = py[i];
            this.revealFog(px[i], py[i], this._probeFogRadius(i, dir));
          }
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
        this._tickAberrationProbe(i, stepDt, probeGx[i], probeGy[i], localFocusA);
        continue;
      }

      // 2. Replete battery fast-exit (player only)
      if (fac === 0 && isReplete[i]) {
        const repAng = i * 1.7;
        const nx = px[i] + (this.bivouacs[0].x + Math.cos(repAng) * 0.0068 - px[i]) * Math.min(1, stepDt * 2);
        const ny = py[i] + (this.bivouacs[0].y + Math.sin(repAng) * 0.0044 - py[i]) * Math.min(1, stepDt * 2);
        if (!geoGrid || (geoGrid[this._geoIndex(nx, ny)] >= -0.05 && geoGrid[this._geoIndex(nx, ny)] <= 0.48)) {
          px[i] = nx; py[i] = ny;
        }
        vx[i] = 0; vy[i] = 0; action[i] = ACT_SIPHON; stuckTimer[i] = 0;
        continue;
      }

      // 3. Channeling replication ultra-fast-path (~15 ns/probe! skips goal/move/combat/build)
      const rcVal = repChannel[i];
      if (rcVal > 0) {
        if (fac === 0 && archiveRecall && archiveRecall[i] === 1) {
          repChannel[i] = 0;
        } else {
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
            const pRepSpd = nearDirC ? Math.min(3.0, pBaseRepSpd * 1.28) : pBaseRepSpd;
            const nextCh = rcVal + stepDt * (pRepSpd > 0.6 ? pRepSpd : 0.6);
            if (nextCh < repDuration[i]) repChannel[i] = nextCh;
            else this._tickPlayerReplication(i, stepDt, cat, tier, nearDirC, senescence, dir, pRisk, pPrio, autonomyBoost);
          } else if (rv && rv.alive) {
            const rSpd = rv._repSpeed;
            const nextCh = rcVal + stepDt * (rSpd > 0.6 ? rSpd : 0.6);
            if (nextCh < repDuration[i]) repChannel[i] = nextCh;
            else this._tickRivalReplication(i, stepDt, tier, rv, rivalDirs[fac - 1], rv.species || rv.archetype);
          }
          continue;
        }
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
            const pullR = p.pullRad || this.getPingPullRadius(p);
            const dyP = pyI - p.y;
            if (dyP * dyP < pullR * pullR) {
              let dxP = pxI - p.x;
              if (dxP > 1.0) dxP -= 2.0; else if (dxP < -1.0) dxP += 2.0;
              if (dxP * dxP * 2.56 + dyP * dyP < pullR * pullR) {
                const lf = 1 - p.delegation;
                if (lf > localFocus) localFocus = lf;
              }
            }
          }
        }
        if (cat !== CAT_DIRECTOR && dirLen > 0 && repTimer[i] <= 1.2) {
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
      if (!haulingHome && !siphoningVent && action[i] === ACT_HARVEST && (cat !== CAT_SOLDIER || fac > 0)) {
        const tn = targetNode[i];
        if (tn >= 0 && tn < nodesLen) {
          const nd = nodes[tn];
          if (nd.amount > 0.1) {
            const dnx = nd.x - pxI, dny = nd.y - pyI;
            const d2 = dnx * dnx + dny * dny;
            if ((m25Flags & 1) === 0 ? (d2 <= 0.000156) : this._m25CanContactHarvest(d2, nd)) {
              vx[i] = 0; vy[i] = 0; ang[i] *= 0.85; stuckTimer[i] = 0;
              prevCheckX[i] = pxI; prevCheckY[i] = pyI;
              const harvN = nodeHarvCounts ? nodeHarvCounts[tn] : nodeCounts[tn];
              const crowd = fac === 0 ? (harvN > 1 ? harvN : 1) : 1;
              const isLinkedRatchet = fac === 0 && pRatchet && (chainPrev[i] >= 0 || (isRatchetAnchor && isRatchetAnchor[i] === 1));
              const exp = isLinkedRatchet ? pRatchetExp : pRingExp;
              const crowdMul = crowd === 1 ? 1.0 : ((!isLinkedRatchet && crowd < 65) ? _RING_LUT[crowd] : Math.pow(crowd, exp - 1));
              const chainBonus = isLinkedRatchet ? 1.10 : 1.0;
              const dirHarv = fac === 0 ? pDirHarv : (rv ? rv._dirHarvestMult : 1.0);
              const effBp = fac === 0 ? bpEff : rvEffBp;
              const avAspH = (fac === 0 && (m25Flags & 1) !== 0 && typeof this._m25AvatarAspectAt === 'function') ? this._m25AvatarAspectAt(pxI, pyI) : -1;
              const avHarvMul = avAspH === 0 ? 1.25 : 1.0; // R49 Quarry Sovereign
              const rate = gameRes[nd.tier].baseYield * tMult * statYield[i] * (cat === CAT_COLLECTOR ? 1.30 : 1.0) * dirHarv * crowdMul * chainBonus * effBp * avHarvMul * (outcomeArr[i] === OUT_ANOMALY ? 0.65 : 1.0);
              const pulled = nd.amount < rate * stepDt ? nd.amount : rate * stepDt;
              nd.amount -= pulled;
              const prevMass = this.remainingPlanetMass;
              this.remainingPlanetMass = prevMass > pulled ? prevMass - pulled : 0;
              if (this.space && this.space.unlocked) {
                this.space.ledger.surfaceExtractedMass += (prevMass - this.remainingPlanetMass);
              }
              cargo[i] += pulled;
              cargoType[i] = nd.tier;
              if ((m25Flags & 1) !== 0 && pulled > 0 && ((this.m25.tick + i) & 31) === 0) {
                this._m25ExcavateQuarry(nd, fac);
              }
              if (nd.owner === -1) nd.owner = fac;
              else if (nd.owner !== fac) nd.contested = true;
              if (fac === 0) {
                const avXpMul = avAspH === 4 ? 1.25 : 1.0; // R49 Oracle Catalyst
                if (m4On) {
                  if (prio.id === 'self') {
                    const xpInPlace = pulled * pAppXpMul * avXpMul;
                    this.appliedXp += xpInPlace;
                    this.m4.volatileXp = (this.m4.volatileXp || 0) + xpInPlace;
                  } else {
                    xpCarry[i] += pulled * (0.12 + 0.22) * avXpMul;
                  }
                } else {
                  this.appliedXp += pulled * pAppXpMul * avXpMul;
                  xpCarry[i] += pulled * 0.12 * avXpMul;
                }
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
        const isSoldierCached = cat === CAT_SOLDIER && ((i + tickSeq) & cadenceMask) !== 0;
        const canUseCachedGoal = (gf & 8) !== 0 && !siphoningVent && !isArchiveRecall && !(fac === 0 && antMillActive)
          && swMillId[i] === 255
          && (((gf & 16) !== 0) === haulingHome)
          && (
            (cat === CAT_SOLDIER && isSoldierCached && !haulingHome) ||
            (cat !== CAT_SOLDIER && ((i + tickSeq) & cadenceMask) !== 0 && (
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
            const dReach = (m25Flags & 1) !== 0 ? (action[i] === ACT_HARVEST ? 0.0062 : 0.0044) : (stopRad + 0.0025);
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

        if (improvTimer[i] > 0) improvTimer[i] = improvTimer[i] > stepDt ? improvTimer[i] - stepDt : 0;
        const dx = tx - pxI, dy = ty - pyI;
        const dist2 = dx * dx + dy * dy;

        if (!arrivedDirect && dist2 > stopRad * stopRad) {
          let speedMod = fac === 0 ? (pBrownoutMul * solarStormSpeed) : 1.0;
          if (isArchiveRecall) speedMod *= 1.35;
          if (fac === 0 && cargoType[i] === CARGO_SALVAGE && pSalvageSlow > 0) speedMod *= (1 - pSalvageSlow);
          if (localStormActive && !(fac === 0 && pStormImmune)) {
            const ldx = pxI - localStorm.x, ldy = pyI - localStorm.y;
            if (ldx * ldx + ldy * ldy < localStormR2) speedMod *= 0.65;
          }
          const trailBoost = (fac === 0 && trailGrid[cell] === 1) ? playerTrailMul : 1.0;
          const spModSpeed = fac === 0 ? pSpeedBase : (rv ? rv._speedMult : 1.0);
          const expSpeedBoost = (cat === CAT_EXPLORER && ((fac === 0 && dirIsExp) || (rvDir && rvDir.id === 'expansion'))) ? 1.25 : 1.0;
          const improvBoost = improvTimer[i] > 0 ? 1.28 : 1.0;

          let vortexSlow = (vortexActive && fac > 0)
            ? this._getVortexSlow(pxI, pyI, bivMinX, bivMaxX, bivMinY, bivMaxY, pCount)
            : 1.0;
          if (fac === 0) {
            vortexSlow *= swAeSpd[swRouteEdge[i] + 1];
          } else if (gridContested[cell] === 1) {
            vortexSlow *= (swShimMark[cell] === sw.shimMarkTag ? 0.82 : 1.0);
          }

          const aerial = isAerial[i] === 1;
          const ridgeF = aerial ? 0 : geoRidgeF[pGeoIdx];
          const ridgeNX = aerial ? 0 : geoRidgeNX[pGeoIdx];
          const ridgeNY = aerial ? 0 : geoRidgeNY[pGeoIdx];
          const gh = !aerial ? geoGrid[pGeoIdx] : 0.1;
          const marineCapable = (m25Flags & 1) !== 0 && isMarineCapableProbe(cat, tier, fac === 0 ? (this.playerSpecies?.id || '') : (rv?.species?.id || ''));
          const geoDrag = ((gh < -0.04 && !marineCapable) || gh > 0.48) ? 0.72 : 1.0;
          const avSpdMul = (fac === 0 && (m25Flags & 1) !== 0 && typeof this._m25AvatarAspectAt === 'function' && this._m25AvatarAspectAt(pxI, pyI) === 2) ? 1.20 : 1.0; // R49 Wayfinder Engine
          const baseSpeed = (0.0112 + (cat === CAT_EXPLORER ? 0.0038 : 0) + (cat === CAT_LOGISTIC ? 0.0024 : 0) + (cat === CAT_SOLDIER ? 0.0018 : 0))
            * speedMod * expSpeedBoost * improvBoost * trailBoost * spModSpeed * (1 - ridgeF * 0.28) * geoDrag * statSpeed[i] * vortexSlow * avSpdMul;

          // 6. Clean-Room Hyper-Optimized Open-Land Uncontested Fast-Mover (sqrt-free weave, LUT aspect, reciprocal scale)
          const isCont = gridContested[cell] === 1;
          const scaNext = stuckCheckAge[i] + stepDt;
          if (!isCont && stuckTimer[i] < 0.8 && ((i + tickSeq) & cadenceMask) !== 0) {
            const lutOff = ggy << 1;
            const xAspect = aspectLut[lutOff];
            const invXAspect = aspectLut[lutOff + 1];
            const gDx = dx * xAspect;
            const gDistRaw = Math.sqrt(gDx * gDx + dy * dy);
            const invGDist = gDistRaw === 0 ? 1e6 : (1.0 / gDistRaw);
            let dirX = gDx * invGDist, dirY = dy * invGDist;
            if ((m25Flags & 2) !== 0 && !aerial && haulingHome && this._m25SteerFlow(fac, pxI, pyI)) {
              dirX = dirX * 0.35 + _m25FlowOut.dx * 0.65;
              dirY = dirY * 0.35 + _m25FlowOut.dy * 0.65;
            }
            if (ridgeF > 0.15) {
              const s = (dirX * ridgeNX + dirY * ridgeNY) >= 0 ? 0.28 : -0.28;
              dirX = dirX * 0.72 + ridgeNX * s;
              dirY = dirY * 0.72 + ridgeNY * s;
            }
            const weaveAmp = dist2 < PK_WEAVE_DIST2_THRESH ? 0.04 : 0.10;
            const weave = SIM_SIN_LUT[(((timeWeaveBase + i * 1.73) * SIM_RAD_TO_LUT) | 0) & 255] * weaveAmp;
            // R8 3-Lane Traffic Streams: outbound unloaded (+1 right), laden hauler (0 center), returning/fast scout (-1 left)
            let laneX = 0, laneY = 0;
            const lane = (haulingHome && cargo[i] > 0.5) ? 0 : ((haulingHome || cat === CAT_EXPLORER || action[i] === ACT_EXPLORE) ? -1 : 1);
            if (lane !== 0 && dist2 > 0.000324 && ridgeF <= 0.15 && stuckTimer[i] < 0.3) {
              let crowdN = 0;
              let cj = gridHead[cell];
              while (cj !== -1 && crowdN < 6) {
                if (cj !== i) crowdN++;
                cj = gridNext[cj];
              }
              const lat = lane * (0.04 + crowdN * 0.022);
              laneX = -dirY * lat;
              laneY = dirX * lat;
            }
            const wx = dirX - dirY * weave + boidX[i] + laneX;
            const wy = dirY + dirX * weave + boidY[i] + laneY;
            const normRaw = Math.sqrt(wx * wx + wy * wy);
            const invNorm = normRaw === 0 ? 1.0 : (1.0 / normRaw);
            dirX = wx * invNorm; dirY = wy * invNorm;
            const spdDt = baseSpeed * stepDt;
            const step = spdDt < 0.0039 ? spdDt : 0.0039;
            let wDirX = dirX * invXAspect;
            let wDirY = dirY;
            let nextX = pxI + wDirX * step; if (nextX < -0.95) nextX = -0.95; else if (nextX > 0.95) nextX = 0.95;
            let nextY = pyI + wDirY * step; if (nextY < -0.85) nextY = -0.85; else if (nextY > 0.85) nextY = 0.85;
            if (!aerial) {
              let ngx = ((nextX + 1.0) * 128) | 0; if (ngx < 0) ngx = 0; else if (ngx > 255) ngx = 255;
              let ngy = ((nextY + 0.85) * 112.94) | 0; if (ngy < 0) ngy = 0; else if (ngy > 191) ngy = 191;
              const nIdxGeo = (ngy << 8) | ngx;
              const ngh = geoGrid[nIdxGeo];
              if (ngh > 0.48 || ngh < maxMinPassH) {
                const bDepth = fac === 0 ? pBridgeDepth : -0.14;
                const minPassH = chainPrev[i] >= 0 ? bDepth : -0.05;
                if (ngh < minPassH || ngh > 0.48) {
                  const wNorm = Math.sqrt(wDirX * wDirX + wDirY * wDirY) || 1;
                  f64[1] = wDirX / wNorm; f64[2] = wDirY / wNorm; f64[3] = step * wNorm;
                  f64[4] = nextX; f64[5] = nextY; f64[6] = minPassH; f64[7] = 0.48; f64[9] = bDepth;
                  this._resolveWallOrBridge(i, fac, cat, nIdxGeo, pGeoIdx, cgx, cgy);
                  wDirX = f64[1] * wNorm; wDirY = f64[2] * wNorm; nextX = f64[4]; nextY = f64[5];
                }
              }
            }
            const vxi = wDirX * baseSpeed;
            vx[i] = vxi; vy[i] = wDirY * baseSpeed;
            px[i] = nextX; py[i] = nextY;
            const aCl = vxi * xAspect * 8.5;
            ang[i] = aCl < -0.12 ? -0.12 : (aCl > 0.12 ? 0.12 : aCl);
            if (scaNext >= scaLimit) {
              const mdx = (nextX - prevCheckX[i]) * xAspect, mdy = nextY - prevCheckY[i];
              const minMove = baseSpeed * scaNext * 0.35;
              const mm = minMove > 0.0020 ? minMove : 0.0020;
              let nst;
              if (mdx * mdx + mdy * mdy < mm * mm) nst = stuckTimer[i] + scaNext;
              else { nst = stuckTimer[i] - scaNext * 1.5; if (nst < 0) nst = 0; }
              stuckTimer[i] = nst;
              prevCheckX[i] = nextX;
              prevCheckY[i] = nextY;
              stuckCheckAge[i] = 0;
              if (nst >= 1.2) {
                f64[10] = nextX; f64[11] = nextY;
                this._recoverStuckProbe(i, fac, cat, (haulingHome ? 1 : 0) | (isSiegeMove ? 2 : 0));
              }
            } else {
              stuckCheckAge[i] = scaNext;
            }
          } else {
            f64[1] = dx; f64[2] = dy; f64[3] = Math.sqrt(dist2); f64[4] = baseSpeed;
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
          if (m4On && cargo[i] > 0 && cargoType[i] !== CARGO_ENERGY) {
            addDeposit(this.m4.depositPool, { x: pxI, y: pyI, mass: cargo[i], xp: 0, flags: FLAG_WRECK, owner: fac });
            cargo[i] = 0;
          }
          const pulled = vt.output * this.mods.ventMult * tMult * statYield[i] * bpEff * stepDt;
          cargo[i] += pulled;
          cargoType[i] = CARGO_ENERGY;
          xpCarry[i] += pulled * 0.10;
        } else {
          this._harvestProbeNode(i, fac, cat, tier);
        }
      }

      if (fac === 0) {
        if (localFocus > 0.15) {
          this.observedFunctions[this.role[i]] += localFocus * stepDt;
          this.observedCategories[cat] += localFocus * stepDt;
        }
        if (hasSynergyWork && (highDensity ? (((i + tickSeq) & 15) === 0) : (((i + tickSeq) & 3) === 0))) {
          f64[8] = localFocus;
          this._tickPlayerSynergies(i, cat, cgx, cgy, haulingHome ? 1 : 0, pRisk);
        }
      }

      // O(1) Precomputed _gridContested Combat Gate (exact 3x3 match -> skips ~99% of probes in 1 byte read!)
      if (gridContested[cell] === 1 && (!highDensity || ((i + tickSeq) & 3) === 0)) {
        this._resolveProbeCombat(i, fac, cat, tier, cgx, cgy);
        if (!alive[i]) continue;
      }

      // Automated Structure Construction (staggered 1/16 probes per tick, 1/32 at high density)
      if (!isAerial[i] && ((i + tickSeq) & buildMask) === 0) {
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
        const pRepSpd = nearDir ? Math.min(3.0, pBaseRepSpd * 1.28) : pBaseRepSpd;
        const nt = repTimer[i] - stepDt * pRepSpd;
        const clampedNt = nt < -10 ? -10 : nt;
        repTimer[i] = clampedNt;
        if (clampedNt <= 0 && resources.common >= minRepCommon) {
          const actNow = this.action[i];
          if (actNow === ACT_HARVEST || actNow === ACT_SIPHON || this.playerProbeCount < 40 || clampedNt <= -8.0) {
            this._tickPlayerReplication(i, stepDt, cat, tier, nearDir, senescence, dir, pRisk, pPrio, autonomyBoost);
          }
        }
      } else if (rv && rv.alive) {
        const nt = repTimer[i] - stepDt * rv._repSpeed;
        if (nt <= 0) {
          repTimer[i] = 0;
          if ((rv.mass || 0) >= 3 + tier * 2.8) {
            this._tickRivalReplication(i, stepDt, tier, rv, rvDir, rv.species || rv.archetype);
          }
        } else {
          repTimer[i] = nt;
        }
      }
    }
    if (highDensity) f64[0] = dt;

    // Strided stationary/working player probe liveVision keepalive (full sweep ~2.2s, zero RNG!)
    const pLen = this._internal.playerLen;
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
};
