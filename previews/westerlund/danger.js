// Fair danger estimate for a route between two places: reads real w.sys.war.fleets, w.ships, strength.js and intel.js (intel-odds.js).
// Pure: no drawing, no Math.random/Date, never invents threats that are not in the world.
import { chance, might } from './intel.js';
import { STRENGTH } from './strength.js';
import { HULLS, NAMES } from './intel-data.js';
import { hexAt, fieldOf, apart } from './game-hex.js';
import { rel } from './game-core.js';

// Sample numbers for AG-B5 / B10: enemy strength by class (who) and zone (where), plus start distance bands.
export const DANGER = {
  portDist: 3,
  borderDist: 10,
  profile: {
    deserter: { port: { level: 1, mass: .22, wear: .35 }, border: { level: 1, mass: .35, wear: .22 }, deep: { level: 2, mass: .50, wear: .12 } },
    pirate:   { port: { level: 1, mass: .28, wear: .25 }, border: { level: 2, mass: .55, wear: .12 }, deep: { level: 2, mass: .80, wear: .05 } },
    patrol:   { port: { level: 2, mass: 1.0, wear: .00 }, border: { level: 2, mass: 1.0, wear: .00 }, deep: { level: 3, mass: 1.0, wear: .00 } },
    war:      { port: { level: 3, mass: 1.0, wear: .00 }, border: { level: 3, mass: 1.0, wear: .00 }, deep: { level: 3, mass: 1.0, wear: .00 } },
    xeno:     { port: { level: 4, mass: 1.0, wear: .00 }, border: { level: 4, mass: 1.0, wear: .00 }, deep: { level: 4, mass: 1.0, wear: .00 } },
  },
  dist: {
    me: [20000, 26000],
    both: [14000, 17000],
    foe: [9000, 12000],
  },
};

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
const frac = (seed) => (hash32(seed) % 10000) / 10000;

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

// Sensor-gated sign of enemy strength shown before the choice. Does not leak exact hidden stats.
export function strengthSign(ownShip, foeShip, profile, { sensorQuality = 0.7 } = {}) {
  const ownSize = ownShip ? (HULLS[ownShip.hull]?.cls ?? ownShip.cls ?? 0) : 0;
  const foeSize = foeShip ? (HULLS[foeShip.hull]?.cls ?? foeShip.cls ?? 0) : 0;
  const ownWear = ownShip?.wear || 0;
  const foeWear = Math.max(foeShip?.wear || 0, profile?.wear || 0);
  const ownPower = (1 + ownSize * 1.4) * (1 - ownWear * .5);
  const foeMass = profile?.mass ?? 1;
  const foeLevel = profile?.level ?? 2;
  const levelK = foeLevel >= 4 ? 5 : 1 + (foeLevel - 1) * .22;
  const rawRatio = ((1 + foeSize * 1.4) * (0.35 + 1.9 * foeMass) * levelK * (1 - foeWear * .4)) / Math.max(.2, ownPower);
  // Sensor uncertainty: lower sensor quality blurs boundary slightly in the wording without inventing fake threats
  const ratio = Math.round(rawRatio * (sensorQuality >= .8 ? 20 : 10)) / (sensorQuality >= .8 ? 20 : 10);
  const sign = ratio > 2.0 ? 'Overwhelming' : ratio > 1.25 ? 'Dangerous' : ratio >= .75 ? 'Well matched' : 'Worn and light';
  const bits = [];
  if (profile?.where) bits.push(profile.where);
  if (profile?.label) bits.push(profile.label);
  if (foeWear >= .2) bits.push('worn hull');
  else if (foeMass <= .35) bits.push('lightly armed');
  else if (foeMass >= .95 && (profile?.cls === 'patrol' || profile?.cls === 'war')) bits.push('full strength');
  return { sign, why: bits.join(', '), band: ratio > 2.0 ? 'over' : ratio > 1.25 ? 'high' : ratio >= .75 ? 'even' : 'low' };
}

// Start distance from who saw whom first (sensors, size, heat/low-gas, dust/cover).
export function startDistance(ownShip, foeShip, place, { seed = 1, dust = false, rocks = 0 } = {}) {
  const ownSize = ownShip ? (HULLS[ownShip.hull]?.cls ?? ownShip.cls ?? 0) : 0;
  const foeSize = foeShip ? (HULLS[foeShip.hull]?.cls ?? foeShip.cls ?? 0) : 0;
  const ownSight = 1 + (ownShip?.mods?.some((m) => /sensor/i.test(m)) ? .35 : 0) + foeSize * .35 + (foeShip?.hold?.gas <= 0 ? .2 : 0) - (dust ? .3 : 0) - (rocks > 3 ? .15 : 0);
  const foeSight = 1 + (foeShip?.mods?.some((m) => /sensor/i.test(m)) ? .35 : 0) + ownSize * .35 + (ownShip?.hold?.gas <= 0 ? .2 : 0) - (dust ? .3 : 0) - (rocks > 3 ? .15 : 0);
  const diff = ownSight - foeSight;
  const first = diff > .2 ? 'me' : diff < -.2 ? 'foe' : 'both';
  const [lo, hi] = DANGER.dist[first];
  const d = Math.round(lo + (hi - lo) * frac(`dist/${seed}/${place}/${ownShip?.id || 'a'}/${foeShip?.id || 'b'}`));
  const reason = first === 'me' ? 'you saw them first' : first === 'foe' ? 'they saw you first' : 'spotted at the same time';
  return { d, first, reason };
}
