// The interface samples: ship builder, Xenoform research, crew, fleet, main menu, flight display, manual combat.
import { COMBAT } from './show-panels-combat.js';
import { MENU } from './show-panels-menu.js';
import { FLIGHT } from './show-panels-flight.js';
import { build } from './show-panels-build.js';
import { research } from './show-panels-research.js';
import { crew } from './show-panels-crew.js';
import { fleet } from './show-panels-fleet.js';
import { choice } from './show-panels-choice.js';
const order = (v) => Object.fromEntries(['c1', 'l1', 'a1', 'c2', 'l2', 'a2', 'c3', 'l3', 'a3'].filter((k) => v[k]).map((k) => [k, v[k]]));
export const ELEMENTS = [
  build,
  research,
  crew,
  fleet,
  choice,
  { id: 'menu', group: 'interface', name: 'Main menu', brief: 'The first picture must say what the game is. Every menu works: open New game, choose who you were, change a setting. Names and numbers are samples.', versions: order(MENU) },
  { id: 'flight', group: 'interface', name: 'Flight display', brief: 'You are small and alone, and you know what you are doing. Little is shown until you select something, so click the marks. All numbers are samples.', versions: order(FLIGHT) },
  { id: 'combat', group: 'interface', name: 'Manual combat', brief: 'Time stands still. Choose a weapon, choose a part of the enemy ship, set the order, then let time run. Shots that land before the shield is down lose most of their force. All rules and numbers are samples.', versions: order(COMBAT) },
];
