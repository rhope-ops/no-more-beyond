// What the player has heard of how the powers feel about each other. A visit to a port that lets the player in brings the news of that day, and the player keeps it. No rule of the leaders is here, and nobody else reads this. The picture: radar.js
// The part of the save: { seen: { faction: { day, to: { other: step } } } }. step: -4 hate to 4 trust, so no exact opinion is told
import { policy } from './leaders.js';
import { welcome } from './game-me.js';
const step = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 4) || 0;
const port = (w) => { const at = w.ships[w.me.ship]?.at, P = at != null ? w.places[at] : null, f = P?.own; return P && P.kind !== 'gate' && w.sys.leaders?.C?.fs.includes(f) && welcome(w, at) ? f : null; };
const hear = (w, f) => { const C = w.sys.leaders.C, T = policy(C, f).toward; return { day: w.day, to: Object.fromEntries(C.fs.filter((g) => g !== f).map((g) => [g, step(T[g])])) }; };
const keep = (w, my) => { const f = port(w); if (f) my.seen[f] = hear(w, f); };
export default {
  id: 'moods', v: 1, up: {}, after: ['leaders', 'me'], every: 1, start: () => ({ seen: {} }),
  step(w, my) { keep(w, my); }, on: { dock(w, my, x, e) { if (e.ship === w.me.ship) keep(w, my); } },
  // here: whose port it is. The news of this port are those of now. ties: treaties are told aloud to everybody
  view(w, my) { const f = port(w), C = w.sys.leaders?.C; return { here: f, seen: { ...my.seen, ...(f && { [f]: hear(w, f) }) }, ties: Object.values(C?.ties || {}).map(({ a, b, kind }) => ({ a, b, kind })) }; },
};
