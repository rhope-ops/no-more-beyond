// Staff decision engine: guarding food lines, hunting enemy lines, blocking gates,
// raiding stations, holding reserve, warship escorts, and station distress calls (Part 4).
// Pure plain data; every invented number sits in the single sample table MINDS below.
import { chance, might } from './intel.js';
import { STYLE, HULLS, PROVOKED } from './intel-data.js';
import { rel } from './game-core.js';
import { linked } from './game-gates.js';
import { fieldOf, hexAt, apart as hexApart } from './game-hex.js';

export const MINDS = {
  lineTTL: 15,             // sample: days a seen enemy convoy/food line stays in staff memory
  maxLines: 6,             // sample: max seen enemy lines kept per faction
  maxLog: 12,              // sample: plain staff decision lines retained in world state
  escortMin: 1,            // sample: min warships detached to escort a freighter
  escortMax: 2,            // sample: max warships detached to escort a freighter
  escortKeepHome: 2,       // sample: warships kept in pool before detaching an escort
  guardWorth: 1.4,         // sample: base worth for guarding own food line
  huntWorth: 1.15,         // sample: base worth for hunting a seen enemy food/trade line
  gateWorth: 1.0,          // sample: base worth for holding a strategic gate
  raidWorth: 1.1,          // sample: base worth for raiding an enemy station
  capitalRaidPenalty: .45, // sample: capitals have strong forts and cannot be razed; prefer outlying stations
  dupRaidPenalty: .55,     // sample: penalty when another friendly raid already targets the same place
  foodWorldBonus: 1.65,    // sample: extra worth multiplier for raiding/guarding a food world
  hungryGuardMult: 1.35,   // sample: urgency weight for guarding a hungry outlying port
  normalGuardMult: .85,    // sample: base urgency weight for guarding a fed outlying port
  guardOdds: .8,           // sample: assumed defensive odds when guarding an own line
  gateOdds: .75,           // sample: assumed odds when holding a friendly or neutral gate
  orderedGateMult: 2.8,    // sample: worth multiplier for a leader-ordered gate blockade
  neutralGateMult: .75,    // sample: worth multiplier for a non-owned, non-ordered gate
  aimedRaidMult: 1.6,      // sample: worth multiplier for a leader-aimed raid target
  ecoValScale: 5e5,        // sample: trade worth divisor for raid value bonus (capped at +0.5)
  huntOddsFactor: .85,     // sample: multiplier on bar for line-hunting risk tolerance
  holdFloor: .32,          // sample: score floor below which a careful staff holds still
  distressMaxHops: 2,      // sample: max hops for a fleet to answer a station distress call
  distressMinOdds: .48,    // sample: minimum odds to answer a station distress call
  carelessAttack: .15,     // sample: reckless attack odds threshold when careless about odds
  guardPatrolDays: 5,      // sample: days a guard_line fleet lingers after reaching its station
  garrisonDays: 6,         // sample: days an escort garrison waits at an outlying food world after arrival
  huntPatrolDays: 5,       // sample: days a line-hunter lingers on an enemy food route after arrival
  // sample: leader personality weight curves derived from existing STYLE[f] fields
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
    freighters: c === 'freighters' || c === 'both',
    odds: c === 'odds' || c === 'both',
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
  // Prune stale sightings
  for (const f in my.seenLines) {
    my.seenLines[f] = my.seenLines[f].filter((q) => w.day - q.day <= MINDS.lineTTL);
    if (!my.seenLines[f].length) delete my.seenLines[f];
  }

  // Build map of field -> observer factions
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
  };
}

// Assign real warship escorts to fly WITH outbound food/trade freighters
export function assignEscorts(S, f) {
  const { w, x, my } = S;
  const care = carelessOf(w, f);
  if (care.freighters) return 0;
  const foes = S.foes(f);
  if (!foes.length) return 0;

  // Already escorted freighter IDs
  const escorted = new Set();
  for (const m of S.of(f)) if (m.task === 'escort' && m.protect) escorted.add(m.protect);

  // Find moving freighters of f that just departed (or are in transit) without an escort
  const freighters = [];
  for (const s in w.ships) {
    const sh = w.ships[s];
    if (!sh || sh.own !== f || sh.state !== 'fit' || sh.at != null || !sh.to || !sh.from) continue;
    if (!S.isFreighter(sh) || escorted.has(s)) continue;
    const isFood = !!sh.tags?.includes('role:food');
    // Only escort freighters that are newly departed (same day) so escort starts at sh.from and flies WITH them
    if (sh.since !== w.day) continue;
    freighters.push({ s, sh, isFood });
  }
  if (!freighters.length) return 0;
  // Prioritize food freighters first
  freighters.sort((a, b) => (b.isFood ? 1 : 0) - (a.isFood ? 1 : 0) || (a.s < b.s ? -1 : 1));

  let assigned = 0;
  const H = S.home(f);
  for (const fr of freighters) {
    // Look for an idle or guard fleet of f at fr.sh.from (never one currently in battle)
    const pool = S.of(f).filter((m) => (
      !m.sov
      && !S.inBattle(m.id)
      && m.at === fr.sh.from
      && (m.task === 'home' || m.task === 'guard_line' || m.task === 'patrol')
      && m.ships.length > (m.at === H ? MINDS.escortKeepHome : 0)
      && m.ships.every((id) => w.ships[id]?.state === 'fit')
    ));
    if (!pool.length) {
      // Loaded food freighter leaving an outlying food world with no local guard yet: dispatch a guard detachment from home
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
    // Detach real warships (smallest first) from donor fleet — they are now missing elsewhere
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

  // Find owned stations currently threatened by a hostile fleet
  const threatened = [];
  for (const p of S.held(f)) {
    const foesHere = Object.values(my.fleets).filter((m) => m.at === p && m.ships.length && S.enemy(m.f, f) && !S.isPassiveXeno(m));
    if (!foesHere.length) continue;
    if (care.freighters && p !== H) continue; // careless about freighters/outposts ignores outlying distress calls
    const foeShips = foesHere.flatMap((m) => m.ships.map((s) => ({ id: s, hull: w.ships[s].hull, packs: w.ships[s].mods, wear: w.ships[s].wear })));
    const foeForce = { f: foesHere[0].f, ships: foeShips };
    const prio = (p === H ? 3 : p === fw ? 2.2 : 1);
    threatened.push({ p, foeForce, prio });
  }
  if (!threatened.length) return 0;
  threatened.sort((a, b) => b.prio - a.prio || (a.p < b.p ? -1 : 1));

  let answered = 0;
  for (const th of threatened) {
    // Skip if a friendly fleet is already aiding/defending or en route to defend th.p
    if (S.of(f).some((m) => !m.sov && (m.goal === th.p && (m.task === 'aid' || m.task === 'defend') || m.at === th.p && !S.inBattle(m.id)))) continue;
    // Candidate fleets: idle at home or patrolling (not in battle, not escorting, not campaign, not sov unless capital)
    const cands = S.of(f)
      .filter((m) => m.ships.length && m.at && m.at !== th.p && !S.inBattle(m.id) && !m.camp && (!m.sov || th.p === H) && (m.task === 'home' || m.task === 'patrol' || m.task === 'hold') && m.ships.every((s) => w.ships[s]?.state === 'fit'))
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
        score: th.prio * best.odds / best.way,
      });
    }
  }
  return answered;
}

// Choose the best staff action for an idle fleet m of faction f by worth * odds / way
export function chooseAction(S, f, m) {
  const { w, x, my } = S;
  const style = S.style(f);
  const O = S.order(f);
  const foes = S.foes(f);
  const care = carelessOf(w, f);
  const W = leaderWeights(style);
  const H = S.home(f);
  const fw = x.ask('trade', 'foodWorld', { f });
  const force = S.force(m);
  const provoked = (foe) => !style.peace || (w.day - (my.hit[f]?.[foe] ?? -999) < PROVOKED);
  const bar = care.odds ? 0 : (O.dare != null ? clip(style.courage - O.dare, .15, .9) : style.courage - .1);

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
      // Already guarded by another patrol?
      if (S.of(f).some((q) => q !== m && q.goal === p && (q.task === 'guard_line' || q.task === 'patrol'))) continue;
      const odds = MINDS.guardOdds;
      const worth = MINDS.guardWorth * urgent * (1 + Math.min(.5, (x.ask('trade', 'short', { f })?.food || 0)));
      const score = (worth * odds / way) * W.guard_line;
      options.push({ act: 'guard_line', target: p, score, worth, odds, way, task: 'guard_line', extra: { rounds: 0, guardLine: true, stayDays: MINDS.guardPatrolDays } });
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
      options.push({ act: 'hunt_line', target, score, worth, odds, way, task: 'hunt_line', extra: { rounds: 0, stayDays: MINDS.huntPatrolDays } });
    }
  }

  // 3. block_gate: hold an ordered or strategic gate
  const gates = S.sites().filter((p) => linked(w.places[p]) && p !== m.at && !S.of(f).some((q) => q.goal === p && q.task === 'hold'));
  for (const p of gates) {
    const ordered = !!O.block?.includes(p);
    const own = w.places[p].own;
    if (!ordered && own && foes.includes(own) && !provoked(own)) continue;
    if (!ordered && !foes.length) continue;
    const way = Math.max(1, S.hops(m.at, p));
    if (!Number.isFinite(way)) continue;
    const odds = own && foes.includes(own) ? chance(force, S.guards(f, p)) : MINDS.gateOdds;
    if (!care.odds && !ordered && odds < bar) continue;
    const worth = MINDS.gateWorth * (ordered ? MINDS.orderedGateMult : (own === f ? 1.0 : MINDS.neutralGateMult));
    const effOdds = care.odds ? 1 : odds;
    const score = (worth * effOdds / way) * W.block_gate;
    options.push({ act: 'block_gate', target: p, score, worth, odds, way, task: 'hold', extra: { held: false, orderedHold: ordered } });
  }

  // 4. raid_station: raid an enemy station (preferring aims and enemy food worlds)
  if (foes.length) {
    const aimed = (p) => !!O.aims?.some((a) => a === p || a === w.places[p].own);
    for (const p of S.sites()) {
      const own = w.places[p].own;
      if (!own || !foes.includes(own) || p === m.at || !provoked(own)) continue;
      const way = Math.max(1, S.hops(m.at, p));
      if (!Number.isFinite(way)) continue;
      const odds = chance(force, S.guards(f, p));
      if (!care.odds && odds < bar) continue;
      const isEnemyFw = x.ask('trade', 'foodWorld', { f: own }) === p;
      const ecoVal = x.ask('trade', 'worth', { f, place: p }) || 0;
      const capPen = w.places[p].kind === 'capital' ? MINDS.capitalRaidPenalty : 1;
      const dupPen = S.of(f).some((q) => q !== m && q.goal === p && q.task === 'raid') ? MINDS.dupRaidPenalty : 1;
      const worth = MINDS.raidWorth * capPen * dupPen * (aimed(p) ? MINDS.aimedRaidMult : 1) * (isEnemyFw ? MINDS.foodWorldBonus : 1) * (1 + Math.min(.5, ecoVal / MINDS.ecoValScale));
      const effOdds = care.odds ? 1 : odds;
      const score = (worth * effOdds / way) * W.raid_station;
      options.push({ act: 'raid_station', target: p, score, worth, odds, way, task: 'raid', extra: { rounds: 0 } });
    }
  }

  // 5. hold: stay in reserve at home
  const holdScore = MINDS.holdFloor * W.hold;
  options.push({ act: 'hold', target: H, score: holdScore, worth: MINDS.holdFloor, odds: 1, way: 1, task: null, extra: null });

  // Deterministic tie-break by score desc, then act, then target
  options.sort((a, b) => b.score - a.score || (a.act < b.act ? -1 : a.act > b.act ? 1 : 0) || ((a.target || '') < (b.target || '') ? -1 : 1));
  const best = options[0];
  const second = options.find((o) => o.act !== best.act) || options[1] || { act: 'none', score: 0 };

  if (best.task) {
    const sent = S.send(m, best.target, best.task, best.extra || {});
    if (sent) {
      logChoice(w, my, x, {
        f,
        act: best.act,
        target: best.target,
        why: `worth ${round3(best.worth)} * odds ${round3(best.odds)} / way ${best.way}`,
        vs: `${second.act} (${round3(second.score)})`,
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
    score: holdScore,
  });
  return { act: 'hold', target: H, score: holdScore };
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
