// What a plan does not hold and a building site still shows: the far lattices of a yard (flat panels, "lace" in works-form.js) and the ships in its docks. Pure: no three.js.
//   holders(C, pos)        for each panel the cell that carries it. The panel then flies, stands and breaks with that cell
//   order(pos)             the triangles of a ship from its stern to its bow, so that it can grow in its dock
//   grown(t, done, i)      how much of ship i is there at the time t (s). done: when the yard was complete for the first time
import { DAY } from './build.js';
const PANEL = 18, TRI = 9;                                       // numbers of one panel (two triangles) and of one triangle
export const DOCKED = { first: .5, each: .75, grow: 4 };         // sample, days: the first keel after the yard is complete, from keel to keel, from the keel to the ship that you see in the finished yard
// A panel joins two places. The section that comes later brings it, so no panel hangs in free space before both of its ends are there
export function holders(C, pos) {
  const near = (x, y, z) => { let b = Infinity, k = 0; C.cells.forEach((c, i) => { const d = Math.hypot(c.at[0] - x, c.at[1] - y, c.at[2] - z) - (c.s || 0) / 2; if (d < b) { b = d; k = i; } }); return k; }, out = new Int32Array(pos.length / PANEL), P = (o, i, j) => [0, 1, 2].map((e) => (pos[o + i * 3 + e] + pos[o + j * 3 + e]) / 2);
  for (let q = 0; q < out.length; q++) { const o = q * PANEL, a = near(...P(o, 0, 5)), b = near(...P(o, 1, 2)); out[q] = C.cells[b].sec > C.cells[a].sec ? b : a; } return out;
}
export const order = (pos) => { const n = pos.length / TRI, x = (i) => pos[i * TRI] + pos[i * TRI + 3] + pos[i * TRI + 6]; return Array.from({ length: n }, (_, i) => i).sort((a, b) => x(a) - x(b)); };
export const grown = (t, done, i) => (done ? Math.max(0, Math.min(1, ((t - done) / DAY - DOCKED.first - i * DOCKED.each) / DOCKED.grow)) : 0);
