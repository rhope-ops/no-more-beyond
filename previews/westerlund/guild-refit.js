// The ship with other modules, for the pictures of the drydock (guild-dock.js has the rules): the Jackal as she is drawn, but without what stands at one place, and each module of the stock alone, built for that mount
//   const s = await ship(id)      { G, spots }: a new ship. id: a place that is empty on it, null: nothing is missing. spots: the mounts of that place, { m: matrix in the ship, s: size of what stood there }
//   const G = await module(q, spots)   q: { part, maker, set } or null for an empty mount, one on each of the spots
//   dispose(G)
import { THREE } from './stage.js'; import { Yard, assemble } from './yard.js'; import { ARMS } from './arms.js'; import { M, rng } from './kit.js'; import { PARTS } from './parts.js'; import { FIT, shareOf } from './guild-dock.js';
const Q = Math.PI / 2, SEED = [8, -1]; // of the Jackal, as in guild-hurt.js
// which of its mounts is which place. z: the side of the ship
const WHO = (name, z) => ({ Railgun: 'top', Laser: z > 0 ? 'lasers' : 'beam', 'Missile cells': 'cells', 'Point defence': 'guard', Sensor: 'sensor', 'Spine railgun': 'guns' })[name];
class Bare extends Yard {
  constructor(pal, seed, id) { super(pal, seed); this.empty = id; this.spots = []; this.gone = []; }
  // what stands there is built like everything else, and only goes when the ship is ready: the small things on the hull are scattered over all that is there (fit-out), so they stay where they are
  off(name, x, y, z, s, o, build) {
    let mine = false; this.at(x, y, z, () => { mine = WHO(name, this.m.elements[14]) === this.empty; if (mine) this.spots.push({ m: this.m.clone(), s }); }, o?.rx || 0, o?.ry || 0, o?.rz || 0); if (!mine) return build();
    const p = this.cur, n = this.all.length, a = p.pos.length, m = this.mouths?.length || 0, l = this.lids?.length || 0; build(); this.gone.push({ p, a, b: p.pos.length, parts: this.all.slice(n), mouths: this.mouths?.slice(m) || [], lids: this.lids?.slice(l) || [] }); return this;
  }
  // all its triangles shrink to a point. Nothing is cut out of the lists, because other things count along them
  model() { const nil = (P, a = 0, b = P.length) => { for (let i = a; i < b; i++) P[i] = P[a + (i - a) % 3]; }; for (const { p, a, b, parts, mouths, lids } of this.gone) { nil(p.pos, a, b); for (const q of parts) nil(q.pos); for (const q of lids) nil(q.pos); if (this.mouths) this.mouths = this.mouths.filter((q) => !mouths.includes(q)); } return super.model(); }
  arm(job, name, x, y, z, s, o, still) { return this.off(name, x, y, z, s, o, () => super.arm(job, name, x, y, z, s, o, still)); }
  cells(x, y, z, nx, nz, s) { return this.off('Missile cells', x, y, z, s * 1.6, null, () => super.cells(x, y, z, nx, nz, s)); }
  // the bow guns lie inside the blades. What replaces them stands on the blade over the breech
  mod(kind, name, x, y, z, r, moves) { if (name === 'Spine railgun' && this.empty === 'guns') this.at(x - 14, 4.5, 0, () => this.spots.push({ m: this.m.clone(), s: 3.2 })); return super.mod(kind, name, x, y, z, r, moves); }
}
export async function ship(id = null) { const m = await import('./new-exu.js'), y = new Bare(m.pal, SEED[0], id); m.models.P.role1[2](y); const G = assemble(y, m.look, SEED[1], 'exu'); if (m.dress) m.dress(THREE, G); G.userData.step(0, false); for (const p of G.userData.parts) if (p.plume) p.plume.visible = false; return { G, spots: y.spots }; }

// ---- the modules. m: how large one is on a small ship. The weapons are those of each faction (arms.js), the rest is made here, by the Guild
const SIZE = { rail: 3.2, laser: 2.7, beam: 3.2, emp: 2.9, cutter: 2.4, flak: 2.5, guard: 1.8, sensor: 3.6, shield0: 2.2, shield: 3.2 }, BOX = 3;
const JOB = { rail: 'rail', laser: 'laser', beam: 'laser', cutter: 'cut', flak: 'guard', guard: 'laser', sensor: 'sensor', shield0: 'shield', shield: 'shield' }, up = (k, fn) => k.at(0, 0, 0, fn, 0, 0, Q);
const THING = {
  cells: (k, a) => a.cells(k, 1.55, 3, 2), decoy: (k, a) => a.cells(k, .85, 4, 2), sand: (k, a) => { a.cells(k, 1.5, 2, 1); k.cyl(-1.9, 1.9, .5, .5, .7, 1.6, 'foil', M.foil); k.cyl(-1.9, 1.9, .5, .5, .7, -1.6, 'foil', M.foil); },
  // a horn of coils on a fork: what it sends goes out to the front
  emp: (k) => { k.cyl(-1.5, -.7, .75, .75, 2, 0, 'hull2', M.hull, 'oct'); k.cyl(-.7, 1.5, .2, .2, 2, 0, 'dark', M.bare); for (const [x, r] of [[-.3, .62], [.3, .86], [.9, 1.14], [1.5, 1.46]]) k.ring(x, r, .09, .1, x > 1 ? 'rust' : 'hull2', M.bare, { y: 2, n: 28 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.strut([-.7, 2 + Math.cos(a) * .4, Math.sin(a) * .4], [1.5, 2 + Math.cos(a) * 1.4, Math.sin(a) * 1.4], .05, 'truss', M.bare, 5); } k.ball(1.5, 2, 0, .2, 'fold', M.glow); for (const z of [-.85, .85]) k.strut([-1.1, .1, z * 1.2], [-1.1, 2, z], .16, 'trim', M.haz, 6); k.box(-1.1, .15, 0, 1.6, .3, 2.6, 'dark', M.dark); k.box(-2, 1.9, 0, .8, .9, .9, 'c1', M.hull); },
  rad2: (k) => { for (const z of [-1.7, 1.7]) k.cyl(-2.6, 2.6, .26, .26, .4, z, 'foil', M.foil); k.row(8, -2.3, 2.3, (x) => { k.box(x, 1.9, 0, .1, 3, 3.6, 'dark', M.bare); k.box(x, 3.45, 0, .22, .16, 3.7, 'rust', M.bare); }); },
  sink: (k) => { for (const z of [-1.1, 1.1]) { k.capsule(0, 1.35, z, 1, 3.6, 'foil', M.foil); for (const x of [-1.2, 1.2]) k.box(x, .7, z, .3, 1.5, 2.3, 'trim', M.haz); } k.strut([-2, 2.3, -1.1], [-2, 2.3, 1.1], .14, 'hull2', M.bare); },
  bank: (k) => { k.box(0, .2, 0, 5, .4, 3.4, 'dark', M.dark); for (const z of [-.85, .85]) k.row(3, -1.6, 1.6, (x, i) => { k.box(x, 1.25, z, 1.35, 1.7, 1.4, ['c1', 'c2', 'c3'][(i + (z > 0 ? 1 : 0)) % 3], M.hull); k.box(x, 2.18, z, .3, .16, .3, 'dark', M.bare); }); k.strut([-1.6, 2.3, -.85], [1.6, 2.3, -.85], .09, 'trim', M.bare); k.strut([-1.6, 2.3, .85], [1.6, 2.3, .85], .09, 'trim', M.bare); },
  drive4: (k) => { for (const y of [1.5, 3.9]) for (const z of [-1.2, 1.2]) k.coil(1.2, y, z, 1.1, 2.4, 4); k.box(2.2, 2.7, 0, 1.6, 4.4, 4.4, 'hull2', M.hull); }, reactor2: (k) => k.at(0, 3.1, 0, (q) => q.drum(0, 2.9, 5)),
};
// the foot says how far a gun turns: held by two walls and a strap, stopped by four blocks, or free on a drum
const FOOT = { fixed: (k, s) => { for (const z of [-1, 1]) k.box(s * .15, s * .42, z * s * .98, s * 2.5, s * .84, s * .2, 'hull2', M.hull); for (const x of [-.6, .9]) k.box(s * x, s * .1, 0, s * .3, s * .2, s * 2.3, 'trim', M.haz); return 0; }, narrow: (k, s) => { for (const x of [-1.25, 1.25]) for (const z of [-1, 1]) k.box(s * x, s * .2, z * s * .72, s * .3, s * .4, s * .5, 'trim', M.haz); return 0; }, wide: (k, s) => { up(k, (q) => { q.cyl(0, s * .4, s * 1.02, s * .9, 0, 0, 'hull2', M.bare); q.cyl(s * .4, s * .46, s * .84, s * .84, 0, 0, 'dark', M.bare); q.ring(s * .4, s * .93, s * .045, s * .05, 'trim', M.bare, { n: 40 }); }); return s * .46; } };
const empty = (k, s) => { up(k, (q) => { q.cyl(0, s * .16, s * .82, s * .74, 0, 0, 'hull2', M.bare, 'oct'); q.cyl(s * .16, s * .2, s * .46, s * .46, 0, 0, 'void', M.void); }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * s * .72, s * .12, z * s * .72, s * .2, s * .24, s * .2, 'trim', M.haz); };
const loaded = {}, fleet = async (f) => (loaded[f] ??= await import(`./new-${f}.js`));
export async function module(q, spots, id = 'top') {
  const maker = q?.maker || 'exu', home = await fleet(maker), exu = await fleet('exu'), spc = await fleet('spc'), y = new Yard({ ...spc.pal, ...exu.pal, ...home.pal, arms: maker }, 5), p = FIT.find((x) => x.id === id);
  for (const { m, s } of spots) {
    y.m.copy(m); y.r = rng(11); if (!q) { empty(y, s); continue; } const part = q.part, k = Math.cbrt(shareOf(p, part)), guns = ['gun', 'tool'].includes(PARTS[part].kind), own = JOB[part], same = maker === 'exu' && part === p.has /* what she came with keeps its size */, size = same ? s : (SIZE[part] || BOX) * (id === 'cells' ? (own ? .85 : 1.3) : id === 'guard' ? .85 * Math.max(.72, k) : Math.max(.85, k)), lift = same ? 0 : { cells: .55, sensor: .5 }[id] || 0; const h = lift + (guns && q.set ? FOOT[q.set](y, part === 'emp' ? size * .72 : size) : 0);
    y.at(0, h, 0, (z) => (own ? ARMS[maker][own](z, size, {}) : THING[part](z, ARMS[maker])), 0, 0, 0, own ? 1 : size / BOX);
  }
  y.m.identity(); const G = assemble(y, home.look, 0, maker); G.userData.step(0, false); for (const x of G.userData.parts) if (x.plume) x.plume.visible = false; return G;
}
export function dispose(G) { G.removeFromParent(); const seen = new Set(); G.traverse((o) => { for (const x of [o.geometry, o.material]) if (x && !seen.has(x)) { seen.add(x); x.userData?.u?.uAO?.value?.dispose?.(); x.dispose?.(); } }); }
