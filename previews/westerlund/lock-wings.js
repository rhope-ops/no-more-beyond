// Ships that really fly, and the pilots who fly them (test 4; the Maintainer, 2026-12-30: "there needs to start being some serious 3d movement … all ships take evasive, fluid, fast maneuvers as they dance", "pilot AI really needs to be defined", "the ship should fly by itself for now, with its flight capabilities being a reflection of its size, mass, thrusters"). Pure rules, no picture, only while f.how.flies. In every other fight the ships keep their places round the player (Way in lock-fly.js)
//   flies(len, side) → { turn, soft, speed, push, side }: what a hull can do, from its length until the hulls carry thrusters of their own
//   f.wings.step(dt): one step for all of them   .behind(k, o): 0 … 1, how well ship k sits behind ship o   .grow(k, o): so much faster k solves o   .orders('push' | 'away' | null): what his keys ask of the own ship   .breaks(way): A or D, hard to one side
// A post has a level from 1 to 10. It never adds hull, harm, thrust or speed: only how soon a pilot answers, how well he aims ahead, and which moves he knows
import { cross, dot, len, mul, add, sub, unit } from './duel-law.js'; import { Style } from './lock-styles.js'; import { Helm, Way, about, square } from './lock-fly.js';
// how much thrust the hulls of a faction push to the side: "ASI/Congress/Reach (heavily), Federation/JSN (moderately), everyone else (small/fighter ships)"
export const SIDEWAYS = { asi: .6, cng: .6, mma: .6, gfd: .35, jsn: .35 }, SMALL = 250 /* m */;
export const sideOf4 = (fleet, L) => SIDEWAYS[fleet] ?? (L < SMALL ? .35 : .12);
export const flies = (L, side = .3) => ({ L, turn: 1.05 * (160 / L) ** .8 /* rad/s */, soft: .35 * (L / 160) ** .5 /* s until it turns that fast */, speed: 420 * (160 / L) ** .45, push: 260 * (160 / L) ** .7, side });
export const POSTS = ['captain', 'pilot', 'gunner', 'engineer'], OWN = 5 /* his own crew in this test */;
export const pilotOf = (l) => ({ l, sees: 1.1 - .095 * l /* s until he answers what changed */, wrong: .2 - .018 * l /* how far his nose is off, as a share of the distance */, breaks: l < 4 ? 1.02 : l < 7 ? .82 : .7 /* so far the solution on him is when he breaks: a green one is too late */, rest: 8 - .4 * l /* s between two breaks */, throws: .3 + .045 * l /* of the solution */ });
// what a good engineer does: shields come back sooner and faster, and a ship that was knocked out flies again sooner. 5: as in every other fight
export const tech = (s) => (s.post ? .55 + .09 * s.post.engineer : 1), HUNTS = 7 /* a gunner of this level and more aims at the engines */;
export const WING = { room: 550 /* m that two ships keep between them */, behind: 1.7 /* so much faster is the solution from behind */, cone: .5 /* cosine: 60 degrees to each side of the stern */, far: 3600, close: 1300 /* m that the own pilot keeps, plus the lengths */, away: 3000, brake: .12, idle: .45, lost: .3 /* of the speed of a solution on a ship that breaks */, shake: .5 /* of his solution, by a ship that pushes hard to the side */, screens: 600 /* m behind the stern of the player: the place of an own escort */, flees: 6 /* s that a flanker keeps away when an escort has hit it */, aims: 2.4 /* s on its tail before an escort hits */, rest: 5 /* s between two breaks of the player */, hard: 1.1 /* s */ };
// a nose that turns no faster than the hull can, and starts and stops with its mass
export class Heavy extends Helm {
  constructor(n, up, H) { super(n, up, 1); this.H = H; this.lame = 1; }
  step(dt, n, up) {
    const H = this.H, a = Math.acos(Math.max(-1, Math.min(1, dot(this.n, n)))); let x = cross(this.n, n); if (len(x) < 1e-5) x = a > 1 ? this.up : [0, 0, 0]; x = len(x) ? unit(x) : x; const most = H.turn * this.lame, u = square(up, this.n), lean = Math.atan2(dot(cross(this.up, u), this.n), dot(this.up, u)), want = add(mul(x, Math.min(most, a * 1.9)), this.n, Math.max(-1.6 * most, Math.min(1.6 * most, lean * 1.5))), k = 1 - Math.exp(-dt / H.soft * 1.6);
    this.w = this.w.map((v, i) => v + (want[i] - v) * k); const b = len(this.w) * dt; if (b > 1e-9) { const q = unit(this.w); this.n = unit(about(this.n, q, b)); this.up = square(about(this.up, q, b), this.n); }
  }
}
// the place of a ship in the world. It has the handles of a Way, so everything that pushes a ship aside, stops it or asks where it is still works. go: it has no fixed places to fly to
export class Flown extends Way {
  constructor(f, p) { super({ az: 0, el: 0, R: 1, near: 1, in: 1, wide: 0, tall: 0, beat: 9, ph: 0 }, 0); this.f = f; this.p = p; this.v = [0, 0, 0]; }
  go() {}
  rest(t, soft = .35) { const l = len(this.v); this.stop = { t, p: add(this.p, this.off(t)), v: l > 160 ? mul(this.v, 160 / l) : this.v, soft }; }
  world(t) { const q = this.stop; return q ? add(q.p, q.v, q.soft * (1 - Math.exp(-Math.max(0, t - q.t) / q.soft))) : add(add(this.p, this.v, t - this.f.t), this.off(t)); }
  rel(t) { return sub(this.world(t), this.f.me.p); }
  polar(t) { const d = this.rel(t), R = len(d) || 1; return [Math.atan2(d[2], d[0]) * 180 / Math.PI, Math.asin(d[1] / R) * 180 / Math.PI, R]; }
}
// a captain decides how his ships attack: the four styles, in the order in which they are hard to beat. One of level 10 takes another one when the player has the measure of it
export const styleOf = (l) => (l < 4 ? 'free' : l < 6 ? 'groups' : l < 8 ? 'turns' : 'pressure');
const FLAT = (d) => (Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]);
export class Wings {
  constructor(f) {
    this.f = f; this.order = null; this.until = 0; f.me.v = mul(f.me.helm.n, 100);
    for (const s of f.s) { const p = s.k ? s.way.rel(0) : [0, 0, 0], own = !s.k || s.mate, l = own ? OWN : 5, side = sideOf4(s.fleet ?? s.model?.slice(0, 3), s.len); s.fit = flies(s.len, side); s.post = Object.fromEntries(POSTS.map((q) => [q, s.post?.[q] ?? s.level ?? l])); s.does ??= 'attack'; s.helm = new Heavy(s.helm.n, s.helm.up, s.fit); s.thinks = 0; s.wish = { n: s.helm.n, go: 1 }; s.broke = -9; if (s.k) { s.way = new Flown(f, p); s.way.v = mul(s.helm.n, s.fit.speed * .6); if (!s.mate) s.speed *= .7 + .06 * s.post.gunner; /* gunners: how fast they solve */ } }
  }
  // who leads them: the ship with this mark, else the one with the best captain. He sends flankers when he is good enough for it
  leads() { const { f } = this, l = f.foes.filter((s) => !s.absent), C = this.captain = l.find((s) => s.leads) || [...l].sort((a, b) => b.post.captain - a.post.captain)[0]; if (C) { f.how.style = styleOf(C.post.captain); f.style = new Style(f, f.how.style); } }
  lost() { const { f } = this, C = this.captain; if (C && (C.gone || C.fall === 'runs')) { this.captain = null; if (f.foes.length && f.how.style !== 'free') { f.how.style = 'free'; f.style = new Style(f, 'free'); f.say('leaderless', { k: C.k }); } } else if (C?.post.captain === 10 && f.streak >= 5) { f.streak = 0; const l = ['pressure', 'turns', 'groups'], to = l[(l.indexOf(f.how.style) + 1) % 3]; f.how.style = to; f.style = new Style(f, to); } }
  // an own escort: it hunts whoever sits behind the player. When its nose is on that ship for a while, it hits it, and that one has to let go
  escort(s) { const { f } = this, T = this.target(s); if (!T || T.gone) return; const q = this.sees(s, T), good = q.on > .86 && q.l < 3200; s.aims = good ? (s.aims || 0) + 1 / 120 * this.grow(s, T) : Math.max(0, (s.aims || 0) - 1 / 240); if (s.aims < WING.aims - .15 * s.post.gunner || f.t < s.gun) return; s.aims = 0; s.gun = f.t + 1.6; const go = f.t, land = go + q.l / 6000; for (let j = 0; j < 2; j++) f.say('shot', { k: s.k, to: T.k, gun: 'light', what: 'slug', j, go: go + j * .12, land: land + j * .12, off: [f.r() - .5, f.r() - .5] }); f.later.push({ t: land + .06, do: () => { if (T.gone) return; if (this.behind(T, f.me) > 0 && !T.flare) { T.T *= .4; T.broke = f.t; const u = this.sees(T, f.me).u, x = mul(unit(cross(u, FLAT(u))), f.r() < .5 ? -1 : 1); T.wish = { n: x, go: 1, side: x }; T.thinks = f.t + 1; T.flees = f.t + WING.flees; f.say('drivenoff', { k: T.k, by: s.k }); } f.hurt(T.k, 6, 'slug'); } }); }
  p(s) { return s.k ? add(s.way.p, s.way.off(this.f.t)) : add(this.f.me.p, s.way.off(this.f.t)); } v(s) { return s.k ? s.way.v : this.f.me.v; }
  // how ship a sees ship b. on: its nose on it, back: 1 = right behind its stern, l: metres
  sees(a, b) { const d = sub(this.p(b), this.p(a)), l = len(d) || 1, u = mul(d, 1 / l); return { u, l, on: dot(a.helm.n, u), back: dot(b.helm.n, u) }; }
  behind(a, b) { const q = this.sees(a, b); return q.back <= WING.cone || q.l > WING.far ? 0 : Math.min(1, (q.back - WING.cone) / .25); }
  grow(a, b) { const x = this.f.t - b.broke, still = WING.hard + (b.k ? .16 * b.post.pilot : .8); return (1 + (WING.behind - 1) * this.behind(a, b)) * (x < still ? WING.lost : 1) /* it breaks: for a moment nobody can solve it well */; }
  // who sits behind this ship and turns the nose on it, the nearest one first
  tail(s, l) { return l.filter((e) => !e.gone && !e.absent && !e.fall).map((e) => ({ e, ...this.sees(e, s) })).filter((q) => q.back > .2 && q.on > (s.post.pilot >= 4 ? .75 : .93) && q.l < 2600).sort((a, b) => a.l - b.l)[0] || null; }
  // the ship that it comes too close to in the next moments, and the way out: past it, on the side where it passes anyway
  meets(s) { const { f } = this; let best = null; for (const o of f.s) { if (o === s || o.gone || o.absent) continue; const d = sub(this.p(o), this.p(s)), v = sub(this.v(o), this.v(s)), vv = dot(v, v) || 1, t = Math.max(0, Math.min(3.5, -dot(d, v) / vv)), m = add(d, v, t), l = len(m), room = (s.len + o.len) * .5 + (o.k && s.k ? .4 : 1) * WING.room; if (l < room && (!best || l / room < best.l / best.room)) { let out = sub(mul(m, -1), mul(s.helm.n, dot(mul(m, -1), s.helm.n))); if (len(out) < 1) out = cross(s.helm.n, FLAT(s.helm.n)); best = { o, l, room, t, out: unit(out) }; } } return best; }
  // the target of a ship: the player, or for an own escort the enemy that sits behind him, else his target
  target(s) { const { f } = this; if (!s.mate) return s.does === 'escort' && f.mates.length ? f.mates[0] : f.me; return this.tail(f.me, f.foes)?.e || f.foes.filter((e) => e.does === 'flanks' && !e.absent).sort((a, b) => this.sees(f.me, a).l - this.sees(f.me, b).l)[0] || (f.s[f.cur].gone ? f.foes[0] : f.s[f.cur]); }
  // what a pilot wants now: { n: where the nose goes, go: thrust, 1 … -1 = he brakes, side: a push to the side }
  thinks(s, r) {
    const { f } = this, T = this.target(s); if (!T) return { n: s.helm.n, go: .3 }; const P = pilotOf(s.post.pilot), l = P.l, q = this.sees(s, T), D = q.l, to = q.u, room = (s.len + T.len) * .5 + WING.room, near = this.meets(s), err = () => (r() - .5) * 2 * P.wrong, lead = (k) => unit(add(sub(add(this.p(T), this.v(T), Math.min(1.6, D / 1400) * k), this.p(s)), [err(), err(), err()], D)), X = unit(cross(to, FLAT(to))), Y = cross(X, to);
    if (near) return { n: unit(add(near.out, s.helm.n, near.l < near.room * .7 ? .1 : .5)), go: 1, side: near.out }; // too near: out of each other's way
    if (s.flees > f.t) return { n: unit(add(mul(to, -1), X, .7 * (s.side || 1))), go: 1 }; // an escort has hit him: he lets go
    if (s.mate) { const M = f.me, N = M.helm.n, st = sub(add(add(M.p, N, -M.len * .5 - WING.screens), cross(N, M.helm.up), (s.k % 2 ? 1 : -1) * 450), this.p(s)), far = len(st); return this.tail(M, f.foes) ? { n: lead(1), go: D > 2200 ? .8 : .15 } : far > 500 ? { n: unit(st), go: far > 1200 ? 1 : .5 } : { n: lead(1), go: .15 }; } // an own escort covers the stern of the player: it stays there, and turns its nose on whoever comes behind him
    const on = this.tail(s, s.k && !s.mate ? [f.me, ...f.mates] : f.foes); // somebody sits behind him: a green pilot sees it late
    if (s.does === 'runs' && !s.mate) { const z = s.side || 1, hot = s.L > P.breaks - .25; if (hot && r() < (l >= 7 ? .45 : .2)) s.side = -z; return hot ? { n: unit(add(add(mul(X, z), Y, l >= 4 ? .6 * z : 0), to, l >= 7 && D < 1100 ? .4 : -.7)), go: l >= 7 && D < 1100 ? .1 : 1, side: mul(X, z) } : { n: unit(add(mul(to, -1), X, .35 * z)), go: D > 3400 ? .45 : D > 2400 ? .7 : 1 }; } // he runs, and never so far that the fight is over
    if (on) { const u = on.u, x = unit(cross(u, FLAT(u))), y = cross(x, u); if (s.turnsTo == null || r() < .15) s.turnsTo = r() < .5 ? 1 : -1; const z = s.turnsTo; if (l >= 7 && on.l < 1000) return { n: unit(add(mul(x, z), y, .6)), go: .1, side: mul(y, z) }; /* he brakes, and the other one shoots past */ if (l >= 4) return { n: unit(add(mul(x, z), u, .35)), go: 1, side: mul(x, z) }; return { n: unit(add(s.helm.n, x, .5 * z)), go: 1 }; } s.turnsTo = null;
    const keep = room + (s.fall ? WING.away : s.does === 'flanks' ? 150 : s.stands ?? 1100 + 1.1 * s.len), back = s.fall || D < keep * .8;
    if (s.does === 'flanks' && l >= 4 && !s.fall && q.back < .3 && D > 450) { const N = T.helm.n, k = cross(N, cross(mul(to, -1), N)), out = len(k) > .05 ? unit(k) : X; return { n: unit(sub(add(add(this.p(T), out, 950 + T.len * .5), N, q.back < -.3 ? 0 : -900 - T.len * .5), this.p(s))), go: 1 }; } // round him, outside of his guns, to the stern
    if (s.does === 'flanks' && l >= 7 && q.back > .3) return { n: lead(1), go: D < keep ? -1 : D < keep * 1.5 ? .3 : 1 }; // he stays there
    if (s.does === 'flanks') return { n: lead(l >= 4 ? 1 : .4), go: 1 };
    const z = s.side || 1; return back ? { n: unit(add(mul(X, z), to, s.fall ? -1 : D < keep * .5 ? -.6 : .25)), go: 1, side: mul(X, z) } : { n: lead(l >= 4 ? 1 : .4), go: D > keep * 1.6 ? 1 : l >= 7 ? .35 : .55, side: D < keep * 1.5 ? mul(X, .5 * z) : null };
  }
  // the own ship: his orders first, then what his pilot does by himself. He keeps the distance that suits the guns, and shows the side that is asked for
  mine() {
    const { f } = this, M = f.me, T = f.s[M.ref].gone ? f.s[f.cur] : f.s[M.ref], q = this.sees(M, T), up = [0, 1, 0], X = unit(cross(q.u, FLAT(q.u))), keep = WING.close + (M.len + T.len) * .6, D = q.l, face = (side) => (side === 'bow' ? q.u : mul(X, side === 'port' ? -1 : 1) /* as shows() has it */);
    if (f.t < this.until) return { n: this.hard.n, go: 1, side: this.hard.side, up }; if (this.order === 'away') return { n: unit(add(mul(q.u, -1), face(M.side), M.side === 'bow' ? 0 : .8)), go: 1, up };
    const n = face(M.side); if (this.order === 'push') return { n: unit(add(this.lead(T), n, M.side === 'bow' ? 0 : .3)), go: 1, up }; const near = D < keep * .75; if (M.side !== 'bow') return { n: unit(add(n, q.u, D > keep * 1.7 ? .5 : near ? -.35 : 0)), go: .8, up }; return { n: near ? unit(add(q.u, X, .5 * (M.turns4 ||= 1))) : this.lead(T), go: D > keep * 1.15 ? 1 : near ? WING.brake : WING.idle, side: near ? mul(q.u, -1) : null, up };
  }
  lead(T) { const { f } = this, p = this.p(T), D = len(sub(p, f.me.p)); return unit(sub(add(p, this.v(T), Math.min(.8, D / 3000)), f.me.p)); }
  orders(what) { this.order = what || null; }
  // A or D: hard to that side. Whoever sits behind him or has nearly solved him starts again, by how hard this hull can push. His own solution pays for it (face() in lock.js)
  breaks(way) { const { f } = this, M = f.me, z = way === 'port' ? -1 : 1, T = f.s[f.cur], u = this.sees(M, T).u, X = unit(cross(u, FLAT(u))), d = mul(X, z); if (f.t - M.broke < WING.rest * .5 || f.crew?.turn < 1 /* the crew has the guns open: no hard break now */) return false; M.broke = f.t; this.until = f.t + WING.hard; this.hard = { n: d, side: d }; const k = WING.shake * (.6 + M.fit.side); for (const s of f.foes) if (!s.flare) s.T *= 1 - k * (.6 + .4 * this.behind(s, M)); f.say('breaks', { side: way, dir: d }); return true; }
  // an enemy breaks: it throws his solution back, by how hard the hull can push and by how well that is timed. A green pilot breaks when he is solved already, a good one before that, and one of 7 and more waits until his line is about to stand in the window. So a shot is lost only when the pilot earned it, and between two breaks there is time for the next one
  shakes(s) {
    const { f } = this, P = pilotOf(s.post.pilot), l = P.l; if (s.L < Math.min(.97, P.breaks) || f.t - s.broke < P.rest + (s.len > 1000 ? 4 : 0) || s.flare || s.hurt.includes('engines') || s.held0 > f.t || s.stun > f.t || f.opens || f.saves || f.pass.duo) return false;
    if (l >= 7 && s.k === f.cur) { const x = f.pass.mid - f.u; if (s.L < .96 && !(x > .12 && x < .42)) return false; if (s.L >= .96 && x > .42 && x < 1.1) return false; } // he waits for the moment
    s.broke = f.t; const u = this.sees(s, f.me).u, X = unit(cross(u, FLAT(u))), z = l >= 4 ? (f.r() < .5 ? -1 : 1) : s.side || 1, d = unit(add(mul(X, z), [0, 1, 0], .5 * (f.r() - .4))); s.L *= 1 - P.throws * (.65 + s.fit.side); s.solid = 0; s.wish = { n: d, go: 1, side: d }; s.thinks = f.t + WING.hard; s.side = z; if (s.len < 400) s.helm.roll(f.t, 2 * Math.PI * z, WING.hard); f.say('jink', { k: s.k, dir: d }); return true;
  }
  one(s, w, dt) {
    const H = s.fit, M = s.k ? null : this.f.me, lame = s.hurt.includes('engines') ? .35 : 1; s.helm.lame = lame * (M && this.f.crew ? this.f.crew.turn : 1); const turn = cross(s.helm.n, w.n), up = w.up || add([0, 1, 0], turn.map((x) => x * .7) && cross(turn, s.helm.n), s.len < 400 ? -.9 : -.25); s.helm.step(dt, w.n, up);
    const n = s.helm.n, stun = s.stun > this.f.t || s.held0 > this.f.t ? 0 : 1, go = w.go < 0 ? WING.brake : Math.max(WING.brake, w.go); let a = mul(n, H.push * go * lame * stun); if (w.side) a = add(a, w.side, H.push * H.side * lame * stun); const v0 = s.k ? s.way.v : this.f.me.v, v = add(add(v0, a, dt), v0, -H.push / H.speed * dt); if (M) { M.v = v; M.p = add(M.p, v, dt); } else { s.way.v = v; s.way.p = add(s.way.p, v, dt); }
  }
  step(dt) {
    const { f } = this, { t } = f; if (this.captain === undefined) this.leads(); this.lost(); if (f.over) { for (const s of f.s) if (!s.gone) this.one(s, s.wish, dt); return; }
    for (const s of f.s) { if (!s.k || s.gone || s.absent) continue; if (f.mix?.siege?.k === s.k) s.wish = { n: this.sees(s, f.me).u, go: .2 }; /* its great gun charges */ else if (t >= s.thinks) { s.wish = this.thinks(s, () => f.r()); s.thinks = t + pilotOf(s.post.pilot).sees * (.8 + .4 * f.r()); } this.one(s, s.wish, dt); }
    f.me.wish = this.mine(); this.one(f.me, f.me.wish, dt);
  }
}
