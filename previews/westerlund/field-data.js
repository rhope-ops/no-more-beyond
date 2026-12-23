// Numbers and places for a fight with cover. law: known physics. sample: a number for the preview, free to change. No drawing, no library.
export const WARM = { rock: 150, eps: .9, skin: 80000, see: .05 };  // K of a rock in the dark (sample). skin: m2 of a hull of 600 m (sample). see: K that a good heat camera can tell apart at this distance (sample)
export const ROUND = .18;                       // sample: a missile keeps 300 m/s to steer at 1,700 m/s, so it can come in at up to 0.18 rad from the straight line: it goes round a rock that is 5.6 radii in front of its target
export const REACT = .8, SLEW = .3;            // sample: s until a crew with a pilot of 0.7 shoots at a ship that appears where it waits for it, and rad/s at which guns turn to another place
export const KEEP = 25;                         // sample: s for which a last place is good enough for a missile
export const SEEK = 300;                        // sample: m/s that a missile can steer to the side, so SEEK x 3 s is how wrong the last place may be
export const STEP = 350;                        // m that a ship of 60,000 t goes to the side in two turns (law: push / mass, 4.3 m/s2)
export const CRUISE = 60;                       // sample: m/s at which a ship passes a rock
export const PATIENT = 3;                      // sample: turns that a hot ship without a shield waits behind a rock before it gives up

// ---- the places. ships: 0 is the player. at: [x, z] in m. yaw: rad, 0 = nose to +x. rocks: balls [x, y, z, r]
// mass: arms of the other ship, as a share of its usual mass. Tuned so that a crew without timing mostly loses and a crew with timing mostly wins (play-choice.js)
// jump: s until an escape succeeds, and s without a shield at its end, where the usual values of battle.js are too kind: these hulls have armor over two Folder engines. Tuned so that an escape fails or costs parts (play.test.mjs)
// vary: the start distance changes by up to this share from game to game, so that a small change of a number does not flip all fights
// plan: what a good player does here (captain() in field-battle.js, also for a count of fights by hand). In the ambush: roll, so that no tile is hit two times
// a1: the Navy ship does not leave when it is hot. When it left, every crew won here, also one that did nothing right
// look: how the panel shows the plan. nothing: a time line, l: a written firing order, a: the sensor picture
// near 0 is the player's side, near x = far the other side
const big = (x, z, r, a = 0, y = 0) => ({ balls: [[x, y, z, r * .82], [x + Math.cos(a) * r * .4, y + r * .1, z + Math.sin(a) * r * .4, r * .62], [x - Math.cos(a) * r * .36, y - r * .12, z - Math.sin(a) * r * .36, r * .66]] }); // r: about the outer radius
const RAIDER = { missiles: 'never', rail: 'drives', laser: 'drives', guard: true, leaves: .7 }; // it wants to stop a freighter, not to break it: so the start ship often lives until its small shield comes back
export const PLACES = {
  // nothing in the way: to learn
  c1: { seed: 11, ships: ['nmb-P-role5', 'exu-P-role5'], mass: 1.2, vary: .25, jump: [22, 9], plan: { style: 'full' }, fit: { missiles: .1, rail: 1.2, mass: 1.1 }, at: [[0, 0], [16000, 0]], yaw: [Math.PI / 2 - .5, Math.PI * .72], rocks: [], enemy: { style: 'habit' }, sky: { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 } },
  // a ship from the builder ('own') against a Union ship of its size. The start ship has one laser and a small shield, so its first enemy has a fifth of the usual arms, sends no boarders and leaves early. Count again after each change of a rule or of a ship: at a mass of .207 auto wins 45%, from .208 to .210 about 26%, at .211 19%
  // yard2: its enemy flies the same way and leaves when a tenth of its power is gone. At a mass of .19 with the habit of the Union the percentages were right too, but nobody ever lost: each fight that was not won was a draw. So look at how the fights end, not only at the share of wins. The first game starts at exactly the distance below: at 30 km no escape worked there, at 27.2 km about two of three do. By hand 81% here, 58% at a mass of .400
  yard1: { seed: 5, ships: ['own', 'exu-P-role1'], mass: .209, vary: .4, jump: [18, 2], at: [[0, 0], [14500, 0]], yaw: [Math.PI / 2 - .4, Math.PI * .7], rocks: [], enemy: { style: RAIDER }, sky: { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 } },
  yard2: { seed: 5, ships: ['own', 'exu-P-role5'], mass: .394, vary: .4, jump: [20.5, 3], at: [[0, 0], [27200, 0]], yaw: [Math.PI / 2 - .4, Math.PI * .72], rocks: [], enemy: { style: { ...RAIDER, leaves: .9 } }, sky: { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 } },
  l1: { look: 'l', seed: 23, ships: ['nmb-P-role5', 'spc-B-ship2'], mass: 1.07, jump: [54, 44], plan: { style: 'full', cover: 'peek' }, fit: { mass: .7 }, at: [[0, 60], [12600, 130]], yaw: [.16, Math.PI - .2], enemy: { style: 'habit', cover: 'peek', gives: true }, sky: { a: '#080706', b: '#50464f', c: '#54382a', dust: .5 },
    rocks: [big(760, -250, 210, 1.4), big(1500, 640, 190, .4, 40), big(4600, 900, 230, .8, -90), big(7300, -760, 260, 2.2, 60), big(9400, 900, 220, .2), big(12000, 430, 215, 1.5), big(11500, -700, 230, 1.2, -40)] },
  a1: { look: 'a', seed: 31, ships: ['nmb-P-role5', 'jsn-A-ship2'], mass: 1.305, jump: [31, 20], plan: { style: 'flank' }, fit: { mass: 1.1, missiles: .2 }, at: [[0, 0], [12600, -235]], yaw: [.12, Math.PI + .1], enemy: { style: 'habit', cover: 'peek', knows: true }, sky: { a: '#04060a', b: '#1d2b38', c: '#28384c', dust: .45 },
    rocks: [big(740, 290, 215, 1.3), big(1300, -760, 180, .8, -40), big(6200, 1100, 250, .2), big(11950, -340, 225, 1.57), big(12700, -960, 260, 1.9, 40), big(13300, 500, 240, 1.1), big(9300, -1300, 220, .5, 50)] },
};
// what the player's ship carries in these fights: more railguns and missiles than its faction likes (sample). mass: share of the usual mass of arms
export const FIT = { missiles: 1, rail: 1, mass: 1 };
