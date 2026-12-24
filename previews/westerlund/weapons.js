// Pure tables and helpers for AG-G8 weapons (ROUND-3.md section 6 & westerlund-mines-and-minds.md section 3).
// All numbers are samples; every rule reads these tables rather than scattering special cases.

// Table 1: What carries nevenite (Law 1: Gravity well). Plain metal, slugs, lasers and plain hulls carry 0.
export const NEVEN_CARRIERS = {
  folder: 12,        // Folder engine (halved when shut down)
  reactor: 2.5,      // working reactor of each size (scaled by part share)
  xeno: 10,          // Xenoform part
  advanced: 6,       // advanced module (grade >= 2, level >= 1.25, or Demiurge)
  holdScale: .02,    // nevenite in cargo hold (per kg)
  holdCap: 20,       // max effective nevenite weight from hold
  munition: 4,       // neven munition charge
  missile: .05,      // grain of nevenite in a guided missile drive
};

export const GRAVITY = {
  field: 2.2e7,      // field strength (pull = nevenite * field / distance^2)
  minDist: 2500,     // distance clamp (m) near the core
  range: 35000,      // effective pull and missile-bend radius (m)
  duration: 10,      // lasts one phase (10 s)
  maxMissiles: 40,   // max missiles bent by one well in a phase
  folderRestart: 60, // s for a shut-down Folder engine to start again
  shieldMult: .5,    // live shield halves gravity pull
  folderOffMult: .5, // shut-down Folder engine gets half pull
  tear: .006,        // mount damage per second per unit pull
  heat: 450,         // MJ heat cost to fire a well
  reload: 20,        // s cooldown between wells from one ship
};

// Effective nevenite weight of a single ship part (0 for plain guns, armor, radiators, etc.)
export function nevenOf(part, ship = null, state = null) {
  if (!part || part.kind === 'none' || !part.ok) return 0;
  let n = 0;
  if (part.kind === 'folder') n += NEVEN_CARRIERS.folder * (state?.folderOff ? GRAVITY.folderOffMult : 1);
  if (part.kind === 'reactor') n += NEVEN_CARRIERS.reactor * (part.share || 1);
  if (part.maker === 'xft' || part.xeno || /xeno/i.test(part.part || '')) n += NEVEN_CARRIERS.xeno;
  if ((part.grade || 1) >= 2 || (part.level || 1) >= 1.25 || part.demiurge || /demi/i.test(part.part || '')) n += NEVEN_CARRIERS.advanced;
  return n;
}

// Effective nevenite carried in the ship's hold or neven munition stores
export function holdNevenOf(ship) {
  if (!ship) return 0;
  const hold = Math.min(NEVEN_CARRIERS.holdCap, Math.max(0, ship.nevenite || 0) * NEVEN_CARRIERS.holdScale);
  const mun = Math.max(0, ship.nevenMunitions || 0) * NEVEN_CARRIERS.munition;
  return hold + mun;
}

// Law 1 pull: nevenite * field / distance^2, halved by a live shield
export function gravityPull(nevenite, dist, shieldOn, field = GRAVITY.field) {
  if (!(nevenite > 0) || dist > GRAVITY.range) return 0;
  const d = Math.max(GRAVITY.minDist, dist);
  return (nevenite * field / (d * d)) * (shieldOn ? GRAVITY.shieldMult : 1);
}

// Table 2: Mines (Law 2). One rule for all mines: asleep -> wakes (heat, burn or distance) -> acts (pull, fly, tendrils).
export const MINES = {
  signDays: 30,        // a bought or stolen mine sign works for 30 days
  wakeDist: 2200,      // m: wakes on proximity alone
  wakeBurn: 4000,      // m: wakes on engine burn
  wakeHeat: 3500,      // m: wakes on hot ship (T > T0 + heatDelta or hot)
  heatDelta: 120,      // K above baseline T0 that wakes a mine
  flySpeed: 650,       // m/s for flying mine warheads (stopped by live shield)
  flyLike: 2,          // missile-equivalent warheads per fly mine
  pullField: 1.6e7,    // Law 1 gravity field strength for pull mines
  pullDuration: 10,    // s: one phase
  tendrilSpeed: 420,   // m/s: Perdition's Reach living mine closes and grips
  tendrilGrip: 2.0,    // s: gripping time before burst (flak barrage cuts tendrils)
  tendrilBurst: 1.2e8, // J burst on contact
  tendrilFlak: .55,    // flak cut chance per burst
  tendrilBarrage: .95, // flak barrage cut chance per burst
  layDist: 1800,       // m: distance ahead of laying ship
  reload: 20,          // s cooldown between lays
  heat: 120,           // MJ heat cost to lay mines
  batch: 2,            // mines placed per order
};
export const MINE_ACTS = new Set(['pull', 'fly', 'tendrils']);

export function makeMine({ c, x = null, own, act = 'fly' }) {
  if (!own || typeof own !== 'string') throw new Error('Mine requires an owner');
  const a = MINE_ACTS.has(act) ? act : 'fly';
  return { c: c ? [...c] : null, ...(x != null && { x }), own, act: a, live: true };
}

export function normalizeMine(m) {
  if (Array.isArray(m)) return { c: [...m], own: 'world', act: 'fly', live: true, legacy: true };
  if (!m || !m.own) throw new Error('Mine requires an owner');
  return { c: m.c ? [...m.c] : null, ...(m.x != null && { x: m.x }), own: m.own, act: MINE_ACTS.has(m.act) ? m.act : 'fly', live: m.live !== false };
}

export function grantMineSign(ship, own, day = 0) {
  if (!ship || !own) return null;
  ship.mineSigns ??= {};
  const entry = { own, from: day, until: day + MINES.signDays };
  ship.mineSigns[own] = entry;
  return entry;
}

export function hasMineSign(ship, mineOwn, day = 0) {
  if (!ship || !mineOwn) return false;
  if (ship.own === mineOwn || ship.fleet === mineOwn) return true;
  const signs = ship.mineSigns;
  if (!signs) return false;
  const s = Array.isArray(signs) ? signs.find((q) => q.own === mineOwn) : signs[mineOwn];
  return !!s && day <= s.until;
}

export function mineWakes(mine, S, dist, pushing, day = 0) {
  if (!mine?.live || !S || S.end) return false;
  if (hasMineSign(S.ship, mine.own, day)) return false;
  if (dist <= MINES.wakeDist) return true;
  if (pushing && dist <= MINES.wakeBurn) return true;
  if (dist <= MINES.wakeHeat && (S.hot || S.T > S.T0 + MINES.heatDelta)) return true;
  return false;
}

// Table 3: Tethers (Law 4, anchored state only). Live shield stops anchors.
export const TETHERS = {
  range: 15000,      // m: max range to launch anchors
  speed: 650,        // m/s: anchor flight speed
  massRatio: 8,      // > 8x mass with full thrust breaks cables in one phase (10 s)
  breakSecs: 10,     // s: one phase break time
  cutSecs: 4,        // s: lasers or flak cut anchor cables
  minDist: 250,      // m: hull floor once 3 km floor is removed for anchored pair
  heat: 140,         // MJ heat cost to fire anchors
  reload: 20,        // s cooldown between launches
  flak: .08,         // flak intercept chance per burst (heavy steel anchors)
};

// Table 4: Jamming (Law 6, noise only). Loud radio passes shields, jams foes, blinds sender sensors/missiles, and shows sender place.
export const JAMMING = {
  range: 40000,      // m: effective radio noise reach
  burnThrough: 10000,// m: inside this range, enemy sensors and aim burn through noise
  duration: 10,      // s: lasts one phase
  foeSpread: 1.58,   // widens enemy gun spread outside burn-through
  foeMissileMiss: .28,// chance an enemy guided missile loses lock outside burn-through
  selfSpread: 2.6,   // blinds sender sensors & widens sender spread
  selfMissileMiss: .75,// blinds sender own missile guidance
  heat: 650,         // MJ heat cost to broadcast loud radio
  reload: 9,         // s cooldown (allows continuous jamming at ongoing heat/blindness/beacon cost)
};
