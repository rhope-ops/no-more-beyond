import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_INSIGHT
} from './state.js';
import { _simGeoDist2 } from './grid.js';

export const convergenceMethods = {
  getCrustRemainingPct() {
    return Math.max(0, (this.remainingPlanetMass / Math.max(1, this.initialPlanetMass)) * 100);
  },

  getPlanetControlPct() {
    const aliveRivals = this.rivals.filter(r => r.alive);
    if (aliveRivals.length === 0) return 100;
    let rivalTotal = 0;
    for (const r of aliveRivals) rivalTotal += Math.max(1, r.probes);
    const mine = Math.max(1, this.getLogicalPlayerProbes());
    return Math.min(99, (mine / (mine + rivalTotal)) * 100);
  },

  _applyApexDisposition(choice, probeIdx, tier, cat, x, y, updateDoctrine = true) {
    const validProbe = Number.isInteger(probeIdx) && probeIdx >= 0 && probeIdx < this.maxProbes && this.alive[probeIdx] && this.faction[probeIdx] === 0;
    if (choice === 'consolidate' || choice === 'archive') {
      if (updateDoctrine) this.priorityIdx = 0;
      this.schemaXp += 28 * tier;
      const bp = this._createBlueprint(tier, cat, 'REVELATION');
      this.volatileBuffer.push(bp);
      if (validProbe) {
        this._archiveRecall[probeIdx] = 1;
        this.repChannel[probeIdx] = 0;
        this.targetNode[probeIdx] = -1;
        this.targetVent[probeIdx] = -1;
        this.patrolX[probeIdx] = 99;
        this._goalF[probeIdx] = 0;
        const core = this.bivouacs[0];
        if (core && _simGeoDist2(this.px[probeIdx], this.py[probeIdx], core.x, core.y) <= 0.018 * 0.018) {
          this.killProbe(probeIdx);
        }
      }
      this.logEvent(`Apex archived — +${28 * tier} Archival XP, ${bp.id} buffered`, x, y);
    } else if (choice === 'operate' || choice === 'field') {
      if (updateDoctrine) this.priorityIdx = 2;
      this.appliedXp += 32 * tier;
      if (validProbe) this.hp[probeIdx] *= 1.5;
      this.logEvent(`Apex remains in the field — +${32 * tier} Field XP`, x, y);
    } else {
      if (updateDoctrine) this.priorityIdx = 1;
      this.schemaXp += 16 * tier;
      this.appliedXp += 16 * tier;
      this.logEvent('Apex granted Autonomy — balanced Archival and Field XP', x, y);
    }
  },

  _promoteDeferredMiraclePrompt() {
    if (!this.miraclePrompt && !this.collapsePrompt && this._deferredMiraclePrompt) {
      const mp = this._deferredMiraclePrompt;
      this._deferredMiraclePrompt = null;
      this.miraclePrompt = mp;
      this._emitAudio('apex', mp.x, mp.y, 1.0, mp.tier, 0);
      this.logEvent(`Apex ${GAME.categories[mp.cat]?.name || 'Probe'} (MK-${mp.tier}) emerged`, mp.x, mp.y);
    }
  },

  resolveMiracleChoice(choice) {
    if (!this.miraclePrompt) return false;
    const { probeIdx, tier, cat, x, y } = this.miraclePrompt;
    this._applyApexDisposition(choice, probeIdx, tier, cat, x, y, true);
    this.miraclePrompt = null;
    return true;
  },

  resolveCollapseChoice(choice) {
    if (!this.collapsePrompt) return false;
    const rA = this.rivals.find(r => r.id === this.collapsePrompt.rivalId);
    this.collapsePrompt = null;
    if (!rA || !rA.alive) {
      this._promoteDeferredMiraclePrompt();
      return false;
    }
    rA.alive = false;
    rA.hp = 0;

    if (choice === 'dismantle') {
      rA.assimilatedBy = -1;
      rA.dismantled = true;
      this._getConv().conqueredCores++;
      // Clear surviving probes and node claims belonging to the dismantled hive
      for (let p = 0; p < this._highWaterSlot; p++) {
        if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
      }
      for (let n = 0; n < this.nodes.length; n++) {
        if (this.nodes[n].owner === rA.id) this.nodes[n].owner = -1;
      }
      const uncGain = Math.round(45 + rA.probes * 6);
      const rarGain = Math.round(18 + rA.probes * 2.5);
      const exoGain = Math.round(4 + rA.probes * 0.6);
      this.resources.uncommon += uncGain;
      this.resources.rare += rarGain;
      this.resources.exotic += exoGain;
      this.discoveredResources.uncommon = true;
      this.discoveredResources.rare = true;
      this.discoveredResources.exotic = true;
      if (this.fxWaves) this.fxWaves.push({ x1: rA.x, y1: rA.y, x2: this.bivouacs[0].x, y2: this.bivouacs[0].y, color: '#d8a657', ttl: 2.2, maxTtl: 2.2 });
      this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '+ Salvage', reason: `Dismantled ${rA.name} (+${uncGain} Uncommon, +${rarGain} Rare, +${exoGain} Exotic)` });
      const dLoad = GAME.antiSnowball?.exhaustion?.dismantleLoad ?? 0.06;
      this.exhaustion = Math.min(1.0, (this.exhaustion || 0) + dLoad);
      this._emitExhaustionPulse(0, 'overextended');
      this._pushFloater(rA.x, rA.y, `+${rarGain} Rare`, '#d8a657');
      this._emitAudio('dismantle', rA.x, rA.y, 1.0, rA.id, 0);
      this.logEvent(`${rA.name} dismantled — +${uncGain} Uncommon, +${rarGain} Rare, +${exoGain} Exotic`, rA.x, rA.y);
      this._promoteDeferredMiraclePrompt();
      return true;
    }

    // Assimilate: absorb probes, gain forward Relay + absorbed Caches + foreign blueprint, endure Integration Shock
    rA.assimilatedBy = 0;
    rA.dismantled = false;
    this._getConv().conqueredCores++;
    this.windowTelemetry.assimilations++;
    // Clear surviving hostile probes of the assimilated hive (no orphaned rival units!)
    for (let p = 0; p < this._highWaterSlot; p++) {
      if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
    }
    for (let n = 0; n < this.nodes.length; n++) {
      if (this.nodes[n].owner === rA.id) this.nodes[n].owner = 0;
    }
    const gainedProbes = Math.min(8, Math.max(2, Math.round(rA.probes * 0.25)));
    for (let k = 0; k < gainedProbes; k++) {
      this.spawnProbe(rA.x + (this.rng.world() - 0.5) * 0.05, rA.y + (this.rng.world() - 0.5) * 0.05, k === 0 ? CAT_DIRECTOR : CAT_SOLDIER, 2, 0, OUT_INSIGHT);
    }
    this.bivouacs.push({ x: rA.x, y: rA.y, hp: 100, kind: 'relay' });
    this._buildStructCd = Math.max(this._buildStructCd || 0, 26.0);
    this.revealFog(rA.x, rA.y, 0.044);
    if (rA.caches && rA.caches.length > 0) {
      for (let c = 0; c < Math.min(2, rA.caches.length) && this.caches.length < 24; c++) {
        const rc = rA.caches[c];
        this.caches.push({ x: rc.x, y: rc.y, stored: 0, cap: rc.cap || 120, faction: 0 });
        this.revealFog(rc.x, rc.y, 0.028);
      }
    }
    this.volatileBuffer.push(this._createBlueprint(3, CAT_SOLDIER, 'ASSIMILATION'));
    this.integrationShock = 22.0 * Math.max(0.2, 1 - (this.mods.shockCut || 0));
    const aLoad = GAME.antiSnowball?.exhaustion?.assimilateLoad ?? 0.12;
    this.exhaustion = Math.min(1.0, (this.exhaustion || 0) + aLoad);
    this._emitExhaustionPulse(0, 'overextended');
    if (this.fxWaves) this.fxWaves.push({ x1: this.bivouacs[0].x, y1: this.bivouacs[0].y, x2: rA.x, y2: rA.y, color: '#58b8a8', ttl: 2.6, maxTtl: 2.6 });
    this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '+ Assimilation', reason: `Assimilated ${rA.name} (+Relay, foreign blueprint)` });
    this._pushFloater(this.bivouacs[0].x, this.bivouacs[0].y, '+ Assimilation', '#58b8a8');
    this._emitAudio('assimilation', rA.x, rA.y, 1.0, rA.id, 0);
    this.logEvent(`${rA.name} assimilated — new Relay and foreign blueprint acquired`, rA.x, rA.y);
    this._promoteDeferredMiraclePrompt();
    return true;
  },

  // --- Wave A4: Convergence State Machine, 3 Victory Routes, Dynamic Split, Sabotage & Space Stub (R33-R34, E14-E15) ---

  _getConv() {
    if (!this.m2.convergence) {
      this.m2.convergence = {
        conqueredCores: 0,
        playerWindowMass: 0,
        rivalWindowMass: Object.create(null),
        lastConsolidatedShare: 0,
        lastLargestRivalShare: 0,
        metabolicStreak: 0,
        massDriverRing: {
          built: false,
          destroyed: false,
          hp: 0,
          maxHp: GAME.convergence.massDriverRingHp,
          x: this.bivouacs?.[0]?.x ?? -0.32,
          y: this.bivouacs?.[0]?.y ?? 0.08
        },
        launchTetherUnlocked: false,
        triggerWindow: 0,
        splitFrozen: false,
        splitResults: [],
        sabotageAttackers: [],
        holdoutIds: [],
        sabotageDuration: 0,
        sabotageElapsed: 0,
        sabotagePaused: false,
        assaultCount: 0,
        convergedAwarded: false,
        stateHistory: ['contested']
      };
    }
    return this.m2.convergence;
  },

  _setConvergenceState(nextState) {
    const c = this._getConv();
    this.convergenceState = nextState;
    if (!Array.isArray(c.stateHistory)) c.stateHistory = ['contested'];
    if (c.stateHistory[c.stateHistory.length - 1] !== nextState) {
      c.stateHistory.push(nextState);
      if (c.stateHistory.length > 16) c.stateHistory.shift();
    }
  },

  isRivalHostile(rv) {
    return Boolean(rv && rv.alive && rv.disposition !== 'vassal' && rv.disposition !== 'merged');
  },

  getFactionMilitaryPower(factionId) {
    if (factionId === 0) {
      const lp = Math.max(1, this.getLogicalPlayerProbes());
      const cm = (this.mods.combatMult || 1.0) * (this.playerSpecies?.combatBias || 1.0) * (0.6 + 0.4 * (this.mods.soldierCombatMult || 1.0));
      return Math.max(1, lp * cm);
    }
    const rv = this.rivals[factionId - 1];
    if (!rv || !rv.alive) return 0;
    const rCm = (rv.mods?.combatMult || 1.0) * (rv.species?.combatBias || 1.0) * (0.6 + 0.4 * (rv.mods?.soldierCombatMult || 1.0));
    return Math.max(1, (rv.probes || 1) * rCm);
  },

  getActiveBroadcastRelays() {
    let count = 0;
    for (let b = 1; b < this.bivouacs.length; b++) {
      const bv = this.bivouacs[b];
      if (bv && bv.kind === 'relay' && (bv.hp ?? 100) > 0) count++;
    }
    return count;
  },

  isApexBlueprint(bp) {
    if (!bp || typeof bp !== 'object') return false;
    if (bp.era === 'late' || (bp.tier || 0) >= 5) return true;
    if (bp.origin === 'REVELATION') return true;
    if ((bp.origin === 'ASSIMILATION' || bp.origin === 'FOREIGN') && (bp.tier || 0) >= 4) return true;
    return false;
  },

  countApexBlueprints() {
    let total = 0;
    let revelation = 0;
    for (let i = 0; i < this.archivedBlueprints.length; i++) {
      const bp = this.archivedBlueprints[i];
      if (this.isApexBlueprint(bp)) {
        total++;
        if (bp.origin === 'REVELATION') revelation++;
      }
    }
    return { total, revelation };
  },

  getConqueredCoresCount() {
    const c = this._getConv();
    let derived = 0;
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (!rv.alive && (rv.assimilatedBy === 0 || rv.dismantled)) derived++;
    }
    return Math.max(c.conqueredCores || 0, derived);
  },

  getVictoryRouteProgress() {
    const cfg = GAME.convergence;
    const c = this._getConv();
    const pPow = this.getFactionMilitaryPower(0);
    let totalPow = pPow;
    let hostileRivals = 0;
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (this.isRivalHostile(rv)) {
        hostileRivals++;
        totalPow += this.getFactionMilitaryPower(rv.id);
      }
    }
    const powerShare = totalPow > 0 ? (pPow / totalPow) : 1;
    const conqueredCores = this.getConqueredCoresCount();
    const ringBuilt = Boolean(c.massDriverRing && c.massDriverRing.built && !c.massDriverRing.destroyed && c.massDriverRing.hp > 0);
    const reqShare = Math.max(cfg.metabolicMinShare, cfg.metabolicRivalMult * (c.lastLargestRivalShare || 0));
    const relays = this.getActiveBroadcastRelays();
    const apex = this.countApexBlueprints();

    return {
      hegemony: {
        hostileRivals,
        conqueredCores,
        conqueredTarget: cfg.hegemonyConqueredCores,
        powerShare,
        powerTarget: cfg.hegemonyPowerShare,
        ready: hostileRivals === 0 || (powerShare >= cfg.hegemonyPowerShare && conqueredCores >= cfg.hegemonyConqueredCores)
      },
      metabolic: {
        share: c.lastConsolidatedShare || 0,
        largestRivalShare: c.lastLargestRivalShare || 0,
        requiredShare: reqShare,
        streak: c.metabolicStreak || 0,
        streakTarget: cfg.metabolicStreakNeeded,
        ringBuilt,
        ready: (c.metabolicStreak || 0) >= cfg.metabolicStreakNeeded && ringBuilt
      },
      cognitive: {
        level: this.hivemindLevel || 1,
        levelTarget: cfg.cognitiveMinLevel,
        relays,
        relaysTarget: cfg.cognitiveMinRelays,
        apexCount: apex.total,
        apexTarget: cfg.cognitiveMinApexBps,
        revCount: apex.revelation,
        revTarget: cfg.cognitiveMinRevBps,
        ready: (this.hivemindLevel || 1) >= cfg.cognitiveMinLevel
          && relays >= cfg.cognitiveMinRelays
          && apex.total >= cfg.cognitiveMinApexBps
          && apex.revelation >= cfg.cognitiveMinRevBps
      }
    };
  },

  canBuildMassDriverRing() {
    const c = this._getConv();
    if (c.massDriverRing.built && !c.massDriverRing.destroyed) return false;
    const cost = GAME.convergence.massDriverRingCost;
    return (this.resources.rare || 0) >= cost.rare
      && (this.resources.exotic || 0) >= cost.exotic
      && (this.resources.nevenite || 0) >= cost.nevenite;
  },

  buildMassDriverRing() {
    if (!this.canBuildMassDriverRing()) return false;
    const c = this._getConv();
    const cost = GAME.convergence.massDriverRingCost;
    this.resources.rare -= cost.rare;
    this.resources.exotic -= cost.exotic;
    this.resources.nevenite -= cost.nevenite;
    const core = this.bivouacs[0] || { x: -0.32, y: 0.08 };
    c.massDriverRing.built = true;
    c.massDriverRing.destroyed = false;
    c.massDriverRing.maxHp = GAME.convergence.massDriverRingHp;
    c.massDriverRing.hp = GAME.convergence.massDriverRingHp;
    c.massDriverRing.x = core.x;
    c.massDriverRing.y = core.y;
    this._emitAudio('build_relay', core.x, core.y, 1.0, 0, 0.25);
    this._pushFloater(core.x, core.y, '+ Mass-Driver Ring', '#d8a657');
    this.logEvent('Planetary Mass-Driver Ring constructed at Core', core.x, core.y);
    if (this.convergenceState === 'sabotage' && this.convergenceRoute === 'metabolic' && c.sabotagePaused) {
      this._rearmSabotageAfterRebuild();
    }
    return true;
  },

  _evaluateWindowConvergence() {
    const c = this._getConv();
    let playerMass = Math.max(0, c.playerWindowMass || 0);
    let largestRivalMass = 0;
    let totalRivalMass = 0;
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (!rv.alive) continue;
      const rm = Math.max(0, c.rivalWindowMass[rv.id] || 0);
      if (rv.disposition === 'vassal' || rv.disposition === 'merged') {
        playerMass += rm;
      } else {
        totalRivalMass += rm;
        if (rm > largestRivalMass) largestRivalMass = rm;
      }
    }
    const totalMass = playerMass + totalRivalMass;
    const share = totalMass > 0 ? playerMass / totalMass : 0;
    const largestShare = totalMass > 0 ? largestRivalMass / totalMass : 0;
    c.lastConsolidatedShare = share;
    c.lastLargestRivalShare = largestShare;
    const req = Math.max(GAME.convergence.metabolicMinShare, GAME.convergence.metabolicRivalMult * largestShare);
    if (totalMass > 0 && share >= req) {
      c.metabolicStreak = (c.metabolicStreak || 0) + 1;
    } else {
      c.metabolicStreak = 0;
    }
  },

  _getSabotageTarget(route, rx = 0, ry = 0) {
    const c = this._getConv();
    const core = this.bivouacs[0] || { x: 0, y: 0 };
    if (route === 'metabolic') {
      return { kind: 'ring', x: c.massDriverRing.x ?? core.x, y: c.massDriverRing.y ?? core.y };
    }
    if (route === 'cognitive') {
      let best = null;
      let bestD2 = Infinity;
      for (let b = 1; b < this.bivouacs.length; b++) {
        const bv = this.bivouacs[b];
        if (!bv || bv.kind !== 'relay' || (bv.hp ?? 100) <= 0) continue;
        const d2 = _simGeoDist2(rx, ry, bv.x, bv.y);
        if (d2 < bestD2) {
          bestD2 = d2;
          best = bv;
        }
      }
      if (best) return { kind: 'relay', x: best.x, y: best.y };
      return { kind: 'core', x: core.x, y: core.y };
    }
    // Hegemony: nearest active Relay or Core
    let bestH = core;
    let bestHD2 = _simGeoDist2(rx, ry, core.x, core.y);
    for (let b = 1; b < this.bivouacs.length; b++) {
      const bv = this.bivouacs[b];
      if (!bv || (bv.hp ?? 100) <= 0) continue;
      const d2 = _simGeoDist2(rx, ry, bv.x, bv.y);
      if (d2 < bestHD2) {
        bestHD2 = d2;
        bestH = bv;
      }
    }
    return { kind: bestH === core ? 'core' : 'relay', x: bestH.x, y: bestH.y };
  },

  _resolveDynamicSplit(route) {
    const cfg = GAME.convergence;
    const c = this._getConv();
    this._setConvergenceState('split');
    c.splitFrozen = true;
    c.splitResults = [];
    c.sabotageAttackers = [];
    c.holdoutIds = [];

    const pPlayer = this.getFactionMilitaryPower(0);
    const winDur = Math.max(1, this.getWindowDuration());

    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (!this.isRivalHostile(rv)) continue;
      const tau = cfg.splitTau[rv.personality] ?? 2.0;
      const pRival = this.getFactionMilitaryPower(rv.id);
      const ratio = pPlayer / Math.max(1e-6, pRival);

      if (ratio >= tau) {
        // Rival submits: preserves crust mass and transfers a Foreign Blueprint
        this.volatileBuffer.push(this._createBlueprint(route === 'cognitive' ? 4 : 3, CAT_SOLDIER, 'ASSIMILATION'));
        if (route === 'metabolic') {
          rv.disposition = 'vassal';
          rv.raidTarget = null;
        } else if (route === 'cognitive') {
          rv.disposition = 'merged';
          rv.raidTarget = null;
        } else {
          // Route 1 Hegemony: peaceful assimilation on submit
          rv.disposition = 'vassal';
          rv.alive = false;
          rv.hp = 0;
          rv.assimilatedBy = 0;
          rv.dismantled = false;
          rv.raidTarget = null;
          c.conqueredCores++;
          for (let p = 0; p < this._highWaterSlot; p++) {
            if (this.alive[p] && this.faction[p] === rv.id) this.killProbe(p);
          }
          for (let n = 0; n < this.nodes.length; n++) {
            if (this.nodes[n].owner === rv.id) this.nodes[n].owner = 0;
          }
        }
        c.splitResults.push({
          rivalId: rv.id,
          name: rv.name,
          personality: rv.personality,
          tau,
          ratio: Math.round(ratio * 100) / 100,
          outcome: 'submit',
          etaFrac: 0
        });
      } else {
        // Rival refuses: check geodesic path ETA <= 60% of window
        const tgt = this._getSabotageTarget(route, rv.x, rv.y);
        const dist = Math.sqrt(_simGeoDist2(rv.x, rv.y, tgt.x, tgt.y));
        const spd = cfg.sabotageBaseSpeed * (rv.species?.speedMult || 1.0) * (1 + (rv.mods?.speedBonus || 0));
        const etaFrac = (dist / Math.max(0.004, spd)) / winDur;
        if (etaFrac <= cfg.sabotageEtaCutoff) {
          rv.disposition = 'saboteur';
          c.sabotageAttackers.push(rv.id);
          rv.raidTarget = { x: tgt.x, y: tgt.y, rivalId: 0, sabotageKind: tgt.kind };
          c.splitResults.push({
            rivalId: rv.id,
            name: rv.name,
            personality: rv.personality,
            tau,
            ratio: Math.round(ratio * 100) / 100,
            outcome: 'saboteur',
            etaFrac: Math.round(etaFrac * 1000) / 1000
          });
        } else {
          rv.disposition = 'holdout';
          c.holdoutIds.push(rv.id);
          c.splitResults.push({
            rivalId: rv.id,
            name: rv.name,
            personality: rv.personality,
            tau,
            ratio: Math.round(ratio * 100) / 100,
            outcome: 'holdout',
            etaFrac: Math.round(etaFrac * 1000) / 1000
          });
        }
      }
    }

    if (c.sabotageAttackers.length > 0 && c.assaultCount < cfg.sabotageMaxAssaults) {
      c.sabotageDuration = winDur;
      c.sabotageElapsed = 0;
      c.sabotagePaused = false;
      c.assaultCount = 1;
      this._setConvergenceState('sabotage');
      const core = this.bivouacs[0] || { x: 0, y: 0 };
      this._pushLimbAlert(core.x, core.y, '#d96b6b', 'Sabotage assault', 'skirmish', 10.0);
      this.logEvent(`SABOTAGE ASSAULT DETECTED (${c.sabotageAttackers.length} RIVALS) · DEFEND CONVERGENCE INFRASTRUCTURE`);
    } else {
      this._finalizeConvergence(route);
    }
  },

  _rearmSabotageAfterRebuild() {
    const cfg = GAME.convergence;
    const c = this._getConv();
    c.sabotagePaused = false;
    c.sabotageElapsed = Math.max(c.sabotageElapsed || 0, (c.sabotageDuration || this.getWindowDuration()) * cfg.sabotagePauseFrac);
    if (c.assaultCount >= cfg.sabotageMaxAssaults) {
      // E15: Stand down after at most 2 assaults
      for (let i = 0; i < c.sabotageAttackers.length; i++) {
        const rid = c.sabotageAttackers[i];
        const rv = this.rivals[rid - 1];
        if (rv && rv.alive) {
          rv.disposition = 'holdout';
          rv.raidTarget = null;
          if (!c.holdoutIds.includes(rid)) c.holdoutIds.push(rid);
        }
      }
      c.sabotageAttackers = [];
      this.logEvent('HOLDOUTS STAND DOWN AFTER 2 ASSAULTS · CONVERGENCE RESUMED');
    } else {
      c.assaultCount++;
      for (let i = 0; i < c.sabotageAttackers.length; i++) {
        const rid = c.sabotageAttackers[i];
        const rv = this.rivals[rid - 1];
        if (rv && rv.alive) {
          const tgt = this._getSabotageTarget(this.convergenceRoute, rv.x, rv.y);
          rv.raidTarget = { x: tgt.x, y: tgt.y, rivalId: 0, sabotageKind: tgt.kind };
        }
      }
      this.logEvent(`CONVERGENCE RE-ARMED AT 50% · FINAL ASSAULT (${c.assaultCount}/${cfg.sabotageMaxAssaults})`);
    }
  },

  _finalizeConvergence(route) {
    const c = this._getConv();
    const finalRoute = route || this.convergenceRoute || 'hegemony';
    this.convergenceRoute = finalRoute;
    this._setConvergenceState('converged');
    this.orbitalMiningUnlocked = true;

    // Move any surviving unsubdued saboteurs into Holdouts
    for (let i = 0; i < c.sabotageAttackers.length; i++) {
      const rid = c.sabotageAttackers[i];
      const rv = this.rivals[rid - 1];
      if (rv && rv.alive && rv.disposition !== 'vassal' && rv.disposition !== 'merged') {
        rv.disposition = 'holdout';
        rv.raidTarget = null;
        if (!c.holdoutIds.includes(rid)) c.holdoutIds.push(rid);
      }
    }
    c.sabotageAttackers = [];
    c.sabotagePaused = false;

    if (!c.convergedAwarded) {
      c.convergedAwarded = true;
      this.metaInsights.planetsConquered++;
      this.metaInsights.permanentCapacity += 20;
      this.metaInsights.worldsSeeded.push({
        seed: this.seed,
        windows: this.windowNum,
        route: finalRoute,
        crustLeftPct: +this.getCrustRemainingPct().toFixed(1)
      });
    }
    this._deferredMiraclePrompt = null;
    this.phase = 'victory';
    this.logEvent(`CONVERGENCE COMPLETE (${finalRoute.toUpperCase()}) · SPACE LAUNCH UNLOCKED`);
  },

  _tickConvergence(dt) {
    if (this.space && this.space.unlocked) return;
    const cfg = GAME.convergence;
    const c = this._getConv();
    this.getEffectiveCapacity(); // keeps this.hivemindLevel synced

    if (this.convergenceState === 'contested') {
      const prog = this.getVictoryRouteProgress();
      if (prog.hegemony.hostileRivals === 0) {
        this.convergenceRoute = 'hegemony';
        this._setConvergenceState('converging');
        c.triggerWindow = this.windowNum;
        this._resolveDynamicSplit('hegemony');
        return;
      }
      if (prog.hegemony.ready) {
        this.convergenceRoute = 'hegemony';
        this._setConvergenceState('converging');
        c.triggerWindow = this.windowNum;
        this.logEvent('CONVERGENCE TRIGGERED · HEGEMONIC ASSIMILATION');
        return;
      }
      if (prog.metabolic.ready) {
        this.convergenceRoute = 'metabolic';
        this._setConvergenceState('converging');
        c.triggerWindow = this.windowNum;
        this.logEvent('CONVERGENCE TRIGGERED · METABOLIC SINGULARITY');
        return;
      }
      if (prog.cognitive.ready) {
        this.convergenceRoute = 'cognitive';
        this._setConvergenceState('converging');
        c.triggerWindow = this.windowNum;
        this.logEvent('CONVERGENCE TRIGGERED · COGNITIVE DIVERGENCE');
        return;
      }
      return;
    }

    if (this.convergenceState === 'converging') {
      this._resolveDynamicSplit(this.convergenceRoute || 'hegemony');
      return;
    }

    if (this.convergenceState === 'sabotage') {
      // Prune dead or non-hostile attackers
      if (c.sabotageAttackers.length > 0) {
        const kept = [];
        for (let i = 0; i < c.sabotageAttackers.length; i++) {
          const rid = c.sabotageAttackers[i];
          const rv = this.rivals[rid - 1];
          if (rv && this.isRivalHostile(rv) && rv.disposition === 'saboteur') kept.push(rid);
        }
        c.sabotageAttackers = kept;
      }

      let structureLost = false;
      if (this.convergenceRoute === 'metabolic') {
        structureLost = !c.massDriverRing.built || c.massDriverRing.destroyed || c.massDriverRing.hp <= 0;
      } else if (this.convergenceRoute === 'cognitive') {
        structureLost = this.getActiveBroadcastRelays() < cfg.cognitiveMinRelays;
      }

      if (!c.sabotagePaused && structureLost) {
        c.sabotagePaused = true;
        c.sabotageElapsed = (c.sabotageDuration || this.getWindowDuration()) * cfg.sabotagePauseFrac;
        this._emitAudio('rival_collapse', this.bivouacs[0]?.x ?? 0, this.bivouacs[0]?.y ?? 0, 1.0, 0, 0);
        this.logEvent('CONVERGENCE PAUSED AT 50% · REBUILD TARGET STRUCTURE TO RE-ARM');
        return;
      }

      if (c.sabotagePaused && !structureLost) {
        this._rearmSabotageAfterRebuild();
      }

      if (!c.sabotagePaused) {
        c.sabotageElapsed += dt;
        if (c.sabotageAttackers.length === 0 || c.sabotageElapsed >= c.sabotageDuration) {
          this._finalizeConvergence(this.convergenceRoute || 'hegemony');
        }
      }
    }
  },

  canUnlockLaunchTether() {
    const cfg = GAME.convergence;
    const c = this._getConv();
    if (c.launchTetherUnlocked) return false;
    return this.windowNum >= cfg.launchTetherMinWindow
      && (this.resources.exotic || 0) >= cfg.launchTetherCost.exotic
      && (this.resources.nevenite || 0) >= cfg.launchTetherCost.nevenite;
  },

  unlockLaunchTether() {
    if (!this.canUnlockLaunchTether()) return false;
    const cfg = GAME.convergence;
    const c = this._getConv();
    this.resources.exotic -= cfg.launchTetherCost.exotic;
    this.resources.nevenite -= cfg.launchTetherCost.nevenite;
    c.launchTetherUnlocked = true;
    this.orbitalMiningUnlocked = true;
    const core = this.bivouacs[0] || { x: 0, y: 0 };
    this._emitAudio('build_relay', core.x, core.y, 1.0, 0, 0.25);
    this._pushFloater(core.x, core.y, '+ Launch Tether', '#58b8a8');
    this.logEvent('HIGH-ORBIT LAUNCH TETHER ONLINE · EARLY SPACE LAUNCH AVAILABLE');
    return true;
  },

  canCommitSpaceLaunch() {
    const c = this._getConv();
    return Boolean(this.convergenceState === 'converged' || c.launchTetherUnlocked);
  },

  commitSpaceLaunch() {
    if (!this.canCommitSpaceLaunch()) return null;
    this.getEffectiveCapacity();
    const holdoutList = [];
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (this.isRivalHostile(rv)) {
        holdoutList.push(Object.freeze({
          id: rv.id,
          name: rv.name,
          speciesId: rv.species?.id || 'eciton',
          personality: rv.personality,
          probes: Math.round(rv.probes || 0),
          x: Math.round(rv.x * 10000) / 10000,
          y: Math.round(rv.y * 10000) / 10000
        }));
      }
    }
    const archivedBlueprintList = this.archivedBlueprints.map(bp => Object.freeze({
      id: bp.id,
      name: bp.name,
      tier: bp.tier,
      cat: bp.cat,
      origin: bp.origin,
      era: bp.era || null
    }));
    const routeKey = this.convergenceRoute || null;
    const bonusSpec = GAME.convergence.routeBonuses[routeKey || 'early_launch'] || GAME.convergence.routeBonuses.early_launch;
    const snapshot = Object.freeze({
      v: 1,
      seed: this.seed,
      windowNum: this.windowNum,
      committedAt: Math.round((this.totalTime || 0) * 100) / 100,
      convergenceState: this.convergenceState,
      route: routeKey,
      earlyLaunch: this.convergenceState !== 'converged',
      routeBonus: Object.freeze({
        id: bonusSpec.id,
        label: bonusSpec.label,
        summary: bonusSpec.summary,
        bonuses: Object.freeze([...bonusSpec.bonuses])
      }),
      crustMass: Math.round(this.remainingPlanetMass),
      crustRemainingPct: +this.getCrustRemainingPct().toFixed(2),
      level: this.hivemindLevel,
      holdouts: holdoutList.length,
      holdoutList: Object.freeze(holdoutList),
      archivedBlueprints: archivedBlueprintList.length,
      archivedBlueprintList: Object.freeze(archivedBlueprintList)
    });
    this.launched = true;
    this.spaceTransition = snapshot;
    if (typeof this.unlockSpaceSystem === 'function') {
      this.unlockSpaceSystem(snapshot);
    }
    this.logEvent(`LAUNCH COMMITTED (${bonusSpec.label}) · ${holdoutList.length} HOLDOUTS RECORDED`);
    return snapshot;
  },

  continueOnPlanet() {
    if (this.phase === 'victory') {
      this.phase = 'accumulation';
      return true;
    }
    return false;
  }
};
