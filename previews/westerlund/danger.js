// Fair danger estimate for a route between two places: reads real w.sys.war.fleets, w.ships, strength.js and intel.js (intel-odds.js).
// Pure: no drawing, no Math.random/Date, never invents threats that are not in the world.
import { chance, might } from './intel.js';
import { STRENGTH } from './strength.js';
import { PARTS } from './parts.js';
import { HULLS, NAMES, LOOK } from './intel-data.js';
import { hexAt, fieldOf, apart } from './game-hex.js';
import { rel } from './game-core.js';

// Sample numbers for AG-B5 / B10: enemy strength by class (who) and zone (where), plus start distance bands.
export const DANGER = {
  portDist: 3,
  borderDist: 10,
  profile: {
    // fitted (fight-groups.test.mjs, F2): the start ship on auto wins 60, 45, 30 of 100 against one deserter and 45, 30, 20 against one pirate, as a mean over the makers of their ships
    // group: share of the arms of each ship with 1, and with 2 or more, enemies more than own ships, on top of the share of equip() (play-world.js). Nothing: 1. Only where the crews and shields of several ships made the odds too bad: one against two keeps about half of the odds of one against one, one against three about a third
    deserter: { port: { level: 1, mass: .217, wear: .25 }, border: { level: 1, mass: .230, wear: .22 }, deep: { level: 1, mass: .37, wear: .12, group: [.92, 1] } },
    pirate:   { port: { level: 1, mass: .235, wear: .25 }, border: { level: 1, mass: .37, wear: .12, group: [.92, 1] }, deep: { level: 2, mass: .255, wear: .05, group: [.7, .77] } },
    patrol:   { port: { level: 2, mass: 1.0, wear: .00 }, border: { level: 2, mass: 1.0, wear: .00 }, deep: { level: 3, mass: 1.0, wear: .00 } },
    war:      { port: { level: 3, mass: 1.0, wear: .00 }, border: { level: 3, mass: 1.0, wear: .00 }, deep: { level: 3, mass: 1.0, wear: .00 } },
    xeno:     { port: { level: 4, mass: 1.0, wear: .00 }, border: { level: 4, mass: 1.0, wear: .00 }, deep: { level: 4, mass: 1.0, wear: .00 } },
  },
  quick: [.1, .8], // least and most share of the usual time to the jump, for a ship that turns to run in its first turn: its Folder engine is still hot from the way here, more or less (battle.js). About 10 s of 20
  dist: {
    me: [20000, 26000],
    both: [14000, 17000],
    foe: [9000, 12000],
  },
};

// Who sees whom first. bare, broken: a ship without a sensor looks with its gun sights, one with a broken sensor hardly (as look() in battle.js). thin: share of the sight that full dust takes (as spot() in intel.js). sun: W for each m2 of a side in the light, len x len / 4 (law: 1361 W, a third goes back). clear: m of free sight between rocks, per: so many rocks halve it. luck: a sun or a rock behind one ship helps or hides it, up to so many times. watch: more ships look in more directions, so n ships see n ** watch times as far. band: so many times farther is "first". Moved off the edge: a merge had brought "they first" to 19.8 of 100, now it is about 26, and "you first" about 38 (seeds 1 to 24)
export const SIGHT = { bare: .94, broken: .22, thin: .8, sun: 110, clear: 105000, per: 6, luck: 3, watch: .5, band: 1.1 };

const sum = (l, f) => l.reduce((n, q) => n + f(q), 0);
const toEntry = (w, id) => {
  const S = w.ships[id];
  if (!S || S.state === 'wreck') return null;
  const hull = HULLS[S.hull] ? S.hull : `any-${Math.min(2, S.cls ?? 0)}`;
  return { id, hull, packs: S.mods || [], wear: S.wear || 0 };
};
const isHostile = (w, me, f) => {
  if (!f || f === me || f === w.me?.faction) return false;
  if (f === 'xft' || f === 'pir') return true;
  return rel(w, me, f) === 'war';
};
const placeField = (w, id) => {
  if (!id) return null;
  const h = w.places[id]?.hex || hexAt(w, id);
  return h ? fieldOf(h) : null;
};
const fleetWorth = (G) => sum(G.ships, (s) => might(G.f, s));

// Check whether a ship's reactor gas tank is empty (causing half shield at battle start via ship.low).
export const gasLow = (w, shipId) => {
  const S = w.ships?.[shipId];
  if (!S?.hold) return false;
  return 'gas' in S.hold && S.hold.gas <= 0;
};

// Fair danger estimate for flying `ships` (ship ids) from `from` to `to` in world `w`.
// Returns { odds (0..1), worst: { f, at, name, n, odds, worth } | null, why, advice, threats: [...] }.
export function danger(w, from, to, ships = null, { me = 'me' } = {}) {
  const shipIds = (ships && ships.length ? ships : w.me?.ship ? [w.me.ship] : []).filter((id) => w.ships[id] && w.ships[id].state !== 'wreck');
  const mineShips = shipIds.map((id) => toEntry(w, id)).filter(Boolean);
  if (!mineShips.length) {
    return { odds: 0, worst: null, why: 'You have no working ship.', advice: 'Get a ship before leaving.', threats: [] };
  }
  const myFac = STRENGTH[w.me?.faction] ? w.me.faction : 'exu';
  const myForce = { f: myFac, ships: mineShips };
  const myWear = sum(mineShips, (s) => s.wear) / mineShips.length;
  const anyLow = shipIds.some((id) => gasLow(w, id));
  const fFrom = placeField(w, from), fTo = placeField(w, to);
  const routeFields = new Set([fFrom, fTo].filter(Boolean));
  const routePlaces = new Set([from, to].filter(Boolean));

  // Collect REAL hostile groups from w.sys.war.fleets first (so ships inside a fleet are grouped as one real patrol)
  const grouped = new Set();
  const threats = [];
  const fleets = w.sys?.war?.fleets || {};
  for (const fl of Object.values(fleets)) {
    if (!fl || !fl.at || !isHostile(w, me, fl.f)) continue;
    const flField = placeField(w, fl.at);
    if (!routePlaces.has(fl.at) && (!flField || !routeFields.has(flField))) continue;
    const entries = (fl.ships || []).map((id) => toEntry(w, id)).filter(Boolean);
    if (!entries.length) continue;
    for (const s of entries) grouped.add(s.id);
    const G = { f: STRENGTH[fl.f] ? fl.f : 'exu', ships: entries };
    const rawOdds = chance(myForce, G);
    const adjOdds = Math.max(0, Math.min(1, rawOdds * (1 - myWear * .3) * (anyLow ? .85 : 1)));
    threats.push({
      id: fl.id || null,
      f: fl.f,
      at: fl.at,
      name: w.places[fl.at]?.name || fl.at,
      n: entries.length,
      odds: Math.round(adjOdds * 1000) / 1000,
      worth: Math.round(fleetWorth(G) * 100) / 100,
    });
  }

  // Also check loose hostile ships not already inside a war fleet
  const looseByPlace = new Map();
  for (const [id, S] of Object.entries(w.ships)) {
    if (grouped.has(id) || !S || S.state === 'wreck' || !S.at || !isHostile(w, me, S.own)) continue;
    const sField = placeField(w, S.at);
    if (!routePlaces.has(S.at) && (!sField || !routeFields.has(sField))) continue;
    const key = `${S.own}|${S.at}`;
    if (!looseByPlace.has(key)) looseByPlace.set(key, { f: S.own, at: S.at, entries: [] });
    const e = toEntry(w, id);
    if (e) looseByPlace.get(key).entries.push(e);
  }
  for (const group of looseByPlace.values()) {
    const G = { f: STRENGTH[group.f] ? group.f : 'exu', ships: group.entries };
    const rawOdds = chance(myForce, G);
    const adjOdds = Math.max(0, Math.min(1, rawOdds * (1 - myWear * .3) * (anyLow ? .85 : 1)));
    threats.push({
      id: null,
      f: group.f,
      at: group.at,
      name: w.places[group.at]?.name || group.at,
      n: group.entries.length,
      odds: Math.round(adjOdds * 1000) / 1000,
      worth: Math.round(fleetWorth(G) * 100) / 100,
    });
  }

  if (!threats.length) {
    return {
      odds: anyLow ? 0.85 : 1,
      worst: null,
      why: anyLow ? 'No hostile ships on the route, but your reactor gas is empty (half shield).' : 'No hostile ships are on this route.',
      advice: anyLow ? 'Refuel reactor gas at port before a fight.' : 'Safe to travel.',
      threats: [],
    };
  }

  threats.sort((a, b) => a.odds - b.odds || b.worth - a.worth);
  const worst = threats[0];
  const pct = Math.round(worst.odds * 100);
  const noteGas = anyLow ? ' Your reactor gas is empty, so your shield starts at half.' : '';
  const facName = NAMES[worst.f] || (worst.f === 'pir' ? 'pirate' : worst.f);
  const why = `${worst.n} hostile ${facName} ship${worst.n === 1 ? '' : 's'} at ${worst.name} (about ${pct}% chance to win).${noteGas}`;
  const advice = worst.odds >= .75
    ? 'Odds favor you; stay alert.'
    : worst.odds >= .45
      ? 'Even or risky; bring escorts or refuel first.'
      : 'Dangerous; avoid this route or bring a stronger fleet.';
  return { odds: worst.odds, worst, why, advice, threats };
}

const hash32 = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 0; };
export const frac = (seed) => (hash32(seed) % 10000) / 10000;

export function zoneOf(w, place) {
  const h = w.places?.[place]?.hex || hexAt(w, place);
  if (!h) return 'deep';
  let best = Infinity;
  for (const [pid, P] of Object.entries(w.places || {})) {
    if (!P || !P.hex || (P.kind !== 'capital' && P.kind !== 'station') || P.own === 'free' || P.tags?.includes('state:hidden')) continue;
    const d = apart(h, P.hex);
    if (d < best) best = d;
  }
  if (best <= DANGER.portDist) return 'port';
  if (best <= DANGER.borderDist) return 'border';
  return 'deep';
}

export function classOf(w, foeId) {
  const S = w.ships?.[foeId];
  if (!S) return 'pirate';
  if (S.own === 'xft') return 'xeno';
  if (S.own === 'pir') {
    const groups = w.sys?.pirates?.P?.groups || [];
    const g = groups.find((q) => !q.over && (q.ships || []).some((e) => (typeof e === 'string' ? e : e.id) === foeId));
    if ((g && (g.ships?.length || 0) <= 1) || (S.wear || 0) >= .25) return 'deserter';
    return 'pirate';
  }
  const fleets = w.sys?.war?.fleets || {};
  for (const fl of Object.values(fleets)) {
    if (fl && (fl.ships || []).includes(foeId) && ['raid', 'attack', 'siege', 'host'].includes(fl.task)) return 'war';
  }
  return 'patrol';
}

export function enemyProfile(w, foeId, place) {
  const cls = classOf(w, foeId);
  const zone = zoneOf(w, place);
  const p = DANGER.profile[cls]?.[zone] || DANGER.profile.pirate.border;
  const label = { deserter: 'deserter', pirate: 'pirate raider', patrol: 'faction patrol', war: 'war fleet', xeno: 'Xenoform' }[cls];
  const where = { port: 'near port', border: 'in border space', deep: 'in deep space' }[zone];
  return { cls, zone, level: p.level, mass: p.mass, wear: p.wear, label, where };
}

// The sign of the strength of the enemy, before the choice. It leaks no exact numbers. own, foe: how many ships on each side. arms: false when no enemy carries a weapon (hasArms). quality: how good the sensors of the player see (sightOf)
export function strengthSign(ownShip, foeShip, profile, { quality = .7, own = 1, foe = 1, arms = true } = {}) {
  if (!arms) return { sign: 'Unarmed', why: [foe > 1 && `${foe} ships`, profile?.where, 'no weapons, it usually runs'].filter(Boolean).join(', '), quality, band: 'low' }; // a convoy: its size is no threat
  const ownSize = ownShip ? (HULLS[ownShip.hull]?.cls ?? ownShip.cls ?? 0) : 0;
  const foeSize = foeShip ? (HULLS[foeShip.hull]?.cls ?? foeShip.cls ?? 0) : 0;
  const ownWear = ownShip?.wear || 0;
  const foeWear = Math.max(foeShip?.wear || 0, profile?.wear || 0);
  const ownPower = (1 + ownSize * 1.4) * (1 - ownWear * .5);
  const foeMass = profile?.mass ?? 1;
  const foeLevel = profile?.level ?? 2;
  const levelK = foeLevel >= 4 ? 5 : 1 + (foeLevel - 1) * .22;
  const rawRatio = ((1 + foeSize * 1.4) * (0.35 + 1.9 * foeMass) * levelK * (1 - foeWear * .4)) / Math.max(.2, ownPower) * foe / own;
  const step = quality >= .8 ? 20 : quality >= .5 ? 10 : 4, ratio = Math.round(rawRatio * step) / step; // bad sensors give a rough word, never an invented threat
  const sign = ratio > 2.0 ? 'Overwhelming' : ratio > 1.25 ? 'Dangerous' : ratio >= .75 ? 'Well matched' : 'Worn and light';
  const bits = [];
  if (foe > 1) bits.push(`${foe} ships against ${own}`);
  if (profile?.where) bits.push(profile.where);
  if (profile?.label) bits.push(profile.label);
  if (foeWear >= .2) bits.push('worn hull');
  else if (foeMass <= .35) bits.push('lightly armed');
  else if (foeMass >= .95 && (profile?.cls === 'patrol' || profile?.cls === 'war')) bits.push('full strength');
  return { sign, why: bits.join(', '), quality, band: ratio > 2.0 ? 'over' : ratio > 1.25 ? 'high' : ratio >= .75 ? 'even' : 'low' };
}

// The sight of a ship of the fight, from its own parts: those of its hull and those of its modules. The same for both sides. place: { dust: 0 to 1, rocks: how many }
// eye: m at which it sees a ship that gives off LOOK.warm. glow: W that it gives off, by its reactors (ice in place of radiators keeps them) and by its size in the sun. clear: m of free sight. quality: 0 to 1, for the sign
export function sightOf(ship, { dust = 0, rocks = 0 } = {}) {
  let eye = 0, any = false, heat = 0, ice = false; const tech = ship.level || 1, thin = 1 - SIGHT.thin * Math.min(1, Math.max(0, dust));
  for (const p of ship.parts) { const works = p.kind !== 'none' && !(p.worn >= 1); if (p.kind === 'sensor') { any = true; if (works) eye = Math.max(eye, PARTS[p.part]?.sees || PARTS.sensor.sees); } else if (p.kind === 'reactor' && works) heat += (PARTS[p.part]?.heat || 0) * (p.share ?? 1); else if (p.kind === 'cold') ice = true; }
  const far = eye || PARTS.sensor.sees * (any ? SIGHT.broken : SIGHT.bare), len = ship.len || 100;
  return { eye: far * thin * Math.sqrt(tech), glow: heat * tech * 1e6 * (ice ? .04 : 1) + SIGHT.sun * len * len, clear: SIGHT.clear * thin / (1 + rocks / SIGHT.per), quality: Math.min(1, .7 * Math.cbrt(far / PARTS.sensor.sees)) * (.6 + .4 * thin) };
}
// m at which one side sees the other: its best eye, and the ship of the other side that shows most
export function firstSight(own, foes, place = {}) { let eye = 0, glow = 0, clear = SIGHT.clear; for (const s of own) { const q = sightOf(s, place); eye = Math.max(eye, q.eye); clear = q.clear; } for (const s of foes) glow = Math.max(glow, sightOf(s, place).glow); return { free: eye * own.length ** SIGHT.watch * Math.sqrt(glow / LOOK.warm), clear }; }
// Where the fight starts: who saw whom first. own, foes: the ships of the fight with their parts. at: the place in the world, for the dice
export function startDistance(own, foes, { seed = 1, at = '', dust = 0, rocks = 0 } = {}) {
  const place = { dust, rocks }, luck = (who) => SIGHT.luck ** (2 * frac(`${who}/${seed}/${at}`) - 1), A = firstSight(own, foes, place), B = firstSight(foes, own, place), me = Math.min(A.clear, A.free * luck('me')), foe = Math.min(B.clear, B.free * luck('foe'));
  const first = me > foe * SIGHT.band ? 'me' : foe > me * SIGHT.band ? 'foe' : 'both', [lo, hi] = DANGER.dist[first], d = Math.round(lo + (hi - lo) * frac(`dist/${seed}/${at}`));
  return { d, first, reason: first === 'me' ? 'you saw them first' : first === 'foe' ? 'they saw you first' : 'spotted at the same time' };
}
