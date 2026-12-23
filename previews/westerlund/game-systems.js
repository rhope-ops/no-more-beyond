// The systems that are joined to the world, in no order (`after` decides). A new system is one line here. The contract: docs/tasks/westerlund-world.md
import map from './game-map.js';
import war, { clash } from './game-war.js';
import pirates from './game-pirates.js'; // stand-in
import me, { fieldOf } from './game-me.js';
import trade from './game-trade.js';     // stand-in
import rescue from './join-rescue.js';
import salvage from './join-salvage.js';
import gates from './game-gates.js';
import { Game } from './game-core.js';
export const SYSTEMS = [map, war, pirates, me, gates, trade, rescue, salvage];
const join = (g) => { g.field = fieldOf; g.clash = (sides, place, x) => clash(g.w, sides, place, x); return g; };
export const create = (o = {}) => join(new Game({ systems: SYSTEMS, ...o }));
export const open = (text, o = {}) => join(Game.load(text, { systems: SYSTEMS, ...o }));
