// Phase B Wave B5 — Dyson Sphere Lattice Blueprinting, Finite Mass Accounting Ledger & Seed Launch (R42-R43, E20, E32, A27)
// Zero circular imports: depends ONLY on catalog.js and sim/state.js.

import { GAME } from '../../catalog.js';
import { OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION } from '../state.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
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
    const revBonus = Math.max(0, Math.min(0.25, (this.mods?.revBonus || 0) * 0.25));
    const aberrRisk = Math.max(0, Math.min(0.25, (this.mods?.aberrRisk || 0) * 0.35));

    const revCut = 0.22 + revBonus;
    const insCut = revCut + 0.36;
    const anomCut = insCut + Math.max(0.10, 0.24 - aberrRisk * 0.5);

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

    const totalBudgetWithStarLift = l.totalSystemMassBudget + l.starLiftedMass;
    const surfaceExtractedMass = l.surfaceExtractedMass || 0;
    const totalAccountedMass =
      remainingAccessibleMass +
      inTransitMass +
      l.dysonInvestedMass +
      l.terrestrialWarBurnedMass +
      l.kineticRodBurnedMass +
      l.corsairRaidedMass +
      (l.overrideMassBurned || 0) +
      surfaceExtractedMass;

    return {
      totalSystemMassBudget: l.totalSystemMassBudget,
      starLiftedMass: l.starLiftedMass,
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

  _tickSpaceDyson(dt) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.dyson) return;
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

    // Advance active Dyson Lattice blueprint trial
    if (dys.activeTrial) {
      dys.activeTrial.progress += dt / Math.max(0.1, dys.activeTrial.duration);
      if (dys.activeTrial.progress >= 1.0) {
        this._resolveDysonTrial(dys.activeTrial);
      }
    }

    this.getDysonScoreSummary();
  }
};
