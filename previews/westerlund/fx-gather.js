// A weapon loads. Light, threads and dust come from around the weapon and from its coils, run together to one bright point AT the mouth, tighten, stop for a very short dark moment, and then the shot leaves from that point.
//   const shot = gather(fx, mouth, a, { kind: 'rail', T: 1.4 });    a: seconds since the load began. shot: seconds since the shot left (below 0: not yet)
//   if (shot >= 0) fx.muzzle(mouth.p, mouth.d, shot, size);         so the load and the shot always share one point
// mouth: from mouths.js, or { p, d, r } in the world. Kinds: rail, laser, beam, plasma, gravity, missile. Without o.kind the kind of the mouth decides
// o.T: seconds of the load. o.hold: the dark moment (.07 s). o.s: size of the opening for the light (default: its radius). o.len: metres of barrel that feed it. o.c: colour. o.k: strength. o.up: from one rail to the other
// o.from: places in the world that feed it (coils, capacitors). o.reach: metres from where dust comes
// A pure function of a. It only fills the pools that a film has: no new draw call. One call: at most 96 streaks and 10 puffs
import { THREE } from './stage.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ease = (x) => { x = sat(x); return x * x * (3 - 2 * x); }, rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const KIND = { rail: 'rail', spine: 'rail', guard: 'rail', laser: 'laser', cut: 'laser', beam: 'beam', cell: 'missile', tube: 'missile', gravity: 'gravity', tether: 'gravity' };
const COLOR = { rail: [.62, .85, 1.5], laser: [1.3, 1.05, .8], beam: [.7, .95, 1.5], plasma: [1.5, .8, .4], gravity: [.6, .62, .72], missile: [.7, .74, .8] };
const U = V(), W = V(), A = V(), B = V(), P = V(), NONE = {}, GAS = { n: 12, dur: .12, life: 1.1, wide: .16, k: .12, seed: 3, v: 0, s: 0, grow: 0, c: COLOR.missile, end: 1.6 };

export function gather(fx, m, a, o = NONE) {
  const kind = o.kind || KIND[m.kind] || 'beam', T = o.T ?? 1.4, hold = o.hold ?? .07, shot = a - T; if (kind === 'missile') return eject(fx, m, a, o); if (a <= 0 || shot >= 0) return shot;
  const s = o.s ?? m.r, len = o.len ?? s * 9, c = o.c || COLOR[kind], g = o.k ?? 1, k = sat(a / (T - hold)), dark = a > T - hold, seed = o.seed ?? 1, { p, d } = m;
  if (o.up) U.copy(o.up).addScaledVector(d, -o.up.dot(d)).normalize(); else U.set(0, 1, 0).addScaledVector(d, -d.y); if (U.lengthSq() < .01) U.set(0, 0, 1).addScaledVector(d, -d.z); U.normalize(); W.crossVectors(d, U);
  // the dark moment: everything is in the point. What stays is a small hard spark, and for gravity nothing
  if (dark) { if (kind === 'gravity') fx.puff(p.x, p.y, p.z, s * .34, 0, 0, 0, 1); else { fx.puff(p.x, p.y, p.z, s * .24, c[0] * g * 3, c[1] * g * 3, c[2] * g * 3, 0, 3); fx.puff(p.x, p.y, p.z, s * .7, c[0] * g * .3, c[1] * g * .3, c[2] * g * .3); } return shot; }
  const run = k * k, tight = 1 - ease((k - .72) / .28), ring = (x, r, w, out) => out.copy(p).addScaledVector(d, x).addScaledVector(U, Math.cos(w) * r).addScaledVector(W, Math.sin(w) * r);
  const seg = (q, r, w, f, fade = 1) => fx.line(q.x, q.y, q.z, r.x, r.y, r.z, w * .4, w, c[0] * f, c[1] * f, c[2] * f, 0, fade);

  // threads: each one starts at a coil on the barrel (or at a place in o.from), runs along it to the mouth and turns in. They come faster and closer together
  const n = kind === 'gravity' ? 0 : kind === 'rail' ? 22 : 34, life = .5 - .26 * k;
  for (let i = 0; i < n; i++) { if (rnd(i * 3 + seed) > .25 + run * .9) continue; const u = a / life + rnd(i * 7 + seed), b = Math.floor(u), q = u - b; if ((b + 1 - rnd(i * 7 + seed)) * life > T - hold) continue; const h = i * 31 + b * 17 + seed, w = rnd(h) * 6.283, f = o.from?.length ? o.from[h % o.from.length] : null, x0 = -len * (.25 + .75 * rnd(h + 1)), r0 = s * (1.25 + .7 * rnd(h + 2));
    const at = (e, out) => { e = sat(e); const z = e * e; if (f) return out.copy(f).lerp(p, z).addScaledVector(U, Math.sin(e * 3.14) * s * .8 * Math.cos(w)).addScaledVector(W, Math.sin(e * 3.14) * s * .8 * Math.sin(w)); return ring(x0 * (1 - z), r0 * Math.sqrt(Math.max(0, 1 - z * z)), w + e * .5, out); };
    seg(at(q - .16, A), at(q, B), s * .035, g * (1.2 + 4 * k) * Math.sin(q * 3.14) ** .5); }
  // dust from the space in front and beside: far, thin and slow at first
  const nd = kind === 'gravity' ? 60 : 16, R = o.reach ?? s * (kind === 'gravity' ? 7 : 5), ld = .9 - .4 * k;
  for (let i = 0; i < nd; i++) { const j = i + 400; if (rnd(j + seed) > .2 + run) continue; const u = a / ld + rnd(j * 5), b = Math.floor(u), q = u - b, h = j * 13 + b * 29 + seed; if ((b + 1 - rnd(j * 5)) * ld > T - hold) continue; const w = rnd(h) * 6.283, y = rnd(h + 1), r0 = R * (.45 + .55 * rnd(h + 2)), x0 = r0 * (y * 1.1 - .15), bend = kind === 'gravity' ? 1.7 : .3;
    const at = (e, out) => { e = sat(e); const z = 1 - e ** 2.4; return ring(x0 * z, r0 * Math.sqrt(1 - .5 * y) * z, w + bend * e * e, out); }; const f = g * (.25 + 1.3 * q * q) * (kind === 'gravity' ? .8 : 1) * Math.min(1, q * 5); if (kind === 'gravity') { at(q - .13, A); at(q - .065, P); at(q, B); seg(A, P, s * .02, f * .6); seg(P, B, s * .026, f, 0); } else seg(at(q - .07, A), at(q, B), s * .022, f); }

  if (kind === 'rail') { // arcs cross the gap between the rails and run to the tip. Each is a broken line of three pieces
    const arcs = 7; for (let i = 0; i < arcs; i++) { const u = a * (2.2 + 5 * k) + i / arcs, b = Math.floor(u), q = u - b, h = i * 53 + b * 19 + seed, jig = Math.floor(a * 40) * 7 + h, x = -len * (1 - q) ** 1.5; if (rnd(h) > .3 + k) continue; const f = g * (1.5 + 6 * k) * (.35 + .65 * q) * (.5 + rnd(jig)); ring(x, s, 0, A);
      for (let e = 1; e < 4; e++) { const y = 1 - e * 2 / 3; ring(x + (e < 3 ? (rnd(jig + e) - .5) * s * .9 : 0), Math.abs(y) * s, y < 0 ? Math.PI : 0, B); if (e < 3) B.addScaledVector(W, (rnd(jig + e + 9) - .5) * s * .7); seg(A, B, s * .05, f, 0); A.copy(B); } } }
  if (kind === 'laser' || kind === 'beam') { // the last mirror fills with light from its edge to its middle
    const e = 18; for (let i = 0; i < e; i++) { const w = i / e * 6.283 + a * .4; ring(0, s * .96, w, A); ring(0, s * (.96 - .9 * ease(k * 1.3)), w + .5 * k, B); seg(B, A, s * .03, g * k * 2.2, 0); } const f = g * run; fx.puff(p.x, p.y, p.z, s * (.5 + .9 * tight), c[0] * f * 1.5, c[1] * f * 1.5, c[2] * f * 1.5); }
  if (kind === 'plasma') for (let i = 0; i < 4; i++) { const w = a * (3 + 9 * k) + i * 1.57, r = s * .4 * tight; ring(-s * .1, r, w, A); const f = g * (.2 + run); fx.puff(A.x, A.y, A.z, s * (.35 + .5 * tight), c[0] * f, c[1] * f, c[2] * f, .12, 1, i + seed); }
  if (kind === 'gravity') { const r = s * (.12 + .3 * run) * (.75 + .25 * tight); if (k > .12) fx.puff(p.x, p.y, p.z, r, 0, 0, 0, .3 + .7 * k); fx.puff(p.x, p.y, p.z, r * 3.2, c[0] * run * .5, c[1] * run * .5, c[2] * run * .5); return shot; } // light bends round the dark point (fx-space.js draws it)

  // the point. It gets smaller and harder, not bigger
  const f = g * (.15 + run * 1.2) * (1 + .12 * Math.sin(a * 83)), r = s * (.45 + .45 * tight); fx.puff(p.x, p.y, p.z, r * 3, c[0] * f, c[1] * f, c[2] * f); fx.puff(p.x, p.y, p.z, r * .8, c[0] * f * 6, c[1] * f * 6, c[2] * f * 6, 0, 3); fx.vfx?.lamp?.(P.copy(p).addScaledVector(d, s * .6), s * s * 60 * f, c[0], c[1], c[2]);
  return shot;
}

// a missile does not collect light. Its door opens, cold gas pushes it out along the tube, and the motor lights when it is clear of the ship. o.path: from path() in mouths.js. a = 0: the door starts to move
// returns seconds since the missile began to move, the t for path.at(t)
export function eject(fx, m, a, o = NONE) {
  const w = o.path, t = a + (w ? w.from : -.7); if (w) w.step(t); else m.open(ease(a / .5)); if (t < -.05 || t > 2) return t; const s = o.s ?? m.r;
  GAS.v = s * 9; GAS.s = s * .22; GAS.grow = s * 1.5; fx.gas(m.p, m.d, t + .05, GAS);       // a thin cold cloud, no fire
  return t;
}
