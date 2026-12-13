// Phase B Wave B5 — Dyson Sphere Lattice Blueprinting, Finite Mass Accounting Ledger & Seed Launch (R42-R43, E20, E32, A27)
// Zero circular imports: depends ONLY on catalog.js and sim/state.js.

import { GAME } from '../../catalog.js';
import { OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION } from '../state.js';
import { createRng } from '../rng.js';
import { createSystemBodies, syncSystemRecords } from './state.js';
import { applyStarLifting, applyDysonCoverage, trialOutcomeOdds, startSitedTrial } from '../m4.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/**
 * R57 / E45: Dyson Ring output curve P = P0 * (F + 0.5 * F^3) * (closed ? 1.25 : 1.0),
 * capped strictly at 1.875 * P0 when F = 1 and gapless closure is held >= 30s.
 */
export function computeDysonRingOutput(P0, F, closed) {
  const base = Math.max(0, Number.isFinite(P0) ? P0 : 1);
  const f = clamp(Number.isFinite(F) ? F : 0, 0, 1);
  const mult = closed ? 1.25 : 1.0;
  return Math.min(1.875 * base, base * (f + 0.5 * f * f * f) * mult);
}

/**
 * R83 / P10 / E82: Deterministic Generational Transit Drift from hash(seed, ngCycle).
 * Replaces-only up to 2 inherited traits, mutates 1 trait by +-5..15% strictly inside hardClampAbs.
 */
export function computeTransitDrift(seed, ngCycle, inheritedTraits = []) {
  const safeSeed = (seed >>> 0) || 1;
  const cycle = Math.max(1, (ngCycle | 0) || 1);
  let h = (safeSeed ^ Math.imul(cycle, 0x9E3779B1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;

  const list = Array.isArray(inheritedTraits) ? inheritedTraits.slice(0, 2) : [];
  if (list.length === 0) {
    return { traits: [], driftedTraitIndex: -1, hash: h };
  }
  const driftedTraitIndex = h % list.length;
  const sign = ((h >>> 8) & 1) === 0 ? 1 : -1;
  const mag = 0.05 + (((h >>> 16) & 0xFF) / 255) * 0.10; // 5%..15%
  const out = list.map((tr, idx) => {
    const minV = Number.isFinite(tr?.min) ? tr.min : 0.25;
    const maxV = Number.isFinite(tr?.max) ? tr.max : 2.50;
    const baseVal = Number.isFinite(tr?.value) ? tr.value : 1.0;
    const nextVal = idx === driftedTraitIndex
      ? clamp(Math.round(baseVal * (1 + sign * mag) * 10000) / 10000, minV, maxV)
      : clamp(baseVal, minV, maxV);
    return {
      id: typeof tr?.id === 'string' ? tr.id : `trait_${idx}`,
      value: nextVal,
      min: minV,
      max: maxV,
      drifted: idx === driftedTraitIndex
    };
  });
  return { traits: out, driftedTraitIndex, hash: h };
}

/**
 * E32: Safe Dyson coverage / optimum formatter.
 * Displays "—" whenever coverage or system demand/denominator is 0 (never 0/0, NaN, or Infinity).
 */
export function formatDysonMetric(value, denominator) {
  if (!Number.isFinite(value) || !Number.isFinite(denominator) || denominator <= 0 || value <= 0) {
    return '—';
  }
  const pct = clamp((value / denominator) * 100, 0, 100);
  if (!Number.isFinite(pct) || pct <= 0) return '—';
  return `${pct.toFixed(1)}%`;
}

export const spaceDysonMethods = {
  _initSpaceDyson(snapshot = null) {
    const sp = this.space;
    if (!sp || !sp.dyson || !sp.ledger) return;
    const dys = sp.dyson;
    const cfg = GAME.space.dyson;

    dys.starTargetMass = cfg.starTargetMass;
    dys.etaRef = cfg.etaRef;
    if (!Number.isFinite(dys.activeEfficiencyMult) || dys.activeEfficiencyMult <= 0) {
      dys.activeEfficiencyMult = cfg.etaRef;
    }

    // Seed authoritative totalSystemMassBudget from Home World crust + all Asteroid/Moon + Rival bodies
    const bodies = sp.bodies || [];
    if (sp.ledger.totalSystemMassBudget <= 0 && bodies.length > 0) {
      if (snapshot && Number.isFinite(snapshot.crustMass) && bodies[0]) {
        bodies[0].remainingMass = Math.max(0, Math.min(bodies[0].massBudget || snapshot.crustMass, snapshot.crustMass));
      }
      let total = 0;
      for (let i = 0; i < bodies.length; i++) {
        total += Math.max(0, Number.isFinite(bodies[i].remainingMass) ? bodies[i].remainingMass : 0);
      }
      sp.ledger.totalSystemMass = total;
      sp.ledger.totalSystemMassBudget = total;
    }

    sp.ledger.activeEfficiencyMult = dys.activeEfficiencyMult * (sp.mods?.spaceDysonEff || 1.0);
    dys.optimumCoveragePct = dys.starTargetMass > 0
      ? clamp((sp.ledger.totalSystemMassBudget * dys.etaRef / dys.starTargetMass) * 100, 0, 100)
      : 0;

    this.getDysonScoreSummary();
  },

  /**
   * Authoritative hook called by Wave B4 Kinetic Rods on impact (R38, E31, R42).
   */
  recordKineticRodBurn(burnMass) {
    const sp = this.space;
    if (!sp || !sp.ledger) return 0;
    const m = Math.max(0, Number.isFinite(burnMass) ? burnMass : 0);
    sp.ledger.kineticRodBurned = (sp.ledger.kineticRodBurned || 0) + m;
    sp.ledger.kineticRodBurnedMass = sp.ledger.kineticRodBurned;
    this.getDysonScoreSummary();
    return m;
  },

  /**
   * Authoritative hook for terrestrial war mass burn on a planet (Home or Rival).
   * Deducts from the body's remaining mass and records in the Finite Mass Accounting Ledger.
   */
  recordTerrestrialWarBurn(bodyId, burnMass) {
    const sp = this.space;
    if (!sp || !sp.ledger) return 0;
    const req = Math.max(0, Number.isFinite(burnMass) ? burnMass : 0);
    const body = this.getSpaceBody(bodyId | 0);
    if (!body || req <= 0) return 0;

    const isFocused = (body.id | 0) === (sp.focusedPlanetId | 0);
    const avail = isFocused ? Math.max(0, this.remainingPlanetMass) : Math.max(0, body.remainingMass);
    const actual = Math.min(avail, req);

    if (isFocused) {
      this.remainingPlanetMass = Math.max(0, this.remainingPlanetMass - actual);
      body.remainingMass = this.remainingPlanetMass;
      if (sp.activeMeta && sp.activeMeta[body.id]) sp.activeMeta[body.id].remainingMass = this.remainingPlanetMass;
      if (sp.planets && sp.planets[body.id]) sp.planets[body.id].remainingMass = this.remainingPlanetMass;
    } else {
      body.remainingMass = Math.max(0, body.remainingMass - actual);
      if (sp.planets && sp.planets[body.id]) sp.planets[body.id].remainingMass = body.remainingMass;
    }

    sp.ledger.terrestrialWarBurned = (sp.ledger.terrestrialWarBurned || 0) + actual;
    sp.ledger.terrestrialWarBurnedMass = sp.ledger.terrestrialWarBurned;
    this.getDysonScoreSummary();
    return actual;
  },

  /**
   * Starts a Dyson Lattice Trial-and-Error Blueprint experiment encircling the Central Star (R42).
   * Rolls the 4-tier outcome spectrum using `this.rng.space` exclusively.
   */
  startDysonLatticeTrial() {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.dyson) {
      return { ok: false, reason: 'space_locked' };
    }
    const dys = sp.dyson;
    if (dys.activeTrial) {
      return { ok: false, reason: 'trial_in_progress', trial: dys.activeTrial };
    }
    const cfg = GAME.space.dyson;
    const r = this.rng.space();
    let revCut, insCut, anomCut;
    if (this.m4 && this.m4.enabled) {
      const odds = trialOutcomeOdds({
        flux: this.m4.lStar ?? sp.star?.luminosity ?? 1.0,
        heat: clamp(1 - (sp.starLift?.solarStability ?? 1.0), 0, 1),
        drift: clamp((this.m2?.windowExhaustion || 0) * 0.4, 0, 1),
        contested: Boolean(dys.solarStormTimer > 0),
        revBonus: (this.mods?.revBonus || 0) * 0.25,
        aberrRisk: (this.mods?.aberrRisk || 0) * 0.35
      });
      revCut = odds.revelation;
      insCut = revCut + odds.insight;
      anomCut = insCut + odds.anomaly;
    } else {
      const revBonus = Math.max(0, Math.min(0.25, (this.mods?.revBonus || 0) * 0.25));
      const aberrRisk = Math.max(0, Math.min(0.25, (this.mods?.aberrRisk || 0) * 0.35));
      revCut = 0.22 + revBonus;
      insCut = revCut + 0.36;
      anomCut = insCut + Math.max(0.10, 0.24 - aberrRisk * 0.5);
    }

    let outcome = OUT_ABERRATION;
    if (r < revCut) outcome = OUT_REVELATION;
    else if (r < insCut) outcome = OUT_INSIGHT;
    else if (r < anomCut) outcome = OUT_ANOMALY;

    const trial = {
      id: `DYS-${dys.trialSeq++}`,
      progress: 0,
      duration: cfg.trialDurationSec,
      outcome
    };
    dys.activeTrial = trial;
    if (this.m4 && this.m4.enabled) {
      startSitedTrial(this, { id: trial.id, siteKind: 'dyson', x: 0, y: 0, owner: 0, duration: trial.duration });
    }
    this.logEvent(`DYSON LATTICE TRIAL STARTED (${trial.id})`);
    return { ok: true, trial };
  },

  _resolveDysonTrial(trial) {
    const sp = this.space;
    if (!sp || !sp.dyson || !trial) return null;
    const dys = sp.dyson;
    const cfg = GAME.space.dyson;
    const out = trial.outcome;
    let label = 'INSIGHT';

    if (out === OUT_REVELATION) {
      // R57 / A39: Multi-World Dyson Quorum requires >= 2 light-speed confirmations when M2.5 enabled
      if (this.m25?.enabled && sp.quorum && !trial._quorumConfirmed) {
        sp.quorum.pending = true;
        sp.quorum.trialId = trial.id;
        sp.quorum.emitTick = sp.relays ? sp.relays.tick : (sp.tickSeq | 0);
        sp.quorum.confirmations = 0;
        sp.quorum.required = 2;
        sp.quorum.confirmedNodeIds = [];
        sp.quorum.pendingTrialOutcome = OUT_REVELATION;
        dys.activeTrial = null;
        this.logEvent(`DYSON QUORUM CALL EMITTED (${trial.id}) — AWAITING 2 LIGHT-SPEED CONFIRMATIONS`);
        return {
          id: trial.id,
          outcome: out,
          label: 'QUORUM_PENDING',
          etaAfter: dys.activeEfficiencyMult,
          tick: sp.quorum.emitTick
        };
      }
      label = 'REVELATION';
      dys.starLiftingUnlocked = true;
      dys.activeEfficiencyMult = Math.min(cfg.maxEta, Math.round((dys.activeEfficiencyMult + cfg.revelationEtaStep) * 1000) / 1000);
      if (Array.isArray(this.volatileBuffer)) {
        this.volatileBuffer.push({
          id: trial.id,
          name: `Dyson Lattice ${trial.id}`,
          tier: 5,
          cat: 4,
          origin: 'dyson',
          cost: 24,
          efficiency: dys.activeEfficiencyMult,
          decay: 1.0,
          diagnosed: true,
          diagProgress: 1.0,
          flawed: false,
          anomalyDelta: 0
        });
      }
      this.logEvent(`DYSON LATTICE REVELATION (${trial.id}) — STAR-LIFTING UNLOCKED · η=${dys.activeEfficiencyMult.toFixed(2)}×`);
      this._emitAudio('dyson_revelation', 0, 0, 1.0, dys.trialSeq, 0);
    } else if (out === OUT_INSIGHT) {
      label = 'INSIGHT';
      dys.activeEfficiencyMult = Math.min(cfg.maxEta, Math.round((dys.activeEfficiencyMult + cfg.insightEtaStep) * 1000) / 1000);
      this.logEvent(`DYSON LATTICE INSIGHT (${trial.id}) — THERMAL EFFICIENCY η=${dys.activeEfficiencyMult.toFixed(2)}×`);
      this._emitAudio('light_ring', 0, 0, 0.8, dys.trialSeq, 0);
    } else if (out === OUT_ANOMALY) {
      label = 'ANOMALY';
      dys.activeEfficiencyMult = Math.max(0.85, Math.round((dys.activeEfficiencyMult - 0.02) * 1000) / 1000);
      if (typeof this._grantFailureSchemaXp === 'function') {
        this._grantFailureSchemaXp(16);
      }
      this.logEvent(`DYSON LATTICE ANOMALY (${trial.id}) — FAILURE SCHEMA XP LOGGED`);
    } else {
      // OUT_ABERRATION: System-wide artificial Solar Storm (R42)
      label = 'ABERRATION';
      const stormSec = cfg.aberrationStormSec;
      dys.solarStormTimer = Math.max(dys.solarStormTimer || 0, stormSec);
      if (this.weather) {
        this.weather.solarStormTimer = Math.max(this.weather.solarStormTimer || 0, stormSec);
      }
      if (sp.relays) {
        sp.relays.graphDirty = true;
        if (typeof this.recomputeRelayGraph === 'function') {
          this.recomputeRelayGraph();
        }
      }
      // Propagate storm penalty to dehydrated worlds
      if (sp.planets) {
        const pKeys = Object.keys(sp.planets);
        for (let i = 0; i < pKeys.length; i++) {
          const rec = sp.planets[pKeys[i]];
          if (rec) rec.jamTimer = Math.max(rec.jamTimer || 0, stormSec * 0.5);
        }
      }
      this.logEvent(`DYSON LATTICE ABERRATION (${trial.id}) — ARTIFICIAL SOLAR STORM (${Math.round(stormSec)}S)`);
      this._emitAudio('solar_storm', 0, 0, 1.0, dys.trialSeq, 0);
    }

    const record = {
      id: trial.id,
      outcome: out,
      label,
      etaAfter: dys.activeEfficiencyMult,
      tick: sp.relays ? sp.relays.tick : (sp.tickSeq | 0)
    };
    dys.trialHistory.push(record);
    if (dys.trialHistory.length > cfg.maxTrialHistory) {
      dys.trialHistory.shift();
    }
    dys.activeTrial = null;
    this.getDysonScoreSummary();
    return record;
  },

  /**
   * Computes the authoritative Finite Mass Accounting Ledger snapshot with strict mass conservation (R42).
   */
  getMassLedgerSnapshot() {
    const sp = this.space;
    if (!sp || !sp.ledger || !sp.dyson) return null;
    const l = sp.ledger;
    const dys = sp.dyson;
    const bodies = sp.bodies || [];

    // Sync focused hydrated body remainingMass
    if (bodies.length > 0) {
      const fBody = this.getSpaceBody(sp.focusedPlanetId | 0);
      if (fBody && Number.isFinite(this.remainingPlanetMass)) {
        fBody.remainingMass = Math.max(0, this.remainingPlanetMass);
      }
    }

    // Keep legacy + canonical ledger fields strictly synchronized
    l.totalSystemMassBudget = l.totalSystemMassBudget > 0 ? l.totalSystemMassBudget : l.totalSystemMass;
    l.totalSystemMass = l.totalSystemMassBudget;
    l.corsairRaidedMass = Math.max(l.massLostToCorsairs || 0, l.corsairRaidedMass || 0);
    l.massLostToCorsairs = l.corsairRaidedMass;
    l.kineticRodBurnedMass = Math.max(l.kineticRodBurned || 0, l.kineticRodBurnedMass || 0);
    l.kineticRodBurned = l.kineticRodBurnedMass;
    l.terrestrialWarBurnedMass = Math.max(l.terrestrialWarBurned || 0, l.terrestrialWarBurnedMass || 0);
    l.terrestrialWarBurned = l.terrestrialWarBurnedMass;
    l.starLiftedMass = Math.max(l.starLiftedMass || 0, dys.starLiftedMass || 0);
    dys.starLiftedMass = l.starLiftedMass;
    l.activeEfficiencyMult = dys.activeEfficiencyMult * (sp.mods?.spaceDysonEff || 1.0);

    let remainingAccessibleMass = 0;
    for (let i = 0; i < bodies.length; i++) {
      remainingAccessibleMass += Math.max(0, Number.isFinite(bodies[i].remainingMass) ? bodies[i].remainingMass : 0);
    }

    let inTransitMass = 0;
    const streams = sp.patrols?.oreStreams;
    if (Array.isArray(streams)) {
      for (let i = 0; i < streams.length; i++) {
        if (streams[i].active && streams[i].mass > 0) {
          inTransitMass += streams[i].mass;
        }
      }
    }
    const transfers = sp.shepherding?.activeTransfers;
    if (Array.isArray(transfers)) {
      for (let i = 0; i < transfers.length; i++) {
        if (transfers[i].active && transfers[i].mass > 0) {
          inTransitMass += transfers[i].mass;
        }
      }
    }

    const totalBudgetWithStarLift = l.totalSystemMassBudget + l.starLiftedMass;
    const surfaceExtractedMass = l.surfaceExtractedMass || 0;
    const feralReefMass = l.feralReefMass || 0;
    const totalAccountedMass =
      remainingAccessibleMass +
      inTransitMass +
      l.dysonInvestedMass +
      l.terrestrialWarBurnedMass +
      l.kineticRodBurnedMass +
      l.corsairRaidedMass +
      (l.overrideMassBurned || 0) +
      surfaceExtractedMass +
      feralReefMass;

    return {
      totalSystemMassBudget: l.totalSystemMassBudget,
      starLiftedMass: l.starLiftedMass,
      gasGiantSkimmedMass: l.gasGiantSkimmedMass || 0,
      cradleConsumedMass: l.cradleConsumedMass || 0,
      feralReefMass,
      dysonInvestedMass: l.dysonInvestedMass,
      terrestrialWarBurnedMass: l.terrestrialWarBurnedMass,
      kineticRodBurnedMass: l.kineticRodBurnedMass,
      corsairRaidedMass: l.corsairRaidedMass,
      overrideMassBurned: l.overrideMassBurned || 0,
      surfaceExtractedMass,
      remainingAccessibleMass,
      inTransitMass,
      activeEfficiencyMult: l.activeEfficiencyMult,
      totalBudgetWithStarLift,
      totalAccountedMass,
      conservationDelta: totalAccountedMass - totalBudgetWithStarLift
    };
  },

  /**
   * Computes Your Dyson Coverage % vs. Predetermined Optimum %, E32 "—" formatting,
   * and evaluates all 3 Interstellar Seed Launch unlock conditions (R43, E20).
   */
  getDysonScoreSummary() {
    const sp = this.space;
    if (!sp || !sp.dyson || !sp.ledger) {
      return {
        dysonCoveragePct: 0,
        optimumCoveragePct: 0,
        coverageDisplay: '—',
        optimumDisplay: '—',
        activeEfficiencyMult: 1.0,
        starLiftingUnlocked: false,
        seedLaunchUnlocked: false,
        seedLaunchReason: null,
        seedLaunched: false,
        ledger: null
      };
    }

    const dys = sp.dyson;
    const cfg = GAME.space.dyson;
    const ledger = this.getMassLedgerSnapshot();
    const effMult = ledger.activeEfficiencyMult;
    const targetMass = dys.starTargetMass > 0 ? dys.starTargetMass : cfg.starTargetMass;

    const effectiveDysonMass = ledger.dysonInvestedMass * effMult;
    const dysonCoveragePct = targetMass > 0
      ? clamp((effectiveDysonMass / targetMass) * 100, 0, 100)
      : 0;
    const optimumCoveragePct = targetMass > 0
      ? clamp((ledger.totalSystemMassBudget * dys.etaRef / targetMass) * 100, 0, 100)
      : 0;

    dys.dysonCoveragePct = dysonCoveragePct;
    dys.optimumCoveragePct = optimumCoveragePct;

    // Evaluate all 3 Seed Launch unlock conditions (R43, E20)
    const bodies = sp.bodies || [];
    let rivalWorldCount = 0;
    let conqueredRivalWorlds = 0;
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].kind === 'rival') {
        rivalWorldCount++;
        if (bodies[i].owner === 0) conqueredRivalWorlds++;
      }
    }
    const fullRivalConquest = rivalWorldCount > 0 && conqueredRivalWorlds === rivalWorldCount;
    const massExhausted = ledger.remainingAccessibleMass <= cfg.massExhaustionEpsilon;

    let unlockReason = dys.seedLaunchReason;
    if (dysonCoveragePct >= cfg.seedLaunchMinCoveragePct) {
      dys.seedLaunchUnlocked = true;
      unlockReason = unlockReason || 'coverage';
    } else if (massExhausted) {
      dys.seedLaunchUnlocked = true;
      unlockReason = unlockReason || 'mass_exhaustion';
    } else if (fullRivalConquest) {
      dys.seedLaunchUnlocked = true;
      unlockReason = unlockReason || 'full_conquest';
    }
    dys.seedLaunchReason = unlockReason;

    return {
      dysonCoveragePct,
      optimumCoveragePct,
      coverageDisplay: formatDysonMetric(effectiveDysonMass, targetMass),
      optimumDisplay: formatDysonMetric(ledger.totalSystemMassBudget * dys.etaRef, targetMass),
      activeEfficiencyMult: effMult,
      starLiftingUnlocked: Boolean(dys.starLiftingUnlocked),
      seedLaunchUnlocked: Boolean(dys.seedLaunchUnlocked),
      seedLaunchReason: dys.seedLaunchReason,
      seedLaunched: Boolean(dys.seedLaunched),
      ledger
    };
  },

  /**
   * Executes Interstellar Seed Launch once unlocked (R43, E20).
   */
  launchInterstellarSeed() {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.dyson) {
      return { ok: false, reason: 'space_locked' };
    }
    const summary = this.getDysonScoreSummary();
    if (!summary.seedLaunchUnlocked) {
      return { ok: false, reason: 'seed_launch_locked', summary };
    }
    sp.dyson.seedLaunched = true;
    if (this.metaInsights) {
      this.metaInsights.planetsConquered = (this.metaInsights.planetsConquered || 0) + 1;
      if (!Array.isArray(this.metaInsights.worldsSeeded)) this.metaInsights.worldsSeeded = [];
      this.metaInsights.worldsSeeded.push({
        seed: this.seed,
        coveragePct: Math.round(summary.dysonCoveragePct * 100) / 100,
        optimumPct: Math.round(summary.optimumCoveragePct * 100) / 100,
        reason: summary.seedLaunchReason
      });
      if (this.metaInsights.worldsSeeded.length > 50) {
        this.metaInsights.worldsSeeded.shift();
      }
    }
    this.logEvent(`INTERSTELLAR SEED LAUNCHED (${summary.coverageDisplay} VS OPTIMUM ${summary.optimumDisplay})`);
    this._emitAudio('dyson_revelation', 0, 0, 1.0, 0, 0);
    return { ok: true, summary };
  },

  /**
   * R57 / A39: Confirm a light-speed Dyson Quorum node; locks Revelation once >= 2 confirmed.
   */
  confirmDysonQuorumNode(nodeId) {
    const sp = this.space;
    if (!sp || !sp.quorum || !sp.quorum.pending) return { ok: false, reason: 'no_pending_quorum' };
    const q = sp.quorum;
    const nid = nodeId | 0;
    if (q.confirmedNodeIds.includes(nid)) {
      return { ok: true, alreadyConfirmed: true, confirmations: q.confirmations, locked: false };
    }
    q.confirmedNodeIds.push(nid);
    q.confirmations = q.confirmedNodeIds.length;
    if (q.confirmations >= q.required) {
      const trialId = q.trialId || `DYS-${sp.dyson.trialSeq}`;
      q.pending = false;
      const res = this._resolveDysonTrial({
        id: trialId,
        outcome: OUT_REVELATION,
        _quorumConfirmed: true
      });
      return { ok: true, confirmations: q.confirmations, locked: true, resolution: res };
    }
    return { ok: true, confirmations: q.confirmations, locked: false };
  },

  /**
   * R57 / E45 & R74 / E72: Sever a Dyson Ring arc (e.g. Corsair raid).
   * Resets 30s closure hold, removes x1.25 bonus same tick, and aborts charging Star-Lance (E72).
   */
  severDysonRingArc(damageArc = 0.05) {
    const sp = this.space;
    if (!sp || !sp.ring) return { ok: false, reason: 'space_locked' };
    const rg = sp.ring;
    const dmg = Math.max(0.01, Number.isFinite(damageArc) ? damageArc : 0.05);
    rg.arcFrac = clamp((rg.arcFrac || 0) - dmg, 0, 1);
    rg.closedHoldSec = 0;
    rg.ringClosedT = -1;
    rg.closureBonusActive = false;
    if (sp.planets && sp.planets[0]) {
      sp.planets[0].ringArc = rg.arcFrac;
      sp.planets[0].ringClosedT = -1;
    }
    // E72: Abort Nicoll-Dyson Star-Lance if charging when ring is severed
    let starLanceAborted = false;
    const mg = sp.megastructure;
    if (mg && mg.type === 'star_lance' && mg.active && mg.chargeSec > 0 && mg.chargeSec < mg.maxChargeSec) {
      mg.chargeSec = 0;
      mg.active = false;
      mg.firing = false;
      mg.cooldownSec = 45;
      starLanceAborted = true;
      this.logEvent('STAR-LANCE ABORTED — DYSON RING SEVERED DURING CHARGE');
    }
    return { ok: true, arcFrac: rg.arcFrac, closureBonusActive: false, starLanceAborted };
  },

  /**
   * R57 / D35 / E46: Irreversible Cradle Ledger decision at F >= 0.5 ('preserved' | 'consumed').
   * E46: Blocks 'consumed' if Space Avatar is still stationed on Home World (bodyId === 0).
   */
  chooseCradleFate(fate) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.cradle) return { ok: false, reason: 'space_locked' };
    if (sp.cradle.decision !== 0) return { ok: false, reason: 'already_decided' };
    const frac = Math.max(sp.ring?.arcFrac || 0, (sp.dyson?.dysonCoveragePct || 0) / 100);
    if (frac < 0.5) return { ok: false, reason: 'ring_below_half', arcFrac: frac };

    if (fate === 'preserved') {
      sp.cradle.decision = 1;
      sp.cradle.archiveCapBonus = 0.05;
      sp.cradle.fidelityBonus = 0.03;
      if (sp.planets && sp.planets[0]) sp.planets[0].cradleState = 1;
      if (sp.activeMeta && sp.activeMeta[0]) sp.activeMeta[0].cradleState = 1;
      this.logEvent('CRADLE LEDGER: HOME WORLD PRESERVED (+5% ARCHIVE CAP, +3% FIDELITY)');
      return { ok: true, decision: 1, archiveCapBonus: 0.05, fidelityBonus: 0.03 };
    }
    if (fate === 'consumed') {
      // E46: Avatar must transfer off Home World first
      if (sp.avatar && (sp.avatar.bodyId | 0) === 0) {
        return { ok: false, reason: 'avatar_on_home' };
      }
      const home = this.getSpaceBody(0);
      const isFocused = (sp.focusedPlanetId | 0) === 0;
      const avail = home ? (isFocused ? Math.max(0, this.remainingPlanetMass) : Math.max(0, home.remainingMass || 0)) : 0;
      if (home && avail > 0) {
        home.remainingMass = 0;
        if (isFocused) this.remainingPlanetMass = 0;
        if (sp.planets && sp.planets[0]) sp.planets[0].remainingMass = 0;
        sp.ledger.dysonInvestedMass += avail;
        sp.ledger.cradleConsumedMass = (sp.ledger.cradleConsumedMass || 0) + avail;
      }
      sp.cradle.decision = 2;
      sp.cradle.archiveCapBonus = -0.10;
      sp.cradle.fidelityBonus = 0;
      sp.cradle.homeRetired = true;
      if (sp.ring) sp.ring.arcFrac = Math.min(1.0, (sp.ring.arcFrac || 0) + 0.15);
      if (sp.planets && sp.planets[0]) sp.planets[0].cradleState = 2;
      if (sp.activeMeta && sp.activeMeta[0]) sp.activeMeta[0].cradleState = 2;
      this.logEvent('CRADLE LEDGER: HOME WORLD CONSUMED INTO DYSON RING');
      return { ok: true, decision: 2, massConsumed: avail, archiveCapBonus: -0.10 };
    }
    return { ok: false, reason: 'invalid_fate' };
  },

  /**
   * R74: Activate one of the 3 Route-Specific Kardashev-II Megastructures.
   */
  activateMegastructure(type, targetBodyId = -1, linkedRelayIds = []) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.megastructure) return { ok: false, reason: 'space_locked' };
    const mg = sp.megastructure;
    const wasMatrioshka = mg.type === 'matrioshka_shells';
    if (type === 'star_lance') {
      if (!sp.ring || !sp.ring.closureBonusActive) return { ok: false, reason: 'ring_not_closed' };
      if (mg.cooldownSec > 0) return { ok: false, reason: 'on_cooldown', cooldownSec: mg.cooldownSec };
      mg.type = 'star_lance';
      mg.kind = 'star_lance';
      mg.active = true;
      mg.firing = false;
      mg.chargeSec = 0;
      mg.maxChargeSec = 20;
      mg.targetBodyId = targetBodyId | 0;
      const bIdx = sp.bodies ? sp.bodies.findIndex(b => b.id === mg.targetBodyId) : -1;
      mg.targetX = bIdx >= 0 ? sp.bodyX[bIdx] : 0.5;
      mg.targetY = bIdx >= 0 ? sp.bodyY[bIdx] : 0;
      mg.progress = 0;
      if (wasMatrioshka) {
        mg.linkedRelayIds = [];
        if (sp.relays) {
          sp.relays.graphDirty = true;
          if (typeof this.recomputeRelayGraph === 'function') this.recomputeRelayGraph();
        }
      }
      return { ok: true, type: 'star_lance', maxChargeSec: mg.maxChargeSec };
    }
    if (type === 'shkadov_foundry') {
      mg.type = 'shkadov_foundry';
      mg.kind = 'shkadov_foundry';
      mg.active = true;
      mg.firing = false;
      mg.progress = 1.0;
      if (wasMatrioshka) {
        mg.linkedRelayIds = [];
        if (sp.relays) {
          sp.relays.graphDirty = true;
          if (typeof this.recomputeRelayGraph === 'function') this.recomputeRelayGraph();
        }
      }
      return { ok: true, type: 'shkadov_foundry', mult: 1.5 };
    }
    if (type === 'matrioshka_shells') {
      mg.type = 'matrioshka_shells';
      mg.kind = 'matrioshka_shells';
      mg.active = true;
      mg.firing = false;
      mg.linkedRelayIds = Array.isArray(linkedRelayIds) ? linkedRelayIds.slice(0, 16) : [];
      mg.transcendentUnlocked = true;
      mg.progress = 1.0;
      if (sp.relays) {
        sp.relays.graphDirty = true;
        if (typeof this.recomputeRelayGraph === 'function') this.recomputeRelayGraph();
      }
      return { ok: true, type: 'matrioshka_shells', linkedRelayIds: mg.linkedRelayIds.slice() };
    }
    return { ok: false, reason: 'invalid_megastructure' };
  },

  /**
   * R75 / E73 / P8: Set Magnetic Star-Lifting flux [0..1] (blocked during 60s auto-quench).
   */
  setStarLiftFlux(flux) {
    const sp = this.space;
    if (!sp || !sp.starLift) return { ok: false, reason: 'space_locked' };
    const sl = sp.starLift;
    if (sl.quenchTimer > 0) {
      sl.siphonFlux = 0;
      return { ok: false, reason: 'quenched', quenchTimer: sl.quenchTimer };
    }
    sl.siphonFlux = clamp(Number.isFinite(flux) ? flux : 0, 0, 1);
    return { ok: true, siphonFlux: sl.siphonFlux };
  },

  /**
   * R75: Skim finite Exotic/Energy reservoir from an outer Gas Giant (0 minted mass).
   */
  skimGasGiant(bodyId, amount = 500) {
    const sp = this.space;
    if (!sp || !sp.starLift) return { ok: false, reason: 'space_locked' };
    const gg = sp.starLift.gasGiants.find(g => g.bodyId === (bodyId | 0));
    if (!gg) return { ok: false, reason: 'not_gas_giant' };
    const req = Math.max(0, Number.isFinite(amount) ? amount : 0);
    const take = Math.min(gg.exoticReservoir, req);
    if (take <= 0) return { ok: false, reason: 'reservoir_depleted' };
    gg.exoticReservoir -= take;
    gg.siphonActive = true;
    this.resources.exotic = (this.resources.exotic || 0) + take;
    if (sp.ledger) sp.ledger.gasGiantSkimmedMass = (sp.ledger.gasGiantSkimmedMass || 0) + take;
    return { ok: true, skimmed: take, remainingReservoir: gg.exoticReservoir };
  },

  /**
   * R83 / P10 / E82 / E83: Endless Interstellar NG+ Loop ("Generational Transit Drift").
   * Replace-only 1 Relic Schema + 2 Inherited Traits (1 deterministically drifted inside hardClampAbs),
   * spawns Red Dwarf / Binary Twin (uSun2) / Precursor Remnant, syncs m25.ngPlus for v:2 save.
   */
  startNewGamePlus({ relicSchema = null, inheritedTraits = [], force = false } = {}) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.dyson) return { ok: false, reason: 'space_locked' };
    const dys = sp.dyson;
    const eligible = force || dys.seedLaunched || dys.seedLaunchUnlocked || Boolean(sp.rogueVisitor?.hitchhikeVictory);
    if (!eligible) return { ok: false, reason: 'ng_plus_locked' };

    const nextCycle = (sp.ngCycle | 0) + 1;
    sp.ngCycle = nextCycle;

    // P10: Replace-only 1 Relic Schema + 2 Inherited Traits with deterministic hash(seed, ngCycle) drift
    const driftRes = computeTransitDrift(this.seed, nextCycle, inheritedTraits);
    sp.ngCarry = {
      relicSchema: relicSchema ? { ...relicSchema } : null,
      inheritedTraits: driftRes.traits,
      driftedTraitIndex: driftRes.driftedTraitIndex,
      unranked: true
    };

    // Deterministic next star system type from driftRes.hash
    const starTypes = ['red_dwarf', 'binary_twin', 'precursor_remnant'];
    const starType = starTypes[driftRes.hash % starTypes.length];
    sp.starType = starType;
    sp.binarySun = starType === 'binary_twin';

    if (sp.star) {
      sp.star.type = starType;
      if (starType === 'red_dwarf') {
        sp.star.name = `Proxima-${nextCycle}`;
        sp.star.color = [0.95, 0.28, 0.18];
      } else if (starType === 'binary_twin') {
        sp.star.name = `Gemini-A${nextCycle}`;
        sp.star.color = [0.98, 0.74, 0.34];
      } else {
        sp.star.name = `Remnant-${nextCycle}`;
        sp.star.color = [0.50, 0.86, 0.94];
      }
    }
    if (sp.star2) {
      sp.star2.active = sp.binarySun;
      sp.star2.x = sp.binarySun ? 0.12 : 0;
      sp.star2.y = 0;
    }
    if (Array.isArray(sp.uSun2)) {
      if (sp.binarySun) {
        sp.uSun2[0] = 0.85;
        sp.uSun2[1] = 0.25;
        sp.uSun2[2] = 0.46;
      } else {
        sp.uSun2[0] = 0;
        sp.uSun2[1] = 0;
        sp.uSun2[2] = 0;
      }
    }

    // Sync m25.ngPlus for v:2 save/restore compatibility (maps to VALID_STAR_TYPES in m25.js)
    const spectralCode = starType === 'red_dwarf' ? 'M'
      : (starType === 'binary_twin' ? 'BINARY' : 'B');
    if (this.m25) {
      this.m25.ngPlus = {
        cycle: nextCycle,
        starType: spectralCode,
        binarySun: sp.binarySun
      };
    }

    // Regenerate Star System bodies deterministically for new cycle & reset ledger cleanly
    const ngSeed = ((this.seed >>> 0) ^ Math.imul(nextCycle, 0x85EBCA6B)) >>> 0;
    const ngRng = createRng(ngSeed || 1);
    sp.bodies = createSystemBodies(ngSeed, this.config, ngRng);
    sp.planets = Object.create(null);
    sp.activeMeta = Object.create(null);
    sp.focusedPlanetId = 0;
    if (sp.bodies[0]) {
      this.initialPlanetMass = sp.bodies[0].massBudget;
      this.remainingPlanetMass = sp.bodies[0].remainingMass;
    }

    // Reset mass ledger & Dyson/Ring/Cradle for the new star system
    let totalMass = 0;
    for (let i = 0; i < sp.bodies.length; i++) totalMass += sp.bodies[i].remainingMass;
    sp.ledger.totalSystemMass = totalMass;
    sp.ledger.totalSystemMassBudget = totalMass;
    sp.ledger.starLiftedMass = 0;
    sp.ledger.gasGiantSkimmedMass = 0;
    sp.ledger.cradleConsumedMass = 0;
    sp.ledger.feralReefMass = 0;
    sp.ledger.dysonInvestedMass = 0;
    sp.ledger.terrestrialWarBurned = 0;
    sp.ledger.terrestrialWarBurnedMass = 0;
    sp.ledger.kineticRodBurned = 0;
    sp.ledger.kineticRodBurnedMass = 0;
    sp.ledger.massLostToCorsairs = 0;
    sp.ledger.corsairRaidedMass = 0;
    sp.ledger.overrideMassBurned = 0;
    sp.ledger.surfaceExtractedMass = 0;

    dys.starLiftedMass = 0;
    dys.dysonCoveragePct = 0;
    dys.seedLaunchUnlocked = false;
    dys.seedLaunchReason = null;
    dys.seedLaunched = false;
    dys.activeTrial = null;

    if (sp.ring) {
      sp.ring.arcFrac = 0;
      sp.ring.closedHoldSec = 0;
      sp.ring.ringClosedT = -1;
      sp.ring.closureBonusActive = false;
    }
    if (sp.cradle) {
      sp.cradle.decision = 0;
      sp.cradle.archiveCapBonus = 0;
      sp.cradle.fidelityBonus = 0;
      sp.cradle.homeRetired = false;
    }
    if (sp.avatar) {
      sp.avatar.bodyId = 0;
      sp.avatar.phase = 0;
    }
    if (sp.patrols) {
      sp.patrols.oreStreams = [];
      sp.patrols.massDrivers = [];
      sp.patrols.corsairs = [];
      sp.patrols.routes = [];
    }
    if (sp.shepherding) {
      sp.shepherding.activeTransfers = [];
    }
    if (sp.starLift) {
      sp.starLift.siphonFlux = 0;
      sp.starLift.solarStability = 1.0;
      sp.starLift.quenchTimer = 0;
      sp.starLift.coronaReservoir = sp.starLift.coronaReservoirInitial || 500000;
      sp.starLift.cmeRefractorySec = 0;
      sp.starLift.cmeCount = 0;
      sp.starLift.ownerScrambleTimer = 0;
      if ('totalLiftedMass' in sp.starLift) sp.starLift.totalLiftedMass = 0;
      sp.starLift.gasGiants = [];
      let seededGG = 0;
      for (let i = sp.bodies.length - 1; i >= 1 && seededGG < 2; i--) {
        const b = sp.bodies[i];
        if (b.kind !== 'rival' && b.orbitR >= 0.55) {
          sp.starLift.gasGiants.push({
            bodyId: b.id,
            exoticReservoir: 25000,
            energyReservoir: 50000,
            siphonActive: false
          });
          seededGG++;
        }
      }
    }
    if (sp.megastructure) {
      sp.megastructure.type = 'none';
      sp.megastructure.kind = 'none';
      sp.megastructure.active = false;
      sp.megastructure.firing = false;
      sp.megastructure.chargeSec = 0;
      sp.megastructure.cooldownSec = 0;
      sp.megastructure.targetBodyId = -1;
      sp.megastructure.targetX = 0;
      sp.megastructure.targetY = 0;
      sp.megastructure.emitTick = -1;
      sp.megastructure.arrivalTick = -1;
      sp.megastructure.linkedRelayIds = [];
      sp.megastructure.progress = 0;
      sp.megastructure.angle = 0;
      sp.megastructure.transcendentUnlocked = false;
    }
    if (sp.jammers) {
      sp.jammers.nodes = [];
      sp.jammers.nextJammerId = 1;
      sp.jammers.delayedBuffers = Object.create(null);
    }
    if (sp.feralReef) {
      sp.feralReef.active = true;
      sp.feralReef.provoked = false;
      sp.feralReef.convertedMass = 0;
      sp.feralReef.reefStrength = 100;
      sp.feralReef.schemasHarvested = 0;
    }
    if (sp.rogueVisitor) {
      sp.rogueVisitor.state = 'dormant';
      sp.rogueVisitor.active = false;
      sp.rogueVisitor.spawnTimeSec = 0;
      sp.rogueVisitor.elapsedSec = 0;
      sp.rogueVisitor.x = -1.4;
      sp.rogueVisitor.y = 0.9;
      sp.rogueVisitor.vx = 0.00466;
      sp.rogueVisitor.vy = -0.003;
      sp.rogueVisitor.isotopesHarvested = 0;
      sp.rogueVisitor.hitchhikeVictory = false;
    }
    if (this.m25 && this.m25.world) {
      this.m25.world.visitorSpawned = 0;
      this.m25.world.spaceSec = 0;
    }
    if (sp.quorum) {
      sp.quorum.pending = false;
      sp.quorum.trialId = '';
      sp.quorum.emitTick = 0;
      sp.quorum.confirmations = 0;
      sp.quorum.required = 2;
      sp.quorum.confirmedNodeIds = [];
      sp.quorum.pendingTrialOutcome = -1;
    }
    if (sp.focalBeam) {
      sp.focalBeam.active = false;
      sp.focalBeam.srcBodyId = -1;
      sp.focalBeam.dstBodyId = -1;
      sp.focalBeam.srcX = 0;
      sp.focalBeam.srcY = 0;
      sp.focalBeam.dstX = 0;
      sp.focalBeam.dstY = 0;
      sp.focalBeam.power = 0;
      sp.focalBeam.focus = 1.0;
      sp.focalBeam.emitTick = -1;
      sp.focalBeam.arrivalTick = -1;
      sp.focalBeam.destroyTick = -1;
      sp.focalBeam.occluded = false;
    }
    if (sp.spaceRivals) {
      sp.spaceRivals.aiAccumSec = 0;
      sp.spaceRivals.doctrines = Object.create(null);
    }
    if (sp.transitPool) sp.transitPool.fill(0);
    if (sp.relays) {
      sp.relays.nodes = [];
      sp.relays.commandQueue = [];
      sp.relays.graphDirty = true;
    }

    if (typeof this._initSystemPlanetRecords === 'function') this._initSystemPlanetRecords(null);
    if (typeof this._tickSpaceOrbits === 'function') this._tickSpaceOrbits(0);
    if (typeof this._initSpaceRelays === 'function') this._initSpaceRelays(null);
    const snap = this.getMassLedgerSnapshot();
    syncSystemRecords(sp, snap);
    this.logEvent(`INTERSTELLAR NG+ CYCLE #${nextCycle} — ${starType.toUpperCase()}`);

    return {
      ok: true,
      ngCycle: nextCycle,
      starType,
      binarySun: sp.binarySun,
      uSun2: sp.uSun2.slice(),
      ngCarry: sp.ngCarry,
      conservationDelta: snap ? snap.conservationDelta : 0
    };
  },

  _tickSpaceDyson(dt) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.dyson) return;
    if (sp.ngCycle === 0 && this.m25?.ngPlus?.cycle > 0 && typeof this.syncSpaceNgPlusFromM25 === 'function') {
      this.syncSpaceNgPlusFromM25();
    }
    const dys = sp.dyson;
    const cfg = GAME.space.dyson;

    if (dys.solarStormTimer > 0) {
      dys.solarStormTimer = dys.solarStormTimer > dt ? dys.solarStormTimer - dt : 0;
      if (dys.solarStormTimer === 0 && sp.relays) {
        sp.relays.graphDirty = true;
      }
    }

    // Star-Lifting passive stellar mass extraction when unlocked via Revelation
    if (dys.starLiftingUnlocked) {
      const lifted = cfg.starLiftRatePerSec * dt;
      dys.starLiftedMass += lifted;
      sp.ledger.starLiftedMass = dys.starLiftedMass;
      sp.ledger.dysonInvestedMass += lifted;
    }

    // R75 / E73 / P8: Magnetic Star-Lifting siphon, finite coronaReservoir, CME refractory >= 120s, 60s auto-quench
    const sl = sp.starLift;
    if (sl) {
      if (sl.cmeRefractorySec > 0) sl.cmeRefractorySec = sl.cmeRefractorySec > dt ? sl.cmeRefractorySec - dt : 0;
      if (sl.ownerScrambleTimer > 0) {
        sl.ownerScrambleTimer = sl.ownerScrambleTimer > dt ? sl.ownerScrambleTimer - dt : 0;
        if (sl.ownerScrambleTimer === 0 && sp.relays) sp.relays.graphDirty = true;
      }
      if (sl.quenchTimer > 0) {
        sl.quenchTimer = sl.quenchTimer > dt ? sl.quenchTimer - dt : 0;
        sl.siphonFlux = 0;
        sl.solarStability = clamp(sl.solarStability + 0.012 * dt, 0, 1);
      } else if (sl.siphonFlux > 0 && sl.coronaReservoir > 0) {
        const lifted = Math.min(sl.coronaReservoir, sl.siphonFlux * 180 * dt);
        sl.coronaReservoir -= lifted;
        dys.starLiftedMass += lifted;
        sp.ledger.starLiftedMass = dys.starLiftedMass;
        sp.ledger.dysonInvestedMass += lifted;
        const flareMult = sp.starType === 'red_dwarf' ? 1.35 : 1.0;
        sl.solarStability = clamp(sl.solarStability - sl.siphonFlux * 0.015 * flareMult * dt, 0, 1);
        if (sl.solarStability <= 0.20) {
          // E73: Trip 60s automatic magnetic quench; at most 1 CME if refractory elapsed (0 CME during quench per P8)
          sl.quenchTimer = 60;
          sl.siphonFlux = 0;
          if (sl.cmeRefractorySec <= 0) {
            sl.cmeCount++;
            sl.cmeRefractorySec = 120;
            sl.ownerScrambleTimer = 30; // 2x owner scramble duration (P8)
            dys.solarStormTimer = Math.max(dys.solarStormTimer || 0, 15);
            if (sp.relays) sp.relays.graphDirty = true;
          }
        }
      } else {
        sl.solarStability = clamp(sl.solarStability + 0.01 * dt, 0, 1);
      }
    }

    // Advance active Dyson Lattice blueprint trial
    if (dys.activeTrial) {
      dys.activeTrial.progress += dt / Math.max(0.1, dys.activeTrial.duration);
      if (dys.activeTrial.progress >= 1.0) {
        this._resolveDysonTrial(dys.activeTrial);
      }
    }

    // R57 / A39: Auto-confirm pending Dyson Quorum from reachable player nodes after light-lag arrival
    if (sp.quorum && sp.quorum.pending && sp.relays) {
      const q = sp.quorum;
      const rel = sp.relays;
      const tickRateHz = GAME.space.tickRateHz || 10;
      const rNodes = rel.nodes || [];
      for (let i = 1; i < rNodes.length && q.pending; i++) {
        const nd = rNodes[i];
        if (!nd.alive || !nd.reachable || nd.faction !== 0) continue;
        if (q.confirmedNodeIds.includes(nd.id)) continue;
        const lagTicks = Math.max(1, Math.round((Number.isFinite(nd.routeDistSec) ? nd.routeDistSec : 1) * tickRateHz));
        if (rel.tick >= q.emitTick + lagTicks) {
          this.confirmDysonQuorumNode(nd.id);
        }
      }
    }

    // R57 / E45: Dyson Ring Closure 30s gapless hold
    if (sp.ring) {
      const covFrac = clamp((dys.dysonCoveragePct || 0) / 100, 0, 1);
      if (covFrac > sp.ring.arcFrac) sp.ring.arcFrac = covFrac;
      if (sp.ring.arcFrac >= 1.0) {
        if (!sp.ring.closureBonusActive) {
          sp.ring.closedHoldSec += dt;
          if (sp.ring.closedHoldSec >= 30.0) {
            sp.ring.closedHoldSec = 30.0;
            sp.ring.ringClosedT = this.totalTime || 0;
            sp.ring.closureBonusActive = true;
            if (sp.planets && sp.planets[0]) {
              sp.planets[0].ringArc = 1.0;
              sp.planets[0].ringClosedT = sp.ring.ringClosedT;
            }
          }
        }
      } else {
        sp.ring.closedHoldSec = 0;
        sp.ring.closureBonusActive = false;
      }
    }

    // R74: Megastructure charge & Star-Lance firing
    const mg = sp.megastructure;
    if (mg) {
      if (mg.cooldownSec > 0) mg.cooldownSec = mg.cooldownSec > dt ? mg.cooldownSec - dt : 0;
      if (mg.type === 'star_lance' && mg.active) {
        if (!mg.firing) {
          mg.chargeSec += dt;
          mg.progress = clamp(mg.chargeSec / Math.max(1, mg.maxChargeSec), 0, 1);
          if (mg.chargeSec >= mg.maxChargeSec) {
            mg.firing = true;
            const tickNow = sp.relays ? sp.relays.tick : (sp.tickSeq | 0);
            mg.emitTick = tickNow;
            mg.arrivalTick = tickNow + 10;
            const dstRec = sp.planets ? sp.planets[mg.targetBodyId] : null;
            if (dstRec && dstRec.rivalTotalProbes > 0) {
              dstRec.rivalTotalProbes = Math.max(0, Math.round(dstRec.rivalTotalProbes * 0.65));
            }
            mg.cooldownSec = 45;
            mg.active = false;
            mg.chargeSec = 0;
          }
        }
      } else if (mg.firing && mg.cooldownSec <= 40) {
        mg.firing = false;
      }
    }

    this.getDysonScoreSummary();

    // R104 / A92-03: Live Solar-Coupled Star-Lifting (L_star) & Dyson Coverage (sysOcclusion per world)
    if (this.m4 && this.m4.enabled) {
      const liftedFrac = dys.starTargetMass > 0 ? clamp((dys.starLiftedMass || 0) / dys.starTargetMass, 0, 1) : 0;
      const liftedStar = applyStarLifting({ lStar: 1.0 }, { lifted: liftedFrac });
      if (sp.star) sp.star.luminosity = liftedStar.lStar;
      this.m4.lStarBase = liftedStar.lStar;

      const covFrac = clamp((dys.dysonCoveragePct || 0) / 100, 0, 1);
      const bodies = sp.bodies || [];
      const focusedId = sp.focusedPlanetId | 0;
      let focusedOcc = covFrac;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (!b) continue;
        const arcWeight = Number.isFinite(b.dysonArcWeight) ? b.dysonArcWeight : 1.0;
        const occObj = applyDysonCoverage({ sysOcclusion: 0 }, { coverage: covFrac, arcWeight });
        b.sysOcclusion = occObj.sysOcclusion;
        if (sp.planets && sp.planets[b.id] && sp.planets[b.id].m4Seam && sp.planets[b.id].m4Seam.length >= 12) {
          sp.planets[b.id].m4Seam[8] = occObj.sysOcclusion;
          sp.planets[b.id].m4Seam[9] = liftedStar.lStar;
        }
        if ((b.id | 0) === focusedId) focusedOcc = occObj.sysOcclusion;
      }
      this.m4.sysOcclusion = focusedOcc;
      if (this.m4.spaceFluxGate) {
        this.m4.spaceFluxGate.dysonWiredToFlux = true;
        this.m4.spaceFluxGate.starLiftingWiredToFlux = true;
      }
    }
  }
};
