// How people, robots and machine bodies move. Pure numbers, no drawing: body.js draws what this file calculates.
// The frame of a figure: +x is forward, +y is up, +z is its right side, the soles stand on y = 0. Lengths in metres, angles in radians, time in seconds.
//   const r = new Rig(HUMAN)                         one skeleton
//   r.solve(pose, out, o)                            writes 12 numbers for each bone (three rows of a 3 x 4 matrix) into out from place o
//   magnetWalk(phase, gait), lope(), run(), stand(), float(), work() ...   give a pose for a phase (0 to 1) of their cycle
// pose: { hip: [x, y, z], turn: [yaw, pitch, roll] of the pelvis, bend: [yaw, pitch, roll] of the whole back, look: [yaw, pitch] of the head,
//         hand: [right, left], foot: [right, left], gear: turns of the two joints of a machine on the back }
//   hand: { p: the wrist, out: the way of the elbow, d: the way of the fingers, n: the way the palm looks, grip: 0 open to 1 closed }
//   foot: { p: the ball of the foot on the ground, peel: how far the heel is up (angle), yaw, out: the way of the knee, roll }
const { sin, cos, PI, min, max, abs, hypot, acos, sqrt, floor } = Math, TAU = PI * 2;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, fract = (x) => x - floor(x);
// turns are 3 x 3 matrices, by rows
export const turnY = (a) => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, turnX = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, turnZ = (a) => { const c = cos(a), s = sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
export const mm = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]; return o; };
export const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], flip = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const spin = (axis, a) => { const [x, y, z] = unit(axis), c = cos(a), s = sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
// yaw to the right hand rule about y, pitch > 0 leans forward (+x goes down), roll > 0 leans to the right side
export const euler = ([yaw = 0, pitch = 0, roll = 0]) => mm(turnY(yaw), mm(turnZ(-pitch), turnX(roll)));
const frame = (x, y) => { const X = unit(x), Z = unit(cross(X, y)), Y = cross(Z, X); return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]; }; // columns X, Y, Z
const between = (a0, b0, a1, b1) => mm(frame(a1, b1), flip(frame(a0, b0)));
// half of a turn, for the helper bones that keep the volume of an elbow and a knee
export const half = (m, k = .5) => { const c = clamp((m[0] + m[4] + m[8] - 1) / 2, -1, 1), a = acos(c); if (a < 1e-4) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const ax = [m[7] - m[5], m[2] - m[6], m[3] - m[1]]; return len(ax) < 1e-6 ? spin([1, 0, 0], a * k) : spin(ax, a * k); };

// ---------- the skeleton. Names of the bones; R and L follow each other
const SIDE = ['clav', 'shH', 'uarm', 'elH', 'farm', 'hand', 't1', 't2', 'i1', 'i2', 'm1', 'm2', 'r1', 'r2', 'l1', 'l2', 'hipH', 'thigh', 'knH', 'shin', 'foot', 'toe'];
export const BONES = ['hip', 'waist', 'chest', 'neck', 'head', ...SIDE.map((s) => s + 'R'), ...SIDE.map((s) => s + 'L'), 'gear1', 'gear2'], B = Object.fromEntries(BONES.map((n, i) => [n, i])), NB = BONES.length;
const FINGERS = ['i', 'm', 'r', 'l'];
// Measures of an adult of 1.80 m: the head is 0.235 m high, so the body is 7.7 heads. arm: the way of the arm in the rest shape (down and out)
export const HUMAN = { hip: .955, waist: 1.07, chest: 1.23, neck: 1.5, head: 1.575, top: 1.8, clav: [0, 1.445, .04], sh: [-.005, 1.44, .188], arm: 40 * PI / 180, up: .3, fore: .258, palm: .092, hipz: .093, hipy: .925, leg: .055, thigh: .43, shin: .41, ball: [.135, .012], heel: -.065, ankle: .085,
  knuckle: [[.033, .094], [.011, .098], [-.011, .094], [-.031, .086]], finger: [[.044, .036], [.049, .04], [.045, .037], [.034, .03]], thumb: { at: [.03, .028], d: [.62, .78], l: [.046, .032] },
  limit: { elbow: [.03, 2.5], knee: [.02, 2.4], reach: .985 } };
export class Rig {
  constructor(S = HUMAN) {
    this.S = S; const P = this.rest = Array.from({ length: NB }, () => [0, 0, 0]), put = (n, p) => { P[B[n]] = p; }; put('hip', [0, S.hip, 0]); put('waist', [-.01, S.waist, 0]); put('chest', [-.01, S.chest, 0]); put('neck', [-.012, S.neck, 0]); put('head', [0, S.head, 0]);
    this.side = [1, -1].map((s) => { const n = s > 0 ? 'R' : 'L', Z = ([x, y, z]) => [x, y, z * s], D = [0, -cos(S.arm), sin(S.arm) * s], sh = Z(S.sh), el = add(sh, mul(D, S.up)), wr = add(el, mul(D, S.fore)), N = unit(cross([1, 0, 0], D)).map((v) => v * -s), at = (x, l) => add(add(wr, mul(D, l)), [x, 0, 0]); // N: where the palm looks, to the body
      const hp = Z([0, S.hipy, S.hipz]), G = [0, -cos(S.leg), sin(S.leg) * s], kn = add(hp, mul(G, S.thigh)), an = add(kn, mul(G, S.shin)); put('clav' + n, Z(S.clav)); for (const q of ['shH', 'uarm']) put(q + n, sh); for (const q of ['elH', 'farm']) put(q + n, el); put('hand' + n, wr);
      FINGERS.forEach((f, i) => { const [x, l] = S.knuckle[i]; put(f + 1 + n, at(x, l)); put(f + 2 + n, at(x, l + S.finger[i][0])); }); const T = S.thumb, td = unit(add([T.d[0], 0, 0], mul(D, T.d[1]))), t0 = add(at(...T.at), mul(N, .012)); put('t1' + n, t0); put('t2' + n, add(t0, mul(td, T.l[0])));
      for (const q of ['hipH', 'thigh']) put(q + n, hp); for (const q of ['knH', 'shin']) put(q + n, kn); put('foot' + n, an); const ball = [an[0] + S.ball[0], S.ball[1], an[2]]; put('toe' + n, ball); return { s, n, D, N, G, td, sh, el, wr, hp, kn, an, ball }; });
    (S.gear || [[0, S.chest, 0], [0, S.chest, 0]]).forEach((p, i) => put('gear' + (i + 1), p)); // two joints of a machine on the back
    this.R = Array.from({ length: NB }, () => [1, 0, 0, 0, 1, 0, 0, 0, 1]); this.P = P.map((p) => [...p]); this.bent = {}; }
  solve(q, out, o = 0) {
    const { S, rest: P0, R, P, side } = this, set = (n, r, p) => { R[B[n]] = r; P[B[n]] = p; }, from = (a, n) => add(P[B[a]], mv(R[B[a]], sub(P0[B[n]], P0[B[a]]))), I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const Rh = euler(q.turn || []), hip = q.hip ? [q.hip[0], q.hip[1], q.hip[2]] : P0[0], b = q.bend || [0, 0, 0]; set('hip', Rh, hip); const third = euler([b[0] * .3, b[1] * .4, b[2] * .4]), rest = euler([b[0] * .7, b[1] * .6, b[2] * .6]); set('waist', mm(Rh, third), from('hip', 'waist')); set('chest', mm(R[B.waist], rest), from('waist', 'chest'));
    const l = q.look || [0, 0], C = R[B.chest]; set('neck', mm(C, euler([l[0] * .4, l[1] * .4, 0])), from('chest', 'neck')); set('head', mm(R[B.neck], euler([l[0] * .6, l[1] * .6, 0])), from('neck', 'head'));
    side.forEach((g, i) => { const { s, n } = g, h = q.hand[i], f = q.foot[i], nm = (x) => x + n;
      // the shoulder blade follows a hand that goes up or far forward
      const sh0 = from('chest', nm('uarm')), t0 = sub(h.p, sh0), loc = mv(flip(C), t0), far = clamp((len(t0) - .4) / .2), lift = clamp(loc[1] / .5, -.15, 1) * .3 + (h.shrug || 0); set(nm('clav'), mm(C, mm(turnX(-s * lift), turnY(s * clamp(loc[0] / .6, -.3, 1) * .28 * (.4 + .6 * far)))), from('chest', nm('clav')));
      const Rc = R[B[nm('clav')]], sh = from(nm('clav'), nm('uarm')), arm = this.reach(sh, h.p, h.out || mv(C, [-.5, -.75, .5 * s]), S.up, S.fore, S.limit.elbow, g.D, [1, 0, 0], -1); this.bent[nm('el')] = arm.bend;
      set(nm('uarm'), arm.a, sh); set(nm('shH'), mm(half(mm(arm.a, flip(Rc)), .5), Rc), sh); const el = add(sh, mul(arm.d1, S.up)), wr = add(el, mul(arm.d2, S.fore));
      const hd = h.d ? unit(h.d) : arm.d2, hn = h.n || mv(arm.b, g.N), Rw = between(g.D, g.N, hd, hn); // the forearm takes half of the twist of the hand
      const flat = between(g.D, mv(flip(arm.b), mv(Rw, g.N)), g.D, g.N), tw = half(flip(flat), .5); set(nm('farm'), mm(arm.b, tw), el); set(nm('elH'), mm(half(mm(arm.b, flip(arm.a))), arm.a), el); set(nm('hand'), Rw, wr);
      const G = h.grip ?? .3, ax = cross(g.D, g.N), curl = (k) => spin(ax, k); FINGERS.forEach((x, j) => { const e = h.point && !j ? .12 : G + (j - 1.5) * .05 * (1 - G); const r1 = mm(Rw, curl(e * 1.35 + .04)); set(nm(x + 1), r1, from(nm('hand'), nm(x + 1))); set(nm(x + 2), mm(r1, curl(e * 1.75 + .06)), from(nm(x + 1), nm(x + 2))); });
      const ta = cross(g.td, g.N), T1 = mm(Rw, mm(spin(g.D, -s * (.2 + .7 * (h.oppose ?? G))), spin(ta, .1 + .3 * G))); set(nm('t1'), T1, from(nm('hand'), nm('t1'))); set(nm('t2'), mm(T1, spin(ta, .15 + .75 * G)), from(nm('t1'), nm('t2')));
      // the leg: the ball of the foot is the place that stays on the ground, the heel can come up
      const hp = from('hip', nm('thigh')), Ry = f.r || mm(turnY(-(f.yaw || 0) * s), turnX((f.roll || 0) * s)), Rf = mm(Ry, turnZ(-(f.peel || 0))), an = add(f.p, mv(Rf, sub(g.an, g.ball))), leg = this.reach(hp, an, f.out || mv(Ry, [1, 0, .12 * s]), S.thigh, S.shin, S.limit.knee, g.G, [-1, 0, 0], 1); this.bent[nm('kn')] = leg.bend;
      set(nm('thigh'), leg.a, hp); set(nm('hipH'), mm(half(mm(leg.a, flip(Rh))), Rh), hp); const kn = add(hp, mul(leg.d1, S.thigh)); set(nm('shin'), leg.b, kn); set(nm('knH'), mm(half(mm(leg.b, flip(leg.a))), leg.a), kn); set(nm('foot'), Rf, add(kn, mul(leg.d2, S.shin))); set(nm('toe'), f.peel > 0 && !f.free ? Ry : Rf, from(nm('foot'), nm('toe'))); });
    const e = q.gear || []; set('gear1', e[0] ? mm(C, e[0]) : C, from('chest', 'gear1')); set('gear2', e[1] ? mm(R[B.gear1], e[1]) : R[B.gear1], from('gear1', 'gear2'));
    if (out) for (let i = 0; i < NB; i++) { const r = R[i], p = sub(P[i], mv(r, P0[i])), k = o + i * 12; for (let a = 0; a < 3; a++) { out[k + a * 4] = r[a * 3]; out[k + a * 4 + 1] = r[a * 3 + 1]; out[k + a * 4 + 2] = r[a * 3 + 2]; out[k + a * 4 + 3] = p[a]; } }
    return this;
  }
  // two bones from a to t. out: where the middle joint goes. D: the way of the limb in the rest shape, F: the way it folds there (rest), s: not used by the numbers, it names the limb
  reach(a, t, out, l1, l2, [lo, hi], D, F) {
    let d = sub(t, a), L = len(d) || 1e-6; const X = mul(d, 1 / L), far = sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * cos(lo)), near = sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * cos(hi)); this.miss = max(0, L - far); L = clamp(L, near, far);
    let Y = sub(out, mul(X, dot(out, X))); if (len(Y) < 1e-5) Y = cross(X, [0, 0, 1]); Y = unit(Y); const c1 = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s1 = sqrt(1 - c1 * c1), d1 = add(mul(X, c1), mul(Y, s1)), m = mul(d1, l1), d2 = unit(sub(mul(X, L), m)), ax = unit(cross(D, F)), hinge = unit(cross(d1, mul(Y, -1)).map((v, i) => v || 0)), H = len(cross(d1, d2)) > 1e-3 ? unit(cross(d1, d2)) : hinge;
    return { d1, d2, a: between(D, ax, d1, H), b: between(D, ax, d2, H), bend: acos(clamp(dot(d1, d2), -1, 1)), miss: this.miss }; }
  at(n, p = [0, 0, 0]) { return add(this.P[B[n]], mv(this.R[B[n]], p)); } // a point that is fixed to a bone, p from the joint in the rest shape
  world(n, p) { return add(this.P[B[n]], mv(this.R[B[n]], sub(p, this.rest[B[n]]))); } // the same, p in the rest shape
  dir(n, d) { return mv(this.R[B[n]], d); }
}

// ---------- poses. Each returns a complete pose. o.lean, o.look and others are added by the caller
const HIP = (S) => S.hip, feet = (S) => [1, -1].map((s) => ({ p: [S.ball[0] - .01, S.ball[1], s * (S.hipz + .035)], yaw: .12, peel: 0 }));
// how a body without weight rests: knees and hips bent, the arms float in front of the chest, the head is a little down (NASA-STD-3000, neutral body posture)
const loose = (S, s, k = 0, w = 0) => ({ p: [.31 + .03 * k, S.sh[1] - .27 + .03 * w, s * (S.sh[2] + .06 + .02 * w)], out: [-.45, -.55, .75 * s], d: unit([.72, .12, -.28 * s]), n: unit([.1, -.75, -.6 * s]), grip: .34 });
export function stand(t = 0, S = HUMAN, o = {}) { const b = sin(t * TAU), q = { hip: [-.02, S.hip - .006, .012 * b], turn: [0, .02, 0], bend: [.02 * b, .02 + .012 * sin(t * TAU * 3), 0], look: [.12 * sin(t * TAU + 1), .03], foot: feet(S), hand: [1, -1].map((s) => ({ p: [.035, S.hipy + .015, s * (S.sh[2] + .1)], out: [-1, 0, .25 * s], d: [.12, -1, -.06 * s], n: [0, 0, -s], grip: .32 })) }; return Object.assign(q, o); }
export function float(t = 0, S = HUMAN) { const a = t * TAU, b = sin(a), c = sin(a * 2 + 1); return { hip: [0, S.hip + .01 * b, 0], turn: [0, .12 + .02 * c, .02 * b], bend: [.03 * b, .2 + .02 * c, 0], look: [.18 * b, .1], hand: [1, -1].map((s) => loose(S, s, sin(a + s), c)), foot: [1, -1].map((s) => ({ p: [-.1 + .03 * sin(a + s), S.ball[1] + .13 + .015 * c, s * (S.hipz + .05)], peel: .42, free: 1, out: [1, .1, .3 * s] })) }; }
// Walk with magnet boots on a deck without weight. One boot always holds. The free boot peels off from the heel (the edge breaks the field with less force than a straight pull), swings low and is set down flat.
// The body does not fall from step to step as on Earth. The legs push and brake its mass: it leads over the boot that holds, and the hip goes down when the back leg pulls. The arms float.
// phase: 0 to 1 is one double step. MAG.way(S): metres in one double step
export const MAG = { stride: .5, hold: .66, up: .055, sec: 1.75, way: (o = MAG) => o.stride / o.hold };
export function magnetWalk(ph, S = HUMAN, o = MAG) {
  const H = o.hold, L = o.stride, a = ph * TAU, pull = (f) => smooth(H - .2, H - .02, f) * (1 - smooth(H - .02, H + .1, f)), fs = [fract(ph), fract(ph + .5)];
  const foot = fs.map((f, i) => { const s = i ? -1 : 1, on = f < H, u = on ? f / H : (f - H) / (1 - H), e = on ? u : u * u * u * (u * (6 * u - 15) + 10), x = on ? L * (.5 - u) : L * (e - .5), peel = on ? .5 * smooth(.76, 1, u) : .5 * (1 - smooth(.05, .5, u)) - .1 * smooth(.45, .75, u) * (1 - smooth(.8, 1, u));
    return { p: [x + S.ball[0] - .03, S.ball[1] + (on ? 0 : o.up * sin(PI * u) ** 1.4), s * (S.hipz + .03)], yaw: .1, peel, on, free: !on, out: [1, 0, .15 * s] }; });
  const work = pull(fs[0]) + pull(fs[1]), side = sin(a + .5), hip = [.045 + .022 * sin(a * 2 - 1.1), S.hip - .05 - .014 * work, .032 * side], tw = .1 * cos(a + .1);
  return { hip, turn: [tw * .6, .1 + .03 * work, -.03 * side], bend: [-tw * 1.3, .1 + .05 * work + .015 * sin(a * 2 - 2), .035 * side], look: [tw * .7, -.06], foot, hand: [1, -1].map((s, i) => { const k = -cos(a - .5) * s, h = loose(S, s, 0, sin(a * 2 - 1.8)); h.p = add(h.p, [hip[0] + .055 * k, -.05 + .012 * work, .02 * side]); return h; }) }; }
// Run in 1 g (corridors with weight). phase: one double step
export const RUN = { stride: .78, hold: .35, up: .3, sec: .72, way: (o = RUN) => o.stride / o.hold };
export function run(ph, S = HUMAN, o = RUN) {
  const H = o.hold, L = o.stride, a = ph * TAU, fs = [fract(ph), fract(ph + .5)], foot = fs.map((f, i) => { const s = i ? -1 : 1, on = f < H, u = on ? f / H : (f - H) / (1 - H), x = on ? L * (.5 - u) : L * (mix(-.5, .5, smooth(.02, .92, u)) + .1 * sin(PI * clamp((u - .55) / .45))), y = on ? 0 : o.up * (sin(PI * min(1, u * 1.35)) * .85 + .15 * sin(PI * u)) * (u < .74 ? 1 : 0) + (on || u < .74 ? 0 : .035 * sin(PI * (u - .74) / .26)); return { p: [x + .06, S.ball[1] + y, s * (S.hipz - .01)], yaw: .06, on, free: !on, peel: on ? .95 * smooth(.35, 1, u) : u < .5 ? mix(.95, 1.2, sin(PI * u)) : mix(1.2, -.12, smooth(.5, .9, u)) + .12 * smooth(.92, 1, u), out: [1, .15, .08 * s] }; });
  const side = sin(a + .35), up = -cos(a * 2 - 1.1) * .035, tw = .2 * cos(a + .15); return { hip: [0, S.hip - .061 + up, .018 * side], turn: [tw, .1, -.05 * side], bend: [-tw * 1.9, .1, .05 * side], look: [tw * .8, -.14], foot, hand: [1, -1].map((s) => { const k = -cos(a + .1) * s; return { p: [.17 + .2 * k, S.sh[1] - .3 + .1 * max(0, k), s * (.2 - .06 * max(0, k))], out: [-.8, -.75, .28 * s], d: unit([.75, .5 + .3 * k, -.35 * s]), n: [0, 0, -s], grip: .75 }; }) }; }
// The long low steps on a small moon: push off with one leg, a slow flight, land and take the mass with the knee. The flight is a true fall: o.g: m/s2, o.sec: time of a double step
export const LOPE = { stride: .62, hold: .2, sec: 3.4, up: .05, g: .6, way: (o = LOPE) => o.stride / o.hold };
export function lope(ph, S = HUMAN, o = LOPE) {
  const q = run(ph, S, o), a = ph * TAU, h = fract(ph * 2), H = o.hold * 2, T = o.sec / 2, tf = (1 - H) * T, v = o.g * tf / 2, air = h > H, u = air ? (h - H) / (1 - H) : h / H, y = air ? o.g * tf * tf / 2 * u * (1 - u) : -v * H * T / PI * sin(PI * u); q.hip = [0, S.hip - .045 + y, .015 * sin(a + .3)];
  for (const f of q.foot) if (!f.on) { f.p[1] += .5 * max(0, y) + .03 * sin(PI * u) * air; f.peel *= .55; } q.turn = [q.turn[0] * .5, .13, 0]; q.bend = [q.bend[0] * .4, .12, 0]; q.look = [0, -.1]; q.hand = [1, -1].map((s) => { const h2 = loose(S, s, 0, 0); h2.p = add(h2.p, [.08 * cos(a) * -s, -.03 + .5 * y, .06 * s]); return h2; }); return q; }
// Hands on a tool that points at a place. p: the grip in the frame of the figure, d: the way it points. The feet hold
export function work(t, S = HUMAN, o = {}) { const p = o.p || [.29, S.chest - .1, .07], d = unit(o.d || [1, -.35, 0]), a = t * TAU, j = [.003 * sin(a * 7), .004 * sin(a * 5 + 1), .003 * sin(a * 6 + 2)], g = add(p, j), side = unit(cross(d, [0, 1, 0])), up = cross(side, d);
  return { hip: [-.07, S.hip - .075 + .006 * sin(a), .01], turn: [.1, .12, 0], bend: [.08, .16 + .01 * sin(a * 2), 0], look: [-.1, .22 - d[1] * .3], foot: [{ p: [S.ball[0] - .2, S.ball[1], S.hipz + .07], yaw: .5 }, { p: [S.ball[0] + .14, S.ball[1], -S.hipz - .05], yaw: .05 }], hand: [{ p: add(g, mul(d, -.07)), out: [-.5, -.7, .65], d: unit(add(d, mul(up, -.45))), n: mul(side, -1), grip: .8 }, { p: add(add(g, mul(d, .14)), mul(side, -.03)), out: [-.1, -.8, -.6], d: unit(add(mul(d, .55), add(mul(side, .75), mul(up, .2)))), n: unit(add(up, mul(side, .25))), grip: .72 }] }; }
// Work without a floor. carry: the figure floats over a load and holds two grips on its top edge (y = 0 is that edge); push: it floats behind a load and holds it at chest height.
// The hands are the only contact, so the body hangs behind them and follows late: legs trail, small slow corrections
const hang = (t, S, hx, hy, tip, k) => { const a = t * TAU, b = sin(a), c = sin(a * 2 + 1), R = S.up + S.fore, L = S.sh[1] - S.hip, th = tip + .03 * c, sh = tip > 1 ? [hx - .2, hy + R * .72 + .01 * b] : [hx - R * .62 * sin(th) - .1, hy + R * .62 * cos(th) + .02], hip = [sh[0] - L * sin(th), sh[1] - L * cos(th), .012 * b], leg = S.thigh + S.shin, w = tip > 1 ? th + .06 : th * .75 + .3; return { hip, turn: [.02 * b, th, .03 * b], bend: [0, .04, 0], look: [.12 * b, -min(th * .75, .8)], hand: [1, -1].map((s) => ({ p: [hx, hy, s * .24], out: [-.3, .4, .9 * s], d: unit([.75, -.65, -.1 * s]), n: unit([-.6, -.8, 0]), grip: .85 })), foot: [1, -1].map((s, i) => ({ p: [hip[0] - sin(w + .12 * i + .05 * sin(a + s)) * leg * (.94 - .07 * i), hip[1] - cos(w + .12 * i) * leg * (.94 - .07 * i) + k, s * (S.hipz + .04)], r: spin([0, 0, 1], -w - .5), free: 1, out: unit([cos(w), -sin(w) + .3, .25 * s]) })) }; };
export const carry = (t, S = HUMAN) => hang(t, S, .1, .05, 1.5, 0), push = (t, S = HUMAN) => hang(t, S, .42, 1.02, .5, 0);
// a weapon at the chest, level, ready to go up
export const ready = (t, S = HUMAN, o = {}) => { const q = work(t, S, { p: [.24, S.chest + .02, .1], d: [1, .03, -.1], ...o }); q.look = [-.08, .02]; q.turn = [.22, .06, 0]; q.bend = [-.02, .06, 0]; return q; };
// from pose a to pose b
export const blend = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const m = (x, y) => (x && y ? x.map((v, i) => mix(v, y[i], k)) : k < .5 ? x : y), u = (x, y) => (x && y ? unit(m(x, y)) : k < .5 ? x : y); return { hip: m(a.hip, b.hip), turn: m(a.turn, b.turn), bend: m(a.bend, b.bend), look: m(a.look, b.look), hand: a.hand.map((h, i) => { const g = b.hand[i]; return { p: m(h.p, g.p), out: u(h.out, g.out), d: u(h.d, g.d), n: u(h.n, g.n), grip: mix(h.grip ?? .3, g.grip ?? .3, k) }; }), foot: a.foot.map((f, i) => { const g = b.foot[i]; return { p: m(f.p, g.p), yaw: mix(f.yaw || 0, g.yaw || 0, k), roll: mix(f.roll || 0, g.roll || 0, k), peel: mix(f.peel || 0, g.peel || 0, k), free: k < .5 ? f.free : g.free, out: u(f.out || [1, 0, 0], g.out || [1, 0, 0]) }; }) }; };
