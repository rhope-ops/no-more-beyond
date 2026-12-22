// Tests of traffic and of the way between deck and stores. Run: node --test previews/westerlund/port-traffic.test.mjs (no library, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { Port, TICK } from './port.js'; import { SHUTTLE } from './port-data.js'; import { spec, hours, all, shared } from './port-spec.mjs';
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

const LOOK = {
  'no ship with a berth waits long for free space': [20, (p, w) => { for (const q of p.here) { const n = w[q.name] = q.berth && q.move.still && ['cross', 'approach', 'release', 'back'].includes(q.state) ? (w[q.name] || 0) + 1 : 0; assert.ok(n < 480, `${q.name} ${q.state} waits ${n} s`); } }],
  'one shuttle in a hangar, and shuttles keep apart': [4, (p) => { for (const a of p.shuttles) for (const b of p.shuttles) if (a.id < b.id) { assert.notEqual(a.pad, b.pad); assert.ok(far(a.move.p, b.move.p) > SHUTTLE.room * .7, `${far(a.move.p, b.move.p)} m at t ${p.t}`); } }],
  'no store holds more than it can': [20, (p) => { for (const g in p.stock) assert.ok(p.stock[g] <= p.cap + 1e-6, `${g} ${p.stock[g]} of ${p.cap}`); }],
  'every ship of the port comes sooner or later': [1e9, () => {}, (p) => assert.equal(p.roster.filter((q) => !q.trips).length, 0)],
};
const failed = shared(LOOK); for (const name in LOOK) test(name, () => { if (failed()[name]) throw failed()[name]; });
test('the iris is open when a shuttle goes through and closed when it rests', () => all((z, f, s) => { const p = new Port(spec(z, f), s); let through = 0, shut = 0; hours(p, 1, () => { for (const b of p.berths) { const g = b.guest; if (g && far(g.move.p, p.pad(b)) > 2 && far(g.move.p, p.pad(b)) < SHUTTLE.door) { through++; assert.ok(b.door > .95, `door ${b.door} at size ${z}`); } if (!g || (g.state === 'rest' && g.wait < 4)) shut += b.door === 0; } }); assert.ok(through > 50 && shut > 50); }));
test('loads between deck and stores go one way at a time and never touch', () => { let n = 0; for (const open of [false, true]) all((z, f, s) => { const p = new Port({ ...spec(z, f), open }, s), { l, s: h } = p.size.box, at = (b, x) => { const P = b.path(x.slot), L = P.slice(1).map((q, i) => far(q, P[i])); let d = Math.min(1, x.way === 'in' ? x.t / x.T : 1 - x.t / x.T) * L.reduce((a, q) => a + q, 0), i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; return P[i].map((v, k) => v + (P[i + 1][k] - v) * d / L[i]); };
  hours(p, .5, (i) => { if (i % 5) return; for (const b of p.berths) { assert.ok(new Set(b.hauls.map((x) => x.way)).size < 2); for (const x of b.hauls) for (const y of b.hauls) if (x !== y && x.slot.at[2] === y.slot.at[2] && !open) { const [q, r] = [at(b, x), at(b, y)]; if (q[1] > h * 1.1 && r[1] > h * 1.1) { n++; assert.ok(Math.abs(q[0] - r[0]) > l * .95, `size ${z} ${Math.abs(q[0] - r[0])} of ${l}`); } } } }); }); assert.ok(n > 100); });
