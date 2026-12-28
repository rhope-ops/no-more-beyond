// A ship of its own that can break, for the pictures of the yard, the pier and the repairs: each broken part is a real hole in the real hull, in the cells of the damage model and the skin of the fight (sim.js, yard.js), with the soot of the firing solution round it (lock-wear.js)
//   const w = await wreck('exu', 'role1'); w.G, w.u
//   w.balls(at, r, seed)      the balls of one hole round a point of the ship: { p, r, eat }. eat: so much of the ball takes the hull away. Always the same for the same seed. The large one in the middle is the last
//   w.hurt([[balls, k], …])   breaks the ship at these places and nowhere else. k: how large each ball of the place still is, 1 to 0 (all 1 if not given). Gives how many cells of the hull are gone
//   w.grow([[balls, k], …])   the same places a little larger or smaller, without new cells: for the pictures between two calls of hurt()
//   w.now                   free for whoever breaks it: a name of what is broken now. hurt() and whole() empty it
//   w.whole(), w.soot = 0 … 1, w.glow(i, x)   mark i (balls in their order) glows: 0 cold, 1 just welded.  w.burn(gain, t)   the engines
import { THREE } from './stage.js'; import { Yard, assemble } from './yard.js'; import { Wear } from './lock-wear.js';
export const MARKS = 16 /* the skin keeps so many (yard.js) */, BALLS = 4, WIDE = { guns: 6.6, cells: 6 } /* m: a hole of 4.5 m would only burn these two places of the Jackal */; const SCORCH = 1.15;
const rnd = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function balls(at, r, seed = 1) {
  const R = rnd(seed), l = []; for (let i = 0; i < BALLS - 1; i++) { const p = at.map((x, j) => x + (R() - .5) * r * [2.6, 1.2, 1.6][j]); l.push({ p, r: r * (.5 + R() * .4), eat: .3 / .7 + R() * .3 }); }
  return [...l, { p: [...at], r: r * .86, eat: .87 }];
}
export async function wreck(f, k) {
  const m = await import(`./new-${f}.js`), y = new Yard(m.pal, k.length * 7 + (+k.slice(-1) || 0) - 28); m.models.P[k][2](y); const G = assemble(y, m.look, (+k.slice(-1) || 0) - 2, f), u = G.userData; if (m.dress) { u.arm(); m.dress(THREE, G); } u.arm();
  let gain = 0, time = 0; const flames = () => { for (const p of u.parts) if (p.plume) { p.plume.visible = gain > .01; p.plume.userData.u.uG.value = gain; p.plume.userData.u.uT.value = time; } }; u.step(0, false); flames();
  let skin = null; G.traverse((o) => { skin ??= o.material?.userData?.u?.uHit ? o.material.userData.u : null; }); const wear = new Wear({ g: G }, G); wear.u.uHit = skin.uHit; wear.u.uAge = skin.uAge; wear.free(); wear.made = new Map();
  // no sun shines into a hull: what is seen from behind, through a hole, lies in the dark. The skin itself (lock-wear.js) stays as it is
  const inside = () => { for (const m of wear.made.values()) { if (!m.isMeshStandardMaterial || m.userData.inside) continue; m.userData.inside = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('if(uSoot>0.){', 'if(!gl_FrontFacing){gA*=.13;gE*=.2;gM*=.3;}if(uSoot>0.){'); }; m.customProgramCacheKey = () => `${key}-inside`; m.needsUpdate = true; } };
  const ribs = []; G.traverse((o) => { if (o.isMesh && o.material?.isMeshStandardMaterial && o.geometry.attributes.cid && !o.material.userData?.u) ribs.push(o); }); // the torn frames of the fight are small loose boards: so near they look like paper
  const dress = () => { G.traverse((o) => { if (o.userData.was) o.material = o.userData.was; }); wear.put(G, wear.u, wear.made); inside(); for (const o of ribs) o.visible = false; }; dress(); // the ship gives its guns their first skin back when a cell changes, and a skin must not be put on twice
  // takes all cells in a ball away, without a flash
  const bite = (S, x, r) => { let n = 0; for (const c of S.chunks) { if (!c.cells.length || c.bit) continue; let q = 0; for (const i of c.cells) { const e = c.u.cells[i]; if (Math.hypot(e[0] - x[0], e[1] - x[1], e[2] - x[2]) < r) { c.u.own[i] = -1; q++; } } if (q) { n += q; c.cells = c.cells.filter((i) => c.u.own[i] === c.id); S.changed.add(c); } } return n; };
  const grow = (list) => { let i = 0; for (const [l, k] of list) l.forEach((b, j) => { const s = k ? k[j] : 1; if (i < MARKS) { skin.uHit.value[i].set(...b.p, Math.max(1e-3, b.r * s * SCORCH)); if (skin.uAge.value[i] < 1) skin.uAge.value[i] = 26; } i++; }); for (; i < MARKS; i++) skin.uHit.value[i].set(0, 0, 0, 0); };
  return { G, u, wear, balls, grow, now: null, whole() { this.now = null; u.reset(); u.step(0, false); flames(); dress(); }, burn(g, t) { gain = g; time = t; flames(); }, glow(i, x) { skin.uAge.value[i] = 26 - 24.5 * x; }, get soot() { return wear.soot; }, set soot(x) { wear.soot = x; },
    hurt(list) {
      this.now = null; u.reset(); u.fight = true; const S = u.sim; S.hits ||= 1; let n = 0; for (const [l, k] of list) l.forEach((b, j) => { const s = k ? k[j] : 1; if (s > .04) n += bite(S, b.p, b.r * b.eat * s); });
      // what hangs on nothing any more goes far away. The ship itself stays where it is
      if (n) S.split(S.place([...S.main.chunks][0], list[0][0].at(-1).p), { e: .05, r: 4 }); for (const b of S.bodies) if (b !== S.main) b.p = b.p.map((x) => x + 1e5); for (const b of S.bodies) { b.v = [0, 0, 0]; b.o = [0, 0, 0]; } S.fx.length = 0; S.queue.length = 0; S.fires.clear();
      for (let i = 0; i < 12; i++) u.step(0, false, true); u.st.alert = 0; u.step(0, false); /* the guns stay as they were */ skin.uAge.value.fill(26); grow(list); flames(); dress(); return n; } };
}
