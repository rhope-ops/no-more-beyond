// A ship of its own that can break, for the picture of the yard: each broken part is a real hole in the real hull, made with the damage model of the fight (sim.js)
//   const w = await wreck('exu', 'role1'); w.G, w.u; w.hurt(point, r, seed)   takes the hull away round a point of the ship; w.whole()   makes it new again
import { Yard, assemble } from './yard.js';
const rnd = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export async function wreck(f, k) {
  const m = await import(`./new-${f}.js`), y = new Yard(m.pal, k.length * 7 + (+k.slice(-1) || 0) - 28); m.models.P[k][2](y); const G = assemble(y, m.look, (+k.slice(-1) || 0) - 2, f), u = G.userData; if (m.dress) { u.arm(); m.dress((await import('./stage.js')).THREE, G); } u.arm();
  const dark = () => { for (const p of u.parts) if (p.plume) p.plume.visible = false; }; u.step(0, false); dark();
  // takes all cells in a ball away, without a flash
  const bite = (S, x, r) => { const near = new Set(); let n = 0; for (const c of S.chunks) { if (!c.cells.length || c.bit) continue; let q = 0; for (const i of c.cells) { const e = c.u.cells[i]; if (Math.hypot(e[0] - x[0], e[1] - x[1], e[2] - x[2]) < r) { c.u.own[i] = -1; q++; } } if (q) { n += q; c.cells = c.cells.filter((i) => c.u.own[i] === c.id); S.changed.add(c); near.add(c); } } if (n) S.split(S.place([...near][0], x), { e: .05, r: 4 }); return n; };
  return { G, u, whole() { u.reset(); u.step(0, false); dark(); },
    hurt(at, r, seed = 1) {
      const S = u.sim, R = rnd(seed); u.fight = true; S.hits ||= 1; let n = bite(S, at, r * .75); for (let i = 0; i < 5; i++) { const a = at.map((x, j) => x + (R() - .5) * r * [2.6, 1.2, 1.6][j]); n += bite(S, a, r * (.3 + R() * .3)); S.fx.push({ kind: 'blast', p: a, rest: a, r: r * (.5 + R() * .4) }); }
      // the loose pieces go away and the edges cool. The ship itself stays where it is
      const still = [[S.main, [...S.main.p], [...S.main.q]]]; for (let t = 0; t < 26; t += .2) { u.step(.2, true); for (const [b, p, q] of still) { b.p = [...p]; b.q = [...q]; b.v = [0, 0, 0]; b.o = [0, 0, 0]; } } u.step(0, false); dark(); return n; } };
}
