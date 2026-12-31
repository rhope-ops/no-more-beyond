// Numbers and places for a fight with cover. law: known physics. sample: a number for the preview, free to change. No drawing, no library.
export const WARM = { rock: 150, eps: .9, skin: 80000, see: .05 };  // K of a rock in the dark (sample). skin: m2 of a hull of 600 m (sample). see: K that a good heat camera can tell apart at this distance (sample)
export const ROUND = .18;                       // sample: a missile keeps 300 m/s to steer at 1,700 m/s, so it can come in at up to 0.18 rad from the straight line: it goes round a rock that is 5.6 radii in front of its target
export const REACT = .8, SLEW = .3;            // sample: s until a crew with a pilot of 0.7 shoots at a ship that appears where it waits for it, and rad/s at which guns turn to another place
export const KEEP = 25;                         // sample: s for which a last place is good enough for a missile
export const SEEK = 300;                        // sample: m/s that a missile can steer to the side, so SEEK x 3 s is how wrong the last place may be
export const STEP = 350;                        // m that a ship of 60,000 t goes to the side in two turns (law: push / mass, 4.3 m/s2)
export const CRUISE = 60;                       // sample: m/s at which a ship passes a rock
// how a ship moves in space (field-move.js). room: m of free space round the hull at a goal. guard: nearer than this it stops. high: m over or under the plane, the most that a pilot looks at. work: share of the g of KINDS (crew.js) at which people still work at their stations: 1.5 g for a person. most: times the usual thrust that a drive can give. tanks: propellant of a ship on which nobody needs beds, air and food (dry). swing: the thrust turns so much faster than the hull, and quick times that on a dry ship. glow: W of a burn that fall on the rocks near it. looks: lines that one search for a place may test, so that a click never stops the page. veil: optical depth at which nobody sees anything (5% of the light is left). All samples
export const MOVE = { room: 40, guard: 25, high: 500, work: .3, most: 6, tanks: 2.5, dry: new Set(['tissue', 'body', 'machine']), swing: 10, quick: 3, glow: 2e7, veil: 3, looks: 80000 };
// a wreck. steel: m of steel in its walls, on average (docs/tasks/westerlund-hazards.md). across: length of the cut as a share of the radius of its balls: only the frame at the neck holds the halves together. apart: m/s at which the halves part when the last beam breaks. piece: share of the mass of a ship from which on a broken piece is cover (samples)
export const WRECK = { steel: .16, across: .4, apart: 12, piece: .03 };
// a mine wakes when a ship burns so near (m from the hull), flies at it (m/s) and hits like so many missiles. The sun: share of the light that heats the hull (samples)
export const SUNLIT = .3;
// one timed order of the crew: everybody lies in a couch for secs, so the ship may burn g times as hard. Manned guns and repairs wait. Then it needs rest s. hurt: chance for one person = base x 10 x (g / g that this kind bears all day)^2 + tired x times that it was used before (samples)
export const COUCH = { secs: 10, rest: 30, g: 2, hurt: { base: .01, tired: .02 } };
export const PATIENT = 3;                      // sample: turns that a hot ship without a shield waits behind a rock before it gives up

// ---- the places. ships: 0 is the player. at: [x, z] in m. yaw: rad, 0 = nose to +x. rocks: balls [x, y, z, r]
// mass: arms of the other ship, as a share of its usual mass. Tuned so that a crew without timing mostly loses and a crew with timing mostly wins (play-choice.js). Tune with more than the seeds of the test: single numbers here move the result by jumps
// jump: s until an escape succeeds, and s without a shield at its end, where the usual values of battle.js are too kind (c1 has the usual ones): these hulls have armor over two Folder engines. Tuned so that an escape fails or costs parts (play.test.mjs)
// vary: the start distance changes by up to this share from game to game, so that a small change of a number does not flip all fights
// plan: what a good player does here (captain() in field-battle.js, also for a count of fights by hand). In the ambush: roll, so that no tile is hit two times
// a1: the Navy ship does not leave when it is hot. When it left, every crew won here, also one that did nothing right
// look: how the panel shows the plan. nothing: a time line, l: a written firing order, a: the sensor picture
// near 0 is the player's side, near x = far the other side
const big = (x, z, r, a = 0, y = 0) => ({ balls: [[x, y, z, r * .82], [x + Math.cos(a) * r * .4, y + r * .1, z + Math.sin(a) * r * .4, r * .62], [x - Math.cos(a) * r * .36, y - r * .12, z - Math.sin(a) * r * .36, r * .66]] }); // r: about the outer radius
const ridge = (x, z, r, long, a = Math.PI / 2, y = 0, o) => ({ balls: [-.5, -.17, .17, .5].map((k, i) => [x + Math.cos(a) * long * k, y + (i % 2 ? .12 : -.08) * r, z + Math.sin(a) * long * k, r * [.86, 1, .95, .8][i]]), ...o }); // a long rock: a ship that lies along it is hidden, and over or under is the short way out. long: m between the middles of its end balls
const RAIDER = { missiles: 'never', rail: 'drives', laser: 'drives', guard: true, leaves: .7 }; // it wants to stop a freighter, not to break it: so the start ship often lives until its small shield comes back
export { big, ridge };
export const PLACES = {
  // nothing in the way: to learn
  c1: { seed: 11, ships: ['nmb-P-role5', 'exu-P-role5'], mass: .77, vary: .25, jump: [20, 5], plan: { style: 'full' }, fit: { missiles: .05, rail: 1.59, mass: .57 }, at: [[0, 0], [16000, 0]], yaw: [.81 /* the hull covers its engines at the start, or hardly any escape works */, Math.PI * .72], rocks: [], enemy: { style: 'habit' }, sky: { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 } },
  // a ship from the builder ('own') against a Union ship of its size. The start ship has one laser and a small shield, so its first enemy has a fifth of the usual arms, sends no boarders and leaves early. Count again after each change of a rule or of a ship: at a mass of .207 auto wins 45%, from .208 to .210 about 26%, at .211 19%
  // yard2: its enemy flies the same way and leaves when a tenth of its power is gone. At a mass of .19 with the habit of the Union the percentages were right too, but nobody ever lost: each fight that was not won was a draw. So look at how the fights end, not only at the share of wins. The first game starts at exactly the distance below: at 30 km no escape worked there, at 27.2 km about two of three do. By hand 81% here, 58% at a mass of .400
  yard1: { seed: 5, ships: ['own', 'exu-P-role1'], mass: .209, vary: .4, jump: [18, 2], at: [[0, 0], [14500, 0]], yaw: [Math.PI / 2 - .4, Math.PI * .7], rocks: [], enemy: { style: RAIDER }, sky: { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 } },
  yard2: { seed: 5, ships: ['own', 'exu-P-role5'], mass: .394, vary: .4, jump: [20.5, 3], at: [[0, 0], [27200, 0]], yaw: [Math.PI / 2 - .4, Math.PI * .72], rocks: [], enemy: { style: { ...RAIDER, leaves: .9 } }, sky: { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 } },
  l1: { look: 'l', seed: 23, ships: ['nmb-P-role5', 'spc-B-ship2'], mass: 1.02, jump: [26, 8.7], plan: { style: 'away', cover: 'peek' }, fit: { mass: .69, rail: 1.6, missiles: .2 }, at: [[0, 60], [12600, 130]], yaw: [1.4, Math.PI - 1.2], enemy: { style: 'habit', cover: 'peek', gives: true }, sky: { a: '#080706', b: '#50464f', c: '#54382a', dust: .5 },
    rocks: [ridge(620, 60, 170, 800, 1.5, -170), big(1500, 940, 190, .4, 40), big(4600, 900, 230, .8, -90), big(7300, -760, 260, 2.2, 60), big(9400, 900, 220, .2), ridge(11950, 130, 170, 800, 1.6, 150), big(11500, -900, 230, 1.2, -40)] },
  a1: { look: 'a', seed: 31, ships: ['nmb-P-role5', 'jsn-A-ship2'], mass: 1.17, jump: [35, 29.3], plan: { style: 'flank', cover: 'peek' }, fit: { mass: 1.1, missiles: .18, rail: 1.07 }, at: [[0, 0], [12600, -235, -150]], yaw: [1.12, Math.PI - 1.35], enemy: { style: 'habit', cover: 'peek', knows: true }, sky: { a: '#04060a', b: '#1d2b38', c: '#28384c', dust: .45 },
    rocks: [ridge(640, 0, 170, 800, 1.65, -170), big(1300, -1000, 180, .8, -40), big(6200, 1100, 250, .2), ridge(11950, -235, 180, 800, 1.57, -150), big(12700, -960, 260, 1.9, 40), big(13300, 500, 240, 1.1), big(9300, -1300, 220, .5, 50)] },
  // the ring: a thin sheet of ice and dust at height 0. Both ships start over it. Who dives through it is out of sight, and wrecks of an old battle lie in it. The Reach ship has no human limits: it burns harder and carries more propellant
  c2: { seed: 41, ships: ['nmb-P-role5', 'mma-P-role5'], mass: 1.25, vary: .15, jump: [22, 6], plan: { style: 'stop', cover: 'peek' }, fit: { mass: 1 }, at: [[0, 0, 160], [15000, -200, 190]], yaw: [1.2, Math.PI - 1.1], enemy: { style: 'habit', cover: 'peek' }, sky: { a: '#07080c', b: '#4a4f5c', c: '#6b5a48', dust: .3 }, sheet: { y: 0, half: 9, tau: .5 },
    rocks: [ridge(900, 420, 80, 700, 1.4, 30, { thin: true }), big(1500, -900, 190, .4, -60), big(6800, 700, 240, 1.2, 40), ridge(9200, -500, 90, 800, 1.1, -40, { thin: true }), big(13900, 900, 210, .7, 60)] },
};
// what the player's ship carries in these fights: more railguns and missiles than its faction likes (sample). mass: share of the usual mass of arms
export const FIT = { missiles: 1, rail: 1, mass: 1 };
// broken rock: a ball of dust. law: depth through its middle = 1.5 x kg x area / (pi r^2), area = 3 / (2 x density x radius of a grain) = 11 m2/kg. sample: grains of .1 mm, grow: m/s at which the ball grows, secs: how long the guns work on the rock. less: a thinner ball hides nothing and is gone
export const DUST = { area: 11, grow: 12, secs: 10, less: .5 };
// the plane of a ring: its pieces hit a ship that is in it, and a shield does not stop slow things. law: hits = depth of the ring x area of the ship x speed x time. sample: hit: so many of them break something, for each m3 of that way; hurt: what one of them does to a part on the outside; least: m/s between a ship at rest and the pieces
export const CROWD = { hit: 8e-9, hurt: .5, least: 3 };
