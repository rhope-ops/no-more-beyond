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
