// Fleet-count balance numbers (pure data, no logic). Every number is a sample and kept in one place for easy tuning.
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

// Per-class hull points, armor, movement (m/s, deg/s), turret size cap (0..3), spinal tier (0..3), extra targets.
export const CLASS_STATS = [
  { name: 'Fighter',       hp: 4,     armor: 0.3, speed: 400, turn: 90,  maxTurret: 0, spinalTier: 0, extraTargets: 0, spreadPenalty: 0 },
  { name: 'Corvette',      hp: 30,    armor: 0.7, speed: 250, turn: 45,  maxTurret: 0, spinalTier: 0, extraTargets: 0, spreadPenalty: 0 },
  { name: 'Frigate',       hp: 130,   armor: 1.6, speed: 180, turn: 25,  maxTurret: 1, spinalTier: 1, extraTargets: 0, spreadPenalty: 0 },
  { name: 'Cruiser',       hp: 500,   armor: 3.0, speed: 120, turn: 12,  maxTurret: 1, spinalTier: 1, extraTargets: 2, spreadPenalty: 0.30 },
  { name: 'Battlecruiser', hp: 1900,  armor: 5.0, speed: 80,  turn: 6,   maxTurret: 2, spinalTier: 2, extraTargets: 3, spreadPenalty: 0.22 },
  { name: 'Dreadnought',   hp: 6500,  armor: 7.5, speed: 55,  turn: 3,   maxTurret: 2, spinalTier: 2, extraTargets: 5, spreadPenalty: 0.14 },
  { name: 'Sovereign',     hp: 26000, armor: 12,  speed: 30,  turn: 1.5, maxTurret: 3, spinalTier: 3, extraTargets: 8, spreadPenalty: 0.08 },
];

export const SHIELD = {
  ratio: 0.40,           // shield capacity as a share of hull points
  regenSeconds: 150,     // seconds to regrow full shield (non-fighters)
  fighterHoldSeconds: 3, // fighter shield lasts 3 s after first hit, then is gone
};

// Turret and hull guns (one barrel): damage, reload (s), depth, reach (m), turn (deg/s).
export const TURRET_GUNS = [
  { name: 'light',  maxBore: 1.0,      dmg: 1,   reload: 2,  depth: 1.2, reach: 3000,  turn: 60 },
  { name: 'medium', maxBore: 2.0,      dmg: 8,   reload: 5,  depth: 3.2, reach: 5000,  turn: 30 },
  { name: 'heavy',  maxBore: 3.6,      dmg: 45,  reload: 10, depth: 7.5, reach: 8000,  turn: 12 },
  { name: 'great',  maxBore: Infinity, dmg: 160, reload: 13, depth: 14,  reach: 12000, turn: 5 },
];

// Fixed spinal guns (kind spine or beam): reach 17 km, aimed with the whole ship.
export const SPINAL_GUNS = [
  { name: 'small',  maxBore: 1.6,      dmg: 12,   reload: 12, depth: 2.5, reach: 17000 },
  { name: 'medium', maxBore: 3.6,      dmg: 90,   reload: 20, depth: 6.5, reach: 17000 },
  { name: 'heavy',  maxBore: 10.0,     dmg: 600,  reload: 26, depth: 15,  reach: 17000 },
  { name: 'giant',  maxBore: Infinity, dmg: 3500, reload: 45, depth: 26,  reach: 17000 },
];

export const PENETRATION = {
  minRatio: 0.25, // x = depth / armor; below 0.25 zero damage gets through
  power: 3,       // below 1, damage share is x^3
};

// Chance to hit by gun size (0..3, shared by turret and spinal tiers) against target class (0..6).
export const HIT_CHANCE = [
  [0.35, 0.80, 0.95, 1.00, 1.00, 1.00, 1.00], // light / small spinal
  [0.06, 0.45, 0.80, 0.95, 1.00, 1.00, 1.00], // medium
  [0.01, 0.15, 0.45, 0.75, 0.95, 1.00, 1.00], // heavy
  [0.00, 0.05, 0.20, 0.45, 0.75, 0.90, 1.00], // great / giant spinal
];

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

export const POINT_DEFENSE = {
  reload: 2,          // one shot per 2 s per guard mount
  torpStop: 0.40,     // probability to destroy one torpedo
  reach: 3000,        // m (light gun reach)
  fighterDmg: 1,      // light gun damage against fighters
  fighterDepth: 1.2,  // light gun depth against fighters
  fighterHitSize: 0,  // uses light gun hit chance (0.35 vs Fighter)
};

export const TORPEDO = {
  cellsPerTorp: 8,
  dmg: 900,
  launchInterval: 0.75, // s between launches per ship
  flightSeconds: 5,     // s for 5 km -> 1000 m/s
  reach: 5000,          // m
  speed: 1000,          // m/s
};

export const CARRIERS = {
  minClass: 4,        // carriers start at Battlecruiser
  launchSeconds: 20,  // fighters leave over the first 20 s
  fallbackFighter: 'exu-P-fighter1',
  counts: {
    'exu-P-role7': 48,
    'jsn-R-role7': 30,
    'gfd-B-carrier1': 36,
    'spc-R-role7': 40,
    'cng-O-carrier1': 84,
    'mma-P-carrier1': 60,
  },
};

export const SIM = {
  dt: 0.25,                  // simulation step in seconds
  startDist: 15000,          // default starting separation in metres
  maxSeconds: 1800,          // battle time limit in seconds (30 min)
  spinalConeDeg: 10,         // half-angle in degrees within which a fixed spinal gun is aimed
  turretAimDeg: 15,          // turret tracking tolerance in degrees before firing
  cohesionDist: 2500,        // soft group cohesion radius for non-fighter warships (m)
  maxCohesionPull: 0.65,     // maximum steering blend toward group centroid
  formationSpacing: 400,     // lateral/vertical spacing between ships at start (m)
  minSpreadHitMult: 0.05,    // floor on spread hit multiplier
  initialCooldownShare: 0.5, // start weapons at half reload so discrete kill time matches continuous average
  probeRanges: [2500, 4500, 7500, 11000, 16000], // candidate optimal gun ranges (m; each * rangeCloseMult < gun reach)
  optRangeDpsShare: 0.95,    // pick farthest range reaching at least this share of peak gun DPS
  rangeCloseMult: 1.05,      // close toward target above optRange * rangeCloseMult
  rangeBackMult: 0.85,       // back off below optRange * rangeBackMult
  backoffBack: 0.7,          // radial retreat weight when too close
  backoffSide: 0.5,          // tangential orbit weight when backing off
  orbitSide: 0.4,            // tangential drift weight when holding optRange
  targetRefreshTicks: 4,     // ticks between full target re-scans (4 * 0.25 s = 1 s)
  fighterSpawnSpreadRad: 0.6,// angular launch spread around carrier bow (rad)
  fighterSpawnOffset: 50,    // launch offset from carrier centre (m)
  pdSelfTorpBias: 0.5,       // distance weight favoring torpedoes aimed at the PD ship itself
};

// Standard 24-ship fleet composition (Part C.3). Fighters launch from the carrier on top of the 24 ships.
export const FLEET_MIX = {
  Dreadnought: 1,
  Battlecruiser: 2, // plus 1 carrier = 3 Battlecruisers total
  Carrier: 1,
  Cruiser: 8,
  Frigate: 12,
};
