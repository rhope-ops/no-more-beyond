// Great campaigns and leader risk-taking (docs/tasks/westerlund-great-war.md). Pure.
// Step A: `dare` per faction every PACTS.each days, written into war.F[f].orders.dare.
// Step B: `C.great.plans` (at most one active campaign per star system) with muster, visibility, enemy answer, march/abort, and completion.
// Numbers in GREAT are samples; game-war.js keeps exact legacy courage - .1 and 2-fleet pairing when no leaders/great orders exist.
import { STYLE, NAMES, HULLS } from './intel-data.js';
import { might } from './intel.js';
import { head, policy, rnd, clamp, tell, sum, leaders, leave, drop } from './leaders.js';
import { pair, stance, deed } from './leaders-know.js';
import { lead } from './leaders-kilo.js';
import { push } from './leaders-sides.js';
import { PACTS, LOAD } from './leaders-data.js';

const who = (f) => NAMES[f] || (f === 'pir' ? 'Pirates' : f === 'free' ? 'Free port' : f);

export const GREAT = {
  // Risk (Step A)
  pride: .1,          // head's might value (> 0) up to +.1
  revenge: .15,       // lost seat or great defeat within revengeDays
  revengeDays: 365,
  bigLoss: 3,         // ships lost in one known fight (and more than foe) to trigger revenge
  lastChance: .25,    // <= fewShips warships OR home station hp < lowHp
  fewShips: 3,
  lowHp: .5,
  hunger: .1,         // plate or food under hungerDays at home
  hungerDays: 30,
  platePerDay: 1.2e6, // fallback daily plate benchmark (one miner, MINE.plate in game-war.js)
  kiloBehind: .1,     // another faction is >= kiloGap kilo stages ahead (as f knows it)
  kiloGap: 2,
  weary: -.15,        // weary (0..1) up to -.15
  mercy: -.1,         // head's mercy value (> 0) up to -.1
  floor: .15,         // lowest raid/campaign chance threshold
  ceil: .9,           // highest raid/campaign chance threshold

  // Campaigns (Step B)
  every: 30,          // days between campaign choice checks
  cooldown: 650,      // days after last campaign before same faction starts another
  sysCooldown: 850,   // days between campaigns in the same star system
  globalCooldown: 600,// days between campaigns across the whole sector (targets 2-6/game in 10y)
  maxWeary: .6,       // cannot start a campaign if weary >= maxWeary
  minPlate: 4.2e8,    // plate for ~7 average ships (7 * 60e6 kg)
  musterMin: 75,      // shortest muster (days, >= 45)
  musterMax: 110,     // longest muster (days)
  fleetScale: 3.5,    // yards build up to 3.5x S.fleet[1] during muster
  defendScale: 3.5,   // defender muster cap multiplier
  slipsScale: 2,      // double slips during muster
  maxHost: 35,        // max ships per side so combined battle stays <= 70
  spotShips: 9,       // > 9 ships together reports a muster
  allyToward: .2,     // allies/vassals send one fleet if toward[f] > .2 (or vassal)
  startBase: .4,      // base campaign roll (plus hate, dare, forecast)
  strikeDare: .2,     // defender strikes first if dare >= strikeDare
  kneelOdds: .2,      // defender considers peace/vassal if believed forecast < .2
  faceLoss: .12,      // head's side loses face on aborted muster
  winWeary: .4,       // victory adds weariness so one faction does not eat all
  kiloDrop: .4,       // lower kilo works while mustering
  maxMarchDays: 120,  // safety timeout for stuck march/siege
  dayNev: 10,         // daily cost per ship away from home on campaign (kg)
  daySup: 1e4,
  dayFuel: 2e4,
  // Capitals that fall (Step C)
  siegeAimDay: 450,   // prefer enemy capitals after day 450 so sieges occur from year 1.5
  headDie: .3,        // chance the head dies when the capital falls
};

const round3 = (n) => Math.round(n * 1000) / 1000;
const state = (C) => {
  const G = (C.great ??= { scars: {}, last: {}, lastSys: {}, lastAll: -9999, plans: {}, n: 0, count: 0 });
  G.scars ??= {}; G.last ??= {}; G.lastSys ??= {}; G.lastAll ??= -9999; G.plans ??= {}; G.n ??= 0; G.count ??= 0;
  return G;
};

export const mustering = (C, f) => !!Object.values(C.great?.plans || {}).some((p) => p.f === f && p.stage === 'muster');
export const activePlan = (C, f) => Object.values(C.great?.plans || {}).find((p) => p.f === f || p.allies?.includes(f) || (p.foe === f && p.seen?.includes(f))) || null;

export function noteLoss(C, f, lost, foeLost) {
  if (f && lost >= GREAT.bigLoss && lost > foeLost) state(C).scars[f] = C.day + GREAT.revengeDays;
}

export function noteSeat(C, f) {
  if (f) state(C).scars[f] = C.day + GREAT.revengeDays;
}

function kiloGapOf(C, f) {
  if (!C.kilo?.all) return 0;
  let best = 0;
  for (const g of C.fs) if (g !== f) best = Math.max(best, lead(C, f, g));
  return best;
}

export function risk(C, war, f) {
  const H = head(C, f), F = war.F?.[f];
  const why = {};
  const pride = Math.max(0, H?.values?.might || 0) * GREAT.pride;
  if (pride) why.pride = round3(pride);
  const revenge = (C.great?.scars?.[f] || 0) > C.day ? GREAT.revenge : 0;
  if (revenge) why.revenge = revenge;
  const ships = F?.ships != null ? F.ships : null;
  const hp = F?.hp != null ? F.hp : null;
  const lastChance = (ships != null && ships <= GREAT.fewShips) || (hp != null && hp < GREAT.lowHp) ? GREAT.lastChance : 0;
  if (lastChance) why.lastChance = lastChance;
  const plateNeed = F?.needPlate > 0 ? F.needPlate : GREAT.platePerDay;
  const lowPlate = F?.plate != null && F.plate < GREAT.hungerDays * plateNeed;
  const lowFood = F?.food != null && F?.needFood > 0 && F.food < GREAT.hungerDays * F.needFood;
  const hunger = lowPlate || lowFood ? GREAT.hunger : 0;
  if (hunger) why.hunger = hunger;
  const kilo = kiloGapOf(C, f) >= GREAT.kiloGap ? GREAT.kiloBehind : 0;
  if (kilo) why.kilo = kilo;
  const weary = (C.weary?.[f] || 0) * GREAT.weary;
  if (weary) why.weary = round3(weary);
  const mercy = Math.max(0, H?.values?.mercy || 0) * GREAT.mercy;
  if (mercy) why.mercy = round3(mercy);
  const dare = round3(pride + revenge + lastChance + hunger + kilo + weary + mercy);
  return { dare, why };
}

// Believed strength of `g` according to `f`'s own reports (never omniscient truth).
function believed(C, war, f, g) {
  const K = war.F?.[f]?.K?.fleets;
  const l = K ? [...K.values()].filter((q) => q.about === g && war.day - q.d < 40 && !(q.conf < .2)) : [];
  if (l.length) return Math.max(1, sum(l, (q) => sum(q.ships || [], (s) => (HULLS[s.hull]?.cls === 3 ? 0 : might(g, s))))); // a Sovereign guards its capital: no side counts it
  return Math.max(1, (war.F?.[f]?.power || 10) * .8);
}

// Estimated own power during/after muster (f's current warships + allies).
function hostPower(war, f, allies = [], boost = 1.6) {
  const own = Math.max(1, (war.F?.[f]?.power || 0) * boost);
  return own + sum(allies, (g) => Math.max(0, (war.F?.[g]?.power || 0) * .8));
}

const odds = (a, b) => round3((a * a) / (a * a + b * b));

const isEnded = (C, f) => !!C.great?.ended?.includes(f);

function chooseAim(C, war, f, foe, busySys) {
  const sites = (war.sites || []).filter((s) => s && s.own === foe && !busySys.has(s.system));
  if (!sites.length) return null;
  const foeHome = war.F?.[foe]?.home;
  const kilo = C.kilo?.all ? Object.values(C.kilo.all).find((q) => q.holder === foe && q.stage >= 3) : null;
  const score = (s) => {
    let v = (s.metal || 0) + (s.nev || 0) * 15;
    if (s.i === foeHome) v += C.day >= GREAT.siegeAimDay ? 120 : 50;
    if (s.gate) v += 30;
    if (kilo && s.i === kilo.place) v += 40;
    return v;
  };
  return sites.sort((a, b) => score(b) - score(a) || (a.i < b.i ? -1 : 1))[0];
}

function pickAllies(C, war, f, foe, busyF) {
  const out = [];
  for (const g of C.fs) {
    if (g === f || g === foe || busyF.has(g) || isEnded(C, g) || !war.F?.[g]?.home) continue;
    const T = C.ties?.[pair(f, g)];
    if (!T) continue;
    const isVassal = T.kind === 'vassal' && T.a === f;
    const isAlly = T.kind === 'alliance' && !war.foes?.[g]?.has(f) && (policy(C, g).toward?.[f] ?? 0) > GREAT.allyToward;
    if (isVassal || isAlly) out.push(g);
  }
  return out;
}

function tryStart(C, war, G) {
  if (G.lastAll + GREAT.globalCooldown > C.day) return;
  const busySys = new Set(Object.keys(G.plans));
  for (const [sys, d] of Object.entries(G.lastSys)) if (d + GREAT.sysCooldown > C.day) busySys.add(sys);
  const busyF = new Set();
  for (const p of Object.values(G.plans)) { busyF.add(p.f); busyF.add(p.foe); for (const a of p.allies || []) busyF.add(a); }
  const cands = C.fs.filter((f) => {
    if (busyF.has(f) || isEnded(C, f) || !war.F?.[f]?.home || STYLE[f]?.peace) return false;
    if (C.office?.f === f && C.office.how !== 'apart') return false;
    if ((C.weary?.[f] || 0) >= GREAT.maxWeary) return false;
    if ((G.last[f] ?? -GREAT.cooldown) + GREAT.cooldown > C.day) return false;
    if ((war.F[f].plate || 0) < GREAT.minPlate) return false;
    if ((war.F[f].ships || 0) < 5) return false;
    return [...(war.foes?.[f] || [])].some((g) => C.fs.includes(g) && !isEnded(C, g) && !busyF.has(g));
  });
  for (const f of cands.sort((a, b) => (war.F[b].ships || 0) - (war.F[a].ships || 0) || (a < b ? -1 : 1))) {
    const foes = [...(war.foes[f] || [])].filter((g) => C.fs.includes(g) && !isEnded(C, g) && !busyF.has(g) && war.F?.[g]?.home);
    if (!foes.length) continue;
    const T = policy(C, f).toward || {};
    const { dare } = risk(C, war, f);
    // Weight enemies by hate (and skip recently fallen seats when other foes exist) so factions do not dogpile mma.
    const scored = foes.map((g) => ({ g, aim: chooseAim(C, war, f, g, busySys), w: Math.max(.05, -(T[g] ?? 0)) * ((C.great?.scars?.[g] || 0) > C.day ? .25 : 1) })).filter((q) => q.aim);
    if (!scored.length) continue;
    const totalW = sum(scored, (q) => q.w);
    let roll = rnd(C, 'great', 'foe', C.day, f) * totalW, pick = scored[scored.length - 1];
    for (const q of scored) if ((roll -= q.w) <= 0) { pick = { foe: q.g, aim: q.aim }; break; }
    if (!pick.foe) pick = { foe: pick.g, aim: pick.aim };
    const sys = pick.aim.system || 'y1';
    if (busySys.has(sys)) continue;
    const allies = pickAllies(C, war, f, pick.foe, busyF);
    const sure = odds(hostPower(war, f, allies, 1.6), believed(C, war, f, pick.foe));
    const bar = clamp((STYLE[f]?.courage ?? .6) - dare, GREAT.floor, GREAT.ceil);
    const hate = clamp(-(T[pick.foe] ?? 0), 0, 1);
    const chance = clamp(GREAT.startBase + hate * .25 + dare * .4 + (sure - bar) * .6, 0, .95);
    if (sure < bar * .85 || rnd(C, 'great', 'start', C.day, f) >= chance) continue;
    const musterDays = GREAT.musterMin + Math.floor(rnd(C, 'great', 'days', C.day, f) * (GREAT.musterMax - GREAT.musterMin + 1));
    const id = `c${++G.n}`;
    G.plans[sys] = { id, f, foe: pick.foe, aim: pick.aim.i, rally: war.F[f].home, sys, allies, stage: 'muster', day: C.day, march: C.day + musterDays, sure, seen: [], aimKnown: [], answer: null };
    G.last[f] = C.day;
    G.lastSys[sys] = C.day;
    G.lastAll = C.day;
    G.count++;
    busySys.add(sys);
    busyF.add(f); busyF.add(pick.foe); for (const a of allies) busyF.add(a);
    if (visibleToMe(C, G.plans[sys])) tell(C, f, 'campaign', `${who(f)} begins to muster against ${who(pick.foe)}.`);
    break;
  }
}

export function onSeen(C, { f, by, place }) {
  const G = state(C);
  for (const p of Object.values(G.plans)) {
    if (p.f !== f || p.stage !== 'muster') continue;
    if (by && !p.seen.includes(by)) p.seen.push(by);
    void place;
  }
}

// The one end of a plan, however it comes: the news, the player is free, and the world hears great.done. heard: the war said it, so it is not said again
const ENDS = {
  won: (a, b) => `${a}'s campaign against ${b} succeeds.`,
  lost: (a, b) => `${a}'s campaign against ${b} turns back.`,
  peace: (a, b) => `${a}'s campaign against ${b} ends with peace.`,
  gone: (a, b) => `${a}'s campaign against ${b} ends. One of them has no home any more.`,
  late: (a, b) => `${a}'s campaign against ${b} took too long. The host goes home.`,
  broken: (a, b) => `${a} breaks off its campaign against ${b}.`,
};
function endPlan(C, G, sys, how, { heard = false } = {}) {
  const p = G.plans[sys], flies = G.joined?.id === p.id;
  if (flies || visibleToMe(C, p) || p.stage === 'march') tell(C, p.f, 'campaign', ENDS[how](who(p.f), who(p.foe)));
  if (flies) free(C, G, p.f);
  delete G.plans[sys];
  if (!heard) C.out?.push(['great.done', { id: p.id, f: p.f, won: how === 'won' }]);
}
function free(C, G, f, why = '') {
  delete G.joined;
  tell(C, f, 'campaign', `${why}You no longer fly with the host.`);
}

export function onDone(C, { id, won, f }) {
  const G = state(C);
  for (const [sys, p] of Object.entries(G.plans)) {
    if (p.id !== id && !(id == null && p.f === f)) continue;
    if (won) C.weary[p.f] = Math.min(1, (C.weary[p.f] || 0) + GREAT.winWeary);
    endPlan(C, G, sys, won ? 'won' : 'lost', { heard: true });
  }
}

// Clear stale orders from old plans before publishing fresh ones.
function clearGreat(war, fs) {
  for (const f of fs) {
    const F = war.F?.[f];
    if (F?.orders?.great) {
      const { great: _, ...rest } = F.orders;
      F.orders = rest;
    }
  }
}

// The enemy of a campaign fights: it strikes first, gathers a host of its own, or calls its fleets home.
function takeArms(C, war, p) {
  const foe = who(p.foe), F = war.F[p.foe];
  let text;
  if (risk(C, war, p.foe).dare >= GREAT.strikeDare && (F.ships || 0) >= 4) { p.answer = 'strike'; text = `${foe} strikes first against ${who(p.f)}'s muster.`; }
  else if ((F.plate || 0) >= 1e8) { p.answer = 'muster'; text = `${foe} begins a counter-muster.`; }
  else { p.answer = 'defend'; text = `${foe} calls its fleets home to defend.`; }
  if (visibleToMe(C, p)) tell(C, p.foe, 'campaign', text);
}

function advancePlans(C, war, G, onPeace = null) {
  for (const [sys, p] of Object.entries(G.plans)) {
    // Peace or dead home ends the campaign cleanly.
    if (!war.foes?.[p.f]?.has(p.foe) || !war.F?.[p.f]?.home || !war.F?.[p.foe]?.home) {
      endPlan(C, G, sys, war.F?.[p.f]?.home && war.F?.[p.foe]?.home ? 'peace' : 'gone');
      continue;
    }
    // Safety timeout for stuck march/siege.
    if (p.stage !== 'muster' && C.day - (p.marchDay ?? p.march) > GREAT.maxMarchDays) {
      endPlan(C, G, sys, 'late');
      continue;
    }
    // Enemy answer when it knows about the muster: an offer of peace, or arms.
    const led = C.office?.f === p.f && C.office.how !== 'apart';
    if (p.stage === 'muster' && p.seen.includes(p.foe) && !p.answer) {
      const foeSure = odds(hostPower(war, p.foe, [], 1.2), believed(C, war, p.foe, p.f));
      if (foeSure < GREAT.kneelOdds && PACTS.signs[p.foe] !== false && p.foe !== 'asi' && !(C.office?.f === p.foe && C.office.how !== 'apart')) {
        p.answer = 'peace';
        p.peaceOffer = { from: p.foe, to: p.f, kind: 'peace', d: C.day, answer: null };
        if (led) C.offers = [...(C.offers || []).filter((o) => o.f !== p.foe), { d: C.day, f: p.foe, kind: 'peace' }];
        if (visibleToMe(C, p)) tell(C, p.foe, 'campaign', `${who(p.foe)} fears ${who(p.f)}'s muster and seeks peace.`);
      } else takeArms(C, war, p);
    }
    // The answer to the offer. The player who leads the campaign has as long as the offer stands (offers of leaders-war.js); no word is a no.
    if (p.answer === 'peace' && !(led && C.offers?.some((o) => o.f === p.foe && o.kind === 'peace'))) {
      if (p.peaceOffer?.answer !== 'no') {
        if (!led && onPeace?.(C, war, p.f, p.foe)) {
          if (visibleToMe(C, p)) tell(C, p.f, 'campaign', `${who(p.f)} takes the offer and makes peace with ${who(p.foe)}.`);
          endPlan(C, G, sys, 'peace');
          continue;
        }
        p.peaceOffer = { from: p.foe, to: p.f, kind: 'peace', d: C.day, ...p.peaceOffer, answer: 'no' };
        if (visibleToMe(C, p)) tell(C, p.f, 'campaign', `${who(p.f)} refuses the peace that ${who(p.foe)} offers.`);
      }
      if (C.day > p.peaceOffer.d) takeArms(C, war, p); // refused on the day of the offer: they still seek peace until their leaders meet again
    }
    // End of muster: march or break off.
    if (p.stage === 'muster' && C.day >= p.march) {
      const { dare } = risk(C, war, p.f);
      const bar = clamp((STYLE[p.f]?.courage ?? .6) - dare, GREAT.floor, GREAT.ceil);
      const sure = odds(hostPower(war, p.f, p.allies, 1.0), believed(C, war, p.f, p.foe));
      p.sure = sure;
      if (sure < bar) {
        const H = head(C, p.f);
        if (H?.side) push(C, p.f, H.side, -GREAT.faceLoss);
        endPlan(C, G, sys, 'broken');
        continue;
      }
      p.stage = 'march';
      p.marchDay = C.day;
      tell(C, p.f, 'campaign', `${who(p.f)} marches against ${who(p.foe)}.`);
    }
  }
}

export function onSeatFall(C, { f, by }) {
  noteSeat(C, f);
  const H = head(C, f);
  if (H && rnd(C, 'fall', C.day, f) < GREAT.headDie) leave(C, H, 'fell with the capital');
  tell(C, f, 'seat', `${who(f)}'s capital fell to ${who(by)}.`, by);
}

export function onFactionEnd(C, { f, by }) {
  const G = state(C);
  (G.ended ??= []);
  if (!G.ended.includes(f)) G.ended.push(f);
  for (const L of leaders(C, f)) drop(C, L);
  tell(C, f, 'end', `${who(f)} has fallen to ${who(by)}.`, by);
}

export const knowsPlan = (C, id) => Object.values(C.great?.plans || {}).some((p) => p.id === id && visibleToMe(C, p));
export function onSovereign(C, { f, what, by = null, camp = null }) {
  if (what === 'lost') { noteSeat(C, f); tell(C, f, 'sovereign', `${who(f)}'s Sovereign was lost${by === 'me' ? ' to you' : by ? ` against ${who(by)}` : ''}.`, by); }
  else if (what === 'sail') { if (knowsPlan(C, camp)) tell(C, f, 'sovereign', `${who(f)}'s Sovereign sails to war.`); } // a secret campaign stays secret
  else if (what === 'built') tell(C, f, 'sovereign', `${who(f)} launches a new Sovereign.`);
}

function publish(C, war, G) {
  clearGreat(war, C.fs);
  for (const p of Object.values(G.plans)) {
    if (war.F?.[p.f]) war.F[p.f].orders = { ...war.F[p.f].orders, great: { id: p.id, role: 'lead', foe: p.foe, aim: p.aim, rally: p.rally, stage: p.stage, march: p.march, sys: p.sys, maxHost: GREAT.maxHost } };
    for (const a of p.allies || []) {
      if (war.F?.[a]) war.F[a].orders = { ...war.F[a].orders, great: { id: p.id, role: 'ally', lead: p.f, foe: p.foe, aim: p.aim, rally: p.rally, stage: p.stage, march: p.march, sys: p.sys } };
    }
    if (p.answer && war.F?.[p.foe]) {
      const role = p.answer === 'strike' ? 'strike' : p.answer === 'muster' ? 'muster' : 'defend';
      const aim = role === 'strike' ? p.rally : (p.aimKnown?.includes(p.foe) ? p.aim : war.F[p.foe].home);
      war.F[p.foe].orders = { ...war.F[p.foe].orders, great: { id: p.id, role, foe: p.f, aim, rally: war.F[p.foe].home, stage: p.stage, sys: p.sys, maxHost: GREAT.maxHost } };
    }
  }
}

export function step(C, war, onPeace = null) {
  const G = state(C);
  for (const f in G.scars) if (G.scars[f] <= C.day) delete G.scars[f];
  advancePlans(C, war, G, onPeace);
  if (C.day % GREAT.every === 0 && war.sites?.length) tryStart(C, war, G);
  for (const f of C.fs) {
    const F = war.F?.[f];
    if (!F || isEnded(C, f)) continue;
    const { dare } = risk(C, war, f);
    F.orders = { ...F.orders, dare };
  }
  publish(C, war, G);
}

// ---- Player interaction (Step D): view, warn via plan news, join, supply, and office decree `great`
function visibleToMe(C, p) {
  const off = C.office && C.office.how !== 'apart' ? C.office.f : null;
  const leadMine = off && (p.f === off || p.allies?.includes(off));
  const foeMine = off && p.foe === off && p.seen?.includes(off);
  const seenMe = p.seen?.includes('me') || p.aimKnown?.includes('me');
  return !!(leadMine || foeMine || seenMe);
}

// does the player know which place the campaign goes for?
function knowsAim(C, p) {
  const off = C.office && C.office.how !== 'apart' ? C.office.f : null;
  return !!(p.aimKnown?.includes('me') || off && (p.f === off || p.allies?.includes(off) || p.foe === off && p.seen?.includes(off) && p.aimKnown?.includes(off)));
}

export function greatView(C) {
  const G = C.great;
  if (!G?.plans) return [];
  const out = [];
  for (const p of Object.values(G.plans)) {
    if (!visibleToMe(C, p)) continue;
    out.push({
      id: p.id, f: p.f, foe: p.foe, stage: p.stage, rally: p.rally,
      aim: knowsAim(C, p) ? p.aim : null, march: p.march,
      joined: G.joined?.id === p.id ? G.joined.side : null,
    });
  }
  return out;
}

export function warn(C, { ref, to, full = true, from = 'me' }) {
  const G = C.great;
  if (!G?.plans || !to) return false;
  let hit = false;
  for (const p of Object.values(G.plans)) {
    if (p.id !== ref) continue;
    if (!p.seen.includes(to)) p.seen.push(to);
    if (full && (from !== 'me' || p.aimKnown?.includes('me')) && !(p.aimKnown ??= []).includes(to)) p.aimKnown.push(to);
    hit = true;
  }
  return hit;
}

export function learnAim(C, { f }) {
  const G = C.great;
  if (!G?.plans || !f) return false;
  let hit = false;
  for (const p of Object.values(G.plans)) {
    if (!p.seen?.includes('me') || p.aimKnown?.includes('me')) continue;
    const isAlly = p.allies?.includes(f) || C.ties?.[pair(f, p.f)]?.kind === 'alliance' || (p.aimKnown?.includes(f) && f !== p.foe);
    const friendly = stance(C, f).value >= 0 || C.me.of === f;
    const trustedLead = p.f === f && (stance(C, f).value >= 20 || C.me.of === f);
    if ((isAlly && friendly) || trustedLead) {
      (p.aimKnown ??= []).push('me');
      tell(C, f, 'campaign', `At a port of ${who(f)}, you learn the target of ${who(p.f)}'s campaign against ${who(p.foe)}.`);
      hit = true;
    }
  }
  return hit;
}

// The player joins where the host is: at the muster, or at a place on its way. A defender joins at the place under attack. at: where the ship of the player is
export function joinPlan(C, war, { side, id = null, at }) {
  const G = state(C);
  if (!side || !C.fs.includes(side)) return { ok: false, why: 'Name a faction.' };
  const p = Object.values(G.plans).find((q) => (id == null || q.id === id) && (q.f === side || q.allies?.includes(side) || q.foe === side)); // id: the campaign of the button; without it the first one of that faction
  if (!p) return { ok: false, why: 'There is no active campaign for them.' };
  const known = p.seen?.includes('me') || p.aimKnown?.includes('me') || (C.office?.f && [p.f, p.foe, ...(p.allies || [])].includes(C.office.f));
  if (!known) return { ok: false, why: 'You know of no such campaign.' };
  const role = p.foe === side ? 'defend' : p.f === side ? 'lead' : 'ally';
  const attack = [p.f, ...(p.allies || [])], host = role === 'defend' ? [p.foe] : attack;
  const camped = at != null && (war.fleets || []).some((m) => m.camp === p.id && m.at === at && attack.includes(m.f));
  if (role === 'defend') {
    if (!knowsAim(C, p) && !(camped && at === p.aim)) return { ok: false, why: 'You do not know which place they will attack.' };
    if (at !== p.aim) return { ok: false, why: 'First fly to the place under attack.' };
  } else if (p.stage === 'muster' ? at !== p.rally : !camped) return { ok: false, why: p.stage === 'muster' ? 'First fly to the place where the host gathers.' : 'The host is not here.' };
  G.joined = { id: p.id, side, role, at };
  C.out?.push(['great.join', { id: p.id, side, role, host, place: at }]);
  return { ok: true, id: p.id, side, role, place: at };
}

// the player goes on alone. The campaign stays
export function leavePlan(C) {
  const G = state(C), id = G.joined?.id;
  if (!id) return { ok: false, why: 'You fly with no host.' };
  free(C, G, G.joined.side);
  C.out?.push(['great.leave', { id }]);
  return { ok: true, id };
}

// the war says that the player is not with the host any more: another way, no nevenite, a lost ship
export function onLeft(C, { id, lost = '' }) {
  const G = state(C);
  if (G.joined?.id === id) free(C, G, G.joined.side, lost);
}

export function supplyPlan(C, war, { id, good = 'supplies', kg = 1000, at = null, own = null }) {
  const G = state(C);
  const p = Object.values(G.plans).find((q) => q.id === id);
  if (!p) return { ok: false, why: 'There is no such campaign.' };
  if (!visibleToMe(C, p)) return { ok: false, why: 'You know of no such campaign.' };
  if (at == null || at !== p.rally) return { ok: false, why: 'Deliver supplies at the rally.' };
  if (!['supplies', 'fuel', 'nevenite'].includes(good)) return { ok: false, why: 'A host needs supplies, fuel or nevenite.' };
  if (!Number.isFinite(kg) || kg <= 0) return { ok: false, why: 'Name a positive amount.' };
  const to = p.rally;
  if (!to) return { ok: false, why: 'They have no rally to supply.' };
  if (own !== p.f && !p.allies?.includes(own)) return { ok: false, why: 'They do not hold this place any more.' }; // own: who holds the rally now
  void war;
  return { ok: true, id: p.id, f: p.f, to, good, kg };
}

// what the host paid for is a deed like a sale of food: all loads of one day count together, up to a limit
export function fed(C, war, { f, at, good, credits }) {
  const G = state(C), q = G.fed?.[f]?.d === C.day ? G.fed[f] : { d: C.day, sum: 0, told: 0 };
  (G.fed ??= {})[f] = q; q.sum += credits;
  const size = Math.min(LOAD.day, q.sum / LOAD.full) - q.told;
  if (size < LOAD.least) return;
  q.told += size;
  deed(C, war, { kind: good === 'supplies' ? 'food' : 'help', to: f, site: at, size });
}

export function greatCheck(C, war, f, q) {
  if (!C.office || C.office.f !== f || C.office.how === 'apart') return 'You lead no fleet.';
  const foe = q.with;
  if (!foe || !C.fs.includes(foe) || !war.foes?.[f]?.has(foe)) return 'You are not at war with them.';
  if (isEnded(C, f) || isEnded(C, foe)) return 'That power is gone.';
  if ((war.F?.[f]?.plate || 0) < GREAT.minPlate) return 'Not enough plate to start a campaign.';
  const G = state(C), busy = new Set(Object.keys(G.plans));
  const aim = q.place != null ? war.sites?.[q.place] : chooseAim(C, war, f, foe, busy);
  if (!aim || aim.own !== foe) return 'Name a place that they hold.';
  if (busy.has(aim.system || 'y1')) return 'There is a campaign in that star system already.';
  return null;
}

export function greatDecree(C, war, f, q) {
  const G = state(C), foe = q.with, busy = new Set(Object.keys(G.plans));
  const aim = q.place != null ? war.sites?.[q.place] : chooseAim(C, war, f, foe, busy);
  if (!aim) return { ok: false, why: 'No target found.' };
  const sys = aim.system || 'y1', busyF = new Set();
  const allies = pickAllies(C, war, f, foe, busyF);
  const sure = odds(hostPower(war, f, allies, 1.6), believed(C, war, f, foe));
  const id = `c${++G.n}`;
  G.plans[sys] = { id, f, foe, aim: aim.i, rally: war.F[f].home, sys, allies, stage: 'muster', day: C.day, march: C.day + GREAT.musterMin, sure, seen: ['me'], aimKnown: ['me'], answer: null };
  G.last[f] = C.day; G.lastSys[sys] = C.day; G.lastAll = C.day; G.count++;
  tell(C, f, 'campaign', `${who(f)} begins to muster against ${who(foe)}.`);
  publish(C, war, G);
  return { ok: true, id };
}
