// The live picture behind the new game: the home world, its capital, and the place in it where each job is. One camera that never cuts. new-game.js says where to look; this file flies there, and it tells where a ship or a part of one stands on the screen
//   ?ms on the address: the time of a frame in the corner. The words, the rules and the clicks stay in new-game.js
import { Alive } from './alive.js'; import { World } from './alive-place.js';
// the place of a job, and where its ships lie there
export const PLACE = { tow: 'yard', delegate: 'harbour' }, BERTH = { yard: { haul: 'haul', tranquility: 'calm' }, harbour: { watch: 'watch', explore: 'look' } };
// what the words point out on the real ship, in the order of NEAR (alive-place.js)
export const PARTS_OF = {
  haul: [['Mining lasers', 'Warship lasers, for hard rock.'], ['Bridge', 'You and eleven others.'], ['Crane', 'It lifts what you find.'], ['Two tugs', 'They bring in the big pieces.']],
  tranquility: [['Railgun', 'It runs the whole length of the bow.'], ['Bridge', 'You and twenty others.'], ['Folder engine', 'Your way to other stars.'], ['Guard guns', 'They stop missiles.']],
  watch: [['Railgun', 'It fires out from under the plate.'], ['Second railgun', 'This one turns.'], ['Bridge', 'You and twenty-three others.'], ['Folder engine', 'Your way to other stars.']],
  explore: [['Decoys', 'They draw missiles away.'], ['Bridge', 'You and eleven others.'], ['Folder engine', 'The fastest for its size.'], ['Sensors', 'Three of them, and a lab.']],
};
const SEC = (from, to) => (from === to ? 0 : to.includes(':') || from.includes(':') ? (to.split(':')[0] === from.split(':')[0] ? 2.6 : 8) : from === 'home' ? 9 : to === 'home' ? 7 : from === 'capital' ? 7.5 : to === 'capital' ? 6 : 8.5);
export const able = () => { try { const g = document.createElement('canvas').getContext('webgl2'); return !!g && !!g.getExtension('EXT_color_buffer_float'); } catch { return false; } };
export class Live {
  constructor(root, base = './') { this.root = root; const c = this.canvas = document.createElement('canvas'); c.className = 'world'; c.setAttribute('aria-hidden', 'true'); root.prepend(c); this.a = new Alive(c, { samples: 4 }); this.w = new World(this.a, base); this.at = 'home'; this.want = 'home'; this.t = 0; this.calm = false; this.slow = 0; }
  async start(ready) { const w = this.w; await w.pictures(); this.on = true; ready?.(); await w.city(); this.city = true; for (const n of new Set(Object.values(PLACE))) await w.place(n); this.all = true; }
  size() { const r = this.root.getBoundingClientRect(), k = Math.min(1.5, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k), c = this.canvas; if (W && (c.width !== W || c.height !== H)) { c.width = W; c.height = H; } }
  // to: home, capital, a place, or place:ship. A flight waits until its place is there
  look(to, hold = 0) { if (to !== this.want) { this.want = to; this.hold = this.t + hold; } }
  can(to) { return to === 'home' || (to === 'capital' ? this.city : !!this.w.things[to.split(':')[0]]); }
  hot(id) { const w = this.w.wake; for (const k in w) w[k].to = 0; if (id) (w[id] ||= { v: 0, to: 0, t: this.t }).to = 1; }
  still(to) { const w = this.w, s = w.stand(to); w.eye = s.eye; w.q = s.q; w.fov = s.fov; w.side = s.side || 0; w.v = [0, 0, 0]; w.fly = null; w.here = to.split(':')[0]; w.near = s.ways ? s : null; this.at = to; }
  // the last picture is not finished: another one would only wait in a line. Never for more than three seconds
  behind() { const g = this.a.g, m = this.mark; if (!this.on || !g) return false; if (m && performance.now() - m.t < 3000 && g.getSyncParameter(m.s, g.SYNC_STATUS) === g.UNSIGNALED) return true; if (m) g.deleteSync(m.s); this.mark = null; return false; }
  tick(dt) {
    if (!this.on) return; this.t += Math.min(dt, .1); const w = this.w; w.calm = this.calm; if (this.want !== this.at && this.t >= (this.hold || 0) && this.can(this.want)) { if (this.calm || this.jump) this.still(this.want); else w.go(this.want, SEC(this.at, this.want), this.t); this.at = this.want; this.jump = false; }
    w.draw(this.calm ? 40 : this.t); { const g = this.a.g; this.mark = { t: performance.now(), s: g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0) }; g.flush(); } if (dt > 0 && dt < .5) { this.slow += (dt - this.slow) * .03; if (!this.fixed && this.t > 3 && this.slow > .024 && this.a.scale > .5) { this.a.scale = Math.max(.5, this.a.scale - .12); this.slow = .016; } } // a weak card: fewer points, never fewer frames
  }
  get still_() { return !this.w.fly; }
  // where a point shows, in parts of the window; null: out of view
  spot(p) { const q = this.w.spot(p); return q && q[0] > -.1 && q[0] < 1.1 && q[1] > -.1 && q[1] < 1.1 ? q : null; }
  ship(life, id) { const n = PLACE[life], s = n && this.w.things[n]?.ships[BERTH[n][id]]; return s && this.spot([s.world[0] + s.R[1][0] * 16, s.world[1] + s.R[1][1] * 16, s.world[2] + s.R[1][2] * 16]); }
  parts(life, id) { const n = PLACE[life]; return n ? this.w.points(`${n}:${BERTH[n][id]}`).map((p) => this.spot(p)) : []; }
}
