// The systems that are joined to the world, in no order (`after` decides). A new system is one line here. The contract: docs/tasks/westerlund-world.md
import map from './game-map.js';
import war, { clash } from './game-war.js';
import pirates from './game-pirates.js'; // stand-in
import me, { fieldOf } from './game-me.js';
import trade from './join-economy.js';
import rescue from './join-rescue.js';
import salvage from './join-salvage.js';
import gates from './game-gates.js';
import yard from './join-yard.js';
import research from './join-research.js';
import leaders from './join-leaders.js';
import run from './join-run.js';
import quests from './join-quests.js';
import demis from './join-demis.js';
import crew from './join-crew.js';
import { Game } from './game-core.js';
export const SYSTEMS = [map, war, pirates, me, gates, trade, yard, research, leaders, run, quests, demis, crew, rescue, salvage];
const join = (g) => { g.field = fieldOf; g.clash = (sides, place, x) => clash(g.w, sides, place, x); return g; };
export const create = (o = {}) => join(new Game({ systems: SYSTEMS, ...o }));
export const open = (text, o = {}) => join(Game.load(text, { systems: SYSTEMS, ...o }));
