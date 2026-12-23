// Small helpers for the tests of join-rescue.js and join-salvage.js: put the player somewhere, sink the ship, take a meeting away. Only for tests: they write into the world
import { SYSTEMS } from './game-systems.js';
import { grid, fields } from './game-hex.js';
export const BASIC = {
  systems: SYSTEMS, hexes: (g) => (g.hexList ??= fields(g.w, 'y1').flatMap((f) => grid(g.w, f)).filter((k) => !Object.values(g.w.places).some((p) => p.hex === k))), my: (g, id) => g.w.sys[id],
  at: (g, k) => { g.w.ships[g.w.me.ship].at = k; g.w.me.at = k; g.w.sys.me.meet = null; g.w.sys.me.trip = null; },
  still: (g) => { g.w.sys.me.meet = null; g.w.fight = null; },
  sink: (g, by = null) => { g.w.sys.me.meet = null; g.x('test').lose(g.w.me.ship, 'test', { by, pods: true }); g.drain(); },
};
