// Tests of traffic and of the way between deck and stores. Run: node --test previews/westerlund/port-traffic.test.mjs (no library, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { SHUTTLE } from './port-data.js';
import { shared } from './port-spec.mjs';
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

const LOOK = {
  'a sold load does not wait long on the deck': [20, (p, w) => { const t = w.t ??= new Map(); for (const b of p.berths) for (const q of b.slots) { const n = q.load?.way === 'in' ? (t.get(q)?.load === q.load ? t.get(q).n + 1 : 1) : 0; t.set(q, { load: q.load, n }); assert.ok(n < 110, `${n} s at berth ${b.id + 1}`); } }],
  'no ship with a berth waits long for free space': [20, (p, w) => { for (const q of p.here) { const n = w[q.name] = q.berth && q.move.still && ['cross', 'approach', 'release', 'back'].includes(q.state) ? (w[q.name] || 0) + 1 : 0; assert.ok(n < 480, `${q.name} ${q.state} waits ${n} s`); } }],
  'one shuttle in a hangar, and shuttles keep apart': [4, (p) => { for (const a of p.shuttles) for (const b of p.shuttles) if (a.id < b.id) { assert.notEqual(a.pad, b.pad); assert.ok(far(a.move.p, b.move.p) > SHUTTLE.room * .7, `${far(a.move.p, b.move.p)} m at t ${p.t}`); } }],
  'no store holds more than it can': [20, (p) => { for (const g in p.stock) assert.ok(p.stock[g] <= p.cap + 1e-6, `${g} ${p.stock[g]} of ${p.cap}`); }],
  'every ship of the port comes sooner or later': [1e9, () => {}, (p) => assert.equal(p.roster.filter((q) => !q.trips).length, 0)],
};
const failed = shared(LOOK); for (const name in LOOK) test(name, () => { if (failed()[name]) throw failed()[name]; });
