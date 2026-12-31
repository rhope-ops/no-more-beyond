// The shelf "New ships, side by side" of the shipyard: Antigravity's proposals (p, v), our own ships (o) and Antigravity's drawn again (r). NOTHING here is a ship of the game: no fleet, no fight and no tag list may import it (proposals.test.mjs). It goes when the Administrator has answered.
// models.A: [name, what it is, builder]. from: whose colors, skin and paint a model takes: { fleet, set } and, for a ship of today with side thrusters on it, its key and pods.
import { MISSING_SHIP_BUILDERS as B } from './agf-ships.js';
import { VTOL_POD_SPECS as PODS } from './agf-pods.js';
import { models as own, from as ownFrom, unit } from './fleet-own.js';
// id, fleet, set of the colors, name, what it would do, what speaks against it or has to be known
const SHIPS = [
  ['mma-firstmother', 'mma', 'P', 'Genetrix, first drawing', 'Reach mothership, 2.8 km. It grows six ships in its flanks', 'It’s smaller than the Reach’s biggest warship, which is 3 km'],
  ['uic-peerguard', 'uic', 'A', 'Faraday, first drawing', 'UIC fighter with a pilot, 19 m. It shields others and stuns, and carries no missiles', 'The UIC has no fighter today'],
  ['jsn-blindeye', 'jsn', 'P', 'Erinome, first drawing', 'Navy jammer, 480 m. Its slabs part and show 30 emitters', 'The Navy has no jammer today'],
  ['exu-monitor31', 'exu', 'P', 'Monitor 44, first drawing', 'Union gunship, 165 m. Two prongs with one railgun between them', 'You approved Monitor 31 on December 22. This is a new design'],
  ['exu-signalmast', 'exu', 'P', 'Isidis Planitia, first drawing', 'Union jammer, 540 m. Six bays that open along its back', 'The Union has no jammer today'],
  ['asi-sunktrap', 'asi', 'R', 'Boundary Condition, first drawing', 'ASI ship that keeps others from folding away, 390 m', 'Nothing in the rules can stop a fold yet'],
  ['cng-quorum-star', 'cng', 'A', 'Convener, first drawing, star', 'Congress ship that keeps its group in touch, 240 m tall', 'One of two forms of the same ship'],
  ['cng-quorum-diamond', 'cng', 'O', 'Convener, first drawing, diamond', 'The same Congress ship as a diamond, 240 m tall', 'One of two forms of the same ship'],
  ['spc-paydirt', 'spc', 'P', 'Meltemi, first drawing', 'Guild mining ship, 150 m, with two cutter arms', 'The Guild already has two mining ships'],
  ['jsn-silentwatch', 'jsn', 'P', 'Herse, first drawing', 'Navy supply tender that shows nothing, 42 m', 'Small and only for supply'],
  ['nmb-bondedcourier', 'nmb', 'P', 'Indium, first drawing', 'No More Beyond courier without a crew, 40 m', 'Small and only for supply'],
  ['uic-samplereturn', 'uic', 'A', 'Lyell, first drawing', 'UIC tender for finds, 36 m, with four sealed vaults', 'Small and only for supply'],
  ['gfd-privypurse', 'gfd', 'B', 'Exchequer, first drawing', 'Federation supply tender, 44 m', 'Small and only for supply'],
  ['mma-wetnurse', 'mma', 'P', 'Viaticum, first drawing', 'Reach tender that carries biomass, 58 m', 'Small and only for supply'],
  ['cng-heatledger', 'cng', 'O', 'Treasurer, first drawing', 'Congress courier that brings cold mass, 34 m tall', 'Small and only for supply'],
];
// the order here is the number of the key: data.js lists the same keys, p1 to p15 and v1 to v7
export const models = { A: {
  ...Object.fromEntries(SHIPS.map(([id, , , name, what, but], i) => [`p${i + 1}`, [name, `Antigravity’s proposal: ${what}. ${but}`, B[id]]])),
  ...Object.fromEntries(PODS.map((s, i) => [`v${i + 1}`, [`${s.name} with side thrusters`, `Antigravity’s proposal: the ship of today with four engines that turn, so that it can hop sideways and keep its nose on you. Facing would count for less`, null]])),
  ...Object.fromEntries(Object.entries(own.A).map(([k, [name, what, build]]) => [k, k[0] === 'r' ? [name, what, build] : [name, k === 'o21' ? `The one you approved on December 22, back from the archive. ${what}` : `My proposal. ${what}`, build]])),
} };
const FLEET = { Reach: 'mma' };
export const from = {
  ...Object.fromEntries(SHIPS.map(([, fleet, set], i) => [`p${i + 1}`, { fleet, set }])),
  ...Object.fromEntries(PODS.map((s, i) => [`v${i + 1}`, { fleet: FLEET[s.faction] || s.faction.toLowerCase(), set: s.set, key: s.key, pods: s }])),
  ...ownFrom,
};
export { unit }; // metres for one unit of a model, where that is not 1
export const langs = {};
export const pal = {}, look = {}; // each model brings its own by from
