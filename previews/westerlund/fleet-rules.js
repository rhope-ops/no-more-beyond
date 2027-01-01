// Fleet-count balance numbers (pure data, no logic). Every number is a sample and kept in one place for easy tuning.
// Keeps RULES_1 (first fleet count) unchanged alongside RULES_2 (second fleet count).
// Used only by fleet-fight.js and fleet-count.mjs; not loaded by any game page or live battle.

export const CLASSES = [
  'Fighter',
  'Corvette',
  'Frigate',
  'Cruiser',
  'Battlecruiser',
  'Dreadnought',
  'Sovereign',
];

// Upper length bound in metres for each class (index matches CLASSES).
export const CLASS_MAX_LEN = [60, 250, 500, 800, 1300, 2700, Infinity];

export const PENETRATION = {
  minRatio: 0.25, // x = depth / armor; below 0.25 zero damage gets through
  power: 3,       // below 1, damage share is x^3
};

export const DAMAGE_RULES = {
  maxHullShare: 1 / 3,  // a single hit takes at most 1/3 of full hull unless spinal from a larger class
  bigSpinalDodge: 0.50, // target dodges spinal shots from a larger class half the time
};

export const FACTION_RULES = {
  unionFleet: 'exu',
  unionStepDownBarrels: 3, // Union turrets with >= 3 barrels count one size smaller
  nmbFleet: 'nmb',
  nmbRateMult: 3.4,        // No More Beyond guns shoot 3.4x faster
};

export const CARRIERS = {
  minClass: 4,        // carriers start at Battlecruiser
  launchSeconds: 20,  // fighters leave over the first 20 s
  fallbackFighter: 'exu-P-fighter1',
  counts: {
    'exu-P-role7': 48,
    'exu-P-carrier1': 42,
    'jsn-R-role7': 30,
    'gfd-B-carrier1': 40,
    'spc-R-role7': 40,
    'cng-O-carrier1': 84,
    'cng-C-carrier1': 84,
    'mma-P-carrier1': 60,
    'nmb-P-carrier2': 36,
    'asi-A-carrier1': 60,
    'uic-R-role7': 28,
    'std-carrier': 40,
  },
};

// Standard 24-ship fleet composition (1 DN, 2 BC + 1 Carrier, 8 Cr, 12 Fr + fighters on top).
export const FLEET_MIX = {
  Dreadnought: 1,
  Battlecruiser: 2, // plus 1 carrier = 3 Battlecruisers total
  Carrier: 1,
  Cruiser: 8,
  Frigate: 12,
};

// Ship point values for Part E.8 (70-point fleet mix test).
export const POINTS = {
  Frigate: 1,
  Cruiser: 2,
  Battlecruiser: 6,
  Dreadnought: 24,
};

// === RULES_1: First fleet count (preserved verbatim for Proof 3) ===
export const RULES_1 = {
  name: 'RULES_1',
  CLASSES,
  CLASS_MAX_LEN,
  CLASS_STATS: [
    { name: 'Fighter',       hp: 4,     armor: 0.3, speed: 400, turn: 90,  maxTurret: 0, spinalTier: 0, extraTargets: 0, spreadPenalty: 0 },
    { name: 'Corvette',      hp: 30,    armor: 0.7, speed: 250, turn: 45,  maxTurret: 0, spinalTier: 0, extraTargets: 0, spreadPenalty: 0 },
    { name: 'Frigate',       hp: 130,   armor: 1.6, speed: 180, turn: 25,  maxTurret: 1, spinalTier: 1, extraTargets: 0, spreadPenalty: 0 },
    { name: 'Cruiser',       hp: 500,   armor: 3.0, speed: 120, turn: 12,  maxTurret: 1, spinalTier: 1, extraTargets: 2, spreadPenalty: 0.30 },
    { name: 'Battlecruiser', hp: 1900,  armor: 5.0, speed: 80,  turn: 6,   maxTurret: 2, spinalTier: 2, extraTargets: 3, spreadPenalty: 0.22 },
    { name: 'Dreadnought',   hp: 6500,  armor: 7.5, speed: 55,  turn: 3,   maxTurret: 2, spinalTier: 2, extraTargets: 5, spreadPenalty: 0.14 },
    { name: 'Sovereign',     hp: 26000, armor: 12,  speed: 30,  turn: 1.5, maxTurret: 3, spinalTier: 3, extraTargets: 8, spreadPenalty: 0.08 },
  ],
  SHIELD: {
    ratio: 0.40,
    regenSeconds: 150,
    regenDelay: 0,
    brokenStaysGone: false,
    fighterHoldSeconds: 3,
  },
  TURRET_GUNS: [
    { name: 'light',  maxBore: 1.0,      dmg: 1,   reload: 2,  depth: 1.2, reach: 3000,  turn: 60 },
    { name: 'medium', maxBore: 2.0,      dmg: 8,   reload: 5,  depth: 3.2, reach: 5000,  turn: 30 },
    { name: 'heavy',  maxBore: 3.6,      dmg: 45,  reload: 10, depth: 7.5, reach: 8000,  turn: 12 },
    { name: 'great',  maxBore: Infinity, dmg: 160, reload: 13, depth: 14,  reach: 12000, turn: 5 },
  ],
  SPINAL_GUNS: [
    { name: 'small',  maxBore: 1.6,      dmg: 12,   reload: 12, depth: 2.5, reach: 17000 },
    { name: 'medium', maxBore: 3.6,      dmg: 90,   reload: 20, depth: 6.5, reach: 17000 },
    { name: 'heavy',  maxBore: 10.0,     dmg: 600,  reload: 26, depth: 15,  reach: 17000 },
    { name: 'giant',  maxBore: Infinity, dmg: 3500, reload: 45, depth: 26,  reach: 17000 },
  ],
  PENETRATION,
  HIT_CHANCE: [
    [0.35, 0.80, 0.95, 1.00, 1.00, 1.00, 1.00],
    [0.06, 0.45, 0.80, 0.95, 1.00, 1.00, 1.00],
    [0.01, 0.15, 0.45, 0.75, 0.95, 1.00, 1.00],
    [0.00, 0.05, 0.20, 0.45, 0.75, 0.90, 1.00],
  ],
  DAMAGE_RULES,
  FACTION_RULES,
  POINT_DEFENSE: {
    reload: 2,
    torpStop: 0.40,
    reach: 3000,
    fighterDmg: 1,
    fighterDepth: 1.2,
    fighterHitSize: 0,
  },
  TORPEDO: {
    cellsPerTorp: 8,
    dmg: 900,
    depth: Infinity,
    ignoresArmor: true,
    launchInterval: 0.75,
    flightSeconds: 5,
    reach: 5000,
    speed: 1000,
    hitAtCrew5: 1.0,
  },
  CARRIERS,
  CREW: {
    enabled: false,
    defaultCrew: 5,
    hitBase: 1,
    hitPerLevel: 0,
    rangeLossAtFull: 0,
    hullFireBase: 1,
    hullFireScale: 0,
    switchBase: 0,
    switchCrewDiv: 1,
    switchScale: 0,
  },
  TURRET_HP: {
    enabled: false,
    hullPenThreshold: 0.5,
    bySize: [
      { hp: 6, armor: 0.5 },
      { hp: 25, armor: 1.5 },
      { hp: 90, armor: 3.0 },
      { hp: 1600, armor: 9.0 },
    ],
    pd: { hp: 10, armor: 1.0 },
  },
  AMBUSH: {
    startDist: 3000,
    sleepSeconds: 12,
    defenderShieldShare: 0.50,
    turretExtraTurnDeg: 180,
    torpBonusSeconds: 25,
    torpDamageMult: 1.5,
  },
  SIM: {
    dt: 0.25,
    startDist: 15000,
    maxSeconds: 1800,
    spinalConeDeg: 10,
    turretAimDeg: 15,
    cohesionDist: 2500,
    maxCohesionPull: 0.65,
    formationSpacing: 400,
    minSpreadHitMult: 0.05,
    initialCooldownShare: 0.5,
    probeRanges: [2500, 4500, 7500, 11000, 16000],
    optRangeDpsShare: 0.95,
    rangeCloseMult: 1.05,
    rangeBackMult: 0.85,
    backoffBack: 0.7,
    backoffSide: 0.5,
    orbitSide: 0.4,
    reverseSpeedMult: 1,
    hitAndRunRetreatDist: 25000,
    hitAndRunVolleySeconds: 2,
    salvoReachShare: 0.85,
    echelonDepth: [0, 4000, 4000, 3000, 1000, 0, 0],
    targetRefreshTicks: 4,
    fighterSpawnSpreadRad: 0.6,
    fighterSpawnOffset: 50,
    pdSelfTorpBias: 0.5,
  },
};

// === RULES_2: Second fleet count (Part B) ===
export const RULES_2 = {
  name: 'RULES_2',
  CLASSES,
  CLASS_MAX_LEN,
  CLASS_STATS: [
    { name: 'Fighter',       hp: 4,     armor: 0.3, speed: 600, turn: 90,  maxTurret: 0, spinalTier: 0, extraTargets: 0, spreadPenalty: 0 },
    { name: 'Corvette',      hp: 30,    armor: 0.7, speed: 250, turn: 45,  maxTurret: 0, spinalTier: 0, extraTargets: 0, spreadPenalty: 0 },
    { name: 'Frigate',       hp: 180,   armor: 1.6, speed: 210, turn: 25,  maxTurret: 1, spinalTier: 1, extraTargets: 0, spreadPenalty: 0 },
    { name: 'Cruiser',       hp: 500,   armor: 3.0, speed: 165, turn: 12,  maxTurret: 1, spinalTier: 1, extraTargets: 2, spreadPenalty: 0.30 },
    { name: 'Battlecruiser', hp: 1200,  armor: 5.0, speed: 140, turn: 6,   maxTurret: 2, spinalTier: 2, extraTargets: 3, spreadPenalty: 0.22 },
    { name: 'Dreadnought',   hp: 9000,  armor: 7.5, speed: 120, turn: 3,   maxTurret: 2, spinalTier: 2, extraTargets: 5, spreadPenalty: 0.14 },
    { name: 'Sovereign',     hp: 90000, armor: 14,  speed: 80,  turn: 1.5, maxTurret: 3, spinalTier: 3, extraTargets: 8, spreadPenalty: 0.08 },
  ],
  SHIELD: {
    ratio: 0.40,
    regenSeconds: 150,
    regenDelay: 8,         // regrows only after 8 s without a hit
    brokenStaysGone: true, // once broken, stays gone for the rest of the fight
    fighterHoldSeconds: 3,
  },
  TURRET_GUNS: [
    { name: 'light',  maxBore: 1.0,      dmg: 1,   reload: 1.35, depth: 1.2, reach: 3000,  turn: 60 },
    { name: 'medium', maxBore: 2.0,      dmg: 8,   reload: 3.3,  depth: 3.2, reach: 5000,  turn: 30 },
    { name: 'heavy',  maxBore: 3.6,      dmg: 45,  reload: 6.7,  depth: 7.5, reach: 8000,  turn: 12 },
    { name: 'great',  maxBore: Infinity, dmg: 160, reload: 4.0,  depth: 14,  reach: 12000, turn: 5 },
  ],
  SPINAL_GUNS: [
    { name: 'small',  maxBore: 1.6,      dmg: 50,   reload: 8,  depth: 3.0, reach: 17000 },
    { name: 'medium', maxBore: 3.6,      dmg: 90,   reload: 13, depth: 6.5, reach: 17000 },
    { name: 'large',  maxBore: 10.0,     dmg: 600,  reload: 17, depth: 15,  reach: 17000 },
    { name: 'giant',  maxBore: Infinity, dmg: 3500, reload: 30, depth: 26,  reach: 17000 },
  ],
  PENETRATION,
  HIT_CHANCE: [
    [0.35, 0.80, 0.95, 1.00, 1.00, 1.00, 1.00], // light / small spinal
    [0.06, 0.45, 0.80, 0.95, 1.00, 1.00, 1.00], // medium
    [0.01, 0.15, 0.45, 0.75, 0.95, 1.00, 1.00], // heavy / large spinal
    [0.00, 0.10, 0.40, 0.65, 0.90, 1.00, 1.00], // great / giant spinal (Part B.4)
  ],
  DAMAGE_RULES,
  FACTION_RULES,
  POINT_DEFENSE: {
    reload: 2,
    torpStop: 0.60,     // 60% per shot (Part B.6)
    reach: 5000,        // 5 km (Part B.6)
    fighterDmg: 1,
    fighterDepth: 1.2,
    fighterHitSize: 0,
  },
  TORPEDO: {
    cellsPerTorp: 8,
    dmg: 1300,          // Part B.6
    depth: 10,          // same depth law as guns
    ignoresArmor: false,
    launchInterval: 0.75,
    flightSeconds: 10,
    reach: 10000,       // 10 km
    speed: 1000,        // 1 km/s
    hitAtCrew5: 0.75,   // 75% find the target at crew 5
  },
  CARRIERS,
  CREW: {
    enabled: true,
    defaultCrew: 5,
    hitBase: 0.40,       // hit multiplier = 0.4 + 0.05 * crew
    hitPerLevel: 0.05,
    rangeLossAtFull: 0.50, // at full reach half of hits are left, straight line between
    hullFireBase: 0.40,  // shoots with 0.4 + 0.6 * hullShare
    hullFireScale: 0.60,
    switchBase: 7,       // new target costs (7 - crew / 2) * 0.6 s
    switchCrewDiv: 2,
    switchScale: 0.60,
  },
  TURRET_HP: {
    enabled: true,
    hullPenThreshold: 0.50, // gun doing < half harm to hull behind broken shield shoots turrets/PD
    bySize: [
      { hp: 6,    armor: 0.5 }, // light
      { hp: 25,   armor: 1.5 }, // medium
      { hp: 90,   armor: 3.0 }, // heavy
      { hp: 1600, armor: 9.0 }, // great
    ],
    pd: { hp: 10, armor: 1.0 },
  },
  AMBUSH: {
    startDist: 3000,          // attacker starts 3 km astern
    sleepSeconds: 12,         // target does not move or shoot for 12 s
    defenderShieldShare: 0.50,// defender shield starts at half
    turretExtraTurnDeg: 180,  // defender turrets need 180 deg of turn speed on top
    torpBonusSeconds: 25,     // torpedoes in first 25 s do 1.5x harm
    torpDamageMult: 1.5,
  },
  SIM: {
    dt: 0.25,
    startDist: 17000,          // 17 km (Part B.8)
    maxSeconds: 1800,
    spinalConeDeg: 10,
    turretAimDeg: 15,
    cohesionDist: 2500,
    maxCohesionPull: 0.65,
    formationSpacing: 400,
    minSpreadHitMult: 0.05,
    initialCooldownShare: 0.5,
    probeRanges: [2500, 4500, 7500, 11000, 16000],
    optRangeDpsShare: 0.95,
    rangeCloseMult: 1.05,
    rangeBackMult: 0.85,
    backoffBack: 0.7,
    backoffSide: 0.5,
    orbitSide: 0.4,
    reverseSpeedMult: 1 / 3,   // backwards at a third of top speed (Part B.8)
    hitAndRunRetreatDist: 25000, // run to 25 km, then return (Part D)
    hitAndRunVolleySeconds: 2,
    salvoReachShare: 0.85,     // common torpedo salvo when 85% are in reach (Part D)
    echelonDepth: [0, 4000, 4000, 3000, 1000, 0, 0], // Fr 4 km, Cr 3 km, BC 1 km behind DN/Sov (Part D)
    targetRefreshTicks: 4,
    fighterSpawnSpreadRad: 0.6,
    fighterSpawnOffset: 50,
    pdSelfTorpBias: 0.5,
  },
};

// Part C: Standard ship definitions (pure data; built into ship records by standardShipData() in fleet-fight.js).
// Each turret entry is { size (0..3), count }; spinals is { bore, count }; torps -> cells = torps * 8.
export const STANDARD_SHIP_SPECS = {
  Fighter:       { id: 'std-fighter',       name: 'Std Fighter',       len: 25,   spinals: [],                         turrets: [{ bore: 0.5, count: 2 }],                           torps: 0,  pd: 0,  fighters: 0 },
  Frigate:       { id: 'std-frigate',       name: 'Std Frigate',       len: 400,  spinals: [{ bore: 1.2, count: 2 }],  turrets: [{ bore: 0.5, count: 8 }],                           torps: 4,  pd: 4,  fighters: 0 },
  Cruiser:       { id: 'std-cruiser',       name: 'Std Cruiser',       len: 650,  spinals: [{ bore: 2.5, count: 1 }],  turrets: [{ bore: 1.5, count: 12 }],                          torps: 7,  pd: 6,  fighters: 0 },
  Battlecruiser: { id: 'std-battlecruiser', name: 'Std Battlecruiser', len: 1050, spinals: [{ bore: 6.0, count: 1 }],  turrets: [{ bore: 3.0, count: 10 }, { bore: 1.5, count: 4 }], torps: 8,  pd: 8,  fighters: 0 },
  Carrier:       { id: 'std-carrier',       name: 'Std Carrier',       len: 1050, spinals: [],                         turrets: [{ bore: 3.0, count: 10 }, { bore: 1.5, count: 4 }], torps: 8,  pd: 8,  fighters: 40 },
  Dreadnought:   { id: 'std-dreadnought',   name: 'Std Dreadnought',   len: 1800, spinals: [{ bore: 6.0, count: 1 }],  turrets: [{ bore: 3.0, count: 36 }],                          torps: 14, pd: 12, fighters: 0 },
  Sovereign:     { id: 'std-sovereign',     name: 'Std Sovereign',     len: 3200, spinals: [{ bore: 14.0, count: 1 }], turrets: [{ bore: 4.5, count: 48 }],                          torps: 30, pd: 36, fighters: 0 },
};

// Part D: Tactical plans (pure data). Each side evaluates candidate plans and plays its best response.
export const PLANS = {
  charge:        { name: 'charge',        move: 'charge',    formation: 'line',    torpMode: 'immediate', targetMode: 'nearest' },
  hold:          { name: 'hold',          move: 'hold',      formation: 'line',    torpMode: 'immediate', targetMode: 'nearest' },
  kite:          { name: 'kite',          move: 'kite',      formation: 'line',    torpMode: 'immediate', targetMode: 'nearest' },
  hitAndRun:     { name: 'hitAndRun',     move: 'hitAndRun', formation: 'line',    torpMode: 'immediate', targetMode: 'nearest' },
  chargeBig:     { name: 'chargeBig',     move: 'charge',    formation: 'echelon', torpMode: 'salvo',     targetMode: 'largest' },
  chargeSmall:   { name: 'chargeSmall',   move: 'charge',    formation: 'line',    torpMode: 'immediate', targetMode: 'smallest' },
  holdEchSalvoB: { name: 'holdEchSalvoB', move: 'hold',      formation: 'echelon', torpMode: 'salvo',     targetMode: 'largest' },
  holdEchSalvoS: { name: 'holdEchSalvoS', move: 'hold',      formation: 'echelon', torpMode: 'salvo',     targetMode: 'smallest' },
  holdImmSmall:  { name: 'holdImmSmall',  move: 'hold',      formation: 'echelon', torpMode: 'immediate', targetMode: 'smallest' },
  kiteBig:       { name: 'kiteBig',       move: 'kite',      formation: 'echelon', torpMode: 'immediate', targetMode: 'largest' },
  hitRunBig:     { name: 'hitRunBig',     move: 'hitAndRun', formation: 'echelon', torpMode: 'immediate', targetMode: 'largest' },
};

// Backward-compatible top-level exports bound to RULES_1
export const CLASS_STATS = RULES_1.CLASS_STATS;
export const SHIELD = RULES_1.SHIELD;
export const TURRET_GUNS = RULES_1.TURRET_GUNS;
export const SPINAL_GUNS = RULES_1.SPINAL_GUNS;
export const HIT_CHANCE = RULES_1.HIT_CHANCE;
export const POINT_DEFENSE = RULES_1.POINT_DEFENSE;
export const TORPEDO = RULES_1.TORPEDO;
export const SIM = RULES_1.SIM;
