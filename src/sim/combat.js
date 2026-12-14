import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ROLE_AGGRESSION, ROLE_IMPROVISATION,
  ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  CARGO_ENERGY, CARGO_SALVAGE
} from './state.js';
import { SIM_LAT_SCALE, SIM_X_ASPECT, _simGeoDist2 } from './grid.js';
import { worldToFlowCell } from './m25.js';
import { CELLFX_QUARRY_COVER } from './m25_presence.js';
import { destroyHeliostat } from './m4.js';

// Single M2.5 defender-advantage clamp: defAdv = min(4.0, product of all defensive multipliers)
export function computeM25ClampedDefAdv(
  homeMult = 1.0,
  chokeMult = 1.0,
  plateIntegrity = 0,
  quorumLocked = false,
  hasQuarryCover = false,
  shimEvasionBonus = 0
) {
  let prod = 1.0;
  if (homeMult > 1.0) prod *= homeMult;
  if (chokeMult > 1.0) prod *= chokeMult;
  if (plateIntegrity > 0) {
    const pFrac = Math.max(0, Math.min(1, plateIntegrity / 100));
    prod *= 1.0 / (1.0 - 0.30 * pFrac);
  }
  if (quorumLocked) prod *= 1.25;
  if (hasQuarryCover) prod *= 1.15;
  if (shimEvasionBonus > 0 && shimEvasionBonus < 0.9) {
    prod *= 1.0 / (1.0 - shimEvasionBonus);
  }
  return prod > 4.0 ? 4.0 : prod;
}

const _m25DefOut = { defI: 1.0, defJ: 1.0 };

export const combatMethods = {
  _resolveM25CombatDef(i, j, fac, fJ, cat, pxI, pyI, pxJ, pyJ, rv, rvJ, inChoke, sw, homeDef) {
    let homeI = 1.0, homeJ = 1.0;
    if (fac === 0 && this.bivouacs && this.bivouacs[0]) {
      const r0 = Math.max(0.068, this.getTerritoryRadius(0));
      if (_simGeoDist2(pxI, pyI, this.bivouacs[0].x, this.bivouacs[0].y) <= r0 * r0) homeI = homeDef;
    } else if (rv && rv.alive) {
      const rA = Math.max(0.065, this.getTerritoryRadius(fac));
      if (_simGeoDist2(pxI, pyI, rv.x, rv.y) <= rA * rA) homeI = homeDef;
    }
    if (fJ === 0 && this.bivouacs && this.bivouacs[0]) {
      const r0 = Math.max(0.068, this.getTerritoryRadius(0));
      if (_simGeoDist2(pxJ, pyJ, this.bivouacs[0].x, this.bivouacs[0].y) <= r0 * r0) homeJ = homeDef;
    } else if (rvJ && rvJ.alive) {
      const rB = Math.max(0.065, this.getTerritoryRadius(fJ));
      if (_simGeoDist2(pxJ, pyJ, rvJ.x, rvJ.y) <= rB * rB) homeJ = homeDef;
    }
    let chokeI = 1.0, chokeJ = 1.0;
    if (inChoke) {
      if (fac === 0 && cat === CAT_SOLDIER && this.mods.chokeBonus > 0) {
        chokeI = Math.min(2.6, 1 + this.mods.chokeBonus) / 0.65;
      } else if (fac > 0 && fac < 255 && cat === CAT_SOLDIER && (rv?.mods?.chokeBonus || 0) > 0) {
        chokeI = Math.min(2.6, 1 + rv.mods.chokeBonus) / 0.65;
      }
      if (fJ === 0 && this.cat[j] === CAT_SOLDIER && this.mods.chokeBonus > 0) {
        chokeJ = Math.min(2.6, 1 + this.mods.chokeBonus) / 0.65;
      } else if (fJ > 0 && fJ < 255 && this.cat[j] === CAT_SOLDIER && rvJ && (rvJ.mods?.chokeBonus || 0) > 0) {
        chokeJ = Math.min(2.6, 1 + rvJ.mods.chokeBonus) / 0.65;
      }
    }
    let shimBonusI = 0, shimBonusJ = 0;
    if (sw && sw.shimActiveCount > 0) {
      const nowT = this.totalTime;
      const evasDur = GAME.swarm.shimEvasionDurSec;
      if (nowT - sw.shimT[j] <= evasDur) shimBonusJ = GAME.swarm.shimEvasionBonus;
      if (nowT - sw.shimT[i] <= evasDur) shimBonusI = GAME.swarm.shimEvasionBonus;
    }
    const pr = this.m25.presence;
    const cellI = worldToFlowCell(pxI, pyI);
    const cellJ = worldToFlowCell(pxJ, pyJ);
    let plateI = 0, quorumI = false;
    let plateJ = 0, quorumJ = false;
    if (sw && sw.anCount > 0) {
      let bestI = -1, bestDI = 0.0036;
      let bestJ = -1, bestDJ = 0.0036;
      const anX = sw.anX, anY = sw.anY, anCnt = sw.anCount;
      for (let u = 0; u < anCnt; u++) {
        const ux = anX[u], uy = anY[u];
        const dI = (pxI - ux) * (pxI - ux) + (pyI - uy) * (pyI - uy);
        if (dI < bestDI) { bestDI = dI; bestI = u; }
        const dJ = (pxJ - ux) * (pxJ - ux) + (pyJ - uy) * (pyJ - uy);
        if (dJ < bestDJ) { bestDJ = dJ; bestJ = u; }
      }
      if (bestI >= 0) { plateI = pr.anPlate[bestI]; quorumI = pr.anQuorum[bestI] > 0; }
      if (bestJ >= 0) { plateJ = pr.anPlate[bestJ]; quorumJ = pr.anQuorum[bestJ] > 0; }
    }
    _m25DefOut.defI = computeM25ClampedDefAdv(
      homeI, chokeI, plateI, quorumI,
      (pr.cellFx[cellI] & CELLFX_QUARRY_COVER) !== 0, shimBonusI
    );
    _m25DefOut.defJ = computeM25ClampedDefAdv(
      homeJ, chokeJ, plateJ, quorumJ,
      (pr.cellFx[cellJ] & CELLFX_QUARRY_COVER) !== 0, shimBonusJ
    );
  },

  _resolveProbeCombat(i, fac, cat, tier, cgx, cgy) {
    const sw = this.m2 && this.m2.swarm;
    if (sw && sw.shutdownCount > 0 && sw.targetShutdownT[i] > 0) return;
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
    const useM25DefClamp = Boolean(this.m25 && this.m25.enabled && this.m25.presence);
    const isZen = Boolean(this.m25 && this.m25.enabled && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('ZEN'));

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
            const fJ0 = this.faction[j];
            if (fac === 0 && fJ0 > 0 && fJ0 < 255) {
              if (isZen) { j = gridNext[j]; continue; }
              const rvJ = this.rivals[fJ0 - 1];
              if (rvJ && (rvJ.disposition === 'vassal' || rvJ.disposition === 'merged')) { j = gridNext[j]; continue; }
            } else if (fJ0 === 0 && fac > 0 && fac < 255) {
              if (isZen) { j = gridNext[j]; continue; }
              if (rv && (rv.disposition === 'vassal' || rv.disposition === 'merged')) { j = gridNext[j]; continue; }
            }
            cellChecks++;
            const dxF = px[j] - pxI, dyF = py[j] - pyI;
            const d2 = dxF * dxF + dyF * dyF;
            if (d2 < er2) {
              this.action[i] = ACT_FIGHT;
              this.action[j] = ACT_FIGHT;
              this.role[i] = this.improvTimer[i] > 0 ? ROLE_IMPROVISATION : ROLE_AGGRESSION;
              this.role[j] = this.improvTimer[j] > 0 ? ROLE_IMPROVISATION : ROLE_AGGRESSION;
              const isMelee = d2 < 0.000256;
              const midX = (pxI + px[j]) * 0.5;
              const midY = (pyI + py[j]) * 0.5;
              const fJ = this.faction[j];
              const visibleClash = fac === 0 || fJ === 0 || this.isLiveVisible(midX, midY);
              if (sw && visibleClash) {
                this._triggerShimmer(i);
                this._triggerShimmer(j);
                if ((fac > 0 || fJ > 0) && sw.arteryActiveCount > 0 && ((i + this._tickSeq) & 7) === 0) {
                  this._checkArteryCombatSever(midX, midY);
                }
              }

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

              const myCM = Math.min(3.5, fac === 0 ? this._playerCombatMult * (cat === CAT_SOLDIER ? (this.mods.soldierCombatMult || 1.0) : 1.0) : (fac > 0 && fac < 255 ? (this._rivalCombatMults[fac - 1] || 1.0) : 1.0));
              const foeCM = Math.min(3.5, fJ === 0 ? this._playerCombatMult * (this.cat[j] === CAT_SOLDIER ? (this.mods.soldierCombatMult || 1.0) : 1.0) : (fJ > 0 && fJ < 255 ? (this._rivalCombatMults[fJ - 1] || 1.0) : 1.0));
              // E7 Stalemate escalation: +10% combat attrition per sustained contested window on active node
              let stalemateMult = 1.0;
              const tnC = this.targetNode[i] >= 0 ? this.targetNode[i] : this.targetNode[j];
              if (tnC >= 0 && this.nodes[tnC]) {
                const ndC = this.nodes[tnC];
                ndC.contested = true;
                if (ndC.contestedWindows > 0) stalemateMult = 1.0 + Math.min(1.0, ndC.contestedWindows * 0.10);
              }
              const offCap = GAME.antiSnowball?.offCasteCombatCap ?? 0.30;
              const myBase = cat === CAT_SOLDIER ? 22 : 22 * offCap;
              const foeBase = this.cat[j] === CAT_SOLDIER ? 16 : 16 * offCap;
              let myDmg = myBase * myCM * (1 + (tier - 1) * 0.28) * myFrontMult * stalemateMult * dt;
              let foeDmg = foeBase * foeCM * (1 + (this.tier[j] - 1) * 0.28) * foeFrontMult * stalemateMult * dt;
              if (this.m25 && this.m25.enabled && typeof this._m25AvatarAspectAt === 'function') {
                if (fac === 0 && this._m25AvatarAspectAt(pxI, pyI) === 1) myDmg *= 1.25;
                if (fJ === 0 && this._m25AvatarAspectAt(px[j], py[j]) === 1) foeDmg *= 1.25;
              }

              // R30 Safety Valve 3: 1.5x Home-Field Defense inside own Core radius
              const homeDef = GAME.antiSnowball?.homeDefenseMult ?? 1.5;
              const rvJ = (fJ > 0 && fJ < 255) ? this.rivals[fJ - 1] : null;
              if (!useM25DefClamp) {
                if (fac === 0 && this.bivouacs && this.bivouacs[0]) {
                  const r0 = Math.max(0.068, this.getTerritoryRadius(0));
                  if (_simGeoDist2(pxI, pyI, this.bivouacs[0].x, this.bivouacs[0].y) <= r0 * r0) myDmg *= homeDef;
                } else if (rv && rv.alive) {
                  const rA = Math.max(0.065, this.getTerritoryRadius(fac));
                  if (_simGeoDist2(pxI, pyI, rv.x, rv.y) <= rA * rA) myDmg *= homeDef;
                }
                if (fJ === 0 && this.bivouacs && this.bivouacs[0]) {
                  const r0 = Math.max(0.068, this.getTerritoryRadius(0));
                  if (_simGeoDist2(px[j], py[j], this.bivouacs[0].x, this.bivouacs[0].y) <= r0 * r0) foeDmg *= homeDef;
                } else if (rvJ && rvJ.alive) {
                  const rB = Math.max(0.065, this.getTerritoryRadius(fJ));
                  if (_simGeoDist2(px[j], py[j], rvJ.x, rvJ.y) <= rB * rB) foeDmg *= homeDef;
                }
              }

              // R30/R31: Off-Relay Live Supply (0.55 + 0.45*s) & Live Exhaustion (1 - 0.25*X)
              const liveExhPen = GAME.antiSnowball?.exhaustion?.liveCombatPenalty ?? 0.25;
              if (fac !== 255 && !this._isInsideFriendlyCoverage(fac, pxI, pyI)) {
                const sI = fac === 0 ? (this.m2 ? this.m2.supplyFactor : 1) : (rv ? (rv.supplyFactor ?? 1) : 1);
                const xI = fac === 0 ? (this.exhaustion || 0) : (rv ? (rv.exhaustion || 0) : 0);
                myDmg *= (0.55 + 0.45 * sI) * (1 - liveExhPen * xI);
              }
              if (fJ !== 255 && !this._isInsideFriendlyCoverage(fJ, px[j], py[j])) {
                const sJ = fJ === 0 ? (this.m2 ? this.m2.supplyFactor : 1) : (rvJ ? (rvJ.supplyFactor ?? 1) : 1);
                const xJ = fJ === 0 ? (this.exhaustion || 0) : (rvJ ? (rvJ.exhaustion || 0) : 0);
                foeDmg *= (0.55 + 0.45 * sJ) * (1 - liveExhPen * xJ);
              }

              if (!useM25DefClamp && inChoke) {
                // R28: choke defender advantage hard-clamped <= 4:1 (2.6 / 0.65 === 4.0)
                if (fac === 0 && cat === CAT_SOLDIER && this.mods.chokeBonus > 0) {
                  myDmg *= Math.min(2.6, 1 + this.mods.chokeBonus);
                  foeDmg *= 0.65;
                } else if (fac > 0 && fac < 255 && cat === CAT_SOLDIER && (rv?.mods?.chokeBonus || 0) > 0) {
                  myDmg *= Math.min(2.6, 1 + rv.mods.chokeBonus);
                  foeDmg *= 0.65;
                }
                if (fJ === 0 && this.cat[j] === CAT_SOLDIER && this.mods.chokeBonus > 0) {
                  foeDmg *= Math.min(2.6, 1 + this.mods.chokeBonus);
                  myDmg *= 0.65;
                } else if (fJ > 0 && fJ < 255 && this.cat[j] === CAT_SOLDIER) {
                  if (rvJ && (rvJ.mods?.chokeBonus || 0) > 0) {
                    foeDmg *= Math.min(2.6, 1 + rvJ.mods.chokeBonus);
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

              if (sw) {
                if (!useM25DefClamp && sw.shimActiveCount > 0) {
                  const nowT = this.totalTime;
                  const evasDur = GAME.swarm.shimEvasionDurSec;
                  const evasMul = 1.0 - GAME.swarm.shimEvasionBonus;
                  if (nowT - sw.shimT[j] <= evasDur) myDmg *= evasMul;
                  if (nowT - sw.shimT[i] <= evasDur) foeDmg *= evasMul;
                }
                if (sw.shutdownCount > 0 && sw.targetShutdownT[j] > 0) foeDmg = 0;
              }
              if (useM25DefClamp) {
                this._resolveM25CombatDef(i, j, fac, fJ, cat, pxI, pyI, px[j], py[j], rv, rvJ, inChoke, sw, homeDef);
                foeDmg /= _m25DefOut.defI;
                myDmg /= _m25DefOut.defJ;
              }
              if (sw) {
                // Combat exertion raises base heat on elites/Aberrations for Thermal Sink Ball triggers
                if (fac === 255 || tier >= 4 || cat === CAT_DIRECTOR) {
                  if (sw.targetBaseHeat[i] <= 0) sw.baseHeatCount++;
                  sw.targetBaseHeat[i] = Math.min(1.0, sw.targetBaseHeat[i] + 0.18 * dt);
                }
                if (fJ === 255 || this.tier[j] >= 4 || this.cat[j] === CAT_DIRECTOR) {
                  if (sw.targetBaseHeat[j] <= 0) sw.baseHeatCount++;
                  sw.targetBaseHeat[j] = Math.min(1.0, sw.targetBaseHeat[j] + 0.18 * dt);
                }
                // R25: AoE / elite retaliation deals 2x damage to probes tightly balled in a Thermal Sink Ball
                if (sw.activeSinkSlots > 0) {
                  const aoeMul = GAME.swarm.sinkAoeVulnMult;
                  const mj = sw.millId[j], mi = sw.millId[i];
                  if (mj >= 128 && mj < 136 && (fac === 255 || tier >= 4 || cat === CAT_DIRECTOR)) myDmg *= aoeMul;
                  if (mi >= 128 && mi < 136 && (fJ === 255 || this.tier[j] >= 4 || this.cat[j] === CAT_DIRECTOR)) foeDmg *= aoeMul;
                }
              }

              if (this.m25 && this.m25.enabled && this.m25.engines && this.m25.engines.myceliaExposedTicks) {
                const expT = this.m25.engines.myceliaExposedTicks;
                if (fJ < 16 && expT[fJ] > 0) myDmg *= 1.25;
                if (fac < 16 && expT[fac] > 0) foeDmg *= 1.25;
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
  },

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
  },

  _assimilateRival(winner, loser, rivalFairPhysCap) {
    if (!loser.alive) return;
    loser.alive = false;
    loser.hp = 0;
    loser.assimilatedBy = winner.id;
    const maxRvP = GAME.convergence?.rivalMaxProbes ?? 360000;
    if (!loser.isRogueSchism) {
      winner.probes = Math.min(maxRvP, Math.round(winner.probes + Math.round(loser.probes * 0.6)));
      winner.mass = (winner.mass || 0) + (loser.mass || 0) * 0.5;
      winner.power = Math.min(8.0, winner.power * 1.25);
    }
    winner.personality = 'hegemon';
    const aLoad = GAME.antiSnowball?.exhaustion?.assimilateLoad ?? 0.12;
    winner.exhaustion = Math.min(1.0, (winner.exhaustion || 0) + aLoad);
    this._emitExhaustionPulse(winner.id, 'overextended');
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
  },

  _tickRivals(dt) {
    const surrenderMult = 1 + this.mods.surrenderBonus + (this.activeGambits.decapitation > 0 ? 0.65 : 0);
    const numRivals = this.rivals.length;
    let aliveRivalsCnt = 0;
    for (let r = 0; r < numRivals; r++) if (this.rivals[r].alive) aliveRivalsCnt++;
    const rAssBudget = this.config.rivalAssimilateBudget ?? (this.config.unlimitedSwarm ? Math.floor(this.maxProbes * 0.5) : 2600);
    const rAssMax = this.config.rivalAssimilateMaxPer ?? (this.config.unlimitedSwarm ? Math.floor(this.maxProbes * 0.5) : 700);
    const rivalFairPhysCap = Math.min(rAssMax, Math.floor(rAssBudget / Math.max(1, aliveRivalsCnt)));
    const gW = this._gridW, gH = this._gridH;
    const siegeCnt = this._internal.siegeCnt;
    const siegePow = this._internal.siegePow;
    const soldierMult = this.mods.soldierCombatMult || 1.0;
    const w25 = Boolean(this.m25 && this.m25.enabled && this.m25.world); // S5 truce / apex hooks (M2.5 only)
    const m25Muts = (this.m25 && this.m25.enabled && Array.isArray(this.m25.mutators)) ? this.m25.mutators : null;
    const isZen = Boolean(m25Muts && m25Muts.includes('ZEN'));
    const isSandbox = Boolean(m25Muts && m25Muts.includes('SANDBOX'));
    const expTicks = (this.m25 && this.m25.enabled && this.m25.engines) ? this.m25.engines.myceliaExposedTicks : null;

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
      const offCap = GAME.convergence?.rivalOffscreenCap ?? 90;
      const offscreenHarvest = (offscreenProbes > 0 ? Math.min(offCap, offscreenProbes * 0.012) : 0.05) * (rSp.repBias || 1.0) * (rPers.repMult || 1.0) * (1 + (rA.mods?.harvestFlat || 0)) * this.config.rivalAggression;
      const offHDt = offscreenHarvest * dt;
      rA.mass = (rA.mass || 0) + offHDt;
      if (!rA.res) rA.res = { common: rA.mass || 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
      rA.res.common += 0.72 * offHDt;
      rA.res.uncommon += 0.20 * offHDt;
      rA.res.rare += 0.08 * offHDt;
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
        const rMaxM = GAME.convergence?.rivalMaxLogicalMult ?? 1800;
        rA.logicalMultiplier = Math.min(rMaxM, Math.max(1.0, rA.probes / physCount));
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
          const prevRX = rA.exhaustion || 0;
          const relRec = GAME.antiSnowball?.exhaustion?.relayRecovery ?? 0.04;
          rA.exhaustion = Math.max(0, prevRX - relRec);
          if (prevRX - rA.exhaustion >= 0.02) this._emitExhaustionPulse(rA.id, 'recovered');
        }
      }

      // Coordinated Rival Raiding Columns (geodesic distances; W2+ aggressive rivals can raid player border/Core!)
      const rAIsFriendly = rA.disposition === 'vassal' || rA.disposition === 'merged';
      if (isZen) {
        rA.raidTarget = null;
      } else if (rAIsFriendly) {
        if (rA.raidTarget && rA.raidTarget.rivalId === 0) rA.raidTarget = null;
      } else if (this.convergenceState === 'sabotage' && rA.disposition === 'saboteur' && !this.m2?.convergence?.sabotagePaused) {
        const sTgt = this._getSabotageTarget(this.convergenceRoute, rA.x, rA.y);
        rA.raidTarget = { x: sTgt.x, y: sTgt.y, rivalId: 0, sabotageKind: sTgt.kind };
      } else {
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
          if (w25) {
            // S5 R71: apex pivot re-aims a weaker rival's raid; a raid on the player breaks a truce (E67, E68)
            bestTgt = this._m25WorldApexTarget(rA, bestTgt);
            if (bestTgt && bestTgt.rivalId === 0) this._m25WorldHostile(rA.id);
          }
          rA.raidTarget = bestTgt;
        }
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
        rA.coreBesieged = false;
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
      const offCapS = GAME.antiSnowball?.offCasteCombatCap ?? 0.30;
      const earlyCapPct = GAME.antiSnowball?.earlyCoreLossCapPct ?? 0.25;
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
                  nearbyPlayerPow += (this.cat[i] === CAT_SOLDIER ? 2.8 * soldierMult : 2.8 * offCapS) * tPow;
                } else if (f === rA.id) {
                  nearbyRivalDef += (this.cat[i] === CAT_SOLDIER ? 2.2 : 2.2 * offCapS) * tPow;
                } else if (f > 0 && f < 32) {
                  siegeCnt[f]++;
                  siegePow[f] += (this.cat[i] === CAT_SOLDIER ? 2.6 : 2.6 * offCapS) * tPow;
                }
              }
            }
            i = this._gridNext[i];
          }
        }
      }

      let underSiege = false;
      const rLogM = Math.max(1.0, rA.logicalMultiplier || 1.0);
      if (w25 && nearbyPlayerTotal >= GAME.m25Config.truceCrowdProbes) this._m25WorldCrowd(rA.id); // S5 R71 border crowding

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
          const rSiegeDps = Math.min(11.0, Math.max(0, (rRatio - 1.05) * 2.8));
          let rawDmg = rSiegeDps * siegeDt;
          if (this.windowNum <= 2) {
            const maxLoss = (rA.maxHp || 280) * earlyCapPct;
            const allow = Math.max(0, maxLoss - (rA.coreHpLossThisWindow || 0));
            rawDmg = Math.min(rawDmg, allow);
            rA.coreHpLossThisWindow = (rA.coreHpLossThisWindow || 0) + rawDmg;
          }
          if (expTicks && rA.id < 16 && expTicks[rA.id] > 0) rawDmg *= 1.25;
          rA.hp -= rawDmg;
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
        const pLogM = Math.max(1.0, this.getPlayerEconMult() || 1.0);
        const poolScaleR = Math.pow(rLogM / pLogM, 0.35);
        const localPower = nearbyPlayerPow * Math.min(3.5, this.mods.combatMult * (this.playerSpecies.combatBias || 1.0) * decapMult);
        const rivalDefense = Math.max(8, (nearbyRivalDef * poolScaleR + Math.min(20, rA.probes * 0.008)) * (rSp.combatBias || 1.0) * (rA.mods?.combatMult || 1.0) * 0.55);
        const ratio = localPower / rivalDefense;
        if (ratio > 1.15) {
          underSiege = true;
          if (w25) this._m25WorldHostile(rA.id); // S5 R71/E67: a player siege is a raid; the truce breaks
          // C1 / R36d: Never damage past 1 HP or auto-resolve while any collapsePrompt or miraclePrompt is open!
          if (this.collapsePrompt || this.miraclePrompt) {
            rA.hp = Math.max(1, rA.hp);
            rA.coreBesieged = true;
            continue;
          }
          const siegeDps = Math.min(22.0, (ratio - 1.0) * 5.5 * surrenderMult);
          let rawDmg = siegeDps * siegeDt;
          if (this.windowNum <= 2) {
            const maxLoss = (rA.maxHp || 280) * earlyCapPct;
            const allow = Math.max(0, maxLoss - (rA.coreHpLossThisWindow || 0));
            rawDmg = Math.min(rawDmg, allow);
            rA.coreHpLossThisWindow = (rA.coreHpLossThisWindow || 0) + rawDmg;
          }
          if (expTicks && rA.id < 16 && expTicks[rA.id] > 0) rawDmg *= 1.25;
          rA.hp -= rawDmg;
          if (rA.hp <= rA.maxHp * 0.22) {
            if (rA.isRogueSchism) {
              // P9: Reconquest of a Rogue Schism grants 0 bounty, 0 schema, 0 imprint
              rA.alive = false;
              rA.hp = 0;
              rA.assimilatedBy = 0;
              rA.dismantled = false;
              for (let p = 0; p < this._highWaterSlot; p++) {
                if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
              }
              for (let n = 0; n < this.nodes.length; n++) {
                if (this.nodes[n].owner === rA.id) this.nodes[n].owner = 0;
              }
              this.bivouacs.push({ x: rA.x, y: rA.y, hp: 100, kind: 'relay' });
              this.logEvent(`${rA.name} reconquered — Rogue Schism reintegrated (0 bounty/schema/imprint)`, rA.x, rA.y);
              continue;
            }
            if (this.interactiveCollapse && !isSandbox) {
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
              rA.coreBesieged = true;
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

      rA.coreBesieged = underSiege;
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
        if (this.m2) this.m2.playerCoreBesieged = false;
        if (this.coreHp > 0 && this.coreHp < 100) {
          this.coreHp = Math.min(100, this.coreHp + 0.35 * dt);
          core.hp = this.coreHp;
        }
      } else {
        const coreSiegeR2 = 0.12 * 0.12;
      const offCapP = GAME.antiSnowball?.offCasteCombatCap ?? 0.30;
      const earlyCapP = GAME.antiSnowball?.earlyCoreLossCapPct ?? 0.25;
      const pEconM = this.getPlayerEconMult();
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
                  defPower += (this.cat[i] === CAT_SOLDIER ? 2.6 * soldierMult : 2.6 * offCapP) * pEconM;
                } else if (f > 0 && f < 255) {
                  const rvE = this.rivals[f - 1];
                  if (rvE && rvE.alive && rvE.disposition !== 'vassal' && rvE.disposition !== 'merged') {
                    enemyTotal++;
                    enemyPower += (this.cat[i] === CAT_SOLDIER ? 2.6 : 2.6 * offCapP) * (rvE.logicalMultiplier || 1.0) * (this._rivalCombatMults[f - 1] || 1.0);
                  }
                }
              }
            }
            i = this._gridNext[i];
          }
        }
      }
      let pBesieged = false;
      if (!isZen && enemyTotal >= 3) {
        const homeDefMult = GAME.antiSnowball?.homeFieldDefenseMult ?? 1.5;
        const coreGarrison = Math.min(20, this.getLogicalPlayerProbes() * 0.008) * Math.max(1, pEconM || 1);
        const playerDef = Math.max(12, (defPower + coreGarrison) * homeDefMult * Math.min(3.5, this.mods.combatMult * (this.playerSpecies.combatBias || 1.0)));
        const siegeRatio = enemyPower / playerDef;
        if (siegeRatio > 1.15) {
          pBesieged = true;
          let rawDmg = Math.min(12.0, (siegeRatio - 1.0) * 3.0) * dt;
          if (this.windowNum <= 2 && this.m2) {
            const maxLoss = 100 * earlyCapP;
            const allow = Math.max(0, maxLoss - (this.m2.coreHpLossThisWindow || 0));
            rawDmg = Math.min(rawDmg, allow);
            this.m2.coreHpLossThisWindow = (this.m2.coreHpLossThisWindow || 0) + rawDmg;
          }
          if (expTicks && expTicks[0] > 0) rawDmg *= 1.25;
          const minCoreHp = isSandbox ? 1 : 0;
          this.coreHp = Math.max(minCoreHp, this.coreHp - rawDmg);
          core.hp = this.coreHp;
          this._pushLimbAlert(core.x, core.y, '#d96b6b', 'Core under siege', 'skirmish', 6.5);
        }
      } else if ((isZen || enemyTotal === 0) && this.coreHp > 0 && this.coreHp < 100) {
        this.coreHp = Math.min(100, this.coreHp + 0.35 * dt);
        core.hp = this.coreHp;
      }
      if (this.m2) this.m2.playerCoreBesieged = pBesieged;
      }
    }

    // R97 / A85: Rival raid/siege hits on active player modular relays (heliostats) when M4 is enabled
    if (this.m4 && this.m4.enabled && Array.isArray(this.m4.modularRelays) && this.m4.modularRelays.length > 0 && !isZen) {
      const relays = this.m4.modularRelays;
      const gridMask = this._gridMask;
      const playerMask = (1 << 0) | (1 << 30);
      const hitR2 = 0.08 * 0.08;
      for (let rIdx = 0; rIdx < relays.length; rIdx++) {
        const relay = relays[rIdx];
        if (!relay || relay.destroyed || relay.faction !== 0) continue;
        const rgx = Math.max(0, Math.min(gW - 1, ((relay.x + 1.0) * 0.5 * gW) | 0));
        const rgy = Math.max(0, Math.min(gH - 1, ((relay.y + 0.85) / 1.70 * gH) | 0));
        const uR = relay.y * SIM_LAT_SCALE;
        const uR2 = uR * uR;
        const cosLatR = Math.max(0.28, 1.0 - 0.5 * uR2 + 0.0416667 * uR2 * uR2);
        const rxR = Math.min(4, Math.ceil(0.08 / (cosLatR * SIM_X_ASPECT * (2.0 / gW))) + 1);
        const ryR = Math.min(3, Math.ceil(0.08 / (1.70 / gH)) + 1);
        let hit = false;
        for (let oy = -ryR; oy <= ryR && !hit; oy++) {
          const ny = rgy + oy;
          if (ny < 0 || ny >= gH) continue;
          const rowOff = ny * gW;
          for (let ox = -rxR; ox <= rxR && !hit; ox++) {
            const nx = ((rgx + ox) % gW + gW) % gW;
            if ((gridMask[rowOff + nx] & ~playerMask) === 0) continue;
            let i = this._gridHead[rowOff + nx];
            while (i !== -1) {
              if (this.alive[i]) {
                const f = this.faction[i];
                if (f > 0 && f < 255) {
                  const rvE = this.rivals[f - 1];
                  if (rvE && rvE.alive && rvE.disposition !== 'vassal' && rvE.disposition !== 'merged') {
                    if (_simGeoDist2(this.px[i], this.py[i], relay.x, relay.y) < hitR2) {
                      hit = true;
                      break;
                    }
                  }
                }
              }
              i = this._gridNext[i];
            }
          }
        }
        if (hit) {
          destroyHeliostat(relay, this);
          this._pushLimbAlert(relay.x, relay.y, '#d96b6b', 'Heliostat destroyed', 'skirmish', 5.0);
        }
      }
    }

    // Wave A4: Physical Sabotage Siege against Mass-Driver Ring (Route 2) or Forward Relays (Route 3)
    if (this.convergenceState === 'sabotage' && this.m2?.convergence && !this.m2.convergence.sabotagePaused) {
      this._tickSabotageSiege(dt);
    }

    this._tickCounterAdaptation(dt);
  },

  _tickSabotageSiege(dt) {
    const c = this.m2.convergence;
    const sabR2 = 0.10 * 0.10;
    const scanTarget = (tx, ty) => {
      let cnt = 0;
      let pow = 0;
      const hw = Math.min(this.maxProbes, this._highWaterSlot);
      for (let i = 0; i < hw; i++) {
        if (!this.alive[i]) continue;
        const f = this.faction[i];
        if (f <= 0 || f >= 255) continue;
        const rv = this.rivals[f - 1];
        if (!rv || !rv.alive || rv.disposition !== 'saboteur') continue;
        if (_simGeoDist2(this.px[i], this.py[i], tx, ty) < sabR2) {
          cnt++;
          pow += (this.cat[i] === CAT_SOLDIER ? 2.4 : 0.8) * (rv.logicalMultiplier || 1.0);
        }
      }
      return { cnt, pow };
    };

    if (this.convergenceRoute === 'metabolic' && c.massDriverRing.built && !c.massDriverRing.destroyed) {
      const { cnt, pow } = scanTarget(c.massDriverRing.x, c.massDriverRing.y);
      if (cnt >= 2) {
        const dmg = Math.min(20, pow * 0.45) * dt;
        c.massDriverRing.hp = Math.max(0, c.massDriverRing.hp - dmg);
        if (c.massDriverRing.hp <= 0) {
          c.massDriverRing.destroyed = true;
          c.massDriverRing.built = false;
          this._pushLimbAlert(c.massDriverRing.x, c.massDriverRing.y, '#d96b6b', 'Mass-Driver Ring destroyed', 'skirmish', 10.0);
          this.logEvent('MASS-DRIVER RING DESTROYED BY SABOTAGE ASSAULT', c.massDriverRing.x, c.massDriverRing.y);
        }
      }
    } else if (this.convergenceRoute === 'cognitive') {
      for (let b = this.bivouacs.length - 1; b >= 1; b--) {
        const bv = this.bivouacs[b];
        if (!bv || bv.kind !== 'relay') continue;
        const { cnt, pow } = scanTarget(bv.x, bv.y);
        if (cnt >= 2) {
          const dmg = Math.min(20, pow * 0.45) * dt;
          bv.hp = Math.max(0, (bv.hp ?? 100) - dmg);
          if (bv.hp <= 0) {
            const rx = bv.x, ry = bv.y;
            this.bivouacs.splice(b, 1);
            this._emitAudio('rival_collapse', rx, ry, 1.0, 0, 0);
            this._pushLimbAlert(rx, ry, '#d96b6b', 'Forward Relay destroyed', 'skirmish', 8.0);
            this.logEvent('FORWARD RELAY DESTROYED BY SABOTAGE ASSAULT', rx, ry);
          }
        }
      }
    }
  },

  // R32: Rival Threat Counter-Adaptation (Guarded shift + <= 2 opportunist Eciton/Polyergus raiders)
  _tickCounterAdaptation(dt) {
    if (!this.m2) return;
    this.m2.counterAdaptTimer -= dt;
    if (this.m2.counterAdaptTimer > 0) return;
    this.m2.counterAdaptTimer = 2.0;

    const exCfg = GAME.antiSnowball?.exhaustion;
    const threshX = exCfg?.adaptThresholdX ?? 0.40;
    const powRatio = exCfg?.adaptPowerRatio ?? 1.50;
    const coreRaidX = exCfg?.coreRaidThresholdX ?? 0.80;
    const maxRaiders = exCfg?.maxOpportunistRaiders ?? 2;
    const numRivals = this.rivals.length;
    const neighR2 = 0.55 * 0.55;

    // Precompute deployed power for faction 0 and all rivals
    const getDeployedPow = (fid) => {
      if (fid === 0) {
        return (this.m2.deployedAggroCount || 0) * Math.max(1, this.getPlayerEconMult() || 1) * (this._playerCombatMult || 1);
      }
      const rv = this.rivals[fid - 1];
      if (!rv || !rv.alive) return 0;
      const dep = fid < 32 ? this.m2.rivalDeployedAggro[fid] : 0;
      return dep * Math.max(1, rv.logicalMultiplier || 1) * (this._rivalCombatMults[fid - 1] || 1);
    };

    const getCorePos = (fid) => {
      if (fid === 0) return this.bivouacs && this.bivouacs[0] ? this.bivouacs[0] : null;
      const rv = this.rivals[fid - 1];
      return rv && rv.alive ? rv : null;
    };

    const pickOuterTarget = (fid, corePos, allowCore) => {
      if (allowCore) return { x: corePos.x, y: corePos.y };
      let best = null, bestD2 = -1;
      if (fid === 0) {
        for (let b = 1; b < (this.bivouacs ? this.bivouacs.length : 0); b++) {
          const bv = this.bivouacs[b];
          const d2 = _simGeoDist2(bv.x, bv.y, corePos.x, corePos.y);
          if (d2 > bestD2) { bestD2 = d2; best = { x: bv.x, y: bv.y }; }
        }
        for (let c = 0; c < (this.caches ? this.caches.length : 0); c++) {
          const ca = this.caches[c];
          if (ca.faction !== 0) continue;
          const d2 = _simGeoDist2(ca.x, ca.y, corePos.x, corePos.y);
          if (d2 > bestD2) { bestD2 = d2; best = { x: ca.x, y: ca.y }; }
        }
      } else {
        const rv = this.rivals[fid - 1];
        if (rv) {
          for (let b = 0; b < (rv.relays ? rv.relays.length : 0); b++) {
            const rl = rv.relays[b];
            const d2 = _simGeoDist2(rl.x, rl.y, corePos.x, corePos.y);
            if (d2 > bestD2) { bestD2 = d2; best = { x: rl.x, y: rl.y }; }
          }
          for (let c = 0; c < (rv.caches ? rv.caches.length : 0); c++) {
            const ca = rv.caches[c];
            const d2 = _simGeoDist2(ca.x, ca.y, corePos.x, corePos.y);
            if (d2 > bestD2) { bestD2 = d2; best = { x: ca.x, y: ca.y }; }
          }
        }
      }
      if (best) return best;
      // Fallback: outer owned mineral vein (never Core while X <= 0.80)
      for (let n = 0; n < this.nodes.length; n++) {
        const nd = this.nodes[n];
        if (nd.owner !== fid || nd.amount <= 0.1) continue;
        const d2 = _simGeoDist2(nd.x, nd.y, corePos.x, corePos.y);
        if (d2 > bestD2) { bestD2 = d2; best = { x: nd.x, y: nd.y }; }
      }
      return best;
    };

    this.m2.rivalCounterRaiders.fill(0);
    if (this.m25 && this.m25.enabled && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('ZEN')) return;
    for (let h = 0; h <= numRivals; h++) {
      const coreH = getCorePos(h);
      if (!coreH) continue;
      const xH = h === 0 ? (this.exhaustion || 0) : (coreH.exhaustion || 0);
      const powH = getDeployedPow(h);

      const neighbors = [];
      let sumNeighPow = 0;
      for (let r = 0; r < numRivals; r++) {
        const rv = this.rivals[r];
        if (!rv.alive || rv.id === h) continue;
        if (h === 0 && !this.isRivalHostile(rv)) continue;
        const d2 = _simGeoDist2(rv.x, rv.y, coreH.x, coreH.y);
        if (d2 <= neighR2) {
          neighbors.push({ rv, d2 });
          sumNeighPow += getDeployedPow(rv.id);
        }
      }
      if (neighbors.length === 0) continue;
      const meanNeighPow = sumNeighPow / neighbors.length;
      const triggered = xH > threshX || (meanNeighPow > 0 && powH > powRatio * meanNeighPow);
      if (!triggered) continue;

      // Sort opportunists (Eciton / Polyergus) deterministically by geodesic distance, tie-break by id
      const opps = neighbors
        .filter(n => {
          const sid = (n.rv.species || n.rv.archetype)?.id;
          return sid === 'eciton' || sid === 'polyergus';
        })
        .sort((a, b) => (a.d2 - b.d2) || (a.rv.id - b.rv.id));

      const chosenIds = new Set();
      const allowCore = xH > coreRaidX;
      const outerTgt = pickOuterTarget(h, coreH, allowCore);
      for (let k = 0; k < Math.min(maxRaiders, opps.length); k++) {
        const op = opps[k].rv;
        chosenIds.add(op.id);
        if (outerTgt) {
          op.raidTarget = { x: outerTgt.x, y: outerTgt.y, rivalId: h, counterRaid: true };
          op.raidTimer = 16;
          if (h < 32) this.m2.rivalCounterRaiders[h]++;
        }
      }

      for (let k = 0; k < neighbors.length; k++) {
        const nRv = neighbors[k].rv;
        if (chosenIds.has(nRv.id)) continue;
        this._shiftRivalPers(nRv, 'paranoid', '+ Guarded', 'Threatened by overextended power', '#d96b6b');
      }
    }
  }

  // Coarse offline catch-up simulator (R21, E4, C2): < 500 ms for 24h, capped windowNum, advances alive rivals
};
