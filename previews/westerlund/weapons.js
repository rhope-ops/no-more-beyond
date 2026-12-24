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
