// Heavy energy weapons that their ships can hardly hold. Work order: docs/tasks/westerlund-energy.md
// Each film has the same four beats (fx-surge.js): strain, held breath, release, after. Each one has one mark of its own.
import { probe, calm, throttle } from './show-strike-kit.js';
import { beats } from './fx-surge.js';
import { THROAT } from './reach-kit.js';
import { Duel, THREE, V, ease, mix, sat, rnd, quiet, Cut, swarm, SWARM } from './show-surge-kit.js';
import { Tendrils } from './show-mines-kit.js';

const A = V(), B = V(), C = V(), D = V(), P = V(), X = V(1, 0, 0), ONE = [1, .97, .93], NOW = {}, SIDE = V(), UP = V(), RING = [0, 210, 0, 1e5];
// the parts that all six films share. o.at: second of the strain. o.shot: options of fx-surge.js. o.cut: [rest place where the line meets the target first, rest place where it leaves it]. The target drifts, the line does not move. o.wound: radius of the slot where the light goes in and where it comes out (in core radii), o.cuts: seconds of the cut, o.hold: seconds until the ship comes apart after it, o.inside: changes the light in the target
// o.also: ships behind the first one, on the same line: { ship, behind: metres, turn: [roll, yaw, pit], cut }. o.cams: [[from second, (k, w) => camera]]
// The gun does not turn on its ship, so the ship turns until the axis of the barrel m meets the mark. It turns round the mouth: the place of the mouth stays. The line of light is that axis and never another one (test: "each beam lies on the axis of its barrel")
export const stance = (m, mouth, mark, out) => out.setFromUnitVectors(m.d, P.copy(mark).sub(mouth).normalize());
export async function duel(ctx, o) {
  const f = new Duel(ctx, { still: 6, ...o.film }), { fx, sg } = f, g = await f.ship(...o.gun, { set: quiet, own: o.own }), a = await f.ship(...o.prey, { ...o.place, set: quiet }), m = f.gun(g, ...(o.kinds || ['beam', 'spine'])), S = { strain: 3.4, hold: .26, burn: 1.9, fade: 4, seed: 1, ...o.shot }, r = S.r ?? m.r, FIRE = o.at + S.strain + S.hold, HIT = FIRE + (S.late ?? .06), glare = 1 - .75 * (S.calm || 0) /* the wound of a bright colour gives less light to the sky */, CUT = o.cuts ?? S.burn - (HIT - FIRE) - .25, DIE = HIT + CUT;
  g.G.updateMatrixWorld(true); a.G.updateMatrixWorld(true); const home = g.G.position.clone(), rest = m.p.clone().applyMatrix4(g.G.matrixWorld.clone().invert()), mark = a.G.localToWorld(V(...o.aim)), mouth = m.p.clone(), way = mark.clone().sub(mouth).normalize(), box = a.u.box, [c0, c1] = o.cut || [[o.aim[0] - 8, mix(o.aim[1], box.max.y, .6), o.aim[2]], [o.aim[0] + 8, mix(o.aim[1], box.min.y, .75), o.aim[2]]], wound = o.wound || [1.5, 3.6], T = { r: r * wound[0], R: r * wound[1], t0: HIT, time: CUT, v: o.tear, kick: o.kick, hold: o.hold, ruin: o.ruin, heat: 1 - .4 * (S.calm || 0) };
  const cut = new Cut(f, a, mark, way, { ...T, from: c0, to: c1 }), cuts = [cut], hit = mark.clone().addScaledVector(way, cut.ends[0][0]); for (const q of o.also || []) { const p = mark.clone().addScaledVector(way, q.behind), b = await f.ship(...q.ship, { p: p.toArray(), roll: q.turn[0], yaw: q.turn[1], pit: q.turn[2], set: quiet }); b.G.updateMatrixWorld(true); cuts.push(new Cut(f, b, p, way, { ...T, ...q, from: q.cut[0], to: q.cut[1] })); }
  const turn = stance(m, mouth, mark, new THREE.Quaternion()), skin = f.skin(g, rest.x - (o.back ?? r * 22), rest.x - r * .4, o.places ?? 46); S.skin = skin; S.r = r; S.path = cuts.map((q) => q.path); S.path.n = 0; const eye = { f, fx, sg, g, a, m, mouth, hit, way, S, r, FIRE, HIT, DIE, rest, skin, home, cuts }, len = [g.box.min.x, g.box.max.x];
  const c = S.c, gl = { a: V(), b: V(), at: V(), c, soft: r * (o.soft ?? 4), spot: rest, melt: r * 2, reach: o.back ?? r * 22 }, tls = cuts.map((q) => ({ ...gl, a: V(), b: V(), at: V(), melt: r * 3, reach: q.len * .5 + q.R * 2, glow: r * 6 }));
  await o.crowd?.(eye); o.events?.(eye); for (const q of f.ships) { const was = q.tick; q.tick = (d) => { was?.(d); if (f.w < HIT || q === g) calm(q.sim, 1); }; }
  f.shot = (t, w) => {
    const s = w - o.at, u = w - FIRE, push = u > 0 ? (o.push ?? 26) * (1 - Math.exp(-u * .8)) : 0, shiver = s > 0 && u < S.burn ? (u < 0 ? .5 * beats(s, S, NOW).load : 1) * (o.shiver ?? .35) : 0; g.G.position.copy(home); g.G.rotation.set(shiver * .0016 * Math.sin(w * 31), shiver * .0008 * Math.sin(w * 23 + 1), (u > S.burn ? .012 * Math.exp((S.burn - u) * .7) * Math.sin((u - S.burn) * 5) : 0) + shiver * .0008 * Math.sin(w * 37)); /* it nods only when the light is out: until then the barrel stays on the line, inside .1 degree */ g.G.quaternion.premultiply(turn); g.G.updateMatrixWorld(true); m.now();
    // the ship shakes and is pushed back, but it shakes round its mouth: the mouth stays on the line, so the line stands still
    g.G.position.add(P.copy(mouth).addScaledVector(way, -push).sub(m.p)); g.G.updateMatrixWorld(true); m.now(); m.d.copy(way); D.copy(way); f.ride(skin); fx.begin(); sg.begin(w); beats(s, S, NOW); S.path.n = w >= HIT ? cuts.length : 0; cuts.forEach((q, i) => q.draw(w, NOW.fire * glare, S.burn, S.c, tls[i], r)); const q = sg.shot(fx, m, hit, s, S), fire = q.fire || 0, on = w >= HIT;
    // the day goes: the picture closes down so that the gun is the only light. After the shot the day comes back slowly
    const night = (o.dim ?? 1) * (s <= 0 ? 0 : u < 0 ? mix(.72 * ease(0, S.strain, s), 1, q.held) : u < S.burn ? .93 : .93 - .62 * ease(S.burn, S.burn + 1.8, u)); f.day(1 - .93 * night, 1 - .88 * night);
    let i = o.cams.length - 1; while (i > 0 && t < o.cams[i][0]) i--; const T1 = o.cams[i + 1]?.[0] ?? f.loop, look = o.cams[i][1](eye, (t - o.cams[i][0]) / (T1 - o.cams[i][0]), w, u, q); o.before?.(eye, t, w, u, q, gl, tls);
    if (u >= 0 && fire > .02) { const near = look === 'gun', far = near ? m.p : hit; if (near) { A.copy(m.p).addScaledVector(D, r * 9); A.y += r * 9; f.key(P.copy(m.p).addScaledVector(D, -r * 24), r * 44, A, ONE, 15 * fire); } else { A.copy(far).addScaledVector(D, -r * 26); A.y += r * 7; A.z += r * 5; f.key(P.copy(hit), Math.min(420, a.len * .62), A, ONE, 6 * fire * glare); } } else f.light(look === 'gun' ? m.p : look === 'both' ? P.copy(m.p).lerp(hit, .5) : hit, look === 'gun' ? r * 40 : look === 'both' ? 1100 : Math.min(420, a.len * .62));
    gl.a.copy(m.p).addScaledVector(D, r * 1.5); gl.b.copy(hit); gl.beam = fire * (o.shine ?? 34); gl.at.copy(m.p).addScaledVector(D, r * 1.2); gl.orb = u < 0 ? (q.load || 0) * 6 + q.held * .8 : fire * 42; const wave = q.load || 0; gl.seams = u < 0 ? wave * 1.5 : fire > 0 ? 1.3 * fire : 1.1 * Math.exp(-Math.max(0, u - S.burn) * .8) * (u < S.burn ? .35 : 1); gl.hot = u < 0 ? .25 * wave : u < S.burn ? .5 + 1.1 * sat(u / S.burn) : (o.ember ?? 2.3) * Math.exp(-(u - S.burn) * .2);
    // the lamps of the ship go out from the stern to the bow, and come back from the bow after the shot
    let e = u < 0 ? ease(.1, S.strain * .92, s) : 1 - ease(S.burn + 2.2, S.burn + 5.5, u); if (o.steps) { const z = e * o.steps; e = (Math.floor(z) + ease(.82, 1, z % 1)) / o.steps; } gl.from = len[0] - 20; gl.to = s > 0 ? mix(len[0] - 20, len[1] + 60, e) : len[0] - 30; throttle(g, 1 - .9 * night); if (w > HIT) throttle(a, Math.exp(-(w - HIT) * 3)); gl.soot = u < 0 ? .25 * (q.load || 0) : u < S.burn ? .3 + .7 * sat(u / S.burn) : 1; /* what the shot burned stays black after the metal is cold */ f.give(g, gl);
    // the light goes through the target: it shines in the slot, on both sides of the hull, and out of the seams between
    if (w > HIT) for (const q of cuts) throttle(q.a, Math.exp(-(w - HIT) * 3)); cuts.forEach((q, i) => { const tl = tls[i], z = q.path; tl.beam = on ? fire * glare * (o.shine ?? 34) : 0; tl.at.copy(z.b).addScaledVector(D, q.R * 1.4); tl.orb = on ? fire * glare * 30 : 0; tl.oc = FLAME; tl.soft = r * 4; tl.hot = 0; if (o.ruin && w > HIT) { tl.hot = 2.1 * sat((w - HIT) * 2.5) * Math.exp(-Math.max(0, w - HIT - .95) * 2.6); tl.melt = q.R + (q.far || 0) * 1.3 * sat((w - HIT) / o.ruin); /* what the front has passed is white, then orange, then dead metal */ } tl.in = on ? fire * glare * 1.1 * sat((w - HIT) * 2.2) : 0; tl.glow = q.R * mix(1.2, 3, sat((w - HIT) / 1.4)); tl.from = -1e4; tl.to = w > HIT + .5 ? 1e4 : -1e4; o.inside?.(eye, w, tl, i); f.give(q.a, tl); });
    o.mark?.(eye, t, w, u, q); sg.end(); fx.end();
    const jolt = u > 0 ? .011 * Math.exp(-u * 3.4) + .0022 * fire : .0016 * (q.load || 0) ** 2; if (!o.still_) f.shake(jolt * (o.jolt ?? 1)); };
  const v = f.view(); v.cues = o.cues; return v;
}
const FLAME = [1.5, .86, .42];
// a camera at p from place o, that looks at q from place o
export const cam = (f, o, x, y, z, u, v, w, fov) => f.look(o.x + x, o.y + y, o.z + z, o.x + u, o.y + v, o.z + w, fov);

// c1. The gun is as long as the ship. Rings of light run to the bow in step, as on a parade. Then one ring is not in step any more
const parade = (ctx) => duel(ctx, {
  cues: '.4-4.95 strain~ .5; .8-4.95 rumble .4; 4.95 surge-strain .9; 4.95 surge-hush .8; 5.3 surge-fire 1; 5.36 inside .5 .4; 5.5-9 lance .8; 9.15 surge-bite 1 .3; 9.45 broken .6 .3; 12.2 surge-cool .7 -.1; 13.5-16 strain1~ .3',
  film: { loop: 20, still: 7.6, fov: 40, sky: { a: '#080706', b: '#4a3820', c: '#1a2a40', dust: .65 }, sun: 1.2, fill: 1.3 }, gun: ['gfd', 'B', 'ship3'], prey: ['mma', 'P', 'ship3'], place: { p: [1900, -60, -260], yaw: -1.15, roll: .25, pit: .06 }, aim: [60, 0, 0], at: .4,
  shot: { r: 13, c: [1.5, .86, .26], strain: 4.6, hold: .3, burn: 3.8, fade: 4, seed: 5, ring: 1, calm: .65, sign: 'ring' }, push: 40, wound: [1.5, 4], tear: 20, kick: 230, wide: 260, back: 420, soft: 5,
  before: ({ S }, t, w, u, q, gl) => { // seven rings for the length of the ship. The one that is out of step starts at two thirds of the strain, runs back from the bow, and what it passes opens
    const s = w - .4, k = sat(s / S.strain), p = 210 * (s * .55 + s * s * .16), late = s - S.strain * .56; RING[0] = p % 210; RING[2] = u < 0 ? 2.2 * ease(0, .5, k) * (q.held ? 0 : 1) : 1.6 * (q.fire || 0); RING[3] = late > 0 ? mix(690, -260, ease(0, S.strain * .44, late)) + 26 * Math.sin(late * 21) : 1e5; gl.ring = RING; gl.rogue = late > 0 && u < 0 && !q.held ? .8 + 1.3 * sat(late) : u > 0 && u < S.burn ? 1.2 * (q.fire || 0) : 0; if (u > 0) gl.ring[3] = 520 - 190 * u; S.ring = u > 0 ? 40 + 330 * u + 60 * Math.sin(u * 5) : 1; gl.seams *= .8; gl.melt = 22; },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(-420, 190, ease(0, .9, k)), mix(250, 70, k), mix(640, 230, k), mix(-520, -70, ease(0, .9, k)), -10, -20, 44); return 'gun'; }],
    [5.28, ({ f, m }, k) => { cam(f, m.p, mix(190, 230, k), mix(-60, -80, k), mix(330, 420, k), mix(20, 60, k), 30, 0, 52); return 'gun'; }],
    [6.0, ({ f, m, hit }, k) => { f.look(mix(700, 780, k), 420, 1250, mix(m.p.x, hit.x, .42), 0, -90, 58); return 'both'; }],
    [6.8, ({ f, hit }, k) => { cam(f, hit, mix(880, 920, k), mix(270, 230, k), mix(560, 600, k), 230, -10, -30, 50); return 'prey'; }],
    [8.2, ({ f, hit }, k) => { cam(f, hit, mix(300, 380, k), mix(230, 200, k), mix(640, 700, k), 130, -10, -10, 48); return 'prey'; }],
    [10.2, ({ cuts }, k) => { cuts[0].through(mix(560, 620, k), 0, mix(6, -4, k), 32); return 'prey'; }],
    [12.2, ({ f, m }, k) => { cam(f, m.p, mix(150, 190, k), mix(60, 84, k), mix(190, 250, k), -90, -10, 0, 44); return 'gun'; }],
    [15.8, ({ f, m, hit }, k) => { f.look(mix(-900, -960, k), 520, mix(1100, 1180, k), mix(m.p.x, hit.x, .45), 0, -100, 46); return 'both'; }]],
});

// c2. Cold and exact. Nothing on this gun looks wild. What is near it shows what it holds back
const particle = (ctx) => duel(ctx, {
  cues: '.7-4.05 strain~ .5; 1.4 power2~ .5; 1.6-4.05 rumble .4; 4.05 surge-strain .9; 4.05 surge-hush .8; 4.36 surge-fire 1; 4.36 particle2 .5; 4.42 inside .5 .4; 4.6-6.8 particle .7; 6.92 surge-bite 1 .3; 7.2 broken .6 .3; 10.3 surge-cool .8 -.1; 15.4 power~ .3',
  film: { loop: 17, still: 6.05, fov: 40, sky: { a: '#04070c', b: '#1c2a3c', c: '#16324a', dust: .6 }, sun: 1.25, fill: 1.4 }, gun: ['nmb', 'P', 'ship4'], prey: ['exu', 'P', 'role5'], place: { p: [1150, 40, -120], yaw: 1.9, roll: .35, pit: .1 }, aim: [20, 0, 0], at: .7,
  shot: { c: [.30, .60, 1.5], strain: 3.4, hold: .26, burn: 3.4, seed: 3, coat: .55, sign: 'edge' }, push: 30, shiver: .6, wound: [1.6, 4.2], tear: 15, kick: 190,
  before: (e, t, w, u, q, gl) => { gl.bend = u < 0 ? .25 * (q.load || 0) : 1.5 * (q.fire || 0); gl.seams *= 1.25; },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(96, 60, k), mix(34, 16, k), mix(150, 104, k), mix(-70, -26, k), -4, 0, 42); return 'gun'; }],
    [4.33, ({ f, m }, k) => { cam(f, m.p, mix(118, 150, k), mix(26, 40, k), mix(235, 300, k), mix(40, 70, k), 6, 0, 50); return 'gun'; }],
    [5.1, ({ f, m, hit }, k) => { f.look(mix(330, 380, k), 190, 640, mix(m.p.x, hit.x, .44), 0, -60, 56); return 'both'; }],
    [5.75, ({ f, hit }, k) => { cam(f, hit, mix(520, 540, k), mix(110, 96, k), mix(300, 330, k), 130, 0, 0, 46); return 'prey'; }],
    [7.2, ({ f, hit }, k) => { cam(f, hit, mix(60, 120, k), mix(140, 110, k), mix(380, 440, k), 60, 0, -10, 46); return 'prey'; }],
    [8.9, ({ cuts }, k) => { cuts[0].through(mix(330, 380, k), 0, mix(5, -3, k), 27); return 'prey'; }],
    [10.2, ({ f, m }, k) => { cam(f, m.p, mix(70, 84, k), 22, mix(96, 120, k), -34, -4, 0, 42); return 'gun'; }],
    [13.4, ({ f, m, hit }, k) => { f.look(mix(-560, -600, k), 260, mix(560, 600, k), mix(m.p.x, hit.x, .5), 0, -80, 44); return 'both'; }]],
});

// c3. An old gun, far over its limit. The vents open one after the other, the plates bend, and the lamps go out one part after the other
const BURST = { r: 1.3, v: 66, angle: .3, amount: 2, dur: 2.9, life: .5, heat: 1.9, color: [.6, .4, .3], reach: 34, reachMax: 70, seed: 1 };
const VENT = { r: 1.6, v: 60, angle: .22, amount: 1.7, dur: 9, life: 1.6, color: [.8, .6, .44], glow: .1, reach: 40, reachMax: 120, seed: 1 };
const oldGun = (ctx) => duel(ctx, {
  cues: '.5-4.65 strain3~ .5; 1.4 vent .5 -.3; 2.3 seize~ .5; 2.6 vent .6 -.2; 4.65 surge-strain .9; 4.65 surge-hush .8; 4.98 surge-fire 1; 4.98 heatx .5; 5.05 inside .5 .4; 5.2-8.6 heat2 .7; 8.8 surge-bite 1 .3; 9.1 broken .6 .3; 11 surge-cool .8 -.1; 11.6-14.4 vent .4',
  film: { loop: 18.5, still: 7.2, fov: 40, sky: { a: '#080605', b: '#4a2a1c', c: '#182a3c', dust: .7 }, sun: 1.2, fill: 1.4 }, gun: ['exu', 'P', 'ship2'], prey: ['gfd', 'A', 'ship2'], kinds: ['spine', 'beam'], place: { p: [980, 30, -120], yaw: 1.85, roll: .3, pit: .08 }, aim: [10, 0, 0], at: .5,
  shot: { r: 5.4, c: [1.5, .46, .12], strain: 4.2, hold: .28, burn: 3.8, fade: 3.6, seed: 9, coat: 1.25, calm: .9, sign: 'heat', lip: 2.4 }, ember: 1.6, push: 22, wound: [2.6, 6], tear: 13, kick: 160, wide: 130, back: 190, soft: 5, steps: 7, shiver: .7,
  before: (e, t, w, u, q, gl) => { const k = ease(1.2, 4.2, w - .5); gl.bend = u < 0 ? 1.0 * k * (.6 + .4 * (q.load || 0)) : 1.3 + 2 * Math.min(1, u * 3) * (.75 + .25 * Math.sin(u * 11)) * Math.exp(-Math.max(0, u - e.S.burn) * 1.2); gl.hot *= u < 0 ? 3.4 : 1; gl.melt = u < 0 ? 26 : 21; gl.seams *= .55; },
  mark: ({ f, S, skin }, t, w, u, q) => { const g = f.vfx?.gas; if (!g?.now) return; if (u > 0 && u < S.burn + 2) for (let i = 0; i < 6; i++) { const s = skin[(i * 7 + 4) % skin.length], v = u - i * .16; if (s && v > 0) { BURST.seed = i + 11; BURST.v = 48 + 12 * (i % 3); BURST.dur = S.burn - i * .16; g.now(s.p, s.n, v, BURST); } } for (let i = 0; i < 7; i++) { const s = skin[(i * 5 + 2) % skin.length], a = w - .5 - S.strain * (.2 + i * .1); if (!s || a < 0) continue; VENT.seed = i + 2; VENT.v = 46 + 9 * i; g.now(s.p, s.n, a, VENT); if (!q.held) f.fx.puff(s.p.x, s.p.y, s.p.z, 5, 1.4 * Math.exp(-a * .3), .5 * Math.exp(-a * .3), .12); } },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(-150, 34, k), mix(56, 30, k), mix(170, 92, k), mix(-150, -36, k), -4, 0, 42); return 'gun'; }],
    [4.98, ({ f, m }, k) => { cam(f, m.p, mix(96, 120, k), mix(34, 44, k), mix(170, 215, k), mix(18, 40, k), 0, 0, 50); return 'gun'; }],
    [5.8, ({ f, m, hit }, k) => { f.look(mix(330, 370, k), 170, 560, mix(m.p.x, hit.x, .46), 0, -60, 54); return 'both'; }],
    [6.5, ({ f, hit }, k) => { cam(f, hit, mix(410, 430, k), mix(110, 96, k), mix(270, 300, k), 100, 0, 0, 48); return 'prey'; }],
    [7.7, ({ f, hit }, k) => { cam(f, hit, mix(70, 120, k), mix(130, 110, k), mix(330, 380, k), 50, 0, -10, 46); return 'prey'; }],
    [9.4, ({ cuts }, k) => { cuts[0].through(mix(290, 330, k), 0, mix(5, -3, k), 30); return 'prey'; }],
    [11.0, ({ f, m }, k) => { cam(f, m.p, mix(50, 66, k), 24, mix(70, 92, k), -30, -4, 0, 42); return 'gun'; }],
    [14.6, ({ f, m, hit }, k) => { f.look(mix(-420, -450, k), 230, mix(520, 560, k), mix(m.p.x, hit.x, .46), 0, -60, 44); return 'both'; }]],
});

// l1. The throat is held by muscle. It burns while it holds, and it does not let go
const FIRE = { r: 1, v: 20, angle: .4, amount: 1.6, dur: 8, life: .6, heat: 1.75, color: [.5, .42, .36], reach: 22, reachMax: 60, seed: 1 };
// the ship of this film has a living throat. The ship of the fleet keeps its steel muzzle
const LIVING = { id: 'throat', build(make) { THROAT.on = true; try { make(); } finally { THROAT.on = false; } } };
const throat = (ctx) => { let T = null, K = null; const n = 15; return duel(ctx, {
  cues: '.4-4.25 strain3 .5; 1.2-4.25 rumble .4; 4.25 surge-strain .9; 4.25 surge-hush .8; 4.54 surge-fire 1; 4.54 plasma2 .5; 4.6 inside .5 .4; 4.8-7.4 lance .8; 7.6 surge-bite 1 .3; 7.9 broken .6 .3; 10.5 surge-cool .7 -.1; 11-14 strain1 .3',
  film: { loop: 18, still: 6.6, fov: 40, sky: { a: '#060806', b: '#2c3a24', c: '#2a2038', dust: .7 }, sun: 1.2, fill: 1.4 }, gun: ['mma', 'P', 'ship2'], own: LIVING, prey: ['spc', 'A', 'ship2'], place: { p: [900, -30, -130], yaw: -1.2, roll: .3, pit: -.05 }, aim: [0, 0, 0], at: .4,
  shot: { r: 7.6, c: [.74, 1.22, .46], strain: 3.9, hold: .24, burn: 3.1, fade: 4, seed: 7, coat: 1.5, calm: .8, sign: 'wet' }, ember: 1.0, push: 24, wound: [1.6, 4.4], tear: 18, kick: 210, wide: 150, back: 120, soft: 5, shiver: .8,
  events: (e) => { T = new Tendrils(e.f, n + 4); K = caps(e.f, n); },
  mark: ({ f, sg, m, skin, S, r: r0 }, t, w, u, q) => { const r = r0 * .8; T.begin(); const s = w - .4, hold = u < 0 ? ease(.3, S.strain * .8, s) : 1, burn = u < 0 ? 0 : sat(u / S.burn), cool = u < S.burn ? 0 : 1 - Math.exp(-(u - S.burn) * .35);
    for (let i = 0; i < n; i++) { const g = (i + .3 * rnd(i)) / n * 6.283, pull = hold * (1 - .6 * cool) * (.8 + .2 * Math.sin(w * 9 + i * 2.1) * (.3 + (q.load || 0))), out = 2 + .2 * rnd(i + 4), l = r * (11 + 5 * rnd(i + 8)), sn = i % 4 === 1 && u > S.burn * .55 ? ease(0, .5, u - S.burn * .55 - i * .06) : 0, tw = .5 * Math.sin(w * (u > 0 && u < S.burn ? 23 : 2.2) + i * 1.7) * (u > 0 && u < S.burn ? .35 : .5);
      at(m, -l * (1 + .5 * rnd(i)), r * 2.2, g, A); at(m, -l * .55, r * (3.5 - 1.3 * pull + 2 * sn), g + .5 * (rnd(i + 2) - .3), B); /* the caps stand round the light like the claws of a ring, points to the front and in */ at(m, r * (.7 * (i % 2) - 1.5) - sn * r * 7, r * (3.7 - .8 * pull + 5 * sn), g + (i % 3 - 1) * .10 + tw * .1, C); at(m, r * (mix(.1, .9, pull) + .7 * (i % 2)) - sn * r * 12, r * mix(3.7, out, pull) + sn * r * (7 + 2 * tw), g + (i % 3 - 1) * .13 + tw * .12, D);
      cap(K, i, C, D, r * .8, u < 0 ? .5 * (q.load || 0) : cool === 0 ? 1 : Math.exp(-(u - S.burn) * .5)); /* the light jumps from each cap to the beam that it holds */ const kc = (u < 0 ? .5 * (q.load || 0) * hold : (q.fire || 0)) * (1 - sn); if (kc > .02 && !q.held) { const c = S.c; at(m, r * 2.6, r * .75, g + .5 + .35 * Math.sin(w * 5 + i), B3); E.copy(D).addScaledVector(F.subVectors(D, C).normalize(), r * .5); A2.copy(E).lerp(B3, .4).addScaledVector(m.d, r * .3); B2.copy(E).lerp(B3, .75).addScaledVector(m.d, r * .1); sg.thread(E, A2, B2, B3, r * .2, r * .07, c, kc * 1.5, r * .06, i * 7, .5); }
      T.put(A, B, C, D, r * (.38 + .55 * rnd(i + 11) ** 2), r * .12, pull, i + 3, .2 + s * .2, u < 0 ? .5 * (q.load || 0) : burn > 0 && cool === 0 ? 1.15 + .8 * burn : 1.9 - .8 * cool); if (u > .3 && i % 3 === 0 && f.vfx?.gas?.now) { FIRE.seed = i + 1; FIRE.r = r * .14; f.vfx.gas.now(D, P.copy(D).sub(C).normalize(), u - .3 - i * .05, FIRE); } }
    T.end(); K.instanceMatrix.needsUpdate = K.geometry.attributes.heat.needsUpdate = true; },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(84, 96, k), mix(-24, 14, k), mix(104, 72, k), mix(-34, -8, k), 0, 0, 42); return 'gun'; }],
    [4.5, ({ f, m }, k) => { cam(f, m.p, mix(70, 96, k), mix(38, 52, k), mix(180, 220, k), mix(24, 46, k), 0, 0, 50); return 'gun'; }],
    [5.4, ({ f, m, hit }, k) => { f.look(mix(260, 300, k), -120, 620, mix(m.p.x, hit.x, .46), 0, -60, 54); return 'both'; }],
    [6.0, ({ f, hit }, k) => { cam(f, hit, mix(560, 590, k), mix(170, 150, k), mix(420, 450, k), 140, 0, -10, 48); return 'prey'; }],
    [7.1, ({ f, hit }, k) => { cam(f, hit, mix(170, 230, k), mix(150, 130, k), mix(440, 500, k), 70, 0, 0, 46); return 'prey'; }],
    [8.8, ({ cuts }, k) => { cuts[0].through(mix(380, 430, k), 0, mix(5, -3, k), 30); return 'prey'; }],
    [10.5, ({ f, m }, k) => { cam(f, m.p, mix(46, 60, k), 20, mix(66, 84, k), -18, 0, 0, 42); return 'gun'; }],
    [14.0, ({ f, m, hit }, k) => { f.look(mix(-380, -420, k), 240, mix(520, 570, k), mix(m.p.x, hit.x, .46), 0, -60, 44); return 'both'; }]],
}); };
// a cap of bone on the point of a tendril: a sleeve in three rings, and a claw that is open on the side of the beam. Its lip glows when it holds the light
const E = V(), F = V(), A2 = V(), B2 = V(), B3 = V(), M4 = new THREE.Matrix4(), QC = new THREE.Quaternion(), ONE3 = V(1, 1, 1);
const caps = (f, n) => { const pts = [[.30, -1.5], [.36, -1.42], [.37, -1.0], [.31, -.94], [.41, -.86], [.43, -.4], [.35, -.33], [.46, -.24], [.48, .22], [.40, .46], [.31, .5], [.26, .34], [.20, -.1], [0, -.2]].map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.LatheGeometry(pts, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .10 * Math.cos(a * 5) * sat(y + 1.2), tooth = y > .2 ? .55 * Math.max(0, Math.cos(a * 3)) ** 3 * Math.hypot(x, z) : 0; p.setXYZ(i, x * k, y + tooth * 1.4, z * k); } g.computeVertexNormals(); g.rotateZ(-Math.PI / 2); g.setAttribute('heat', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshStandardMaterial({ color: '#8b7f6b', roughness: .58, metalness: .12, side: THREE.DoubleSide }); mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float heat;varying float vHeat;varying vec3 vCap;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat=heat;vCap=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat;varying vec3 vCap;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat groove=smoothstep(.0,.05,min(abs(vCap.x+.95),abs(vCap.x+.31))),rr=length(vCap.yz),ribs=.75+.25*sin(atan(vCap.z,vCap.y)*15.+vCap.x*6.);diffuseColor.rgb*=(.25+.75*groove)*ribs*mix(1.,.22,smoothstep(.05,.6,vCap.x));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.9,.72,.18)*vHeat*smoothstep(.25,.75,vCap.x)*(.4+.6*ribs)+vec3(.8,1.3,.5)*vHeat*2.*smoothstep(.36,.2,rr)*step(-.25,vCap.x);'); };
  const o = new THREE.InstancedMesh(g, mat, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; f.scene.add(o); f.loose.push(o); f.trash.push(g, mat); return o; };
const cap = (o, i, c, d, s, heat) => { F.subVectors(d, c).normalize(); QC.setFromUnitVectors(X, F); o.setMatrixAt(i, M4.compose(E.copy(d).addScaledVector(F, -s * .1), QC, ONE3.setScalar(s))); o.geometry.attributes.heat.setX(i, heat); };
// a place round the mouth: x along the shot, r to the side, g angle. For the parts of a gun that move with it
const at = (m, x, r, g, out) => { sides(m.d); return beside(m, m.d, x, r, g, out); };
// the same with the direction d, after sides(d)
const sides = (d) => { UP.set(0, 1, 0).addScaledVector(d, -d.y).normalize(); SIDE.crossVectors(d, UP); }, beside = (m, d, x, r, g, out) => out.copy(m.p).addScaledVector(d, x).addScaledVector(UP, Math.cos(g) * r).addScaledVector(SIDE, Math.sin(g) * r);

// l2. Many small ships give their light to one line. Some give too much
const many = (ctx) => { const L = [], N = SWARM, QT = new THREE.Quaternion(), FRAME = new THREE.Quaternion(); return duel(ctx, {
  cues: '.5-4.45 strain2 .5; 1-4.45 rumble .4; 4.45 surge-strain .9; 4.45 surge-hush .8; 4.76 surge-fire2 1; 4.76 particle2 .5; 4.82 inside .5 .4; 5-8.2 particle .7; 8.4 surge-bite 1 .3; 8.7 broken .6 .3; 11 surge-cool .7; 11.8-14.4 rumble .3',
  film: { loop: 18, still: 6.8, fov: 40, sky: { a: '#040808', b: '#1c3a3a', c: '#20283c', dust: .6 }, sun: 2.3, fill: 3.4 }, gun: ['asi', 'A', 'ship1'], prey: ['gfd', 'B', 'ship2'], kinds: ['spine'], place: { p: [1000, 10, -130], yaw: 1.95, roll: .3 }, aim: [0, 0, 0], at: .5,
  shot: { r: 5, c: [.26, 1.25, 1.05], strain: 4, hold: .26, burn: 3.6, fade: 3.8, seed: 4, coat: .5, calm: .85, sign: 'facet' }, push: 12, wound: [1.6, 5], tear: 15, kick: 190, wide: 150, back: 130, soft: 6, places: 26, dim: .82,
  crowd: async (e) => { for (let i = 0; i < N; i++) { const c = await e.f.extra('asi', 'A', 'ship1', { p: [0, 0, 0], burn: .35 }); c.g.updateMatrixWorld(true); const q = e.f.gun(c, 'spine'); const gun = q.p.clone(); L.push({ c, p: gun, dead: swarm(i, 0, c.g.position, c.g.quaternion, gun), now: V() }); } },
  mark: ({ f, sg, fx, m, S, r }, t, w, u, q) => { FRAME.setFromUnitVectors(X, m.d); /* the whole swarm hangs on the mouth that it feeds */ const s = w - .5, c = S.c, lit = u < 0 ? (q.load || 0) : q.fire * 2.4; if (lit > 0) { A.copy(m.p); A.x -= 20; f.vfx?.lamp?.(A, 9e4 * lit, c[0] * .6 + .3, c[1] * .6 + .3, c[2] * .6 + .3); } for (let i = 0; i < N; i++) { const o = L[i], d = s - o.dead, gone = d > 0 ? d : 0, late = sat((s - .3 - rnd(i) * 1.6) * 1.4); swarm(i, s, o.c.g.position, o.c.g.quaternion, o.p); o.c.g.position.applyQuaternion(FRAME).add(m.p); o.c.g.quaternion.premultiply(FRAME); o.c.power = gone ? 0 : .35; o.c.g.updateMatrixWorld(true); o.now.copy(o.p).applyQuaternion(o.c.g.quaternion).add(o.c.g.position);
      const near = Math.min(1, Math.max(0, 1 + d * 1.1)), k = late * (d > 0 ? Math.exp(-d * 7) : 1 + 3 * near * near) * (u < 0 ? (q.held ? 0 : .3 + .9 * (q.load || 0)) : q.fire * 1.6);
      if (k > .01) { A.copy(o.now).lerp(m.p, 1 / 3); B.copy(o.now).lerp(m.p, 2 / 3); sg.thread(o.now, A, B, m.p, r * .15 * (1 + near), r * .15, c, k * 1.1, 0, i + 3); /* a thin straight line from the gun of each small ship */ fx.puff(o.now.x, o.now.y, o.now.z, r * (.9 + 1.6 * near), c[0] * k * .4, c[1] * k * .4, c[2] * k * .4); }
      if (d > 0 && d < 1.6) { for (let j = 0; j < 7; j++) { const h = i * 13 + j; QT.set(rnd(h) - .5, rnd(h + 1) - .5, rnd(h + 2) - .5, .4).normalize(); A.set(1, 0, 0).applyQuaternion(QT).multiplyScalar(d * (9 + 26 * rnd(h + 3))).add(o.now); fx.bit(A.x, A.y, A.z, r * (.12 + .3 * rnd(h + 4) ** 2), h, d * 4, .8 * Math.exp(-d)); } if (d < .5) fx.puff(o.now.x, o.now.y, o.now.z, r * 5 * Math.exp(-d * 5), 1.6, 1.8, 1.7, 0, 0); } } },
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(150, 96, k), mix(70, 44, k), mix(250, 176, k), mix(-90, -50, k), 0, 0, 46); return 'gun'; }],
    [4.76, ({ f, m }, k) => { cam(f, m.p, mix(60, 90, k), mix(60, 76, k), mix(250, 290, k), mix(6, 30, k), 0, 0, 54); return 'gun'; }],
    [5.7, ({ f, m, hit }, k) => { f.look(mix(120, 160, k), 230, 720, mix(m.p.x, hit.x, .40), 0, -60, 54); return 'both'; }],
    [6.4, ({ f, hit }, k) => { cam(f, hit, mix(530, 560, k), mix(140, 120, k), mix(360, 390, k), 130, 0, 0, 48); return 'prey'; }],
    [7.5, ({ f, hit }, k) => { cam(f, hit, mix(90, 150, k), mix(160, 130, k), mix(420, 480, k), 60, 0, -10, 46); return 'prey'; }],
    [9.2, ({ cuts }, k) => { cuts[0].through(mix(360, 410, k), 0, mix(5, -3, k), 30); return 'prey'; }],
    [10.9, ({ f, m }, k) => { cam(f, m.p, mix(120, 150, k), mix(60, 74, k), mix(210, 250, k), -80, 0, 0, 44); return 'gun'; }],
    [14.4, ({ f, m, hit }, k) => { f.look(mix(-480, -520, k), 240, mix(540, 600, k), mix(m.p.x, hit.x, .46), 0, -60, 44); return 'both'; }]],
}); };

// a1. The strongest weapon. A thin line is there for a moment, through everything at once, and nothing seems to happen. A split second later the full force comes on the same line, and nothing is left of the ship but wreckage. FIRE is at 4.9 s, the force at 5.52 s
const lateLight = (ctx) => duel(ctx, {
  cues: '.4-4.35 strain .5; 1.4-4.35 bend .5; 4.35 surge-strain .9; 4.35 surge-hush .8; 4.9 strange .7; 5.52 surge-fire2 1; 5.52 surge-bite 1 .3; 5.56 particle2 .5; 5.6 inside .5 .4; 5.8-8.9 particle .7; 6.1 broken .8 .3; 6.7 broken .6 .4; 11.4 surge-cool .7; 12-15 bend .3',
  film: { loop: 19, still: 7.9, fov: 40, sky: { a: '#07060c', b: '#3a2a58', c: '#1c3050', dust: .8 }, sun: 1.2, fill: 1.4 }, gun: ['nmb', 'P', 'role8'], prey: ['exu', 'P', 'ship3'], place: { p: [1850, 20, -260], yaw: 1.95, roll: .3, pit: .05 }, aim: [40, 0, 0], at: .4,
  shot: { r: 13, c: [.62, .30, 1.5], strain: 4, hold: .5, burn: 4.2, late: .62, flash: .13, full: 2.5, fade: 4, seed: 6, sign: 'dark' }, push: 60, back: 330, soft: 5, wound: [3, 6.5], cuts: .5, ruin: 1.15, kick: 300, wide: 420,
  also: [{ ship: ['exu', 'P', 'role5'], behind: 900, turn: [-.5, 1.2, .1], cut: [[-12, 30, 0], [14, -30, 0]] }],
  before: (e, t, w, u, q, gl) => { gl.bend = .45 * (q.load || 0) + (u > 0 ? .6 * Math.exp(-u * .5) : 0); /* more, and the plates sink under the dark frame of the hull: black holes that nobody shot */ },
  mark: ({ fx, m, r }, t, w, u, q) => { if (u < 0 && q.load) fx.puff(m.p.x, m.p.y, m.p.z, r * (1 + 1.6 * q.load), 0, 0, 0, sat(q.load)); }, // the mouth takes light away before it gives any
  cams: [[0, ({ f, m }, k) => { cam(f, m.p, mix(330, 250, k), mix(150, 60, k), mix(430, 260, k), mix(20, 10, k), 0, 0, 46); return 'gun'; }],
    [4.88, ({ f, hit }, k) => { cam(f, hit, mix(700, 730, k), mix(330, 325, k), mix(1640, 1600, k), 60, -170, 0, 48); return 'prey'; }],
    [6.9, ({ f, m, hit }, k) => { f.look(mix(560, 620, k), 420, 1300, mix(m.p.x, hit.x, .55), 0, -100, 58); return 'both'; }],
    [7.9, ({ f, hit }, k) => { cam(f, hit, mix(1500, 1720, k), mix(420, 380, k), mix(1500, 1600, k), mix(420, 620, k), -60, -40, 52); return 'prey'; }],
    [9.7, ({ f, hit }, k) => { cam(f, hit, mix(-420, -360, k), mix(280, 240, k), mix(980, 900, k), mix(260, 420, k), 0, 0, 48); return 'prey'; }],
    [12.0, ({ f, m }, k) => { cam(f, m.p, mix(270, 300, k), 90, mix(260, 310, k), 20, 0, 0, 46); return 'gun'; }],
    [15.0, ({ f, m, hit }, k) => { f.look(mix(-560, -620, k), 520, mix(1100, 1180, k), mix(m.p.x, hit.x, .46), 0, -100, 46); return 'both'; }]],
});

export const surge = { id: 'surge', group: 'combat', name: 'Energy weapons', brief: 'Guns with more power than their ships can hold. First the ship gets dark. Then one straight line of light goes through the target and far on behind it, until the gun stops. The target drifts through the line and comes apart. The shot also burns the ship that fires. All numbers are samples.', dirs: { c: 'The gun is in control', l: 'The gun hurts its ship', a: 'Light that comes late' }, versions: {
  c1: ['Great lance', 'Golden Federation. The lance is as long as the ship. Rings of light run to the bow in step, until one ring is out of step. Good: it goes through the largest hull and out on the other side. Beaten by: a move to the side. The whole ship must turn to aim.', parade],
  c2: ['Heavy particle beam', 'No More Beyond. The gun takes all the power, and the lamps of its ship go out one after the other. Good: a thin line that goes through all armor and cuts the hull in two. What was inside comes out on the far side. Beaten by: an attack before the shot. The ship is dark for four seconds and cannot do anything else.', particle],
  c3: ['Old heat lance', 'Extrasolar Union. An old gun fires far over its limit. Vents open, plates bend, and the lamps go out, one part after the other. Good: it cuts for a long time and melts a wide slot. Beaten by: a ship that turns, so that the heat does not stay in one place.', oldGun],
  l1: ['Plasma throat', "Perdition's Reach. Living muscle holds the throat of the gun. It burns, and it does not let go. Its light is short and thick. Good: it needs no cooling and no repair yard. Beaten by: patience. After some shots the muscle is burned and the gun cannot aim.", throat],
  l2: ['Joined beam', 'Aggregate Super Intelligence. Many small ships give their light to one line. Those that give too much go out. Good: each ship is small and cheap. Beaten by: small guns. With each ship that you destroy, the line gets weaker.', many],
  a1: ['Late light', 'No More Beyond, with nevenite. The strongest weapon of all. A thin line goes through everything at once, and nothing seems to happen. A split second later the full force follows on the same line. Nothing larger than wreckage is left. Good: no armor and no size helps against it, and it also takes the ship behind. Beaten by: an attack while it gets its charge. It needs four seconds, and its own ship is dark.', lateLight],
} };
