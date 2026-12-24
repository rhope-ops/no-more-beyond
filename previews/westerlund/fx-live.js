// The effects of fx-kit.js for the two places that are no film: the live fight (Stage in show-field-kit.js) and the ships on the page that break up (yard.js)
import { V } from './fx-core.js';
import { FX } from './fx-kit.js';
import { finer } from './fx-fine.js';
import { skin } from './fx-shield.js';

// a ship of yard.js with the few calls that FX.follow() needs
const body = (G) => ({ G, u: G.userData, get sim() { return G.userData.sim; },
  cell(x, y, z) { let b = Infinity, bu = null, bi = 0; const S = this.sim; for (const u of S.units) for (let i = 0; i < u.n; i++) { if (u.own[i] < 0 || S.chunks[u.own[i]].bit) continue; const c = u.cells[i], d = (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2; if (d < b) { b = d; bu = u; bi = i; } } return bu && { u: bu, i: bi }; },
  now(c) { const o = c && c.u.own[c.i]; return !c || o == null || o < 0 ? null : this.sim.place(this.sim.chunks[o], c.u.cells[c.i]); },
  world(p, out = V()) { return G.localToWorld(out.set(p[0], p[1], p[2])); } });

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
