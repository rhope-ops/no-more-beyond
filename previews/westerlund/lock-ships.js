// What makes a lock easier or harder, the ships and the fights of the firing solution (lock.js). Pure data.
// Each trait is a factor on some of the ELEMENTS. Own crew, sensors, counter-sensors, kind of ship and damage all work the same way, for the player and for each enemy
export const ELEMENTS = {
  grow: 'how fast its lock on another ship grows', keep: 'how slowly that lock fades', crew: 'how well the crew hold the locks that the captain does not hold', mark: 'how large the mark is', steady: 'how soon the ship flies steady again', load: 'how fast its guns load',
  hide: 'how slowly the locks of others on it grow', throw: 'how far a hard push throws the mark of others', weave: 'how much weaving slows the locks of others', cool: 'how fast it sheds heat', again: 'how long others need to line up again after they lost it',
};
export const TRAITS = {
  crew: { green: { grow: .82, keep: .8, crew: .65, steady: .8, load: .9, weave: .85 }, steady: {}, veteran: { grow: 1.2, keep: 1.3, crew: 1.4, steady: 1.3, load: 1.12, weave: 1.2 } },
  sensors: { poor: { grow: .8, keep: .85, mark: .8 }, fair: {}, sharp: { grow: 1.25, keep: 1.2, mark: 1.25 } },
  counter: { none: { hide: .82, again: .8 }, some: {}, strong: { hide: 1.28, throw: 1.3, again: 1.3 } },
  ship: { fighter: { hide: 1.45, throw: 1.3, steady: 1.3, grow: .8 }, escort: { hide: 1.18, throw: 1.1 }, cruiser: {}, capital: { hide: .75, throw: .6, steady: .7, grow: 1.2, weave: .6, again: .75 } }, // it cannot jump aside. It heaves itself out of the line of fire
  jets: { none: { weave: .7, throw: .75 }, some: {}, heavy: { weave: 1.4, throw: 1.35 } }, // engines that swivel. How many ships carry them differs from faction to faction
  // what is broken on a ship
  hurt: { engines: { hide: .8, weave: .6, throw: .5, steady: .7 }, sensors: { grow: .55, keep: .7, mark: .8 }, guns: { load: .6 }, radiators: { cool: .5 }, crew: { grow: .85, crew: .7, load: .85 } },
};
// ---------- the two moments: how long the lock is open for a strike, and how long a dodge is perfect. Each is a live comparison: the points of what counts on this ship against the points of what counts on the other one (the Maintainer, 2026-12-28)
export const POINTS = { sensors: { poor: 2, fair: 4, sharp: 6 }, counter: { none: 0, some: 2, strong: 4 }, crew: { green: 2, steady: 4, veteran: 6 }, jets: { none: 0, some: 2, heavy: 4 }, ship: { fighter: 5, escort: 3, cruiser: 1, capital: -2 }, guns: 3, engines: 3, hands: 2 /* what a hurt crew costs */ };
export const MATCH = { // even: so many points the second side may have more or less when both are equal
  strike: { mine: ['sensors', 'guns', 'captain'], theirs: ['counter', 'engines', 'ship', 'captain'], even: 0 }, dodge: { mine: ['jets', 'engines', 'ship', 'sensors', 'captain'], theirs: ['sensors', 'guns', 'captain'], even: -6 },
  secs: .32 /* s of the player when both are equal */, twice: 5 /* points more make it twice as long */, least: .15, most: .85, know: 3 /* points for the one who aims, when the ships know each other well */, bow: 1.5 /* a bow is a small thing to aim at */, away: 2 /* a ship that turns away */, behind: 4 /* you broke to its back */, weave: .7 /* so much of your lock is left while you weave */, back: .5 /* so much of a broken part the crew make up for */, adapt: 9 /* s until they do */,
};
// the words of the player, each in this one place (the Maintainer leans to "Lock", 2026-12-28; not final). You solve the shot: the circle fills with your solution until it is solved. The window in which you fire is the lock, and its bright strip is a perfect lock
export const TERMS = { solution: 'solution', solved: 'solved', Solved: 'Solved', lock: 'lock', locks: 'locks', Lock: 'Lock', perfect: 'perfect lock', Perfect: 'Perfect lock' };
// the standing order for a dodge: the player times it, the pilot picks the move (the Maintainer, 2026-12-28). to: where it goes. open: the next full strike comes at once. again: how much longer they need to line up. PILOT: how closely a pilot keeps to the order
export const MOVES = { guns: { name: 'Keep my guns on them', says: 'Your next full strike comes at once.', to: 'side', open: true }, behind: { name: 'Get behind them', says: `They need longer to come back, and your ${TERMS.lock} on them is wide.`, to: 'behind', again: 1.25 }, hide: { name: 'Hide my damaged side', says: 'She comes round with the side that took the least.', to: 'side', turns: true }, far: { name: 'Open the distance', says: 'Everyone solves slower out there, you too.', to: 'away', again: 1.2, range: true } };
export const PILOT = { green: .55, steady: .85, veteran: 1 };
export const NAMES = { sensors: 'sensors', counter: 'jamming', captain: 'captain and crew', jets: 'swivel engines', engines: 'engines', ship: 'size', guns: 'gun control', know: 'knows the other ship', far: 'distance', bow: 'shows the bow', away: 'turned away', behind: "you're behind it" };
// the points of one thing on a ship. s: { has, hurt, since: { part: t } }. A broken part counts nothing, until the crew find a way round it
export function points(s, what, t) { const h = s.has, P = POINTS, left = (part, full) => (s.hurt.includes(part) ? full * MATCH.back * Math.max(0, Math.min(1, (t - (s.since?.[part] ?? t)) / MATCH.adapt)) : full); return what === 'captain' ? P.crew[h.crew] - (P.hands - left('crew', P.hands)) : what === 'sensors' ? left('sensors', P.sensors[h.sensors]) : what === 'guns' || what === 'engines' ? left(what, P[what]) : what === 'jets' ? left('engines', P.jets[h.jets]) : P[what][h[what]]; }
// kind: 'strike' or 'dodge'. me: who strikes or dodges. more: { mine: { name: points }, theirs } → { mine: [[name, points]], theirs, secs }
export function match(kind, me, it, t, more = {}) { const M = MATCH[kind], list = (s, l, x = {}) => [...l.map((w) => [w, points(s, w, t)]), ...Object.entries(x)], mine = list(me, M.mine, more.mine), theirs = list(it, M.theirs, more.theirs), sum = (l) => l.reduce((n, x) => n + x[1], 0); return { mine, theirs, secs: Math.max(MATCH.least, Math.min(MATCH.most, MATCH.secs * 2 ** ((sum(mine) - sum(theirs) + M.even) / MATCH.twice))) }; }
// all factors of a ship. has: { crew: 'green', sensors: 'fair', …, hurt: ['engines'] }
export function factors(has) { const f = Object.fromEntries(Object.keys(ELEMENTS).map((k) => [k, 1])), put = (t) => { for (const [k, x] of Object.entries(t || {})) f[k] *= x; }; for (const k of ['crew', 'sensors', 'counter', 'ship', 'jets']) put(TRAITS[k][has[k]]); for (const h of has.hurt || []) put(TRAITS.hurt[h]); return f; }
// the guns of the own ship. yaw: degrees to the right of the nose, arc: how far beside that they reach, harm: of one volley, reach: km at which half of it is left, load: seconds, n: slugs, heat
// left: volleys on board. mag: guns that take from one magazine. tag: its short name on the line of the distance. A beam has no stock, only heat limits it
export const GUNS = [
  { id: 'lance', name: 'Great railgun', tag: 'Railgun', what: 'slug', yaw: 0, arc: 17, harm: 110, reach: 8.5, left: 4, load: 9, n: 1, heat: 26, spine: true }, { id: 'beam', name: 'Beam', tag: 'Beam', what: 'beam', yaw: 0, arc: 115, harm: 10, reach: 5, load: 3, n: 1, heat: 6 },
  { id: 'port', name: 'Port battery', tag: 'Batteries', mag: 'side', what: 'slug', yaw: -90, arc: 52, harm: 24, reach: 3.8, left: 12, load: 3.8, n: 3, heat: 9 }, { id: 'star', name: 'Starboard battery', tag: 'Batteries', mag: 'side', what: 'slug', yaw: 90, arc: 52, harm: 24, reach: 3.8, left: 12, load: 3.8, n: 3, heat: 9 },
  { id: 'light', name: 'Light guns', tag: 'Light guns', what: 'light', yaw: 0, arc: 180, harm: 3.6, reach: 4.6, left: 17, load: 2.4, n: 1, heat: 2 },
];
// the guns of a capital class ship: few moments, and each of them is terrible
export const HEAVY = [
  { id: 'lance', name: 'Siege gun', tag: 'Siege gun', what: 'slug', yaw: 0, arc: 14, harm: 330, reach: 8.5, left: 3, load: 14, n: 1, heat: 34, spine: true }, { id: 'beam', name: 'Great beam', tag: 'Beam', what: 'beam', yaw: 0, arc: 115, harm: 21, reach: 5, load: 5, n: 1, heat: 9 },
  { id: 'port', name: 'Port broadside', tag: 'Broadside', mag: 'side', what: 'slug', yaw: -90, arc: 52, harm: 90, reach: 3.8, left: 9, load: 8, n: 5, heat: 20 }, { id: 'star', name: 'Starboard broadside', tag: 'Broadside', mag: 'side', what: 'slug', yaw: 90, arc: 52, harm: 90, reach: 3.8, left: 9, load: 8, n: 5, heat: 20 },
  { id: 'light', name: 'Light guns', tag: 'Light guns', what: 'light', yaw: 0, arc: 180, harm: 7.5, reach: 4.6, left: 13, load: 3, n: 1, heat: 3 },
];
// the guns of an escort: small, quick, and it has to come close
// and no gun along the spine: "spinal guns only exist in large ships" (the Maintainer, 2026-12-29). Its bow gun is one like the others
export const SMALL = GUNS.map((g) => (g.spine ? { ...g, name: 'Bow gun', tag: 'Bow gun', harm: 14, left: 8, load: 4, heat: 9, spine: false } : g)).map((g) => ({ ...g, harm: g.harm * .53, load: g.load * .72, heat: g.heat * .6, n: Math.min(2, g.n), ...(g.left && { left: Math.round(g.left * 1.3) }) }));
// the gun along the spine (the Maintainer, 2026-12-29: "I want spinal weapons to require a "perfect lock" or some equivalent. they're simply too big, too draining, too difficult to spool up just to miss … I like the idea of the player doing something 3 or more times in a row to achieve it"). marks: perfect hits in a row on one ship, with the other guns, the hits of a chain too. Then the bow comes round, the space bar fires it, and it cannot miss. "the damage should be extreme, then … quickly end fights through perfect gameplay": a ship up to our own size (own: times our length) is gone, a bigger one keeps this share of its hull (leaves) and no engines. idle: s that the player may look at another ship before the marks are lost
// The same for their heavy cruisers: each of its shots that the player does not dodge perfectly is a mark, and with three of them all its beams speak at once. takes: this share of our whole hull, so a ship with no scratch lives through one, warn: how much longer the warning is
export const SPINE = { marks: 3, solved: .95, idle: 2, carry: true /* a kill hands the marks on */, missed: true /* a missed dodge empties them */, flow: .25 /* so much faster is each solution after each perfect moment, three at most */, own: 1.05, leaves: .3, theirs: { kinds: ['cruiser'], takes: .7, warn: 1.4 } };
// the missiles (the Maintainer, 2026-12-29: "the HUD needs to show how many missiles of each type … on the ship"). All four stand in the decisions and the films already: the salvo, the siege torpedo, the pulse heads of the Union, and the gravity missile ("they should be missiles like the Exun use"). One tube row for all: load: s until the next one can go. need: so much of the solution. harm: of one. fly: s to arrive, and s more for each km. chaff: their chaff and guns stop some of these, more of them from far away
export const MISSILES = [
  { id: 'salvo', name: 'Salvo', says: 'small, quick, many: four that hit break the part you aim at', left: 16, load: .13, need: .5, harm: 1.3, fly: [.7, .24], chaff: true, reach: 6.5, heat: .8, sound: 'missile-a' },
  { id: 'torpedo', name: 'Torpedo', says: 'one heavy hit. Slow: a ship that can still jump gets away', left: 3, load: 1.5, need: .8, harm: 12, fly: [1.6, .42], reach: 6.5, heat: 4, sound: 'missile-exu' },
  { id: 'pulse', name: 'Pulse', says: 'no harm. Their guns go dark, and they start to solve you again', left: 4, load: .8, need: .3, harm: 0, fly: [.45, .1], reach: 6.5, heat: 2, sound: 'missile-c', dark: 4 },
  { id: 'gravity', name: 'Gravity', says: 'holds them in place, so nothing you fire goes wide', left: 3, load: 1.2, need: .5, harm: 2, fly: [.9, .26], reach: 6.5, heat: 2, sound: 'missile-b', holds: 6 },
], BITES = 4 /* so many of a salvo break a part */, STOCK = { small: { n: .65, harm: .7 }, own: { n: 1, harm: 1 }, capital: { n: 2, harm: 2.4 } };
// the chance that one gets through the chaff
export const through = (d) => Math.max(.3, Math.min(.96, 1.12 - .09 * d));
// what distance does. d: km, in the measure of the fight. A shot needs time to arrive: the farther, the more the other one has moved. So a lock is wide close by and narrow far away, for both sides alike. The answer is in points of the comparison (match)
export const NEAR = { strike: 7, dodge: .8, most: 5, solve: 2 }, near = (d, kind = 'strike') => Math.max(-NEAR.most, Math.min(NEAR.most, NEAR[kind] * Math.log2(3.5 / Math.max(.3, d))));
// how hard they press (the Maintainer, 2026-12-29: "enemies need to attack more often, a missed dodge needs to be more punishing. damage dealt to enemy ships is fine"). solve: how much faster they solve the player. rest: how much of their pauses is left. harm: of a shot that hits. most: but one ordinary shot never takes more than this share of the whole hull. shake: so much of the player's solutions stays after a hit. breaks: chance that a hit breaks a part. crowd: with fewer of them left, each one solves faster, with more, slower (from three). alone: but never more than so much faster. gap: s between two shots that do not arrive as one, so that each can be dodged. one: so close they are one: a heavy ship needs longer until it can do it again. reach: km at which half of their beams is left. near: how much faster they solve close by (power of the distance). stay: s until they have closed in on a ship that backs off, after: s until its engines can do that again
export const PRESS = { solve: 2.9, rest: .5, harm: 1.7, most: .5, shake: .5, breaks: .4, gap: .55, heavy: 1.3, one: .25, reach: 9, near: .35, crowd: 2, alone: 1.4, stay: 7, after: 12 };
// how far a slug strays: 1 close by. At its reach, half of the slugs miss a ship that is solved. A beam: how much of it arrives
export const strays = (d, reach) => 1 + 2.83 * (d / reach) ** 1.5, arrives = (d, reach) => Math.max(.1, 1 - .5 * d / reach);
export const PARTS = ['engines', 'sensors', 'guns', 'radiators'];
// len: metres. harm: of one strike. slot: how far off it lines up
export const KIND = {
  own: { model: 'exuPship2', len: 602, hull: 110, shield: 46, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'cruiser', jets: 'some' } },
  capital: { model: 'exuPship3', len: 1519, hull: 330, shield: 120, broad: true /* its pilot turns a loaded side to them after a dodge */, turn: .55, guns: HEAVY, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'capital', jets: 'none' } },
  small: { model: 'exuPship1', len: 209, hull: 62, shield: 24, turn: 1.35, guns: SMALL, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'escort', jets: 'heavy' } },
  watch: { model: 'exuPship1', len: 209, hull: 60, shield: 20, quick: 1, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'escort', jets: 'heavy' } }, // an own escort: it fires at your target and jams whoever has the best lock on you
  escort: { model: 'cngAship1', len: 320, hull: 68, shield: 18, harm: 23, speed: .21, R: [3300, 1700], dart: 13 /* s between two rushes at the player */, swing: [4, 2.2], quick: 1, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'escort', jets: 'heavy' } },
  cruiser: { model: 'cngAship2', len: 600, hull: 175, shield: 40, harm: 38, speed: .16, R: [5200, 4300], swing: [3.5, 2], quick: .62, has: { crew: 'steady', sensors: 'sharp', counter: 'some', ship: 'cruiser', jets: 'some' } },
};
// what you fly. A capital ship brings escorts and fights from farther away
export const SHIPS = { small: { name: 'Escort', says: '209 m. Dances. Has to come close.' }, own: { name: 'Cruiser', says: '602 m. A bit of everything.' }, capital: { name: 'Capital ship', says: "1,519 m. Can't dance. When her guns speak, ships die.", wide: 1.75, mates: [['watch', 'Common Watch', -38], ['watch', 'Long Shift', 34]] } };
export const FIGHTS = [
  { id: 'one', name: 'One on one', says: 'A single Congress escort. Learn the rhythm.', foes: [['escort', 'Point of Order', { hull: 230, shield: 45, speed: .4, harm: 24 }]] },
  { id: 'three', name: 'Three at once', says: 'A cruiser and two escorts. While you shake one, the next lines up.', foes: [['cruiser', 'Casting Vote'], ['escort', 'Point of Order'], ['escort', 'Roll Call']] },
  { id: 'five', name: 'Five on you', says: 'A cruiser and four escorts. You can work on three at a time. They all aim at you.', foes: [['cruiser', 'Casting Vote', { hull: 130 }], ['escort', 'Point of Order', { hull: 52 }], ['escort', 'Roll Call', { hull: 52 }], ['escort', 'Show of Hands', { hull: 52 }], ['escort', 'Quorum Call', { hull: 52 }]] },
  { id: 'line', name: 'A battle line', says: 'Two heavy cruisers and an escort. Best met with a capital ship and her two escorts.', brings: 'capital', foes: [['cruiser', 'Casting Vote', { hull: 290, shield: 70, speed: .2, harm: 76 }], ['cruiser', 'Second Reading', { hull: 290, shield: 70, speed: .18, harm: 76 }], ['escort', 'Roll Call', { hull: 125, speed: .24, harm: 40 }]] },
];
