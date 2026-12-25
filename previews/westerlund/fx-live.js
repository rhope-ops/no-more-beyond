// The effects of fx-kit.js for the two places that are no film: the live fight (Stage in show-field-kit.js) and the ships on the page that break up (yard.js)
import { V, THREE } from './fx-core.js';
import { FX } from './fx-kit.js';
import { finer } from './fx-fine.js';
import { skin } from './fx-shield.js';
import { Surge, THROUGH } from './fx-surge.js';
const { Matrix4 } = THREE;

// a ship of yard.js with the few calls that FX.follow() needs
const body = (G) => ({ G, u: G.userData, get sim() { return G.userData.sim; },
  cell(x, y, z) { let b = Infinity, bu = null, bi = 0; const S = this.sim; for (const u of S.units) for (let i = 0; i < u.n; i++) { if (u.own[i] < 0 || S.chunks[u.own[i]].bit) continue; const c = u.cells[i], d = (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2; if (d < b) { b = d; bu = u; bi = i; } } return bu && { u: bu, i: bi }; },
  now(c) { const o = c && c.u.own[c.i]; return !c || o == null || o < 0 ? null : this.sim.place(this.sim.chunks[o], c.u.cells[c.i]); },
  world(p, out = V()) { return G.localToWorld(out.set(p[0], p[1], p[2])); } });

// ---------- the heavy energy weapons of a fight: heat lances (also the great and the neven lance) and particle beams. Lasers and pulses keep their thin line
// The rules say when a gun is lit, on what, and when it goes dark: this only draws it. Two guns at a time, the others keep the line. on: false gives all of them the line, as before
export const HEAVY = { on: true };
// The looks of the films in show-surge.js. The first three belong to the weapon in parts.js. The rules have no plasma throat and no joined beam: there they are the particle beam of the Reach and of the ASI
// Each has its own sign (SIGNS in fx-surge.js), so a player knows the gun by its light. The great lance of the Golden Federation has its own look
const look = (sign, c, coat, calm = 0) => ({ sign, c, coat, calm }); export const LOOK = { beam: look('edge', [.30, .60, 1.5], .7), lance: look('heat', [1.5, .46, .12], 1.2, .4), gfd: look('ring', [1.5, .86, .26], 1, .65), neven: look('dark', [.62, .30, 1.5], 1), mma: look('wet', [.74, 1.22, .46], 1.1, .5), asi: look('facet', [.26, 1.25, 1.05], 1, .5) };
export const lookOf = (p, fleet) => (p.arm === 'lance' ? (p.T?.breaks ? LOOK.neven : fleet === 'gfd' ? LOOK.gfd : LOOK.lance) : fleet === 'mma' || fleet === 'asi' ? LOOK[fleet] : LOOK.beam);
export const heavy = (p) => p.arm === 'lance' || p.arm === 'beam';
// all in seconds of the film. GAP: a gun that is dark for less than this did not stop. AGAIN: from one opening flash of a gun to its next. DIE: a strain without a shot
const HOLD = .16, FADE = 2.6, GAP = .5, AGAIN = 2.5, DIE = .3, FREE = .6, PLACES = 8, FOREVER = 1e6, LOOKS = .4, AX = V(), AY = V(), AL = V(), IN = new Matrix4(), OFF = 0, STRAIN = 1, FIRE = 2, AFTER = 3;
export class Heavy {
  constructor(scene) {
    this.surge = new Surge(scene, { level: 'cheap' }); this.rate = 1.5; this.opened = 0; // opened: shots that began with their flash
    this.slots = [0, 1].map(() => ({ mode: OFF, side: -1, gun: -1, t0: 0, t1: Infinity, from: 0, dead: Infinity, seen: false, fresh: false, hit: V(), on: null, part: -1, look: -1e9, open: 0, step: 6, a: V(), b: V(), m: { p: V(), d: V(1, 0, 0), r: 3 }, o: { ...LOOK.beam, strain: .01, hold: 0, burn: FOREVER, fade: FADE, r: 3, k: 1, seed: 1, soft: false, late: .05, through: THROUGH, path: Object.assign([{ a: V(), b: V(), r: 3, wide: 1.25 }], { n: 0 }), skin: Array.from({ length: PLACES }, () => ({ p: V(), n: V() })) } }));
  }
  hide() { this.surge.begin(0); this.surge.end(); }
  clear() { for (const s of this.slots) { s.mode = OFF; s.on = null; s.o.path.n = 0; } this.hide(); }
  find(side, gun) { for (const s of this.slots) if (s.mode && s.side === side && s.gun === gun) return s; return null; }
  // a free place, else the one that fades longest. None: the gun keeps its line
  take(side, gun, t) { let q = this.find(side, gun); if (!q) for (const s of this.slots) if (!s.mode || s.mode === AFTER && t - s.t1 > FREE * this.rate && !(q && (!q.mode || q.t1 < s.t1))) { q = s; if (!s.mode) break; } if (!q) return null; q.side = side; q.gun = gun; q.t1 = q.dead = Infinity; q.seen = false; q.on = null; q.o.path.n = 0; q.o.through = THROUGH; q.o.strain = .01; q.o.hold = 0; q.o.seed = side * 7 + gun * 3 + 1; return q; }
  // the log of the rules: a gun lights or goes dark. Lit again at once (the next part, or a lance that waits for heat): the same shot goes on, without a new flash
  event(e, b) {
    if (e.kind !== 'beam') return; let s = this.find(e.side, e.gun); if (!e.on) { if (s?.mode === FIRE) { s.mode = AFTER; s.t1 = e.t; } return; }
    if (!HEAVY.on || !heavy(e) || s?.mode === FIRE) return; if (s?.mode === AFTER && (e.t - s.t1 < GAP * this.rate || e.t - s.t0 < AGAIN * this.rate)) { s.mode = FIRE; s.t1 = Infinity; return; }
    if (s?.mode !== STRAIN || s.dead < Infinity) s = this.take(e.side, e.gun, e.t); if (s) { s.mode = FIRE; s.t0 = e.t; this.opened++; }
  }
  // where the shot of a place is now. shield: the light ends in a field. Nothing else stops it: it goes on behind what it hits
  put(s, p, fleet, P, D, Q, r, shield) { s.seen = s.fresh = true; s.m.p.copy(P); s.m.d.copy(D); s.hit.copy(Q); const o = s.o, l = lookOf(p, fleet); s.m.r = o.r = r; o.sign = l.sign; o.c = l.c; o.coat = l.coat; o.calm = l.calm; o.soft = shield; if (shield) o.path.n = 0; }
  // The light goes through the target: where it goes in and where it comes out, from the hull that is still there. Found new when it goes to another part, and some times in a second. Both places stay on the ship. Q: the part that the rules burn, it moves to the place where the light goes in. rocks: the first one behind the ship stops the light
  // This is a picture and no new damage: the fire on the far side is small, and it is large only when the rules say that the part is hurt or lost
  pierce(s, a, F, lit, P, D, Q, r, t, rate, rocks) {
    const { o } = s, h = o.path[0], sim = a.u?.sim, G = a.G; if (!sim?.units) { Q.addScaledVector(D, -(F.P[lit]?.r || 0)); return; }
    if (s.on !== a || s.part !== lit || Math.abs(t - s.look) > LOOKS * rate) {
      if (s.on !== a) s.open = 0; s.on = a; s.part = lit; s.look = t; G.updateWorldMatrix(true, false); IN.copy(G.matrixWorld).invert(); AX.copy(Q).applyMatrix4(IN); AL.copy(D).transformDirection(IN); let x0 = Infinity, x1 = -Infinity;
      for (const u of sim.units) { const R = Math.max(r, u.s * .75), RR = R * R; for (let i = 0; i < u.n; i++) { const w = u.own[i]; if (w < 0) continue; const c = u.cells[i], x = c[0] - AX.x, y = c[1] - AX.y, z = c[2] - AX.z, l = x * AL.x + y * AL.y + z * AL.z; if (l > x0 && l < x1 || x * x + y * y + z * z - l * l > RR) continue; const k = sim.chunks[w]; if (k.bit || k.body !== sim.main) continue; s.step = u.s; x0 = Math.min(x0, l - u.s); x1 = Math.max(x1, l + u.s); /* the plates stand outside the cells */ } }
      if (x1 < x0) { x0 = -(F.P[lit]?.r || 0); x1 = -x0; } s.a.copy(AX).addScaledVector(AL, x0); s.b.copy(AX).addScaledVector(AL, x1);
      const from = Q.dot(D) + x1; let far = THROUGH; for (const w of rocks || []) for (const { c, r: q } of w.balls) { const l = c[0] * D.x + c[1] * D.y + c[2] * D.z - from; if (l < 0 || l > far + q) continue; const e = q * q - ((c[0] - Q.x) ** 2 + (c[1] - Q.y) ** 2 + (c[2] - Q.z) ** 2 - (l + x1) ** 2); if (e > 0) far = Math.min(far, Math.max(0, l - Math.sqrt(e))); } o.through = far + x1 - x0; }
    G.localToWorld(Q.copy(s.a)); const p = F.P[lit], want = !p || !p.ok ? 1 : Math.min(1, p.hurt || 0); s.open = Math.max(s.open, want); h.r = r * (1.5 + 2.3 * s.open); o.path.n = 1; }
  // one picture, t: second of the rules
  draw(fx, t, rate, stage) {
    const g = this.surge; this.rate = rate; g.begin(t / rate);
    for (const s of this.slots) { if (!s.mode) continue; if (s.mode === FIRE && t > s.t0) { const b = stage.b, S = b.sides[s.side], p = S.P[s.gun], F = b.sides[p.litOn ?? 1 - s.side]; if (p.lit == null || !p.ok || S.end || !F || b.many && F.end?.gone) { s.mode = AFTER; s.t1 = t; } } /* a ship that is out, or that has lost its target, tells nothing more */
      if (s.mode === STRAIN && !s.fresh) { if (s.side || stage.b.sides[s.side].end) { s.mode = OFF; continue; } s.dead = Math.min(s.dead, t); } s.fresh = false; // nobody can see this gun now, or it cannot fire: another ship goes dark at once, the own gun fades
      if (!s.seen) continue; const { o, m } = s, age = (t - s.t0) / rate; let k = 1;
      if (s.mode === STRAIN) { if (s.dead < Infinity) k = 1 - (t - s.dead) / (DIE * rate); if (k <= 0) { s.mode = OFF; continue; } o.burn = FOREVER; }
      else { const on = Math.min(age, (s.t1 - s.t0) / rate), x = Math.exp(-Math.max(0, on - .5) * 1.1); k = (.5 + .5 * x) * (1 + .16 * Math.sin(on * 1.7) * Math.sin(on * .9 + 1)); o.burn = s.t1 < Infinity ? Math.max(.01, on) : FOREVER; if (t - s.t1 > FADE * rate) { s.mode = OFF; continue; } }
      AX.set(0, 1, 0).addScaledVector(m.d, -m.d.y); if (AX.lengthSq() < .01) AX.set(0, 0, 1).addScaledVector(m.d, -m.d.z); AX.normalize(); AY.crossVectors(m.d, AX); for (let i = 0; i < PLACES; i++) { const q = o.skin[i], w = i * 2.4; q.n.copy(AX).multiplyScalar(Math.cos(w)).addScaledVector(AY, Math.sin(w)); q.p.copy(m.p).addScaledVector(m.d, -o.r * (.3 + i * 1.1)).addScaledVector(q.n, o.r * 1.5); } // places round the barrel, for the arcs
      if (o.path.n) { s.on.G.localToWorld(o.path[0].a.copy(s.a)); s.on.G.localToWorld(o.path[0].b.copy(s.b));
        // the places come from the cells of the ship, and its plates can stand in front of them: the hot metal round the hole shines from a little nearer to the camera. Only where the light goes in, and small: no ball of light at the hit
        const cam = stage.film.cam.position, f = s.mode === FIRE ? 1 : Math.exp(-(t - s.t1) / rate * 1.6); if (f > .02) { const q = o.path[0].a, z = o.r; AX.subVectors(cam, q).normalize().multiplyScalar(s.step * 1.4).add(q); fx.puff(AX.x, AX.y, AX.z, z * 1.5, 5 * f, 3.6 * f, 2.4 * f, 0, 3); fx.puff(AX.x, AX.y, AX.z, z * 3, .9 * f, .42 * f, .17 * f); } }
      o.k = k; g.shot(fx, m, s.hit, o.strain + o.hold + (s.mode === STRAIN ? Math.min(age, -.001) : age), o); }
    g.end();
  }
  // a gun that waits for its aim (p.lock, only particle beams) is known to fire at that second: it strains until then. Not for a ship that nobody sees. The rules can still stop it: then the light in the mouth dies
  strain(S, p, t, rate) { const s = this.find(S.k, p.i), wait = p.arm === 'beam' && p.lock > t && p.lit == null && p.aim != null && p.ok && !S.hot; if (s?.mode === STRAIN) { if (s.dead === Infinity && (!wait && t > s.t0 + .15 * rate || p.aim == null || !p.ok || S.hot)) s.dead = t; return s; } if (!wait || s?.mode === FIRE || (p.lock - t) / rate < .4) return null; const q = this.take(S.k, p.i, t); if (!q) return null; q.mode = STRAIN; q.t0 = p.lock; q.from = t; q.o.hold = HOLD; q.o.strain = (p.lock - t) / rate - HOLD; return q; }
  warm(fx) { const s = this.slots[0]; this.surge.begin(1); s.o.k = 1; s.o.strain = .01; s.o.hold = 0; s.o.burn = FOREVER; this.surge.shot(fx, s.m, AX.set(90, 0, 0), .3, s.o); this.surge.end(); }
  dispose() { this.surge.dispose(); }
}

// the live fight. Call it at the end of the Stage constructor, then show stage.vfx.pane.scene with stage.vfx.pane.cam
export function arena(stage) {
  const { film, fx } = stage, vfx = stage.vfx = new FX(film.scene, film.cam, { sun: film.lights.sun }), draw = stage.draw, begin = stage.begin; let last = 0; for (const a of stage.ships) vfx.follow(a.now ? a : body(a.G)); finer(fx, { vfx }); for (const s of stage.shields || []) skin(s, vfx);
  stage.begin = function (b) { vfx.clear(); vfx.clock.value = last = 0; begin.call(this, b); vfx.hook(); };
  stage.draw = function (t, rate, hidden, still) { const d = (t - last) / (rate || 1), dw = d > 0 && d < .5 ? d : 0; last = t; vfx.clock.value += dw; if (dw > 0) vfx.tick(dw); draw.call(this, t, rate, hidden, still); };
  return vfx; }

// the ships on the page. Make it once: const wreck = new Wreck(scene, cam, sun). For each picture: wreck.step(seconds, group) BEFORE group.userData.step(), then give wreck.scene and wreck.cam to the RenderPass.
// It costs nothing until the first shot. After that the picture goes through the pane only while the ship is damaged
export class Wreck {
  constructor(scene, cam, sun) { this.of = [scene, cam, sun]; this.vfx = null; this.G = null; this.on = false; }
  get scene() { return this.on ? this.vfx.pane.scene : this.of[0]; }
  get cam() { return this.on ? this.vfx.pane.cam : this.of[1]; }
  // true while gas or fire still moves: the page must go on drawing
  get busy() { const v = this.vfx; return this.on && !!v && (v.blasts.l.some((o) => o.on) || v.gas.l.some((o) => o.on)); }
  step(dt, G) { this.on = !!(G?.userData.fight && G.userData.sim); if (G !== this.G) { this.G = null; if (this.vfx) { this.vfx.clear(); this.vfx.ships.length = this.vfx.solids.list.length = 0; } } if (!this.on) return; this.vfx ??= new FX(this.of[0], this.of[1], { sun: this.of[2] }); if (!this.G) { this.G = G; this.vfx.follow(body(G)); } this.vfx.clock.value += dt; this.vfx.tick(dt); this.vfx.step(this.vfx.w); }
  free() { this.vfx?.free(); this.vfx = null; this.on = false; }
}
