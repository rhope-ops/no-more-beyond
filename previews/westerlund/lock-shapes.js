// The outlines of the ships as small, filled shapes, seen from above with the bow to the right: for the marks at the edge of the screen (lock-hud.js) and for the question after a fight (ladder-page.js). They are cut from the real models, so a Gunboat here is the Gunboat in space. Pure numbers
//   outline(model) → [[x, y]] with the length 1 and its middle at 0, 0   kindOf(ship) → 'Gunboat'   picture(model) → the text of an SVG path in a box of 100 by 70
// half of each outline, from the bow to the stern, in hundredths of the length
import { TYPES } from './lock-mix.js';
const HALF = {
  gfdRrole1: [[50, 0], [50, 1], [-9, 19], [-17, 21], [-30, 21], [-44, 33], [-49, 33], [-43, 14], [-44, 11], [-50, 9], [-50, 7], [-47, 5], [-48, 2], [-50, 1]],
  gfdRrole2: [[50, 0], [48, 2], [-5, 7], [-30, 7], [-44, 19], [-49, 19], [-44, 7], [-44, 3], [-50, 1]],
  gfdRrole4: [[50, 0], [50, 1], [43, 3], [-14, 17], [-17, 17], [-17, 3], [-20, 3], [-20, 8], [-24, 8], [-25, 3], [-27, 3], [-28, 16], [-30, 16], [-37, 11], [-49, 14], [-45, 6], [-46, 3], [-50, 2]],
  gfdRrole8: [[50, 0], [50, 3], [47, 5], [0, 14], [0, 17], [3, 17], [2, 20], [-44, 21], [-48, 20], [-46, 11], [-47, 7], [-50, 6]],
  gfdAship2: [[50, 0], [50, 1], [24, 5], [15, 10], [13, 10], [12, 7], [-5, 10], [-13, 15], [-15, 15], [-15, 8], [-17, 7], [-30, 12], [-37, 16], [-45, 25], [-48, 25], [-45, 15], [-46, 12], [-46, 7], [-50, 6]],
  exuPship1: [[50, 0], [50, 9], [33, 18], [16, 21], [-4, 12], [-11, 12], [-17, 15], [-20, 15], [-22, 18], [-31, 18], [-31, 16], [-37, 16], [-43, 11], [-48, 11], [-48, 9], [-50, 9], [-50, 6], [-48, 6], [-48, 2], [-50, 2]],
  exuAship1: [[50, 0], [50, 1], [31, 6], [8, 17], [-3, 20], [-5, 20], [-5, 18], [4, 9], [4, 7], [1, 5], [-10, 4], [-11, 8], [-18, 17], [-28, 17], [-35, 12], [-38, 9], [-48, 7], [-48, 5], [-50, 5], [-50, 2], [-48, 2]],
};
// a ship whose shape is not here: a plain dart
const PLAIN = [[50, 0], [-14, 16], [-50, 26], [-38, 0]], WHOLE = {};
export const known = (model) => !!HALF[model];
export const outline = (model) => WHOLE[model] ??= (HALF[model] || PLAIN).flatMap((p) => [p]).concat((HALF[model] || PLAIN).filter((p) => p[1]).toReversed().map(([x, y]) => [x, -y])).map(([x, y]) => [x / 100, y / 100]);
export const picture = (model) => `M${outline(model).map(([x, y]) => `${(50 + 96 * x).toFixed(1)} ${(35 + 96 * y).toFixed(1)}`).join('L')}Z`;
// what a ship is, in one word that stands everywhere for it: in the text before the fight, beside the ship, at the edge and in the question after it
const KIND = { escort: 'Escort', cruiser: 'Cruiser', flag: 'Flagship', capital: 'Flagship', watch: 'Escort' };
export const kindOf = (s) => s.sort || TYPES[s.type]?.name || KIND[s.kind] || 'Ship';
