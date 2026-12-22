import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  CARGO_ENERGY, CARGO_SALVAGE
} from './state.js';
import { isOverrideAllowedM25, stepArchiveInterestWindow, clearPlasmidsOnRecession } from './m25_presence.js';
import { resetMycelialLeachWindow, m25MicrobialWindowEnd } from './m25_engines.js';
import { addDeposit, FLAG_WRECK, coldCognitionAt, getFluxAtWorld, routeXp, startSitedTrial, evaluateSitedTrialAt, buildDraftPool, evaluateDominoCollapse, computeQuotas, commitAllHives, commitOrientation, activateSignalSpoof, isSignalSpoofUnlocked } from './m4.js';

export function softCap(x, k) {
  if (!Number.isFinite(x) || x <= k || k <= 0) return x;
  return k + k * (x - k) / x;
}

export const economyMethods = {
  _seedInitialTrialBlueprint() {
    this.activeTrials = [this._createBlueprint(1, CAT_COLLECTOR, 'TRIAL')];
  },

  _createBlueprint(tier, catIdx, origin = 'TRIAL') {
    const tInfo = GAME.specTiers[Math.min(4, Math.max(0, tier - 1))];
    const catInfo = GAME.categories[catIdx];
    // Trial-and-error: not guaranteed to be good!
    const qualityRoll = this.rng.improv() + (origin === 'REVELATION' ? 0.42 : origin === 'INSIGHT' ? 0.24 : 0);
    const isFlawed = qualityRoll < 0.34;
    const eff = isFlawed ? +(0.72 + this.rng.improv() * 0.18).toFixed(2) : +(1.12 + tier * 0.14 + this.rng.improv() * 0.20).toFixed(2);
    const anomDelta = isFlawed ? +(0.08 + this.rng.improv() * 0.12).toFixed(2) : 0;
    return {
      id: `BP-${String(this.bpSeq++).padStart(2, '0')}`,
      name: `${catInfo.short}-${tInfo.label} ${isFlawed ? 'Drift' : 'Matrix'}`,
      tier,
      cat: catIdx,
      cost: tInfo.bpCost,
      efficiency: eff,
      anomalyDelta: anomDelta,
      flawed: isFlawed,
      diagnosed: false,
      diagProgress: 0,
      decay: 1.0,
      origin
    };
  },

  computeHivemindLevel(totalXp) {
    const xp = Math.max(0, Number.isFinite(totalXp) ? totalXp : 0);
    const table = GAME.memory.levelThresholds;
    if (!Array.isArray(table) || table.length === 0) {
      return 1 + Math.floor(Math.sqrt(xp / 45));
    }
    let lvl = 1;
    for (let i = 1; i < table.length; i++) {
      if (xp >= table[i]) lvl = i + 1;
      else break;
    }
    const last = table[table.length - 1];
    if (xp > last) {
      const step = GAME.memory.levelStepAboveTable || 200000;
      lvl = table.length + Math.floor((xp - last) / step);
    }
    return lvl;
  },

  getEffectiveCapacity() {
    this.hivemindLevel = this.computeHivemindLevel(this.schemaXp + this.appliedXp);
    const capSoftK = GAME.memory.softCaps?.capacityFlat || 80;
    let cap = this.capacityBase
      + 10 * (this.hivemindLevel - 1)
      + Math.max(0, this.bivouacs.length - 1) * GAME.memory.bivouacCapacityGain
      + Math.min(8, this._playerDirectorCount) * GAME.memory.directorCapacityGain
      + softCap(this.capacityCards, capSoftK)
      + (this.metaInsights.permanentCapacity || 0);
    if (this.activeGambits.cannibalize > 0) cap *= 0.75;
    if (this.activeGambits.volatile_compress > 0) cap *= 1.50;
    return Math.max(40, Math.round(cap));
  },

  _grantFailureSchemaXp(rawXp) {
    const cap = GAME.memory.maxFailureSchemaXpPerWindow || 40;
    const used = this.failureSchemaXpThisWindow || 0;
    const room = Math.max(0, cap - used);
    const granted = Math.min(room, Math.max(0, Math.round(rawXp || 0)));
    if (granted > 0) {
      this.schemaXp += granted;
      this.failureSchemaXpThisWindow = used + granted;
    }
    return granted;
  },

  discardTrial(bpId) {
    const idx = this.activeTrials.findIndex(b => b.id === bpId);
    if (idx < 0) return false;
    const bp = this.activeTrials.splice(idx, 1)[0];
    const granted = this._grantFailureSchemaXp(14);
    this.logEvent(`TRIAL DISCARDED (${bp.id}) · +${granted} FAILURE SCHEMA XP`);
    return true;
  },

  getArchiveUsed() {
    let sum = 0;
    for (const bp of this.archivedBlueprints) sum += (bp.cost || 0);
    // R49: a living Avatar's Memory Lock counts as used Memory (M2.5 only; avMemLock is 0 without an Avatar)
    if (this.m25 && this.m25.enabled && this.m25.coop) sum += this.m25.coop.avMemLock[0];
    return sum + Math.round(this.fragmentationMemory || 0);
  },

  getSchemaCap() {
    this.getEffectiveCapacity();
    return (GAME.memory.baseSchemaCap || 4) + Math.max(1, this.hivemindLevel || 1);
  },

  getCoreBlueprintCount() {
    return this.archivedBlueprints.length;
  },

  getFidelityFor(tier, catIdx, nearDirector = false) {
    const tInfo = GAME.specTiers[Math.min(4, Math.max(0, tier - 1))];
    const cInfo = GAME.categories[catIdx] || GAME.categories[0];
    const complexity = tInfo.complexity * cInfo.complexityMult;
    const capRatio = this.getEffectiveCapacity() / Math.max(1, complexity);
    const risk = GAME.doctrine.risks[this.riskIdx];
    let fid = 0.25 + capRatio * 0.42 + this.mods.fidelityFlat + this.metaInsights.fidelityFloor + risk.fidelityMod;
    if (nearDirector && !(this.activeGambits.unfiltered_mut > 0)) fid += GAME.synergy.directorStabilityBonus;
    if (this.activeGambits.overclock_rep > 0) fid += GAME.gambits[0].fidelityDelta;
    if (this.weather.solarStormTimer > 0) fid -= 0.14;
    if (this.integrationShock > 0) fid -= 0.12;
    const exhPen = GAME.antiSnowball?.exhaustion?.fidelityPenalty ?? 0.20;
    const winX = this.m2 ? (this.m2.windowExhaustion || 0) : 0;
    if (winX > 0) fid -= exhPen * winX * Math.sqrt(winX);
    const sw = this.m2 && this.m2.swarm;
    if (sw && sw.chaosSpike > 0) fid -= sw.chaosSpike;
    if (this.m4 && this.m4.enabled && this.m4.swarmScale === 'condensed') {
      fid += GAME.m4Config?.condensedFidelityBonus ?? 0.08;
    }
    return Math.max(0.03, Math.min(0.95, fid));
  },

  getSafeMilitaryShare(level = 1) {
    const ex = GAME.antiSnowball?.exhaustion;
    const base = ex ? ex.safeBase : 0.20;
    const perL = ex ? ex.safePerLevel : 0.04;
    const minS = ex ? ex.safeMin : 0.24;
    const maxS = ex ? ex.safeMax : 0.68;
    return Math.max(minS, Math.min(maxS, base + perL * Math.max(1, level || 1)));
  },

  _emitExhaustionPulse(factionId, kind) {
    const text = kind === 'overextended' ? '- Overextended' : '+ Recovered';
    const color = kind === 'overextended' ? '#fb7185' : '#58b8a8';
    if (factionId === 0) {
      const core = this.bivouacs && this.bivouacs[0];
      if (core && this.fxFloaters) {
        if (this.fxFloaters.length > 24) this.fxFloaters.shift();
        this.fxFloaters.push({ x: core.x, y: core.y, text, color, ttl: 2.6, maxTtl: 2.6, liveOnly: false });
      }
      return;
    }
    const rv = factionId > 0 && this.rivals ? this.rivals[factionId - 1] : null;
    if (!rv) return;
    rv.lastExhaustPulse = text;
    if (this.isLiveVisible(rv.x, rv.y)) {
      if (this.fxFloaters) {
        if (this.fxFloaters.length > 24) this.fxFloaters.shift();
        this.fxFloaters.push({ x: rv.x, y: rv.y, text, color, ttl: 2.6, maxTtl: 2.6, liveOnly: true });
      }
      if (rv.lastSeen) rv.lastSeen.lastExhaustPulse = text;
    }
  },

  transmuteCommonToUncommon(factionId = 0, units = 1) {
    let cost = GAME.antiSnowball?.transmuteCommonCost ?? 10;
    if (this.m25 && this.m25.enabled && this.m25.presence) {
      const A = this.m25.presence.archiveInterest[factionId & 15] || 0;
      cost = Math.max(8, cost - 10 * A);
    }
    const cap = GAME.antiSnowball?.transmuteCapPerWindow ?? 6;
    let done = 0;
    const want = Math.max(0, Math.floor(units || 0));
    if (factionId === 0) {
      while (done < want && (this.m2.transmutedThisWindow || 0) < cap && (this.resources.common || 0) >= cost) {
        this.resources.common -= cost;
        this.resources.uncommon = (this.resources.uncommon || 0) + 1;
        if (this.m4 && this.m4.enabled && cost > 1) {
          addDeposit(this.m4.depositPool, { x: this.bivouacs?.[0]?.x || 0, y: this.bivouacs?.[0]?.y || 0, mass: cost - 1, flags: FLAG_WRECK, owner: 0 });
        }
        this.discoveredResources.uncommon = true;
        this.m2.transmutedThisWindow = (this.m2.transmutedThisWindow || 0) + 1;
        done++;
      }
      return done;
    }
    const rv = factionId > 0 && this.rivals ? this.rivals[factionId - 1] : null;
    if (!rv || !rv.alive) return 0;
    if (!rv.res) rv.res = { common: rv.mass || 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
    while (done < want && (rv.transmutedThisWindow || 0) < cap && (rv.res.common || 0) >= cost) {
      rv.res.common -= cost;
      rv.res.uncommon = (rv.res.uncommon || 0) + 1;
      if (this.m4 && this.m4.enabled && cost > 1) {
        addDeposit(this.m4.depositPool, { x: rv.x || 0, y: rv.y || 0, mass: cost - 1, flags: FLAG_WRECK, owner: factionId });
      }
      rv.transmutedThisWindow = (rv.transmutedThisWindow || 0) + 1;
      done++;
    }
    return done;
  },

  computeOverCapGambleChance(cost, freeCap, bpTier = 3, bpCat = 0) {
    const c = Math.max(0, Number(cost) || 0);
    const fc = Math.max(0, Number(freeCap) || 0);
    if (c <= fc) return 1.0;
    const over = c - fc;
    const baseFid = this.getFidelityFor(bpTier, bpCat, false);
    const pityThresh = GAME.memory.gamblePityThreshold ?? 2;
    const pityBonus = (this.gambleFailStreak || 0) >= pityThresh ? (GAME.memory.gamblePityBonus ?? 0.15) : 0;
    const raw = baseFid * Math.exp(-1.2 * over / Math.max(1, c)) + pityBonus;
    return Math.max(0.05, Math.min(0.95, raw));
  },

  _recomputeSoftMods() {
    const rm = this.m2.rawMods;
    const sc = GAME.memory.softCaps;
    this.mods.repMult = Math.max(0.40, 1 + softCap(rm.repMult, sc.repMult));
    this.mods.speedBonus = Math.max(-0.45, softCap(rm.speedBonus, sc.speedBonus));
    this.mods.harvestFlat = softCap(rm.harvestFlat, sc.harvestFlat);
    const cEff = Math.max(0.35, 1 + softCap(rm.combatMult, sc.combat));
    const totalCEff = Math.max(0.35, 1 + softCap(rm.combatMult + rm.soldierCombatMult, sc.combat));
    this.mods.combatMult = cEff;
    this.mods.soldierCombatMult = Math.max(0.35, totalCEff / cEff);
    this.mods.fidelityFlat = softCap(rm.fidelityFlat, sc.fidelityFlat);
    this.mods.energyDrainCut = Math.max(-0.60, Math.min(0.45, softCap(rm.energyDrainCut, sc.energyDrainCut)));
    this.mods.haulMult = Math.max(0.40, 1 + softCap(rm.haulMult, sc.haulMult));
    this.mods.sensorBonus = Math.max(-0.40, softCap(rm.sensorBonus, sc.sensorBonus));
    this.mods.xpGainMult = Math.max(0.40, 1 + softCap(rm.xpGainMult, sc.xpGainMult));
  },

  unslotBlueprint(bpId) {
    if (this.phase !== 'introspection') return false;
    if ((this.m2.swapsUsedThisIntrospection || 0) >= 1) return false;
    const idx = this.archivedBlueprints.findIndex(b => b.id === bpId);
    if (idx < 0) return false;
    const bp = this.archivedBlueprints.splice(idx, 1)[0];
    bp.decay = 1.0;
    this.volatileBuffer.push(bp);
    const frag = Math.round((bp.cost || 0) * (GAME.memory.fragmentationRate || 0.20));
    this.fragmentationMemory = (this.fragmentationMemory || 0) + frag;
    this.m2.swapsUsedThisIntrospection = 1;
    if (bp.cardId) {
      const curR = this.m2.cardRanks[bp.cardId] || 0;
      const card = GAME.blueprintPool.find(c => c.id === bp.cardId);
      if (card && curR > 0) {
        const scales = GAME.memory.rankScales || [1.0, 0.6, 0.4];
        const scale = scales[Math.min(scales.length - 1, curR - 1)] ?? 0.4;
        if (curR <= 1) delete this.m2.cardRanks[bp.cardId];
        else this.m2.cardRanks[bp.cardId] = curR - 1;
        if (card.unique) this.ownedUniqueIds.delete(bp.cardId);
        if (card.effect) this._revertCardEffect(card.effect, scale);
      }
    }
    this.logEvent(`UNSLOTTED ${bp.name} -> VOLATILE BUFFER (+${frag} FRAGMENTATION)`);
    return true;
  },

  activateGambit(id, free = false) {
    if (this.phase !== 'accumulation') return false;
    if (this.m25 && this.m25.enabled && GAME.m25x.presence && !isOverrideAllowedM25(id)) return false;
    const g = GAME.gambits.find(x => x.id === id);
    if (!g || (this.gambitCooldowns[id] || 0) > 0 || (this.activeGambits[id] || 0) > 0) return false;
    const exoCost = (!free && g.exoticCost) ? g.exoticCost : 0;
    if (exoCost > 0 && (this.resources.exotic || 0) < exoCost) return false;
    if (exoCost > 0) this.resources.exotic -= exoCost;
    this.activeGambits[id] = g.duration;
    this.gambitCooldowns[id] = g.cooldown;
    this.logEvent(`Override active: ${g.name} (${g.duration}s${exoCost > 0 ? ` · −${exoCost} Exotic` : ''})`, this.bivouacs[0].x, this.bivouacs[0].y);
    return true;
  },

  forceDormancy() {
    if (this.phase === 'accumulation') {
      if (this.m4 && this.m4.enabled) {
        this._advanceNextWindow();
      }
      this._enterIntrospection();
      return true;
    }
    return false;
  },

  _sampleUnique(arr, count, weightFn = null) {
    const copy = arr.slice();
    const out = [];
    while (out.length < count && copy.length > 0) {
      if (!weightFn) {
        const idx = Math.floor(this.rng.draft() * copy.length);
        out.push(copy.splice(idx, 1)[0]);
      } else {
        let totalW = 0;
        for (const item of copy) totalW += Math.max(0.1, weightFn(item));
        let r = this.rng.draft() * totalW;
        let pick = copy.length - 1;
        for (let k = 0; k < copy.length; k++) {
          r -= Math.max(0.1, weightFn(copy[k]));
          if (r <= 0) { pick = k; break; }
        }
        out.push(copy.splice(pick, 1)[0]);
      }
    }
    return out;
  },

  getEraForWindow(w = this.windowNum) {
    const wn = Number.isFinite(w) ? w : 1;
    return wn <= 3 ? 'early' : (wn <= 6 ? 'mid' : 'late');
  },

  _syncBankedQueue() {
    if (!Array.isArray(this.bankedDraftQueue)) this.bankedDraftQueue = [];
    const maxBank = GAME.memory.maxBankedIntrospections;
    if (this.bankedDraftQueue.length > maxBank) {
      this.bankedDraftQueue.length = maxBank;
    }
    const target = Math.min(maxBank, Math.max(0, Math.round(this.bankedIntrospections || 0)));
    while (this.bankedDraftQueue.length < target) {
      this.bankedDraftQueue.push({ windowNum: this.windowNum, era: this.getEraForWindow(this.windowNum) });
    }
    this.bankedIntrospections = this.bankedDraftQueue.length;
  },

  drainNextBankedIntrospection() {
    this._syncBankedQueue();
    if (this.bankedDraftQueue.length === 0) return false;
    const next = this.bankedDraftQueue.shift();
    this.bankedIntrospections = this.bankedDraftQueue.length;
    this._enterIntrospection({
      era: next?.era || this.getEraForWindow(next?.windowNum || this.windowNum),
      bankedWindowNum: next?.windowNum || this.windowNum,
      isBanked: true
    });
    return true;
  },

  getEffectiveDraftEraRank(draftEra = this.currentDraftEra) {
    const eraMap = { early: 0, mid: 1, late: 2 };
    const baseRank = eraMap[draftEra] ?? 0;
    this.getEffectiveCapacity();
    const lvl = this.hivemindLevel || 1;
    const levelRank = lvl >= 9 ? 2 : (lvl >= 5 ? 1 : 0);
    return Math.max(baseRank, levelRank);
  },

  _getEligiblePoolCards(poolName, effRank, excludeIds = null) {
    const eraMap = { early: 0, mid: 1, late: 2 };
    const baseSrc = poolName === 'accumulation' ? GAME.accumulationPool
      : poolName === 'hivemind' ? GAME.hivemindPool
      : GAME.blueprintPool;
    const spaceUnlocked = Boolean(this.space && this.space.unlocked);
    const spacePool = (spaceUnlocked && GAME.spaceCards && GAME.spaceCards[poolName])
      ? GAME.spaceCards[poolName]
      : null;
    const m25Pool = (this.m25 && this.m25.enabled && GAME.m25StrainCards && GAME.m25StrainCards[poolName])
      ? GAME.m25StrainCards[poolName]
      : null;
    let src = spacePool ? baseSrc.concat(spacePool) : baseSrc;
    if (m25Pool) src = src.concat(m25Pool);
    const schemaCap = this.getSchemaCap();
    const schemaCount = this.m2.passiveSchemas.length;
    const filterFn = (c) => {
      if (excludeIds && excludeIds.has(c.id)) return false;
      if (!spaceUnlocked && c.spaceCard) return false;
      // R39: Phase out Early-Era surface cards once Star System Phase B is unlocked
      if (spaceUnlocked && c.era === 'early' && !c.spaceCard) return false;
      if (!c.spaceCard && (eraMap[c.era] ?? 0) > effRank) return false;
      const curRank = this.m2.cardRanks[c.id] || 0;
      const maxRank = c.maxRank || (c.unique ? 1 : 3);
      if (curRank >= maxRank) return false;
      if (c.unique && this.ownedUniqueIds.has(c.id)) return false;
      if (poolName === 'blueprint' && c.bpKind === 'schema' && curRank === 0 && schemaCount >= schemaCap) {
        return false;
      }
      return true;
    };
    return src.filter(filterFn);
  },

  _sampleEraPool(eligible, slotsToFill, effRank, baseWeightFn = null) {
    if (slotsToFill <= 0 || eligible.length === 0) return [];
    const eraMap = { early: 0, mid: 1, late: 2 };
    const ew = GAME.memory.eraWeights || { current: 3.0, prev: 1.5, twoBack: 0.5 };
    const weightFn = (c) => {
      const diff = Math.max(0, effRank - (eraMap[c.era] ?? 0));
      const eraW = diff === 0 ? ew.current : (diff === 1 ? ew.prev : ew.twoBack);
      return eraW * (baseWeightFn ? baseWeightFn(c) : 1.0);
    };
    const out = [];
    const pickedIds = new Set();
    if (effRank >= 1 && slotsToFill >= 2) {
      const curEraEligible = eligible.filter(c => (eraMap[c.era] ?? 0) === effRank);
      const guaranteeCount = Math.min(2, curEraEligible.length, slotsToFill);
      if (guaranteeCount > 0) {
        const guaranteed = this._sampleUnique(curEraEligible, guaranteeCount, weightFn);
        for (const g of guaranteed) {
          out.push(g);
          pickedIds.add(g.id);
        }
      }
    }
    const remSlots = slotsToFill - out.length;
    if (remSlots > 0) {
      const rest = eligible.filter(c => !pickedIds.has(c.id));
      const extra = this._sampleUnique(rest, remSlots, weightFn);
      for (const e of extra) out.push(e);
    }
    return out;
  },

  _settleAccumulationWindowEnd() {
    // Award Mastery XP using sublinear sqrt(harvested) + window XP delta, capped at +1 Rank per window (M3)
    const windowXpDelta = Math.max(0, (this.schemaXp + this.appliedXp) - (this._internal.windowXpStart || 0));
    const masteryGain = Math.round((18 + Math.sqrt(Math.max(0, this.windowTelemetry.harvested)) * 1.5 + windowXpDelta * 0.02) * (1 + this.mods.masteryXpMult));
    const prevRank = this.getDirectiveRank(this.windowDirective);
    const curMastery = this.directiveMastery[this.windowDirective] || 0;
    const rankCaps = [104, 209, 359, 99999, 99999]; // prevents skipping more than +1 rank per window (thresholds: 35, 105, 210, 360)
    const nextCap = rankCaps[Math.min(4, Math.max(0, prevRank - 1))];
    this.directiveMastery[this.windowDirective] = Math.min(nextCap, curMastery + masteryGain);
    const newRank = this.getDirectiveRank(this.windowDirective);
    if (newRank > prevRank) {
      this.logEvent(`DIRECTIVE RANK UP: ${this.windowDirective.toUpperCase()} REACHED RANK ${['I','II','III','IV','V'][newRank - 1]}`);
    }

    // Safety Valve 4 (R17): 1d Near-Orbit >= 1 Nevenite/window floor
    if (this.nearOrbitUnlocked && (this.m2.nearOrbitNeveniteThisWindow || 0) < 1.0) {
      let floorGrant = 1.0 - (this.m2.nearOrbitNeveniteThisWindow || 0);
      if (this.m25 && this.m25.enabled) {
        // R44: the floor moves Nevenite out of the finite Nevenite (tier 4) orbital rocks; it never mints.
        // The rockMassMu ledger covers rocks 0..7 only, and the Nevenite rock is outside it, so debit the rock itself.
        const orbs = this.orbitalNodes || [];
        let want = floorGrant;
        for (let r = 0; r < orbs.length && want > 0; r++) {
          const on = orbs[r];
          if (!on || on.tier !== 4 || !(on.amount > 0)) continue;
          const take = Math.min(want, on.amount);
          on.amount -= take;
          want -= take;
        }
        floorGrant -= want;
      }
      this.resources.nevenite = (this.resources.nevenite || 0) + floorGrant;
      this.discoveredResources.nevenite = true;
      this.m2.nearOrbitNeveniteThisWindow = 1.0;
    }

    // Wave A4: Window-end Metabolic Singularity consolidated mass share evaluation (R33.2)
    this._evaluateWindowConvergence();
    // S5 (M2.5): truce frontier, Spire decay and the window dominance share (after the R33.2 shares)
    if (this.m25 && this.m25.enabled && this.m25.world) this._m25WorldWindowEnd();

    // Equal-Parity Convex Exhaustion End-of-Window Settlement (R31, E13)
    const exCfg = GAME.antiSnowball.exhaustion;
    const settleExhaustion = (curX, curStreak, directive, overshootIntegral, elapsed, facId) => {
      const prevX = curX || 0;
      let streak = directive === 'aggression' ? (curStreak || 0) + 1 : 0;
      const meanO = elapsed > 0.1 ? (overshootIntegral / elapsed) : 0;
      const streakMult = Math.min(exCfg.streakMax, 1 + exCfg.streakStep * Math.max(0, streak - 1));
      const deltaX = exCfg.gainCoeff * meanO * streakMult;
      let nextX = prevX;
      if (deltaX > 0) nextX = Math.min(1.0, nextX + deltaX);
      if (directive !== 'aggression') {
        nextX = Math.max(0, exCfg.nonAggroDecayMult * nextX - exCfg.nonAggroDecayFlat);
      } else if (meanO <= 1e-6) {
        nextX = Math.max(0, exCfg.safeAggroDecayMult * nextX);
      }
      if (nextX - prevX >= 0.04) this._emitExhaustionPulse(facId, 'overextended');
      else if (prevX - nextX >= 0.03) this._emitExhaustionPulse(facId, 'recovered');
      return { x: nextX, streak };
    };
    const pRes = settleExhaustion(
      this.exhaustion, this.aggressionStreak, this.windowDirective,
      this.m2.overshootIntegral || 0, this.m2.windowElapsed || 0, 0
    );
    this.exhaustion = pRes.x;
    this.aggressionStreak = pRes.streak;
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      if (!rv.alive) continue;
      const rRes = settleExhaustion(
        rv.exhaustion || 0, rv.aggressionStreak || 0, rv.directive,
        rv.overshootIntegral || 0, rv.windowElapsed || 0, rv.id
      );
      rv.exhaustion = rRes.x;
      rv.aggressionStreak = rRes.streak;
    }
  },

  _enterIntrospection(opts = {}) {
    const prevPhase = this.phase;
    this.currentDraftEra = opts.era || this.getEraForWindow(this.windowNum);
    this._internal.currentDraftIsBanked = Boolean(opts.isBanked);
    this.m2.swapsUsedThisIntrospection = 0;
    this.phase = 'introspection';
    this.phaseTime = 0;
    this.pings = [];
    this._emitAudio('dormancy', this.bivouacs[0]?.x ?? 0, this.bivouacs[0]?.y ?? 0, 1.0, this.windowNum, 0);

    let contestedCount = 0;
    if (!this._internal.currentDraftIsBanked) {
      // Clear temporary Fragmentation from previous Introspection swap (R29)
      this.fragmentationMemory = 0;

      // Phase A.5 (M2.5): R52 Archive Interest, R53 Recession Plasmid Clear, R50 Leach Window Reset
      if (this.m25 && this.m25.enabled) {
        if (this.m25.presence) {
          const capBase = Math.max(1, typeof this.getEffectiveCapacity === 'function' ? this.getEffectiveCapacity() : (this.capacityBase || 100));
          const usedCap = typeof this.getArchiveUsed === 'function' ? this.getArchiveUsed() : 0;
          const freeRatio = Math.max(0, (capBase - usedCap) / capBase);
          const prevA = this.m25.presence.archiveInterest[0] || 0;
          const nextA = stepArchiveInterestWindow(this.m25.presence, 0, freeRatio);
          if (this.m4 && this.m4.enabled && nextA > prevA) {
            const core = this.bivouacs && this.bivouacs[0];
            const coldArch = coldCognitionAt(getFluxAtWorld(this, core ? core.x : 0, core ? core.y : 0)).archiveBonus;
            if (coldArch > 0) {
              this.m25.presence.archiveInterest[0] = Math.min(0.20, prevA + (nextA - prevA) * (1 + coldArch));
            }
          }
          clearPlasmidsOnRecession(this.m25.presence);
        }
        if (this.m25.engines) {
          resetMycelialLeachWindow(this.m25.engines);
          m25MicrobialWindowEnd(this);
        }
      }

      // E7 Stalemate Escalation: track multi-window contested veins
      for (let n = 0; n < this.nodes.length; n++) {
        const nd = this.nodes[n];
        if (nd.contested && nd.amount > 0.1) {
          nd.contestedWindows = Math.min(10, (nd.contestedWindows || 0) + 1);
          contestedCount++;
        } else {
          nd.contestedWindows = 0;
        }
        nd.contested = false;
      }

      // Decay Volatile Buffer (R15)
      const decayRate = Math.max(0.10, GAME.memory.volatileDecayPerWindow * this.config.decayRate * (1 - this.decayCut));
      for (const bp of this.volatileBuffer) bp.decay -= decayRate;
      this.volatileBuffer = this.volatileBuffer.filter(bp => bp.decay > 0.05);

      const alreadySettledM4 = Boolean(
        this.m4 && this.m4.enabled && (
          this.m4._windowEndSettled === this.windowNum ||
          (prevPhase === 'orientation' && !(this.m2 && this.m2.windowElapsed > 0))
        )
      );
      if (!alreadySettledM4) {
        this._settleAccumulationWindowEnd();
      }
    }

    // Compute dominant observed function/category for causal telemetry & pool weighting
    const fNames = ['COLLECTION', 'EXPANSION', 'AGGRESSION', 'CONSOLIDATION', 'IMPROVISATION'];
    const cNames = GAME.categories.map(c => c.name.toUpperCase());
    let maxF = 0, maxC = 0;
    for (let i = 1; i < 5; i++) if (this.observedFunctions[i] > this.observedFunctions[maxF]) maxF = i;
    for (let i = 1; i < 6; i++) if (this.observedCategories[i] > this.observedCategories[maxC]) maxC = i;
    this.windowTelemetry.dominantFunction = fNames[maxF];
    this.windowTelemetry.dominantCategory = cNames[maxC];

    const domFunc = fNames[maxF];
    const domCatId = GAME.categories[maxC].id;
    const dirTag = this.windowDirective.toUpperCase();
    const obsAberr = this.observedAberrations || 0;
    const cardWeight = (card) => {
      let w = 1.0;
      const tUp = (card.tag || '').toUpperCase();
      if (tUp === domFunc || tUp === dirTag) w += 1.8;
      if (card.cat === domCatId) w += 1.0;
      if (contestedCount > 0 && (tUp === 'AGGRESSION' || tUp === 'IMPROVISATION')) w += Math.min(2.0, contestedCount * 0.45);
      if (card.rarity === 'Aberrant' || tUp === 'ABERRANT') {
        w = obsAberr > 0.35 ? (w + 1.6 + Math.min(2.0, obsAberr * 0.4)) : 0.25;
      }
      return w;
    };

    // R28: Era-gated eligibility with Level 5/9 early-unlock bypass & >=2 current-Era guarantee
    const effRank = this.getEffectiveDraftEraRank(this.currentDraftEra);
    const availAcc = this._getEligiblePoolCards('accumulation', effRank);
    const availHiv = this._getEligiblePoolCards('hivemind', effRank);
    const availBp = this._getEligiblePoolCards('blueprint', effRank);

    const accOffers = this._sampleEraPool(availAcc, Math.min(5, availAcc.length), effRank, cardWeight);
    const hivOffers = this._sampleEraPool(availHiv, Math.min(5, availHiv.length), effRank, cardWeight);

    // Blueprint Pool: inject up to 2 discovered Volatile Blueprints (prioritizing REVELATION & Apex BPs) + fill remaining slots up to 5
    const bpOffers = [];
    const freeCap = Math.max(0, this.getEffectiveCapacity() - this.getArchiveUsed());
    const volRanked = this.windowNum >= 3
      ? this.volatileBuffer.slice().sort((a, b) => (b.origin === 'REVELATION' ? 1 : 0) - (a.origin === 'REVELATION' ? 1 : 0))
      : this.volatileBuffer;
    for (let b = 0; b < Math.min(2, volRanked.length); b++) {
      const topBp = volRanked[b];
      const p = this.computeOverCapGambleChance(topBp.cost, freeCap, topBp.tier || 3, topBp.cat || 0);
      const fidelityPct = Math.round(p * 100);
      bpOffers.push({
        id: `codify_${topBp.id}`,
        pool: 'blueprint',
        era: this.currentDraftEra,
        rarity: 'Volatile',
        bpKind: 'core',
        bpType: 'Volatile',
        kind: 'blueprint_gamble',
        title: `Codify ${topBp.name}`,
        desc: fidelityPct === 100
          ? `${topBp.cost} Memory · Archive ${topBp.id} permanently (${topBp.efficiency}× output).`
          : `${topBp.cost} Memory · Archive ${topBp.id} (${topBp.efficiency}× output).`,
        tradeoff: fidelityPct < 100 ? `${fidelityPct}% fidelity — exceeds free Memory (${freeCap}/${topBp.cost}).` : '',
        bpId: topBp.id,
        cost: topBp.cost,
        tier: topBp.tier || 3,
        cat: topBp.cat || 0,
        fidelityPct
      });
    }
    const volBpOffers = bpOffers.slice();
    const staticSlots = Math.max(0, 5 - bpOffers.length);
    const staticBps = this._sampleEraPool(availBp, Math.min(staticSlots, availBp.length), effRank, cardWeight);
    for (const sbp of staticBps) bpOffers.push(sbp);

    // Pool exhaustion fallback (R28): if < 2 offers in a pool, auto-grant +15 Schema XP per missing pick
    for (const [pName, offers] of [['accumulation', accOffers], ['hivemind', hivOffers], ['blueprint', bpOffers]]) {
      if (offers.length < 2) {
        const missing = 2 - offers.length;
        const xpBonus = missing * 15;
        this.schemaXp += xpBonus;
        this.logEvent(`POOL EXHAUSTED (${pName.toUpperCase()}) · +${xpBonus} SCHEMA XP`);
      }
    }

    const m4BpBase = (this.m4 && this.m4.enabled)
      ? buildDraftPool(this, 'blueprint', { direction: this.windowDirective, scale: this.m4.swarmScale }).offered
      : null;
    const m4BpOffered = m4BpBase
      ? (volBpOffers.length > 0
        ? (m4BpBase.length >= 5
          ? [...volBpOffers, ...m4BpBase.slice(0, Math.max(0, 4 - volBpOffers.length)), m4BpBase[m4BpBase.length - 1]]
          : [...volBpOffers, ...m4BpBase.slice(0, Math.max(0, 5 - volBpOffers.length))])
        : m4BpBase)
      : null;
    const m4Pools = (this.m4 && this.m4.enabled)
      ? {
          accumulation: buildDraftPool(this, 'accumulation', { direction: this.windowDirective, scale: this.m4.swarmScale }).offered,
          hivemind: buildDraftPool(this, 'hivemind', { direction: this.windowDirective, scale: this.m4.swarmScale }).offered,
          blueprint: m4BpOffered
        }
      : null;

    this.introspectionPools = m4Pools || {
      accumulation: accOffers,
      hivemind: hivOffers,
      blueprint: bpOffers
    };
    this.introspectionPicks = {
      accumulation: [],
      hivemind: [],
      blueprint: []
    };
    // R28: If eligible < 6, disable reroll (-1); else guarantee 1 reroll slot per pool
    const activeAcc = this.introspectionPools.accumulation;
    const activeHiv = this.introspectionPools.hivemind;
    const activeBp = this.introspectionPools.blueprint;
    const bpVolatileCount = activeBp.filter(c => c.kind === 'blueprint_gamble').length;
    const bpRerollIdx = (availBp.length + bpVolatileCount < 6 || activeBp.length === 0)
      ? -1
      : (activeBp.length > bpVolatileCount
        ? bpVolatileCount + Math.floor(this.rng.draft() * (activeBp.length - bpVolatileCount))
        : Math.floor(this.rng.draft() * activeBp.length));
    this.introspectionRerolls = {
      accumulation: (availAcc.length >= 6 && activeAcc.length > 0) ? Math.floor(this.rng.draft() * activeAcc.length) : -1,
      hivemind: (availHiv.length >= 6 && activeHiv.length > 0) ? Math.floor(this.rng.draft() * activeHiv.length) : -1,
      blueprint: bpRerollIdx
    };

    // Compatibility alias for existing single-pick headless tests
    this.introspectionOffers = [activeBp[0], activeHiv[0], activeAcc[0]];

    if (this.autoCycle) {
      this.introspectionPicks = {
        accumulation: activeAcc.length >= 2 ? [0, 1] : (activeAcc.length === 1 ? [0] : []),
        hivemind: activeHiv.length >= 2 ? [0, 1] : (activeHiv.length === 1 ? [0] : []),
        blueprint: activeBp.length >= 2 ? [0, 1] : (activeBp.length === 1 ? [0] : [])
      };
      this.confirmIntrospectionPools();
    }
  },

  rerollPoolCard(poolName, idx) {
    if (this.phase !== 'introspection') return false;
    if (!this.introspectionRerolls || this.introspectionRerolls[poolName] !== idx) return false;
    const pool = this.introspectionPools[poolName];
    if (!pool || idx < 0 || idx >= pool.length) return false;
    const shownIds = new Set(pool.map(c => c.id));
    const effRank = this.getEffectiveDraftEraRank(this.currentDraftEra);
    const candidates = this._getEligiblePoolCards(poolName, effRank, shownIds);
    if (candidates.length === 0) {
      this.introspectionRerolls[poolName] = -1;
      return false;
    }
    const eraMap = { early: 0, mid: 1, late: 2 };
    const ew = GAME.memory.eraWeights || { current: 3.0, prev: 1.5, twoBack: 0.5 };
    const picked = this._sampleUnique(candidates, 1, (c) => {
      const diff = Math.max(0, effRank - (eraMap[c.era] ?? 0));
      return diff === 0 ? ew.current : (diff === 1 ? ew.prev : ew.twoBack);
    });
    const nextCard = picked[0];
    if (!nextCard) {
      this.introspectionRerolls[poolName] = -1;
      return false;
    }
    pool[idx] = { ...nextCard };
    // Keep legacy introspectionOffers synchronized if slot 0 was rerolled
    if (idx === 0 && this.introspectionOffers && this.introspectionOffers.length === 3) {
      const legacySlot = poolName === 'blueprint' ? 0 : (poolName === 'hivemind' ? 1 : 2);
      this.introspectionOffers[legacySlot] = pool[0];
    }
    // Unselect if that slot was selected
    const picks = this.introspectionPicks[poolName];
    const pPos = picks.indexOf(idx);
    if (pPos >= 0) picks.splice(pPos, 1);
    this.introspectionRerolls[poolName] = -1;
    return true;
  },

  pickPoolCard(poolName, idx) {
    if (this.phase !== 'introspection') return false;
    const pool = this.introspectionPools[poolName];
    const picks = this.introspectionPicks[poolName];
    if (!pool || !picks || idx < 0 || idx >= pool.length) return false;
    const pos = picks.indexOf(idx);
    if (pos >= 0) {
      picks.splice(pos, 1);
      return true;
    }
    if (picks.length >= 2) picks.shift();
    picks.push(idx);
    return true;
  },

  isIntrospectionReady() {
    const needAcc = Math.min(2, this.introspectionPools.accumulation.length);
    const needHiv = Math.min(2, this.introspectionPools.hivemind.length);
    const needBp = Math.min(2, this.introspectionPools.blueprint.length);
    return this.introspectionPicks.accumulation.length === needAcc
      && this.introspectionPicks.hivemind.length === needHiv
      && this.introspectionPicks.blueprint.length === needBp;
  },

  _applyCardEffect(e, scale = 1.0) {
    const rm = this.m2.rawMods;
    const coreX = this.bivouacs[0] ? this.bivouacs[0].x : 0;
    const coreY = this.bivouacs[0] ? this.bivouacs[0].y : 0;
    if (e.ratchetUnlock) this.mods.ratchetUnlock = true;
    if (e.ratchetBonus) this.mods.ratchetExp += e.ratchetBonus * scale;
    if (e.haulMult) rm.haulMult += e.haulMult * scale;
    if (e.haulCapFlat) this.mods.haulCapFlat += e.haulCapFlat * scale;
    if (e.xpRelayMult) this.mods.xpRelayMult += e.xpRelayMult * scale;
    if (e.capacityFlat) {
      this.capacityCards += Math.round(e.capacityFlat * scale);
      if (e.capacityFlat > 0) {
        const prevX = this.exhaustion || 0;
        const capRec = GAME.antiSnowball?.exhaustion?.capacityCardRecovery ?? 0.03;
        this.exhaustion = Math.max(0, prevX - capRec);
        if (prevX - this.exhaustion >= 0.02) this._emitExhaustionPulse(0, 'recovered');
      }
    }
    if (e.decayCut) this.decayCut = Math.max(-0.3, Math.min(0.65, this.decayCut + e.decayCut * scale));
    if (e.fidelityFlat) rm.fidelityFlat += e.fidelityFlat * scale;
    if (e.repMult) rm.repMult += e.repMult * scale;
    if (e.xpGainMult) rm.xpGainMult += e.xpGainMult * scale;
    if (e.diagSpeed) this.mods.diagSpeed += e.diagSpeed * scale;
    if (e.combatMult) rm.combatMult += e.combatMult * scale;
    if (e.soldierCombatMult) rm.soldierCombatMult += e.soldierCombatMult * scale;
    if (e.salvageHaulSlow) this.mods.salvageHaulSlow = Math.max(0, Math.min(0.5, (this.mods.salvageHaulSlow || 0) + e.salvageHaulSlow * scale));
    if (e.volatileRevBonus) this.mods.volatileRevBonus = (this.mods.volatileRevBonus || 0) + e.volatileRevBonus * scale;
    if (e.surrenderBonus) this.mods.surrenderBonus += e.surrenderBonus * scale;
    if (e.orbitMult) this.mods.orbitMult += e.orbitMult * scale;
    if (e.directorRadius) this.mods.directorRadius = Math.min(0.45, this.mods.directorRadius + GAME.synergy.directorAuraRadius * e.directorRadius * scale);
    if (e.revBonus) this.mods.revBonus = Math.max(-0.75, this.mods.revBonus + e.revBonus * scale);
    if (e.aberrRisk) this.mods.aberrRisk += e.aberrRisk * scale;
    if (e.bonusSlots) this.mods.bonusSlots += Math.max(1, Math.round(e.bonusSlots * scale));
    if (e.harvestFlat) rm.harvestFlat += e.harvestFlat * scale;
    if (e.twinBud) this.mods.twinBud = true;
    if (e.ventMult) this.mods.ventMult += e.ventMult * scale;
    if (e.energyCapFlat) this.energyCap = Math.min(400, this.energyCap + Math.round(e.energyCapFlat * scale));
    if (e.nightImmune) this.mods.nightImmune = true;
    if (e.energyDrainCut) rm.energyDrainCut += e.energyDrainCut * scale;
    if (e.sensorBonus) rm.sensorBonus += e.sensorBonus * scale;
    if (e.speedBonus) rm.speedBonus += e.speedBonus * scale;
    if (e.stormImmune) this.mods.stormImmune = true;
    if (e.salvageBonus) this.mods.salvageBonus += e.salvageBonus * scale;
    if (e.wreckSpawnsSoldier) this.mods.wreckSpawnsSoldier = true;
    if (e.masteryXpMult) this.mods.masteryXpMult += e.masteryXpMult * scale;
    if (e.driftCut) this.mods.driftCut = Math.min(0.6, this.mods.driftCut + e.driftCut * scale);
    if (e.fidelityAnchor) this.mods.fidelityAnchor = true;
    if (e.tameAberrations) this.mods.tameAberrations = true;
    if (e.autoVentRelay) this.mods.autoVentRelay = true;
    if (e.lifespanMult) this.mods.lifespanMult = Math.max(0.30, Math.min(4.0, this.mods.lifespanMult + e.lifespanMult * scale));
    if (e.chokeBonus) this.mods.chokeBonus += e.chokeBonus * scale;
    if (e.bridgeSpan) this.mods.bridgeSpan = true;
    if (e.thermalBall) this.mods.thermalBall = true;
    if (e.skyScoutBoost) this.mods.skyScoutBoost = true;
    if (e.quarantineSmelt) {
      this.mods.quarantineSmelt = true;
      if (this.caches) {
        for (let c = 0; c < this.caches.length; c++) {
          this.caches[c].isQuarantine = true;
          if (this.caches[c].qQueue === undefined) this.caches[c].qQueue = 0;
          if (this.caches[c].qProgress === undefined) this.caches[c].qProgress = 0;
        }
      }
    }
    // Phase B Wave B1 (R39): Space card modifiers stored in this.space.mods (zero new top-level keys)
    if (this.space && this.space.mods) {
      const sm = this.space.mods;
      if (e.spaceOrbitMult) sm.spaceOrbitMult += e.spaceOrbitMult * scale;
      if (e.spaceLagCut) sm.spaceLagCut = Math.max(0, Math.min(0.75, sm.spaceLagCut + e.spaceLagCut * scale));
      if (e.spaceDysonEff) sm.spaceDysonEff += e.spaceDysonEff * scale;
      if (e.spacePatrolCap) sm.spacePatrolCap += Math.max(1, Math.round(e.spacePatrolCap * scale));
      if (e.spaceOrbitalEnergy) sm.spaceOrbitalEnergy += Math.round(e.spaceOrbitalEnergy * scale);
      if (e.spaceMassDriverMult) sm.spaceMassDriverMult += e.spaceMassDriverMult * scale;
    }
    // Phase A.5 (M2.5): S1-S12 Strain Supplement Card modifiers stored in this.m25.mods (zero new top-level keys)
    if (this.m25 && this.m25.mods) {
      const mm = this.m25.mods;
      if (e.plasmidProbAdd) mm.plasmidProbAdd += e.plasmidProbAdd * scale;
      if (e.plasmidTtlMult) mm.plasmidTtlMult *= e.plasmidTtlMult;
      if (e.plasmidMaxTransfers) mm.plasmidMaxTransfers = Math.min(mm.plasmidMaxTransfers, e.plasmidMaxTransfers);
      if (e.fixationCarriers) mm.fixationCarriers = Math.min(mm.fixationCarriers, e.fixationCarriers);
      if (e.delProbMult) mm.delProbMult *= e.delProbMult;
      if (e.benProbAdd) mm.benProbAdd += e.benProbAdd * scale;
      if (e.sporeHullMult) mm.sporeHullMult *= e.sporeHullMult;
      if (e.sporeWakeAddSec) mm.sporeWakeAddSec += e.sporeWakeAddSec * scale;
      if (e.sporeWakeSpeedBonus) mm.sporeWakeSpeedBonus += e.sporeWakeSpeedBonus * scale;
      if (e.unlocksPhage) mm.unlocksPhage = true;
      if (e.crisprSec) mm.crisprSec = Math.max(mm.crisprSec, e.crisprSec);
      if (e.myceliaFrag) mm.myceliaFrag = Math.min(mm.myceliaFrag, e.myceliaFrag);
      if (e.slingCountAdd) mm.slingCountAdd += Math.round(e.slingCountAdd * scale);
      if (e.slingCdSec) mm.slingCdSec = Math.min(mm.slingCdSec, e.slingCdSec);
      if (e.minChainLinks) mm.minChainLinks = Math.max(mm.minChainLinks, e.minChainLinks);
      if (e.retractBothHalves) mm.retractBothHalves = true;
      if (e.chainUpkeepMult) mm.chainUpkeepMult *= e.chainUpkeepMult;
      if (e.conversionDeposit) mm.conversionDeposit = Math.max(mm.conversionDeposit, e.conversionDeposit);
      if (e.shelterGainMult) mm.shelterGainMult *= e.shelterGainMult;
      if (e.volatileDecayMult) mm.volatileDecayMult *= e.volatileDecayMult;
      if (e.sporeWakeFidDelta) mm.sporeWakeFidDelta += e.sporeWakeFidDelta * scale;
      if (e.aberrMult) mm.aberrMult *= e.aberrMult;
      if (e.phageTtlMult) mm.phageTtlMult *= e.phageTtlMult;
      if (e.edgeUpkeepMult) mm.edgeUpkeepMult *= e.edgeUpkeepMult;
      if (e.speedMult) mm.speedMult *= e.speedMult;
    }
    if (e.pingCdCut) this.mods.pingCdCut = Math.min(0.6, this.mods.pingCdCut + e.pingCdCut * scale);
    if (e.vortexLure) this.mods.vortexLure = true;
    if (e.quorumCapMult) this.mods.quorumCapMult = Math.min(4.0, (this.mods.quorumCapMult || 1.0) * (1 + (e.quorumCapMult - 1) * scale));
    if (e.shockCut) this.mods.shockCut = Math.min(0.80, (this.mods.shockCut || 0) + e.shockCut * scale);
    if (e.blackBoxLifeMult) this.mods.blackBoxLifeMult = Math.min(4.0, (this.mods.blackBoxLifeMult || 1.0) * (1 + (e.blackBoxLifeMult - 1) * scale));
    if (e.addBivouac) {
      const cnt = Math.max(1, Math.round(e.addBivouac * scale));
      const relRec = GAME.antiSnowball?.exhaustion?.relayRecovery ?? 0.04;
      for (let k = 0; k < cnt; k++) {
        const pos = this._findNearbyDryLand(coreX, coreY, 0.08, 0.16, 0.02, 0.44);
        this.bivouacs.push({ x: pos.x, y: pos.y, hp: 100, kind: 'relay' });
        this.revealFog(pos.x, pos.y, 0.044);
        this._emitAudio('build_relay', pos.x, pos.y, 1.0, this.bivouacs.length, 0.25);
        const prevX = this.exhaustion || 0;
        this.exhaustion = Math.max(0, prevX - relRec);
        if (prevX - this.exhaustion >= 0.02) this._emitExhaustionPulse(0, 'recovered');
      }
      if (this.convergenceState === 'sabotage' && this.convergenceRoute === 'cognitive' && this.m2?.convergence?.sabotagePaused && this.getActiveBroadcastRelays() >= GAME.convergence.cognitiveMinRelays) {
        this._rearmSabotageAfterRebuild();
      }
    }
    if (e.addCaches) {
      const cnt = Math.max(1, Math.round(e.addCaches * scale));
      for (let k = 0; k < cnt; k++) {
        const pos = this._findNearbyDryLand(coreX, coreY, 0.04, 0.11, 0.02, 0.44);
        this.caches.push({ x: pos.x, y: pos.y, stored: 0, cap: 120, faction: 0 });
        this.revealFog(pos.x, pos.y, 0.028);
        this._emitAudio('build_cache', pos.x, pos.y, 0.85, this.caches.length, 0.25);
      }
    }
    if (e.spawnDirectors) {
      const cnt = Math.max(1, Math.round(e.spawnDirectors * scale));
      for (let k = 0; k < cnt; k++) {
        const pos = this._findNearbyDryLand(coreX, coreY, 0.008, 0.022, 0.02, 0.44);
        this.spawnProbe(pos.x, pos.y, CAT_DIRECTOR, 2, 0, OUT_INSIGHT);
      }
    }
    this._recomputeSoftMods();
  },

  _revertCardEffect(e, scale = 1.0) {
    const rm = this.m2.rawMods;
    if (e.haulMult) rm.haulMult -= e.haulMult * scale;
    if (e.haulCapFlat) this.mods.haulCapFlat = Math.max(0, this.mods.haulCapFlat - e.haulCapFlat * scale);
    if (e.xpRelayMult) this.mods.xpRelayMult = Math.max(0.5, this.mods.xpRelayMult - e.xpRelayMult * scale);
    if (e.capacityFlat) this.capacityCards = Math.max(0, this.capacityCards - Math.round(e.capacityFlat * scale));
    if (e.decayCut) this.decayCut = Math.max(-0.3, Math.min(0.65, this.decayCut - e.decayCut * scale));
    if (e.fidelityFlat) rm.fidelityFlat -= e.fidelityFlat * scale;
    if (e.repMult) rm.repMult -= e.repMult * scale;
    if (e.xpGainMult) rm.xpGainMult -= e.xpGainMult * scale;
    if (e.diagSpeed) this.mods.diagSpeed = Math.max(0.5, this.mods.diagSpeed - e.diagSpeed * scale);
    if (e.combatMult) rm.combatMult -= e.combatMult * scale;
    if (e.soldierCombatMult) rm.soldierCombatMult -= e.soldierCombatMult * scale;
    if (e.surrenderBonus) this.mods.surrenderBonus = Math.max(0, this.mods.surrenderBonus - e.surrenderBonus * scale);
    if (e.orbitMult) this.mods.orbitMult = Math.max(1.0, this.mods.orbitMult - e.orbitMult * scale);
    if (e.directorRadius) this.mods.directorRadius = Math.max(GAME.synergy.directorAuraRadius, this.mods.directorRadius - GAME.synergy.directorAuraRadius * e.directorRadius * scale);
    if (e.revBonus) this.mods.revBonus = Math.max(-0.75, this.mods.revBonus - e.revBonus * scale);
    if (e.aberrRisk) this.mods.aberrRisk = Math.max(0, this.mods.aberrRisk - e.aberrRisk * scale);
    if (e.harvestFlat) rm.harvestFlat -= e.harvestFlat * scale;
    if (e.energyCapFlat) this.energyCap = Math.max(40, this.energyCap - Math.round(e.energyCapFlat * scale));
    if (e.energyDrainCut) rm.energyDrainCut -= e.energyDrainCut * scale;
    if (e.sensorBonus) rm.sensorBonus -= e.sensorBonus * scale;
    if (e.speedBonus) rm.speedBonus -= e.speedBonus * scale;
    if (e.salvageBonus) this.mods.salvageBonus = Math.max(0, this.mods.salvageBonus - e.salvageBonus * scale);
    if (e.driftCut) this.mods.driftCut = Math.max(0, this.mods.driftCut - e.driftCut * scale);
    if (e.lifespanMult) this.mods.lifespanMult = Math.max(0.30, Math.min(4.0, this.mods.lifespanMult - e.lifespanMult * scale));
    if (e.chokeBonus) this.mods.chokeBonus = Math.max(0, this.mods.chokeBonus - e.chokeBonus * scale);
    if (e.autoVentRelay) this.mods.autoVentRelay = false;
    this._recomputeSoftMods();
  },

  _applyCard(card) {
    if (!card) return;
    if (card.kind === 'blueprint_gamble') {
      const bpIdx = this.volatileBuffer.findIndex(b => b.id === card.bpId);
      if (bpIdx >= 0) {
        const bp = this.volatileBuffer.splice(bpIdx, 1)[0];
        if (this.archivedBlueprints.length >= (GAME.memory.maxCoreBlueprints || 12)) {
          this.volatileBuffer.push(bp);
          this.logEvent(`CORE BP SLOTS FULL (${this.archivedBlueprints.length}/${GAME.memory.maxCoreBlueprints || 12}) · ${bp.id} KEPT IN VOLATILE BUFFER`);
          return;
        }
        const freeCap = Math.max(0, this.getEffectiveCapacity() - this.getArchiveUsed());
        const p = this.computeOverCapGambleChance(bp.cost, freeCap, bp.tier || 3, bp.cat || 0);
        const liveFid = Math.round(p * 100);
        const isOverCap = bp.cost > freeCap;
        const roll = this.rng.draft();
        if (!isOverCap || roll <= p) {
          if (isOverCap) this.gambleFailStreak = 0;
          this.archivedBlueprints.push(bp);
          if (bp.cardId) {
            const catCard = GAME.blueprintPool.find(c => c.id === bp.cardId);
            if (catCard) {
              const prevR = this.m2.cardRanks[catCard.id] || 0;
              const scales = GAME.memory.rankScales || [1.0, 0.6, 0.4];
              const scale = scales[Math.min(scales.length - 1, prevR)] ?? 0.4;
              this.m2.cardRanks[catCard.id] = Math.min(catCard.maxRank || 1, prevR + 1);
              if (catCard.unique) this.ownedUniqueIds.add(catCard.id);
              if (catCard.effect) this._applyCardEffect(catCard.effect, scale);
            }
          }
          this.appliedCards.push({ id: card.id, title: bp.name, pool: 'blueprint', tag: 'Volatile', rarity: 'Volatile' });
          this.logEvent(`ARCHIVED ${bp.id} (${bp.name}) · PERMANENT`);
        } else {
          this.gambleFailStreak = (this.gambleFailStreak || 0) + 1;
          const failXp = this._grantFailureSchemaXp(Math.round(bp.cost * 0.25));
          this.logEvent(`RETENTION GAMBLE FAILED (${bp.id} @ ${liveFid}%) · +${failXp} FAILURE SCHEMA XP`);
        }
      }
      return;
    }

    const prevRank = this.m2.cardRanks[card.id] || 0;
    const maxRank = card.maxRank || (card.unique ? 1 : 3);
    const scales = GAME.memory.rankScales || [1.0, 0.6, 0.4];
    const rankScale = scales[Math.min(scales.length - 1, prevRank)] ?? 0.4;
    const nextRank = Math.min(maxRank, prevRank + 1);

    // Passive Schema (R29): 0 Memory cost, tracked in m2.passiveSchemas up to schemaCap = 4 + Level
    if (card.pool === 'blueprint' && card.bpKind === 'schema') {
      const existingSchema = this.m2.passiveSchemas.find(s => s.id === card.id);
      if (existingSchema) {
        existingSchema.rank = nextRank;
      } else if (this.m2.passiveSchemas.length < this.getSchemaCap()) {
        this.m2.passiveSchemas.push({
          id: card.id,
          title: card.title,
          era: card.era || 'early',
          rarity: card.rarityLabel || (typeof card.rarity === 'string' ? card.rarity : 'Core'),
          tag: card.tag || 'Schema',
          rank: nextRank
        });
      } else {
        this.logEvent(`SCHEMA CAP FULL (${this.m2.passiveSchemas.length}/${this.getSchemaCap()}) · ${card.title} SKIPPED`);
        return;
      }
    } else if (card.pool === 'blueprint' && card.bpType) {
      // Core Blueprint (R29): consumes Memory + 1 of 12 active Core BP slots; over-cap gamble uses exponential + pity
      const cost = card.cost || 16;
      const bpTier = card.era === 'late' ? 4 : (card.era === 'mid' ? 3 : 2);
      if (this.archivedBlueprints.length >= (GAME.memory.maxCoreBlueprints || 12)) {
        this.volatileBuffer.push({
          id: `BP-${this.bpSeq++}`,
          cardId: card.id,
          name: card.title,
          bpType: card.bpType,
          era: card.era || 'early',
          isApex: card.era === 'late',
          tier: bpTier,
          cat: 0,
          cost,
          efficiency: card.efficiency || 1.2,
          anomalyDelta: 0,
          flawed: false,
          origin: card.bpType,
          decay: 1.0
        });
        this.logEvent(`CORE BP SLOTS FULL (${this.archivedBlueprints.length}/${GAME.memory.maxCoreBlueprints || 12}) · ${card.title} BUFFERED TO VOLATILE`);
        return;
      }
      const freeCap = Math.max(0, this.getEffectiveCapacity() - this.getArchiveUsed());
      if (cost > freeCap) {
        const p = this.computeOverCapGambleChance(cost, freeCap, bpTier, 0);
        const liveFid = Math.round(p * 100);
        if (this.rng.draft() > p) {
          this.gambleFailStreak = (this.gambleFailStreak || 0) + 1;
          const failXp = this._grantFailureSchemaXp(Math.round(cost * 0.25));
          this.logEvent(`BLUEPRINT OVERFLOW FAILED (${card.title} @ ${liveFid}%) · +${failXp} FAILURE SCHEMA XP`);
          return;
        }
        this.gambleFailStreak = 0;
      }
      this.archivedBlueprints.push({
        id: `BP-${this.bpSeq++}`,
        cardId: card.id,
        name: card.title,
        bpType: card.bpType,
        era: card.era || 'early',
        isApex: card.era === 'late',
        tier: bpTier,
        cat: 0,
        cost,
        efficiency: card.efficiency || 1.2,
        anomalyDelta: 0,
        flawed: false,
        origin: card.bpType,
        decay: 1.0
      });
    }

    this.m2.cardRanks[card.id] = nextRank;
    if (card.unique) this.ownedUniqueIds.add(card.id);
    this.appliedCards.push({
      id: card.id,
      title: card.title,
      pool: card.pool || 'core',
      tag: card.bpType || card.tag || 'Core',
      rarity: card.rarityLabel || (typeof card.rarity === 'string' ? card.rarity : 'Core'),
      rank: nextRank
    });

    if (card.effect) {
      this._applyCardEffect(card.effect, rankScale);
      this.logEvent(`APPLIED: ${card.title}${nextRank > 1 ? ` ${['I', 'II', 'III'][nextRank - 1]}` : ''}`);
    }
  },

  _finishIntrospectionConfirmation() {
    this._syncBankedQueue();
    if (!this._internal.currentDraftIsBanked && this.bankedDraftQueue.length > 0) {
      this._internal.pendingWindowAdvance = true;
    }
    if (this.bankedDraftQueue.length > 0) {
      this.drainNextBankedIntrospection();
      return;
    }
    if (this._internal.currentDraftIsBanked) {
      this._internal.currentDraftIsBanked = false;
      if (this._internal.pendingWindowAdvance) {
        this._internal.pendingWindowAdvance = false;
        this._advanceNextWindow();
        return;
      }
      if (this.m4 && this.m4.enabled) {
        this.phase = 'accumulation';
        this.phaseTime = 0;
        return;
      }
      this.directiveLocked = false;
      this.directivePrompt = true;
      this.phase = 'contemplation';
      this.phaseTime = 0;
      if (this.autoCycle) {
        this.chooseDirective(this.windowDirective);
      }
      return;
    }
    if (this.m4 && this.m4.enabled) {
      this.observedFunctions.fill(0);
      this.observedCategories.fill(0);
      this.observedAberrations = 0;
      this.windowTelemetry.harvested = 0;
      this.windowTelemetry.replications = 0;
      this.windowTelemetry.insights = 0;
      this.windowTelemetry.revelations = 0;
      this.windowTelemetry.anomalies = 0;
      this.windowTelemetry.aberrations = 0;
      this.phase = 'accumulation';
      this.phaseTime = 0;
      return;
    }
    this._advanceNextWindow();
  },

  confirmIntrospectionPools() {
    if (this.phase !== 'introspection') return false;
    for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
      for (const idx of this.introspectionPicks[poolName]) {
        this._applyCard(this.introspectionPools[poolName][idx]);
      }
    }
    this._finishIntrospectionConfirmation();
    if (this.playerProbeCount === 0 && this.bivouacs && this.bivouacs[0]) {
      const c0 = this.bivouacs[0];
      const idx = this.spawnProbe(c0.x + 0.003, c0.y + 0.002, 0, 1, 0, 0);
      if (idx >= 0) {
        this.repChannel[idx] = 0.05;
        this.repDuration[idx] = 1.6;
        this.repChildX[idx] = c0.x + 0.005;
        this.repChildY[idx] = c0.y + 0.003;
      }
      if (this.fxRipples) {
        this.fxRipples.push({ x: c0.x, y: c0.y, r: 0.004, maxR: 0.042, life: 1.4, maxLife: 1.4, color: '#84d8ff' });
      }
      this.logEvent?.('CORE REPLICATED UNIT #0001 — AUTONOMOUS WORK BEGUN', c0.x, c0.y);
    }
    return true;
  },

  chooseIntrospectionCard(index) {
    if (this.phase !== 'introspection') return false;
    const card = this.introspectionOffers[index];
    if (!card) return false;
    this._applyCard(card);
    this._finishIntrospectionConfirmation();
    return true;
  },

  _advanceNextWindow() {
    if (this.m4 && this.m4.enabled) {
      this._settleAccumulationWindowEnd();
      this.m4._windowEndSettled = this.windowNum + 1;
    }
    // Prepare next window (unlock fresh Window Directive choice for next Contemplation)
    this.windowNum++;
    this.directiveLocked = false;
    this.directivePrompt = true;
    this.failureSchemaXpThisWindow = 0;
    this.m2.swapsUsedThisIntrospection = 0;
    this.m2.windowExhaustion = this.exhaustion || 0;
    this.m2.transmutedThisWindow = 0;
    this.m2.coreHpLossThisWindow = 0;
    this.m2.nearOrbitNeveniteThisWindow = 0;
    this.m2.overshootIntegral = 0;
    this.m2.windowElapsed = 0;
    this.m2.playerPeakProbes = Math.max(1, this.playerProbeCount || 1);
    if (this.m2.convergence) {
      this.m2.convergence.playerWindowMass = 0;
      this.m2.convergence.rivalWindowMass = Object.create(null);
    }
    this._internal.windowXpStart = this.schemaXp + this.appliedXp;
    if (!(this.m4 && this.m4.enabled)) {
      this.observedFunctions.fill(0);
      this.observedCategories.fill(0);
      this.observedAberrations = 0;
      this.windowTelemetry.harvested = 0;
      this.windowTelemetry.replications = 0;
      this.windowTelemetry.insights = 0;
      this.windowTelemetry.revelations = 0;
      this.windowTelemetry.anomalies = 0;
      this.windowTelemetry.aberrations = 0;
    }

    // Assign fresh trial-and-error Blueprint for next Contemplation
    if (this.activeTrials.length < GAME.memory.maxActiveTrials) {
      const nextTier = Math.min(5, 1 + Math.floor(this.windowNum / 3));
      const bp = this._createBlueprint(nextTier, Math.floor(this.rng.improv() * 6), 'TRIAL');
      this.activeTrials.push(bp);
      if (this.m4 && this.m4.enabled) {
        const site = this.bivouacs[this.bivouacs.length - 1] || this.bivouacs[0] || { x: 0, y: 0 };
        const st = startSitedTrial(this, { id: bp.id, siteKind: 'planet', x: site.x, y: site.y, owner: 0 });
        if (st) st.odds = evaluateSitedTrialAt(this, { x: site.x, y: site.y });
      }
    }

    // Rivals ACTUALLY play Introspection between windows: personality-aware Directive + real optimizations!
    for (const r of this.rivals) {
      if (!r.alive) continue;
      if (!r.mods) {
        r.mods = {
          harvestFlat: 0, combatMult: 1.0, speedBonus: 0, repMult: 1.0,
          haulCapFlat: 0, haulMult: 1.0, lifespanMult: 1.0, chokeBonus: 0
        };
      }
      r.windowExhaustion = r.exhaustion || 0;
      r.transmutedThisWindow = 0;
      r.coreHpLossThisWindow = 0;
      r.overshootIntegral = 0;
      r.windowElapsed = 0;
      r.peakProbesThisWindow = Math.max(1, (r.id < 32 ? this._factionCounts[r.id] : 1) || 1);
      r.level = Math.max(r.level || 1, Math.min(12, Math.round(1 + 0.9 * (this.windowNum - 1))));
      const persPref = (r.personality === 'territorial' || r.personality === 'hegemon' || r.personality === 'paranoid') ? 'aggression'
        : (r.personality === 'voracious' || r.personality === 'desperate') ? 'collection'
        : (r.personality === 'architect' || r.personality === 'ascetic') ? 'consolidation'
        : (r.personality === 'curious') ? 'expansion' : 'improvisation';
      r.directive = this.rng.world() < 0.55 ? persPref : GAME.directives[Math.floor(this.rng.world() * GAME.directives.length)].id;
      r.mods.harvestFlat = Math.min(2.4, (r.mods.harvestFlat || 0) + 0.20);
      r.mods.combatMult = Math.min(3.8, (r.mods.combatMult || 1.0) + 0.18 * this.config.rivalAggression);
      r.mods.speedBonus = Math.min(0.95, (r.mods.speedBonus || 0) + 0.10);
      r.mods.repMult = Math.min(3.2, (r.mods.repMult || 1.0) + 0.16);
      r.mods.haulCapFlat = Math.min(1.5, (r.mods.haulCapFlat || 0) + 0.15);
      r.mods.haulMult = Math.min(2.5, (r.mods.haulMult || 1.0) + 0.10);
      r.mods.lifespanMult = Math.min(2.2, (r.mods.lifespanMult || 1.0) + 0.08);
      if (this.windowNum >= 2 && (r.personality === 'territorial' || r.personality === 'architect' || r.personality === 'paranoid')) {
        r.mods.chokeBonus = Math.min(0.45, (r.mods.chokeBonus || 0) + 0.15);
      }
      r.power = Math.min(8.0, r.power + 0.14 * this.config.rivalAggression);
      const maxRvProbes = GAME.convergence?.rivalMaxProbes ?? 360000;
      r.probes = Math.min(maxRvProbes, Math.round(r.probes * (1.04 + 0.03 * (r.species?.repBias || 1.0))));
      if (r.chronicle) {
        const dObj = GAME.directives.find(d => d.id === r.directive);
        r.chronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: `W${this.windowNum} Draft`, reason: `Directive: ${dObj?.name || r.directive}` });
        if (r.chronicle.length > 12) r.chronicle.length = 12;
      }
    }

    // Edge case E1: if zero player probes remain, spawn minimal seed from core
    if (this.playerProbeCount === 0 && this.coreHp > 0 && this.bivouacs[0]) {
      this.spawnProbe(this.bivouacs[0].x + 0.004, this.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
      this.logEvent('CORE RESERVES DEPLOYED · SEED PROBE AWAKENED', this.bivouacs[0].x, this.bivouacs[0].y);
    }

    if (this.m4 && this.m4.enabled) {
      this.m4.spoofUsed.fill(0);
      this.m4.activeSpoofs.fill(null);
      this.m4.orientationLocked.fill(0);
      if (this.m4.interruptBus) this.m4.interruptBus.resetWindow();
      if (Array.isArray(this.m4.activePhageScrambles)) {
        for (let i = 0; i < this.m4.activePhageScrambles.length; i++) {
          const sc = this.m4.activePhageScrambles[i];
          if (sc && sc.untilWindow < this.windowNum) this.m4.activePhageScrambles[i] = null;
        }
      }
      evaluateDominoCollapse(this);
      const activeHives = 1 + (Array.isArray(this.rivals) ? this.rivals.filter((r) => r && r.alive !== false).length : 0);
      this.m4.quotas = computeQuotas({ maxProbes: this.m4.maxProbesHeader, activeHives });
      this.m4.quotaRecomputedPhases.push('orientation');
      commitAllHives(this);
      if (isSignalSpoofUnlocked(this) && Array.isArray(this.rivals)) {
        const spoofDirs = ['collection', 'expansion', 'aggression', 'consolidation'];
        for (let rIdx = 0; rIdx < this.rivals.length; rIdx++) {
          const rv = this.rivals[rIdx];
          if (!rv || !rv.alive || rv.disposition === 'vassal' || rv.disposition === 'merged') continue;
          const g = this.m4.policyGenomes?.[rv.id];
          const deceptive = rv.personality === 'paranoid' || rv.personality === 'architect' || rv.personality === 'ascetic'
            || Boolean(g && (g[2] >= 250 || g[6] >= 250));
          if (!deceptive) continue;
          const curIdx = spoofDirs.indexOf(rv.directive || 'collection');
          const offset = ((this.windowNum + rv.id) % 3) + 1;
          const shownDirection = spoofDirs[(curIdx >= 0 ? curIdx + offset : offset) % spoofDirs.length];
          const realScale = this.m4.factionScales?.[rv.id] || 'swarm';
          const shownScale = realScale === 'swarm' ? 'condensed' : 'swarm';
          activateSignalSpoof(this, rv.id, { shownDirection, shownScale });
        }
      }
      this.phase = 'orientation';
      this.phaseTime = 0;
      if (this.autoCycle) {
        if (!this.m4.orientationLocked || this.m4.orientationLocked[0] !== this.windowNum) {
          commitOrientation(this, 0, { direction: this.windowDirective || 'collection', scale: this.m4.swarmScale || 'swarm' });
        }
        this._enterIntrospection();
      }
      return true;
    }

    this.phase = 'contemplation';
    this.phaseTime = 0;
    // C2 / R21: Hands-off Auto-Cycle automatically carries forward the active Directive so idle play never stalls
    if (this.autoCycle) {
      this.chooseDirective(this.windowDirective);
    }
    return true;
  },

  _deliverProbeCargo(i, fac, cat, dir, prio, sp, rv, rvDir, rvSp, homeX, homeY, homeCache) {
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.ang[i] *= 0.85;
    this.stuckTimer[i] = 0;
    this.avoidNode[i] = -1;
    this.prevCheckX[i] = this.px[i];
    this.prevCheckY[i] = this.py[i];
    if (fac === 0 && this._archiveRecall && this._archiveRecall[i] === 1) {
      // R12 / M6: Apex Archive recall arrived at Core — decompile probe cleanly without Black-Box drop
      this.cargo[i] = 0;
      this.xpCarry[i] = 0;
      this.killProbe(i);
      return;
    }
    if (fac === 0) {
      const srcNode = this.targetNode[i] >= 0 ? this.nodes[this.targetNode[i]] : null;
      const srcVent = this.targetVent[i] >= 0 ? this.vents[this.targetVent[i]] : null;
      const sx = srcVent ? srcVent.x : (srcNode ? srcNode.x : null);
      const sy = srcVent ? srcVent.y : (srcNode ? srcNode.y : null);
      if (sx !== null) {
        let existing = null;
        for (let tr = 0; tr < this.trails.length; tr++) {
          const seg = this.trails[tr];
          if (((seg.x1 - sx) * (seg.x1 - sx) + (seg.y1 - sy) * (seg.y1 - sy)) < 0.000225 &&
              ((seg.x2 - homeX) * (seg.x2 - homeX) + (seg.y2 - homeY) * (seg.y2 - homeY)) < 0.0004) {
            existing = seg; break;
          }
        }
        if (existing) existing.strength = Math.min(1.0, existing.strength + 0.28);
        else if (this.trails.length < 48) {
          this.trails.push({ x1: sx, y1: sy, x2: homeX, y2: homeY, strength: 0.45, kind: srcVent ? 'energy' : 'mineral' });
        }
        // R24: Record cargo flow along Physarum arterial graph (2x-weighted 1/2 sampling)
        if (((i + this._tickSeq) & 1) === 0) this._recordArteryFlow(sx, sy, this.cargo[i] * 2.0);
      }
      if (cat === CAT_EXPLORER && srcNode && srcNode.tier >= 1 && !this.quorumBeacon) {
        this.quorumBeacon = { x: homeX, y: homeY, targetNode: srcNode.id, timer: 4.5, aligned: 0 };
        this.fxRipples.push({ x: homeX, y: homeY, r: 0.002, maxR: 0.026, color: '#7dd3fc', ttl: 1.4, maxTtl: 1.4 });
      }
      const sw = this.m2 && this.m2.swarm;
      const coldArchMult = (this.m4 && this.m4.enabled)
        ? (1 + coldCognitionAt(getFluxAtWorld(this, homeX, homeY)).archiveBonus)
        : 1.0;
      // R24: Artery haul bonus (+15% * D fed through R28 soft-cap k=0.60)
      let arteryHaulMul = 1.0;
      if (sw && sw.routeEdge[i] >= 0) {
        const ae = sw.routeEdge[i];
        if (ae < sw.aeCount && sw.aeState[ae] === 1 && sw.aeGen[ae] === sw.routeGen[i]) {
          const rawH = this.m2.rawMods ? (this.m2.rawMods.haulMult || 0) : 0;
          const baseSoft = 1 + softCap(rawH, 0.60);
          const boostedSoft = 1 + softCap(rawH + GAME.swarm.arteryHaulBonus * sw.aeD[ae], 0.60);
          arteryHaulMul = boostedSoft / Math.max(1e-4, baseSoft);
        }
        sw.routeEdge[i] = -1;
      }
      if (this.cargoType[i] === CARGO_SALVAGE) {
        const meta = this.m2.cargoMeta ? this.m2.cargoMeta[i] : 0;
        if (this.m2.cargoMeta) this.m2.cargoMeta[i] = 0;
        const corrupt = sw ? sw.cargoCorrupt[i] : 0;
        if (sw) sw.cargoCorrupt[i] = 0;
        const wTier = Math.max(1, Math.min(5, (meta >> 3) || 1));
        const wCat = meta & 7;
        const qCap = GAME.swarm.quarantineQueueCap;
        const canQuarantine = corrupt > 0 && homeCache && homeCache.isQuarantine && (homeCache.qQueue || 0) < qCap;
        if (corrupt > 0 && !canQuarantine && (!sw || !sw.allowRawCorruptOverride)) {
          // R26 / E27: Never silently fall back to raw smelting when override is off; drop corrupted wreck cleanly
          if (this.wrecks.length < 40) {
            this.wrecks.push({
              id: this.wreckSeq++,
              x: this.px[i],
              y: this.py[i],
              alloy: Math.max(4, this.cargo[i]),
              tier: wTier,
              cat: wCat,
              corrupt,
              ttl: GAME.swarm.wreckDecaySec
            });
          }
          this.cargoType[i] = 0;
        } else {
          const repCost = this._getRepCost(wTier, wCat, wCat === CAT_DIRECTOR);
          this.schemaXp += this.cargo[i] * 0.45 * dir.schemaMult * this.mods.xpGainMult * (sp.parasite ? 1.35 : 1.0) * coldArchMult;
          if (canQuarantine) {
            // R26 Path A: Quarantine Smelter — 0.5x safe refine, queue cap 64, 0 Chaos, 0 infection
            homeCache.qQueue = (homeCache.qQueue || 0) + 1;
            this.logEvent(`CORRUPTED SALVAGE QUARANTINED (${homeCache.qQueue}/${qCap})`);
          } else if (this.mods.wreckSpawnsSoldier) {
            // R30: Husk Reclamation consumes wreck alloy value; every 6 wrecks births 1 MK-I Soldier
            const needWrecks = GAME.antiSnowball?.huskReclaimWrecksPerSoldier ?? 6;
            this.m2.huskReclaimCount = (this.m2.huskReclaimCount || 0) + 1;
            if (this.m2.huskReclaimCount >= needWrecks) {
              this.m2.huskReclaimCount = 0;
              const sIdx = this.spawnProbe(homeX + 0.004, homeY + 0.002, CAT_SOLDIER, 1, 0, OUT_NORMAL);
              if (sIdx >= 0) this._pickNeedTarget(sIdx, 0, CAT_SOLDIER, homeX, homeY);
              this.logEvent('HUSK RECLAMATION · 6 WRECKS CONSUMED -> MK-I SOLDIER BIRTHED');
            }
          } else {
            // R30: Salvage anti-loop clamp (25% base * (1 + bonuses), hard-clamped <= 60% per resource tier)
            const baseFrac = GAME.antiSnowball?.salvageBaseFraction ?? 0.25;
            const hardClamp = GAME.antiSnowball?.salvageHardClamp ?? 0.60;
            const rawCorruptMult = corrupt > 0 ? (1 + GAME.swarm.corruptRawAlloyBonus) : 1.0;
            const bonusMult = Math.max(0, 1 + ((dir.salvageMult || 1) - 1) + (this.mods.salvageBonus || 0) + (sp.nomadic ? 0.25 : 0)) * rawCorruptMult;
            const keys = ['common', 'uncommon', 'rare', 'exotic', 'nevenite'];
            for (let rk = 0; rk < keys.length; rk++) {
              const k = keys[rk];
              const c = repCost[k] || 0;
              if (c <= 0) continue;
              const gain = Math.min(c * hardClamp, c * baseFrac * bonusMult);
              this.resources[k] = (this.resources[k] || 0) + gain;
              this.discoveredResources[k] = true;
            }
            if (corrupt > 0 && sw) {
              // R26 Path B (E16): Raw corrupted haul spikes bounded Chaos (<= +0.35) + 30s infection odds window
              const cFrac = corrupt / 255;
              sw.chaosSpike = Math.min(GAME.swarm.corruptChaosCap, sw.chaosSpike + cFrac * 0.08);
              sw.infectWindowT = GAME.swarm.corruptInfectWindowSec;
              sw.infectOdds = Math.min(0.25, sw.infectOdds + cFrac * GAME.swarm.corruptInfectBaseRate);
              this.logEvent(`RAW CORRUPTED SALVAGE (+25% ALLOYS · CHAOS +${(sw.chaosSpike * 100).toFixed(0)}%)`);
            } else {
              this.logEvent(`ENEMY WRECK RECYCLED (MK-${wTier} · CLAMPED <=60%)`);
            }
          }
          this._emitAudio('salvage', homeX, homeY, 0.85, 0, 0.20);
        }
      } else if (this.cargoType[i] === CARGO_ENERGY) {
        const eMult = dir.id === 'consolidation' ? 1.30 : 1.0;
        const m25FragE = (this.m25 && this.m25.enabled && this.m25.engines && this.m25.engines.myceliaFrag) ? this.m25.engines.myceliaFrag[0] : 0;
        const fragMulE = m25FragE > 0 ? Math.max(0.1, 1 - m25FragE) : 1.0;
        const eGain = this.cargo[i] * 2.6 * this.mods.haulMult * arteryHaulMul * eMult * fragMulE;
        this.energy = Math.min(this.energyCap, this.energy + eGain);
        if (this.m4 && this.m4.enabled) {
          const xpInc = eGain * 0.08;
          const rawXp = (this.xpCarry[i] + xpInc) * dir.schemaMult * this.mods.xpGainMult * coldArchMult;
          const routed = routeXp(this, { id: i, x: homeX, y: homeY, xp: rawXp, faction: 0 }, prio?.id);
          const core0 = this.bivouacs[0];
          const atCore = !core0 || (((homeX - core0.x) * (homeX - core0.x) + (homeY - core0.y) * (homeY - core0.y)) < 0.0009);
          if (atCore) {
            this.schemaXp += rawXp;
            this.xpCarry[i] = 0;
          } else if (routed.bankAt === 'core') {
            this.xpCarry[i] += xpInc;
          } else {
            this.schemaXp += rawXp * routed.schemaShare;
            this.appliedXp += rawXp * routed.appliedShare;
            if (routed.volatile) this.m4.volatileXp = (this.m4.volatileXp || 0) + rawXp * routed.appliedShare;
            this.xpCarry[i] = 0;
          }
        } else {
          this.schemaXp += (this.xpCarry[i] + eGain * 0.08) * prio.schemaXpMult * dir.schemaMult * this.mods.xpGainMult * coldArchMult;
        }
      } else {
        const tierIdx = Math.min(4, this.cargoType[i]);
        const resId = GAME.resources[tierIdx].id;
        const m25Frag = (this.m25 && this.m25.enabled && this.m25.engines && this.m25.engines.myceliaFrag) ? this.m25.engines.myceliaFrag[0] : 0;
        const fragMul = m25Frag > 0 ? Math.max(0.1, 1 - m25Frag) : 1.0;
        const gain = this.cargo[i] * this.mods.haulMult * arteryHaulMul * (sp.harvestMult || 1.0) * (this.activeGambits.decapitation > 0 ? 0.65 : 1.0) * fragMul;
        this.resources[resId] += gain;
        this.discoveredResources[resId] = true;
        this.windowTelemetry.harvested += gain;
        if (this.m2?.convergence) {
          const ring = this.m2.convergence.massDriverRing;
          const ringMul = (this.windowNum >= 6 && ring && ring.built && !ring.destroyed && ring.hp > 0) ? (GAME.convergence?.massDriverRingMassMult ?? 1.55) : 1.0;
          this.m2.convergence.playerWindowMass += gain * Math.max(1, this.getPlayerEconMult() || 1) * ringMul;
        }
        if (homeCache) {
          homeCache.stored = Math.min(homeCache.cap || 120, (homeCache.stored || 0) + gain);
          if (this.mods.quarantineSmelt) {
            const smeltBonus = gain * 0.18;
            this.resources.uncommon += smeltBonus * 0.65;
            this.resources.rare += smeltBonus * 0.35;
            this.discoveredResources.uncommon = true;
            this.discoveredResources.rare = true;
          }
        }
        if (dir.id === 'collection') {
          if (this.m25 && this.m25.enabled && this.m25.traceMu) {
            // R44 Option A: debit Collection trace bonus (integer milli-units) from probe's 16x12 traceMu block (0 minted)
            const traceMu = this.m25.traceMu;
            let nx = (this.px[i] + 1.0) * 0.5;
            nx = nx - Math.floor(nx);
            const bx = Math.max(0, Math.min(15, (nx * 16) | 0));
            const by = Math.max(0, Math.min(11, (((this.py[i] + 0.85) / 1.70) * 12) | 0));
            const baseOff = (by * 16 + bx) * 3;
            let wantMu = Math.floor(gain * 0.15 * 1000);
            if (wantMu > 0) {
              const prefT = tierIdx >= 4 ? 2 : (tierIdx >= 3 ? 1 : 0);
              for (let k = 0; k < 3 && wantMu > 0; k++) {
                const tIdx = (prefT + k) % 3;
                const off = baseOff + tIdx;
                const avail = traceMu[off];
                if (avail <= 0) continue;
                const takeMu = avail < wantMu ? avail : wantMu;
                traceMu[off] = avail - takeMu;
                wantMu -= takeMu;
                const addAmt = takeMu / 1000;
                if (tIdx === 0) {
                  this.resources.rare += addAmt;
                  this.discoveredResources.rare = true;
                } else if (tIdx === 1) {
                  this.resources.exotic += addAmt;
                  this.discoveredResources.exotic = true;
                } else {
                  this.resources.nevenite += addAmt;
                  this.discoveredResources.nevenite = true;
                }
              }
            }
          } else {
            this.resources.common += gain * 0.15;
            if (tierIdx >= 1) this.resources.uncommon += gain * 0.10;
          }
        }
        if (tierIdx === 1 && this.energyCap < 180) this.energyCap = Math.min(180, this.energyCap + gain * 0.35);
        if (this.m4 && this.m4.enabled) {
          const xpInc = gain * 0.18;
          const rawXp = (this.xpCarry[i] + xpInc) * dir.schemaMult * this.mods.xpGainMult * this.mods.xpRelayMult * (sp.parasite ? 1.35 : 1.0) * coldArchMult;
          const routed = routeXp(this, { id: i, x: homeX, y: homeY, xp: rawXp, faction: 0 }, prio?.id);
          const core0 = this.bivouacs[0];
          const atCore = !core0 || (((homeX - core0.x) * (homeX - core0.x) + (homeY - core0.y) * (homeY - core0.y)) < 0.0009);
          if (atCore) {
            this.schemaXp += rawXp;
            this.xpCarry[i] = 0;
          } else if (routed.bankAt === 'core') {
            this.xpCarry[i] += xpInc;
          } else {
            this.schemaXp += rawXp * routed.schemaShare;
            this.appliedXp += rawXp * routed.appliedShare;
            if (routed.volatile) this.m4.volatileXp = (this.m4.volatileXp || 0) + rawXp * routed.appliedShare;
            this.xpCarry[i] = 0;
          }
        } else {
          this.schemaXp += (this.xpCarry[i] + gain * 0.18) * prio.schemaXpMult * dir.schemaMult * this.mods.xpGainMult * this.mods.xpRelayMult * (sp.parasite ? 1.35 : 1.0) * coldArchMult;
        }
      }
    } else if (fac > 0 && fac < 255 && rv && rv.alive) {
      const rvFrag = (this.m25 && this.m25.enabled && this.m25.engines && this.m25.engines.myceliaFrag && fac < 16) ? this.m25.engines.myceliaFrag[fac] : 0;
      const rvFragMul = rvFrag > 0 ? Math.max(0.1, 1 - rvFrag) : 1.0;
      const rvGain = this.cargo[i] * (rv.mods?.haulMult || 1.0) * (rvSp?.harvestMult || 1.0) * (rvDir?.id === 'collection' ? 1.15 : 1.0) * rvFragMul;
      rv.mass = (rv.mass || 0) + rvGain;
      if (this.m2?.convergence) {
        const rvPhys = Math.max(1, rv.id < 32 ? (this._factionCounts[rv.id] || 1) : 1);
        const rvScale = Math.max(1, (rv.probes || 1) / rvPhys);
        const rParity = GAME.convergence?.rivalMassParityFactor ?? 1.55;
        this.m2.convergence.rivalWindowMass[rv.id] = (this.m2.convergence.rivalWindowMass[rv.id] || 0) + rvGain * rvScale * rParity;
      }
      if (!rv.res) rv.res = { common: 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
      const rvTierIdx = Math.min(4, Math.max(0, this.cargoType[i] < 5 ? this.cargoType[i] : 0));
      const rvResId = GAME.resources[rvTierIdx].id;
      rv.res[rvResId] = (rv.res[rvResId] || 0) + rvGain;
      if (this.m4 && this.m4.enabled && rvGain < this.cargo[i]) {
        addDeposit(this.m4.depositPool, { x: homeX, y: homeY, mass: this.cargo[i] - rvGain, flags: FLAG_WRECK, owner: fac });
      }
      if (homeCache) homeCache.stored = Math.min(homeCache.cap || 120, (homeCache.stored || 0) + rvGain);
    }
    this.cargo[i] = 0;
    if (!(this.m4 && this.m4.enabled && fac === 0 && this.xpCarry[i] > 0)) {
      this.xpCarry[i] = 0;
    }
    this._goalF[i] = 0;
    this._pickNeedTarget(i, fac, cat, homeX, homeY);
  },

  _tryBuildStructure(i, fac, cat, pGeoIdx, rv, rvSp) {
    const pxI = this.px[i], pyI = this.py[i];
    const sh = this._geoGrid ? this._geoGrid[pGeoIdx] : 0.1;
    if (sh < 0.02 || sh > 0.44) return;

    if (fac === 0) {
      let minBivD2 = 99;
      for (let b = 0; b < this.bivouacs.length; b++) {
        const dbx = pxI - this.bivouacs[b].x, dby = pyI - this.bivouacs[b].y;
        const d2 = dbx * dbx + dby * dby;
        if (d2 < minBivD2) minBivD2 = d2;
      }
      if (minBivD2 > 0.011025 && this.bivouacs.length < 14 && this.resources.common >= 42 && this.resources.uncommon >= 10 && this.resources.rare >= 6
          && (cat === CAT_ARCHITECT || cat === CAT_EXPLORER || cat === CAT_LOGISTIC)) {
        if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
        this.resources.common -= 42;
        this.resources.uncommon -= 10;
        this.resources.rare -= 6;
        const biv = { x: pxI, y: pyI, hp: 100, kind: 'relay' };
        if (this.m4 && this.m4.enabled) biv.mass = 58;
        this.bivouacs.push(biv);
        this.revealFog(pxI, pyI, 0.044);
        this._buildStructCd = 9.0;
        const prevX = this.exhaustion || 0;
        const relRec = GAME.antiSnowball?.exhaustion?.relayRecovery ?? 0.04;
        this.exhaustion = Math.max(0, prevX - relRec);
        if (prevX - this.exhaustion >= 0.02) this._emitExhaustionPulse(0, 'recovered');
        this._pushFloater(pxI, pyI, '+ Forward Relay', '#38d9c0');
        this._emitAudio('build_relay', pxI, pyI, 1.0, this.bivouacs.length, 0.25);
        this.logEvent('Forward Relay Pylon constructed in outer sector', pxI, pyI);
        this._addArteryNode(pxI, pyI, 1, 0);
        if (this.convergenceState === 'sabotage' && this.convergenceRoute === 'cognitive' && this.m2?.convergence?.sabotagePaused && this.getActiveBroadcastRelays() >= GAME.convergence.cognitiveMinRelays) {
          this._rearmSabotageAfterRebuild();
        }
      } else if (minBivD2 > 0.0009 && this.caches.length < 24 && (this.resources.common >= 8 || this.resources.uncommon >= 4)
          && (this.action[i] === ACT_HARVEST || this.action[i] === ACT_HAUL)) {
        for (let c = 0; c < this.caches.length; c++) {
          const dcx = pxI - this.caches[c].x, dcy = pyI - this.caches[c].y;
          if (dcx * dcx + dcy * dcy < 0.001296) return;
        }
        if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
        let cachePaid = 4;
        if (this.resources.common >= 8) { this.resources.common -= 8; cachePaid = 8; }
        else this.resources.uncommon -= 4;
        const isQ = Boolean(this.mods.quarantineSmelt);
        const cacheObj = { x: pxI, y: pyI, stored: 0, cap: 120, faction: 0, isQuarantine: isQ, qQueue: 0, qProgress: 0 };
        if (this.m4 && this.m4.enabled) cacheObj.mass = cachePaid;
        this.caches.push(cacheObj);
        this.revealFog(pxI, pyI, 0.028);
        this._buildStructCd = this.mods.bridgeSpan ? 3.0 : 5.0;
        this._pushFloater(pxI, pyI, isQ ? '+ Quarantine Smelter' : '+ Resource Cache', isQ ? '#38d9c0' : '#d8a657');
        this._emitAudio('build_cache', pxI, pyI, 0.85, this.caches.length, 0.25);
        this.logEvent(isQ ? 'Quarantine Smelter constructed beside active vein' : 'Field Resource Cache constructed beside active vein', pxI, pyI);
        this._addArteryNode(pxI, pyI, 2, 0);
      }
      return;
    }

    // Equal-parity Rival Forward Relays & Field Caches (check all cheap gates BEFORE _isDryLandPos!)
    if (!rv || !rv.alive) return;
    if (!rv.relays) rv.relays = [];
    if (!rv.caches) rv.caches = [];
    const wantRelay = rv.relays.length < 5 && (rv.mass || 0) >= 28 && rv.probes >= 18 + rv.relays.length * 24
      && (cat === CAT_ARCHITECT || cat === CAT_LOGISTIC || cat === CAT_EXPLORER);
    const wantCache = rv.caches.length < 8 && (rv.mass || 0) >= 8
      && (cat === CAT_ARCHITECT || cat === CAT_LOGISTIC || this.action[i] === ACT_HARVEST || this.action[i] === ACT_HAUL);
    if (!wantRelay && !wantCache) return;

    let minRelD2 = (pxI - rv.x) * (pxI - rv.x) + (pyI - rv.y) * (pyI - rv.y);
    for (let rb = 0; rb < rv.relays.length; rb++) {
      const dxR = pxI - rv.relays[rb].x, dyR = pyI - rv.relays[rb].y;
      const d2 = dxR * dxR + dyR * dyR;
      if (d2 < minRelD2) minRelD2 = d2;
    }
    if (wantRelay && minRelD2 > 0.009025) {
      if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
      rv.mass -= 28;
      rv.relays.push({ x: pxI, y: pyI });
      rv.buildStructCd = 9.0;
      const prevRX = rv.exhaustion || 0;
      const relRec = GAME.antiSnowball?.exhaustion?.relayRecovery ?? 0.04;
      rv.exhaustion = Math.max(0, prevRX - relRec);
      if (prevRX - rv.exhaustion >= 0.02) this._emitExhaustionPulse(rv.id, 'recovered');
      if (this.isLiveVisible(pxI, pyI)) {
        this._pushFloater(pxI, pyI, '+ Rival Relay', rvSp?.rivalColor || '#d96b6b');
      }
    } else if (wantCache && minRelD2 > 0.000576) {
      for (let rc = 0; rc < rv.caches.length; rc++) {
        const dxC = pxI - rv.caches[rc].x, dyC = pyI - rv.caches[rc].y;
        if (dxC * dxC + dyC * dyC < 0.001296) return;
      }
      if (!this._isDryLandPos(pxI, pyI, 0.02, 0.44)) return;
      rv.mass -= 8;
      rv.caches.push({ x: pxI, y: pyI, stored: 0, cap: 120, faction: rv.id });
      rv.buildStructCd = 5.0;
      if (this.isLiveVisible(pxI, pyI)) {
        this._pushFloater(pxI, pyI, '+ Rival Cache', rvSp?.rivalColor || '#d96b6b');
      }
    }
  },

  _getRepCost(tier, catIdx, isDirector = false) {
    const tIdx = Math.min(4, Math.max(0, isDirector ? Math.max((tier || 1) - 1, 4) : (tier || 1) - 1));
    const base = GAME.repCostByTier[tIdx] || {};
    const out = {
      common: base.common || 0,
      uncommon: base.uncommon || 0,
      rare: base.rare || 0,
      exotic: base.exotic || 0,
      nevenite: base.nevenite || 0
    };
    if (catIdx === CAT_SOLDIER && GAME.soldierRepCostExtra) {
      const extra = GAME.soldierRepCostExtra[Math.min(4, Math.max(0, (tier || 1) - 1))];
      if (extra) {
        if (extra.common) out.common += extra.common;
        if (extra.uncommon) out.uncommon += extra.uncommon;
        if (extra.rare) out.rare += extra.rare;
        if (extra.exotic) out.exotic += extra.exotic;
        if (extra.nevenite) out.nevenite += extra.nevenite;
      }
    }
    return out;
  },

  _canAffordSoldierExtra(tIdx, resObj) {
    if (!resObj || !GAME.soldierRepCostExtra) return true;
    const extra = GAME.soldierRepCostExtra[Math.min(4, Math.max(0, tIdx))];
    if (!extra) return true;
    if (extra.common && (resObj.common || 0) < extra.common) return false;
    if (extra.uncommon && (resObj.uncommon || 0) < extra.uncommon) return false;
    if (extra.rare && (resObj.rare || 0) < extra.rare) return false;
    if (extra.exotic && (resObj.exotic || 0) < extra.exotic) return false;
    if (extra.nevenite && (resObj.nevenite || 0) < extra.nevenite) return false;
    return true;
  },

  _spendSoldierExtra(tIdx, resObj) {
    if (!resObj || !GAME.soldierRepCostExtra) return;
    const extra = GAME.soldierRepCostExtra[Math.min(4, Math.max(0, tIdx))];
    if (!extra) return;
    let spent = 0;
    if (extra.common) { const d = Math.min(resObj.common || 0, extra.common); resObj.common = (resObj.common || 0) - d; spent += d; }
    if (extra.uncommon) { const d = Math.min(resObj.uncommon || 0, extra.uncommon); resObj.uncommon = (resObj.uncommon || 0) - d; spent += d; }
    if (extra.rare) { const d = Math.min(resObj.rare || 0, extra.rare); resObj.rare = (resObj.rare || 0) - d; spent += d; }
    if (extra.exotic) { const d = Math.min(resObj.exotic || 0, extra.exotic); resObj.exotic = (resObj.exotic || 0) - d; spent += d; }
    if (extra.nevenite) { const d = Math.min(resObj.nevenite || 0, extra.nevenite); resObj.nevenite = (resObj.nevenite || 0) - d; spent += d; }
    if (this.m4 && this.m4.enabled && spent > 0) {
      addDeposit(this.m4.depositPool, { x: this.bivouacs?.[0]?.x || 0, y: this.bivouacs?.[0]?.y || 0, mass: spent, flags: FLAG_WRECK, owner: resObj === this.resources ? 0 : -1 });
    }
  },

  _canAffordRepTier(tIdx, isDirector = false, isSoldier = false) {
    const table = GAME.repCostByTier;
    const effIdx = Math.min(4, Math.max(0, isDirector ? Math.max(tIdx, 4) : tIdx));
    const cost = table[effIdx];
    if (!cost) return false;
    const extra = isSoldier && GAME.soldierRepCostExtra ? GAME.soldierRepCostExtra[Math.min(4, Math.max(0, tIdx))] : null;
    const needC = (cost.common || 0) + (extra?.common || 0);
    const needU = (cost.uncommon || 0) + (extra?.uncommon || 0);
    const needR = (cost.rare || 0) + (extra?.rare || 0);
    const needE = (cost.exotic || 0) + (extra?.exotic || 0);
    const needN = (cost.nevenite || 0) + (extra?.nevenite || 0);
    if (needC && this.resources.common < needC) return false;
    if (needU && this.resources.uncommon < needU) return false;
    if (needR && this.resources.rare < needR) return false;
    if (needE && this.resources.exotic < needE) return false;
    if (needN && this.resources.nevenite < needN) return false;
    return true;
  },

  _spendRepTier(tIdx, isDirector = false, isSoldier = false) {
    const table = GAME.repCostByTier;
    const effIdx = Math.min(4, Math.max(0, isDirector ? Math.max(tIdx, 4) : tIdx));
    const cost = table[effIdx];
    if (!cost) return;
    let spent = 0;
    if (cost.common) { this.resources.common -= cost.common; spent += cost.common; }
    if (cost.uncommon) { this.resources.uncommon -= cost.uncommon; spent += cost.uncommon; }
    if (cost.rare) { this.resources.rare -= cost.rare; spent += cost.rare; }
    if (cost.exotic) { this.resources.exotic -= cost.exotic; spent += cost.exotic; }
    if (cost.nevenite) { this.resources.nevenite -= cost.nevenite; spent += cost.nevenite; }
    if (this.m4 && this.m4.enabled && spent > 0) {
      addDeposit(this.m4.depositPool, { x: this.bivouacs?.[0]?.x || 0, y: this.bivouacs?.[0]?.y || 0, mass: spent, flags: FLAG_WRECK, owner: 0 });
    }
    if (isSoldier) this._spendSoldierExtra(tIdx, this.resources);
  },

  _canAffordRepTierScaled(tIdx, mult = 1.0, isDirector = false, isSoldier = false) {
    const table = GAME.repCostByTier;
    const cost = table[Math.min(4, Math.max(0, isDirector ? Math.max(tIdx, 4) : tIdx))];
    if (!cost) return false;
    const extra = isSoldier && GAME.soldierRepCostExtra ? GAME.soldierRepCostExtra[Math.min(4, Math.max(0, tIdx))] : null;
    const needC = ((cost.common || 0) + (extra?.common || 0)) * mult;
    const needU = ((cost.uncommon || 0) + (extra?.uncommon || 0)) * mult;
    const needR = ((cost.rare || 0) + (extra?.rare || 0)) * mult;
    const needE = ((cost.exotic || 0) + (extra?.exotic || 0)) * mult;
    const needN = ((cost.nevenite || 0) + (extra?.nevenite || 0)) * mult;
    if (needC && this.resources.common < needC) return false;
    if (needU && this.resources.uncommon < needU) return false;
    if (needR && this.resources.rare < needR) return false;
    if (needE && this.resources.exotic < needE) return false;
    if (needN && this.resources.nevenite < needN) return false;
    return true;
  },

  _spendRepTierScaled(tIdx, mult = 1.0, isDirector = false, isSoldier = false) {
    const table = GAME.repCostByTier;
    const cost = table[Math.min(4, Math.max(0, isDirector ? Math.max(tIdx, 4) : tIdx))];
    if (!cost) return;
    const extra = isSoldier && GAME.soldierRepCostExtra ? GAME.soldierRepCostExtra[Math.min(4, Math.max(0, tIdx))] : null;
    const needC = ((cost.common || 0) + (extra?.common || 0)) * mult;
    const needU = ((cost.uncommon || 0) + (extra?.uncommon || 0)) * mult;
    const needR = ((cost.rare || 0) + (extra?.rare || 0)) * mult;
    const needE = ((cost.exotic || 0) + (extra?.exotic || 0)) * mult;
    const needN = ((cost.nevenite || 0) + (extra?.nevenite || 0)) * mult;
    if (needC) this.resources.common -= needC;
    if (needU) this.resources.uncommon -= needU;
    if (needR) this.resources.rare -= needR;
    if (needE) this.resources.exotic -= needE;
    if (needN) this.resources.nevenite -= needN;
    const spent = needC + needU + needR + needE + needN;
    if (this.m4 && this.m4.enabled && spent > 0) {
      addDeposit(this.m4.depositPool, { x: this.bivouacs?.[0]?.x || 0, y: this.bivouacs?.[0]?.y || 0, mass: spent, flags: FLAG_WRECK, owner: 0 });
    }
  },

  _harvestProbeNode(i, fac, cat, tier) {
    const dt = this._f64[0];
    this.vx[i] = 0; this.vy[i] = 0; this.ang[i] *= 0.85; this.stuckTimer[i] = 0;
    this.prevCheckX[i] = this.px[i]; this.prevCheckY[i] = this.py[i];
    this.action[i] = ACT_HARVEST;
    const tn = this.targetNode[i];
    const nd = tn >= 0 ? this.nodes[tn] : null;
    if (nd && nd.amount > 0) {
      const harvN = this._nodeHarvCounts ? this._nodeHarvCounts[tn] : this._nodeCounts[tn];
      const crowd = fac === 0 ? (harvN > 1 ? harvN : 1) : 1;
      const isLinkedRatchet = fac === 0 && this.mods.ratchetUnlock && (this.chainPrev[i] >= 0 || (this._isRatchetAnchor && this._isRatchetAnchor[i] === 1));
      const exp = isLinkedRatchet ? this.mods.ratchetExp : GAME.synergy.ringelmannExponent;
      const crowdMul = crowd === 1 ? 1.0 : Math.pow(crowd, exp - 1);
      const chainBonus = isLinkedRatchet ? 1.10 : 1.0;
      const rv = (fac > 0 && fac < 255) ? this.rivals[fac - 1] : null;
      const dir = this._curDir;
      const dirHarv = fac === 0 ? Math.min(3.0, dir.harvestMult * (1 + this.mods.harvestFlat)) : (rv ? rv._dirHarvestMult : 1.0);
      const effBp = fac === 0 ? this._bpEff : (1.0 + Math.min(1.2, Math.max(0, this.windowNum - 1) * 0.12));
      const tMult = GAME.specTiers[tier - 1].mult;
      const rate = GAME.resources[nd.tier].baseYield * tMult * this.statYield[i] * (cat === CAT_COLLECTOR ? 1.30 : 1.0) * dirHarv * crowdMul * chainBonus * effBp * (this.outcome[i] === OUT_ANOMALY ? 0.65 : 1.0);
      const pulled = nd.amount < rate * dt ? nd.amount : rate * dt;
      nd.amount -= pulled;
      const prevMass = this.remainingPlanetMass;
      this.remainingPlanetMass = prevMass > pulled ? prevMass - pulled : 0;
      if (this.space && this.space.unlocked) {
        this.space.ledger.surfaceExtractedMass += (prevMass - this.remainingPlanetMass);
      }
      this.cargo[i] += pulled;
      this.cargoType[i] = nd.tier;
      if (nd.owner === -1) nd.owner = fac;
      else if (nd.owner !== fac) nd.contested = true;
      if (fac === 0) {
        if (this.m4 && this.m4.enabled) {
          if (this._curPrio?.id === 'self') {
            const xpInPlace = pulled * 0.22 * this.mods.xpGainMult * (this.activeGambits.unfiltered_mut > 0 ? 2.0 : 1.0);
            this.appliedXp += xpInPlace;
            this.m4.volatileXp = (this.m4.volatileXp || 0) + xpInPlace;
          } else {
            this.xpCarry[i] += pulled * (0.12 + 0.22);
          }
        } else {
          this.appliedXp += pulled * 0.22 * this._curPrio.appliedXpMult * this.mods.xpGainMult * (this.activeGambits.unfiltered_mut > 0 ? 2.0 : 1.0);
          this.xpCarry[i] += pulled * 0.12;
        }
        if (pulled > 0) this._emitAudio('harvest', this.px[i], this.py[i], 0.5 + nd.tier * 0.1, nd.tier, 0.55);
      }
    }
  }
};
