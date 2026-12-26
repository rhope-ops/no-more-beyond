// The place of the long fight: one true hex of the star system Westerlund, with its star, worlds, rings and far stars. Pure data for show-sky-of.js and field-body.js; no drawing.
//   const p = place({ seed, hex }) -> { hex, name, view, near }   hex: a hex of the map, or nothing: then a quiet one with a ringed giant in the sky
import { starSystem } from './game-stars.js'; import { content, fields, grid } from './game-hex.js'; import { skyOf } from './sky-of.js'; import { nearOf } from './field-body.js';
// the same system as in the world of the game (game-map.js), without its people and ports
export const system = (seed) => ({ seed, systems: { y1: { ...starSystem(`${seed}.0`, { rank: 'rich', name: 'Westerlund' }), pos: [0, 0, 0] } }, places: {}, ships: {}, hexes: {}, n: 0 });
const half = 18; // degrees: half of the world in the sky that looks best behind a fight. sample
export function find(w) {
  let best = null, low = Infinity; for (const f of fields(w, 'y1')) { const l = grid(w, f), step = Math.ceil(l.length / 40); for (let i = 0; i < l.length; i += step) { if (content(w, l[i]).kind !== 'quiet') continue; const s = skyOf(w, l[i]), p = s?.p; if (!p?.world || s.night || p.ring?.inside) continue; const bad = Math.abs(p.world.half - half) + (p.ring ? 0 : 8) + (p.world.type === 'gas' ? 0 : 3); if (bad < low - 1e-9) { low = bad; best = l[i]; } } }
  return best;
}
export function place({ seed = 'westerlund', hex = null } = {}) { const w = system(seed), k = hex || find(w), view = skyOf(w, k); return { hex: k, name: 'Westerlund', view, near: nearOf(view.p, { seed: k }), sheet: null }; }
// the rocks of the place, in m from the player's ship, for the rules and the picture. rocks: those of the hex (hex-scene.js), in km; me, foe: where both ships are in the hex. In the fight the enemy is on the x axis. A rock that stands on a ship or between the two at the start is left out
export const SOME = [[180e3, -19e3, -120e3, 12e3], [-60e3, 24e3, 95e3, 9e3], [620e3, -45e3, 230e3, 14e3], [420e3, 70e3, -330e3, 8e3]]; // a sample for the test fight: [x, y, z, r]
export function rocksOf(rocks, me, foe, far = 1.4e6) {
  const dx = foe[0] - me[0], dz = foe[2] - me[2], n = Math.hypot(dx, dz) || 1, c = dx / n, s = dz / n; return clear(rocks.map((q) => { const x = (q.p[0] - me[0]) * 1000, z = (q.p[2] - me[2]) * 1000; return [Math.round(x * c + z * s), Math.round((q.p[1] - me[1]) * 1000), Math.round(z * c - x * s), Math.round(q.r * 1000)]; }).filter((q) => Math.hypot(q[0], q[1], q[2]) < far));
}
export const clear = (l, foe = [1e6, 0, 0]) => l.filter(([x, y, z, r]) => { const L = Math.hypot(...foe), k = Math.min(1, Math.max(0, (x * foe[0] + y * foe[1] + z * foe[2]) / L / L)); return Math.hypot(x - foe[0] * k, y - foe[1] * k, z - foe[2] * k) > r + 15e3; });
// where the enemy stands in the plane of the hex: 34 degrees left of the world, so that the player sees the ship, the enemy and the world in one picture. Gives the turn of a place [x, z, up] or a rock [x, up, z, r] from the x axis to there
export function bearing(p) { const w = p.view.p?.world?.at, a = w ? Math.atan2(w[2], w[0]) - 34 * Math.PI / 180 : 0, c = Math.cos(a), s = Math.sin(a); return { ship: ([x, z, up = 0]) => [x * c - z * s, x * s + z * c, up], rock: ([x, y, z, r]) => [x * c - z * s, y, x * s + z * c, r] }; }
