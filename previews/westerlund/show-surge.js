// Heavy energy weapons that their ships can hardly hold. Work order: docs/tasks/westerlund-energy.md
// Each film has the same four beats (fx-surge.js): strain, held breath, release, after. Each one has one mark of its own.
import { probe, calm, throttle } from './show-strike-kit.js';
import { beats } from './fx-surge.js';
import { Duel, V, ease, mix, sat, rnd, quiet, ballAt } from './show-surge-kit.js';
import { Tendrils } from './show-mines-kit.js';

const A = V(), B = V(), C = V(), D = V(), P = V(), X = V(1, 0, 0), ONE = [1, .97, .93], NOW = {}, SIDE = V(), UP = V(), RING = [0, 210, 0, 1e5];
// the parts that all six films share. o.at: second of the strain. o.shot: options of fx-surge.js. o.aim: rest place on the target, o.cams: [[from second, (k, w) => camera]]
async function duel(ctx, o) {
  const f = new Duel(ctx, { still: 6, ...o.film }), { fx, sg } = f, g = await f.ship(...o.gun, { set: quiet }), a = await f.ship(...o.prey, { ...o.place, set: quiet }), m = f.gun(g, ...(o.kinds || ['beam', 'spine'])), S = { strain: 3.4, hold: .26, burn: 1.9, fade: 4, ball: 0, seed: 1, ...o.shot }, r = S.r ?? m.r, FIRE = o.at + S.strain + S.hold, HIT = FIRE + (S.late ?? .06), DIE = HIT + (S.wait ?? .35) + (S.grow ?? .8) + (S.eat ?? .5);
  g.G.updateMatrixWorld(true); a.G.updateMatrixWorld(true); const home = g.G.position.clone(), rest = m.p.clone().applyMatrix4(g.G.matrixWorld.clone().invert()), inv = a.G.matrixWorld.clone().invert(), aim = a.G.localToWorld(V(...o.aim)), way = aim.clone().sub(m.p).normalize(), h = probe(a, m.p.clone().applyMatrix4(inv), way.clone().transformDirection(inv)); if (!h) throw new Error('the beam misses');
  const hit = a.G.localToWorld(h.p.clone()), hn = h.n.clone().transformDirection(a.G.matrixWorld), skin = f.skin(g, rest.x - (o.back ?? r * 22), rest.x - r * .4, o.places ?? 46), torn = f.skin(a, h.p.x - (o.wide ?? r * 14), h.p.x + (o.wide ?? r * 14), 30); S.skin = skin; S.r = r; S.ballAt = hit.clone().addScaledVector(way, (S.ball || 0) * .55); const hole = S.ball ? a.G.worldToLocal(S.ballAt.clone()) : null; const eye = { f, fx, sg, g, a, m, hit, hn, way, S, r, FIRE, HIT, DIE, rest, skin, torn, home, h }, len = [g.box.min.x, g.box.max.x];
  const c = S.c, gl = { a: V(), b: V(), at: V(), c, soft: r * (o.soft ?? 4), spot: rest, melt: r * 2.8, reach: o.back ?? r * 22 }, tl = { ...gl, a: gl.a, b: gl.b, at: V(), spot: h.p, melt: r * 3, reach: o.wide ?? r * 14, glow: r * 6 };
  // the hull goes where the ball of light was. The size of the hole is the size of the ball
  const eat = S.ball ? 5 : 0; for (let i = 0; i < eat; i++) f.on(HIT + (S.wait ?? .35) + (S.grow ?? .8) * (i + 1) / eat + .02, () => { const R = ballAt(HIT + (S.wait ?? .35) + (S.grow ?? .8) * (i + 1) / eat - HIT, S) * .97; a.G.worldToLocal(A.copy(S.ballAt)); a.bite([A.x, A.y, A.z], R); });
  await o.crowd?.(eye); o.events?.(eye); for (const q of [g, a]) { const was = q.tick; q.tick = (d) => { was?.(d); if (f.w < HIT || q === g) calm(q.sim, 1); }; }
  f.shot = (t, w) => {
    const s = w - o.at, u = w - FIRE, push = u > 0 ? (o.push ?? 26) * (1 - Math.exp(-u * .8)) : 0, shiver = s > 0 && u < S.burn ? (u < 0 ? .5 * beats(s, S, NOW).load : 1) * (o.shiver ?? .35) : 0; g.G.position.copy(home).addScaledVector(X, -push); g.G.rotation.set(shiver * .0016 * Math.sin(w * 31), shiver * .0008 * Math.sin(w * 23 + 1), (u > 0 ? .012 * Math.exp(-u * .7) * Math.sin(u * 5) : 0) + shiver * .0008 * Math.sin(w * 37)); g.G.updateMatrixWorld(true); m.now(); f.ride(skin);
    fx.begin(); sg.begin(w); D.copy(hit).sub(m.p).normalize(); m.d.copy(D); const q = sg.shot(fx, m, hit, s, S), fire = q.fire || 0, b = ballAt(w - HIT, S);
    // the day goes: the picture closes down so that the gun is the only light. After the shot the day comes back slowly
    const night = (o.dim ?? 1) * (s <= 0 ? 0 : u < 0 ? mix(.72 * ease(0, S.strain, s), 1, q.held) : u < S.burn ? .93 : .93 - .62 * ease(S.burn, S.burn + 1.8, u)); f.day(1 - .93 * night, 1 - .88 * night);
    let i = o.cams.length - 1; while (i > 0 && t < o.cams[i][0]) i--; const T1 = o.cams[i + 1]?.[0] ?? f.loop, look = o.cams[i][1](eye, (t - o.cams[i][0]) / (T1 - o.cams[i][0]), w, u, q); o.before?.(eye, t, w, u, q, gl, tl);
    if (u >= 0 && (fire > .02 || b > 0)) { const near = look === 'gun', far = near ? m.p : hit; if (near) { A.copy(m.p).addScaledVector(D, r * 9); A.y += r * 9; f.key(P.copy(m.p).addScaledVector(D, -r * 24), r * 44, A, ONE, 15 * fire); } else { A.copy(far).addScaledVector(D, -r * 26); A.y += r * 7; A.z += r * 5; f.key(P.copy(hit), Math.min(420, a.len * .62), A, ONE, 6 * fire + (b > 0 ? 2.5 : 0)); } } else f.light(look === 'gun' ? m.p : look === 'both' ? P.copy(m.p).lerp(hit, .5) : hit, look === 'gun' ? r * 40 : look === 'both' ? 1100 : Math.min(420, a.len * .62));
    gl.a.copy(m.p).addScaledVector(D, r * 1.5); gl.b.copy(hit); gl.beam = fire * (o.shine ?? 34); gl.at.copy(m.p).addScaledVector(D, r * 1.2); gl.orb = u < 0 ? (q.load || 0) * 6 + q.held * .8 : fire * 42; const wave = q.load || 0; gl.seams = u < 0 ? wave * 1.5 : fire > 0 ? 1.3 * fire : 1.1 * Math.exp(-Math.max(0, u - S.burn) * .8) * (u < S.burn ? .35 : 1); gl.hot = u < 0 ? .25 * wave : u < S.burn ? .5 + 1.1 * sat(u / S.burn) : 1.6 * Math.exp(-(u - S.burn) * .2);
    // the lamps of the ship go out from the stern to the bow, and come back from the bow after the shot
    let e = u < 0 ? ease(.1, S.strain * .92, s) : 1 - ease(S.burn + 2.2, S.burn + 5.5, u); if (o.steps) { const z = e * o.steps; e = (Math.floor(z) + ease(.82, 1, z % 1)) / o.steps; } gl.from = len[0] - 20; gl.to = s > 0 ? mix(len[0] - 20, len[1] + 60, e) : len[0] - 30; throttle(g, 1 - .9 * night); if (w > HIT) throttle(a, Math.exp(-(w - HIT) * 3)); f.give(g, gl);
    tl.beam = fire * (o.shine ?? 34); tl.at.copy(b > 0 ? S.ballAt : hit).addScaledVector(D, b > 0 ? -b * .9 : -r * 3); tl.orb = b > 0 ? 24 : fire * 26; tl.soft = Math.max(r * 4, b * 1.1); tl.hot = u < 0 ? 0 : 1.15 * sat((w - HIT) * 3) * Math.exp(-Math.max(0, u - S.burn) * .4); tl.in = w < HIT ? 0 : fire * 1.1 * sat((w - HIT) * 2.2) + .5 * (b > 0 ? 1 : 0); tl.glow = r * mix(3, 15, sat((w - HIT) / 1.4)); tl.from = -1e4; tl.to = w > HIT + .5 ? 1e4 : -1e4; if (hole) { const v = w - HIT; tl.hole = hole; tl.R = v <= 0 ? 0 : w < DIE - .05 ? b : S.ball; tl.pull = b > 0 ? 1 : w > HIT + 1 ? .55 : 0; tl.edge = b > 0 ? .8 : w > DIE - .05 ? 1.1 * Math.exp(-(w - DIE) * .32) : 0; } f.give(a, tl);
    // plates and dust from the edge are pulled in, on turning ways
    if (b > 0) for (let j = 0; j < 46; j++) { const L = .35 + .4 * rnd(j + 3), z = w / L + rnd(j * 7), k = Math.floor(z), y = z - k, i = j * 13 + k * 29, e = y * y, g = rnd(i) * 6.283 + e * 1.6, l = b * mix(1.25 + .5 * rnd(i + 1), .92, e), x = (rnd(i + 2) - .5) * 1.7 * l; const R = Math.sqrt(Math.max(0, l * l - x * x)); P.set(x, Math.cos(g) * R, Math.sin(g) * R).add(S.ballAt); if (j < 30) fx.bit(P.x, P.y, P.z, b * (.012 + .05 * rnd(i + 3) ** 3), i, w * (2 + 6 * rnd(i + 4)), 1); else { C.copy(P).sub(S.ballAt).multiplyScalar(1.05 + .1 * y).add(S.ballAt); fx.line(P.x, P.y, P.z, C.x, C.y, C.z, r * .04, r * .02, c[0] * 2 * y, c[1] * 2 * y, c[2] * 2 * y, 0, 1); } }
    if (u > .1 && u < S.burn + 3) { f.ride(torn); const n = 14 * (u < S.burn ? 1 : Math.exp(-(u - S.burn))); for (let j = 0; j < n; j++) { const L = .12 + .2 * rnd(j), z = w / L + rnd(j * 7), k = Math.floor(z), y = z - k, z0 = j * 17 + k * 5, p = torn[Math.floor(rnd(z0) * torn.length)], n1 = torn[Math.floor(rnd(z0 + 1) * torn.length)]; if (p && n1 && p !== n1 && p.p.distanceTo(n1.p) < r * 13) sg.arc(p.p, p.n, n1.p, n1.n, r * .12, c, 4 * (1 - y), z0); } fx.sparks(hit, C.copy(D).negate().addScaledVector(hn, .6).normalize(), (u * 1.3) % .9, o.spray || SPRAY); }
    o.mark?.(eye, t, w, u, q); sg.end(); fx.end();
    const jolt = u > 0 ? .011 * Math.exp(-u * 3.4) + .0022 * fire : .0016 * (q.load || 0) ** 2; if (!o.still_) f.shake(jolt * (o.jolt ?? 1)); };
  const v = f.view(); v.cues = o.cues; return v;
}
const SPRAY = { n: 90, wide: .7, life: .9, v: 260, w: .5, tail: .04, seed: 5 };
// a camera at p from place o, that looks at q from place o
const cam = (f, o, x, y, z, u, v, w, fov) => f.look(o.x + x, o.y + y, o.z + z, o.x + u, o.y + v, o.z + w, fov);

// the end of the target: the ball is gone, the hull has no middle, and both halves drift away. v: how fast
const split = (v, late = .24, r = 26) => ({ f, a, DIE, h, hit }) => f.on(DIE + late, () => { a.part(h.p.x, { e: 1.1, r: 60 }); for (const b of a.sim.bodies) if (b.chunks.size && b.m > a.sim.whole * .05) { const s = b.p[0] > h.p.x ? 1 : -1; b.v[0] = s * v; b.v[1] = 2 * s; b.o[2] = .035 * s; b.o[1] = -.03 * s; } f.boom(hit, r, { embers: 60, gas: 14 }); });

// c1. The gun is as long as the ship. Rings of light run to the bow in step, as on a parade. Then one ring is not in step any more
const parade = (ctx) => duel(ctx, {
  cues: '.4-4.95 strain~ .5; .8-4.95 rumble .4; 4.95 surge-strain .9; 4.95 surge-hush .8; 5.3 surge-fire 1; 5.36 inside .5 .4; 5.5-7.8 lance .8; 7.96 surge-bite 1 .3; 8.25 broken .6 .3; 9.8 surge-cool .7 -.1; 12.5-15 strain1~ .3',
  film: { loop: 19, still: 6.5, fov: 40, sky: { a: '#080706', b: '#4a3820', c: '#1a2a40', dust: .65 }, sun: 1.2, fill: 1.3 }, gun: ['gfd', 'B', 'ship3'], prey: ['mma', 'P', 'ship3'], place: { p: [1900, -60, -260], yaw: -1.15, roll: .25, pit: .06 }, aim: [60, 0, 0], at: .4,
  shot: { r: 13, c: [1.5, .86, .26], strain: 4.6, hold: .3, burn: 2.6, fade: 4, ball: 150, white: .75, wait: 1.0, grow: 1.2, eat: .4, seed: 5, bend: .8, wild: .5, ring: 1 }, push: 40, wide: 260, back: 420, soft: 5,
  events: split(12, .24, 40),
  before: ({ S }, t, w, u, q, gl) => { // seven rings for the length of the ship. The one that is out of step starts at two thirds of the strain, runs back from the bow, and what it passes opens
    const s = w - .4, k = sat(s / S.strain), p = 210 * (s * .55 + s * s * .16), late = s - S.strain * .56; RING[0] = p % 210; RING[2] = u < 0 ? 2.2 * ease(0, .5, k) * (q.held ? 0 : 1) : 1.6 * (q.fire || 0); RING[3] = late > 0 ? mix(690, -260, ease(0, S.strain * .44, late)) + 26 * Math.sin(late * 21) : 1e5; gl.ring = RING; gl.rogue = late > 0 && u < 0 && !q.held ? .8 + 1.3 * sat(late) : u > 0 && u < 2.6 ? 1.2 * (q.fire || 0) : 0; if (u > 0) gl.ring[3] = 520 - 260 * u; S.ring = u > 0 ? 40 + 330 * u + 60 * Math.sin(u * 5) : 1; gl.seams *= .8; gl.melt = 22; },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(-420, 190, ease(0, .9, k)), mix(250, 70, k), mix(640, 230, k), mix(-520, -70, ease(0, .9, k)), -10, -20, 44); return 'gun'; }],
    [5.28, ({ f, m }, k) => { cam(f, m.p, mix(190, 230, k), mix(-60, -80, k), mix(330, 420, k), mix(20, 60, k), 30, 0, 52); return 'gun'; }],
    [6.15, ({ f, m, hit }, k) => { f.look(mix(700, 780, k), 420, 1250, mix(m.p.x, hit.x, .42), 0, -90, 58); return 'both'; }],
    [7.05, ({ f, hit }, k) => { cam(f, hit, mix(-300, -200, k), mix(330, 240, k), mix(860, 960, k), 60, 0, -10, 48); return 'prey'; }],
    [11.6, ({ f, m }, k) => { cam(f, m.p, mix(150, 190, k), mix(60, 84, k), mix(190, 250, k), -90, -10, 0, 44); return 'gun'; }],
    [15.2, ({ f, m, hit }, k) => { f.look(mix(-900, -960, k), 520, mix(1100, 1180, k), mix(m.p.x, hit.x, .45), 0, -100, 46); return 'both'; }]],
});

// c2. Cold and exact. Nothing on this gun looks wild. What is near it shows what it holds back
const particle = (ctx) => duel(ctx, {
  cues: '.7-4.05 strain~ .5; 1.4 power2~ .5; 1.6-4.05 rumble .4; 4.05 surge-strain .9; 4.05 surge-hush .8; 4.36 surge-fire 1; 4.36 particle2 .5; 4.42 inside .5 .4; 4.6-6.8 particle .7; 6.92 surge-bite 1 .3; 7.2 broken .6 .3; 10.3 surge-cool .8 -.1; 15.4 power~ .3',
  film: { loop: 17, still: 6.05, fov: 40, sky: { a: '#04070c', b: '#1c2a3c', c: '#16324a', dust: .6 }, sun: 1.25, fill: 1.4 }, gun: ['nmb', 'P', 'ship4'], prey: ['exu', 'P', 'role5'], place: { p: [1150, 40, -120], yaw: 1.9, roll: .35, pit: .1 }, aim: [20, 0, 0], at: .7,
  shot: { c: [.30, .60, 1.5], strain: 3.4, hold: .26, burn: 2.5, ball: 78, wait: 1.1, grow: 1, eat: .4, seed: 3, bend: .12, coat: .55, wild: 0, near: 2.6 }, push: 30, shiver: .6,
  before: (e, t, w, u, q, gl) => { gl.bend = u < 0 ? .25 * (q.load || 0) : 1.5 * (q.fire || 0); gl.seams *= 1.25; },
  events: split(9),
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(96, 60, k), mix(34, 16, k), mix(150, 104, k), mix(-70, -26, k), -4, 0, 42); return 'gun'; }],
    [4.33, ({ f, m }, k) => { cam(f, m.p, mix(118, 150, k), mix(26, 40, k), mix(235, 300, k), mix(40, 70, k), 6, 0, 50); return 'gun'; }],
    [5.1, ({ f, m, hit }, k) => { f.look(mix(330, 380, k), 190, 640, mix(m.p.x, hit.x, .44), 0, -60, 56); return 'both'; }],
    [5.75, ({ f, hit }, k) => { cam(f, hit, mix(90, 150, k), mix(150, 120, k), mix(400, 470, k), 10, 0, -10, 46); return 'prey'; }],
    [10.2, ({ f, m }, k) => { cam(f, m.p, mix(70, 84, k), 22, mix(96, 120, k), -34, -4, 0, 42); return 'gun'; }],
    [13.4, ({ f, m, hit }, k) => { f.look(mix(-560, -600, k), 260, mix(560, 600, k), mix(m.p.x, hit.x, .5), 0, -80, 44); return 'both'; }]],
});

// c3. An old gun, far over its limit. The vents open one after the other, the plates bend, and the lamps go out one part after the other
const BURST = { r: 1.3, v: 66, angle: .3, amount: 2, dur: 2.9, life: .5, heat: 1.9, color: [.6, .4, .3], reach: 34, reachMax: 70, seed: 1 };
const VENT = { r: 1.6, v: 60, angle: .22, amount: 1.7, dur: 9, life: 1.6, color: [.8, .6, .44], glow: .1, reach: 40, reachMax: 120, seed: 1 };
const oldGun = (ctx) => duel(ctx, {
  cues: '.5-4.65 strain3~ .5; 1.4 vent .5 -.3; 2.3 seize~ .5; 2.6 vent .6 -.2; 4.65 surge-strain .9; 4.65 surge-hush .8; 4.98 surge-fire 1; 4.98 heatx .5; 5.05 inside .5 .4; 5.2-7.7 heat2 .7; 7.8 surge-bite 1 .3; 8.1 broken .6 .3; 10.4 surge-cool .8 -.1; 11-14 vent .4',
  film: { loop: 18, still: 6.0, fov: 40, sky: { a: '#080605', b: '#4a2a1c', c: '#182a3c', dust: .7 }, sun: 1.2, fill: 1.4 }, gun: ['exu', 'P', 'ship2'], prey: ['gfd', 'A', 'ship2'], kinds: ['spine', 'beam'], place: { p: [980, 30, -120], yaw: 1.85, roll: .3, pit: .08 }, aim: [10, 0, 0], at: .5,
  shot: { r: 5.4, c: [1.5, .46, .12], strain: 4.2, hold: .28, burn: 2.8, fade: 3.6, ball: 0, seed: 9, bend: 2.6, coat: 1.25, wild: .8 }, push: 22, wide: 130, back: 190, soft: 5, steps: 7, shiver: .7,
  events: ({ f, a, h, hit, HIT }) => { for (let i = 0; i < 7; i++) f.on(HIT + .5 + i * .3, () => { const p = a.world([h.p.x + (i % 2 ? 1 : -1) * i * 9, h.p.y, h.p.z]); a.G.worldToLocal(p); a.bite([p.x, p.y, p.z], 13 + i * 3.4); }); f.on(HIT + 2.75, () => { a.part(h.p.x, { e: 1, r: 40 }); for (const b of a.sim.bodies) if (b.chunks.size && b.m > a.sim.whole * .05) { const s = b.p[0] > h.p.x ? 1 : -1; b.v[0] = s * 10; b.v[1] = 2.4 * s; b.o[2] = .05 * s; } f.boom(hit, 22, { embers: 70, gas: 10 }); }); },
  before: (e, t, w, u, q, gl, tl) => { const k = ease(1.2, 4.2, w - .5); gl.bend = u < 0 ? 1.0 * k * (.6 + .4 * (q.load || 0)) : 1.3 + 2 * Math.min(1, u * 3) * (.75 + .25 * Math.sin(u * 11)) * Math.exp(-Math.max(0, u - 2.8) * 1.2); gl.hot *= u < 0 ? 3.4 : 1; gl.melt = u < 0 ? 26 : 34; gl.seams *= .55; tl.melt = mix(14, 74, ease(0, 2.6, u)); tl.hot = u < 0 ? 0 : 1.7 * ease(0, 1.4, u) * Math.exp(-Math.max(0, u - 2.8) * .3); tl.bend = 3.4 * ease(.1, 2, u); tl.reach = 90; },
  mark: ({ f, S, skin }, t, w, u, q) => { const g = f.vfx?.gas; if (!g?.now) return; if (u > 0 && u < S.burn + 2) for (let i = 0; i < 6; i++) { const s = skin[(i * 7 + 4) % skin.length], v = u - i * .16; if (s && v > 0) { BURST.seed = i + 11; BURST.v = 48 + 12 * (i % 3); BURST.dur = S.burn - i * .16; g.now(s.p, s.n, v, BURST); } } for (let i = 0; i < 7; i++) { const s = skin[(i * 5 + 2) % skin.length], a = w - .5 - S.strain * (.2 + i * .1); if (!s || a < 0) continue; VENT.seed = i + 2; VENT.v = 46 + 9 * i; g.now(s.p, s.n, a, VENT); if (!q.held) f.fx.puff(s.p.x, s.p.y, s.p.z, 5, 1.4 * Math.exp(-a * .3), .5 * Math.exp(-a * .3), .12); } },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(-150, 34, k), mix(56, 30, k), mix(170, 92, k), mix(-150, -36, k), -4, 0, 42); return 'gun'; }],
    [4.98, ({ f, m }, k) => { cam(f, m.p, mix(96, 120, k), mix(34, 44, k), mix(170, 215, k), mix(18, 40, k), 0, 0, 50); return 'gun'; }],
    [5.8, ({ f, m, hit }, k) => { f.look(mix(330, 370, k), 170, 560, mix(m.p.x, hit.x, .46), 0, -60, 54); return 'both'; }],
    [6.7, ({ f, hit }, k) => { cam(f, hit, mix(-120, -60, k), mix(70, 100, k), mix(240, 330, k), 20, 0, 0, 46); return 'prey'; }],
    [10.6, ({ f, m }, k) => { cam(f, m.p, mix(50, 66, k), 24, mix(70, 92, k), -30, -4, 0, 42); return 'gun'; }],
    [14.2, ({ f, m, hit }, k) => { f.look(mix(-420, -450, k), 230, mix(520, 560, k), mix(m.p.x, hit.x, .46), 0, -60, 44); return 'both'; }]],
});

// l1. The throat is held by muscle. It burns while it holds, and it does not let go
const FIRE = { r: 1, v: 20, angle: .4, amount: 1.6, dur: 8, life: .6, heat: 1.75, color: [.5, .42, .36], reach: 22, reachMax: 60, seed: 1 };
const throat = (ctx) => { let T = null; const n = 15; return duel(ctx, {
  cues: '.4-4.25 strain3 .5; 1.2-4.25 rumble .4; 4.25 surge-strain .9; 4.25 surge-hush .8; 4.54 surge-fire 1; 4.54 plasma2 .5; 4.6 inside .5 .4; 4.8-7 lance .8; 7.05 surge-bite 1 .3; 7.35 broken .6 .3; 10.3 surge-cool .7 -.1; 11-14 strain1 .3',
  film: { loop: 18, still: 5.7, fov: 40, sky: { a: '#060806', b: '#2c3a24', c: '#2a2038', dust: .7 }, sun: 1.2, fill: 1.4 }, gun: ['mma', 'P', 'ship2'], prey: ['spc', 'A', 'ship2'], place: { p: [900, -30, -130], yaw: -1.2, roll: .3, pit: -.05 }, aim: [0, 0, 0], at: .4,
  shot: { r: 6, c: [.74, 1.22, .46], strain: 3.9, hold: .24, burn: 2.6, fade: 4, ball: 84, white: .7, wait: 1.1, grow: 1, eat: .35, seed: 7, bend: 2.1 }, push: 24, wide: 150, back: 120, soft: 5, shiver: .8,
  events: (e) => { T = new Tendrils(e.f, n + 4); split(9)(e); },
  mark: ({ f, m, skin, S, r }, t, w, u, q) => { T.begin(); const s = w - .4, hold = u < 0 ? ease(.3, S.strain * .8, s) : 1, burn = u < 0 ? 0 : sat(u / S.burn), cool = u < S.burn ? 0 : 1 - Math.exp(-(u - S.burn) * .35);
    for (let i = 0; i < n; i++) { const g = (i + .3 * rnd(i)) / n * 6.283, pull = hold * (.8 + .2 * Math.sin(w * 9 + i * 2.1) * (.3 + (q.load || 0))), out = 1.45 + .5 * rnd(i + 4), l = r * (11 + 5 * rnd(i + 8)), sn = i % 4 === 1 && u > S.burn * .55 ? ease(0, .5, u - S.burn * .55 - i * .06) : 0, tw = .5 * Math.sin(w * (u > 0 && u < S.burn ? 23 : 2.2) + i * 1.7) * (u > 0 && u < S.burn ? .35 : .5);
      at(m, -l * (1 + .5 * rnd(i)), r * 2.2, g, A); at(m, -l * .55, r * (3.5 - 1.3 * pull + 2 * sn), g + .5 * (rnd(i + 2) - .3), B); at(m, r * mix(1.5, 3 , 1 - pull) - sn * r * 7, r * (3.0 - 1.2 * pull + 5 * sn), g + (i % 3 - 1) * .8 + tw * .3, C); at(m, r * mix(3.4, .9, pull) - sn * r * 12, r * mix(3.2, out, pull) + sn * r * (7 + 2 * tw), g + (i % 3 - 1) * 1.3 + tw * .4, D);
      T.put(A, B, C, D, r * (.38 + .55 * rnd(i + 11) ** 2), r * .12, pull, i + 3, .2 + s * .2, u < 0 ? .5 * (q.load || 0) : burn > 0 && cool === 0 ? 1.15 + .8 * burn : 1.9 - .8 * cool); if (u > .3 && i % 3 === 0 && f.vfx?.gas?.now) { FIRE.seed = i + 1; FIRE.r = r * .14; f.vfx.gas.now(D, P.copy(D).sub(C).normalize(), u - .3 - i * .05, FIRE); } }
    T.end(); },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(84, 96, k), mix(-24, 14, k), mix(104, 72, k), mix(-34, -8, k), 0, 0, 42); return 'gun'; }],
    [4.5, ({ f, m }, k) => { cam(f, m.p, mix(70, 96, k), mix(38, 52, k), mix(180, 220, k), mix(24, 46, k), 0, 0, 50); return 'gun'; }],
    [5.4, ({ f, m, hit }, k) => { f.look(mix(260, 300, k), -120, 620, mix(m.p.x, hit.x, .46), 0, -60, 54); return 'both'; }],
    [6.2, ({ f, hit }, k) => { cam(f, hit, mix(-150, -90, k), mix(130, 90, k), mix(430, 500, k), 30, 0, 0, 46); return 'prey'; }],
    [10.2, ({ f, m }, k) => { cam(f, m.p, mix(46, 60, k), 20, mix(66, 84, k), -18, 0, 0, 42); return 'gun'; }],
    [14.0, ({ f, m, hit }, k) => { f.look(mix(-380, -420, k), 240, mix(520, 570, k), mix(m.p.x, hit.x, .46), 0, -60, 44); return 'both'; }]],
}); };
// a place round the mouth: x along the shot, r to the side, g angle. For the parts of a gun that move with it
const at = (m, x, r, g, out) => out.copy(m.p).addScaledVector(X, x).add(P.set(0, Math.cos(g) * r, Math.sin(g) * r));
// the same beside the line of the shot, which is not the axis of the ship. d: its direction
const sides = (d) => { UP.set(0, 1, 0).addScaledVector(d, -d.y).normalize(); SIDE.crossVectors(d, UP); }, beside = (m, d, x, r, g, out) => out.copy(m.p).addScaledVector(d, x).addScaledVector(UP, Math.cos(g) * r).addScaledVector(SIDE, Math.sin(g) * r);

// l2. Many small ships give their light to one line. Some give too much
const many = (ctx) => { const L = [], N = 18; return duel(ctx, {
  cues: '.5-4.45 strain2 .5; 1-4.45 rumble .4; 4.45 surge-strain .9; 4.45 surge-hush .8; 4.76 surge-fire2 1; 4.76 particle2 .5; 4.82 inside .5 .4; 5-7.1 particle .7; 7.17 surge-bite 1 .3; 7.45 broken .6 .3; 10.6 surge-cool .7; 11.5-14 rumble .3',
  film: { loop: 17.5, still: 5.9, fov: 40, sky: { a: '#040808', b: '#1c3a3a', c: '#20283c', dust: .6 }, sun: 2.3, fill: 3.4 }, gun: ['asi', 'A', 'ship1'], prey: ['gfd', 'B', 'ship2'], kinds: ['spine'], place: { p: [1000, 10, -130], yaw: 1.95, roll: .3 }, aim: [0, 0, 0], at: .5,
  shot: { r: 5, c: [.26, 1.25, 1.05], strain: 4, hold: .26, burn: 2.5, fade: 3.8, ball: 96, wait: 1, grow: 1, eat: .35, white: .5, seed: 4, bend: 1.1 }, push: 12, wide: 150, back: 130, soft: 6, places: 26, dim: .82,
  events: split(9),
  crowd: async (e) => { for (let i = 0; i < N; i++) { const g = i * 2.399, R = 62 + 118 * Math.sqrt((i + .5) / N), c = await e.f.extra('asi', 'A', 'ship1', { p: [-70 - 120 * rnd(i + 2) - R * .3, Math.cos(g) * R * .8, Math.sin(g) * R], roll: g * .2, burn: .35 }), q = e.f.gun(c, 'spine'); L.push({ c, p: q.p.clone(), at: c.g.position.clone(), turn: c.g.rotation.clone(), dead: i % 3 === 1 ? 1.5 + 4.4 * rnd(i + 5) : 1e9, now: V() }); } },
  mark: ({ f, sg, fx, m, S, r }, t, w, u, q) => { const s = w - .5, c = S.c, lit = u < 0 ? (q.load || 0) : q.fire * 2.4; if (lit > 0) { A.copy(m.p); A.x -= 20; f.vfx?.lamp?.(A, 9e4 * lit, c[0] * .6 + .3, c[1] * .6 + .3, c[2] * .6 + .3); } for (let i = 0; i < N; i++) { const o = L[i], d = s - o.dead, gone = d > 0 ? d : 0, late = sat((s - .3 - rnd(i) * 1.6) * 1.4); o.c.g.position.copy(o.at); o.c.g.rotation.copy(o.turn); if (gone) { o.c.g.position.y += gone * 5 * (rnd(i) - .5); o.c.g.position.x -= gone * 4; o.c.g.rotation.x += gone * .22; o.c.g.rotation.z += gone * .16 * (rnd(i + 9) - .5) * 3; } o.c.power = gone ? 0 : .35; o.c.g.updateMatrixWorld(true); o.now.copy(o.p).sub(o.at).applyQuaternion(o.c.g.quaternion).add(o.c.g.position);
      const near = Math.min(1, Math.max(0, 1 + d * 1.1)), k = late * (d > 0 ? Math.exp(-d * 7) : 1 + 3 * near * near) * (u < 0 ? (q.held ? 0 : .3 + .9 * (q.load || 0)) : q.fire * 1.6);
      if (k > .01) { A.copy(o.now).lerp(m.p, .35); A.x += 26; B.copy(o.now).lerp(m.p, .75); B.x += 12; sg.thread(o.now, A, B, m.p, r * .2 * (1 + 1.4 * near), r * .34, c, k * 1.2 * (.6 + .5 * Math.sin(w * 7 + i * 2)), r * (.5 + 1.6 * near), i + 3 + Math.floor(w * 9 + rnd(i)) * 7, .8); if (near > .1 && d < 0) for (let j = 0; j < 3; j++) { const z = i * 9 + j + Math.floor(w * 11) * 13; A.copy(o.now); A.x -= 90 * rnd(z); C.copy(o.now); C.x -= 20 + 60 * rnd(z + 1); C.y += 9; B.copy(A).lerp(C, .5); B.y += 14; sg.thread(A, B, B, C, r * .1, r * .1, c, 3 * near, 2.4, z, .4); }; fx.puff(o.now.x, o.now.y, o.now.z, r * (.9 + 1.6 * near), c[0] * k * .7, c[1] * k * .7, c[2] * k * .7); }
      if (d > 0 && d < 1.6) { fx.sparks(o.now, X, d, POP); if (d < .5) fx.puff(o.now.x, o.now.y, o.now.z, r * 5 * Math.exp(-d * 5), 1.6, 1.8, 1.7, 0, 0); } } },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(150, 96, k), mix(70, 44, k), mix(250, 176, k), mix(-90, -50, k), 0, 0, 46); return 'gun'; }],
    [4.76, ({ f, m }, k) => { cam(f, m.p, mix(60, 90, k), mix(60, 76, k), mix(250, 290, k), mix(6, 30, k), 0, 0, 54); return 'gun'; }],
    [5.7, ({ f, m, hit }, k) => { f.look(mix(120, 160, k), 230, 720, mix(m.p.x, hit.x, .40), 0, -60, 54); return 'both'; }],
    [6.5, ({ f, hit }, k) => { cam(f, hit, mix(80, 150, k), mix(150, 110, k), mix(400, 480, k), 10, 0, 0, 46); return 'prey'; }],
    [10.3, ({ f, m }, k) => { cam(f, m.p, mix(120, 150, k), mix(60, 74, k), mix(210, 250, k), -80, 0, 0, 44); return 'gun'; }],
    [14.0, ({ f, m, hit }, k) => { f.look(mix(-480, -520, k), 240, mix(540, 600, k), mix(m.p.x, hit.x, .46), 0, -60, 44); return 'both'; }]],
}); };
const POP = { n: 34, wide: 1, life: 1.2, v: 70, w: .22, tail: .05, seed: 8 };

const DIM = [.62 * .7, .30 * .7, 1.5 * .7];
// a1. First space bends: a black line that takes light away. One second later the light arrives
const lateLight = (ctx) => duel(ctx, {
  cues: '.4-4.35 strain .5; 1.4-4.35 bend .5; 4.35 surge-strain .9; 4.35 surge-hush .8; 4.9 strange .9; 5-5.9 bend .8 .2; 5.95 surge-fire2 1; 5.95 particle2 .5; 6.12 inside .5 .4; 6.3-8.2 particle .7; 8.6 surge-bite 1 .3; 8.95 broken .6 .3; 11.4 surge-cool .7; 12-15 bend .3',
  film: { loop: 19, still: 8.4, fov: 40, sky: { a: '#07060c', b: '#3a2a58', c: '#1c3050', dust: .8 }, sun: 1.2, fill: 1.4 }, gun: ['nmb', 'P', 'role8'], prey: ['exu', 'P', 'ship3'], place: { p: [1850, 20, -260], yaw: 1.95, roll: .3, pit: .05 }, aim: [40, 0, 0], at: .4,
  shot: { r: 13, c: [.62, .30, 1.5], strain: 4, hold: .5, burn: 3.4, late: 1.2, fade: 4, ball: 150, wait: .7, grow: 1.3, eat: .5, dark: true, seed: 6, bend: 1.5 }, push: 34, wide: 260, back: 330, soft: 5,
  events: split(12, .3, 34),
  before: ({ r, HIT }, t, w, u, q, gl, tl) => { gl.bend = 3 * (q.load || 0) + (u > 0 ? 6 * Math.exp(-u * .5) : 0); tl.bend = u > 0 ? 20 * ease(0, 1, u) * (w < HIT ? 1 : .8) : 0; tl.reach = 230; tl.glow = r * 9; },
  mark: ({ f, fx, sg, m, hit, S, r, HIT }, t, w, u, q) => { const c = S.c, k = u < 0 ? 0 : sat(u * 5) * (1 - ease(2.6, 3.6, u)), d = m.d, L = m.p.distanceTo(hit); sides(d);
    // the dark line, with a torn violet rim (fx-beam.js), and the place where it pulls the picture together
    if (u < 0 && q.load) fx.puff(m.p.x, m.p.y, m.p.z, r * (1 + 1.6 * q.load), 0, 0, 0, sat(q.load)); if (k > 0) { fx.line(m.p.x, m.p.y, m.p.z, hit.x, hit.y, hit.z, r * 1.2 * k, r * 1.2 * k, 0, 0, 0, 1 + k, 0); if (q.fire < .05) for (let i = 0; i < 7; i++) { const x = (rnd(i * 5) + w * .35) % 1, j = i * 11 + Math.floor(rnd(i * 5) + w * .35); beside(m, d, x * L, r * 2, rnd(j) * 6.28, A); beside(m, d, x * L + r * 9, r * 7, rnd(j) * 6.28 + 1, B); beside(m, d, x * L + r * 17, r * 6, rnd(j) * 6.28 + 2, C); beside(m, d, x * L + r * 24, r * 1.4, rnd(j) * 6.28 + 3, D); sg.thread(A, B, C, D, r * .16, r * .05, c, 1.1 * k * Math.sin(x * 3.14), r * .3, j, 1); } }
    const R = ballAt(w - HIT, S), p = S.ballAt; if (R > 0) { fx.puff(p.x, p.y, p.z, R * 1.22, 0, 0, 0, 1); sg.orb(p, R * 1.03, DIM, .55, 2, .8, 1); } },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(330, 250, k), mix(150, 60, k), mix(430, 260, k), mix(20, 10, k), 0, 0, 46); return 'gun'; }],
    [4.88, ({ f, m, hit }, k) => { f.look(mix(620, 660, k), 330, 1080, mix(m.p.x, hit.x, .46), 0, -120, 56); return 'both'; }],
    [6.0, ({ f, m }, k) => { cam(f, m.p, mix(330, 360, k), mix(70, 90, k), mix(420, 480, k), mix(110, 140, k), 0, 0, 54); return 'gun'; }],
    [6.9, ({ f, hit }, k) => { cam(f, hit, mix(180, 320, k), mix(300, 220, k), mix(780, 920, k), 20, 0, 0, 48); return 'prey'; }],
    [11.4, ({ f, m }, k) => { cam(f, m.p, mix(270, 300, k), 90, mix(260, 310, k), 20, 0, 0, 46); return 'gun'; }],
    [15.0, ({ f, m, hit }, k) => { f.look(mix(-560, -620, k), 520, mix(1100, 1180, k), mix(m.p.x, hit.x, .46), 0, -100, 46); return 'both'; }]],
});

export const surge = { id: 'surge', group: 'combat', name: 'Energy weapons', brief: 'Guns with more power than their ships can hold. First the ship gets dark. Then one line of light opens the target, and it also burns the ship that fires. All numbers are samples.', dirs: { c: 'The gun is in control', l: 'The gun hurts its ship', a: 'Space bends' }, versions: {
  c1: ['Great lance', 'Golden Federation. The lance is as long as the ship. Rings of light run to the bow in step, until one ring is out of step. Good: it opens the largest hull with one shot. Beaten by: a move to the side. The whole ship must turn to aim.', parade],
  c2: ['Heavy particle beam', 'No More Beyond. The gun takes all the power, and the lamps of its ship go out one after the other. Good: it burns the target from inside, so thick armor does not help. Beaten by: an attack before the shot. The ship is dark for four seconds and cannot do anything else.', particle],
  c3: ['Old heat lance', 'Extrasolar Union. An old gun fires far over its limit. Vents open, plates bend, and the lamps go out, one part after the other. Good: it cuts for a long time and makes the hole wider. Beaten by: a ship that turns, so that the heat does not stay in one place.', oldGun],
  l1: ['Plasma throat', "Perdition's Reach. Living muscle holds the throat of the gun. It burns, and it does not let go. Good: it needs no cooling and no repair yard. Beaten by: patience. After some shots the muscle is burned and the gun cannot aim.", throat],
  l2: ['Joined beam', 'Aggregate Super Intelligence. Many small ships give their light to one line. Those that give too much go out. Good: each ship is small and cheap. Beaten by: small guns. With each ship that you destroy, the line gets weaker.', many],
  a1: ['Late light', 'No More Beyond, with nevenite. First space bends round a dark line. One second later the light arrives. Good: a shield has nothing to stop, because the hull bends first. Beaten by: a ship that sees the stars move and leaves the line in that second.', lateLight],
} };
