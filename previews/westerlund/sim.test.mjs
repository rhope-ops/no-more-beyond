// Tests of the damage simulation. Run: node --test previews/westerlund/sim.test.mjs (no library, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, STEP, WEAPONS, lattice } from './sim.js';
const block = (x0, x1, w, s) => { const at = [], id = new Map(); for (let x = x0; x < x1; x += s) for (let y = -w; y <= w; y += s) for (let z = -w; z <= w; z += s) { id.set(`${x},${y},${z}`, at.length); at.push([x, y, z]); } const near = at.map(([x, y, z]) => { const l = []; for (const a of [-s, 0, s]) for (const b of [-s, 0, s]) for (const c of [-s, 0, s]) { const q = id.get(`${x + a},${y + b},${z + c}`); if (q != null && (a || b || c)) l.push(q); } return l; }); return { cells: at, near, s }; };
const cell = (u, p) => u.cells.map((c, i) => [Math.hypot(...c.map((x, k) => x - p[k])), i]).sort((a, b) => a[0] - b[0])[0][1];
// a hauler: drive block, spine, cabin. hold: how the sections are fixed
const ship = (hold = 'weak', k = 1) => { const a = block(-60 * k, 60 * k, 10 * k, 5 * k), b = block(65 * k, 130 * k, 10 * k, 5 * k), c = block(-130 * k, -65 * k, 10 * k, 5 * k); return { fleet: 'spc', station: false, len: 260 * k, units: [
  { ...a, name: 'Main hull', kind: 'root', parent: null, at: [0, 0, 0], r: 10 * k, mods: [{ kind: 'tank', name: 'Tank', cell: cell(a, [20 * k, 0, 0]), r: 6 }], crew: true },
  { ...b, name: 'Cabin', kind: 'section', hold, parent: 0, at: [62 * k, 0, 0], r: 10 * k, mods: [{ kind: 'bridge', name: 'Bridge', cell: cell(b, [110 * k, 0, 0]) }], crew: true },
  { ...c, name: 'Drive block', kind: 'section', hold, parent: 0, at: [-62 * k, 0, 0], r: 10 * k, mods: [{ kind: 'reactor', name: 'Reactor', cell: cell(c, [-100 * k, 0, 0]), r: 8 }], crew: false }] }; };
const run = (s, max = 100) => { let i = 0; for (; i < max / STEP && (s.busy || s.quiet < 3); i++) s.step(); return i * STEP; };
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

test('a missile at a weak junction is a chance, not a sure cut', () => { const cut = many(200, (i) => { const s = new Sim(ship(), i), j = s.joints[0]; s.cut(j, 'missile', [0, 0, -1]); return !j.ok; }).filter(Boolean).length; assert.ok(cut > 20 && cut < 170, `cut ${cut} of 200`); });
test('one railgun or missile hit never breaks the frame of a warship', () => { for (const w of ['rail', 'missile']) many(150, (i) => { const s = new Sim(ship('frame', 2), i); s.hit(s.joints[0].u.at, w, [0, 0, -1]); assert.ok(s.joints[0].ok, `${w} seed ${i}`); }); });
test('chained explosions: the number is random, some fights have many, and all of them end', () => { const n = many(80, (i) => { const s = new Sim(ship('weak', 2), i); s.hit([10, 0, 20], 'torpedo'); assert.ok(run(s) < 99, `seed ${i} does not end`); return s.bangs; }); assert.ok(new Set(n).size >= 5 && Math.max(...n) >= 5, `${Math.min(...n)}..${Math.max(...n)}`); });
test('salvage differs between fights', () => { const seen = new Set(); many(80, (i) => { const s = new Sim(ship(), i); s.hit(s.aim(s.joints[0], 'missile'), 'missile'); run(s); for (const x of s.salvage().list) seen.add(x.state); }); assert.ok(seen.size >= 3, [...seen].join()); });
test('cutting the junctions gives better salvage than shooting the hull', () => { const V = { good: 1, part: .5, spin: .4, hot: .3, scrap: .1 }, mean = (cut) => many(60, (i) => { const s = new Sim(ship(), i); for (let n = 0; n < 2; n++) { const j = s.joints.find((x) => x.ok); if (cut && j) s.cut(j, 'missile', [0, 0, -1]); else { const u = s.units[n], c = u.cells[Math.floor(s.r() * u.n)]; s.hit(c, 'missile', [0, 0, -1]); } for (let k = 0; k < 40; k++) s.step(); } run(s); return s.salvage().list.reduce((a, x) => a + x.share * V[x.state], 0); }).reduce((a, b) => a + b, 0) / 60; const a = mean(true), b = mean(false); assert.ok(a > b * 1.15, `cut ${a.toFixed(2)} hull ${b.toFixed(2)}`); });
test('a fight has only finite numbers, and every cell belongs to at most one chunk', () => many(60, (i) => { const s = new Sim(ship(), i); s.hit([30, 0, 0], 'torpedo'); s.hit([-40, 5, 0], 'missile'); run(s); for (const b of s.bodies) assert.ok([...b.p, ...b.q, ...b.v, ...b.o].every(Number.isFinite)); for (const u of s.units) { const n = new Map(); for (const c of s.chunks) if (c.u === u) for (const q of c.cells) { n.set(q, (n.get(q) || 0) + 1); assert.equal(u.own[q], c.id); } assert.ok([...n.values()].every((v) => v === 1)); } }));
test('the push between two parts adds no momentum', () => many(40, (i) => { const s = new Sim(ship(), i); s.hits = 1; for (const j of s.joints) j.ok = false; s.split([0, 0, 0], WEAPONS.missile); const p = [0, 1, 2].map((k) => s.bodies.reduce((a, b) => a + (b.chunks.size ? b.v[k] * b.m : 0), 0)), size = s.bodies.reduce((a, b) => a + (b.chunks.size ? Math.hypot(...b.v) * b.m : 0), 0); assert.ok(size > 0 && Math.hypot(...p) < size * 1e-6); }));
test('the same seed gives the same fight', () => { const go = (steps) => { const s = new Sim(ship(), 9); s.hit([30, 0, 0], 'torpedo'); let n = 0; while (n < 900) for (let k = 0; k < steps && n < 900; k++, n++) s.step(); return JSON.stringify([s.log, s.bodies.map((b) => b.p)]); }; assert.equal(go(1), go(7)); });
test('jettison and abandon ship work without a hit', () => { const S = ship(); S.units.push({ ...block(-10, 10, 5, 5), name: 'Containers', kind: 'loose', hold: 'loose', parent: 0, at: [0, 0, 20], r: 5, mods: [], cans: 6 }); let out = 0; many(30, (i) => { const s = new Sim(structuredClone(S), i); if (s.jettison() && !s.joints[2].ok) out++; assert.ok(s.abandon()); run(s); assert.equal(s.crew, 'gone'); assert.ok(s.pods.length > 0); }); assert.ok(out > 20, `${out} of 30`); });
test('hull cells cover every triangle and hang together', () => { const pos = []; for (let x = 0; x < 100; x += 2) pos.push(x, 0, 0, x + 2, 0, 0, x, 2, 0); pos.push(300, 0, 0, 302, 0, 0, 300, 2, 0); const l = lattice(Float32Array.from(pos), 8); assert.equal(l.of.length, 51); const seen = new Set([0]), q = [0]; for (const i of q) for (const j of l.near[i]) if (!seen.has(j)) { seen.add(j); q.push(j); } assert.equal(seen.size, l.at.length); });
test('pre-snap joint-strain telemetry fires without changing s.fx and drainTelemetry clears it', () => {
  let sawStrain = false;
  for (let seed = 1; seed <= 20 && !sawStrain; seed++) {
    const s = new Sim(ship('frame', 2), seed);
    const j = s.joints[0];
    j.stress = j.hold * 0.35;
    s.hit(j.u.at, 'rail', [0, 0, -1]);
    const fxKinds = new Set(s.fx.map((e) => e.kind));
    assert.ok(!fxKinds.has('joint-strain') && !fxKinds.has('vent-plume'));
    const tel = s.drainTelemetry();
    assert.equal(s.telemetry.length, 0);
    const ev = tel.find((e) => e.kind === 'joint-strain');
    if (ev) {
      assert.ok(ev.ratio > 0.3 && Number.isFinite(ev.ratio));
      assert.ok(ev.p.every(Number.isFinite) && ev.axis.every(Number.isFinite));
      assert.equal(typeof ev.unitId, 'number');
      assert.equal(typeof ev.parentId, 'number');
      sawStrain = true;
    }
  }
  assert.ok(sawStrain, 'expected at least one pre-snap joint-strain telemetry event');
});
test('vent-plume telemetry fires on hull split, activePlumes pressure decays to 0, and buffer stays bounded', () => {
  const s = new Sim(ship('weak', 1), 11);
  s.hits = 1;
  for (const j of s.joints) j.ok = false;
  s.split([0, 0, 0], WEAPONS.missile);
  const tel = s.drainTelemetry();
  const vents = tel.filter((e) => e.kind === 'vent-plume' && e.source === 'hull-split');
  assert.ok(vents.length > 0, 'expected hull-split vent-plume events');
  for (const ev of vents) {
    assert.ok(ev.p.every(Number.isFinite) && ev.dir.every(Number.isFinite));
    assert.ok(ev.dur > 0 && ev.pressure === 1);
  }
  const p0 = s.activePlumes();
  assert.ok(p0.length > 0);
  const startPress = p0[0].pressure;
  for (let i = 0; i < 30; i++) s.step();
  const p1 = s.activePlumes().find((x) => x.bodyId === p0[0].bodyId);
  if (p1) assert.ok(p1.pressure < startPress, `${p1.pressure} < ${startPress}`);
  for (let i = 0; i < 240; i++) s.step();
  assert.equal(s.activePlumes().length, 0);
  for (let i = 0; i < 400; i++) s.emitTelemetry({ kind: 'joint-strain', t: s.t, i });
  assert.equal(s.telemetry.length, s.maxTelemetry);
  assert.equal(s.telemetry[0].i, 400 - s.maxTelemetry);
});

