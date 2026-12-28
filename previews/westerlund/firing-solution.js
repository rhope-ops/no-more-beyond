// Pure, deterministic naval rules for the Firing Solution timing window, Track Lock
// (mapped directly to gate.js read 0..3), physics-based tracking difficulty,
// fire-control saturation, fighter screening, and deterministic Cradle / Emergency Evasive maneuvers.
// No drawing, no three.js, no Math.random, no Date.

const TAU = Math.PI * 2;
const EPS = 1e-9;

export const SOLUTION_LABELS = Object.freeze({
  meterName: 'Firing Solution',
  lockedText: 'SOLUTION FOUND',
  acquiringText: 'Firing Solution',
  evadeText: 'EVADE ADVISED',
});

export const DEFAULTS = {
  // Track Lock dynamics (maps 0..1 -> gate.js read 0..3)
  trackBaseRate: 0.11,          // base Track Lock gained per second under ideal tracking conditions
  trackMinGrowth: 0.004,        // minimum growth floor when ship is actively tracked and not evading
  trackMaxDecayRate: 0.28,      // max Track Lock bleed/s under hard maneuvers or grace
  tacticChangeBleed: 0.16,      // immediate fraction of Track Lock shed on tactic shift
  tacticBleedCooldownSec: 2.0,  // minimum interval between tactic-change bleeds
  tacticGraceSec: 3.5,          // base grace period after tactic switch
  tacticGraceRepeatDecay: 0.55, // grace multiplier per recent repeated switch inside tacticMemorySec
  tacticMemorySec: 12.0,        // window over which rapid A/B/A/B toggling diminishes grace
  tacticRepeatBonus: 0.24,      // growth bonus per repeated cycle of the same predictable pattern

  // dt-independent maneuver energy accumulation & hold
  maneuverSubstepMaxSec: 0.1,   // max internal substep to keep integration consistent across dt
  accelEnergyThresh: 14.0,      // accumulated |da| (m/s^2) causing hard-jink bleed & hold
  turnEnergyThresh: 0.65,       // accumulated heading angle (rad) causing hard-turn bleed & hold
  maneuverEnergyDecay: 1.15,    // maneuver energy decay rate (1/s)
  maneuverHoldSec: 1.4,         // hold duration after crossing maneuver threshold before recovery starts
  maneuverBleedFrac: 0.18,      // immediate fraction of Track Lock shed on crossing maneuver threshold
  predictabilityRecover: 0.75,  // recovery rate toward steady flight after hold expires (1/s)
  smallJinkBleedScale: 0.65,    // agility multiplier for smaller ships shedding lock faster while maneuvering

  // Physics-based tracking parameters
  sensorRef: 1.0,               // baseline fire-control rating
  omegaRef: 0.045,              // rad/s transverse angular velocity where tracking starts degrading
  latAccelRef: 18.0,            // m/s^2 target lateral acceleration where tracking starts degrading
  radiusRef: 38.0,              // reference target cross-section radius (m)
  flightTimeRef: 2.5,           // reference projectile flight time (s)
  difficultyMin: 0.18,          // floor multiplier on tracking rate (very elusive small craft)
  difficultyMax: 2.2,           // cap multiplier on tracking rate (large slow target + strong sensors)

  // Captain skill (crew training / gunnery)
  captainReadBonus: 0.12,       // per skill point (0..5) observer Track Lock build boost
  captainResistBonus: 0.08,     // per skill point (0..5) target evasion discipline resistance
  captainBleedBonus: 0.06,      // per skill point (0..5) extra Track Lock shed on tactic switch
  captainWindowBonus: 0.05,     // per skill point (0..5) wider Firing Solution gate

  // Swarm saturation & fighter screening
  saturationExp: 0.55,          // hostile attacker count N divides observer lock rate by N^exp
  screenBoostPerFighter: 0.18,  // Track Lock boost against hostiles attacking a screened friendly
  screenBoostMax: 0.85,         // cap on friendly screen boost
  screenThreatCut: 0.12,        // reduction in incoming enemy Track Lock on screened ship per fighter
  screenThreatCutMax: 0.45,     // cap on incoming Track Lock reduction

  // Firing Solution timing window (compatible with gate.js)
  solutionFoundThreshold: 0.85, // Track Lock fraction at which status switches to "SOLUTION FOUND"
  windowPassSec: 2.5,           // seconds for one sweep around the Firing Solution ring
  windowPasses: 3,              // number of passes per firing window
  windowLeadSec: 1.3,           // lead time before first ideal alignment (matches gate.js LEAD)
  windowBaseHalf: 0.36,         // base half-width in radians
  windowNarrowPerPass: 0.14,    // fractional narrowing each pass (matches gate.js NARROW)
  windowReadShrink: 0.09,       // enemy read narrows your window per read step 0..3 (matches gate.js READ)
  windowTrackWiden: 0.32,       // your Track Lock widens your aim gate slightly
  windowHitBonusMax: 0.35,      // max hit probability bonus at Track Lock = 1 & precision = 1
  windowSubsystemBonusMax: 0.42,// max subsystem/weak-spot precision bonus (radiators, sensors, thrusters)
  leadPathSamples: 8,           // number of projected path points exported for HUD/UI
  leadMaxTimeSec: 18,           // max intercept lead time clamp (s)
  leadInheritVelocity: true,    // projectiles inherit shooter velocity by default
  readArcOuterRadius: 1.55,     // normalized closing enemy read arc radius at read = 0
  readArcInnerRadius: 1.0,      // normalized closing enemy read arc radius at read = 3

  // VTOL variable-thruster lateral vector-snap rules (small/medium retrofits)
  vtolSnapBleedMul: 1.6,        // lateral jerk spike bleeds Enemy Firing Solution 1.6x faster
  vtolLateralRatio: 0.80,       // fraction of main drive thrust available laterally without flipping bow
  vtolSnapDurationSec: 0.85,    // lateral snap burst duration (s)
  vtolSnapCooldownSec: 1.8,     // cooldown between VTOL lateral vector snaps (s)
  vtolSnapHoldSec: 1.0,         // post-snap enemy tracking disruption hold (s)
  vtolSnapHeatAdd: 0.14,        // +0.14 drive heat pulse during vectored burn (14% of maxHeat)
  vtolSnapGLoadAdd: 0.12,       // lateral Cradle G-load added on human/bio crews (exempt digital/drone)
  vtolSnapGimbalStrain: 0.08,   // exposed gimbal trunnion structural strain per snap

  // Deterministic Cradle / Emergency Evasive maneuvers (2026-12-26 Cradles rule)
  evasiveThreshold: 0.67,       // incoming Track Lock (~read >= 2) required to permit emergency burn
  evasiveLockSlash: 0.65,       // fraction of incoming Track Lock immediately shed by emergency burn
  evasiveGraceSec: 4.5,         // post-burn tracking disruption window
  evasiveBaseAccel: 26,         // baseline m/s^2 emergency burn scale
  evasiveDurationSec: 2.0,      // burn duration (used for deltaV & Linted cradle lock)
  evasiveCooldownSec: 4.0,      // cooldown before another emergency burn is allowed
  evasiveSafeUses: 1,           // human ships safely tolerate 1 hard burn before care is needed
  evasiveFighterGLimitMul: 1.25,// G-suit/couch tolerance multiplier for human fighters (no seat-cushion magic)
  evasiveBioGLimitMul: 1.45,    // Reach bio-adapted pilot G tolerance multiplier
  evasiveHeatPerUse: 0.35,      // deterministic drive heat added per burn (fraction of maxHeat)
  evasiveStrainPerUse: 0.45,    // deterministic structural strain added per burn
  evasiveRepeatStrainMul: 0.85, // extra strain multiplier per un-cared repeat burn
  evasiveGLoadPerUse: 0.48,     // deterministic crew G-load added per burn (human/bio only)
  evasiveRepeatGLoadMul: 0.72,  // extra crew G-load multiplier per un-cared repeat burn
  evasiveRepeatHullDmg: 0.20,   // deterministic hull shear damage per un-cared repeat burn
  driveFailStrain: 1.5,         // structural strain at which drive goes offline deterministically
  gIncapThreshold: 1.4,         // crew G-load at which crew is incapacitated deterministically
  gEfficiencyLossStart: 0.5,    // crew G-load above which stationEfficiency degrades deterministically
  gEfficiencyLossSlope: 0.65,   // stationEfficiency loss per unit G-load above start
};

const ALL_NUMERIC_CFG_KEYS = Object.keys(DEFAULTS).filter((k) => typeof DEFAULTS[k] === 'number');
const POSITIVE_CFG_KEYS = new Set([
  'trackBaseRate', 'trackMaxDecayRate', 'tacticGraceSec', 'tacticMemorySec',
  'maneuverSubstepMaxSec', 'accelEnergyThresh', 'turnEnergyThresh',
  'maneuverEnergyDecay', 'maneuverHoldSec', 'predictabilityRecover',
  'sensorRef', 'omegaRef', 'latAccelRef', 'radiusRef', 'flightTimeRef',
  'difficultyMax', 'windowPassSec', 'windowPasses', 'windowBaseHalf',
  'leadMaxTimeSec', 'evasiveDurationSec', 'driveFailStrain', 'gIncapThreshold',
  'vtolSnapDurationSec', 'vtolSnapBleedMul',
]);
const CFG_RANGES = {
  solutionFoundThreshold: [0.1, 1],
  vtolLateralRatio: [0.1, 1],
  vtolSnapBleedMul: [0.5, 4],
  tacticGraceRepeatDecay: [0, 1],
  maneuverSubstepMaxSec: [0.02, 0.1],
  evasiveLockSlash: [0, 1],
  tacticChangeBleed: [0, 1],
  maneuverBleedFrac: [0, 1],
  evasiveThreshold: [0, 1],
  evasiveFighterGLimitMul: [0.1, 10],
  evasiveBioGLimitMul: [0.1, 10],
  difficultyMin: [0, 10],
  windowSubsystemBonusMax: [0, 2],
  windowHitBonusMax: [0, 2],
  windowReadShrink: [0, 0.3],
  screenThreatCutMax: [0, 0.95],
  tacticRepeatBonus: [0, 5],
};
function isValidCfgValue(k, v) {
  if (!Number.isFinite(v)) return false;
  if (POSITIVE_CFG_KEYS.has(k) && v <= 0) return false;
  if (Object.hasOwn(CFG_RANGES, k)) {
    const [lo, hi] = CFG_RANGES[k];
    if (v < lo || v > hi) return false;
  } else if (v < 0) {
    return false;
  }
  return true;
}

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const wrapAngle = (a) => a - TAU * Math.round(a / TAU);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isV3 = (v) => Array.isArray(v) && v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const copyV3 = (v, fb = [0, 0, 0]) => (Array.isArray(v) && v.length >= 3
  ? [
    Number.isFinite(v[0]) ? v[0] : fb[0],
    Number.isFinite(v[1]) ? v[1] : fb[1],
    Number.isFinite(v[2]) ? v[2] : fb[2],
  ]
  : [fb[0], fb[1], fb[2]]);
const isCrewIncap = (s) => !!s && !s.isDrone && s.crewKind !== 'digital' && !!s.crewIncapacitated;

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

function fnv1a(str, seed = 2166136261) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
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

function shipRadiusOf(s) {
  if (Number.isFinite(s?.radius) && s.radius > 0) return s.radius;
  const tonnes = Math.max(10, s?.tonnes || 1000);
  return clamp(14 * (tonnes / 180) ** (1 / 3), 10, 220);
}

function defaultSensorRating(cls, tonnes, isFighter) {
  if (isFighter) return 0.72;
  if (cls === 0) return 0.85;
  if (cls === 1) return 1.05;
  if (cls === 2) return 1.3;
  return clamp(1.4 + Math.log10(Math.max(1000, tonnes) / 10000) * 0.25, 1.35, 2.2);
}

function agilityBleedScale(target, cfg) {
  const rad = shipRadiusOf(target);
  if (rad >= cfg.radiusRef) return 1.0;
  return 1 + cfg.smallJinkBleedScale * clamp(Math.log2(cfg.radiusRef / Math.max(6, rad)) * 0.65, 0, 1.2);
}

function normCrewKind(s) {
  if (s.isDrone) return 'drone';
  if (s.crewKind === 'digital' || s.crewKind === 'bio' || s.crewKind === 'drone' || s.crewKind === 'human') {
    return s.crewKind;
  }
  return 'human';
}

function normShip(s, cfg = DEFAULTS) {
  if (!isObj(s) || !s.id) throw new Error('firing-solution: each ship requires an id.');
  const sid = String(s.id);
  if (sid === '__proto__' || (sid in Object.prototype)) {
    throw new Error(`firing-solution: unsafe ship id ${sid}.`);
  }
  const cls = Number.isFinite(s.cls) && s.cls >= 0 ? s.cls : 1;
  const tonnes = Number.isFinite(s.tonnes) && s.tonnes > 0
    ? s.tonnes
    : (cls === 0 ? 180 : cls === 1 ? 3500 : cls === 2 ? 28000 : 120000);
  const isFighter = s.isFighter != null ? !!s.isFighter : (cls === 0 && tonnes <= 600);
  const crewKind = normCrewKind(s);
  const isDrone = crewKind === 'drone' || !!s.isDrone;
  const isUncrewedHighG = isDrone || crewKind === 'digital';
  const defaultCrew = isDrone ? 0 : crewKind === 'digital' ? 1 : (isFighter ? 1 : 20);
  const crewCount = Number.isFinite(s.crewCount) && s.crewCount >= 0 ? Math.floor(s.crewCount) : defaultCrew;
  const sensorRating = Number.isFinite(s.sensorRating) && s.sensorRating > 0
    ? s.sensorRating
    : defaultSensorRating(cls, tonnes, isFighter);
  const radius = shipRadiusOf({ radius: s.radius, tonnes });
  const hull = clamp(Number.isFinite(s.hull) ? s.hull : 1, 0, 1);
  const structuralStrain = clamp(Number.isFinite(s.structuralStrain) ? s.structuralStrain : 0, 0, 3);
  // Note: for crewKind === 'bio', crewGLoad represents bio-stress.
  const crewGLoad = clamp(Number.isFinite(s.crewGLoad) ? s.crewGLoad : 0, 0, 3);
  const rawEff = clamp(Number.isFinite(s.stationEfficiency) ? s.stationEfficiency : 1, 0.25, 1);
  const expectedGEff = (!isUncrewedHighG && crewGLoad > cfg.gEfficiencyLossStart)
    ? clamp(1 - (crewGLoad - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1)
    : 1;
  const stationEfficiency = isUncrewedHighG ? rawEff : Math.min(rawEff, expectedGEff);
  const inferredBaseEff = (s.stationEfficiency === undefined
    || (!isUncrewedHighG && crewGLoad > cfg.gEfficiencyLossStart && Math.abs(rawEff - expectedGEff) < 1e-6))
    ? 1
    : rawEff;
  const side = (s.side === undefined || s.side === null || (typeof s.side === 'number' && !Number.isFinite(s.side)))
    ? 0
    : s.side;
  const aVec = copyV3(s.a);

  return {
    id: sid,
    side,
    cls,
    tonnes,
    radius,
    isFighter,
    isDrone,
    crewKind,
    crewCount,
    sensorRating,
    projSpeed: Number.isFinite(s.projSpeed) && s.projSpeed > 0 ? s.projSpeed : 8000,
    role: typeof s.role === 'string' && s.role ? s.role : (isFighter ? 'fighter' : cls >= 3 ? 'capital' : 'line'),
    p: copyV3(s.p),
    v: copyV3(s.v),
    a: aVec,
    aFiltered: copyV3(s.aFiltered ?? aVec),
    n: unit3(copyV3(s.n, [1, 0, 0])),
    up: unit3(copyV3(s.up, [0, 1, 0]), [0, 1, 0]),
    maxAccel: Number.isFinite(s.maxAccel) && s.maxAccel > 0 ? s.maxAccel : (isFighter ? 70 : cls === 0 ? 45 : cls === 1 ? 26 : 14),
    maxTurn: Number.isFinite(s.maxTurn) && s.maxTurn > 0 ? s.maxTurn : (isFighter ? 2.8 : cls === 0 ? 1.8 : cls === 1 ? 0.9 : 0.35),
    captainSkill: clamp(Number.isFinite(s.captainSkill) ? s.captainSkill : 1, 0, 5),
    tactic: typeof s.tactic === 'string' && s.tactic ? s.tactic : 'approach',
    tacticCycles: Number.isFinite(s.tacticCycles) && s.tacticCycles >= 0 ? Math.floor(s.tacticCycles) : 0,
    tacticBleedCooldown: Number.isFinite(s.tacticBleedCooldown) && s.tacticBleedCooldown > 0 ? s.tacticBleedCooldown : 0,
    tacticSwitchHeat: Number.isFinite(s.tacticSwitchHeat) && s.tacticSwitchHeat > 0 ? s.tacticSwitchHeat : 0,
    graceTimer: Number.isFinite(s.graceTimer) && s.graceTimer > 0 ? s.graceTimer : 0,
    predictability: clamp(Number.isFinite(s.predictability) ? s.predictability : 0.75, 0.05, 1),
    maneuverEnergy: Number.isFinite(s.maneuverEnergy) && s.maneuverEnergy >= 0 ? s.maneuverEnergy : 0,
    maneuverHoldTimer: Number.isFinite(s.maneuverHoldTimer) && s.maneuverHoldTimer > 0 ? s.maneuverHoldTimer : 0,
    hull,
    driveOk: s.driveOk !== false && structuralStrain < cfg.driveFailStrain,
    alive: s.alive !== false && hull > 0,
    screeningFor: s.screeningFor != null && String(s.screeningFor) !== sid ? String(s.screeningFor) : null,
    // Deterministic Cradle / Emergency Evasive state
    evasiveUses: Number.isFinite(s.evasiveUses) && s.evasiveUses >= 0 ? Math.floor(s.evasiveUses) : 0,
    evasiveCooldown: Number.isFinite(s.evasiveCooldown) && s.evasiveCooldown > 0 ? s.evasiveCooldown : 0,
    evasiveGrace: Number.isFinite(s.evasiveGrace) && s.evasiveGrace > 0 ? s.evasiveGrace : 0,
    cradleLintedTimer: Number.isFinite(s.cradleLintedTimer) && s.cradleLintedTimer > 0 ? s.cradleLintedTimer : 0,
    driveHeat: clamp(Number.isFinite(s.driveHeat) ? s.driveHeat : 0, 0, 2),
    structuralStrain,
    crewGLoad,
    stationEfficiency,
    baseStationEfficiency: clamp(
      Number.isFinite(s.baseStationEfficiency) ? s.baseStationEfficiency : inferredBaseEff,
      0.25,
      1,
    ),
    needsRepair: !!s.needsRepair,
    needsMedical: !!s.needsMedical,
    crewIncapacitated: isUncrewedHighG ? false : (!!s.crewIncapacitated || crewGLoad >= cfg.gIncapThreshold),
    lastEvasiveAccel: Number.isFinite(s.lastEvasiveAccel) && s.lastEvasiveAccel >= 0 ? s.lastEvasiveAccel : 0,
    lastEvasiveDir: s.lastEvasiveDir ? unit3(copyV3(s.lastEvasiveDir)) : null,
    hasVtol: !!s.hasVtol,
    vtolCooldown: Number.isFinite(s.vtolCooldown) && s.vtolCooldown > 0 ? s.vtolCooldown : 0,
    lastWindowAngle: Number.isFinite(s.lastWindowAngle) && s.lastWindowAngle >= 0 && s.lastWindowAngle < TAU
      ? s.lastWindowAngle : null,
  };
}

// Physics-based tracking difficulty factor (>1 easier to track, <1 harder to track).
// Larger sensor-equipped ships track BETTER; small fast high-accel craft evade via
// transverse angular velocity, lateral acceleration, projectile flight time, and small radius.
export function trackingDifficulty(observer, target, cfg = DEFAULTS, projSpeed = 8000) {
  const fin = (x) => (Number.isFinite(x) ? x : 0);
  const sp = observer?.p;
  const sv = observer?.v;
  const tp = target?.p;
  const tv = target?.v;
  const ta = target?.a;
  const rx = fin(tp?.[0]) - fin(sp?.[0]);
  const ry = fin(tp?.[1]) - fin(sp?.[1]);
  const rz = fin(tp?.[2]) - fin(sp?.[2]);
  const r2 = rx * rx + ry * ry + rz * rz;
  const dist = Math.sqrt(r2);
  const rvx = fin(tv?.[0]) - fin(sv?.[0]);
  const rvy = fin(tv?.[1]) - fin(sv?.[1]);
  const rvz = fin(tv?.[2]) - fin(sv?.[2]);
  const tax = fin(ta?.[0]);
  const tay = fin(ta?.[1]);
  const taz = fin(ta?.[2]);

  // Transverse angular velocity omega = |r x v_rel| / |r|^2
  let omega = 0;
  let latAccel = Math.hypot(tax, tay, taz);
  if (dist > 1.0) {
    const cx = ry * rvz - rz * rvy;
    const cy = rz * rvx - rx * rvz;
    const cz = rx * rvy - ry * rvx;
    omega = Math.hypot(cx, cy, cz) / r2;
    const rnx = rx / dist, rny = ry / dist, rnz = rz / dist;
    const ar = tax * rnx + tay * rny + taz * rnz;
    latAccel = Math.hypot(tax - rnx * ar, tay - rny * ar, taz - rnz * ar);
  }

  const speed = Math.max(50, Number.isFinite(projSpeed) ? projSpeed : 8000);
  const tFlight = clamp(dist / speed, 0, cfg.leadMaxTimeSec);
  const obsSensor = Math.max(0.25, observer?.sensorRating ?? defaultSensorRating(observer?.cls ?? 1, observer?.tonnes ?? 3500, !!observer?.isFighter));
  const tgtRadius = shipRadiusOf(target);

  const sensorFactor = obsSensor / Math.max(0.1, cfg.sensorRef);
  const sizeVis = clamp((tgtRadius / Math.max(1, cfg.radiusRef)) ** 0.45, 0.45, 1.85);
  const omegaPen = 1 / (1 + omega / Math.max(1e-4, cfg.omegaRef));
  const accelPen = 1 / (1 + latAccel / Math.max(0.5, cfg.latAccelRef));
  const flightPen = 1 / (1 + (tFlight / Math.max(0.25, cfg.flightTimeRef)) * 0.45);

  return clamp(sensorFactor * sizeVis * omegaPen * accelPen * flightPen, cfg.difficultyMin, cfg.difficultyMax);
}

export function createTracker(ships, opts = {}) {
  const cfg = { ...DEFAULTS };
  if (isObj(opts.settings)) {
    for (const [k, v] of Object.entries(opts.settings)) {
      if (!(k in DEFAULTS)) continue;
      if (typeof DEFAULTS[k] === 'boolean') {
        cfg[k] = !!v;
      } else if (isValidCfgValue(k, v)) {
        cfg[k] = v;
      }
    }
    if (cfg.difficultyMin > cfg.difficultyMax) {
      cfg.difficultyMin = DEFAULTS.difficultyMin;
      cfg.difficultyMax = DEFAULTS.difficultyMax;
    }
  }
  const seed = Number.isFinite(opts.seed) ? Math.floor(opts.seed) : 1;
  const list = (Array.isArray(ships) ? ships : []).map((s) => normShip(s, cfg));
  const byId = {};
  const trackLock = {};
  const engaged = {};
  for (const s of list) {
    if (Object.hasOwn(byId, s.id)) throw new Error(`firing-solution: duplicate ship id ${s.id}.`);
    byId[s.id] = s;
    trackLock[s.id] = {};
    engaged[s.id] = null; // null = unspecified; [] = explicitly disengaged
  }
  // Normalize unknown or self screeningFor references to null so saves always load cleanly.
  for (const s of list) {
    if (s.screeningFor !== null && (s.screeningFor === s.id || !Object.hasOwn(byId, s.screeningFor))) {
      s.screeningFor = null;
    }
  }
  return {
    v: 1,
    seed,
    t: 0,
    evadeCount: 0,
    windowSeq: 0,
    cfg,
    ships: byId,
    order: list.map((s) => s.id),
    trackLock,
    engaged,
  };
}

export function getTrackLock(state, observerId, targetId) {
  if (!state?.trackLock || !Object.hasOwn(state.trackLock, observerId)) return 0;
  const row = state.trackLock[observerId];
  return row && Object.hasOwn(row, targetId) ? row[targetId] : 0;
}

// Convert Track Lock [0, 1] directly to gate.js read parameter (0..3).
export function getGateRead(state, observerId, targetId) {
  const lock = clamp(getTrackLock(state, observerId, targetId), 0, 1);
  return {
    trackLock: lock,
    readLevel: lock * 3,
    gateRead: Math.round(lock * 3),
  };
}

export function maxIncomingTrack(state, targetId) {
  let maxT = 0;
  let byId = null;
  if (!state?.ships || !Object.hasOwn(state.ships, targetId)) {
    return { trackLock: 0, readLevel: 0, gateRead: 0, by: null };
  }
  const tgt = state.ships[targetId];
  for (const obsId of state.order) {
    if (obsId === targetId) continue;
    const obs = Object.hasOwn(state.ships, obsId) ? state.ships[obsId] : null;
    if (!obs?.alive || !tgt || obs.side === tgt.side) continue;
    if (!obs.isDrone && obs.crewKind !== 'digital' && obs.crewIncapacitated) continue;
    const row = state.trackLock && Object.hasOwn(state.trackLock, obsId) ? state.trackLock[obsId] : null;
    const lock = row && Object.hasOwn(row, targetId) ? row[targetId] : 0;
    if (lock > maxT) {
      maxT = lock;
      byId = obsId;
    }
  }
  return { trackLock: maxT, readLevel: maxT * 3, gateRead: Math.round(maxT * 3), by: byId };
}

// Metadata for the closing enemy read arcs around the ship (single indicator set aligned with gate.js).
export function trackArcMetrics(trackLock, threatTrack, evasiveReady, cfg = DEFAULTS) {
  const lock = clamp(Number.isFinite(trackLock) ? trackLock : 0, 0, 1);
  const tLock = clamp(Number.isFinite(threatTrack) ? threatTrack : 0, 0, 1);
  const span = cfg.readArcOuterRadius - cfg.readArcInnerRadius;
  const thresh = Number.isFinite(cfg.solutionFoundThreshold) ? cfg.solutionFoundThreshold : DEFAULTS.solutionFoundThreshold;
  const solutionFound = lock >= thresh;
  return {
    label: SOLUTION_LABELS.meterName,
    statusText: solutionFound ? SOLUTION_LABELS.lockedText : SOLUTION_LABELS.acquiringText,
    solutionFound,
    enemySolutionFound: tLock >= thresh,
    trackLock: lock,
    readLevel: lock * 3,
    gateRead: Math.round(lock * 3),
    threatTrack: tLock,
    threatReadLevel: tLock * 3,
    threatGateRead: Math.round(tLock * 3),
    arcRadius: cfg.readArcOuterRadius - span * tLock,
    arcTightness: tLock,
    evasiveReady: !!evasiveReady,
  };
}

// Compute 3D intercept lead point, reachability, intercept residual, and precision factor.
// When inheritVelocity is true (default), projectile speed is solved in the shooter's frame.
export function projectTarget(shooter, target, projSpeed = 8000, trackLock = 0, cfg = DEFAULTS, opts = {}) {
  const sp = copyV3(shooter?.p);
  const sv = copyV3(shooter?.v);
  const tp = copyV3(target?.p);
  const tv = copyV3(target?.v);
  const ta = copyV3(target?.a);
  const lock = clamp(Number.isFinite(trackLock) ? trackLock : 0, 0, 1);
  const speed = Math.max(50, Number.isFinite(projSpeed) ? projSpeed : 8000);
  const inheritVelocity = opts.inheritVelocity ?? cfg.leadInheritVelocity ?? true;
  const effVx = inheritVelocity ? tv[0] - sv[0] : tv[0];
  const effVy = inheritVelocity ? tv[1] - sv[1] : tv[1];
  const effVz = inheritVelocity ? tv[2] - sv[2] : tv[2];

  const rx = tp[0] - sp[0], ry = tp[1] - sp[1], rz = tp[2] - sp[2];
  const dist0 = Math.hypot(rx, ry, rz);
  // Higher Track Lock estimates target acceleration curvature accurately.
  const accelBlend = 0.15 + 0.85 * lock;
  const tMax = cfg.leadMaxTimeSec;
  const solveIntercept = (scale) => {
    const f = (t) => {
      const px = rx + effVx * t + 0.5 * ta[0] * scale * t * t;
      const py = ry + effVy * t + 0.5 * ta[1] * scale * t * t;
      const pz = rz + effVz * t + 0.5 * ta[2] * scale * t * t;
      return Math.hypot(px, py, pz) - speed * t;
    };
    let tFlight = 0;
    let bestT = 0;
    let bestAbs = Math.abs(f(0));
    if (dist0 > EPS) {
      const N = 64;
      const pts = [];
      for (let i = 0; i <= N; i++) pts.push((tMax * i) / N);
      // Dense probes for very short intercept windows (closing speed > projectile speed).
      for (const st of [0.001, 0.002, 0.005, 0.01, 0.02, 0.04, 0.08, 0.16, 0.25]) {
        if (st < tMax) pts.push(st);
      }
      // Constant-velocity quadratic roots: (|v|^2 - speed^2) t^2 + 2(r·v) t + |r|^2 = 0
      const vv = effVx * effVx + effVy * effVy + effVz * effVz;
      const rv = rx * effVx + ry * effVy + rz * effVz;
      const rr = rx * rx + ry * ry + rz * rz;
      if (vv > EPS) {
        const tca = -rv / vv;
        if (tca > 0 && tca < tMax) pts.push(tca);
      }
      const qa = vv - speed * speed;
      const qb = 2 * rv;
      if (Math.abs(qa) < EPS) {
        if (Math.abs(qb) > EPS) {
          const root = -rr / qb;
          if (root > 0 && root < tMax) pts.push(root);
        }
      } else {
        const disc = qb * qb - 4 * qa * rr;
        if (disc >= 0) {
          const sd = Math.sqrt(disc);
          const r1 = (-qb - sd) / (2 * qa);
          const r2 = (-qb + sd) / (2 * qa);
          if (r1 > 0 && r1 < tMax) pts.push(r1);
          if (r2 > 0 && r2 < tMax) pts.push(r2);
        }
      }
      pts.sort((a, b) => a - b);

      let prevT = pts[0];
      let prevF = f(prevT);
      let found = false;
      for (let i = 1; i < pts.length; i++) {
        const curT = pts[i];
        if (curT - prevT <= 1e-12) continue;
        const curF = f(curT);
        const af = Math.abs(curF);
        if (af < bestAbs) { bestAbs = af; bestT = curT; }
        if (prevF >= 0 && curF <= 0) {
          let lo = prevT, hi = curT;
          for (let k = 0; k < 28; k++) {
            const mid = 0.5 * (lo + hi);
            const fm = f(mid);
            if (fm > 0) lo = mid;
            else hi = mid;
          }
          tFlight = 0.5 * (lo + hi);
          found = true;
          break;
        }
        prevT = curT;
        prevF = curF;
      }
      if (!found) tFlight = bestT;
    }
    return { tFlight, residual: Math.abs(f(tFlight)) };
  };

  const est = solveIntercept(accelBlend);
  const phys = lock >= 1 - EPS ? est : solveIntercept(1.0);
  const tFlight = est.tFlight;
  const residual = est.residual;
  const tgtRadius = shipRadiusOf(target);
  const tol = Math.max(2, tgtRadius * 0.5);
  const reachable = phys.residual <= tol;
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
  const aimPoint = inheritVelocity
    ? [
      projectedLead[0] - sv[0] * tFlight,
      projectedLead[1] - sv[1] * tFlight,
      projectedLead[2] - sv[2] * tFlight,
    ]
    : projectedLead.slice();

  const leadError = Math.hypot(
    trueLead[0] - projectedLead[0],
    trueLead[1] - projectedLead[1],
    trueLead[2] - projectedLead[2],
  );
  const precisionFactor = reachable
    ? clamp(1 / (1 + (leadError + residual) / Math.max(12, tgtRadius * 1.5)), 0, 1.0)
    : 0;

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

  const aimDir = unit3([aimPoint[0] - sp[0], aimPoint[1] - sp[1], aimPoint[2] - sp[2]]);

  return {
    tFlight,
    dist: dist0,
    relSpeed,
    accelBlend,
    reachable,
    interceptResidual: residual,
    leadError,
    precisionFactor,
    inheritVelocity,
    aimPoint,
    aimDir,
    projectedLead,
    trueLead,
    projectedPath,
  };
}

function applyImmediateUpdates(state, updates) {
  const cfg = state.cfg;
  const tacticChanged = Object.create(null);
  const maneuverImpulse = Object.create(null);
  if (!isObj(updates)) return { tacticChanged, maneuverImpulse };

  // Pre-pass: apply alive/hull first so u.targets filtering is independent of state.order.
  for (const id of state.order) {
    const s = state.ships[id];
    const u = isObj(updates[id]) ? updates[id] : null;
    if (!u) continue;
    if (Number.isFinite(u.hull)) {
      s.hull = clamp(u.hull, 0, 1);
      if (s.hull <= 0) s.alive = false;
    }
    if (u.alive === false) s.alive = false;
    else if (u.alive === true && s.hull > 0) s.alive = true;
    if (!s.alive) {
      s.maneuverHoldTimer = 0;
      s.maneuverEnergy = 0;
      clearShipLocks(state, id);
    }
  }

  for (const id of state.order) {
    const s = state.ships[id];
    const u = isObj(updates[id]) ? updates[id] : null;
    if (!u) continue;

    // Capture old velocity/heading frame BEFORE overwriting s.v or s.n.
    const oldVLen = Math.hypot(s.v[0], s.v[1], s.v[2]);
    const oldVelDir = oldVLen > 5.0 ? [s.v[0] / oldVLen, s.v[1] / oldVLen, s.v[2] / oldVLen] : null;
    const oldHeading = unit3(s.n, [1, 0, 0]);
    const oldAxis = oldVelDir || oldHeading;

    if (isV3(u.p)) s.p = [u.p[0], u.p[1], u.p[2]];
    let newVelDir = oldVelDir;
    let newVLen = oldVLen;
    if (isV3(u.v)) {
      s.v = [u.v[0], u.v[1], u.v[2]];
      newVLen = Math.hypot(s.v[0], s.v[1], s.v[2]);
      newVelDir = newVLen > 5.0 ? [s.v[0] / newVLen, s.v[1] / newVLen, s.v[2] / newVLen] : null;
    }
    let headingAng = 0;
    if (isV3(u.n)) {
      const nn = unit3(u.n, oldHeading);
      headingAng = Math.acos(clamp(dot3(oldHeading, nn), -1, 1));
      s.n = nn;
    }
    if (isV3(u.up)) s.up = unit3(u.up, s.up);
    if (!s.alive) {
      if (isV3(u.a)) {
        s.a = [u.a[0], u.a[1], u.a[2]];
        s.aFiltered = [u.a[0], u.a[1], u.a[2]];
      }
      continue;
    }

    let velAng = 0;
    if (isV3(u.v) && oldVelDir && newVelDir) {
      const sRatio = clamp(Math.min(oldVLen, newVLen) / 60, 0, 1);
      velAng = Math.acos(clamp(dot3(oldVelDir, newVelDir), -1, 1)) * sRatio * sRatio;
    }
    const dAng = Math.max(headingAng, velAng);
    if (dAng > 0) maneuverImpulse[id] = (maneuverImpulse[id] || 0) + dAng / Math.max(0.05, cfg.turnEnergyThresh);

    // Rotate persisted aFiltered ONLY when the frame source (velocity vs heading) stays the same
    // so drifting across the 5 m/s threshold never produces a false 90-degree spike.
    const newAxis = newVelDir || unit3(s.n, [1, 0, 0]);
    if (!!oldVelDir === !!newVelDir && isV3(s.aFiltered)) {
      const c = clamp(dot3(oldAxis, newAxis), -1, 1);
      if (c < 1 - 1e-12) {
        const af = s.aFiltered;
        const k = cross3(oldAxis, newAxis);
        const kLen = Math.hypot(k[0], k[1], k[2]);
        if (c < -1 + 1e-7) {
          s.aFiltered = [-af[0], -af[1], -af[2]];
        } else if (kLen >= 1e-9) {
          const kv = cross3(k, af);
          const kd = dot3(k, af) / (1 + c);
          s.aFiltered = [
            af[0] * c + kv[0] + k[0] * kd,
            af[1] * c + kv[1] + k[1] * kd,
            af[2] * c + kv[2] + k[2] * kd,
          ];
        }
      }
    }
    if (isV3(u.a)) s.a = [u.a[0], u.a[1], u.a[2]];

    if (u.driveOk !== undefined) {
      if (u.driveOk === false) s.driveOk = false;
      else if (s.structuralStrain < cfg.driveFailStrain) s.driveOk = true;
    }
    if (Number.isFinite(u.sensorRating) && u.sensorRating > 0) s.sensorRating = u.sensorRating;
    if (Number.isFinite(u.projSpeed) && u.projSpeed > 0) s.projSpeed = u.projSpeed;
    if (Number.isFinite(u.crewCount) && u.crewCount >= 0) s.crewCount = Math.floor(u.crewCount);
    if (Number.isFinite(u.captainSkill)) s.captainSkill = clamp(u.captainSkill, 0, 5);
    if (u.crewIncapacitated !== undefined) {
      s.crewIncapacitated = (s.isDrone || s.crewKind === 'digital')
        ? false
        : (!!u.crewIncapacitated || s.crewGLoad >= cfg.gIncapThreshold);
    }
    if (Number.isFinite(u.stationEfficiency)) {
      const clampedEff = clamp(u.stationEfficiency, 0.25, 1);
      s.baseStationEfficiency = clampedEff;
      const gEff = (!s.isDrone && s.crewKind !== 'digital' && s.crewGLoad > cfg.gEfficiencyLossStart)
        ? clamp(1 - (s.crewGLoad - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1)
        : 1;
      s.stationEfficiency = Math.min(clampedEff, gEff);
    }
    if (u.screeningFor !== undefined) {
      const sf = u.screeningFor != null ? String(u.screeningFor) : null;
      s.screeningFor = (sf && sf !== id && Object.hasOwn(state.ships, sf)) ? sf : null;
    }
    if (typeof u.tactic === 'string' && u.tactic) {
      if (u.tactic !== s.tactic) {
        s.tactic = u.tactic;
        s.tacticCycles = 0;
        if (s.tacticBleedCooldown <= 0) {
          // Diminish BOTH grace and immediate bleed when toggling tactics repeatedly.
          const repeatScale = cfg.tacticGraceRepeatDecay ** s.tacticSwitchHeat;
          s.graceTimer = cfg.tacticGraceSec * repeatScale * (1 + s.captainSkill * 0.1);
          s.tacticBleedCooldown = cfg.tacticBleedCooldownSec;
          s.tacticSwitchHeat = Math.min(6, s.tacticSwitchHeat + 1);
          tacticChanged[id] = repeatScale;
        }
      } else {
        s.tacticCycles = Math.min(20, s.tacticCycles + (u.newCycle ? 1 : 0));
      }
    }
    if (u.targets === null) {
      state.engaged[id] = null;
    } else if (Array.isArray(u.targets)) {
      const seen = new Set();
      const dedup = [];
      for (const rawTid of u.targets) {
        if (rawTid == null) continue;
        const tid = String(rawTid);
        if (tid === id || seen.has(tid) || !Object.hasOwn(state.ships, tid)) continue;
        const t = state.ships[tid];
        if (!t?.alive || t.side === s.side) continue;
        seen.add(tid);
        dedup.push(tid);
      }
      state.engaged[id] = dedup;
    }
  }
  return { tacticChanged, maneuverImpulse };
}

function applyTrackBleed(state, targetId, frac) {
  const cfg = state.cfg;
  const s = state.ships[targetId];
  const agility = agilityBleedScale(s, cfg);
  for (const obsId of state.order) {
    if (obsId === targetId) continue;
    const obs = state.ships[obsId];
    if (!obs || obs.side === s.side) continue;
    const cur = state.trackLock[obsId][targetId] ?? 0;
    if (cur <= 0) continue;
    const drop = clamp(frac * agility, 0, 0.9);
    state.trackLock[obsId][targetId] = clamp(cur * (1 - drop), 0, 1);
  }
}

function clearShipLocks(state, deadId) {
  if (state.trackLock && Object.hasOwn(state.trackLock, deadId)) state.trackLock[deadId] = {};
  for (const oid of state.order) {
    if (oid === deadId) continue;
    const row = state.trackLock && Object.hasOwn(state.trackLock, oid) ? state.trackLock[oid] : null;
    if (row && Object.hasOwn(row, deadId)) delete row[deadId];
  }
}

function buildStepContext(state) {
  // 1. Count active friendly screening fighters per protected ship (reject self-reference and incapacitated crews).
  const screenCount = Object.create(null);
  for (const id of state.order) {
    const s = state.ships[id];
    if (!s.alive || isCrewIncap(s) || !s.screeningFor || s.screeningFor === id) continue;
    const prot = Object.hasOwn(state.ships, s.screeningFor) ? state.ships[s.screeningFor] : null;
    if (!prot?.alive || prot.side !== s.side) continue;
    screenCount[prot.id] = (screenCount[prot.id] || 0) + (s.isFighter ? 1 : 0.6);
  }

  // 2. Build ONE resolved target list and Set per living, able-crewed ship (O(1) membership).
  const resolved = Object.create(null);
  const resolvedSets = Object.create(null);
  const attackersOn = Object.create(null);
  for (const id of state.order) attackersOn[id] = 0;

  for (const id of state.order) {
    const s = state.ships[id];
    if (!s.alive || isCrewIncap(s)) { resolved[id] = []; resolvedSets[id] = new Set(); continue; }
    const raw = state.engaged[id];
    let list;
    let set;
    if (raw === null || raw === undefined) {
      list = state.order.filter((tid) => state.ships[tid]?.alive && state.ships[tid].side !== s.side);
      set = new Set(list);
    } else {
      set = new Set();
      list = [];
      for (const rawTid of raw) {
        const tid = String(rawTid);
        if (tid === id || set.has(tid) || !Object.hasOwn(state.ships, tid)) continue;
        if (state.ships[tid]?.alive && state.ships[tid].side !== s.side) {
          set.add(tid);
          list.push(tid);
        }
      }
    }
    resolved[id] = list;
    resolvedSets[id] = set;
    for (const tid of list) attackersOn[tid] = (attackersOn[tid] || 0) + 1;
  }

  // Map (observerSide -> hostileId -> highest friendly screen count on that side being attacked by hostile).
  const screenFacedBySide = new Map();
  const agilityScale = Object.create(null);
  for (const id of state.order) {
    const s = state.ships[id];
    agilityScale[id] = agilityBleedScale(s, state.cfg);
    if (!s.alive) continue;
    for (const tid of resolved[id]) {
      const sc = screenCount[tid] || 0;
      if (sc <= 0) continue;
      const sideKey = state.ships[tid].side;
      let sideMap = screenFacedBySide.get(sideKey);
      if (!sideMap) { sideMap = Object.create(null); screenFacedBySide.set(sideKey, sideMap); }
      if (sc > (sideMap[id] || 0)) sideMap[id] = sc;
    }
  }
  return { screenCount, resolved, resolvedSets, attackersOn, screenFacedBySide, agilityScale };
}

function stepOnce(state, stepDt, energyRates = null, ctx = null) {
  const cfg = state.cfg;
  const { screenCount, resolvedSets, attackersOn, screenFacedBySide, agilityScale } = ctx || buildStepContext(state);

  // 0. Capture start-of-substep suppression/hold state BEFORE decrementing timers,
  //    relax aFiltered -> s.a continuously every substep, and integrate maneuver energy.
  const startSuppressed = Object.create(null);
  const startGraceKind = Object.create(null); // 0=none, 1=tactic, 2=hold, 3=evade
  const startPred = Object.create(null);
  const alpha = 1 - Math.exp(-stepDt / 0.12);
  for (const id of state.order) {
    const s = state.ships[id];
    if (!s.alive) continue;
    let dEnergy = energyRates ? (energyRates[id] || 0) * stepDt : 0;
    const af = isV3(s.aFiltered) ? s.aFiltered : s.a;
    const vLen = Math.hypot(s.v[0], s.v[1], s.v[2]);
    const axis = vLen > 5.0 ? [s.v[0] / vLen, s.v[1] / vLen, s.v[2] / vLen] : unit3(s.n, [1, 0, 0]);
    const curPar = dot3(af, axis);
    const tgtPar = dot3(s.a, axis);
    const curLatX = af[0] - axis[0] * curPar;
    const curLatY = af[1] - axis[1] * curPar;
    const curLatZ = af[2] - axis[2] * curPar;
    const tgtLatX = s.a[0] - axis[0] * tgtPar;
    const tgtLatY = s.a[1] - axis[1] * tgtPar;
    const tgtLatZ = s.a[2] - axis[2] * tgtPar;
    const dLatX = (tgtLatX - curLatX) * alpha;
    const dLatY = (tgtLatY - curLatY) * alpha;
    const dLatZ = (tgtLatZ - curLatZ) * alpha;
    const latStep = Math.hypot(dLatX, dLatY, dLatZ);
    const nextPar = curPar + (tgtPar - curPar) * alpha;
    s.aFiltered = [
      axis[0] * nextPar + curLatX + dLatX,
      axis[1] * nextPar + curLatY + dLatY,
      axis[2] * nextPar + curLatZ + dLatZ,
    ];
    if (latStep > EPS) dEnergy += latStep / Math.max(0.5, cfg.accelEnergyThresh);
    if (dEnergy > 0) {
      s.maneuverEnergy = Math.min(8.0, s.maneuverEnergy + dEnergy);
      s.predictability = clamp(s.predictability - clamp(dEnergy * 0.52, 0, 0.85), 0.05, 1);
      // Process EVERY threshold crossing with a fixed bleed independent of per-call step size.
      while (s.maneuverEnergy >= 1.0) {
        s.maneuverEnergy -= 1.0;
        s.maneuverHoldTimer = Math.max(s.maneuverHoldTimer, cfg.maneuverHoldSec);
        applyTrackBleed(state, id, cfg.maneuverBleedFrac);
      }
    }
    const gKind = s.evasiveGrace > 0 ? 3 : (s.maneuverHoldTimer > 0 ? 2 : (s.graceTimer > 0 ? 1 : 0));
    startGraceKind[id] = gKind;
    startSuppressed[id] = gKind > 0;
    startPred[id] = s.predictability;
  }

  // 3. Update pairwise Track Lock for all living hostile pairs using start-of-substep state.
  for (const obsId of state.order) {
    const obs = state.ships[obsId];
    if (!obs.alive) continue;
    const obsIncap = !obs.isDrone && obs.crewKind !== 'digital' && obs.crewIncapacitated;
    const obsReadMul = (1 + obs.captainSkill * cfg.captainReadBonus) * obs.stationEfficiency;
    const satMul = 1 / (Math.max(1, attackersOn[obsId] || 1) ** cfg.saturationExp);
    const sideScreens = screenFacedBySide.get(obs.side);
    const obsEngagedExplicit = Array.isArray(state.engaged[obsId]);
    const obsSet = resolvedSets[obsId];
    const obsRow = state.trackLock[obsId];

    for (const tgtId of state.order) {
      const tgt = state.ships[tgtId];
      if (obsId === tgtId || !tgt.alive || obs.side === tgt.side) continue;
      const prev = Object.hasOwn(obsRow, tgtId) ? obsRow[tgtId] : 0;
      const gKind = startGraceKind[tgtId];
      const pred = startPred[tgtId];
      const agileBleed = agilityScale[tgtId] ?? agilityBleedScale(tgt, cfg);
      let suppressionDecay = 0;
      if (startSuppressed[tgtId]) {
        const baseDecay = gKind === 3
          ? cfg.trackMaxDecayRate * 0.65
          : gKind === 2
            ? cfg.trackMaxDecayRate * 0.55
            : cfg.trackMaxDecayRate * 0.30;
        suppressionDecay = baseDecay * (1 + (1 - pred) * 0.45) * agileBleed;
      } else if (pred < 0.32) {
        suppressionDecay = cfg.trackMaxDecayRate * (0.32 - pred) * 1.45 * agileBleed;
      }

      // Incapacitated crews and explicitly disengaged observers decay lock (at least as fast as target suppression).
      if (obsIncap || (obsEngagedExplicit && !obsSet.has(tgtId))) {
        const passive = obsIncap ? cfg.trackMaxDecayRate * 0.25 : cfg.trackMaxDecayRate * 0.1;
        const decay = Math.max(passive, suppressionDecay);
        if (prev > 0) state.trackLock[obsId][tgtId] = clamp(prev - decay * stepDt, 0, 1);
        continue;
      }

      if (suppressionDecay > 0) {
        state.trackLock[obsId][tgtId] = clamp(prev - suppressionDecay * stepDt, 0, 1);
      } else {
        const tgtHitsOwnScreened = sideScreens ? (sideScreens[tgtId] || 0) : 0;
        const tgtEngagesObs = resolvedSets[tgtId].has(obsId);
        const effectiveScreen = Math.max(tgtHitsOwnScreened, tgtEngagesObs ? (screenCount[obsId] || 0) : 0);
        const screenBoost = 1 + Math.min(cfg.screenBoostMax, effectiveScreen * cfg.screenBoostPerFighter);

        const tgtScreeners = screenCount[tgtId] || 0;
        const tgtScreenCut = 1 - Math.min(cfg.screenThreatCutMax, tgtScreeners * cfg.screenThreatCut);
        const diff = trackingDifficulty(obs, tgt, cfg, obs.projSpeed);
        const resistMul = 1 / (1 + tgt.captainSkill * cfg.captainResistBonus);
        const repeatMul = 1 + Math.min(1.0, tgt.tacticCycles * cfg.tacticRepeatBonus);
        const rawRate = cfg.trackBaseRate * pred * repeatMul * diff * obsReadMul * resistMul * satMul * screenBoost * tgtScreenCut;
        const gain = Math.max(cfg.trackMinGrowth * diff * resistMul * satMul, rawRate) * (1 - prev * 0.5);
        state.trackLock[obsId][tgtId] = clamp(prev + gain * stepDt, 0, 1);
      }
    }
  }

  // 4. Advance clock, decrement timers (snapping <= EPS to 0), recover predictability, cool driveHeat, and decay maneuver energy.
  const tickTimer = (v) => (v - stepDt <= EPS ? 0 : v - stepDt);
  state.t += stepDt;
  for (const id of state.order) {
    const s = state.ships[id];
    const hadHold = s.maneuverHoldTimer > 0;
    if (s.graceTimer > 0) s.graceTimer = tickTimer(s.graceTimer);
    if (s.tacticBleedCooldown > 0) s.tacticBleedCooldown = tickTimer(s.tacticBleedCooldown);
    if (s.tacticSwitchHeat > 0) {
      s.tacticSwitchHeat *= Math.exp(-stepDt / Math.max(1, cfg.tacticMemorySec));
      if (s.tacticSwitchHeat < 1e-4) s.tacticSwitchHeat = 0;
    }
    if (s.evasiveCooldown > 0) s.evasiveCooldown = tickTimer(s.evasiveCooldown);
    if (s.vtolCooldown > 0) s.vtolCooldown = tickTimer(s.vtolCooldown);
    if (s.evasiveGrace > 0) s.evasiveGrace = tickTimer(s.evasiveGrace);
    if (s.cradleLintedTimer > 0) s.cradleLintedTimer = tickTimer(s.cradleLintedTimer);
    if (s.maneuverHoldTimer > 0) s.maneuverHoldTimer = tickTimer(s.maneuverHoldTimer);
    if (s.driveHeat > 0) s.driveHeat = Math.max(0, s.driveHeat - 0.05 * stepDt);
    if (!s.alive) {
      s.maneuverHoldTimer = 0;
      s.maneuverEnergy = 0;
      continue;
    }

    if (!hadHold) {
      const rec = 1 - Math.exp(-cfg.predictabilityRecover * stepDt);
      s.predictability = clamp(s.predictability + (1 - s.predictability) * rec, 0.05, 1);
    }
    if (s.maneuverEnergy > 0) {
      s.maneuverEnergy = Math.max(0, s.maneuverEnergy * Math.exp(-cfg.maneuverEnergyDecay * stepDt));
    }
  }
}

// Advance tracking state with substepping and timer-boundary splitting for dt-independence.
export function stepTracking(state, dt, updates = {}) {
  if (Number.isFinite(dt) && dt > 300) {
    throw new RangeError('firing-solution: dt exceeds maximum single-call step (300 s).');
  }
  const remInit = Math.max(0, Number.isFinite(dt) ? dt : 0);
  let rem = remInit;
  const { tacticChanged, maneuverImpulse } = applyImmediateUpdates(state, updates);
  const cfg = state.cfg;

  // Apply tactic-switch bleeds immediately (scaled by repeat decay so toggling cannot stall lock).
  for (const id of state.order) {
    const s = state.ships[id];
    if (!s.alive) continue;
    if (tacticChanged[id]) {
      const repeatScale = tacticChanged[id];
      const bleedBase = clamp((cfg.tacticChangeBleed + s.captainSkill * cfg.captainBleedBonus) * repeatScale, 0.02, 0.75);
      applyTrackBleed(state, id, bleedBase);
    }
  }

  if (rem <= EPS) {
    // At dt === 0, leave s.aFiltered untouched so the next positive step relaxes s.aFiltered -> s.a
    // through the same 0.12 s low-pass filter as combined calls. Apply only discrete turn impulses.
    for (const id of state.order) {
      const s = state.ships[id];
      if (!s.alive) continue;
      const imp = maneuverImpulse[id] || 0;
      if (imp <= 0) continue;
      s.maneuverEnergy = Math.min(8.0, s.maneuverEnergy + imp);
      s.predictability = clamp(s.predictability - clamp(imp * 0.52, 0, 0.85), 0.05, 1);
      while (s.maneuverEnergy >= 1.0) {
        s.maneuverEnergy -= 1.0;
        s.maneuverHoldTimer = Math.max(s.maneuverHoldTimer, cfg.maneuverHoldSec);
        applyTrackBleed(state, id, cfg.maneuverBleedFrac);
      }
    }
    return state;
  }

  // Distribute this call's turn impulses uniformly as rates across substeps.
  const energyRates = Object.create(null);
  for (const id of state.order) {
    const imp = maneuverImpulse[id] || 0;
    if (imp > 0) energyRates[id] = imp / rem;
  }

  // Build topology context ONCE per stepTracking call (unchanged across substeps).
  const stepCtx = buildStepContext(state);
  const maxSub = Math.min(0.1, Math.max(0.02, cfg.maneuverSubstepMaxSec));
  while (rem > EPS) {
    let sub = Math.min(rem, maxSub);
    for (const id of state.order) {
      const s = state.ships[id];
      if (!s.alive) continue;
      if (s.graceTimer > EPS && s.graceTimer < sub) sub = s.graceTimer;
      if (s.tacticBleedCooldown > EPS && s.tacticBleedCooldown < sub) sub = s.tacticBleedCooldown;
      if (s.evasiveGrace > EPS && s.evasiveGrace < sub) sub = s.evasiveGrace;
      if (s.maneuverHoldTimer > EPS && s.maneuverHoldTimer < sub) sub = s.maneuverHoldTimer;
      if (s.cradleLintedTimer > EPS && s.cradleLintedTimer < sub) sub = s.cradleLintedTimer;
      if (s.evasiveCooldown > EPS && s.evasiveCooldown < sub) sub = s.evasiveCooldown;
      if (s.vtolCooldown > EPS && s.vtolCooldown < sub) sub = s.vtolCooldown;
    }
    stepOnce(state, sub, energyRates, stepCtx);
    rem -= sub;
  }
  return state;
}

export function canEmergencyEvade(state, shipId) {
  const s = state?.ships && Object.hasOwn(state.ships, shipId) ? state.ships[shipId] : null;
  if (!s) return { ok: false, reason: 'Unknown ship.' };
  if (!s.alive) return { ok: false, reason: 'Ship is destroyed.' };
  if (isCrewIncap(s)) return { ok: false, reason: 'Crew is incapacitated.' };
  if (!s.isDrone && s.crewKind !== 'digital' && s.crewCount <= 0) {
    return { ok: false, reason: 'No crew aboard.' };
  }
  if (!s.driveOk) return { ok: false, reason: 'Drive is offline.' };
  if (s.driveHeat >= 1.8) return { ok: false, reason: 'Drive is overheated.' };
  if (s.evasiveCooldown > 0) return { ok: false, reason: 'Drive is cooling.' };
  const inc = maxIncomingTrack(state, shipId);
  if (inc.trackLock < state.cfg.evasiveThreshold) {
    return { ok: false, reason: `Incoming read (${inc.readLevel.toFixed(1)}) is below threshold.`, threatTrack: inc.trackLock, gateRead: inc.gateRead };
  }
  const hazardous = s.evasiveUses + 1 > state.cfg.evasiveSafeUses;
  return { ok: true, threatTrack: inc.trackLock, gateRead: inc.gateRead, threatBy: inc.by, hazardous, evasiveUses: s.evasiveUses, safeUses: state.cfg.evasiveSafeUses };
}

// Deterministic Cradle / Emergency Evasive maneuver.
// Applies a single perpendicular-to-velocity deltaV impulse (no teleport, no lingering s.a).
// Zero RNG instant-death: repeat un-cared burns inflict deterministic hull shear, drive failure,
// and crew G-load injuries (exempt for drones and digital Congress minds).
export function triggerEmergencyEvade(state, shipId, opts = {}) {
  const check = canEmergencyEvade(state, shipId);
  if (!check.ok) return { ok: false, reason: check.reason };
  const cfg = state.cfg;
  const s = state.ships[shipId];
  const threat = check.threatBy && Object.hasOwn(state.ships, check.threatBy) ? state.ships[check.threatBy] : null;
  state.evadeCount++;

  const speed = Math.hypot(s.v[0], s.v[1], s.v[2]);
  const velDir = speed > 1.0 ? [s.v[0] / speed, s.v[1] / speed, s.v[2] / speed] : unit3(s.n);
  const los = threat
    ? unit3([s.p[0] - threat.p[0], s.p[1] - threat.p[1], s.p[2] - threat.p[2]], s.n)
    : unit3(s.n);

  let e1 = cross3(velDir, los);
  if (Math.hypot(e1[0], e1[1], e1[2]) < 0.05) e1 = cross3(velDir, s.up);
  if (Math.hypot(e1[0], e1[1], e1[2]) < 0.05) e1 = cross3(velDir, [0, 0, 1]);
  e1 = unit3(e1);
  const e2 = unit3(cross3(velDir, e1));
  const roll = hashSeed(state.seed + state.evadeCount * 97, Math.round(state.t * 100) + (opts.salt || 0));
  const ang = roll * TAU;
  const evadeDir = unit3([
    e1[0] * Math.cos(ang) + e2[0] * Math.sin(ang),
    e1[1] * Math.cos(ang) + e2[1] * Math.sin(ang),
    e1[2] * Math.cos(ang) + e2[2] * Math.sin(ang),
  ]);

  // Thrust-to-mass acceleration (no seat-cushion magic).
  const isUncrewedHighG = s.isDrone || s.crewKind === 'digital';
  const gMul = isUncrewedHighG ? 1.45 : 1.0;
  const burnAccel = Math.max(s.maxAccel * (isUncrewedHighG ? 2.1 : 1.45), cfg.evasiveBaseAccel * gMul);
  const deltaV = burnAccel * cfg.evasiveDurationSec * 0.5;

  // Single clean kinematic update: apply deltaV impulse only (no lingering s.a, no position jump).
  s.v = [s.v[0] + evadeDir[0] * deltaV, s.v[1] + evadeDir[1] * deltaV, s.v[2] + evadeDir[2] * deltaV];
  s.a = [0, 0, 0];
  s.aFiltered = [0, 0, 0];
  s.lastEvasiveAccel = burnAccel;
  s.lastEvasiveDir = evadeDir;
  s.tacticCycles = 0;
  s.evasiveGrace = cfg.evasiveGraceSec * (s.isFighter ? 1.15 : 1.0);
  s.evasiveCooldown = cfg.evasiveCooldownSec * (s.isFighter ? 0.85 : 1.0);
  s.maneuverHoldTimer = Math.max(s.maneuverHoldTimer, cfg.maneuverHoldSec);
  s.predictability = 0.08;
  if (!isUncrewedHighG) s.cradleLintedTimer = cfg.evasiveDurationSec;

  // Slash hostile Track Lock immediately.
  applyTrackBleed(state, shipId, cfg.evasiveLockSlash);

  // Deterministic heat, structural strain, hull shear, drive failure, and crew G-load injuries.
  s.evasiveUses++;
  const overUses = Math.max(0, s.evasiveUses - cfg.evasiveSafeUses);
  const strainAdd = cfg.evasiveStrainPerUse * (1 + overUses * cfg.evasiveRepeatStrainMul);
  s.driveHeat = clamp(s.driveHeat + cfg.evasiveHeatPerUse * (1 + overUses * 0.35), 0, 2);
  s.structuralStrain = clamp(s.structuralStrain + strainAdd, 0, 3);
  s.needsRepair = true;

  let hullDamage = 0;
  let driveFailed = false;
  let crewInjured = false;
  let incapacitated = false;
  if (overUses > 0 && !isUncrewedHighG) {
    hullDamage = clamp(cfg.evasiveRepeatHullDmg * overUses, 0, 0.9);
    s.hull = clamp(s.hull - hullDamage, 0, 1);
    if (s.hull <= 0) {
      s.alive = false;
      s.maneuverHoldTimer = 0;
      s.maneuverEnergy = 0;
      clearShipLocks(state, shipId);
    }
  }
  if (s.structuralStrain >= cfg.driveFailStrain) {
    s.driveOk = false;
    driveFailed = true;
  }

  if (!isUncrewedHighG) {
    const tolMul = s.crewKind === 'bio'
      ? cfg.evasiveBioGLimitMul
      : (s.isFighter ? cfg.evasiveFighterGLimitMul : 1.0);
    const gAdd = (cfg.evasiveGLoadPerUse * (1 + overUses * cfg.evasiveRepeatGLoadMul)) / tolMul;
    s.crewGLoad = clamp(s.crewGLoad + gAdd, 0, 3);
    s.needsMedical = true;
    if (s.crewGLoad > cfg.gEfficiencyLossStart) {
      crewInjured = true;
      const effFromG = clamp(1 - (s.crewGLoad - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1);
      s.stationEfficiency = Math.min(s.stationEfficiency, effFromG);
    }
    if (s.crewGLoad >= cfg.gIncapThreshold) {
      s.crewIncapacitated = true;
      incapacitated = true;
    }
  }

  return {
    ok: true,
    evadeDir,
    impulseAccel: burnAccel,
    deltaV,
    evasiveUses: s.evasiveUses,
    hazardous: overUses > 0,
    cradleLinted: !isUncrewedHighG,
    hull: s.hull,
    destroyed: !s.alive,
    hullDamage,
    driveHeat: s.driveHeat,
    structuralStrain: s.structuralStrain,
    crewGLoad: s.crewGLoad,
    bioStress: s.crewKind === 'bio' ? s.crewGLoad : 0,
    stationEfficiency: s.stationEfficiency,
    driveFailed,
    crewInjured,
    incapacitated,
  };
}

export function applyCare(state, shipId, { repaired = false, medical = false } = {}) {
  const s = state?.ships && Object.hasOwn(state.ships, shipId) ? state.ships[shipId] : null;
  if (!s) return { ok: false, reason: 'Unknown ship.' };
  if (!s.alive) return { ok: false, reason: 'Ship is destroyed.' };
  const cfg = state.cfg;
  const isUncrewedHighG = s.isDrone || s.crewKind === 'digital';
  const didCare = !!repaired || (!!medical && !isUncrewedHighG);
  if (repaired) {
    s.structuralStrain = Math.max(0, s.structuralStrain - 1.0);
    s.driveHeat = Math.max(0, s.driveHeat - 0.8);
    if (s.structuralStrain < cfg.driveFailStrain) s.driveOk = true;
    // Stay flagged for repair if one more normal burn would immediately fail the drive.
    s.needsRepair = s.structuralStrain + cfg.evasiveStrainPerUse >= cfg.driveFailStrain;
  }
  if (medical && !isUncrewedHighG) {
    s.crewGLoad = Math.max(0, s.crewGLoad - 1.0);
    s.crewIncapacitated = s.crewGLoad >= cfg.gIncapThreshold;
    const gEff = s.crewGLoad > cfg.gEfficiencyLossStart
      ? clamp(1 - (s.crewGLoad - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1)
      : 1;
    s.stationEfficiency = Math.min(s.baseStationEfficiency ?? 1, gEff);
    const tolMul = s.crewKind === 'bio'
      ? cfg.evasiveBioGLimitMul
      : (s.isFighter ? cfg.evasiveFighterGLimitMul : 1.0);
    const nextNormalG = s.crewGLoad + cfg.evasiveGLoadPerUse / tolMul;
    s.needsMedical = s.crewIncapacitated || nextNormalG >= cfg.gIncapThreshold;
  }
  // Combined block resets ONLY evasiveUses when both relevant flags are clear.
  const medClear = isUncrewedHighG || (!s.needsMedical && !s.crewIncapacitated);
  if (didCare && s.driveOk && !s.needsRepair && medClear) {
    s.evasiveUses = 0;
  }
  return {
    ok: true,
    evasiveUses: s.evasiveUses,
    needsRepair: s.needsRepair,
    needsMedical: s.needsMedical,
    structuralStrain: s.structuralStrain,
    crewGLoad: s.crewGLoad,
    bioStress: s.crewKind === 'bio' ? s.crewGLoad : 0,
    stationEfficiency: s.stationEfficiency,
    driveOk: s.driveOk,
    crewIncapacitated: s.crewIncapacitated,
  };
}

export function canVtolSnap(state, shipId) {
  const s = state?.ships && Object.hasOwn(state.ships, shipId) ? state.ships[shipId] : null;
  if (!s) return { ok: false, reason: 'Unknown ship.' };
  if (!s.alive) return { ok: false, reason: 'Ship is destroyed.' };
  if (!s.hasVtol) return { ok: false, reason: 'Ship is not fitted with VTOL variable thrusters.' };
  if (isCrewIncap(s)) return { ok: false, reason: 'Crew is incapacitated.' };
  if (!s.isDrone && s.crewKind !== 'digital' && s.crewCount <= 0) {
    return { ok: false, reason: 'No crew aboard.' };
  }
  if (!s.driveOk) return { ok: false, reason: 'Drive is offline.' };
  if (s.driveHeat >= 1.8) return { ok: false, reason: 'Drive is overheated.' };
  if (s.cradleLintedTimer > 0) return { ok: false, reason: 'Crew strapped in cradles during emergency burn.' };
  if (s.vtolCooldown > 0) return { ok: false, reason: 'VTOL vector pods are resetting.' };
  const lateralAccel = s.maxAccel * state.cfg.vtolLateralRatio;
  return { ok: true, lateralAccel, vtolCooldown: s.vtolCooldown };
}

// Pure VTOL variable-thruster lateral vector snap (small/medium retrofits).
// Pivots drive vector without rotating bow heading s.n, keeping bow weapons locked on target
// while bleeding hostile Track Lock at 1.6x normal maneuver bleed at the cost of drive heat,
// exposed gimbal trunnion strain, and lateral Cradle G-load.
export function triggerVtolSnap(state, shipId, dir = 'port', opts = {}) {
  const check = canVtolSnap(state, shipId);
  if (!check.ok) return { ok: false, reason: check.reason };
  const cfg = state.cfg;
  const s = state.ships[shipId];
  const bow = unit3(s.n, [1, 0, 0]);
  const up = unit3(s.up, [0, 1, 0]);
  let port = cross3(up, bow);
  if (Math.hypot(port[0], port[1], port[2]) < 1e-4) port = cross3([0, 0, 1], bow);
  port = unit3(port, [0, 0, 1]);

  let snapDir;
  if (dir === 'port') {
    snapDir = port;
  } else if (dir === 'starboard' || dir === 'stbd') {
    snapDir = [-port[0] + 0, -port[1] + 0, -port[2] + 0];
  } else if (dir === 'brake' || dir === 'reverse') {
    snapDir = [-bow[0] + 0, -bow[1] + 0, -bow[2] + 0];
  } else if (isV3(dir)) {
    if (opts.allowReverse) {
      snapDir = unit3(dir, port);
    } else {
      // Project perpendicular to bow so weapons stay aligned while snapping laterally.
      const along = dot3(dir, bow);
      const lat = [dir[0] - bow[0] * along, dir[1] - bow[1] * along, dir[2] - bow[2] * along];
      snapDir = Math.hypot(lat[0], lat[1], lat[2]) > 1e-4 ? unit3(lat) : port;
    }
  } else {
    return { ok: false, reason: 'Invalid VTOL snap direction.' };
  }
  snapDir = [snapDir[0] + 0, snapDir[1] + 0, snapDir[2] + 0];

  const lateralAccel = s.maxAccel * cfg.vtolLateralRatio;
  const deltaV = lateralAccel * cfg.vtolSnapDurationSec;
  // Clean lateral deltaV impulse — bow heading s.n and up s.up stay strictly locked on target!
  s.v = [s.v[0] + snapDir[0] * deltaV, s.v[1] + snapDir[1] * deltaV, s.v[2] + snapDir[2] * deltaV];
  s.a = [0, 0, 0];
  s.aFiltered = [0, 0, 0];
  s.vtolCooldown = cfg.vtolSnapCooldownSec;
  s.maneuverHoldTimer = Math.max(s.maneuverHoldTimer, cfg.vtolSnapHoldSec);
  s.predictability = Math.min(s.predictability, 0.22);

  // Bleed hostile Track Lock 1.6x faster than a standard maneuver threshold crossing.
  const bleedFrac = clamp(cfg.maneuverBleedFrac * cfg.vtolSnapBleedMul, 0, 0.9);
  applyTrackBleed(state, shipId, bleedFrac);

  // Real engineering trade-offs: drive heat spike, exposed gimbal trunnion strain, and lateral G-load.
  s.driveHeat = clamp(s.driveHeat + cfg.vtolSnapHeatAdd, 0, 2);
  s.structuralStrain = clamp(s.structuralStrain + cfg.vtolSnapGimbalStrain, 0, 3);
  let driveFailed = false;
  let crewInjured = false;
  let incapacitated = false;
  if (s.structuralStrain >= cfg.driveFailStrain) {
    s.driveOk = false;
    s.needsRepair = true;
    driveFailed = true;
  } else if (s.structuralStrain + cfg.evasiveStrainPerUse >= cfg.driveFailStrain) {
    s.needsRepair = true;
  }

  const isUncrewedHighG = s.isDrone || s.crewKind === 'digital';
  if (!isUncrewedHighG) {
    const tolMul = s.crewKind === 'bio'
      ? cfg.evasiveBioGLimitMul
      : (s.isFighter ? cfg.evasiveFighterGLimitMul : 1.0);
    const gAdd = cfg.vtolSnapGLoadAdd / tolMul;
    s.crewGLoad = clamp(s.crewGLoad + gAdd, 0, 3);
    if (s.crewGLoad > cfg.gEfficiencyLossStart) {
      crewInjured = true;
      const effFromG = clamp(1 - (s.crewGLoad - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1);
      s.stationEfficiency = Math.min(s.stationEfficiency, effFromG);
    }
    if (s.crewGLoad >= cfg.gIncapThreshold) {
      s.crewIncapacitated = true;
      s.needsMedical = true;
      incapacitated = true;
    }
  }

  return {
    ok: true,
    snapDir,
    bowLocked: true,
    bowHeading: s.n.slice(),
    lateralAccel,
    deltaV,
    bleedFrac,
    vtolCooldown: s.vtolCooldown,
    driveHeat: s.driveHeat,
    structuralStrain: s.structuralStrain,
    crewGLoad: s.crewGLoad,
    stationEfficiency: s.stationEfficiency,
    driveFailed,
    crewInjured,
    incapacitated,
  };
}

// Open a Firing Solution timing window aligned with gate.js (read 0..3).
export function openFiringSolution(state, shooterId, targetId, weapons = undefined, opts = {}) {
  const shooter = state?.ships && Object.hasOwn(state.ships, shooterId) ? state.ships[shooterId] : null;
  const target = state?.ships && Object.hasOwn(state.ships, targetId) ? state.ships[targetId] : null;
  if (!shooter?.alive || !target?.alive) return { ok: false, reason: 'Shooter or target is unavailable.' };
  if (shooterId === targetId || shooter.side === target.side) {
    return { ok: false, reason: 'Target must be a hostile ship.' };
  }
  if (!shooter.isDrone && shooter.crewKind !== 'digital' && shooter.crewIncapacitated) {
    return { ok: false, reason: 'Crew is incapacitated.' };
  }
  if (shooter.cradleLintedTimer > 0) {
    return { ok: false, reason: 'Crew strapped in cradles (modules Linted during emergency burn).' };
  }
  const cfg = state.cfg;
  let list;
  if (weapons === undefined || weapons === null) {
    list = [{ id: 'main', harm: 1, speed: shooter.projSpeed || 8000 }];
  } else {
    const cleaned = Array.isArray(weapons)
      ? weapons.filter((w) => isObj(w)).map((w, i) => ({
        id: typeof w.id === 'string' && w.id ? w.id : `w${i}`,
        harm: Number.isFinite(w.harm) && w.harm >= 0 ? w.harm : 1,
        speed: Number.isFinite(w.speed) && w.speed > 0 ? w.speed : (shooter.projSpeed || 8000),
      }))
      : [];
    if (!cleaned.length) {
      return { ok: false, reason: 'No operational weapons available.' };
    }
    list = cleaned;
  }

  const lock = getTrackLock(state, shooterId, targetId);
  const inc = maxIncomingTrack(state, shooterId);
  const evCheck = canEmergencyEvade(state, shooterId);
  const projOpts = { inheritVelocity: opts.inheritVelocity ?? cfg.leadInheritVelocity };

  const weaponLeads = list.map((w) => projectTarget(shooter, target, w.speed, lock, cfg, projOpts));
  let primaryIdx = 0;
  for (let i = 1; i < list.length; i++) {
    if (list[i].harm > list[primaryIdx].harm
      || (list[i].harm === list[primaryIdx].harm && list[i].speed < list[primaryIdx].speed)) {
      primaryIdx = i;
    }
  }
  const lead = weaponLeads[primaryIdx];

  const curSeq = Number.isSafeInteger(state.windowSeq) && state.windowSeq >= 0 && state.windowSeq <= 1e9
    ? state.windowSeq : 0;
  const hasOptSeq = Number.isSafeInteger(opts.windowSeq) && opts.windowSeq >= 0 && opts.windowSeq <= 1e9;
  const seq = hasOptSeq ? opts.windowSeq : (curSeq + 1);
  if (!hasOptSeq && (Number.isSafeInteger(state.windowSeq) || state.windowSeq === undefined)) {
    state.windowSeq = seq;
  } else if (hasOptSeq && (Number.isSafeInteger(state.windowSeq) || state.windowSeq === undefined)) {
    state.windowSeq = Math.max(curSeq, seq);
  }

  const winSeed = (
    Math.floor(opts.seed ?? state.seed)
    ^ Math.round(state.t * 1000)
    ^ Math.imul(seq, 2654435761)
    ^ fnv1a(String(shooterId))
    ^ Math.imul(fnv1a(String(targetId)), 37)
  ) >>> 0;
  const rng = makeRng(winSeed);
  const w0 = TAU / cfg.windowPassSec;
  const baseHalf = Number.isFinite(opts.half) && opts.half > 0 ? opts.half : cfg.windowBaseHalf;
  // Matches gate.js: enemy read narrows your window; your Track Lock & captain skill widen it.
  const wide = baseHalf * 0.55 * w0
    * (1 - cfg.windowReadShrink * inc.readLevel)
    * (1 + lock * cfg.windowTrackWiden)
    * (1 + shooter.captainSkill * cfg.captainWindowBonus)
    * shooter.stationEfficiency;
  // Deterministic random window bearing on the Optical Glass ring on every regeneration (>= 1.1 rad from prior gate).
  const prevZone = Number.isFinite(opts.prevZone) && opts.prevZone >= 0 && opts.prevZone < TAU
    ? opts.prevZone
    : (Number.isFinite(shooter.lastWindowAngle) ? shooter.lastWindowAngle : null);
  const MIN_ZONE_SEP = 1.1;
  let zone = rng() * TAU;
  if (prevZone !== null && Math.abs(wrapAngle(zone - prevZone)) < MIN_ZONE_SEP) {
    zone = ((prevZone + MIN_ZONE_SEP + rng() * (TAU - 2 * MIN_ZONE_SEP)) % TAU + TAU) % TAU;
  }
  shooter.lastWindowAngle = zone;

  const n = list.length;
  const spread = Math.max(0.2, (2 * wide + 0.4) / TAU);
  const offsets = Array.from({ length: n }, (_, i) => (
    n < 2 ? 0 : (i / (n - 1) - 0.5) * spread + (i && i < n - 1 ? (rng() - 0.5) * spread * 0.5 / n : 0)
  ));
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  const speed = offsets.map((q) => w0 * (1 + q));
  const rawBestPass = rng() < 0.2 ? 0 : rng() < 0.5 ? 1 : 2;
  const bestPass = clamp(rawBestPass, 0, Math.max(0, (cfg.windowPasses | 0) - 1));
  const best = cfg.windowLeadSec + cfg.windowPassSec * bestPass;
  const end = cfg.windowLeadSec + cfg.windowPassSec * (Math.max(1, cfg.windowPasses | 0) - 1) + cfg.windowPassSec * 0.5;
  const readArcs = {
    ...trackArcMetrics(lock, inc.trackLock, evCheck.ok, cfg),
    projectedLead: lead.projectedLead,
    projectedPath: lead.projectedPath,
    aimPoint: lead.aimPoint,
    leadError: lead.leadError,
    precisionFactor: lead.precisionFactor,
    reachable: lead.reachable,
    tFlight: lead.tFlight,
  };

  return {
    ok: true,
    label: SOLUTION_LABELS.meterName,
    solutionFound: readArcs.solutionFound,
    statusText: readArcs.statusText,
    shooterId,
    targetId,
    trackLock: lock,
    readLevel: lock * 3,
    gateRead: Math.round(lock * 3),
    enemyRead: inc.readLevel,
    weapons: list,
    weaponLeads,
    primaryWeaponIdx: primaryIdx,
    n,
    zone,
    windowAngle: zone,
    windowSeq: seq,
    wide,
    speed,
    bestPass,
    idealT: best,
    end,
    lead,
    readArcs,
    cfg: {
      windowLeadSec: cfg.windowLeadSec,
      windowPassSec: cfg.windowPassSec,
      windowPasses: Math.max(1, cfg.windowPasses | 0),
      windowNarrowPerPass: cfg.windowNarrowPerPass,
      windowHitBonusMax: cfg.windowHitBonusMax,
      windowSubsystemBonusMax: cfg.windowSubsystemBonusMax,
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

// Instantaneous Optical Glass needle bearing for weapon i at second T (converges inside [zone - w, zone + w] at T = idealT).
export function needleAngleAt(win, weaponIdx, T) {
  if (!win?.ok || !Number.isInteger(weaponIdx) || weaponIdx < 0 || weaponIdx >= win.n || !Number.isFinite(T)) {
    return null;
  }
  const zone = Number.isFinite(win.zone) ? win.zone : 0;
  const offset = wrapAngle(win.speed[weaponIdx] * (T - win.idealT));
  const width = Math.max(1e-6, windowWidthAt(win, T));
  const angle = ((zone + offset) % TAU + TAU) % TAU;
  return {
    angle,
    offset,
    width,
    inside: Math.abs(offset) <= width,
  };
}

// Evaluate a click at second T inside an open Firing Solution window.
// Bonuses are hit probability + subsystem/weak-spot precision (no magic plate penetration).
export function evaluateSolution(win, T) {
  if (!win?.ok) return { ok: false, reason: 'Invalid Firing Solution window.' };
  const t = Number.isFinite(T) ? T : win.end + 1;
  const solutionFound = win.solutionFound !== undefined
    ? !!win.solutionFound
    : win.trackLock >= DEFAULTS.solutionFoundThreshold;
  const statusText = typeof win.statusText === 'string' && win.statusText
    ? win.statusText
    : (solutionFound ? SOLUTION_LABELS.lockedText : SOLUTION_LABELS.acquiringText);
  if (t < 0 || t > win.end) {
    return {
      ok: true,
      label: SOLUTION_LABELS.meterName,
      solutionFound,
      statusText,
      T: t,
      outOfBounds: true,
      reachable: !!win.lead?.reachable,
      aligned: new Array(win.n).fill(0),
      hitCount: 0,
      share: 0,
      perfect: false,
      trackLock: win.trackLock,
      gateRead: win.gateRead,
      precisionFactor: 0,
      hitBonus: 0,
      subsystemPrecisionBonus: 0,
      idealT: win.idealT,
      errorSec: Math.abs(t - win.idealT),
    };
  }
  const w = Math.max(1e-6, windowWidthAt(win, t));
  const aligned = new Array(win.n);
  let totalHarm = 0;
  let gotHarm = 0;
  let weightedPrecision = 0;
  let reachableHarm = 0;
  let hitCount = 0;
  for (let i = 0; i < win.n; i++) {
    const off = wrapAngle(win.speed[i] * (t - win.idealT));
    const q = Math.abs(off) / w;
    const share = q > 1 ? 0 : 1 - 0.24 * q * q;
    const harm = win.weapons[i].harm;
    const wl = win.weaponLeads?.[i] ?? win.lead;
    const wReach = wl?.reachable !== false;
    const wPrec = wReach ? (wl?.precisionFactor ?? 1) : 0;
    aligned[i] = wReach ? share : 0;
    totalHarm += harm;
    if (wReach) {
      if (share > 0) hitCount++;
      gotHarm += share * harm;
      weightedPrecision += share * harm * wPrec;
      reachableHarm += share * harm;
    }
  }
  const share = totalHarm > 0 ? gotHarm / totalHarm : 0;
  const precisionFactor = gotHarm > 0 ? weightedPrecision / gotHarm : 0;
  const reachable = gotHarm > 0 ? reachableHarm > 0 : (win.lead?.reachable !== false);
  const perfect = reachable && hitCount === win.n && win.n >= 1 && share >= 0.99;
  const lock = win.trackLock;
  const hitBonus = reachable ? share * lock * precisionFactor * win.cfg.windowHitBonusMax : 0;
  const subsystemPrecisionBonus = reachable
    ? clamp(share * lock * precisionFactor * win.cfg.windowSubsystemBonusMax * (perfect ? 1.15 : 1.0), 0, win.cfg.windowSubsystemBonusMax)
    : 0;
  return {
    ok: true,
    label: SOLUTION_LABELS.meterName,
    solutionFound,
    statusText,
    T: t,
    outOfBounds: false,
    reachable,
    aligned,
    hitCount,
    share,
    perfect,
    trackLock: lock,
    gateRead: win.gateRead,
    precisionFactor,
    hitBonus,
    subsystemPrecisionBonus,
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
  if (!isObj(data) || data.v !== 1 || !isObj(data.ships) || !Array.isArray(data.order)
    || !isObj(data.trackLock) || !isObj(data.cfg) || !isObj(data.engaged)) {
    return { ok: false, reason: 'Invalid firing-solution save structure.' };
  }
  if (!Number.isFinite(data.t) || data.t < 0 || !Number.isFinite(data.seed)
    || !Number.isInteger(data.evadeCount) || data.evadeCount < 0) {
    return { ok: false, reason: 'Invalid firing-solution save numeric metadata.' };
  }
  if (data.windowSeq === undefined) data.windowSeq = 0;
  if (!Number.isSafeInteger(data.windowSeq) || data.windowSeq < 0 || data.windowSeq > 1e9) {
    return { ok: false, reason: 'Invalid firing-solution save windowSeq.' };
  }
  if (typeof data.cfg.leadInheritVelocity !== 'boolean') {
    return { ok: false, reason: 'Invalid firing-solution cfg field: leadInheritVelocity.' };
  }
  for (const k of ALL_NUMERIC_CFG_KEYS) {
    if (!isValidCfgValue(k, data.cfg[k])) {
      return { ok: false, reason: `Invalid firing-solution cfg field: ${k}.` };
    }
  }
  if (data.cfg.difficultyMin > data.cfg.difficultyMax) {
    return { ok: false, reason: 'Invalid firing-solution cfg range: difficultyMin > difficultyMax.' };
  }
  const shipKeys = Object.keys(data.ships);
  const seenOrder = new Set();
  for (const id of data.order) {
    if (typeof id !== 'string' || !id || id === '__proto__' || (id in Object.prototype)
      || seenOrder.has(id) || !Object.hasOwn(data.ships, id) || !isObj(data.ships[id])) {
      return { ok: false, reason: `Invalid or duplicate order entry: ${id}.` };
    }
    seenOrder.add(id);
  }
  if (seenOrder.size !== shipKeys.length
    || Object.keys(data.trackLock).length !== seenOrder.size
    || Object.keys(data.engaged).length !== seenOrder.size) {
    return { ok: false, reason: 'Order list does not match ships/trackLock/engaged tables 1-to-1.' };
  }
  for (const id of data.order) {
    const s = data.ships[id];
    const row = Object.hasOwn(data.trackLock, id) ? data.trackLock[id] : null;
    const eng = Object.hasOwn(data.engaged, id) ? data.engaged[id] : undefined;
    if (!isObj(row) || (eng !== null && !Array.isArray(eng))) {
      return { ok: false, reason: `Invalid firing-solution save references for ship ${id}.` };
    }
    if (!isV3(s.p) || !isV3(s.v) || !isV3(s.a) || !isV3(s.n) || !isV3(s.up)) {
      return { ok: false, reason: `Invalid kinematic vector for ship ${id}.` };
    }
    if (s.aFiltered !== undefined && !isV3(s.aFiltered)) {
      return { ok: false, reason: `Invalid aFiltered vector for ship ${id}.` };
    }
    if (s.lastEvasiveDir !== null && s.lastEvasiveDir !== undefined && !isV3(s.lastEvasiveDir)) {
      return { ok: false, reason: `Invalid lastEvasiveDir for ship ${id}.` };
    }
    const requiredNums = [
      'cls', 'tonnes', 'radius', 'sensorRating', 'projSpeed', 'maxAccel', 'maxTurn', 'crewCount',
      'captainSkill', 'predictability', 'stationEfficiency', 'hull',
      'tacticCycles', 'graceTimer', 'tacticBleedCooldown', 'tacticSwitchHeat',
      'maneuverEnergy', 'maneuverHoldTimer', 'evasiveUses', 'evasiveCooldown',
      'evasiveGrace', 'cradleLintedTimer', 'driveHeat', 'structuralStrain', 'crewGLoad',
      'lastEvasiveAccel',
    ];
    for (const fk of requiredNums) {
      if (!Number.isFinite(s[fk])) {
        return { ok: false, reason: `Invalid ship scalar ${id}.${fk}.` };
      }
    }
    if (s.hasVtol === undefined) s.hasVtol = false;
    if (s.vtolCooldown === undefined) s.vtolCooldown = 0;
    if (s.lastWindowAngle === undefined) s.lastWindowAngle = null;
    if (typeof s.hasVtol !== 'boolean' || !Number.isFinite(s.vtolCooldown) || s.vtolCooldown < 0) {
      return { ok: false, reason: `Invalid VTOL state for ship ${id}.` };
    }
    if (s.lastWindowAngle !== null && (!Number.isFinite(s.lastWindowAngle) || s.lastWindowAngle < 0 || s.lastWindowAngle >= TAU)) {
      return { ok: false, reason: `Invalid lastWindowAngle for ship ${id}.` };
    }
    if (s.id !== id || typeof s.tactic !== 'string' || !s.tactic
      || typeof s.role !== 'string' || !s.role
      || s.cls < 0 || s.maxAccel <= 0 || s.maxTurn <= 0 || s.tonnes <= 0 || s.radius <= 0
      || s.sensorRating <= 0 || s.projSpeed <= 0
      || s.captainSkill < 0 || s.captainSkill > 5
      || s.crewCount < 0 || !Number.isInteger(s.tacticCycles) || s.tacticCycles < 0
      || !Number.isInteger(s.evasiveUses) || s.evasiveUses < 0
      || s.predictability < 0 || s.predictability > 1
      || s.stationEfficiency < 0 || s.stationEfficiency > 1
      || s.hull < 0 || s.hull > 1
      || s.graceTimer < 0 || s.tacticBleedCooldown < 0 || s.tacticSwitchHeat < 0
      || s.maneuverEnergy < 0 || s.maneuverHoldTimer < 0
      || s.evasiveCooldown < 0 || s.evasiveGrace < 0 || s.cradleLintedTimer < 0
      || s.lastEvasiveAccel < 0
      || s.driveHeat < 0 || s.driveHeat > 2
      || s.structuralStrain < 0 || s.structuralStrain > 3
      || s.crewGLoad < 0 || s.crewGLoad > 3
      || (s.screeningFor !== null && s.screeningFor !== undefined
        && (typeof s.screeningFor !== 'string' || s.screeningFor === id || !Object.hasOwn(data.ships, s.screeningFor)))) {
      return { ok: false, reason: `Invalid ship metadata for ${id}.` };
    }
    if (Array.isArray(eng)) {
      for (const tid of eng) {
        if (typeof tid !== 'string' || tid === id || !Object.hasOwn(data.ships, tid)) {
          return { ok: false, reason: `Invalid engaged reference ${id}->${tid}.` };
        }
      }
    }
    if (typeof s.alive !== 'boolean' || typeof s.driveOk !== 'boolean' || typeof s.crewIncapacitated !== 'boolean'
      || typeof s.needsRepair !== 'boolean' || typeof s.needsMedical !== 'boolean'
      || typeof s.isDrone !== 'boolean' || typeof s.isFighter !== 'boolean'
      || (s.alive && s.hull <= 0)
      || (s.driveOk && s.structuralStrain >= data.cfg.driveFailStrain)
      || (s.crewKind !== 'human' && s.crewKind !== 'bio' && s.crewKind !== 'digital' && s.crewKind !== 'drone')
      || s.isDrone !== (s.crewKind === 'drone')
      || ((s.isDrone || s.crewKind === 'digital') && s.crewIncapacitated)
      || (!s.isDrone && s.crewKind !== 'digital' && !s.crewIncapacitated && s.crewGLoad >= data.cfg.gIncapThreshold)
      || (s.baseStationEfficiency !== undefined && (!Number.isFinite(s.baseStationEfficiency) || s.baseStationEfficiency < 0.25 || s.baseStationEfficiency > 1))
      || s.side === undefined || s.side === null) {
      return { ok: false, reason: `Invalid ship flags for ${id}.` };
    }
    for (const [tid, val] of Object.entries(row)) {
      if (tid === id || !Number.isFinite(val) || val < 0 || val > 1 || !Object.hasOwn(data.ships, tid)) {
        return { ok: false, reason: `Invalid trackLock entry ${id}->${tid}.` };
      }
    }
  }
  return { ok: true, state: data };
}
