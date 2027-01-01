// The numbers of a battle across a system (big.js), and the law by which a captain fights when nobody holds the ship by hand. Pure. Plan: docs/tasks/westerlund-big-battle.md
// Metres of the picture and seconds of the battle. A hex is HEX wide, so a fight in the next hex stands on the horizon where it really is.
import { angle, dot, len, sub, unit } from './duel-law.js'; import { KIND, MATCH, factors, match } from './lock-ships.js'; import { LOCK } from './lock.js';
import { FLEETS, fleetOf, shieldOf } from './lock-fleets.js'; import { SIDES as WALL_SIDES, WALL, hitOuter, layered, seenFrom, sideOf as wallSideOf, walled } from './lock-walls.js'; import { BONE, boneHit, boned } from './lock-bone.js'; import { NEVEN, initMount, isNeven } from './lock-neven.js';
export const STEP = 1 / 30, HEX = 30000, RUN = 4500 /* m/s between two hexes */, BRAKE = 1200 /* m/s² */, CONTACT = 10500 /* m between two groups: the fight begins */, REACH = 8200 /* m: so far a lock grows */, LOST = 21000 /* m: a fight that began ends when they are so far apart */, ROUND = 14000 /* m: a way round a hex stays so far from its middle */;
export const WAYS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // the six neighbours of a hex, 60 degrees from one to the next
export const placeOf = ([q, r]) => [HEX * (q + r / 2), 0, HEX * r * Math.sqrt(3) / 2], sameHex = (a, b) => a[0] === b[0] && a[1] === b[1], farHex = (a, b) => { const q = a[0] - b[0], r = a[1] - b[1]; return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; };
export function hexAt([x, , z]) { const r = z / HEX * 2 / Math.sqrt(3), q = x / HEX - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a + 0, b + 0]; }
export const hexes = (n) => { const l = []; for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) l.push([q, r]); return l; };
// the ships of both sides. R: how far from its target it likes to stand. nimble: how fast it turns (Helm). fly: m/s in a fight. wide: the place it needs
const kind = (from, more) => ({ ...KIND[from], ...more });
export const KINDS = {
  small: kind('small', { harm: 21, speed: .21, R: 1900, quick: 1, nimble: .5, fly: 430, swing: [4, 2.2] }),
  mid: kind('own', { hull: 130, shield: 44, harm: 36, speed: .165, R: 2900, quick: .62, nimble: .3, fly: 320, swing: [3.5, 2] }),
  great: kind('capital', { hull: 330, shield: 120, harm: 82, speed: .12, R: 4200, quick: .3, nimble: .13, fly: 200, swing: [2, 1] }),
  star: kind('escort', { shield: 11, R: 1900, nimble: .5, fly: 430, dart: 0, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'escort', jets: 'heavy' } }),
  house: kind('cruiser', { hull: 122, shield: 26, harm: 37, R: 3000, nimble: .3, fly: 320, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'cruiser', jets: 'some' } }),
  speaker: { model: 'cngAship3', len: 1500, hull: 340, shield: 95, harm: 84, speed: .12, R: 4200, quick: .3, nimble: .13, fly: 200, rolls: true, swing: [2, 1], has: { crew: 'steady', sensors: 'sharp', counter: 'some', ship: 'capital', jets: 'none' } },
};
// Initialize per-ship defenses from shared lock-fleets / lock-walls / lock-bone / lock-neven traits (never shared between ships)
export function initShipDefenses(s) {
  const fl = fleetOf(s.model), F = FLEETS[fl] || {}, shipSize = s.has?.ship || (s.len >= 1100 ? 'capital' : s.len >= 400 ? 'cruiser' : 'escort');
  const prof = shieldOf(fl, shipSize, s.len);
  s.guard = prof.x; s.shieldKind = prof.kind; s.oneShield = prof.one; s.round = !!prof.round; s.layers = 1; s.sharedShield = false;
  s.arms ??= [F.arms || (s.side ? 'beam' : 'slug')];
  if (F.bone && !s.bone) boned(s);
  if (s.greatGun === 'nevenium_lance' && !s.mount) initMount(s);
  const baseTop = s.top ?? s.shield ?? 0;
  const scaledTop = Math.round(baseTop * s.guard);
  s.top = scaledTop; s.sh = scaledTop;
  if (shipSize === 'capital' || s.len >= 1100) {
    if (!s.oneShield) {
      if (s.round) {
        if (prof.layers === 2) layered(s, scaledTop);
      } else {
        const each = Math.max(1, Math.round(scaledTop / 2.2));
        walled(s, each);
        if (prof.layers === 2) layered(s, each);
      }
    }
  }
  return s;
}
// a captain who is not the player: how wrong the hand is (s), and how often a red line is seen at all. A line from behind is hardly ever seen
export const CAPTAIN = { hand: { green: .13, steady: .085, veteran: .05 }, sees: { green: .42, steady: .58, veteran: .74 }, side: .75, stern: .2, bears: 38 /* degrees off the nose, where the guns still aim */ };
export const FLARE = .85, GRAZE = .3 /* s */;
export const MEND = { most: .75, rate: .011 /* of a whole hull in a second */, part: 25 /* s until a part works again */ };
// ---------- the side that an attacker sees. n: the nose of the ship that is hit, u: the way from it to the attacker
export const SIDES = { bow: 55, stern: 122 /* degrees off the nose */ }, sideOf = (n, u) => { const a = angle(n, u); return a < SIDES.bow ? 'bow' : a > SIDES.stern ? 'stern' : 'side'; };
// one hit on any ship, by anyone: shared shield walls / encompassing / 2-layer / Reach bone rules. s: { n, hull, sh, down, hurt }. → { wall, held, bite, part, bone?, brokeLayer? }
export const STERN = 1.35, PART = { bow: .12, side: .24, stern: .55 };
export function sideHit(s, bite, u, t, r, { what = 'beam', carry = false } = {}) {
  const wall = sideOf(s.n, u), sector = s.helm ? wallSideOf(s.helm, u) : wall;
  bite *= wall === 'stern' ? STERN : 1;
  let held = 0, brokeLayer = false, rem = bite;
  const applyShield = () => {
    if (s.layers === 2) {
      const o = hitOuter(s, rem, t, 1, carry);
      held += o.held; brokeLayer ||= o.brokeLayer; rem = o.rem;
    }
    const covers = s.round || s.walls || wall === 'bow';
    if (rem > 0 && covers && t >= (s.down || 0)) {
      const take = Math.min(s.sh, rem);
      s.sh -= take; held += take; rem -= take;
      if (s.sh <= 0 && s.walls) s.downs[s.facing] = t + WALL.rest;
    }
  };
  if (s.walls) seenFrom(s, sector, applyShield);
  else applyShield();
  let boneEvent = null, boneState = 0;
  let through = rem;
  if (through > 0 && s.bone) {
    const b = boneHit(s, through, sector, what);
    through = b.damage; boneEvent = b.event; boneState = b.state;
  }
  s.hull -= through;
  let part = null;
  if (through > 6 && r() < PART[wall] * Math.min(1.4, through / 24)) {
    const l = (wall === 'stern' ? ['engines', 'radiators', 'guns', 'sensors'] : ['guns', 'sensors', 'radiators', 'engines']).filter((p) => !s.hurt.includes(p));
    part = wall === 'stern' ? l[0] : l[Math.floor(r() * l.length)];
  }
  return { wall, sector, held, bite, through, part: part || null, ...(brokeLayer && { brokeLayer: true }), ...(boneEvent && { boneEvent, bone: boneState }) };
}
export function wreck(s, part, t) { if (!part || s.hurt.includes(part)) return; s.hurt.push(part); s.since[part] = t; s.x = factors({ ...s.has, hurt: s.hurt }); }
// how fast the lock of a captain grows, 1/s. It is the law of Fight.enemies() (lock.js) for two ships that are both out there
export function grows(s, it, wise) { const u = unit(sub(s.p, it.p)), c = Math.abs(dot(it.n, u)), R = len(sub(s.p, it.p)); return s.speed * (1 + .6 * wise) * s.x.grow * (.72 + .5 * Math.sqrt(1 - c * c)) / it.x.hide * Math.max(.6, Math.min(1.25, (2800 / R) ** .5)) * .86 /* the other one weaves now and then */; }
// a red line arrives. How does a captain take it? → 'perfect' | 'graze' | 'hit'
export function takes(it, by, t, wise, r, gauss) { const wall = sideOf(it.n, unit(sub(by.p, it.p))); if (t < (it.wake || 0) || it.hurt.includes('engines') && wall === 'stern') return 'hit'; if (r() > CAPTAIN.sees[it.has.crew] * (wall === 'bow' ? 1 : CAPTAIN[wall])) return 'hit'; const e = Math.abs(gauss() * CAPTAIN.hand[it.has.crew]), half = match('dodge', it, by, t, { theirs: { know: wise * MATCH.know } }).secs / 2; return e <= half ? 'perfect' : e < GRAZE ? 'graze' : 'hit'; }
export { LOCK, factors, match, FLEETS, fleetOf, shieldOf, WALL_SIDES, WALL, BONE, boneHit, boned, NEVEN, initMount, isNeven };
// ---------- the battles. Hexes [q, r]; the enemy comes from the right. ships: kinds, the leader first. at: second when a group comes in. reinforce: friendly fold-in group. dust: it lies hidden. sly: it goes round to your back
const four = (a, b) => [a, b, b, b];
function fleet() {
  const own = [['me', 'Your group', [-3, 1], ['great', 'mid', 'small', 'small']], ['a', 'Meridian group', [-3, 2], four('mid', 'small')], ['b', 'Tharsis group', [-2, 1], four('mid', 'small')], ['c', 'Elysium group', [-2, -1], four('mid', 'small')], ['d', 'Caloris group', [-3, 3], four('mid', 'small')], ['e', 'Olympus group', [-2, 0], ['mid', 'mid', 'small', 'small']]].map(([id, name, hex, ships]) => ({ id, name, hex, look: 0, ships, crew: 'steady' }));
  const six = (a, b) => [a, a, b, b, b, b], line = [[0, -3], [0, -2], [0, -1], [0, 0], [-1, 1], [-1, 2], [-1, 3]], ours = line.map((hex, i) => ({ id: `l${i}`, name: `${['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'][i]} Line`, hex, look: 0, ships: six('mid', 'small'), crew: i % 3 ? 'steady' : 'green', free: true })), back = [[-1, -2], [-2, 2], [-1, -1]].map((hex, i) => ({ id: `r${i}`, name: `${['Eighth', 'Ninth', 'Tenth'][i]} Line`, hex, look: 0, ships: six('mid', 'small'), crew: 'steady', free: true, ...(i > 0 && { at: i === 1 ? 18 : 44, reinforce: true }) }));
  const N = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth'], front = line.map((hex) => ({ hex, from: 0, at: 0 })), later = [[2, -3], [2, -2], [2, -1], [2, 0], [1, 1], [1, 2], [3, -3], [3, -2], [3, 0], [2, 1]].map((hex, i) => ({ hex, at: 30 + 26 * i }));
  return { name: 'Break their line', size: 3, eyes: 4, yard: [-2, 0], dust: [[1, -1], [1, -3], [-1, 0], [0, 2]], order: 'Every ship we have is out there, and the line is bending. You have twenty-four. Go where it hurts them, and find their Speaker.', ours: [...own, ...ours, ...back],
    theirs: [...[...front, ...later].map((q, i) => ({ id: `e${i + 1}`, name: `${N[i]} Bench`, look: 3, ships: six('house', 'star'), crew: i % 4 === 1 ? 'green' : 'steady', sly: i % 5 === 3, ...q })), { id: 'w1', name: 'The Whips', hex: [1, -1], look: 3, ships: six('house', 'star'), crew: 'steady', dust: true, at: 80, sly: true }, { id: 'w2', name: 'The Tellers', hex: [0, 2], look: 3, ships: six('house', 'star'), crew: 'steady', dust: true, at: 140, sly: true }, { id: 'e0', name: "The Speaker's group", hex: [3, -1], look: 3, ships: ['speaker', 'house', 'house', 'star', 'star', 'star'], crew: 'steady', at: 300, flag: true }] };
}
export const BATTLES = {
  squadron: { name: 'Hold the yard', size: 2, yard: [-1, 0], dust: [[1, -1], [0, 1], [-1, -1]], order: 'The line at the yard is breaking. Take your squadron in, Captain. If they reach the yard, the moon is theirs.',
    ours: [{ id: 'me', name: 'Your group', hex: [-2, 1], look: 5, ships: four('mid', 'small'), crew: 'steady' }, { id: 'a', name: 'Meridian group', hex: [0, 0], look: 0, ships: four('mid', 'small'), crew: 'steady' }, { id: 'b', name: 'Tharsis group', hex: [0, -1], look: 0, ships: four('mid', 'small'), crew: 'steady' }, { id: 'r1', name: 'Caloris reserve', hex: [-2, 0], look: 0, ships: ['mid', 'small', 'small'], crew: 'steady', at: 35, reinforce: true, free: true }],
    theirs: [{ id: 'e1', name: 'First Bench', hex: [0, 0], from: 0, look: 3, ships: four('house', 'star'), crew: 'steady' }, { id: 'e2', name: 'Second Bench', hex: [0, -1], from: 0, look: 3, ships: four('house', 'star'), crew: 'steady' }, { id: 'e3', name: 'Third Bench', hex: [2, 0], look: 3, ships: four('house', 'star'), crew: 'steady', at: 60 }, { id: 'e6', name: 'Fourth Bench', hex: [2, -2], look: 3, ships: four('house', 'star'), crew: 'steady', at: 85 }, { id: 'e4', name: 'The Whips', hex: [1, -1], look: 3, ships: four('house', 'star'), crew: 'steady', dust: true, at: 105, sly: true }, { id: 'e5', name: "The Speaker's group", hex: [2, -1], look: 3, ships: ['speaker', 'house', 'star', 'star', 'star'], crew: 'steady', at: 165, flag: true }] },
  // four and twenty of your own in a battle of two hundred
  fleet: fleet(),
};
