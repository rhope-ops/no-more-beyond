// What a plan does not hold and a building site still shows: the far lattices of a yard (flat panels, "lace" in works-form.js) and the ships in its docks. Pure: no three.js.
//   ends(C, pos)           for each panel the two cells that it joins
//   carried(E, own)        for each panel the piece that it goes with now, or -1: it is not there
//   order(pos)             the triangles of a ship from its stern to its bow, so that it can grow in its dock
//   grown(t, done, i)      how much of ship i is there at the time t (s). done: when the yard was complete for the first time. A dock that is lost and built again shows its ship at once: the end of the last job of its section (t1) also changes after a small repair, and a ship must not start again for that
import { DAY } from './build.js';
const PANEL = 18, TRI = 9;                                       // numbers of one panel (two triangles) and of one triangle
export const DOCKED = { first: .5, each: .75, grow: 4 };         // sample, days: the first keel after the yard is complete, from keel to keel, from the keel to the ship that you see in the finished yard
// A panel joins two places. ends(): the cell at each of them, two numbers for each panel
export function ends(C, pos) {
  const near = (x, y, z) => { let b = Infinity, k = 0; C.cells.forEach((c, i) => { const d = Math.hypot(c.at[0] - x, c.at[1] - y, c.at[2] - z) - (c.s || 0) / 2; if (d < b) { b = d; k = i; } }); return k; }, n = pos.length / PANEL, out = new Int32Array(n * 2), P = (o, i, j) => [0, 1, 2].map((e) => (pos[o + i * 3 + e] + pos[o + j * 3 + e]) / 2);
  for (let q = 0; q < n; q++) { const o = q * PANEL; out[q * 2] = near(...P(o, 0, 5)); out[q * 2 + 1] = near(...P(o, 1, 2)); } return out;
}
// own[i] = the piece that holds cell i (0 = the standing work, less than 0 = not there). Sections do not end in the order of their numbers, so the state decides and not the number: both ends must be there. When one end stands and the other one flies or drifts, the panel goes with the one that moves. Between two pieces that both move there is none
export function carried(E, own, out = new Float32Array(E.length / 2)) { for (let q = 0; q < out.length; q++) { const a = own[E[q * 2]], b = own[E[q * 2 + 1]]; out[q] = a < 0 || b < 0 ? -1 : a === b || !b ? a : !a ? b : -1; } return out; }
export const order = (pos) => { const n = pos.length / TRI, x = (i) => pos[i * TRI] + pos[i * TRI + 3] + pos[i * TRI + 6]; return Array.from({ length: n }, (_, i) => i).sort((a, b) => x(a) - x(b)); };
export const grown = (t, done, i) => (done ? Math.max(0, Math.min(1, ((t - done) / DAY - DOCKED.first - i * DOCKED.each) / DOCKED.grow)) : 0);
