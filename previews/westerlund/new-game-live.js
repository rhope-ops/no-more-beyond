// The live picture behind the new game: the home world, its capital, and the place in it where each job is. One camera that never cuts.
// Supports all six Union job places (dock, pier, survey, yard, harbour, arrivals) and live 3D capital + starter-ship views for all nine factions.
// ?ms on the address: shows frame time and rendered corners in the corner.
import { Alive } from './alive.js'; import { World, PLACES, FACTIONS } from './alive-place.js';
// the place of each Union job, and where its ships lie there
export const PLACE = { officer: 'dock', volunteer: 'pier', surveyor: 'survey', tow: 'yard', delegate: 'harbour', custom: 'arrivals' };
export const BERTH = {
  dock: { jackal: 'jackal', watch: 'watch' },
  pier: { tranquility: 'calm', ilmenite: 'mine' },
  survey: { explore: 'look', ilmenite: 'mine' },
  yard: { haul: 'haul', tranquility: 'calm' },
  harbour: { watch: 'watch', explore: 'look' },
  arrivals: { fight: 'fight', haul: 'haul', explore: 'look', blank: 'blank' },
};
// what the words point out on each real ship, in the order of NEAR (alive-place.js)
export const PARTS_OF = {
  jackal: [['Spine railgun', 'Heavy bow bore for quick strikes.'], ['Bridge', 'You and nineteen others.'], ['Missile pods', 'Salvoes for armored hulls.'], ['Folder engine', 'Your way to other stars.']],
  fight: [['Spine railgun', 'Heavy bow bore for quick strikes.'], ['Bridge', 'You and eleven others.'], ['Missile pods', 'Nine missiles in the racks.'], ['Folder engine', 'Your way to other stars.']],
  haul: [['Mining lasers', 'Warship lasers, for hard rock.'], ['Bridge', 'You and eleven others.'], ['Crane', 'It lifts what you find.'], ['Two tugs', 'They bring in the big pieces.']],
  ilmenite: [['Mining lasers', 'Cutter beams for deep ore.'], ['Bridge', 'You and twelve others.'], ['Salvage crane', 'Hauls ore and cut plate.'], ['Two tugs', 'They bring in the big pieces.']],
  tranquility: [['Railgun', 'It runs the whole length of the bow.'], ['Bridge', 'You and twenty others.'], ['Folder engine', 'Your way to other stars.'], ['Guard guns', 'They stop missiles.']],
  watch: [['Railgun', 'It fires out from under the plate.'], ['Second railgun', 'This one turns.'], ['Bridge', 'You and twenty-three others.'], ['Folder engine', 'Your way to other stars.']],
  explore: [['Decoys', 'They draw missiles away.'], ['Bridge', 'You and eleven others.'], ['Folder engine', 'The fastest for its size.'], ['Sensors', 'Three of them, and a lab.']],
  blank: [['Slipway frame', 'Open berth for your own build.'], ['Power umbilical', 'Ready for reactor and drive.'], ['Mount gantry', 'Fits standard Union modules.'], ['Guide beacons', 'Clears once your hull can fly.']],
  fac0: [['Primary weapon', 'Fitted to faction doctrine.'], ['Command deck', 'Bridge and fire control.'], ['Drive section', 'Main burn and attitude jets.'], ['Folder engine', 'Jump core for Westerlund.']],
  fac1: [['Primary mount', 'Hull-fitted armament or tool.'], ['Command deck', 'Control and sensors.'], ['Utility bay', 'Cargo, pods, or work gear.'], ['Folder engine', 'Jump core for Westerlund.']],
};
const SEC = (from, to) => (from === to ? 0 : to.includes(':') || from.includes(':') ? (to.split(':')[0] === from.split(':')[0] ? 2.4 : 6.5) : from === 'home' ? 7.5 : to === 'home' ? 6.0 : from === 'capital' ? 6.0 : to === 'capital' ? 5.2 : 6.8);
export const able = () => { try { const g = document.createElement('canvas').getContext('webgl2'); return !!g && !!g.getExtension('EXT_color_buffer_float'); } catch { return false; } };

export class Live {
  constructor(root, base = './', faction = 'exu') {
    this.root = root; this.faction = FACTIONS[faction] ? faction : 'exu';
    const c = this.canvas = document.createElement('canvas'); c.className = 'world'; c.setAttribute('aria-hidden', 'true'); root.prepend(c);
    this.a = new Alive(c, { samples: 4 }); this.w = new World(this.a, base, this.faction);
    this.at = 'home'; this.want = 'home'; this.t = 0; this.calm = false; this.slow = 0; this.loading = new Map();
    if (new URLSearchParams(location.search).has('ms')) { this.hud = document.createElement('p'); this.hud.className = 'ms-hud'; this.hud.setAttribute('aria-hidden', 'true'); root.append(this.hud); }
  }
  async start(ready) {
    const w = this.w; if (this.faction === 'exu') await w.pictures(); this.on = true; ready?.();
    await w.city(); this.city = true;
    if (this.faction !== 'exu') { this.all = true; return; }
    // Load the primary job places in the background; any clicked job loads immediately on demand via ensure()
    for (const n of ['dock', 'yard', 'harbour', 'pier', 'survey', 'arrivals']) await this.ensure(n);
    this.all = true;
  }
  ensure(n) {
    if (this.faction !== 'exu' || !PLACES[n]) return Promise.resolve();
    if (this.w.things[n]) return Promise.resolve();
    if (!this.loading.has(n)) this.loading.set(n, this.w.place(n).catch((e) => { this.loading.delete(n); console.warn('place load failed', n, e); }));
    return this.loading.get(n);
  }
  size() { const r = this.root.getBoundingClientRect(), k = Math.min(1.5, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k), c = this.canvas; if (W && (c.width !== W || c.height !== H)) { c.width = W; c.height = H; } }
  look(to, hold = 0) {
    if (to !== this.want) { this.want = to; this.hold = this.t + hold; }
    const base = typeof to === 'string' ? to.split(':')[0] : null;
    if (base && PLACES[base] && this.city) this.ensure(base);
  }
  can(to) {
    if (to === 'home') return true;
    if (!this.city) return false;
    if (this.faction !== 'exu') return true;
    return to === 'capital' ? this.city : !!this.w.things[to.split(':')[0]];
  }
  hot(id) { const w = this.w.wake; for (const k in w) w[k].to = 0; if (id) (w[id] ||= { v: 0, to: 0, t: this.t }).to = 1; }
  still(to) { const w = this.w, s = w.stand(to); w.eye = s.eye; w.q = s.q; w.fov = s.fov; w.side = s.side || 0; w.v = [0, 0, 0]; w.fly = null; w.here = to.split(':')[0]; w.near = s.ways ? s : null; this.at = to; }
  behind() { const g = this.a.g, m = this.mark; if (!this.on || !g) return false; if (m && performance.now() - m.t < 3000 && g.getSyncParameter(m.s, g.SYNC_STATUS) === g.UNSIGNALED) return true; if (m) g.deleteSync(m.s); this.mark = null; return false; }
  tick(dt) {
    if (!this.on) return;
    this.t += Math.min(dt, .1); const w = this.w; w.calm = this.calm;
    if (this.want !== this.at && this.t >= (this.hold || 0) && this.can(this.want)) {
      if (this.calm || this.jump) this.still(this.want); else w.go(this.want, SEC(this.at, this.want), this.t);
      this.at = this.want; this.jump = false;
    }
    const t0 = performance.now();
    w.draw(this.calm ? 40 : this.t);
    if (this.hud) this.hud.textContent = `${(performance.now() - t0).toFixed(1)} ms · ${(this.a.count.corners / 1e6).toFixed(2)}M corners · ${this.a.count.draws} draws`;
    { const g = this.a.g; this.mark = { t: performance.now(), s: g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0) }; g.flush(); }
    if (dt > 0 && dt < .5) { this.slow += (dt - this.slow) * .03; if (!this.fixed && this.t > 3 && this.slow > .024 && this.a.scale > .5) { this.a.scale = Math.max(.5, this.a.scale - .12); this.slow = .016; } }
  }
  get still_() { return !this.w.fly; }
  spot(p) { const q = this.w.spot(p); return q && q[0] > -.05 && q[0] < 1.05 && q[1] > -.05 && q[1] < 1.05 ? q : null; }
  ship(life, id) {
    if (this.faction !== 'exu') {
      const idx = id === 's1' ? 1 : 0, sp = this.w.cfg.shipAt?.[idx];
      return sp && this.spot([sp[0], sp[1] + 24, sp[2]]);
    }
    const n = PLACE[life];
    if (n === 'arrivals' && id === 'blank') return this.spot(PLACES.arrivals.to([62, 50, -46]));
    const s = n && this.w.things[n]?.ships[BERTH[n]?.[id]];
    return s && this.spot([s.world[0] + s.R[1][0] * 16, s.world[1] + s.R[1][1] * 16, s.world[2] + s.R[1][2] * 16]);
  }
  parts(life, id) {
    if (this.faction !== 'exu') return this.w.points(`bay:${id}`).map((p) => this.spot(p));
    const n = PLACE[life]; return n ? this.w.points(`${n}:${BERTH[n]?.[id]}`).map((p) => this.spot(p)) : [];
  }
}
