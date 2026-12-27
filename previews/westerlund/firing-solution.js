// Pure, deterministic rules for the Firing Solution timing window, Yomi tracking,
// size asymmetry, swarm attention splitting, fighter screening, and emergency evasive maneuvers.
// No drawing, no three.js, no Math.random, no Date.

const TAU = Math.PI * 2;
const EPS = 1e-9;

export const DEFAULTS = {
  // Yomi dynamics
  yomiBaseRate: 0.085,          // base Yomi gained per second of steady predictable flight
  yomiMinGrowth: 0.008,         // minimum growth floor so fights still progress slowly
  yomiMaxDecayRate: 0.24,       // max Yomi bleed/s under extreme erratic maneuvers
  tacticChangeBleed: 0.22,      // immediate fraction of accumulated Yomi lost on tactic change
  tacticGraceSec: 4.5,          // seconds after tactic change where Yomi growth is suppressed
  tacticRepeatBonus: 0.28,      // growth multiplier per repeated cycle of the same tactic
  jerkThreshold: 2.0,           // m/s^3 change in accel that counts as erratic maneuver
  turnThreshold: 0.25,          // rad/s heading change rate that reduces predictability
  predictabilitySmooth: 1.8,    // smoothing rate toward instantaneous predictability

  // Size / agility asymmetry (observer vs target mass)
  sizeExp: 0.34,                // exponent on (targetTonnes / observerTonnes)
  sizeFactorMin: 0.28,          // floor for huge observer reading tiny fighter
  sizeFactorMax: 2.4,           // cap for tiny fighter reading huge capital
  smallJinkBleedScale: 0.55,    // smaller targets bleed enemy Yomi faster when maneuvering

  // Captain skill
  captainReadBonus: 0.14,       // per skill point (0..5) observer Yomi build boost
  captainResistBonus: 0.12,     // per skill point (0..5) target Yomi growth reduction
  captainBleedBonus: 0.08,      // per skill point (0..5) extra Yomi bled on tactic change
  captainWindowBonus: 0.05,     // per skill point (0..5) wider Firing Solution gate

  // Swarm attention splitting & fighter screening
  swarmSplitExp: 0.62,          // attacker count N divides observer Yomi growth by N^exp
  screenBoostPerFighter: 0.16,  // Yomi growth boost on enemy attackers per active screening fighter
  screenBoostMax: 0.85,         // cap on friendly screen Yomi bonus
  screenThreatCut: 0.12,        // reduction in incoming enemy Yomi on screened capital per fighter
  screenThreatCutMax: 0.45,     // cap on incoming Yomi reduction

  // Firing Solution timing window (compatible with gate.js mental model)
  windowPassSec: 2.5,           // seconds for one sweep around the Firing Solution ring
  windowPasses: 3,              // number of passes per firing window
  windowLeadSec: 1.1,           // lead time before first ideal alignment
  windowBaseHalf: 0.36,         // base half-width in radians
  windowNarrowPerPass: 0.13,    // fractional narrowing each pass
  windowYomiWiden: 0.45,        // extra half-width at Yomi = 1
  windowYomiHitBonus: 0.35,     // max hit probability bonus at Yomi = 1
  windowYomiPenBonus: 0.42,     // max armor penetration bonus from projected-path precision
  leadPathSamples: 8,           // number of projected path points exported for HUD/UI
  leadMaxTimeSec: 18,           // max intercept lead time clamp (s)
  yomiRingOuterRadius: 1.55,    // normalized Yomi ring radius at Yomi = 0
  yomiRingInnerRadius: 1.0,     // normalized Yomi ring radius at Yomi = 1 (tight against ring)

  // Emergency evasive maneuvers
  evasiveYomiThreshold: 0.72,   // max incoming enemy Yomi required ("close to or at full strength")
  evasiveYomiSlash: 0.68,       // fraction of enemy Yomi immediately wiped by emergency evade
  evasiveGraceSec: 5.5,         // unpredictable post-evade window slowing enemy Yomi rebuild
  evasiveBaseImpulse: 28,       // base m/s^2 emergency acceleration impulse scale
  evasiveDurationSec: 2.2,      // duration of emergency burst
  evasiveBaseSafeUses: 1,       // multi-crew ships safely survive 1 use before care is needed
  evasiveFighterSafeUses: 2,    // single-crew cushioned fighters tolerate more repeat uses
  evasiveFighterAccelMul: 1.9,  // cushioned single-crew fighter G-multiplier
  evasiveStrainPerUse: 0.32,    // base structural strain added per use
  evasiveTraumaPerUse: 0.28,    // base crew G-trauma added per use (reduced by seatCushion)
  evasiveRepeatHullDmg: 0.22,   // base hull damage fraction on un-cared repeat use
  evasiveRepeatFatalBase: 0.34, // base fatal roll probability on 2nd un-cared use (escalates rapidly)
  evasiveCushionMax: 0.85,      // max trauma/fatality mitigation from single-crew seat cushion
};

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const wrapAngle = (a) => a - TAU * Math.round(a / TAU);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const copyV3 = (v, fb = [0, 0, 0]) => (Array.isArray(v) && v.length >= 3
  ? [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0]
  : [fb[0], fb[1], fb[2]]);

function unit3(v, fb = [1, 0, 0]) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > EPS ? [v[0] / l, v[1] / l, v[2] / l] : [fb[0], fb[1], fb[2]];
}

function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

// Cross-engine deterministic PRNG returning [0, 1).
function makeRng(seed) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(a, b) {
  let x = (Math.floor(a) | 0) ^ (Math.imul(Math.floor(b) | 0, 0x9e3779b1) | 0);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function normShip(s) {
  if (!isObj(s) || !s.id) throw new Error('firing-solution: each ship requires an id.');
  const cls = Number.isFinite(s.cls) ? s.cls : 1;
  const tonnes = Number.isFinite(s.tonnes) && s.tonnes > 0
    ? s.tonnes
    : (cls === 0 ? 180 : cls === 1 ? 3500 : cls === 2 ? 28000 : 120000);
  const crewCount = Number.isFinite(s.crewCount) && s.crewCount >= 0 ? Math.floor(s.crewCount) : (cls === 0 ? 1 : 20);
  const singleCrew = crewCount === 1;
  const seatCushion = Number.isFinite(s.seatCushion)
    ? clamp(s.seatCushion, 0, DEFAULTS.evasiveCushionMax)
    : (singleCrew ? 0.65 : cls === 0 ? 0.35 : 0);
  const isFighter = s.isFighter != null ? !!s.isFighter : (cls === 0 && tonnes <= 600);
  return {
    id: String(s.id),
    side: s.side ?? 0,
    cls,
    tonnes,
    isFighter,
    role: s.role || (isFighter ? 'fighter' : cls >= 3 ? 'capital' : 'line'),
    p: copyV3(s.p),
    v: copyV3(s.v),
    a: copyV3(s.a),
    n: unit3(copyV3(s.n, [1, 0, 0])),
    up: unit3(copyV3(s.up, [0, 1, 0]), [0, 1, 0]),
    maxAccel: Number.isFinite(s.maxAccel) && s.maxAccel > 0 ? s.maxAccel : (isFighter ? 70 : cls === 0 ? 45 : cls === 1 ? 26 : 14),
    maxTurn: Number.isFinite(s.maxTurn) && s.maxTurn > 0 ? s.maxTurn : (isFighter ? 2.8 : cls === 0 ? 1.8 : cls === 1 ? 0.9 : 0.35),
    crewCount,
    singleCrew,
    seatCushion,
    captainSkill: clamp(Number.isFinite(s.captainSkill) ? s.captainSkill : 1, 0, 5),
    tactic: typeof s.tactic === 'string' && s.tactic ? s.tactic : 'approach',
    tacticCycles: Number.isFinite(s.tacticCycles) && s.tacticCycles >= 0 ? Math.floor(s.tacticCycles) : 0,
    graceTimer: Number.isFinite(s.graceTimer) && s.graceTimer > 0 ? s.graceTimer : 0,
    predictability: clamp(Number.isFinite(s.predictability) ? s.predictability : 0.55, 0, 1),
    hull: clamp(Number.isFinite(s.hull) ? s.hull : 1, 0, 1),
    driveOk: s.driveOk !== false,
    alive: s.alive !== false && (s.hull ?? 1) > 0,
    screeningFor: s.screeningFor ?? null,
    // Emergency evasive care state
    evasiveUses: Number.isFinite(s.evasiveUses) && s.evasiveUses >= 0 ? Math.floor(s.evasiveUses) : 0,
    evasiveCooldown: Number.isFinite(s.evasiveCooldown) && s.evasiveCooldown > 0 ? s.evasiveCooldown : 0,
    evasiveGrace: Number.isFinite(s.evasiveGrace) && s.evasiveGrace > 0 ? s.evasiveGrace : 0,
    structuralStrain: clamp(Number.isFinite(s.structuralStrain) ? s.structuralStrain : 0, 0, 2),
    crewTrauma: clamp(Number.isFinite(s.crewTrauma) ? s.crewTrauma : 0, 0, 2),
    needsRepair: !!s.needsRepair,
    needsMedical: !!s.needsMedical,
    crewDead: !!s.crewDead,
    lastEvasiveAccel: Number.isFinite(s.lastEvasiveAccel) ? s.lastEvasiveAccel : 0,
    lastEvasiveDir: s.lastEvasiveDir ? unit3(copyV3(s.lastEvasiveDir)) : null,
  };
}

export function sizeFactor(observer, target, cfg = DEFAULTS) {
  const obsT = Math.max(10, observer?.tonnes || 1000);
  const tgtT = Math.max(10, target?.tonnes || 1000);
  return clamp((tgtT / obsT) ** cfg.sizeExp, cfg.sizeFactorMin, cfg.sizeFactorMax);
}

export function createTracker(ships, opts = {}) {
  const cfg = { ...DEFAULTS, ...(isObj(opts.settings) ? opts.settings : {}) };
  const seed = Number.isFinite(opts.seed) ? Math.floor(opts.seed) : 1;
  const list = (Array.isArray(ships) ? ships : []).map(normShip);
  const byId = {};
  const yomi = {};
  const engaged = {};
  for (const s of list) {
    if (byId[s.id]) throw new Error(`firing-solution: duplicate ship id ${s.id}.`);
    byId[s.id] = s;
    yomi[s.id] = {};
    engaged[s.id] = [];
  }
  return {
    v: 1,
    seed,
    t: 0,
    evadeCount: 0,
    cfg,
    ships: byId,
    order: list.map((s) => s.id),
    yomi,
    engaged,
  };
}

export function getYomi(state, observerId, targetId) {
  return state?.yomi?.[observerId]?.[targetId] ?? 0;
}

export function maxIncomingYomi(state, targetId) {
  let maxY = 0;
  let byId = null;
  for (const obsId of state.order) {
    if (obsId === targetId) continue;
    const obs = state.ships[obsId];
    const tgt = state.ships[targetId];
    if (!obs?.alive || !tgt || obs.side === tgt.side) continue;
    const y = state.yomi[obsId]?.[targetId] ?? 0;
    if (y > maxY) {
      maxY = y;
      byId = obsId;
    }
  }
  return { yomi: maxY, by: byId };
}

export function yomiRingMetrics(yomi, threatYomi, evasiveReady, cfg = DEFAULTS) {
  const y = clamp(Number.isFinite(yomi) ? yomi : 0, 0, 1);
  const ty = clamp(Number.isFinite(threatYomi) ? threatYomi : 0, 0, 1);
  const span = cfg.yomiRingOuterRadius - cfg.yomiRingInnerRadius;
  return {
    yomi: y,
    radius: cfg.yomiRingOuterRadius - span * y,
    tightness: y,
    threatYomi: ty,
    threatRadius: cfg.yomiRingOuterRadius - span * ty,
    threatTightness: ty,
    evasiveReady: !!evasiveReady,
  };
}

// Compute 3D intercept lead point and projected target path factoring in Yomi accuracy.
export function projectTarget(shooter, target, projSpeed = 8000, yomi = 0, cfg = DEFAULTS) {
  const sp = copyV3(shooter?.p);
  const sv = copyV3(shooter?.v);
  const tp = copyV3(target?.p);
  const tv = copyV3(target?.v);
  const ta = copyV3(target?.a);
  const y = clamp(Number.isFinite(yomi) ? yomi : 0, 0, 1);
  const speed = Math.max(50, Number.isFinite(projSpeed) ? projSpeed : 8000);

  const rx = tp[0] - sp[0], ry = tp[1] - sp[1], rz = tp[2] - sp[2];
  const dist0 = Math.hypot(rx, ry, rz);
  // Higher Yomi predicts acceleration curvature accurately; low Yomi assumes mostly linear drift.
  const accelBlend = 0.15 + 0.85 * y;
  let tFlight = clamp(dist0 / speed, 0, cfg.leadMaxTimeSec);
  for (let i = 0; i < 4; i++) {
    const px = tp[0] + tv[0] * tFlight + 0.5 * ta[0] * accelBlend * tFlight * tFlight;
    const py = tp[1] + tv[1] * tFlight + 0.5 * ta[1] * accelBlend * tFlight * tFlight;
    const pz = tp[2] + tv[2] * tFlight + 0.5 * ta[2] * accelBlend * tFlight * tFlight;
    const d = Math.hypot(px - sp[0], py - sp[1], pz - sp[2]);
    tFlight = clamp(d / speed, 0, cfg.leadMaxTimeSec);
  }

  const trueLead = [
    tp[0] + tv[0] * tFlight + 0.5 * ta[0] * tFlight * tFlight,
    tp[1] + tv[1] * tFlight + 0.5 * ta[1] * tFlight * tFlight,
    tp[2] + tv[2] * tFlight + 0.5 * ta[2] * tFlight * tFlight,
  ];
  const projectedLead = [
    tp[0] + tv[0] * tFlight + 0.5 * ta[0] * accelBlend * tFlight * tFlight,
    tp[1] + tv[1] * tFlight + 0.5 * ta[1] * accelBlend * tFlight * tFlight,
    tp[2] + tv[2] * tFlight + 0.5 * ta[2] * accelBlend * tFlight * tFlight,
  ];
  const leadError = Math.hypot(
    trueLead[0] - projectedLead[0],
    trueLead[1] - projectedLead[1],
    trueLead[2] - projectedLead[2]
  );

  // Relative velocity compensation term for angular lead display.
  const relSpeed = Math.hypot(tv[0] - sv[0], tv[1] - sv[1], tv[2] - sv[2]);
  const nSamples = Math.max(2, cfg.leadPathSamples | 0);
  const projectedPath = [];
  for (let i = 0; i <= nSamples; i++) {
    const dt = (tFlight * i) / nSamples;
    projectedPath.push([
      tp[0] + tv[0] * dt + 0.5 * ta[0] * accelBlend * dt * dt,
      tp[1] + tv[1] * dt + 0.5 * ta[1] * accelBlend * dt * dt,
      tp[2] + tv[2] * dt + 0.5 * ta[2] * accelBlend * dt * dt,
    ]);
  }

  const aimDir = unit3([
    projectedLead[0] - sp[0],
    projectedLead[1] - sp[1],
    projectedLead[2] - sp[2],
  ]);

  return {
    tFlight,
    dist: dist0,
    relSpeed,
    accelBlend,
    leadError,
    aimDir,
    projectedLead,
    trueLead,
    projectedPath,
  };
}

// Advance kinematic predictability, tactic-change bleeds, swarm splitting, screening, and pairwise Yomi.
export function stepYomi(state, dt, updates = {}) {
  const stepDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
  if (stepDt <= EPS) return state;
  const cfg = state.cfg;
  state.t += stepDt;

  // 1. Apply per-ship updates (kinematics, tactic switches, screening, alive state).
  const tacticChanged = {};
  for (const id of state.order) {
    const s = state.ships[id];
    const u = isObj(updates[id]) ? updates[id] : null;
    if (s.graceTimer > 0) s.graceTimer = Math.max(0, s.graceTimer - stepDt);
    if (s.evasiveCooldown > 0) s.evasiveCooldown = Math.max(0, s.evasiveCooldown - stepDt);
    if (s.evasiveGrace > 0) s.evasiveGrace = Math.max(0, s.evasiveGrace - stepDt);
    if (!s.alive) continue;

    let jerk = 0;
    let turnRate = 0;
    if (u) {
      if (u.alive === false) { s.alive = false; continue; }
      if (Array.isArray(u.p)) s.p = copyV3(u.p, s.p);
      if (Array.isArray(u.v)) s.v = copyV3(u.v, s.v);
      if (Array.isArray(u.a)) {
        const na = copyV3(u.a, s.a);
        jerk = Math.hypot(na[0] - s.a[0], na[1] - s.a[1], na[2] - s.a[2]) / stepDt;
        s.a = na;
      }
      if (Array.isArray(u.n)) {
        const nn = unit3(copyV3(u.n, s.n), s.n);
        const c = clamp(dot3(s.n, nn), -1, 1);
        turnRate = Math.acos(c) / stepDt;
        s.n = nn;
      }
      if (Array.isArray(u.up)) s.up = unit3(copyV3(u.up, s.up), s.up);
      if (Number.isFinite(u.hull)) {
        s.hull = clamp(u.hull, 0, 1);
        if (s.hull <= 0) s.alive = false;
      }
      if (u.driveOk !== undefined) s.driveOk = !!u.driveOk;
      if (u.screeningFor !== undefined) s.screeningFor = u.screeningFor;
      if (typeof u.tactic === 'string' && u.tactic) {
        if (u.tactic !== s.tactic) {
          s.tactic = u.tactic;
          s.tacticCycles = 0;
          s.graceTimer = cfg.tacticGraceSec * (1 + s.captainSkill * 0.14);
          tacticChanged[id] = true;
        } else {
          s.tacticCycles = Math.min(20, s.tacticCycles + (u.newCycle ? 1 : 0));
        }
      }
      if (Array.isArray(u.targets)) {
        state.engaged[id] = u.targets.filter((tid) => state.ships[tid]?.alive && state.ships[tid].side !== s.side);
      }
    }

    const jerkPen = clamp(jerk / Math.max(0.1, cfg.jerkThreshold), 0, 1.5);
    const turnPen = clamp(turnRate / Math.max(0.05, cfg.turnThreshold), 0, 1.5);
    const targetPred = clamp(1 - 0.55 * jerkPen - 0.45 * turnPen, 0.05, 1);
    const alpha = 1 - Math.exp(-cfg.predictabilitySmooth * stepDt);
    s.predictability = clamp(s.predictability + (targetPred - s.predictability) * alpha, 0, 1);

    // Bleed all observers' Yomi on this target when it switches tactics.
    if (tacticChanged[id]) {
      const bleedBase = clamp(cfg.tacticChangeBleed + s.captainSkill * cfg.captainBleedBonus, 0.05, 0.85);
      for (const obsId of state.order) {
        if (obsId === id) continue;
        const obs = state.ships[obsId];
        if (!obs || obs.side === s.side) continue;
        const cur = state.yomi[obsId][id] ?? 0;
        if (cur <= 0) continue;
        // Smaller targets bleed enemy Yomi faster when shifting tactics.
        const agileScale = s.tonnes < obs.tonnes
          ? 1 + cfg.smallJinkBleedScale * clamp(Math.log10(obs.tonnes / s.tonnes) * 0.45, 0, 1)
          : 1;
        state.yomi[obsId][id] = clamp(cur * (1 - clamp(bleedBase * agileScale, 0, 0.92)), 0, 1);
      }
    }
  }

  // 2. Count active friendly screening fighters per protected ship.
  const screenCount = {};
  for (const id of state.order) {
    const s = state.ships[id];
    if (!s.alive || !s.screeningFor) continue;
    const prot = state.ships[s.screeningFor];
    if (!prot?.alive || prot.side !== s.side) continue;
    screenCount[prot.id] = (screenCount[prot.id] || 0) + (s.isFighter ? 1 : 0.6);
  }

  // 3. Determine active hostile attacker count per observer (swarm attention split).
  const attackersOn = {};
  for (const obsId of state.order) {
    const obs = state.ships[obsId];
    if (!obs.alive) continue;
    let count = 0;
    const explicit = state.engaged[obsId];
    if (explicit && explicit.length) {
      count = explicit.filter((tid) => state.ships[tid]?.alive && state.ships[tid].side !== obs.side).length;
    } else {
      for (const tgtId of state.order) {
        const tgt = state.ships[tgtId];
        if (tgt.alive && tgt.side !== obs.side) count++;
      }
    }
    attackersOn[obsId] = Math.max(1, count);
  }

  // 4. Update pairwise Yomi for all living hostile pairs.
  for (const obsId of state.order) {
    const obs = state.ships[obsId];
    if (!obs.alive) continue;
    const obsScreeners = screenCount[obsId] || 0;
    const readMul = 1 + obs.captainSkill * cfg.captainReadBonus;
    const splitMul = 1 / (attackersOn[obsId] ** cfg.swarmSplitExp);
    const screenBoost = 1 + Math.min(cfg.screenBoostMax, obsScreeners * cfg.screenBoostPerFighter);

    for (const tgtId of state.order) {
      const tgt = state.ships[tgtId];
      if (obsId === tgtId || !tgt.alive || obs.side === tgt.side) continue;
      const prev = state.yomi[obsId][tgtId] ?? 0;

      // Check if an active friendly fighter screen of the observer is forcing this target to evade.
      const tgtScreeners = screenCount[tgtId] || 0;
      const tgtScreenCut = 1 - Math.min(cfg.screenThreatCutMax, tgtScreeners * cfg.screenThreatCut);
      const sf = sizeFactor(obs, tgt, cfg);
      const resistMul = 1 / (1 + tgt.captainSkill * cfg.captainResistBonus);
      const repeatMul = 1 + Math.min(1.1, tgt.tacticCycles * cfg.tacticRepeatBonus);
      const suppressed = tgt.graceTimer > 0 || tgt.evasiveGrace > 0;

      if (suppressed) {
        const decay = (tgt.evasiveGrace > 0 ? cfg.yomiMaxDecayRate * 0.65 : cfg.yomiMaxDecayRate * 0.25)
          * (1 + (1 - tgt.predictability) * 0.4);
        state.yomi[obsId][tgtId] = clamp(prev - decay * stepDt, 0, 1);
      } else {
        const rawRate = cfg.yomiBaseRate * tgt.predictability * repeatMul * sf * readMul * resistMul * splitMul * screenBoost * tgtScreenCut;
        // Diminishing returns as Yomi approaches 1.0, plus gentle bleed on erratic targets.
        if (tgt.predictability < 0.28) {
          const bleed = cfg.yomiMaxDecayRate * (0.28 - tgt.predictability) * 1.4;
          state.yomi[obsId][tgtId] = clamp(prev - bleed * stepDt, 0, 1);
        } else {
          const gain = Math.max(cfg.yomiMinGrowth * sf * resistMul * splitMul, rawRate) * (1 - prev * 0.55);
          state.yomi[obsId][tgtId] = clamp(prev + gain * stepDt, 0, 1);
        }
      }
    }
  }

  return state;
}

export function canEmergencyEvade(state, shipId) {
  const s = state?.ships?.[shipId];
  if (!s) return { ok: false, reason: 'Unknown ship.' };
  if (!s.alive) return { ok: false, reason: 'Ship is destroyed.' };
  if (s.crewDead) return { ok: false, reason: 'Crew is incapacitated.' };
  if (!s.driveOk) return { ok: false, reason: 'Drive is offline.' };
  if (s.evasiveCooldown > 0) return { ok: false, reason: 'Emergency thrusters are cooling.' };
  const inc = maxIncomingYomi(state, shipId);
  if (inc.yomi < state.cfg.evasiveYomiThreshold) {
    return { ok: false, reason: `Incoming Yomi (${inc.yomi.toFixed(2)}) is below threshold (${state.cfg.evasiveYomiThreshold}).`, threatYomi: inc.yomi };
  }
  const safeUses = s.singleCrew ? state.cfg.evasiveFighterSafeUses : state.cfg.evasiveBaseSafeUses;
  const hazardous = s.evasiveUses >= safeUses && (s.needsRepair || s.needsMedical);
  return { ok: true, threatYomi: inc.yomi, threatBy: inc.by, hazardous, evasiveUses: s.evasiveUses, safeUses };
}

export function triggerEmergencyEvade(state, shipId, opts = {}) {
  const check = canEmergencyEvade(state, shipId);
  if (!check.ok) return { ok: false, reason: check.reason };
  const cfg = state.cfg;
  const s = state.ships[shipId];
  const threat = check.threatBy ? state.ships[check.threatBy] : null;
  state.evadeCount++;
  const roll = hashSeed(state.seed + state.evadeCount * 97, Math.floor(state.t * 100) + (opts.salt || 0));

  // Compute evasive acceleration vector perpendicular to enemy line of fire.
  const los = threat
    ? unit3([s.p[0] - threat.p[0], s.p[1] - threat.p[1], s.p[2] - threat.p[2]], s.n)
    : unit3(s.n);
  let lateral = cross3(los, s.up);
  if (Math.hypot(lateral[0], lateral[1], lateral[2]) < 0.05) {
    lateral = cross3(los, [0, 0, 1]);
  }
  lateral = unit3(lateral);
  const sign = (roll < 0.5 ? -1 : 1);
  const evadeDir = unit3([lateral[0] * sign, lateral[1] * sign + (opts.biasUp || 0) * 0.35, lateral[2] * sign]);

  const cushionMit = 1 - s.seatCushion;
  const accelMul = s.singleCrew ? cfg.evasiveFighterAccelMul : (s.isFighter ? 1.45 : 1.0);
  const impulseAccel = Math.max(s.maxAccel * 1.6, cfg.evasiveBaseImpulse) * accelMul;
  const deltaV = impulseAccel * cfg.evasiveDurationSec * 0.5;

  // Apply kinematic kick.
  s.a = [evadeDir[0] * impulseAccel, evadeDir[1] * impulseAccel, evadeDir[2] * impulseAccel];
  s.v = [s.v[0] + evadeDir[0] * deltaV, s.v[1] + evadeDir[1] * deltaV, s.v[2] + evadeDir[2] * deltaV];
  s.p = [s.p[0] + evadeDir[0] * deltaV * 0.25, s.p[1] + evadeDir[1] * deltaV * 0.25, s.p[2] + evadeDir[2] * deltaV * 0.25];
  s.lastEvasiveAccel = impulseAccel;
  s.lastEvasiveDir = evadeDir;
  s.tactic = 'evade';
  s.tacticCycles = 0;
  s.evasiveGrace = cfg.evasiveGraceSec * (s.isFighter ? 1.2 : 1.0);
  s.evasiveCooldown = cfg.evasiveDurationSec * (s.isFighter ? 1.1 : 1.8);
  s.predictability = 0.08;

  // Slash incoming enemy Yomi across all hostile observers.
  for (const obsId of state.order) {
    const obs = state.ships[obsId];
    if (obsId === shipId || !obs || obs.side === s.side) continue;
    const prev = state.yomi[obsId][shipId] ?? 0;
    state.yomi[obsId][shipId] = clamp(prev * (1 - cfg.evasiveYomiSlash), 0, 1);
  }

  // Track stress, medical need, and fatal risk on repeated use without repairs + medical attention.
  s.evasiveUses++;
  const safeUses = s.singleCrew ? cfg.evasiveFighterSafeUses : cfg.evasiveBaseSafeUses;
  const overUses = Math.max(0, s.evasiveUses - safeUses);
  const strainAdd = cfg.evasiveStrainPerUse * (1 + overUses * 0.55) * (s.isFighter ? 0.72 : 1.0);
  const traumaAdd = cfg.evasiveTraumaPerUse * (1 + overUses * 0.75) * cushionMit;
  s.structuralStrain = clamp(s.structuralStrain + strainAdd, 0, 2);
  s.crewTrauma = clamp(s.crewTrauma + traumaAdd, 0, 2);

  let hullDamage = 0;
  let fatal = false;
  let fatalCause = null;
  if (overUses > 0 && (s.needsRepair || s.needsMedical)) {
    hullDamage = clamp(cfg.evasiveRepeatHullDmg * overUses * (s.isFighter ? 0.6 : 1.0), 0, 0.95);
    s.hull = clamp(s.hull - hullDamage, 0, 1);
    const fatalProb = clamp(
      (cfg.evasiveRepeatFatalBase + (overUses - 1) * 0.28) * (s.singleCrew ? (1 - s.seatCushion * 0.65) : 1.0)
        + Math.max(0, s.crewTrauma - 0.65) * 0.35,
      0.04,
      0.98
    );
    const fatalRoll = hashSeed(state.seed + state.evadeCount * 313, 17 + overUses * 53);
    if (s.hull <= 0) {
      s.alive = false;
      fatal = true;
      fatalCause = 'structural';
    } else if (fatalRoll < fatalProb) {
      fatal = true;
      fatalCause = s.crewTrauma >= s.structuralStrain ? 'crew-g-force' : 'structural';
      if (fatalCause === 'crew-g-force') {
        s.crewDead = true;
        s.alive = false;
      } else {
        s.hull = 0;
        s.alive = false;
      }
    }
  }

  s.needsRepair = true;
  s.needsMedical = true;

  return {
    ok: true,
    evadeDir,
    impulseAccel,
    deltaV,
    evasiveUses: s.evasiveUses,
    safeUses,
    hazardous: overUses > 0,
    hullDamage,
    structuralStrain: s.structuralStrain,
    crewTrauma: s.crewTrauma,
    fatal,
    fatalCause,
  };
}

// Clear repair/medical flags after emergency evasives. Safe counter resets only once BOTH are attended.
export function applyCare(state, shipId, { repaired = false, medical = false } = {}) {
  const s = state?.ships?.[shipId];
  if (!s) return { ok: false, reason: 'Unknown ship.' };
  if (s.crewDead) return { ok: false, reason: 'Crew did not survive.' };
  if (repaired) {
    s.needsRepair = false;
    s.structuralStrain = Math.max(0, s.structuralStrain - 0.85);
    s.driveOk = true;
  }
  if (medical) {
    s.needsMedical = false;
    s.crewTrauma = Math.max(0, s.crewTrauma - 0.85);
  }
  if (!s.needsRepair && !s.needsMedical) {
    s.evasiveUses = 0;
    s.structuralStrain = 0;
    s.crewTrauma = 0;
  }
  return {
    ok: true,
    evasiveUses: s.evasiveUses,
    needsRepair: s.needsRepair,
    needsMedical: s.needsMedical,
    structuralStrain: s.structuralStrain,
    crewTrauma: s.crewTrauma,
  };
}

// Open a Firing Solution timing window for shooter -> target with Yomi ring + projected path metadata.
export function openFiringSolution(state, shooterId, targetId, weapons = [], opts = {}) {
  const shooter = state?.ships?.[shooterId];
  const target = state?.ships?.[targetId];
  if (!shooter?.alive || !target?.alive) return { ok: false, reason: 'Shooter or target is unavailable.' };
  const cfg = state.cfg;
  const list = Array.isArray(weapons) && weapons.length
    ? weapons.map((w, i) => ({
      id: w.id || `w${i}`,
      harm: Number.isFinite(w.harm) && w.harm > 0 ? w.harm : 1,
      speed: Number.isFinite(w.speed) && w.speed > 0 ? w.speed : 8000,
    }))
    : [{ id: 'main', harm: 1, speed: 8000 }];

  const yomi = getYomi(state, shooterId, targetId);
  const inc = maxIncomingYomi(state, shooterId);
  const evCheck = canEmergencyEvade(state, shooterId);
  const leadSpeed = list[0].speed;
  const lead = projectTarget(shooter, target, leadSpeed, yomi, cfg);

  const winSeed = (Math.floor(opts.seed ?? state.seed) ^ Math.floor(state.t * 1000) ^ (shooterId.length * 131 + targetId.length * 37)) >>> 0;
  const rng = makeRng(winSeed);
  const w0 = TAU / cfg.windowPassSec;
  const baseHalf = Number.isFinite(opts.half) && opts.half > 0 ? opts.half : cfg.windowBaseHalf;
  const wide = baseHalf * 0.58 * w0 * (1 + yomi * cfg.windowYomiWiden) * (1 + shooter.captainSkill * cfg.captainWindowBonus)
    * (1 - target.captainSkill * 0.04);
  const n = list.length;
  const spread = Math.max(0.22, (2 * wide + 0.38) / TAU);
  const offsets = Array.from({ length: n }, (_, i) => (
    n < 2 ? 0 : (i / (n - 1) - 0.5) * spread + (i && i < n - 1 ? (rng() - 0.5) * spread * 0.4 / n : 0)
  ));
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  const speed = offsets.map((q) => w0 * (1 + q));
  const bestPass = rng() < 0.25 ? 0 : rng() < 0.65 ? 1 : 2;
  const best = cfg.windowLeadSec + cfg.windowPassSec * bestPass;
  const end = cfg.windowLeadSec + cfg.windowPassSec * (cfg.windowPasses - 1) + cfg.windowPassSec * 0.5;
  const yomiRing = {
    ...yomiRingMetrics(yomi, inc.yomi, evCheck.ok, cfg),
    projectedLead: lead.projectedLead,
    projectedPath: lead.projectedPath,
    leadError: lead.leadError,
    tFlight: lead.tFlight,
  };

  return {
    ok: true,
    shooterId,
    targetId,
    yomi,
    weapons: list,
    n,
    wide,
    speed,
    bestPass,
    idealT: best,
    end,
    lead,
    yomiRing,
    cfg: {
      windowLeadSec: cfg.windowLeadSec,
      windowPassSec: cfg.windowPassSec,
      windowPasses: cfg.windowPasses,
      windowNarrowPerPass: cfg.windowNarrowPerPass,
      windowYomiHitBonus: cfg.windowYomiHitBonus,
      windowYomiPenBonus: cfg.windowYomiPenBonus,
    },
  };
}

export function windowWidthAt(win, T) {
  const c = win.cfg;
  const x = (T - c.windowLeadSec) / c.windowPassSec + 0.5;
  const i = clamp(Math.floor(x), 0, c.windowPasses - 1);
  const k = clamp((x - i) / 0.2, 0, 1);
  return win.wide * (1 - c.windowNarrowPerPass * (i ? i - 1 + k : 0));
}

// Evaluate a player left-click at second T inside an open Firing Solution window.
export function evaluateSolution(win, T) {
  if (!win?.ok) return { ok: false, reason: 'Invalid Firing Solution window.' };
  const t = Number.isFinite(T) ? T : win.end;
  const w = Math.max(1e-6, windowWidthAt(win, t));
  const aligned = new Array(win.n);
  let totalHarm = 0;
  let gotHarm = 0;
  let hitCount = 0;
  for (let i = 0; i < win.n; i++) {
    const off = wrapAngle(win.speed[i] * (t - win.idealT));
    const q = Math.abs(off) / w;
    const share = q > 1 ? 0 : 1 - 0.24 * q * q;
    aligned[i] = share;
    if (share > 0) hitCount++;
    totalHarm += win.weapons[i].harm;
    gotHarm += share * win.weapons[i].harm;
  }
  const share = gotHarm / (totalHarm || 1);
  const perfect = hitCount === win.n && win.n > 1;
  const y = win.yomi;
  const hitBonus = share * y * win.cfg.windowYomiHitBonus;
  const armorPenBonus = share * y * win.cfg.windowYomiPenBonus * (perfect ? 1.15 : 1.0);
  return {
    ok: true,
    T: t,
    aligned,
    hitCount,
    share,
    perfect,
    yomi: y,
    hitBonus,
    armorPenBonus,
    idealT: win.idealT,
    errorSec: Math.abs(t - win.idealT),
  };
}

export function saveState(state) {
  return JSON.stringify(state);
}

export function loadState(json) {
  let data;
  try {
    data = typeof json === 'string' ? JSON.parse(json) : JSON.parse(JSON.stringify(json));
  } catch (err) {
    return { ok: false, reason: `Invalid firing-solution save JSON: ${err?.message || String(err)}` };
  }
  if (!isObj(data) || data.v !== 1 || !isObj(data.ships) || !Array.isArray(data.order) || !isObj(data.yomi)) {
    return { ok: false, reason: 'Invalid firing-solution save structure.' };
  }
  return { ok: true, state: data };
}
