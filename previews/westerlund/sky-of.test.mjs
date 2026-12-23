// The sky of a hex against the map. The second calculation here uses metres, positions of game-hex.js, angles in the plane of the orbits and a walk along the light: not the code under test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BESIDE, HIGH, MOON, SEASON, STAR, ball, lookOf, skyOf } from './sky-of.js';
import { EDGE, WIDE, bodyOf, centre, content, fields, flat, grid, moonsOf, parse, sun } from './game-hex.js';
import { GROUND, share, starSystem } from './game-stars.js';
const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), sub = (a, b) => a.map((v, i) => v - b[i]), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))) / D, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} and ${b}`), az = (v) => Math.atan2(v[2], v[0]) / D, turnOf = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const world = (seed, n = 1) => { const systems = {}; for (let i = 0; i < n; i++) systems[`y${i + 1}`] = { ...starSystem(`${seed}.${i}`), pos: [Math.cos(i * 2.4) * i, (share(`${seed}/${i}`) - .5) * i, Math.sin(i * 2.4) * i] }; return { seed: `${seed}`, systems, places: {}, ships: {}, hexes: {}, n: 0 }; };
// 200 hexes: 10 of each of 20 seeds, with a ring hex, a hex near it and a moon hex when the seed has them
const pick = (w, s) => { const all = fields(w, 'y1').flatMap((f) => grid(w, f)).filter((k) => content(w, k).kind !== 'body'), some = (t, m) => { const l = all.filter(t); return Array.from({ length: Math.min(m, l.length) }, (_, i) => l[Math.floor(share(`${s}/${i}/${m}`) * l.length)]); }, band = (k) => { const B = bodyOf(w, k), d = Math.hypot(...flat(k)); return B.ring && d > B.ring[0] - 1.4 && d < B.ring[1] + 1.4; }, l = [...some((k) => content(w, k).kind === 'ring', 3), ...some((k) => band(k) && content(w, k).kind !== 'ring', 2), ...some((k) => content(w, k).kind === 'moon', 1)]; return [...l, ...some(() => true, 10 - l.length)]; };
const cases = Array.from({ length: 20 }, (_, i) => { const w = world(`sky${i}`); return pick(w, i).map((k) => [w, k]); }).flat();
const count = {}, hit = (k) => { count[k] = (count[k] || 0) + 1; };

test('200 hexes: direction, size, phase, night, ring and kind are those of the map', () => {
  assert.equal(cases.length, 200);
  for (const [w, k] of cases) {
    const s = skyOf(w, k), B = bodyOf(w, k), S = w.systems.y1, away = sun(B), here = centre(w, k), kind = content(w, k).kind, m = kind === 'moon', R = (GROUND[B.class] + .35) * WIDE; hit(kind); hit(B.kind);
    assert.equal(s.kind, kind); assert.equal(s.body.kind, B.kind); assert.ok({ gas: ['gas'], rock: ['dead', 'desert'], ice: ['ice'], sea: ['ocean'], lava: ['lava'] }[B.kind].includes(s.body.type), `${B.kind} ${s.body.type}`);
    // the star: same side of the map as on the map, and up or down by the season
    near(turnOf(az(s.star.dir), az(away.map((v) => -v))), 0, 1e-3, 'side of the star'); const up = Math.asin(s.star.dir[1]) / D; assert.ok(Math.abs(up) >= SEASON[0] - .01 && Math.abs(up) <= SEASON[1] + .01, `season ${up}`);
    const [T, L] = STAR[S.star]; near(s.star.half, Math.asin(6.957e8 * Math.sqrt(L) * (5772 / T) ** 2 / len(away)) / D, s.star.half * .01, 'width of the star');
    // the body: from the hex to the middle of the field
    const h = s.height * WIDE, flatTo = sub(away, here), d = Math.hypot(flatTo[0], flatTo[2], h); if (!m) { near(turnOf(az(s.body.dir), az(flatTo)), 0, 1e-3, 'side of the body'); near(s.body.dir[1], -h / d, 1e-5, 'height of the body'); near(s.body.half, Math.asin(R / d) / D, 1e-3, 'width of the body'); } else assert.ok(ang(s.body.dir, flatTo) < Math.asin(BESIDE * WIDE / d) / D + .01);
    if (kind === 'ring' || m) assert.equal(s.height, 0); else assert.ok(Math.abs(s.height) >= HIGH[0] && Math.abs(s.height) <= HIGH[1]);
    // phase, night and the shadow of the ring: walk from the eye to the star
    const e = up * D, a = az(away.map((v) => -v)) * D, light = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], eye = m ? s.eye : [...flat(k)].toSpliced(1, 0, s.height), r0 = R / WIDE; near(s.body.phase, ang(light, eye), .01, 'phase');
    let low = Infinity, cross = 0; for (let t = 0; t < 90; t += .01) low = Math.min(low, len(eye.map((v, i) => v + light[i] * t))); for (let t = 0, y = eye[1]; t < 90 && y; t += .002) if ((eye[1] + light[1] * t) * y <= 0) { cross = Math.hypot(eye[0] + light[0] * t, eye[2] + light[2] * t); break; }
    if (Math.abs(low - r0) > .02) assert.equal(s.night, low < r0, `night ${k}`); if (s.night) hit('night');
    assert.equal(!!s.ring, !!B.ring); if (B.ring) { const q = Math.hypot(eye[0], eye[2]), [i, o] = [B.ring[0] - .5, B.ring[1] + .5]; near(s.p.ring.r0 * r0, i, 1e-6, 'inner edge'); near(s.p.ring.r1 * r0, o, 1e-6, 'outer edge'); assert.deepEqual(s.p.ring.n, [0, 1, 0]); if (!m) assert.equal(s.ring.where, kind === 'ring' ? 'in' : q < i || q > o ? 'beside' : s.height > 0 ? 'over' : 'under'); if (Math.min(Math.abs(cross - i), Math.abs(cross - o)) > .02) assert.equal(s.ring.shade, cross > i && cross < o, `shade ${k}`); hit(s.ring.where); if (s.ring.shade) hit('shade'); if (s.ring.edge) hit('edge'); }
    // moons: on their hexes, never round the eye
    assert.deepEqual(s.moons.map((q) => q.hex), moonsOf(w, s.body.key)); for (const q of s.moons) { const [x, z] = flat(q.hex); near(len(sub(q.at, sub([x, 0, z], eye))), 0, 1e-5, 'moon'); assert.ok(q.dist > q.R * 1.5 && q.R >= MOON[0] - 1e-6 && q.R <= MOON[1]); assert.equal(q.here, q.hex === k); }
    // other bodies: the angle to the star in the plane of the orbits, in metres. One direction of the star for the whole field: the error stays small
    const out = away.map((v) => -v); assert.ok(ang(out, here.map((v) => -v)) < .7, 'parallel light'); assert.equal(s.far.length, Object.keys(S.bodies).length - 1); for (const q of s.far) near(ang(s.star.dir, q.dir), ang(out, sub(sun(bodyOf(w, `${q.key}:0,0`)), here)), .001, 'star and body');
    for (const v of [s.star.dir, s.body.dir, ...s.far.map((q) => q.dir), ...s.moons.map((q) => q.dir)]) near(len(v), 1, 1e-5, 'length');
  }
  console.log(count); for (const k of ['ring', 'moon', 'over', 'under', 'beside', 'edge', 'shade', 'night', 'gas', 'ice', 'rock', 'sea', 'lava']) assert.ok(count[k] > 0, `no case for ${k}`);
});
test('the season is a pure rotation: no mirror', () => { for (const [w, k] of cases) { const M = skyOf(w, k).turn, [a, b, c] = M; near(dot(a, [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]), 1, 1e-5, 'determinant'); near(dot(a, b), 0, 1e-6, 'right angle'); near(dot(b, c), 0, 1e-6, 'right angle'); near(dot(a, c), 0, 1e-6, 'right angle'); } });
test('one background for each star system, and no two systems alike', () => {
  const w = world('many', 24), sky = {}; for (const y in w.systems) { const l = fields(w, y).map((f) => skyOf(w, grid(w, f)[0])); for (const s of l) assert.deepEqual(s.p.sky, l[0].p.sky); sky[y] = [l[0].p.sky, w.systems[y].star]; }
  const L = Object.values(sky); for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const [a, p] = L[i], [b, q] = L[j], n = (a.style !== b.style) + (a.colours.join() !== b.colours.join()) + (p !== q) + (ang(a.axis, b.axis) > 25 && ang(a.axis, b.axis) < 155); assert.ok(n >= 2, `${i} and ${j}: ${n}`); assert.ok(a.style !== b.style || a.colours.join() !== b.colours.join()); }
});
test('neighbour stars stand in their true direction', () => { const w = world('near', 5); for (const f of fields(w, 'y2')) { const s = skyOf(w, grid(w, f)[0]), o = w.systems.y2.pos, k = grid(w, f)[0], out = sun(bodyOf(w, k)).map((v) => -v); assert.equal(s.near.length, 4); for (const q of s.near) near(ang(q.dir, s.star.dir), ang(sub(w.systems[q.key].pos, o), out), .001, 'neighbour and star'); } });
test('plain data, the same each time, also in open space', () => { const w = world('sky3'); for (const [q, k] of [...cases.slice(0, 40), [w, 'y1.o:3,-1'], [w, 'y1.o:0,0']]) { const s = skyOf(q, k); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.deepEqual(skyOf(q, k), s); } const o = skyOf(w, 'y1.o:3,-1'); assert.equal(o.body, null); assert.equal(o.far.length, Object.keys(w.systems.y1.bodies).length); });
test('the body of the sky is as large as the one the map draws', () => { const t = readFileSync(new URL('./game-look.js', import.meta.url), 'utf8'); assert.match(t, /U \* \(GROUND\[B\.class\] \+ \.35\)/); assert.equal(ball({ class: 6 }), GROUND[6] + .35); assert.ok(parse('y1.b1:0,0') && EDGE && lookOf); });
