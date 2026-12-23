// Fair danger estimate for a route between two places: reads real w.sys.war.fleets, w.ships, strength.js and intel.js (intel-odds.js).
// Pure: no drawing, no Math.random/Date, never invents threats that are not in the world.
import { chance, might } from './intel.js';
import { STRENGTH } from './strength.js';
import { HULLS, NAMES } from './intel-data.js';
import { hexAt, fieldOf } from './game-hex.js';
import { rel } from './game-core.js';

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
