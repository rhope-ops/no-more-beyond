// Small helpers for the tests of join-rescue.js and join-salvage.js: put the player somewhere, sink the ship, take a meeting away. Only for tests: they write into the world
import { SYSTEMS } from './game-systems.js';
import { grid, fields } from './game-hex.js';
const key = (f) => (f < 'me' ? `${f}|me` : `me|${f}`);
// all but the leaders: they keep the standing of the player and let news travel first, so a test of one other part that looks at the standing at once runs without them. The whole world: join-all.test.mjs
export const PLAIN = SYSTEMS.filter((s) => s.id !== 'leaders');
export const BASIC = {
  // what a faction thinks of the player, now and later (the leaders keep it as their first impression)
  mood: (g, f, n) => { g.x('test').stand('me', f, n - (g.w.standing[key(f)] || 0), 'start'); g.w.standing[key(f)] = Math.max(-100, Math.min(100, n)); g.drain(); },
  systems: SYSTEMS, hexes: (g) => (g.hexList ??= fields(g.w, 'y1').flatMap((f) => grid(g.w, f)).filter((k) => !Object.values(g.w.places).some((p) => p.hex === k))), my: (g, id) => g.w.sys[id],
  at: (g, k) => { g.w.ships[g.w.me.ship].at = k; g.w.me.at = k; g.w.sys.me.meet = null; g.w.sys.me.trip = null; },
  still: (g) => { g.w.sys.me.meet = null; g.w.fight = null; },
  sink: (g, by = null) => { g.w.sys.me.meet = null; g.x('test').lose(g.w.me.ship, 'test', { by, pods: true }); g.drain(); },
};
