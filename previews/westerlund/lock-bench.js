// How smooth does a battle with 8 ships run here? A scene that does the same each time: calm, then everybody fires and all shields are hit, then two holes in every ship. It holds no rules of the game.
//   const b = new Bench(f, stage)   f: Bench.fight(set)   b.step(dt): the script   b.cost(ms): what one picture took, with the graphics card   b.over   b.result: { calm, fire, torn } pictures in a second, worst: the slowest of twenty
import { Fight } from './lock.js';
export const PARTS = [['calm', 6], ['fire', 7], ['torn', 7]], WAIT = 1.2 /* s of each part that count for nothing */, TIME = PARTS.reduce((n, [, s]) => n + s, 0);
// a shot every .16 s, by one ship after the other. b: { f, next, n }
export const shoots = (b, dt) => { if ((b.next -= dt) > 0) return; b.next = .16; const { f } = b, l = f.s.filter((s) => !s.gone), s = l[b.n % l.length], ours = !s.k || s.mate, to = ours ? f.foes[b.n % f.foes.length] : [f.me, ...f.mates][b.n % (1 + f.mates.length)], t = f.t, o = { k: s.k, to: to.k, j: 0, go: t, off: [0, 0], held: true, lost: 0 }; b.n++; f.log.push(ours ? { kind: 'shot', t, ...o, gun: 'light', what: 'slug', land: t + .5 } : { kind: 'shot', t, ...o, gun: 'all', what: s.arms[0], land: t }); };
export class Bench {
  static fight(set) { return new Fight({ fight: 2, ship: 'capital', fleet: set.fleet, foe: set.foe, seed: 5, practice: true }); }
  constructor(f, stage) { this.f = f; this.stage = stage; this.t = 0; this.i = 0; this.l = Object.fromEntries(PARTS.map(([k]) => [k, []])); this.next = 0; this.n = 0; this.torn = false; }
  get part() { return PARTS[this.i]?.[0]; } get over() { return this.i >= PARTS.length; } get left() { return Math.max(0, Math.ceil(TIME - PARTS.slice(0, this.i).reduce((n, [, s]) => n + s, 0) - this.t)); }
  step(dt) {
    if (this.over) return; const { f } = this; this.t += dt; if (this.t >= PARTS[this.i][1]) { this.t = 0; this.i++; this.next = 0; if (this.over) return; } for (const s of f.s) { s.phase = 'line'; s.T = 0; s.flare = null; s.hull = s.full; if (s.walls) for (const k of Object.keys(s.walls)) s.walls[k] = s.each; else s.sh = s.top; }
    if (this.part === 'torn' && !this.torn) { this.torn = true; const st = this.stage; f.s.forEach((s, k) => { const A = st.reel.ships[k], l = Object.values(A.sites || {}).filter((q) => q?.p).slice(0, 2); for (const q of l) st.hole(A, st.skin(k, q.p, s.len * .01), s.len * .035, (st.now2 || 0) - .2, true); }); }
    if (this.part !== 'calm') shoots(this, dt);
  }
  cost(ms) { if (!this.over && this.t > WAIT && ms > 0) this.l[this.part].push(ms); }
  get result() { const per = (l) => (l.length ? Math.min(999, Math.round(1000 / Math.max(.5, l.reduce((a, b) => a + b, 0) / l.length))) : 0), all = Object.values(this.l).flat().sort((a, b) => a - b); return { ...Object.fromEntries(Object.entries(this.l).map(([k, l]) => [k, per(l)])), worst: all.length ? all[Math.floor(all.length * .95)] : 0, n: all.length }; }
}
