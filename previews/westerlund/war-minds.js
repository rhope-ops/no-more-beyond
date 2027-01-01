// Staff decision engine: guarding food lines, hunting enemy lines, blocking gates,
// raiding stations, lasting blows, worth-driven targets, and the 8-choice XFT/war table
// (hold, leave, dig_less, fetch_piece, lure_rival, strike_hurt, truce, keep_reserve).
// Pure plain data; every invented number sits in the single sample table MINDS below.
// Xenoforms remain unknowable: no reason text ever explains why they come.
import { chance, might } from './intel.js';
import { STYLE, HULLS, PROVOKED } from './intel-data.js';
import { rel, pair } from './game-core.js';
import { linked } from './game-gates.js';
import { fieldOf, hexAt, apart as hexApart } from './game-hex.js';

export const MINDS = {
  lineTTL: 15,             // sample: days a seen enemy convoy/food line stays in staff memory
  maxLines: 6,             // sample: max seen enemy lines kept per faction
  maxLog: 16,              // sample: plain staff decision lines retained in world state
  escortMin: 1,            // sample: min warships detached to escort a freighter
  escortMax: 2,            // sample: max warships detached to escort a freighter
  escortKeepHome: 2,       // sample: warships kept in pool before detaching an escort
  guardWorth: 1.55,        // sample: base worth for guarding own food line
  huntWorth: 1.15,         // sample: base worth for hunting a seen enemy food/trade line
  gateWorth: 1.15,         // sample: base worth for holding a strategic gate
  raidWorth: 1.15,         // sample: base worth for raiding an enemy station
  capitalRaidPenalty: .45, // sample: capitals have strong forts and cannot be razed; prefer outlying stations
  dupRaidPenalty: .55,     // sample: penalty when another friendly raid already targets the same place
  foodWorldBonus: 1.8,     // sample: extra worth multiplier for raiding/guarding a food world
  hungryGuardMult: 1.45,   // sample: urgency weight for guarding a hungry outlying port
  normalGuardMult: .9,     // sample: base urgency weight for guarding a fed outlying port
  guardOdds: .82,          // sample: assumed defensive odds when guarding an own line
  gateOdds: .75,           // sample: assumed odds when holding a friendly or neutral gate
  orderedGateMult: 2.8,    // sample: worth multiplier for a leader-ordered gate blockade
  neutralGateMult: .85,    // sample: worth multiplier for a non-owned, non-ordered gate
  aimedRaidMult: 1.6,      // sample: worth multiplier for a leader-aimed raid target
  ecoValScale: 5e5,        // sample: trade worth divisor for raid value bonus (capped at +0.6)
  huntOddsFactor: .88,     // sample: multiplier on bar for line-hunting risk tolerance
  holdFloor: .32,          // sample: score floor below which a careful staff holds still
  distressMaxHops: 3,      // sample: max hops for a fleet to answer a station distress call
  distressMinOdds: .46,    // sample: minimum odds to answer a station distress call
  carelessAttack: .12,     // sample: reckless attack odds threshold when careless about odds
  guardPatrolDays: 5,      // sample: days a guard_line fleet lingers after reaching its station
  garrisonDays: 6,         // sample: days an escort garrison waits at an outlying food world after arrival
  huntPatrolDays: 5,       // sample: days a line-hunter lingers on an enemy food route after arrival
  // Lasting blows: a place/faction feeds & replaces fewer ships for a full year after a blow
  blowDays: 365,           // sample: duration in days that a blow degrades support & yards
  maxBlows: 24,            // sample: bounded blow records kept per faction
  maxPlaceBlows: 12,       // sample: bounded blow records kept per place
  blowShip: .18,           // sample: blow weight per lost warship
  blowFreighter: .24,      // sample: blow weight per lost food freighter
  blowStation: .36,        // sample: blow weight per razed/heavily struck station
  blowXeno: .45,           // sample: blow weight per direct XFT strike
  blowCapSlope: .62,       // sample: support cap reduction slope per unit of decayed blow
  blowCapFloor: .32,       // sample: minimum sustainable fleet fraction after severe blows
  blowSlipSlope: .65,      // sample: yard slip reduction slope per unit of decayed blow
  blowSlipFloor: .35,      // sample: minimum yard slip multiplier (never below 1 slip)
  capPerStation: 2.0,      // sample: extra warship capacity supported by each held non-capital station
  capPerGate: .9,          // sample: extra warship capacity supported by each held gate
  capFoodFloor: .38,       // sample: support multiplier floor when faction food is depleted
  // Core/rim strategic worth & 8-choice XFT response prices
  coreWorthBonus: .65,     // sample: extra raid/claim worth multiplier inside the Westerlund core
  throttleDays: 10,        // sample: days dig_less cuts extraction signature after an XFT sign
  throttleCut: .4,         // sample: mining multiplier while throttled (price: 60% output lost)
  truceDays: 45,           // sample: ceasefire length when hurt factions pause hostilities
  truceBlowMin: .32,       // sample: minimum blow load that makes a faction weigh a truce
  lureDays: 14,            // sample: days an XFT lure stays active near a rival's holding
  lureStandingCost: -6,    // sample: diplomatic price when caught luring an XFT toward a rival
  fetchWorth: 1.45,        // sample: base worth for fetching xenotech/salvage from a wake/trace
  strikeHurtMult: 1.55,    // sample: worth multiplier for striking a rival reeling from a blow
  strikeHurtMin: .22,      // sample: minimum rival blow load to qualify as hurt
  leavePrice: .18,         // sample: score cost of pulling back on a sign (false-sign waste)
  reserveWorth: .85,       // sample: worth for keeping a ready reserve during XFT activity or blows
  xftSignWindow: 12,       // sample: days a seen XFT sign stays urgent for staff planning
  // Leader personality weight curves derived from existing STYLE[f] fields
  wPeaceGuard: 1.45,
  wPeaceHunt: .25,
  wPeaceGate: 1.15,
  wPeaceRaid: .1,
  wPeaceHold: 1.2,
  wWarGate: .95,
  wWarHold: .85,
  wMaskGuard: .4,
  wMaskHuntBase: .9,
  wMaskHuntSlope: 1.1,
  wMaskRaidBase: 1.15,
  wMaskRaidSlope: .3,
};

const clip = (n, a, b) => Math.max(a, Math.min(b, n));
const round3 = (n) => Math.round(n * 1000) / 1000;

export function carelessOf(w, f) {
  const c = w?.options?.careless?.[f];
  return {
    freighters: c === 'freighters' || c === 'both' || c === 'all',
    odds: c === 'odds' || c === 'both' || c === 'all',
    xft: c === 'xft' || c === 'all',
  };
}

// ---- Lasting blows (1-year decay) ----
export function recordBlow(my, day, f, amount, kind, place = null) {
  if (!f || f === 'xft' || f === 'pir' || !(amount > 0)) return;
  my.blows ??= {};
  const list = (my.blows[f] ??= []);
  const cut = day - MINDS.blowDays;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].day <= cut) list.splice(i, 1);
  list.push({ day, amount: round3(amount), kind, ...(place && { place }) });
  if (list.length > MINDS.maxBlows) list.splice(0, list.length - MINDS.maxBlows);
  if (place) {
    my.placeBlows ??= {};
    const pl = (my.placeBlows[place] ??= []);
    for (let i = pl.length - 1; i >= 0; i--) if (pl[i].day <= cut) pl.splice(i, 1);
    pl.push({ day, amount: round3(amount), kind, f });
    if (pl.length > MINDS.maxPlaceBlows) pl.splice(0, pl.length - MINDS.maxPlaceBlows);
  }
}

export function blowLoad(my, day, f) {
  const list = my?.blows?.[f];
  if (!list?.length) return 0;
  let sum = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const age = day - b.day;
    if (age < 0 || age >= MINDS.blowDays) continue;
    sum += b.amount * (1 - age / MINDS.blowDays);
  }
  return round3(sum);
}

export function placeBlowLoad(my, day, place, f = null) {
  const list = my?.placeBlows?.[place];
  if (!list?.length) return 0;
  let sum = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (f && b.f && b.f !== f) continue;
    const age = day - b.day;
    if (age < 0 || age >= MINDS.blowDays) continue;
    sum += b.amount * (1 - age / MINDS.blowDays);
  }
  return round3(sum);
}

export function supportCap(S, f) {
  const { w, my, x } = S;
  const base = (STYLE[f]?.fleet?.[1] || 4) * 2;
  const held = S.held(f);
  const stations = held.filter((p) => w.places[p].kind !== 'gate' && p !== S.home(f)).length;
  const gates = held.filter((p) => w.places[p].kind === 'gate').length;
  const raw = base + stations * MINDS.capPerStation + gates * MINDS.capPerGate;
  const foodShort = x.ask('trade', 'short', { f })?.food ?? 0;
  const foodMult = clip(1 - foodShort * (1 - MINDS.capFoodFloor), MINDS.capFoodFloor, 1);
  const load = blowLoad(my, w.day, f);
  const blowMult = Math.max(MINDS.blowCapFloor, 1 / (1 + load * MINDS.blowCapSlope));
  return Math.max(STYLE[f]?.fleet?.[0] || 2, Math.round(raw * foodMult * blowMult));
}

export function slipFactor(my, day, f, homePlace) {
  const load = blowLoad(my, day, f) * .6 + (homePlace ? placeBlowLoad(my, day, homePlace, f) : 0);
  return Math.max(MINDS.blowSlipFloor, 1 / (1 + load * MINDS.blowSlipSlope));
}

export function throttled(my, day, place) {
  return (my?.throttle?.[place] || 0) > day;
}

export function inTruce(my, day, a, b) {
  if (!my?.truces) return false;
  return (my.truces[pair(a, b)] || 0) > day;
}

// ---- System worth: drives rim-to-core expansion, targets, and mood() competition ----
export function systemWorth(w, my, y, f = null) {
  const sys = w.systems[y];
  if (!sys) return 0;
  const depth = sys.coreDepth ?? .3;
  let nev = 0, metal = 0, places = 0, free = 0, rival = 0;
  for (const p in w.places) {
    const P = w.places[p];
    if (P.system !== y || P.kind === 'gate' || P.own === 'free') continue;
    places++;
    nev += P.nev || 0;
    metal += P.metal || 0;
    if (!P.own) free++;
    else if (f && P.own !== f) rival++;
  }
  const base = 10 + depth * 35 + nev * 18 + metal * .6 + free * 6 + rival * 3 + (sys.near?.length || 0) * 2;
  const xenoRisk = (my?.xeno?.signs || []).some((q) => (f ? q.by?.includes(f) : q.seen != null) && w.day - q.day <= MINDS.xftSignWindow && w.places[q.place]?.system === y) ? .88 : 1;
  return Math.round(base * (places ? xenoRisk : .5) * 10) / 10;
}

// Compute the faction's key strategic system + live port needs for player involvement
export function prioritySystem(S, f) {
  const { w, my, x } = S;
  if (!f || !my.home?.[f]) return null;
  const sysIds = Object.keys(w.systems);
  if (!sysIds.length) return null;
  const ranked = sysIds.map((y) => {
    const sys = w.systems[y];
    const worth = systemWorth(w, my, y, f);
    const ownHere = Object.values(w.places).filter((p) => p.system === y && p.own === f && p.kind !== 'gate').length;
    const foeHere = Object.values(w.places).filter((p) => p.system === y && p.own && p.own !== f && p.own !== 'free' && p.kind !== 'gate' && S.enemy(f, p.own)).length;
    const freeHere = Object.values(w.places).filter((p) => p.system === y && !p.own && p.kind !== 'gate').length;
    const score = worth + (foeHere ? 14 : 0) + (freeHere ? 10 : 0) + (ownHere && sys.coreDepth >= .5 ? 12 : 0) - (sys.rim && sys.homeOf !== f ? 18 : 0);
    return { y, sys, worth, ownHere, foeHere, freeHere, score };
  }).sort((a, b) => b.score - a.score || (a.y < b.y ? -1 : 1));
  const best = ranked[0];
  if (!best) return null;
  const needs = [];
  for (const p in w.places) {
    const P = w.places[p];
    if (P.own !== f || P.kind === 'gate') continue;
    const pf = x.ask('trade', 'placeFood', { at: p });
    if (pf?.hungry) needs.push({ kind: 'food', place: p, name: P.name, system: P.system, good: 'food', kg: Math.round(pf.eat * 5), urgent: true, text: `${P.name} needs food (${pf.days.toFixed(1)}d left).` });
    const W = my.works?.[p];
    if (W && W.hp < .8) needs.push({ kind: 'repair', place: p, name: P.name, system: P.system, good: 'plate', kg: 5e5, urgent: W.hp < .5, text: `${P.name} needs plate for repairs (${Math.round(W.hp * 100)}% hull).` });
  }
  const hasSign = (my.xeno?.signs || []).some((q) => q.by?.includes(f) && w.day - q.day <= MINDS.xftSignWindow && w.places[q.place]?.system === best.y);
  const reason = best.sys.coreDepth >= .85
    ? 'High nevenite density in the core.'
    : best.foeHere
      ? 'Contested system holding hostile forces.'
      : best.freeHere
        ? 'Unclaimed resources within reach.'
        : 'Key corridor linking the rim to the core.';
  return {
    system: best.y,
    name: best.sys.name,
    worth: best.worth,
    coreDepth: best.sys.coreDepth ?? .3,
    rim: !!best.sys.rim,
    reason,
    xenoAlert: hasSign,
    needs: needs.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || a.place.localeCompare(b.place)).slice(0, 4),
  };
}

export function logChoice(w, my, x, entry) {
  my.staffLog ??= [];
  const data = {
    f: entry.f,
    act: entry.act,
    target: entry.target ?? null,
    why: entry.why,
    vs: entry.vs ?? 'none',
    price: entry.price ?? 'none',
    score: round3(entry.score || 0),
  };
  const line = { day: w.day, ...data };
  my.staffLog.push(line);
  if (my.staffLog.length > MINDS.maxLog) my.staffLog.splice(0, my.staffLog.length - MINDS.maxLog);
  x.say('staff.choice', data);
  return line;
}

// Record enemy freighters (food or trade) seen by a faction's eyes (stations, probes, fleets in same field)
export function spotLines(S) {
  const { w, my } = S;
  my.seenLines ??= {};
  for (const f in my.seenLines) {
    my.seenLines[f] = my.seenLines[f].filter((q) => w.day - q.day <= MINDS.lineTTL);
    if (!my.seenLines[f].length) delete my.seenLines[f];
  }
  const fieldEyes = new Map();
  const addEye = (field, f) => {
    if (!field || !my.K[f]) return;
    let set = fieldEyes.get(field);
    if (!set) fieldEyes.set(field, set = new Set());
    set.add(f);
  };
  for (const p in my.works) {
    const P = w.places[p];
    if (P?.own && P.hex) addEye(fieldOf(P.hex), P.own);
  }
  for (const q of my.probes || []) {
    const P = w.places[q.site];
    if (P?.hex) addEye(fieldOf(P.hex), q.f);
  }
  for (const id in my.fleets) {
    const m = my.fleets[id];
    if (!m.ships.length || m.f === 'xft') continue;
    const h = hexAt(w, m.ships[0]);
    if (h) addEye(fieldOf(h), m.f);
  }
  for (const s in w.ships) {
    const sh = w.ships[s];
    if (!sh || sh.state !== 'fit' || sh.at != null || !sh.from || !sh.to) continue;
    if (!S.isFreighter(sh)) continue;
    const h = hexAt(w, s);
    if (!h) continue;
    const watchers = fieldEyes.get(fieldOf(h));
    if (!watchers?.size) continue;
    const isFood = !!sh.tags?.includes('role:food');
    for (const f of watchers) {
      if (f === sh.own || !S.enemy(f, sh.own)) continue;
      const list = (my.seenLines[f] ??= []);
      const hit = list.find((q) => q.own === sh.own && q.from === sh.from && q.to === sh.to);
      if (hit) { hit.day = w.day; hit.food ||= isFood; }
      else {
        list.push({ own: sh.own, from: sh.from, to: sh.to, day: w.day, food: isFood });
        if (list.length > MINDS.maxLines) list.shift();
      }
      if (STYLE[f]?.shares) {
        for (const ally of S.fs) {
          if (ally === f || ally === sh.own || rel(w, f, ally) === 'war' || !S.enemy(ally, sh.own)) continue;
          const al = (my.seenLines[ally] ??= []);
          const ah = al.find((q) => q.own === sh.own && q.from === sh.from && q.to === sh.to);
          if (ah) { ah.day = w.day; ah.food ||= isFood; }
          else {
            al.push({ own: sh.own, from: sh.from, to: sh.to, day: w.day, food: isFood });
            if (al.length > MINDS.maxLines) al.shift();
          }
        }
      }
    }
  }
}

// Leader personality weights derived strictly from existing STYLE[f] characters
function leaderWeights(style) {
  const peace = !!style.peace;
  const courage = style.courage ?? .6; // lower courage = bolder in game-war.js (bar = courage - 0.1)
  const mask = style.mask ?? 0;
  const bold = clip(1.25 - courage, .4, 1.3);
  const caution = clip(courage + .35, .6, 1.35);
  return {
    guard_line: (peace ? MINDS.wPeaceGuard : 1) * caution * (1 + mask * MINDS.wMaskGuard),
    hunt_line: peace ? MINDS.wPeaceHunt : (MINDS.wMaskHuntBase + mask * MINDS.wMaskHuntSlope) * bold,
    block_gate: (peace ? MINDS.wPeaceGate : MINDS.wWarGate) * caution,
    raid_station: peace ? MINDS.wPeaceRaid : bold * (MINDS.wMaskRaidBase - mask * MINDS.wMaskRaidSlope),
    hold: (peace ? MINDS.wPeaceHold : MINDS.wWarHold) * caution,
    leave: caution * (peace ? 1.25 : .9),
    dig_less: caution * (style.trust >= 1.2 ? 1.2 : .85),
    fetch_piece: (style.pays ? 1.3 : .95) * bold,
    lure_rival: peace ? .2 : (.5 + mask * 1.4),
    strike_hurt: peace ? .2 : bold * 1.25,
    truce: (peace ? 1.5 : .85) * caution,
    keep_reserve: caution * (peace ? 1.35 : 1.0),
  };
}

// Assign real warship escorts to fly WITH outbound food/trade freighters
export function assignEscorts(S, f) {
  const { w, x, my } = S;
  const care = carelessOf(w, f);
  if (care.freighters) return 0;
  const foes = S.foes(f);
  if (!foes.length) return 0;

  const escorted = new Set();
  for (const m of S.of(f)) if (m.task === 'escort' && m.protect) escorted.add(m.protect);

  const freighters = [];
  for (const s in w.ships) {
    const sh = w.ships[s];
    if (!sh || sh.own !== f || sh.state !== 'fit' || sh.at != null || !sh.to || !sh.from) continue;
    if (!S.isFreighter(sh) || escorted.has(s)) continue;
    const isFood = !!sh.tags?.includes('role:food');
    if (sh.since !== w.day) continue;
    freighters.push({ s, sh, isFood });
  }
  if (!freighters.length) return 0;
  freighters.sort((a, b) => (b.isFood ? 1 : 0) - (a.isFood ? 1 : 0) || (a.s < b.s ? -1 : 1));

  let assigned = 0;
  const H = S.home(f);
  for (const fr of freighters) {
    const pool = S.of(f).filter((m) => (
      !m.sov
      && !S.inBattle(m.id)
      && m.at === fr.sh.from
      && (m.task === 'home' || m.task === 'guard_line' || m.task === 'patrol' || m.task === 'reserve')
      && m.ships.length > (m.at === H ? MINDS.escortKeepHome : 0)
      && m.ships.every((id) => w.ships[id]?.state === 'fit')
    ));
    if (!pool.length) {
      if (fr.isFood && fr.sh.from !== H && H && !S.of(f).some((q) => !q.sov && (q.goal === fr.sh.from || q.at === fr.sh.from) && (q.task === 'guard_line' || q.task === 'patrol' || q.task === 'escort'))) {
        const homePool = S.of(f).filter((m) => !m.sov && !S.inBattle(m.id) && m.task === 'home' && m.at === H && m.ships.length > MINDS.escortKeepHome && m.ships.every((id) => w.ships[id]?.state === 'fit'));
        if (homePool.length) {
          const donor = homePool[0];
          const takeN = Math.min(MINDS.escortMax, donor.ships.length - MINDS.escortKeepHome);
          if (takeN >= MINDS.escortMin) {
            const sorted = [...donor.ships].sort((a, b) => (HULLS[w.ships[a]?.hull]?.cls || 0) - (HULLS[w.ships[b]?.hull]?.cls || 0));
            const escShips = sorted.slice(0, takeN);
            donor.ships = donor.ships.filter((id) => !escShips.includes(id));
            const gm = S.fleet(f, escShips, H);
            S.send(gm, fr.sh.from, 'guard_line', { rounds: 0, guardLine: true, stayDays: MINDS.garrisonDays });
            logChoice(w, my, x, {
              f,
              act: 'guard_line',
              target: fr.sh.from,
              why: `station escort garrison (${takeN} ships) at food world ${fr.sh.from}`,
              vs: 'hold',
              price: `${takeN} warships off main line`,
              score: MINDS.guardWorth * MINDS.foodWorldBonus,
            });
          }
        }
      }
      continue;
    }
    const donor = pool[0];
    const keepMin = donor.at === H ? MINDS.escortKeepHome : 0;
    const takeN = Math.min(fr.isFood ? MINDS.escortMax : MINDS.escortMin, donor.ships.length - keepMin);
    if (takeN < MINDS.escortMin) continue;
    const sorted = [...donor.ships].sort((a, b) => (HULLS[w.ships[a]?.hull]?.cls || 0) - (HULLS[w.ships[b]?.hull]?.cls || 0));
    const escShips = sorted.slice(0, takeN);
    donor.ships = donor.ships.filter((id) => !escShips.includes(id));
    if (!donor.ships.length) delete my.fleets[donor.id];

    const em = S.fleet(f, escShips, fr.sh.from);
    em.task = 'escort';
    em.protect = fr.s;
    em.goal = fr.sh.to;
    em.route = [];
    em.at = null;
    em.next = fr.sh.to;
    em.until = fr.sh.due ?? (w.day + 2);
    const nowH = w.day * 24 + (w.hour || 0);
    const dueH = (fr.sh.due ?? (w.day + 1)) * 24 + (fr.sh.h1 || 0);
    const days = Math.max(1, Math.ceil((dueH - nowH) / 24));
    for (const id of escShips) x.go(id, fr.sh.to, days);
    my.count.escorts = (my.count.escorts || 0) + 1;
    assigned++;
    logChoice(w, my, x, {
      f,
      act: 'guard_line',
      target: fr.sh.to,
      why: `escort ${fr.isFood ? 'food' : 'trade'} ${fr.s} (${takeN} ships) from ${fr.sh.from}`,
      vs: 'hold',
      price: `${takeN} warships committed`,
      score: MINDS.guardWorth * (fr.isFood ? MINDS.foodWorldBonus : 1),
    });
  }
  return assigned;
}

// Threatened station calls the nearest available fleet when odds and way are good
export function distressCalls(S, f) {
  const { w, x, my } = S;
  if (!S.alive(f)) return 0;
  const G = S.order(f).great;
  if (G && (G.stage === 'muster' || G.stage === 'march')) return 0;
  const care = carelessOf(w, f);
  const style = S.style(f);
  const H = S.home(f);
  const fw = x.ask('trade', 'foodWorld', { f });

  const threatened = [];
  for (const p of S.held(f)) {
    const foesHere = Object.values(my.fleets).filter((m) => m.at === p && m.ships.length && S.enemy(m.f, f) && !S.isPassiveXeno(m));
    if (!foesHere.length) continue;
    if (care.freighters && p !== H) continue;
    if (care.xft && foesHere.every((m) => m.f === 'xft')) continue;
    const foeShips = foesHere.flatMap((m) => m.ships.map((s) => ({ id: s, hull: w.ships[s].hull, packs: w.ships[s].mods, wear: w.ships[s].wear })));
    const foeForce = { f: foesHere[0].f, ships: foeShips };
    const prio = (p === H ? 3 : p === fw ? 2.2 : 1);
    threatened.push({ p, foeForce, prio });
  }
  if (!threatened.length) return 0;
  threatened.sort((a, b) => b.prio - a.prio || (a.p < b.p ? -1 : 1));

  let answered = 0;
  for (const th of threatened) {
    if (S.of(f).some((m) => !m.sov && (m.goal === th.p && (m.task === 'aid' || m.task === 'defend') || m.at === th.p && !S.inBattle(m.id)))) continue;
    const cands = S.of(f)
      .filter((m) => m.ships.length && m.at && m.at !== th.p && !S.inBattle(m.id) && !m.camp && (!m.sov || th.p === H) && (m.task === 'home' || m.task === 'patrol' || m.task === 'hold' || m.task === 'reserve') && m.ships.every((s) => w.ships[s]?.state === 'fit'))
      .map((m) => ({ m, way: S.hops(m.at, th.p), odds: chance(S.force(m), th.foeForce) }))
      .filter((c) => Number.isFinite(c.way) && c.way > 0 && (care.odds || c.way <= MINDS.distressMaxHops))
      .sort((a, b) => a.way - b.way || b.odds - a.odds || (a.m.id < b.m.id ? -1 : 1));

    const best = cands[0];
    if (!best) continue;
    const minOdds = care.odds ? 0 : Math.max(MINDS.distressMinOdds, (style.courage ?? .6) - .2);
    if (best.odds < minOdds) {
      logChoice(w, my, x, {
        f,
        act: 'hold',
        target: th.p,
        why: `distress refused: odds ${round3(best.odds)} < ${round3(minOdds)} way ${best.way}`,
        vs: 'distress',
        price: 'station exposed',
        score: th.prio * best.odds / best.way,
      });
      continue;
    }
    if (S.send(best.m, th.p, 'aid', { rounds: 0 })) {
      my.count.distress = (my.count.distress || 0) + 1;
      answered++;
      logChoice(w, my, x, {
        f,
        act: 'distress',
        target: th.p,
        why: `station call: prio ${th.prio} odds ${round3(best.odds)} way ${best.way}`,
        vs: 'hold',
        price: 'fleet pulled off reserve',
        score: th.prio * best.odds / best.way,
      });
    }
  }
  return answered;
}

// Evaluate recent seen signs near a faction's holdings (note: NEVER reads whether a sign is real or false!)
function urgentSignsFor(S, f) {
  const { w, my } = S;
  const heldSet = new Set(S.held(f));
  return (my.xeno?.signs || []).filter((q) => {
    if (!q.by?.includes(f) || w.day - q.day > MINDS.xftSignWindow) return false;
    const P = w.places[q.place];
    if (!P) return false;
    if (heldSet.has(q.place)) return true;
    return S.held(f).some((h) => w.places[h]?.system === P.system);
  });
}

// Choose the best staff action from the unified table (with explicit prices) for an idle fleet m of faction f
export function chooseAction(S, f, m) {
  const { w, x, my } = S;
  const style = S.style(f);
  const O = S.order(f);
  const foes = S.foes(f).filter((g) => !inTruce(my, w.day, f, g));
  const care = carelessOf(w, f);
  const W = leaderWeights(style);
  const H = S.home(f);
  const fw = x.ask('trade', 'foodWorld', { f });
  const force = S.force(m);
  const myBlow = blowLoad(my, w.day, f);
  const provoked = (foe) => !style.peace || (w.day - (my.hit[f]?.[foe] ?? -999) < PROVOKED);
  const bar = care.odds ? 0 : (O.dare != null ? clip(style.courage - O.dare, .15, .9) : style.courage - .1);
  const signs = care.xft ? [] : urgentSignsFor(S, f);
  const liveXeno = Object.values(my.fleets).filter((q) => q.f === 'xft' && q.at && q.ships.length);
  const options = [];

  // 1. guard_line: patrol/defend own food world or hungry outlying port
  if (!care.freighters && foes.length) {
    const ownTargets = S.held(f).filter((p) => p !== m.at && w.places[p].kind !== 'gate');
    for (const p of ownTargets) {
      const pf = x.ask('trade', 'placeFood', { at: p });
      const isFw = p === fw;
      const urgent = isFw ? MINDS.foodWorldBonus : (pf?.hungry ? MINDS.hungryGuardMult : MINDS.normalGuardMult);
      const way = Math.max(1, S.hops(m.at, p));
      if (!Number.isFinite(way)) continue;
      if (S.of(f).some((q) => q !== m && q.goal === p && (q.task === 'guard_line' || q.task === 'patrol'))) continue;
      const odds = MINDS.guardOdds;
      const worth = MINDS.guardWorth * urgent * (1 + Math.min(.6, (x.ask('trade', 'short', { f })?.food || 0)));
      const score = (worth * odds / way) * W.guard_line;
      options.push({ act: 'guard_line', target: p, score, worth, odds, way, price: 'ships tied to supply lane', task: 'guard_line', extra: { rounds: 0, guardLine: true, stayDays: MINDS.guardPatrolDays } });
    }
  }

  // 2. hunt_line: intercept seen enemy food/convoy lines
  const seen = my.seenLines?.[f] || [];
  if (foes.length && seen.length) {
    for (const ln of seen) {
      if (!foes.includes(ln.own) || !provoked(ln.own)) continue;
      const target = w.places[ln.to]?.own === ln.own ? ln.to : (w.places[ln.from]?.own === ln.own ? ln.from : null);
      if (!target || target === m.at) continue;
      if (S.of(f).some((q) => q !== m && q.goal === target && q.task === 'hunt_line')) continue;
      const way = Math.max(1, S.hops(m.at, target));
      if (!Number.isFinite(way)) continue;
      const odds = chance(force, S.guards(f, target));
      if (!care.odds && odds < bar * MINDS.huntOddsFactor) continue;
      const worth = MINDS.huntWorth * (ln.food ? MINDS.foodWorldBonus : 1);
      const effOdds = care.odds ? 1 : odds;
      const score = (worth * effOdds / way) * W.hunt_line;
      options.push({ act: 'hunt_line', target, score, worth, odds, way, price: 'fuel + ambush risk', task: 'hunt_line', extra: { rounds: 0, stayDays: MINDS.huntPatrolDays } });
    }
  }

  // 3. block_gate: hold an ordered or high-worth strategic gate linking rim to core
  const gates = S.sites().filter((p) => linked(w.places[p]) && p !== m.at && !S.of(f).some((q) => q.goal === p && q.task === 'hold'));
  for (const p of gates) {
    const ordered = !!O.block?.includes(p);
    const own = w.places[p].own;
    if (!ordered && own && (!foes.includes(own) ? own !== f : !provoked(own))) continue;
    if (!ordered && !foes.length) continue;
    const way = Math.max(1, S.hops(m.at, p));
    if (!Number.isFinite(way) || way > 5) continue;
    const sysW = systemWorth(w, my, w.places[p].system, f) / 45;
    const odds = own && foes.includes(own) ? chance(force, S.guards(f, p)) : MINDS.gateOdds;
    if (!care.odds && !ordered && odds < bar) continue;
    const worth = MINDS.gateWorth * clip(sysW, .7, 1.8) * (ordered ? MINDS.orderedGateMult : (own === f ? 1.0 : MINDS.neutralGateMult));
    const effOdds = care.odds ? 1 : odds;
    const score = (worth * effOdds / way) * W.block_gate;
    options.push({ act: 'block_gate', target: p, score, worth, odds, way, price: 'fleet pinned at gate', task: 'hold', extra: { held: false, orderedHold: ordered } });
  }

  // 3b. contest_core: push inward into unclaimed rich core/mid fields (draws factions toward core Nevenite & XFTs)
  if (!care.odds || foes.length) {
    const coreFree = S.sites().filter((p) => {
      const P = w.places[p];
      return !P.own && P.kind === 'field' && (w.systems[P.system]?.coreDepth || 0) >= .55 && p !== m.at && !S.of(f).some((q) => q !== m && q.goal === p);
    });
    for (const p of coreFree.slice(0, 3)) {
      const P = w.places[p];
      const way = Math.max(1, S.hops(m.at, p));
      if (!Number.isFinite(way) || way > 5) continue;
      const worth = (1.1 + (w.systems[P.system]?.coreDepth || 0) * MINDS.coreWorthBonus + (P.nev || 0) * .35);
      const score = (worth * .82 / way) * W.raid_station;
      options.push({ act: 'contest_core', target: p, score, worth, odds: .82, way, price: 'fuel + XFT/rival risk in core', task: 'patrol', extra: { rounds: 0, stayDays: 4 } });
    }
  }

  // 4. raid_station / strike_hurt: pick targets by system worth, core richness, and rival weakness
  if (foes.length) {
    const aimed = (p) => !!O.aims?.some((a) => a === p || a === w.places[p].own);
    for (const p of S.sites()) {
      const own = w.places[p].own;
      if (!own || !foes.includes(own) || p === m.at || !provoked(own)) continue;
      const way = Math.max(1, S.hops(m.at, p));
      if (!Number.isFinite(way)) continue;
      const odds = chance(force, S.guards(f, p));
      if (!care.odds && odds < bar) continue;
      const P = w.places[p];
      const sysVal = systemWorth(w, my, P.system, f) / 45;
      const isCore = (w.systems[P.system]?.coreDepth || 0) >= .8;
      const isEnemyFw = x.ask('trade', 'foodWorld', { f: own }) === p;
      const ecoVal = x.ask('trade', 'worth', { f, place: p }) || 0;
      const foeBlow = blowLoad(my, w.day, own);
      const hurt = foeBlow >= MINDS.strikeHurtMin;
      const capPen = P.kind === 'capital' ? MINDS.capitalRaidPenalty : 1;
      const dupPen = S.of(f).some((q) => q !== m && q.goal === p && q.task === 'raid') ? MINDS.dupRaidPenalty : 1;
      const worth = MINDS.raidWorth * capPen * dupPen
        * clip(sysVal, .65, 1.8)
        * (isCore ? 1 + MINDS.coreWorthBonus * .35 : 1)
        * (hurt ? MINDS.strikeHurtMult : 1)
        * (aimed(p) ? MINDS.aimedRaidMult : 1)
        * (isEnemyFw ? MINDS.foodWorldBonus : 1)
        * (1 + Math.min(.6, ecoVal / MINDS.ecoValScale));
      const effOdds = care.odds ? 1 : odds;
      const actName = hurt ? 'strike_hurt' : 'raid_station';
      const weight = hurt ? W.strike_hurt : W.raid_station;
      const score = (worth * effOdds / way) * weight;
      options.push({
        act: actName,
        target: p,
        score,
        worth,
        odds,
        way,
        price: hurt ? 'fuel + battle wear' : 'fuel + attrition risk',
        task: 'raid',
        extra: { rounds: 0 },
      });
    }
  }

  // 5. XFT-driven tactical choices (skipped when careless about XFTs)
  if (!care.xft) {
    // 5a. leave: pull out from a place with a recent sign or live unknown contact
    const signedAt = signs.find((q) => q.place === m.at) || liveXeno.find((q) => q.at === m.at);
    if (signedAt && m.at !== H) {
      const score = (1.15 - MINDS.leavePrice) * W.leave;
      options.push({ act: 'leave', target: H, score, worth: 1.15, odds: .9, way: 1, price: 'lost holding days (even if sign is false)', task: 'back', extra: {} });
    }
    // 5b. dig_less: throttle extraction signature at a signed own station
    const sigOwn = signs.find((q) => w.places[q.place]?.own === f && !throttled(my, w.day, q.place));
    if (sigOwn) {
      const score = (.95 + (w.places[sigOwn.place]?.nev || 0) * .25) * W.dig_less;
      options.push({ act: 'dig_less', target: sigOwn.place, score, worth: 1.0, odds: .85, way: 1, price: `-${Math.round((1 - MINDS.throttleCut) * 100)}% output for ${MINDS.throttleDays}d`, effect: 'dig_less' });
    }
    // 5c. fetch_piece: sortie toward a faction-observed unfetched trace/wreck to recover salvage/xenotech
    const trace = (my.xeno?.traces || []).filter((t) => t.by?.includes(f) && !t.fetched && w.day - t.day <= 20 && t.place !== m.at).at(-1);
    if (trace) {
      const way = Math.max(1, S.hops(m.at, trace.place));
      const busyX = liveXeno.some((q) => q.at === trace.place);
      if (Number.isFinite(way) && way <= 4 && !busyX) {
        const score = (MINDS.fetchWorth / way) * W.fetch_piece * .72;
        options.push({ act: 'fetch_piece', target: trace.place, score, worth: MINDS.fetchWorth, odds: .75, way, price: 'fuel + lingering hazard', task: 'patrol', extra: { rounds: 0, stayDays: 3, fetch: true }, trace });
      }
    }
    // 5d. lure_rival: draw attention near a rival holding when an XFT sign/contact is nearby
    if (signs.length && foes.length && !style.peace) {
      const rivalHold = S.sites().find((p) => foes.includes(w.places[p].own) && w.places[p].kind !== 'capital' && w.places[p].system === w.places[signs[0].place]?.system && !(my.xeno?.lure?.[p] > w.day));
      if (rivalHold) {
        const way = Math.max(1, S.hops(m.at, rivalHold));
        if (Number.isFinite(way) && way <= 4) {
          const score = (1.1 / way) * W.lure_rival;
          options.push({ act: 'lure_rival', target: rivalHold, score, worth: 1.1, odds: .65, way, price: `fuel + standing (${MINDS.lureStandingCost})`, effect: 'lure_rival', foe: w.places[rivalHold].own });
        }
      }
    }
    // 5e. truce: pause hostilities with a rival when reeling from blows or food shortage
    const foodShort = x.ask('trade', 'short', { f })?.food ?? 0;
    if ((myBlow >= MINDS.truceBlowMin || foodShort > .35) && foes.length) {
      const cand = foes.find((g) => g !== 'mma' && !S.bound(f, g) && !inTruce(my, w.day, f, g));
      if (cand) {
        const score = (.9 + myBlow * .6 + foodShort * .5) * W.truce;
        options.push({ act: 'truce', target: cand, score, worth: 1.1, odds: .85, way: 1, price: `no raids on ${cand} for ${MINDS.truceDays}d`, effect: 'truce', foe: cand });
      }
    }
    // 5f. keep_reserve: hold a ready home reserve fleet while signs or blows are active
    const alreadyReserve = S.of(f).some((q) => q !== m && q.task === 'reserve');
    if (!alreadyReserve && m.at === H && (signs.length || myBlow >= .2)) {
      const score = (MINDS.reserveWorth + myBlow * .4 + (signs.length ? .3 : 0)) * W.keep_reserve;
      options.push({ act: 'keep_reserve', target: H, score, worth: MINDS.reserveWorth, odds: 1, way: 1, price: 'fewer active raids', effect: 'keep_reserve' });
    }
  }

  // 6. hold: stay at home berth
  const holdScore = MINDS.holdFloor * W.hold;
  options.push({ act: 'hold', target: H, score: holdScore, worth: MINDS.holdFloor, odds: 1, way: 1, price: 'none', task: null, extra: null });

  options.sort((a, b) => b.score - a.score || (a.act < b.act ? -1 : a.act > b.act ? 1 : 0) || ((a.target || '') < (b.target || '') ? -1 : 1));
  const best = options[0];
  const second = options.find((o) => o.act !== best.act) || options[1] || { act: 'none', score: 0 };

  if (best.effect === 'dig_less') {
    my.throttle ??= {};
    my.throttle[best.target] = w.day + MINDS.throttleDays;
    logChoice(w, my, x, { f, act: best.act, target: best.target, why: `cut extraction on recent sign`, vs: `${second.act} (${round3(second.score)})`, price: best.price, score: best.score });
    return best;
  }
  if (best.effect === 'lure_rival') {
    if (!S.send(m, best.target, 'patrol', { rounds: 0, stayDays: 3 })) {
      logChoice(w, my, x, { f, act: 'hold', target: H, why: `lure aborted: no route to ${best.target}`, vs: `${second.act} (${round3(second.score)})`, price: 'none', score: holdScore });
      return { act: 'hold', target: H, score: holdScore };
    }
    my.xeno.lure ??= {};
    my.xeno.lure[best.target] = w.day + MINDS.lureDays;
    if (best.foe) x.stand(f, best.foe, MINDS.lureStandingCost, 'suspected decoy');
    logChoice(w, my, x, { f, act: best.act, target: best.target, why: `feint patrol shifts contact risk toward ${best.foe}`, vs: `${second.act} (${round3(second.score)})`, price: best.price, score: best.score });
    return best;
  }
  if (best.effect === 'truce') {
    my.truces ??= {};
    my.truces[pair(f, best.foe)] = w.day + MINDS.truceDays;
    logChoice(w, my, x, { f, act: best.act, target: best.foe, why: `pause raids while recovering (blow ${round3(myBlow)})`, vs: `${second.act} (${round3(second.score)})`, price: best.price, score: best.score });
    return best;
  }
  if (best.effect === 'keep_reserve') {
    m.task = 'reserve';
    m.until = w.day + 6;
    logChoice(w, my, x, { f, act: best.act, target: H, why: `hold ready reserve (blow ${round3(myBlow)})`, vs: `${second.act} (${round3(second.score)})`, price: best.price, score: best.score });
    return best;
  }

  if (best.task) {
    const sent = S.send(m, best.target, best.task, best.extra || {});
    if (sent) {
      if (best.trace) best.trace.fetched = true;
      logChoice(w, my, x, {
        f,
        act: best.act,
        target: best.target,
        why: `worth ${round3(best.worth)} * odds ${round3(best.odds)} / way ${best.way}`,
        vs: `${second.act} (${round3(second.score)})`,
        price: best.price || 'none',
        score: best.score,
      });
      return best;
    }
  }
  logChoice(w, my, x, {
    f,
    act: 'hold',
    target: H,
    why: `best ${best.act} (${round3(best.score)}) <= hold (${round3(holdScore)})`,
    vs: `${second.act} (${round3(second.score)})`,
    price: 'none',
    score: holdScore,
  });
  return { act: 'hold', target: H, score: holdScore };
}

// Evaluate `leave` for non-idle fleets (patrol, guard_line, hold, hunt_line) sitting at a signed or live-contact place.
export function evacuateSigned(S, f) {
  const { w, x, my } = S;
  const care = carelessOf(w, f);
  if (care.xft) return 0;
  const H = S.home(f);
  if (!H) return 0;
  const signs = urgentSignsFor(S, f);
  const liveXeno = Object.values(my.fleets).filter((q) => q.f === 'xft' && q.at && q.ships.length);
  if (!signs.length && !liveXeno.length) return 0;
  const signedPlaces = new Set([...signs.map((q) => q.place), ...liveXeno.map((q) => q.at)]);
  const W = leaderWeights(S.style(f));
  let moved = 0;
  for (const m of S.of(f)) {
    if (m.sov || !m.at || m.at === H || S.inBattle(m.id) || m.camp) continue;
    if (!['patrol', 'guard_line', 'hold', 'hunt_line'].includes(m.task)) continue;
    if (!signedPlaces.has(m.at)) continue;
    const score = (1.15 - MINDS.leavePrice) * W.leave;
    if (score < MINDS.holdFloor * W.hold) continue;
    const from = m.at;
    if (S.send(m, H, 'back', {})) {
      moved++;
      logChoice(w, my, x, { f, act: 'leave', target: from, why: `pull back on unexplained sign/contact`, vs: 'hold', price: 'lost holding days (even if sign is false)', score });
    }
  }
  return moved;
}

// Find an escort fleet flying alongside freighter ship s within 1 hex (same field)
export function escortFor(S, freighterId, freighterHex, freighterOwn) {
  const bf = fieldOf(freighterHex);
  for (const id in S.my.fleets) {
    const m = S.my.fleets[id];
    if (m.f !== freighterOwn || m.task !== 'escort' || m.protect !== freighterId || !m.ships.length || S.inBattle(id)) continue;
    const fit = m.ships.filter((s) => S.w.ships[s]?.state === 'fit');
    if (!fit.length) continue;
    const eh = hexAt(S.w, fit[0]);
    if (eh && fieldOf(eh) === bf && hexApart(eh, freighterHex) <= 1) return { m, ships: fit };
  }
  return null;
}
