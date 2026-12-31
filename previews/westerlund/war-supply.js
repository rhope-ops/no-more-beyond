// Food logistics, per-place stores, starvation, defection, and refugees (Part 3).
// Plain data lives under w.sys.trade.food so saves remain compact and deterministic.
// Every invented number sits in the single sample table FOOD below.
import { FACTION, RECIPE, EAT } from './eco-data.js';
import { HULLS } from './intel-data.js';
import { rel } from './game-core.js';
import { room } from './game-me.js';
import { stow } from './space.js';

export const FOOD = {
  stationBase: 1.8e4,      // sample: base kg/day eaten by a non-capital station
  stationPerSize: 1.2e4,   // sample: extra kg/day per station size unit (miners + fort * 2)
  gateEat: 4e3,            // sample: kg/day eaten by a manned gate
  largeSize: 5,            // sample: miners + fort * 2 >= 5 -> two larger sizes (grows half)
  selfGrow: .5,            // sample: Guild (spc) and larger stations grow half of what they eat
  hungryDays: 5,           // sample: under 5 days left -> hungry (slower mining and repair)
  emptyDays: 1,            // sample: at or under 1 day left -> counts toward 60-day flip
  flipDays: 60,            // sample: days near empty before non-capital joins nearest feeder
  hungryMine: .5,          // sample: mining multiplier while hungry
  hungryRepair: .5,        // sample: repair multiplier while hungry
  initDays: 18,            // sample: initial days of food at non-capital places
  farmSuppliesDays: 16,    // sample: initial and target days of supplies at a farm world
  reserveDays: 8,          // sample: a port never sells below this many days of its own food
  targetDays: 14,          // sample: freighters aim to fill destinations to this many days
  dispatchDays: 10,        // sample: dispatch a freighter when store + inbound < this many days
  fleetEach: 3,            // sample: dedicated food freighters per eating faction
  fleetLarge: 4,           // sample: dedicated food freighters for a high-need faction (>1.5k t/d)
  freighterLoad: 1.4e7,    // sample: max kg carried by one food freighter
  freighterPlate: 2.5e6,   // sample: plate cost to replace a lost food freighter
  replaceDays: 25,         // sample: days between replacing lost food freighters
  hopDays: 2,              // sample: days per hop for food freighters
  starveBonus: 3.2,        // sample: extra price multiplier at 0 days left (~4.2x ordinary run)
  refugeeWaves: 4,         // sample: waves of refugee ships launched after a station is destroyed
  refugeeGap: 3,           // sample: days between refugee waves
  refugeePeople: 4e4,      // sample: base refugees per destroyed station (scaled by size)
  refugeeEat: EAT,         // kg/day per refugee
  refugeeSettle: 90,       // sample: days until arrived refugees settle
  refugeeDockSlow: .45,    // sample: max extra dock crowding slowdown
  refugeeCrowdCap: 6e4,    // sample: refugees at one port for full crowding slowdown
  farmRateMin: 5e5,        // sample: minimum daily food output of an assigned faction farm
  farmRateMult: 1.45,      // sample: farm output multiplier over faction daily food need
  guestFarmRate: 1e5,      // sample: modest food output for machine factions (guests / captured ports)
  capLowDays: 18,          // sample: capital food days below which separate food sources prioritize feeding capital
  capDispatchDays: 20,     // sample: dispatch food freighters to capital when store + inbound < this many days
  capTargetDays: 22,       // sample: freighters aim to fill capital to this many days of food
  capSrcKeepDays: 3,       // sample: minimum days kept at source when feeding a low capital
  feedNeedDays: 12,        // sample: days of a flipping port's demand a feeder must hold to adopt it
  feedOwnDays: 8,          // sample: days of own faction need a feeder must hold to adopt a starving port
  hungryCapMine: .75,      // sample: capital mining multiplier while hungry
  farmSupKeep: 1.5e7,      // sample: supplies (kg) left at a farm station by regular convoys
};

const LINE = 1e-6;
const clip = (n, a, b) => Math.max(a, Math.min(b, n));
const has = (w, p, g) => w.places[p]?.store?.[g] || 0;
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0);

function gap(w, a, b) {
  const A = w.places[a], B = w.places[b];
  if (!A || !B) return Infinity;
  if (A.system !== B.system) return 1e15;
  return Math.hypot((A.pos?.[0] || 0) - (B.pos?.[0] || 0), (A.pos?.[2] || 0) - (B.pos?.[2] || 0));
}

function hops(w, x, a, b) {
  if (a === b) return 0;
  const h = x?.ask?.('war', 'hops', { from: a, to: b });
  if (h != null && Number.isFinite(h)) return h;
  const d = x?.ask?.('map', 'days', { from: a, to: b });
  return d != null && Number.isFinite(d) ? Math.max(1, Math.ceil(d / 2)) : (w.places[a]?.system === w.places[b]?.system ? 2 : 6);
}

function tripDays(w, x, a, b) {
  if (a === b) return 1;
  const d = x?.ask?.('map', 'days', { from: a, to: b });
  return d != null && Number.isFinite(d) && d > 0 ? Math.max(1, Math.min(12, Math.ceil(d))) : Math.max(1, hops(w, x, a, b) * FOOD.hopDays);
}

function sizeOf(w, p) {
  const W = w.sys.war?.works?.[p];
  if (!W) return 3;
  return (W.miners || 0) + (W.fort || 0) * 2;
}

export function refugeesAt(my, p) {
  const list = my?.food?.places?.[p]?.refugees;
  if (!list?.length) return 0;
  return sum(list, (q) => q.people || 0);
}

export function dockSlow(my, p) {
  const n = refugeesAt(my, p);
  if (!(n > 0)) return 1;
  return 1 + FOOD.refugeeDockSlow * Math.min(1, n / FOOD.refugeeCrowdCap);
}

export function baseEatOf(w, my, p, x) {
  const P = w.places[p];
  if (!P?.own || !my?.need?.[P.own]) return 0;
  const f = P.own;
  if (p === my.home[f]) return my.need[f].food || 0;
  if (!(FACTION[f]?.people > 0)) return 0;
  if (P.kind === 'gate') return FOOD.gateEat;
  const sz = sizeOf(w, p, x);
  return FOOD.stationBase + sz * FOOD.stationPerSize;
}

export function eatOf(w, my, p, x) {
  return baseEatOf(w, my, p, x) + refugeesAt(my, p) * FOOD.refugeeEat;
}

export function selfGrows(w, my, p, x) {
  const P = w.places[p];
  if (!P?.own || !my?.need?.[P.own] || p === my.home[P.own] || P.kind === 'gate') return false;
  if (!(FACTION[P.own]?.people > 0)) return false;
  return P.own === 'spc' || sizeOf(w, p, x) >= FOOD.largeSize;
}

export function placeFoodInfo(w, my, p, x) {
  const P = w.places[p];
  if (!P?.own || !my?.need?.[P.own]) return null;
  const eat = eatOf(w, my, p, x);
  const food = has(w, p, 'food');
  const days = eat > LINE ? food / eat : 99;
  const st = my.food?.places?.[p];
  return {
    food,
    eat,
    days: Number(days.toFixed(2)),
    hungry: eat > LINE && days < FOOD.hungryDays,
    emptyDays: st?.empty || 0,
    refugees: refugeesAt(my, p),
    dockSlow: Number(dockSlow(my, p).toFixed(3)),
    selfGrow: selfGrows(w, my, p, x),
  };
}

// Survival reserve: a port never sells below this many days of its own food
export function foodReserve(w, my, p, x) {
  const P = w.places[p];
  if (!P?.own || P.own === 'free' || !my?.need?.[P.own]) return 0;
  const eat = eatOf(w, my, p, x);
  return eat > LINE ? eat * FOOD.reserveDays : 0;
}

// Spot price multiplier shown for a hungry port (1.0 when >= 5 days, up to 4.2x at 0 days)
export function foodSpotMult(w, my, p, x) {
  const P = w.places[p];
  if (!P?.own || P.own === 'free' || !my?.need?.[P.own]) return 1;
  const eat = eatOf(w, my, p, x);
  if (!(eat > LINE)) return 1;
  const cap = eat * FOOD.hungryDays;
  const s0 = has(w, p, 'food');
  if (s0 >= cap) return 1;
  return 1 + FOOD.starveBonus * (1 - s0 / cap);
}

// Exact integral multiplier for selling kg tonnes to a hungry port: falls smoothly with each tonne
// Splitting a sale never earns more than selling in one lot.
export function foodSaleMult(w, my, p, kg, x) {
  if (!(kg > 0)) return 1;
  const P = w.places[p];
  if (!P?.own || P.own === 'free' || !my?.need?.[P.own]) return 1;
  const eat = eatOf(w, my, p, x);
  if (!(eat > LINE)) return 1;
  const cap = eat * FOOD.hungryDays;
  const s0 = has(w, p, 'food');
  if (s0 >= cap) return 1;
  const sEnd = Math.min(cap, s0 + kg);
  const dq = Math.max(0, sEnd - s0);
  const avgU = 1 - (s0 + sEnd) / (2 * cap);
  return 1 + FOOD.starveBonus * avgU * (dq / kg);
}

export function inboundFood(w, my, f) {
  let n = 0;
  for (const q of my?.food?.way || []) {
    if (!q.back && w.places[q.to]?.own === f && w.ships[q.s]) n += w.ships[q.s].hold?.food || 0;
  }
  return n;
}

const buildFoodShip = (x, f, at) => {
  const hull = Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0];
  if (!hull) return null;
  return x.ship({ hull, own: f, at, crew: 10, name: 'Food Freighter', tags: ['role:food', 'can:carry', 'job:food'] });
};

const buildRefShip = (x, f, at) => {
  const hull = Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 0).sort()[0]
    || Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0];
  if (!hull) return null;
  return x.ship({ hull, own: f, at, crew: 4, name: 'Refugees', tags: ['role:refugee', 'job:refugee'] });
};

const CAPITAL_FARM = new Set(['spc', 'mma', 'uic']);

function pickFoodWorld(w, my, f, x) {
  const H = my.home[f];
  // 1. Exempt factions (Guild, Reach, UIC) keep their existing capital farm
  if (CAPITAL_FARM.has(f)) {
    const existingFarm = my.src.find((q) => q.farm && w.places[q.p]?.own === f);
    if (existingFarm) return { p: existingFarm.p, added: false };
    return H ? { p: H, added: true } : { p: null, added: false };
  }
  // 2. Non-exempt factions: prefer existing owned non-capital ocean/sea food source
  const ownedFood = my.src.filter((q) => q.g === 'food' && !q.wreck && w.places[q.p]?.own === f);
  const nonCapSea = ownedFood.find((q) => !q.dome && q.p !== H);
  if (nonCapSea) return { p: nonCapSea.p, added: false };
  // 3. Owned non-capital station in faction's own reach (e.g. Corrie for jsn, Sable for gfd, Meridian for exu)
  const stations = Object.keys(w.places)
    .filter((p) => w.places[p].own === f && p !== H && w.places[p].kind !== 'gate')
    .sort((a, b) => hops(w, x, H, a) - hops(w, x, H, b) || gap(w, H, a) - gap(w, H, b) || (a < b ? -1 : 1));
  if (stations.length) return { p: stations[0], added: true };
  // 4. Faction owns only its capital on day 0: found a loseable food station in its own body field (own reach, never enemy space)
  if (H && w.places[H]) {
    const name = `${w.places[H].name} Farms`;
    const p = x.place({ name, kind: 'station', near: H, own: f, tags: ['food:world'] });
    if (p) return { p, added: true };
  }
  return H ? { p: H, added: true } : { p: null, added: false };
}

export function initFood(w, my, x) {
  const food = {
    worlds: {},
    ships: {},
    next: {},
    way: [],
    places: {},
    evac: [],
    refShips: [],
    dockWait: {},
    stats: { lost: 0, flipped: 0, evacLaunched: 0, evacArrived: 0, delivered: 0 },
  };
  my.food = food;

  for (const f of my.fs) {
    const H = my.home[f];
    if (!H) continue;
    const { p: fw, added } = pickFoodWorld(w, my, f, x);
    if (!fw) continue;
    food.worlds[f] = fw;
    if (added) {
      const need = my.need[f]?.food || 0;
      const rate = need > 0 ? Math.max(FOOD.farmRateMin, Math.round(need * FOOD.farmRateMult)) : FOOD.guestFarmRate;
      my.src.push({ p: fw, g: 'food', rate, left: null, farm: true });
      if (fw !== H) {
        const initFoodKg = Math.max(need * 12, FOOD.farmRateMin * 6);
        const initSupKg = rate * RECIPE.food.in.supplies * FOOD.farmSuppliesDays;
        if (has(w, fw, 'food') < initFoodKg) x.make(fw, 'food', initFoodKg - has(w, fw, 'food'), 'first stock');
        if (has(w, fw, 'supplies') < initSupKg) x.make(fw, 'supplies', initSupKg - has(w, fw, 'supplies'), 'first stock');
      }
    }
    const wantShips = (my.need[f]?.food || 0) > 1.5e6 ? FOOD.fleetLarge : (my.need[f]?.food || 0) > 0 ? FOOD.fleetEach : 1;
    food.ships[f] = [];
    food.next[f] = 0;
    for (let i = 0; i < wantShips; i++) {
      const s = buildFoodShip(x, f, fw);
      if (s) food.ships[f].push(s);
    }
  }

  // Initial local food stores for non-capital owned places
  for (const p in w.places) {
    const P = w.places[p];
    if (!P.own || !my.need[P.own] || p === my.home[P.own]) continue;
    const eat = baseEatOf(w, my, p, x);
    if (eat > LINE && has(w, p, 'food') < eat * FOOD.initDays) {
      x.make(p, 'food', eat * FOOD.initDays - has(w, p, 'food'), 'first stock');
    }
    food.places[p] = { own: P.own, size: sizeOf(w, p, x), empty: 0, refugees: [] };
  }
  return food;
}

export function ensureFood(w, my, x) {
  if (!my.food) initFood(w, my, x);
  return my.food;
}

function canFeed(w, my, g, needDay) {
  const H = my.home[g];
  if (!H || w.places[H]?.own !== g) return false;
  const fw = my.food?.worlds?.[g];
  const srcStore = fw && w.places[fw]?.own === g ? has(w, fw, 'food') : 0;
  const homeStore = has(w, H, 'food');
  const ownNeed = my.need[g]?.food || 0;
  return Math.max(srcStore, homeStore) > Math.max(needDay * FOOD.feedNeedDays, ownNeed * FOOD.feedOwnDays);
}

function nearestFeeder(w, my, x, p, curOwn, needDay) {
  const cands = my.fs
    .filter((g) => g !== curOwn && canFeed(w, my, g, needDay))
    .sort((a, b) => hops(w, x, p, my.home[a]) - hops(w, x, p, my.home[b]) || gap(w, p, my.home[a]) - gap(w, p, my.home[b]) || (a < b ? -1 : 1));
  return cands[0] || null;
}

function canPass(w, x, doorsFn, my, a, b, f) {
  if (!w.places[a] || !w.places[b]) return false;
  if (w.places[a].system === w.places[b].system) return true;
  if (doorsFn) return !!doorsFn(w, my, x, a, b, f);
  return true;
}

export function stepFood(w, my, x, { blocked, doors } = {}) {
  const F = ensureFood(w, my, x);
  F.way = F.way.filter((q) => w.ships[q.s] && w.ships[q.s].state !== 'wreck');
  F.refShips = F.refShips.filter((q) => w.ships[q.s] && w.ships[q.s].state !== 'wreck');

  // 1. Per-place food consumption, self-growing, refugee settling, and 60-day starvation flip
  for (const p in w.places) {
    const P = w.places[p];
    if (!P.own || !my.need[P.own]) {
      if (F.places[p]) delete F.places[p];
      continue;
    }
    const f = P.own;
    const st = (F.places[p] ??= { own: f, size: sizeOf(w, p, x), empty: 0, refugees: [] });
    if (st.own !== f) { st.own = f; st.empty = 0; }
    st.size = sizeOf(w, p, x);
    if (st.refugees?.length) st.refugees = st.refugees.filter((q) => w.day < q.until);

    const isCap = p === my.home[f] || P.kind === 'capital';
    const baseEat = baseEatOf(w, my, p, x);
    const refEat = refugeesAt(my, p) * FOOD.refugeeEat;

    if (!isCap && baseEat > LINE) {
      if (selfGrows(w, my, p, x)) x.make(p, 'food', baseEat * FOOD.selfGrow, 'local farm');
      const ate = Math.min(baseEat, has(w, p, 'food'));
      if (ate > LINE) x.use(p, 'food', ate, 'use');
    }
    if (refEat > LINE) {
      const ateR = Math.min(refEat, has(w, p, 'food'));
      if (ateR > LINE) x.use(p, 'food', ateR, 'refugees');
    }

    const totalEat = baseEat + refEat;
    if (totalEat > LINE) {
      const days = has(w, p, 'food') / totalEat;
      if (days <= FOOD.emptyDays) st.empty = (st.empty || 0) + 1;
      else if (days >= FOOD.hungryDays) st.empty = Math.max(0, (st.empty || 0) - 2);
      else st.empty = Math.max(0, (st.empty || 0) - 1);

      if (!isCap && st.empty >= FOOD.flipDays) {
        const to = nearestFeeder(w, my, x, p, f, totalEat);
        if (to) {
          x.give(p, to);
          st.own = to;
          st.empty = 0;
          F.stats.flipped++;
          x.say('place.starved', { place: p, from: f, to });
        }
      }
    } else {
      st.empty = 0;
    }
  }

  // 2. Refugee evacuation waves from destroyed stations
  const keepEvac = [];
  for (const ev of F.evac) {
    if (ev.wavesLeft <= 0) continue;
    if (w.day < ev.nextDay) { keepEvac.push(ev); continue; }
    const targets = Object.keys(w.places)
      .filter((q) => {
        const Q = w.places[q];
        return q !== ev.from && Q.own && Q.kind !== 'gate' && (Q.own === ev.own || rel(w, ev.own, Q.own) === 'ally') && my.need[Q.own];
      })
      .sort((a, b) => hops(w, x, ev.from, a) - hops(w, x, ev.from, b) || gap(w, ev.from, a) - gap(w, ev.from, b) || (a < b ? -1 : 1))
      .slice(0, 2);
    if (!targets.length) continue;
    const target = targets[(FOOD.refugeeWaves - ev.wavesLeft) % targets.length];
    const wavePeople = Math.round(ev.people / ev.wavesLeft);
    const s = buildRefShip(x, ev.own, ev.from);
    if (s) {
      const d = tripDays(w, x, ev.from, target);
      x.go(s, target, d);
      F.refShips.push({ s, from: ev.from, to: target, own: ev.own, people: wavePeople });
      F.stats.evacLaunched++;
      ev.people -= wavePeople;
      ev.wavesLeft--;
      ev.nextDay = w.day + FOOD.refugeeGap;
    } else {
      ev.wavesLeft = 0;
    }
    if (ev.wavesLeft > 0 && ev.people > 0) keepEvac.push(ev);
  }
  F.evac = keepEvac;

  // 3. Dedicated food freighter maintenance & nearest-first dispatch
  const inWay = new Set(F.way.map((q) => q.s));
  for (const f of my.fs) {
    const H = my.home[f];
    if (!H || w.places[H]?.own !== f) continue;
    let fw = F.worlds[f];
    const ownedFoodSrcs = [...new Set(my.src.filter((q) => q.g === 'food' && !q.wreck && w.places[q.p]?.own === f).map((q) => q.p))];
    if ((!fw || w.places[fw]?.own !== f) && ownedFoodSrcs.length) {
      fw = ownedFoodSrcs[0];
      F.worlds[f] = fw;
    }
    const fwOwned = !!(fw && w.places[fw]?.own === f);
    // Pick the best loading source: any owned food source (or H) with the most surplus food
    const pickSource = () => {
      const cands = ownedFoodSrcs.length ? ownedFoodSrcs : [H];
      return cands
        .filter((p) => !(blocked && blocked(w, my, x, p, f)))
        .sort((a, b) => (has(w, b, 'food') - eatOf(w, my, b, x) * 3) - (has(w, a, 'food') - eatOf(w, my, a, x) * 3) || (a < b ? -1 : 1))[0] || (fwOwned ? fw : H);
    };
    const bestSrc = pickSource();
    const wantShips = (my.need[f]?.food || 0) > 1.5e6 ? FOOD.fleetLarge : (my.need[f]?.food || 0) > 0 ? FOOD.fleetEach : 1;

    const l = (F.ships[f] = (F.ships[f] || []).filter((s) => w.ships[s] && w.ships[s].state !== 'wreck' && w.ships[s].own === f));
    if (l.length < wantShips && w.day >= (F.next[f] || 0) && has(w, H, 'plate') >= FOOD.freighterPlate * 1.5 && x.use(H, 'plate', FOOD.freighterPlate, 'food freighter')) {
      const s = buildFoodShip(x, f, H);
      if (s) l.push(s);
      F.next[f] = w.day + FOOD.replaceDays;
    }

    // Track inbound food per destination for this faction
    const inbound = {};
    for (const q of F.way) {
      if (!q.back && w.ships[q.s]?.own === f) inbound[q.to] = (inbound[q.to] || 0) + (w.ships[q.s].hold?.food || 0);
    }

    const srcFarm = my.src.find((q) => q.p === bestSrc && q.farm);
    const supNeedDay = srcFarm ? srcFarm.rate * RECIPE.food.in.supplies : 0;

    for (const s of l) {
      const S = w.ships[s];
      if (!S || S.at == null || S.state !== 'fit' || inWay.has(s)) continue;
      const atFoodSrc = ownedFoodSrcs.includes(S.at) && !(blocked && blocked(w, my, x, S.at, f)) && has(w, S.at, 'food') > eatOf(w, my, S.at, x) * 4;
      const loadAt = atFoodSrc ? S.at : bestSrc;
      if (S.at !== loadAt) {
        // Unload any leftover cargo if at home or own port
        if (w.places[S.at]?.own === f) {
          for (const g of Object.keys(S.hold)) if (S.hold[g] > LINE) x.move(s, S.at, g, S.hold[g]);
        }
        if (S.wear > 0 && S.at === H) x.mend(s, .05);
        // If at home and food world is separate & needs farm supplies, carry supplies back
        if (S.at === H && loadAt !== H && supNeedDay > 0 && has(w, loadAt, 'supplies') < supNeedDay * FOOD.farmSuppliesDays) {
          const spare = Math.max(0, has(w, H, 'supplies') - (my.need[f]?.supplies || 0) * 6);
          const needSup = supNeedDay * FOOD.farmSuppliesDays - has(w, loadAt, 'supplies');
          const kg = Math.min(FOOD.freighterLoad, room(S, 'supplies'), spare, needSup);
          if (kg > 100) x.move(H, s, 'supplies', kg);
        }
        if (canPass(w, x, doors, my, S.at, loadAt, f)) {
          const d = tripDays(w, x, S.at, loadAt);
          F.way.push({ s, from: S.at, to: loadAt, back: true });
          inWay.add(s);
          x.go(s, loadAt, d);
        }
        continue;
      }

      // Freighter is at a food source (loadAt): unload any returned cargo first
      for (const g of Object.keys(S.hold)) if (S.hold[g] > LINE) x.move(s, loadAt, g, S.hold[g]);
      if (S.wear > 0) x.mend(s, .05);
      if (blocked && blocked(w, my, x, loadAt, f)) continue;

      // Dock crowding from refugees slows loading turnaround (delay once, then depart)
      const slow = dockSlow(my, loadAt);
      if (slow > 1.05) {
        if (F.dockWait[s] == null) { F.dockWait[s] = w.day + Math.max(1, Math.round(slow - 1)); continue; }
        if (w.day < F.dockWait[s]) continue;
        delete F.dockWait[s];
      } else if (F.dockWait[s] != null) {
        delete F.dockWait[s];
      }

      // Nearest-first delivery list: closest places to food source get loaded first;
      // if capital is separate from this source and low, feed capital so the faction doesn't starve with surplus at an outpost
      const capLow = loadAt !== H && (eatOf(w, my, H, x) > LINE) && (has(w, H, 'food') + (inbound[H] || 0)) < eatOf(w, my, H, x) * FOOD.capLowDays && canPass(w, x, doors, my, loadAt, H, f);
      const targets = Object.keys(w.places)
        .filter((p) => {
          const P = w.places[p];
          if (!P || P.own !== f || p === loadAt) return false;
          const eat = eatOf(w, my, p, x);
          if (!(eat > LINE)) return false;
          const cur = has(w, p, 'food') + (inbound[p] || 0);
          const lim = p === H ? FOOD.capDispatchDays : FOOD.dispatchDays;
          return cur < eat * lim && canPass(w, x, doors, my, loadAt, p, f);
        })
        .sort((a, b) => (capLow ? (b === H) - (a === H) : 0) || hops(w, x, loadAt, a) - hops(w, x, loadAt, b) || gap(w, loadAt, a) - gap(w, loadAt, b) || (a < b ? -1 : 1));

      if (!targets.length) continue;
      const to = targets[0];
      const toEat = eatOf(w, my, to, x);
      const wantKg = Math.max(0, toEat * (to === H ? FOOD.capTargetDays : FOOD.targetDays) - (has(w, to, 'food') + (inbound[to] || 0)));
      const srcEat = eatOf(w, my, loadAt, x);
      const keepAtSrc = to === H ? srcEat * FOOD.capSrcKeepDays : srcEat * FOOD.reserveDays;
      const avail = Math.max(0, has(w, loadAt, 'food') - keepAtSrc);
      const kg = Math.min(FOOD.freighterLoad, room(S, 'food'), avail, wantKg);
      if (!(kg > 500)) continue;

      x.move(loadAt, s, 'food', kg);
      inbound[to] = (inbound[to] || 0) + kg;
      const d = tripDays(w, x, loadAt, to);
      F.way.push({ s, from: loadAt, to, back: false });
      inWay.add(s);
      x.go(s, to, d);
    }
  }
}

export function onFoodArrive(w, my, x, e) {
  const F = my.food;
  if (!F) return;

  // Refugee ship arrival
  const ri = F.refShips.findIndex((q) => q.s === e.ship);
  if (ri >= 0) {
    const q = F.refShips[ri];
    if (e.at === q.to) {
      F.refShips.splice(ri, 1);
      const P = w.places[e.at];
      if (P?.own && my.need[P.own]) {
        const st = (F.places[e.at] ??= { own: P.own, size: sizeOf(w, e.at, x), empty: 0, refugees: [] });
        st.refugees.push({ people: q.people, until: w.day + FOOD.refugeeSettle, from: q.from });
        F.stats.evacArrived += q.people;
        x.say('refugees.arrived', { place: e.at, people: q.people, from: q.from });
      }
      if (w.ships[q.s]) x.scrap(q.s);
    }
    return;
  }

  // Food freighter arrival
  const fi = F.way.findIndex((q) => q.s === e.ship);
  if (fi < 0 || e.at !== F.way[fi].to) return;
  const q = F.way[fi];
  F.way.splice(fi, 1);
  const S = w.ships[q.s], P = w.places[e.at];
  if (!S || !P?.own) return;
  if (P.own !== S.own && rel(w, S.own, P.own) !== 'ally') return; // destination fell: keep cargo and fly home
  const foe = (x.ask('war', 'fleets', { at: e.at }) || []).find((m) => m.f !== 'xft' && rel(w, m.f, P.own) === 'war' && m.ships.some((s) => w.ships[s]));
  for (const g of Object.keys(S.hold)) {
    if (foe) stow(w, x, q.s, foe.ships, g, S.hold[g] * .5);
    if (S.hold[g] > LINE) {
      if (g === 'food' && !q.back) F.stats.delivered += S.hold[g];
      x.move(q.s, e.at, g, S.hold[g]);
    }
  }
  if (foe) x.harm(q.s, .3);
}

export function onFoodShipLost(w, my, e) {
  const F = my.food;
  if (!F) return;
  const fi = F.way.findIndex((q) => q.s === e.ship);
  if (fi >= 0) F.way.splice(fi, 1);
  const ri = F.refShips.findIndex((q) => q.s === e.ship);
  if (ri >= 0) F.refShips.splice(ri, 1);
  for (const f in F.ships) {
    const i = F.ships[f].indexOf(e.ship);
    if (i >= 0) {
      F.ships[f].splice(i, 1);
      F.stats.lost++;
    }
  }
  delete F.dockWait[e.ship];
}

export function onFoodShipTaken(w, my, e) {
  const F = my.food;
  if (!F) return;
  F.way = F.way.filter((q) => q.s !== e.ship);
  F.refShips = F.refShips.filter((q) => q.s !== e.ship);
  for (const f in F.ships) F.ships[f] = F.ships[f].filter((s) => s !== e.ship);
  delete F.dockWait[e.ship];
}

export function onPlaceDestroyed(w, my, e) {
  const F = my.food;
  if (!F) return;
  const p = e.place, own = e.was;
  const P = w.places[p];
  if (!own || !my.need[own] || P?.kind === 'gate') return;
  if (!(FACTION[own]?.people > 0)) return;
  const sz = F.places[p]?.size ?? 3;
  const people = Math.round(FOOD.refugeePeople * (.6 + .25 * sz));
  F.evac.push({ from: p, own, people, wavesLeft: FOOD.refugeeWaves, nextDay: w.day + 1 });
  delete F.places[p];
}
