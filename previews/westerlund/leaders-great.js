// Great campaigns and leader risk-taking (docs/tasks/westerlund-great-war.md). Pure.
// Step A: `dare` per faction every PACTS.each days, written into war.F[f].orders.dare.
// Numbers in GREAT are samples; game-war.js keeps exact legacy courage - .1 when orders.dare is absent.
import { head } from './leaders.js';
import { lead } from './leaders-kilo.js';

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
};

const round3 = (n) => Math.round(n * 1000) / 1000;
const state = (C) => (C.great ??= { scars: {} });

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

export function step(C, war) {
  if (C.great?.scars) for (const f in C.great.scars) if (C.great.scars[f] <= C.day) delete C.great.scars[f];
  for (const f of C.fs) {
    const F = war.F?.[f];
    if (!F) continue;
    const { dare } = risk(C, war, f);
    F.orders = { ...F.orders, dare };
  }
}
