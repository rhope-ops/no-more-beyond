// The ships and stations of the world as models. One model of each kind is built and kept; a scene gets a copy (instance() of yard.js). The oldest unused ones go when there are too many
import { Yard, assemble } from './yard.js';
const cache = new Map(), KEEP = 5;
// the parts of a faction that the show room keeps in other files
export async function fleet(f, l) { const m = await import(`./fleet-${f}.js`); if (l === 'P' || l === 'W') return import(`./new-${f}.js`); if (l === 'O') return import('./diamond-cng.js').then((d) => ({ pal: m.pal, look: m.look, dress: m.dress, models: d.models })); if (l === 'R' && !m.models.R) m.models.R = (await import(`./roles-${f}.js`)).roles; return m; }
export async function model(f, l, k) {
  const id = `${f}-${l}-${k}`; if (cache.has(id)) { const g = cache.get(id); cache.delete(id); cache.set(id, g); return g; } const m = await fleet(f, l), n = 'ABRKYD'.indexOf(l), y = new Yard(m.pal, n * 31 + k.length * 7 + (+k.slice(-1) || 0) + 3); m.models[l][k][2](y); const G = assemble(y, m.look, n * 3 + (+k.slice(-1) || 0) + 1, f, /^station/.test(k)); G.userData.name = m.models[l][k][0]; if (m.dress) { G.userData.arm?.(); m.dress((await import('./stage.js')).THREE, G); } if (y.info.finish) await y.info.finish((await import('./stage.js')).THREE, G, true); /* the skin of a station: without it only the plain colors show */
  cache.set(id, G); for (const [q, g] of [...cache]) { if (cache.size <= KEEP) break; if (q === id || g.userData.held) continue; cache.delete(q); g.traverse((o) => { o.geometry?.dispose(); o.material?.userData?.u?.uAO?.value.dispose(); o.material?.userData?.first?.dispose(); o.material?.dispose?.(); }); } return G;
}
export const ship = async (f, l, k) => { const g = await model(f, l, k), u = g.userData; return { ...u.instance(), box: u.box, len: u.len, marks: u.marks, info: u.info, name: u.name, u, model: g }; };
// which model stands for a place: approved stations only (docs/specs/westerlund-decisions.md)
const LARGE = { mma: ['P', 'station3'], cng: ['P', 'station1'], nmb: ['P', 'station3'] }, MIDDLE = { mma: ['P', 'station2'], cng: ['P', 'station2'], nmb: ['P', 'station2'] };
export const station = (p) => (p.kind === 'gate' ? null : p.own === 'free' ? ['spc', 'B', 'station1'] /* built from old Spacer parts */ : p.own && p.own !== 'xft' ? [p.own, ...(p.kind === 'capital' ? LARGE[p.own] || ['A', 'station3'] : MIDDLE[p.own] || ['A', 'station2'])] : null);
