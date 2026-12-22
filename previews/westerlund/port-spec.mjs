// Shared by the port tests: made-up ships, berths and stations, and a clock
import { Port, TICK } from './port.js';
export const ship = (len, wide, cls, fleet) => ({ id: fleet + cls, fleet, cls, len, wide, hatches: [0, 1, 2, 3, 4].map((i) => ({ a: 10 + i * len * .1, u: wide * .3 })) });
export const models = ['spc', 'exu', 'jsn'].flatMap((f) => [ship(165, 36, 0, f), ship(520, 120, 1, f), ship(1500, 290, 2, f), { ...ship(160, 40, 0, f), id: f + 'dig', mines: true }]);
export const N = [0, 2, 4, 6], R = [0, 150, 300, 900], X = [0, 150, 430, 1300], C = [0, 60, 150, 400];
export const spec = (size, fleet = 'spc') => ({ size, fleet, front: X[size], models, berths: Array.from({ length: N[size] }, (_, i) => { const a = i / N[size] * Math.PI * 2, u = [0, Math.cos(a), Math.sin(a)]; return { p: [X[size], u[1] * R[size], u[2] * R[size]], up: u, r: 20, clear: C[size] }; }) });
export const hours = (p, h, each) => { for (let i = 0; i < h * 3600 / TICK; i++) { p.step(); each?.(i); } return p; };
export const all = (f) => { for (const size of [1, 2, 3]) for (const seed of [1, 2, 3]) f(size, ['spc', 'exu', 'jsn'][seed % 3], seed); };
export const apart = (a, b) => { const dx = Math.max(0, Math.abs(a.move.p[0] - b.move.p[0]) - (a.model.len + b.model.len) / 2); return Math.hypot(dx, a.move.p[1] - b.move.p[1], a.move.p[2] - b.move.p[2]) - a.model.wide - b.model.wide; };
// one run of every port for many checks: { name: [every n ticks, look(port, notes), at the end(port, notes)] }. Gives a function that runs once and returns the first failure of each check
export const shared = (looks, h = 2) => { let out; return () => { if (out) return out; out = {}; all((z, f, s) => { const p = new Port(spec(z, f), s), L = Object.entries(looks).map(([name, [n, look, end]]) => ({ name, n, look, end, notes: {} })), go = (l, fn) => { if (!fn || out[l.name]) return; try { fn(p, l.notes); } catch (e) { e.message = `size ${z} seed ${s}: ${e.message}`; out[l.name] = e; } }; hours(p, h, (i) => { for (const l of L) if (i % l.n === 0) go(l, l.look); }); for (const l of L) go(l, l.end); }); return out; }; };
