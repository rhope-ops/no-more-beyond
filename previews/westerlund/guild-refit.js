// The ship with other modules, for the pictures of the drydock (guild-dock.js has the rules): the Jackal as she is drawn, but without what stands at one place, and each module of the stock alone, built for that mount
//   const s = await ship(id)      { G, spots }: a new ship. id: a place that is empty on it, null: nothing is missing. spots: the mounts of that place, { m: matrix in the ship, s: size of what stood there }
//   const G = await module(q, spots)   q: { part, maker, set } or null for an empty mount, one on each of the spots
//   dispose(G)
import { THREE } from './stage.js'; import { Yard, assemble } from './yard.js'; import { ARMS } from './arms.js'; import { M, rng } from './kit.js'; import { PARTS } from './parts.js'; import { FIT, shareOf } from './guild-dock.js';
const Q = Math.PI / 2, SEED = [8, -1]; // of the Jackal, as in guild-hurt.js
// which of its mounts is which place. z: the side of the ship
const WHO = (name, z) => ({ Railgun: 'top', Laser: z > 0 ? 'lasers' : 'beam', 'Missile cells': 'cells', 'Point defence': 'guard', Sensor: 'sensor', 'Spine railgun': 'guns' })[name];
class Bare extends Yard {
  constructor(pal, seed, id) { super(pal, seed); this.empty = id; this.spots = []; }
  // what stands there is built and then taken away, so all that the model draws by chance stays as it is
  off(name, x, y, z, s, o, build) {
    let mine = false; this.at(x, y, z, () => { mine = WHO(name, this.m.elements[14]) === this.empty; if (mine) this.spots.push({ m: this.m.clone(), s }); }, o?.rx || 0, o?.ry || 0, o?.rz || 0); if (!mine) return build();
    const p = this.cur, n = this.all.length, KEYS = ['pos', 'nor', 'col', 'mat'], at = KEYS.map((k) => p[k].length), m = this.mouths?.length || 0, l = this.lids?.length || 0; build(); KEYS.forEach((k, i) => { p[k].length = at[i]; for (const q of this.all.slice(n)) q[k].length = 0; }); if (this.mouths) this.mouths.length = m; if (this.lids) this.lids.length = l; return this;
  }
  arm(job, name, x, y, z, s, o, still) { return this.off(name, x, y, z, s, o, () => super.arm(job, name, x, y, z, s, o, still)); }
  cells(x, y, z, nx, nz, s) { return this.off('Missile cells', x, y, z, s * 1.6, null, () => super.cells(x, y, z, nx, nz, s)); }
  // the bow guns lie inside the blades. What replaces them stands on the blade over the breech
  mod(kind, name, x, y, z, r, moves) { if (name === 'Spine railgun' && this.empty === 'guns') this.at(x - 14, 4.5, 0, () => this.spots.push({ m: this.m.clone(), s: 3.2 })); return super.mod(kind, name, x, y, z, r, moves); }
}
export async function ship(id = null) { const m = await import('./new-exu.js'), y = new Bare(m.pal, SEED[0], id); m.models.P.role1[2](y); const G = assemble(y, m.look, SEED[1], 'exu'); if (m.dress) m.dress(THREE, G); G.userData.step(0, false); for (const p of G.userData.parts) if (p.plume) p.plume.visible = false; return { G, spots: y.spots }; }

// ---- the modules. m: how large one is on a small ship. The weapons are those of each faction (arms.js), the rest is made here, by the Guild
const SIZE = { rail: 3.2, laser: 2.7, beam: 3.2, emp: 4.4, cutter: 2.4, flak: 2.5, guard: 1.8, sensor: 3.6, shield0: 2.2, shield: 3.2 }, BOX = 3;
const JOB = { rail: 'rail', laser: 'laser', beam: 'laser', emp: 'sensor', cutter: 'cut', flak: 'guard', guard: 'laser', sensor: 'sensor', shield0: 'shield', shield: 'shield' }, up = (k, fn) => k.at(0, 0, 0, fn, 0, 0, Q);
const THING = {
  cells: (k, a) => a.cells(k, 1.55, 3, 2), decoy: (k, a) => a.cells(k, .85, 4, 2), sand: (k, a) => { a.cells(k, 1.5, 2, 1); k.cyl(-1.9, 1.9, .5, .5, .7, 1.6, 'foil', M.foil); k.cyl(-1.9, 1.9, .5, .5, .7, -1.6, 'foil', M.foil); },
  rad2: (k) => { for (const z of [-1.7, 1.7]) k.cyl(-2.6, 2.6, .26, .26, .4, z, 'foil', M.foil); k.row(8, -2.3, 2.3, (x) => { k.box(x, 1.9, 0, .1, 3, 3.6, 'dark', M.bare); k.box(x, 3.45, 0, .22, .16, 3.7, 'rust', M.bare); }); },
  sink: (k) => { for (const z of [-1.1, 1.1]) { k.capsule(0, 1.35, z, 1, 3.6, 'foil', M.foil); for (const x of [-1.2, 1.2]) k.box(x, .7, z, .3, 1.5, 2.3, 'trim', M.haz); } k.strut([-2, 2.3, -1.1], [-2, 2.3, 1.1], .14, 'hull2', M.bare); },
  bank: (k) => { k.box(0, .2, 0, 5, .4, 3.4, 'dark', M.dark); for (const z of [-.85, .85]) k.row(3, -1.6, 1.6, (x, i) => { k.box(x, 1.25, z, 1.35, 1.7, 1.4, ['c1', 'c2', 'c3'][(i + (z > 0 ? 1 : 0)) % 3], M.hull); k.box(x, 2.18, z, .3, .16, .3, 'dark', M.bare); }); k.strut([-1.6, 2.3, -.85], [1.6, 2.3, -.85], .09, 'trim', M.bare); k.strut([-1.6, 2.3, .85], [1.6, 2.3, .85], .09, 'trim', M.bare); },
  drive4: (k) => { for (const y of [1.5, 3.9]) for (const z of [-1.2, 1.2]) k.coil(1.2, y, z, 1.1, 2.4, 4); k.box(2.2, 2.7, 0, 1.6, 4.4, 4.4, 'hull2', M.hull); }, reactor2: (k) => k.at(0, 3.1, 0, (q) => q.drum(0, 2.9, 5)),
};
// the foot says how far a gun turns: held by two walls and a strap, stopped by four blocks, or free on a drum
const FOOT = { fixed: (k, s) => { for (const z of [-1, 1]) k.box(s * .15, s * .42, z * s * .98, s * 2.5, s * .84, s * .2, 'hull2', M.hull); for (const x of [-.6, .9]) k.box(s * x, s * .1, 0, s * .3, s * .2, s * 2.3, 'trim', M.haz); return 0; }, narrow: (k, s) => { for (const x of [-1.25, 1.25]) for (const z of [-1, 1]) k.box(s * x, s * .2, z * s * .72, s * .3, s * .4, s * .5, 'trim', M.haz); return 0; }, wide: (k, s) => { up(k, (q) => { q.cyl(0, s * .5, s * 1.02, s * .92, 0, 0, 'hull2', M.bare); q.cyl(s * .44, s * .54, s * 1.06, s * 1.06, 0, 0, 'trim', M.haz); }); return s * .5; } };
const empty = (k, s) => { up(k, (q) => { q.cyl(0, s * .16, s * .82, s * .74, 0, 0, 'hull2', M.bare, 'oct'); q.cyl(s * .16, s * .2, s * .46, s * .46, 0, 0, 'void', M.void); }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * s * .72, s * .12, z * s * .72, s * .2, s * .24, s * .2, 'trim', M.haz); };
const loaded = {}, fleet = async (f) => (loaded[f] ??= await import(`./new-${f}.js`));
export async function module(q, spots, id = 'top') {
  const maker = q?.maker || 'exu', home = await fleet(maker), exu = await fleet('exu'), spc = await fleet('spc'), y = new Yard({ ...spc.pal, ...exu.pal, ...home.pal, arms: maker }, 5), p = FIT.find((x) => x.id === id);
  for (const { m, s } of spots) {
    y.m.copy(m); y.r = rng(11); if (!q) { empty(y, s); continue; } const part = q.part, k = Math.cbrt(shareOf(p, part)), guns = ['gun', 'tool'].includes(PARTS[part].kind), own = JOB[part], size = (SIZE[part] || BOX) * (id === 'guard' ? .85 * Math.max(.72, k) : Math.max(.7, k)), h = guns && q.set ? FOOT[q.set](y, size) : 0;
    y.at(0, h, 0, (z) => (own ? ARMS[maker][own](z, size, {}) : THING[part](z, ARMS[maker])), 0, 0, 0, own ? 1 : size / BOX);
  }
  y.m.identity(); const G = assemble(y, home.look, 0, maker); G.userData.step(0, false); for (const x of G.userData.parts) if (x.plume) x.plume.visible = false; return G;
}
export function dispose(G) { G.removeFromParent(); const seen = new Set(); G.traverse((o) => { for (const x of [o.geometry, o.material]) if (x && !seen.has(x)) { seen.add(x); x.dispose?.(); } }); }
