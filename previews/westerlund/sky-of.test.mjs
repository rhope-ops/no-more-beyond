// The sky of a hex, in the form that is drawn, against the map. The second calculation here uses metres, positions of game-hex.js and a walk along the light: not the code under test
import test from 'node:test';
import assert from 'node:assert/strict';
import { ahead, looksOf, skyAt, skyOf } from './sky-of.js';
import { R as RADIUS } from './game-sight.js';
import { WIDE, bodyOf, centre, content, fields, flat, grid, parse, plan, sun } from './game-hex.js';
import { share, starSystem } from './game-stars.js';
const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), sub = (a, b) => a.map((v, i) => v - b[i]), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))) / D, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} and ${b}`), az = (v) => Math.atan2(v[2], v[0]) / D, turnOf = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const world = (seed, n = 1) => { const systems = {}; for (let i = 0; i < n; i++) systems[`y${i + 1}`] = { ...starSystem(`${seed}.${i}`), pos: [Math.cos(i * 2.4) * i, (share(`${seed}/${i}`) - .5) * i, Math.sin(i * 2.4) * i] }; return { seed: `${seed}`, systems, places: {}, ships: {}, hexes: {}, n: 0 }; };
// 200 hexes: 10 of each of 20 seeds, with a ring hex, a hex near it and a moon hex when the seed has them
const pick = (w, s) => { const all = fields(w, 'y1').flatMap((f) => grid(w, f)).filter((k) => content(w, k).kind !== 'body'), some = (t, m) => { const l = all.filter(t); return Array.from({ length: Math.min(m, l.length) }, (_, i) => l[Math.floor(share(`${s}/${i}/${m}`) * l.length)]); }, band = (k) => { const B = bodyOf(w, k), d = Math.hypot(...flat(k)); return B.ring && d > B.ring[0] - 1.4 && d < B.ring[1] + 1.4; }, l = [...some((k) => content(w, k).kind === 'ring', 3), ...some((k) => band(k) && content(w, k).kind !== 'ring', 2), ...some((k) => content(w, k).kind === 'moon', 1)]; return [...l, ...some(() => true, 10 - l.length)]; };
const cases = Array.from({ length: 20 }, (_, i) => { const w = world(`sky${i}`); return pick(w, i).map((k) => [w, k]); }).flat();
const count = {}, hit = (k) => { count[k] = (count[k] || 0) + 1; }, TYPE = { gas: ['gas'], rock: ['dead', 'desert'], ice: ['ice'], sea: ['ocean'], lava: ['lava'] };

test('200 hexes: direction, size, phase, night, ring, moons and kind are those of the map', () => {
  assert.equal(cases.length, 200);
  for (const [w, k] of cases) {
    const s = skyOf(w, k), p = s.p, B = bodyOf(w, k), S = w.systems.y1, kind = content(w, k).kind, m = kind === 'moon', away = sun(B), out = away.map((v) => -v), P = plan(w, s.sight.body.id), r = RADIUS[B.class], at = p.world.at, eye = at.map((v) => -v), [hx, hz] = flat(k); hit(kind); hit(B.kind);
    assert.ok(TYPE[B.kind].includes(p.world.type), `${B.kind} ${p.world.type}`); assert.equal(p.world.R, r);
    // the body: the middle of the field, seen from the hex. The ship stands in the middle of its hex, 150 m over the sheet of a ring, else up to 6,000 km over or under the plane
    near(eye[0], hx * WIDE, m ? 4e6 : 1, 'x of the ship'); near(eye[2], hz * WIDE, m ? 4e6 : 1, 'z of the ship'); assert.ok(Math.abs(eye[1]) >= 100 && Math.abs(eye[1]) < 6.1e6, `height ${eye[1]} ${kind}`); const d = Math.hypot(hx * WIDE, hz * WIDE, eye[1]); near(turnOf(az(at), az([-hx, 0, -hz])), 0, m ? 2.4 : 1e-3, 'side of the body'); near(p.world.half, Math.asin(r / d) / D, p.world.half * (m ? .05 : .005) + 1e-3, 'half width of the body');
    // phase and night: a walk from the ship to the star
    const L = p.sunAt; near(len(L), 1, 1e-6, 'length'); { const up = Math.abs(Math.asin(L[1])) / D; assert.ok(up > 4.8 && up < 28, `the star stands ${up} degrees from the ring`); } let low = Infinity; for (let t = 0; t < 3 * d; t += d / 4000) low = Math.min(low, len(eye.map((v, i) => v + L[i] * t))); if (Math.abs(low - r) > r * .01) assert.equal(s.night, low < r, `night ${k}`); if (s.night) hit('night');
    // the ring: a band in the plane of the field, with the gap of the map in it
    assert.equal(!!p.ring, !!P.ring); if (P.ring) { const G = P.ring, R = p.ring, x = (h) => (h - G.in) / (G.out - G.in), h = Math.hypot(hx, hz); assert.deepEqual(R.n, [0, 1, 0]); near(R.r0 * r, G.in * WIDE, 10, 'inner edge'); near(R.r1 * r, G.out * WIDE, 10, 'outer edge'); if (G.gap) { const [q, wide, deep] = R.gaps.at(-2); near(q, x((G.gap[0] + G.gap[1]) / 2), 1e-6, 'gap'); near(wide * 2.1, x(G.gap[1]) - x(G.gap[0]), 1e-6, 'width of the gap'); assert.equal(deep, 1); hit('gap'); } assert.equal(R.inside, kind === 'ring' || h >= G.in && h <= G.out && !(G.gap && h > G.gap[0] && h < G.gap[1])); near(R.high, eye[1], 1, 'height'); if (kind === 'ring') near(Math.abs(R.high), 150, 1e-6, 'over the sheet'); hit(R.inside ? 'inside' : 'beside'); if (Math.min(Math.abs(h - G.in), Math.abs(h - G.out)) < 1) hit('edge'); }
    // moons: on their hexes, and never round the eye
    assert.equal(p.moons.length, P.moons.size); [...P.moons.keys()].forEach((q, i) => { const [x, z] = flat(q), o = p.moons[i]; near(o.at[0] + eye[0], x * WIDE, 1, 'moon x'); near(o.at[2] + eye[2], z * WIDE, 1, 'moon z'); assert.ok(len(o.at) > o.R * 1.05); assert.equal(o.here, q === k); });
    // the star against the other bodies: the angle in the plane of the orbits. The season turns all of them together
    for (const q of s.sight.others) near(ang(L, q.dir), ang(out, sub(sun(bodyOf(w, `${q.id}:0,0`)), away)), .8, 'star and body');
  }
  console.log(count); for (const k of ['ring', 'moon', 'inside', 'beside', 'edge', 'gap', 'night', 'gas', 'ice', 'rock', 'sea', 'lava']) assert.ok(count[k] > 0, `no case for ${k}`);
});
test('the season is a pure rotation, and it takes the star to where sight() has it', () => { for (const [w, k] of cases) { const s = skyOf(w, k), M = s.turn, [a, b, c] = M; near(dot(a, [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]), 1, 1e-5, 'determinant'); near(dot(a, b), 0, 1e-6, 'right angle'); near(dot(b, c), 0, 1e-6, 'right angle'); const v = sun(bodyOf(w, k)).map((x) => -x); near(ang(M.map((r) => dot(r, v)), s.p.sunAt), 0, .8, 'star'); } });
test('the turn for a view is a pure turn about y, with the body beside the middle', () => { for (const [w, k] of cases) { const s = skyOf(w, k), M = ahead(s, [13]), v = M.map((r) => dot(r, s.p.world.at)); assert.deepEqual(M[1], [0, 1, 0]); near(M[0][0] * M[2][2] - M[0][2] * M[2][0], 1, 1e-5, 'determinant'); near(Math.atan2(v[0], -v[2]) / D, Math.max(13, s.p.world.half * .7), .01, 'side'); } });
test('one background for each star system, and no two systems alike', () => {
  const w = world('many', 98), L = Object.keys(w.systems).map((y) => { const l = fields(w, y).map((f) => skyOf(w, grid(w, f)[0]).p.sky); for (const s of l) assert.deepEqual(s, l[0]); return l[0]; });
  // of 98 systems no two have the same style and the same colours. Two that are at most six apart in the list share neither
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const style = L[i].style === L[j].style, colour = L[i].colours.join() === L[j].colours.join(); assert.ok(!(style && colour), `${i} and ${j}`); if (i - j < 7) assert.ok(!style && !colour, `${i} and ${j} are near`); }
});
test('neighbour stars stand in their true direction', () => { const w = world('near', 5); for (const f of fields(w, 'y2')) { const k = grid(w, f)[0], s = skyOf(w, k), o = w.systems.y2.pos, out = sun(bodyOf(w, k)).map((v) => -v), T = s.turn.map((r) => dot(r, out)); assert.equal(s.near.length, 4); for (const q of s.near) near(ang(q.dir, T), ang(sub(w.systems[q.key].pos, o), out), .001, 'neighbour and star'); } });
test('plain data, the same each time, one look for a world in all its hexes, also in open space', () => { const w = world('sky3'); for (const [q, k] of [...cases.slice(0, 40), [w, 'y1.o:3,-1'], [w, 'y1.o:0,0']]) { const s = skyAt(q, k); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.deepEqual(skyAt(q, k), s); if (s.sight) assert.deepEqual(s.p.world.colours, looksOf(q, parse(k).y)[s.sight.body.id].colours); } assert.equal(skyAt(w, 'y1.o:3,-1').p.world, null); });
