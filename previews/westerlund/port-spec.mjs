// Shared by the port tests: made-up ships, berths and stations, and a clock
import { Port, TICK, column } from './port.js'; import { SIZES, WORK } from './port-data.js';
export const ship = (len, wide, cls, fleet) => ({ id: fleet + cls, fleet, cls, len, wide });
// one kind of ship has doors, the other kind has stacks of containers outside
const fit = (m, size, i) => {
  const S = SIZES[size], rack = i % 2 === 1, dim = [Math.min(S.box.l, [12, 22, 40][m.cls]), Math.min(S.box.s, [2.6, 5, 9][m.cls])], n = 1 + i % S.deck.cols, step = Math.max(dim[0] * 1.17, rack ? S.box.l * 1.08 : 0), first = m.len * [.25, .5, .7][i % 3];
  const cols = Array.from({ length: n }, (_, c) => first + c * step).filter((a, c) => !c || a < m.len - dim[0]).map((a) => ({ a, spots: rack ? [1, 0].flatMap((y) => [-1, 0].map((z, cell) => ({ a, z: z * dim[1], u: m.wide * .3 + y * dim[1], tint: [1, 0, 0], cell }))) : [{ a, z: 0, u: m.wide * .3, cell: 0 }] })), middle = cols.reduce((t, c, k) => t + c.a + S.tube - column(S, k), 0) / cols.length;
  return { ...m, kind: rack ? 'rack' : 'door', dim, cols, ties: [], crew: { a: m.len * .2, u: m.wide * .4 }, shift: Math.max(0, middle), reach: 0 };
};
export const models = Object.keys(WORK).flatMap((f) => [ship(165, 36, 0, f), ship(520, 120, 1, f), ship(1500, 290, 2, f), { ...ship(160, 40, 0, f), id: f + 'dig', mines: true }]);
export const N = [0, 2, 4, 6], R = [0, 150, 300, 900], X = [0, 150, 430, 1300], C = [0, 60, 150, 400];
export const spec = (size, fleet = 'spc') => ({ size, fleet, front: X[size], models: models.map((m, i) => fit(m, size, i + size)), berths: Array.from({ length: N[size] }, (_, i) => { const a = i / N[size] * Math.PI * 2, u = [0, Math.cos(a), Math.sin(a)]; return { p: [X[size], u[1] * R[size], u[2] * R[size]], up: u, r: 20, clear: C[size] }; }) });
export const hours = (p, h, each) => { for (let i = 0; i < h * 3600 / TICK; i++) { p.step(); each?.(i); } return p; };
// PORT_SIZE=1, 2 or 3 in the environment: only the ports of that size, for a quick look
// sizes: a test file can take only some of them, so that no file runs long
export const all = (f, sizes = [1, 2, 3]) => { for (const size of globalThis.process?.env.PORT_SIZE ? sizes.filter((n) => n === +process.env.PORT_SIZE) : sizes) for (const seed of [1, 2, 3]) f(size, Object.keys(WORK)[(size * 3 + seed) % 6], seed); };
export const apart = (a, b) => { const dx = Math.max(0, Math.abs(a.move.p[0] - b.move.p[0]) - (a.model.len + b.model.len) / 2); return Math.hypot(dx, a.move.p[1] - b.move.p[1], a.move.p[2] - b.move.p[2]) - a.model.wide - b.model.wide; };
// one run of every port for many checks: { name: [every n ticks, look(port, notes), at the end(port, notes)] }. Gives a function that runs once and returns the first failure of each check
export const shared = (looks, h = 2, sizes) => { let out; return () => { if (out) return out; out = {}; all((z, f, s) => { const p = new Port({ ...spec(z, f), open: s % 2 === 0 }, s), L = Object.entries(looks).map(([name, [n, look, end]]) => ({ name, n, look, end, notes: {} })), go = (l, fn) => { if (!fn || out[l.name]) return; try { fn(p, l.notes); } catch (e) { e.message = `size ${z} seed ${s}: ${e.message}`; out[l.name] = e; } }; hours(p, h, (i) => { for (const l of L) if (i % l.n === 0) go(l, l.look); }); for (const l of L) go(l, l.end); }, sizes); return out; }; };
