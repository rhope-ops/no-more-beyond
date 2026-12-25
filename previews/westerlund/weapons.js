// Pure tables and helpers for AG-G8 weapons (ROUND-3.md section 6 & westerlund-mines-and-minds.md section 3).
// All numbers are samples; every rule reads these tables rather than scattering special cases.
import { STAFF } from './doctrine.js';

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
  minDist: 6500,     // distance clamp (m) for projected well core radius
  range: 35000,      // effective pull and missile-bend radius (m)
  duration: 10,      // lasts one phase (10 s)
  maxMissiles: 40,   // max missiles bent by one well in a phase
  folderRestart: 60, // s for a shut-down Folder engine to start again
  shieldMult: .5,    // live shield halves gravity pull
  folderOffMult: .5, // shut-down Folder engine gets half pull
  vary: .5,          // the force of a well is so much more or less, by chance
  tear: .0175,       // mount damage per second per unit pull
  heat: 850,         // MJ heat cost to fire a well
  reload: 20,        // s cooldown between wells from one ship
};

// Effective nevenite weight of a single ship part (0 for plain guns, armor, radiators, etc.)
export function nevenOf(part, ship = null, state = null) {
  if (!part || part.kind === 'none' || !part.ok) return 0;
  let n = 0;
  if (part.kind === 'folder') n += NEVEN_CARRIERS.folder * (state?.folderOff ? GRAVITY.folderOffMult : 1);
  if (part.kind === 'reactor') n += NEVEN_CARRIERS.reactor * (part.share || 1);
  if (part.maker === 'xft' || part.xeno || part.T?.breaks || part.part === 'scales' || ship?.fleet === 'xft' || /xeno/i.test(part.part || '')) n += NEVEN_CARRIERS.xeno;
  const advPart = part.kind !== 'folder' && (part.T?.tier === 'advanced' || (part.T?.nev || 0) > 0);
  if (advPart || (part.grade || 1) >= 2 || (part.level || 1) >= 1.25 || part.demiurge || /demi/i.test(part.part || '')) n += NEVEN_CARRIERS.advanced;
  return n;
}

// Effective nevenite carried in the ship's hold or neven munition stores
export function holdNevenOf(ship) {
  if (!ship) return 0;
  const kg = ship.nevenite ?? ship.hold?.nevenite ?? 0;
  const hold = Math.min(NEVEN_CARRIERS.holdCap, Math.max(0, kg) * NEVEN_CARRIERS.holdScale);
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
  flySpeed: 450,       // m/s for flying mine warheads (stopped by live shield)
  flyLike: 2,          // missile-equivalent warheads per fly mine
  pullField: 1.6e7,    // Law 1 gravity field strength for pull mines
  pullDuration: 10,    // s: one phase
  tendrilSpeed: 420,   // m/s: Perdition's Reach living mine closes and grips
  tendrilGrip: 2.0,    // s: gripping time before burst (flak barrage cuts tendrils)
  tendrilBurst: 1.2e8, // J burst on contact
  tendrilFlak: .55,    // flak cut chance per burst
  tendrilBarrage: .95, // flak barrage cut chance per burst
  layDist: 1800,       // m: distance ahead of laying ship
  reach: 5800,         // m: a captain lays them when the enemy is so near, or will be in 10 s: layDist + wakeBurn
  near: 5000,          // m: a mine so near is a threat, so the shield stays on
  reload: 20,          // s cooldown between lays
  heat: 120,           // MJ heat cost to lay mines
  batch: 2,            // mines placed per order
  arm: .8,             // s: the first warhead starts so long after the mine wakes
  // the mines of a place that nobody owns: older, slower, and they hear only a drive. The same rule with other numbers
  old: { wakeDist: -1, wakeBurn: 500, wakeHeat: -1, flySpeed: 200, flyLike: 4, arm: 1 },
};
export const mineLaw = (mine) => (mine.legacy ? { ...MINES, ...MINES.old } : MINES);
// who owns a ship, for mines: the player ('me') or a faction, as fighter() in play-world.js says. Who built the hull counts only for a ship that is not in the world
export const ownerOf = (ship) => ship.owner ?? ship.own ?? ship.fleet;
export const MINE_ACTS = new Set(['pull', 'fly', 'tendrils']);

// by: the ship of this fight that laid it
export function makeMine({ c, x = null, own, act = 'fly', by = null }) {
  if (!own || typeof own !== 'string') throw new Error('Mine requires an owner');
  const a = MINE_ACTS.has(act) ? act : 'fly';
  return { c: c ? [...c] : null, ...(x != null && { x }), own, act: a, live: true, ...(by != null && { by }) };
}

export function normalizeMine(m) {
  if (Array.isArray(m)) return { c: [...m], own: 'world', act: 'fly', live: true, legacy: true };
  if (!m || !m.own) throw new Error('Mine requires an owner');
  return { c: m.c ? [...m.c] : null, ...(m.x != null && { x: m.x }), own: m.own, act: MINE_ACTS.has(m.act) ? m.act : 'fly', live: m.live !== false };
}

export function extractHexMines(left = []) {
  const mines = [], rest = [];
  for (const o of left || []) {
    if (o && o.kind === 'mine' && o.c && o.own) mines.push({ c: [...o.c], own: o.own, act: o.act || 'fly' });
    else rest.push(o);
  }
  return { mines, rest };
}

// the signs of a ship ({ own: { own, from, until } }) with one more
export const signOf = (signs, own, day = 0) => ({ ...signs, [own]: { own, from: day, until: day + MINES.signDays } });
export function grantMineSign(ship, own, day = 0) {
  if (!ship || !own) return null;
  ship.mineSigns = signOf(ship.mineSigns, own, day); return ship.mineSigns[own];
}

// what the player pays a port that sells the signs of its mines (credits, a sample)
export const SIGN = 6000;
export function hasMineSign(ship, mineOwn, day = 0) {
  if (!ship || !mineOwn) return false;
  if (ownerOf(ship) === mineOwn) return true;
  const signs = ship.mineSigns;
  if (!signs) return false;
  const s = Array.isArray(signs) ? signs.find((q) => q.own === mineOwn) : signs[mineOwn];
  return !!s && day <= s.until;
}

export function mineWakes(mine, S, dist, pushing, day = 0) {
  if (!mine?.live || !S || S.end) return false;
  if (hasMineSign(S.ship, mine.own, day)) return false;
  const L = mineLaw(mine); return dist <= L.wakeDist || pushing && dist <= L.wakeBurn || dist <= L.wakeHeat && (S.hot || S.T > S.T0 + L.heatDelta);
}

// Table 3: Tethers (Law 4, anchored state only). Live shield stops anchors.
export const TETHERS = {
  range: 15000,      // m: max range to launch anchors
  speed: 1000,       // m/s: anchor flight speed
  jerk: 2.5,         // the winch jerks the ship that was caught: its guns spread so much more while the cable holds
  sure: 9,           // s of flight, at most: later the other captain sees them come and raises the shield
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
  foeSpread: 1.55,   // widens enemy gun spread outside burn-through
  foeMissileMiss: .1, // chance an enemy guided missile loses lock outside burn-through
  selfSpread: 2.6,   // blinds sender sensors & widens sender spread
  selfMissileMiss: .75,// blinds sender own missile guidance
  heat: 650,         // MJ heat cost to broadcast loud radio
  reload: 9,         // s cooldown (allows continuous jamming at ongoing heat/blindness/beacon cost)
};

// Table 5: Fighters from a carrier (light craft record inside battle, not a 3rd ship).
// Law: 40 t hull with 3.5 MN drive => F/m = 87.5 m/s^2 (~8.9 g), 4,000 m/s propellant.
export const FIGHTERS = {
  tonnes: 40,        // t per craft
  len: 25,           // m length
  driveMass: 6,      // t drive mass
  driveThrust: 3.5e6,// N (3.5 MN => 87.5 m/s^2)
  dv: 4000,          // m/s propellant per sortie
  cruise: 883,       // m/s after 10 s at ~9 g
  range: 45000,      // m max sortie launch range
  passDist: 2000,    // m attack pass distance
  flakRange: 6500,   // m defender flak engagement distance
  shots: 4,          // passes/salvos of light gun per sortie
  shotJ: 2e6,        // 2 MJ light gun shot (stopped by live shield, hurts bare hull)
  shotDeep: .14,     // m steel penetration
  flak: .5,          // kill chance per flak burst
  barrageFlak: .8,   // kill chance per flak barrage burst
  maxLaunch: 8,      // craft per wing launch
  heat: 420,         // MJ bay launch heat cost
  reload: 25,        // s carrier bay turnaround cooldown
};

// STAFF pilot rule: no Union (or other non-AI fleet) craft flies without a live person
export function fighterPilotNeeded(fleet) {
  return STAFF[fleet]?.ai === false;
}

// Table 6: Plasma (Federation, No More Beyond).
// Law: expanding cloud grows at its speed of sound => r = soundSpeed * (d / speed), flux = energy / (pi * r^2) ~ 1/d^2.
// Strong at 2 km (~318 kJ/m^2), near threshold at 5 km (~51 kJ/m^2), useless at 10 km (~12.7 kJ/m^2 < minFlux).
export const PLASMA = {
  energy: 4e8,       // J (400 MJ per cloud)
  speed: 1200,       // m/s cloud travel speed (~3.7 s at 4.4 km)
  soundSpeed: 12,    // m/s thermal expansion speed (r = d / 100)
  minFlux: 40000,    // J/m^2 threshold below which cloud dissipates harmlessly (~5.6 km)
  range: 5500,       // m tactical effective range
  sandMult: .15,     // sand cloud cuts plasma flux by 85%
  bareScale: 9e-6,   // hurt per J/m^2 on bare radiators/sensors/relays
  heat: 580,         // MJ launcher heat cost
  reload: 15,        // s cooldown
};

export function plasmaFlux(dist, sand = false) {
  const d = Math.max(500, dist);
  const r = PLASMA.soundSpeed * (d / PLASMA.speed);
  const flux = PLASMA.energy / (Math.PI * r * r);
  return sand ? flux * PLASMA.sandMult : flux;
}

// Table 7: Thrown rocks (Reach, Spacers Guild).
// Law: momentum: 1,000 t at 1 km/s carry 5e11 J, and thrower takes recoil dv = (m_rock * v) / m_ship.
// Slow, so a ship with a working drive steps aside; counter: move or break with railguns.
export const ROCKS = {
  mass: 1000,        // t (1e6 kg)
  speed: 1000,       // m/s (1 km/s)
  range: 18000,      // m max throw range
  minWarn: 2.0,      // s flight time needed to step aside
  stepDv: 15,        // m/s dv spent by a target with working drive to step aside
  hitShare: .015,    // coupled share of 5e11 J on direct hull/shield impact (7.5 GJ)
  hitDeep: .9,       // m steel penetration on direct hit
  breaks: .02,       // share of the charge of a railgun that a rock costs the ship that breaks it
  breakHeat: 5,      // MJ of heat for that shot
  heat: 350,         // MJ launcher heat cost
  reload: 20,        // s cooldown
};

export function rockEnergy(mass = ROCKS.mass, speed = ROCKS.speed) {
  return .5 * (mass * 1000) * speed * speed;
}

export function rockRecoil(shipTonnes, mass = ROCKS.mass, speed = ROCKS.speed) {
  return (mass * 1000 * speed) / Math.max(1, shipTonnes * 1000);
}

// Table 8: each weapon as a module of the yard (parts.js) and as a load of a ship (battle.js: S[weapon]). shots: what one module holds, t: with a full load. Mass, MW and prices are samples, near those of the guns of parts.js
// The heat of a shot is the heat of its own table above. What it needs to run between two shots is mw and heat here
export const MODULES = {
  well:    { weapon: 'gravity',  shots: 2, mass: 480, mw: 60, heat: 14, seats: 2, len: 3, from: 'nmb', tier: 'advanced', cost: 460000, name: 'Gravity projector', say: 'Two wells that pull nevenite, reactors and missiles, never your own ship. Your missiles bend too.' },
  mines:   { weapon: 'mines',    shots: 2, mass: 140, mw: 2,  heat: 1,  seats: 0, len: 1, from: 'exu', tier: 'complex',  cost: 38000,  name: 'Mine layer', say: 'Lays two mines, two times. Those that nobody wakes stay in this place.' },
  anchors: { weapon: 'tethers',  shots: 2, mass: 160, mw: 4,  heat: 2,  seats: 1, len: 1, from: 'spc', tier: 'complex',  cost: 36000,  name: 'Cable anchors', say: 'Hold two ships together. A live shield stops them.' },
  jammer:  { weapon: 'jammer',   shots: 3, mass: 50,  mw: 18, heat: 10, seats: 1, len: 1, from: 'jsn', tier: 'complex',  cost: 52000,  name: 'Radio jammer', say: 'The enemy aims badly for 10 seconds. You see nothing, and everybody sees you.' },
  wing:    { weapon: 'fighters', shots: 4, mass: 260, mw: 6,  heat: 3,  seats: 0, len: 3, from: 'gfd', tier: 'complex',  cost: 160000, name: 'Fighter bay', say: 'Four fighters. Each one needs a pilot from your crew.' },
  plasma:  { weapon: 'plasma',   shots: 3, mass: 240, mw: 50, heat: 30, seats: 1, len: 2, from: 'gfd', tier: 'complex',  cost: 120000, name: 'Plasma projector', say: 'Strips radiators and sensors at 5 km or less. Sand stops it.' },
};
export const THROWER = { weapon: 'rocks', shots: 3 }; // the rock thrower of parts.js, a tool that was there before
export const WEAPONS = ['gravity', 'mines', 'tethers', 'jammer', 'fighters', 'plasma', 'rocks'];

// Table 9: who carries what (section 6 of ROUND-3.md, docs/specs/westerlund-decisions.md). [share of the ships that carry it, load, smallest class, which ships]. Rare: most fights stay as they were
// boards: only a ship with boarding craft. digs: only a ship that hauls and digs (can:carry in the world: the world has no other miners). The act of a mine follows the fleet: only the Reach has living ones (battle.js)
export const CARRIES = {
  nmb: { gravity: [.2, 1, 1] },
  mma: { gravity: [.03, 1, 2], mines: [.12, 1, 1] },
  exu: { mines: [.15, 1, 1], tethers: [.12, 1, 0, 'boards'], fighters: [.1, 4, 2], rocks: [.3, 2, 0, 'digs'] },
  spc: { tethers: [.12, 1, 0], mines: [.05, 1, 1], rocks: [.3, 2, 0, 'digs'] },
  jsn: { tethers: [.08, 1, 0], jammer: [.1, 1, 0], fighters: [.1, 4, 2], mines: [.03, 1, 1] },
  gfd: { plasma: [.12, 1, 0], fighters: [.15, 4, 2], mines: [.03, 1, 1] },
  asi: { jammer: [.15, 1, 0], mines: [.03, 1, 1] },
  uic: { mines: [.03, 1, 1] }, cng: { mines: [.03, 1, 1] },
  pir: { tethers: [.12, 1, 0], mines: [.03, 1, 1] },
};
const part = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
// the load of a ship of the world, or nothing. id: its name in the world, so the same ship always carries the same, also after a save. At most one of them
export function loadOf(id, { owner, cls = 0, boards = false, digs = false } = {}) {
  let x = part(`arms7/${id}`); for (const [w, [share, n, least, who]] of Object.entries(CARRIES[owner] || {})) { if (cls < least || who === 'boards' && !boards || who === 'digs' && !digs) continue; if (x < share) return { [w]: n }; x -= share; } return {};
}

// one line for the page about an event of these weapons, or nothing. who: 'you', 'ally' (an escort) or 'they', the side of the event. The page shows it only when the player can know it
const WHO = { you: ['You', 'Your ship', 'your ship', 'have', 'Your'], ally: ['Your escort', 'Your escort', 'your escort', 'has', 'Your escort\'s'], they: ['They', 'Their ship', 'their ship', 'have', 'Their'] };
const TELL = {
  gravity: (e, [I]) => (e.mine ? 'A mine opens a gravity well.' : `${I} fire${I === 'Your escort' ? 's' : ''} a gravity well.`), hold: (e, w) => `The nevenite in ${w[4].toLowerCase()} hold tears out through the hull.`,
  mine: () => 'A mine wakes.', tendril: (e, w) => `Living tendrils pull ${w[2]} in and burst.`, anchored: () => 'Cables hold both ships together.', unanchored: (e) => (e.why === 'cut' ? 'The crew cuts the cables.' : 'The cables break.'),
  jam: (e, w) => `${w[1]} jams the radio.`, fighters: (e, w) => `${e.n} fighters leave ${w[2]}.`, fighter_hit: (e, w) => `Fighters shoot at ${w[2]}.`, fighters_return: (e, w) => `${e.n} fighters are back in ${w[2]}.`, fighters_lost: (e, w) => `${w[4]} fighters are lost.`,
  plasma: (e, w) => `Plasma burns the outside of ${w[2]}.`, rock_hit: (e, w) => `A thrown rock hits ${w[2]}.`, joint: (e, w) => (e.hurt < 1 ? `${w[4]} ${e.name.toLowerCase()} joint is hit.` : null),
  stopped: (e) => (e.what === 'rock' ? 'A railgun breaks the thrown rock.' : e.what === 'tendril' ? 'The flak cuts the tendrils.' : e.by === 'gravity' ? 'A gravity well bends the missiles away.' : null),
  order: (e, w) => (e.do === 'mine' && !e.failed && w === WHO.you ? 'You lay mines.' : null),
};
export const TOLD = Object.keys(TELL);
export const tellOf = (e, who = 'they') => TELL[e.kind]?.(e, WHO[who]) ?? null;
