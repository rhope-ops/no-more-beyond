// A ship from the builder, for the fight. toShip(): plain data for battle.js, pure. raise(): the same ship as a real model that can break, from the shapes of the builder and the hull code of yard.js.
import { S, MODS, lanes, ribs } from './show-panels-build.js';
import { fromScreen, toShip as fight, SEATS } from './ship-rules.js'; import { PARTS } from './parts.js';
const MOD = (id) => MODS[id] || { from: 'exu', kind: PARTS[id].kind, name: PARTS[id].name, makes: PARTS[id].makes, seat: SEATS[id].seat, len: SEATS[id].len }; // a workshop, a laboratory, a crane: the builder screen does not have them, a design can
const OUT = 13; // m from the axis to the middle of a part on a face
const middle = (s, it) => { const d = MOD(it.id), a = (it.t % 4) * Math.PI / 2, r = d.seat === 'side' ? OUT : 0; return [(it.x + d.len / 2 - s.n / 2) * S, Math.cos(a) * r, Math.sin(a) * r].map((x) => Math.round(x * 10) / 10); };
// why a ship may not go into a fight, or ''
export function unarmed(s) { const arms = s.list.filter((i) => ['gun', 'missiles'].includes(MODS[i.id].kind)); return !arms.length ? 'It has no weapon. Fit a gun or missile cells first.' : arms.every((i) => MODS[i.id].run === 'inter' && !i.op) ? 'Nobody runs its guns. Give one of them a person or a machine.' : ''; }
// where: Map of uid -> [unit, module] in the damage model, or nothing
export const toShip = (s, name = 'Your ship', where = null) => fight(fromScreen(s), { name, hurt: s.list.map((i) => 1 - (i.hp?.[0] ?? 100) / 100), where: where && new Map(s.list.map((it, i) => [i, where.get(it.uid)]).filter(([, w]) => w)) }); // the rules are in ship-rules.js
// K: loadKit() of the builder. Gives { G, u, where }: G.userData.arm() has run, so the damage model is there
export function raise(s, K, seed = 11) {
  const pal = (f) => ({ slab: '#7d868d', nev: K.fleets[f].pal.trim, ...K.fleets[f].pal }), y = new K.Yard(pal('exu'), seed), x0 = -s.n * S / 2, mine = new Map(), R = ribs(K.M, y.pal.white ? 'white' : y.pal.bone ? 'bone' : 'hull'), inside = new Set(), full = new Set(), core = new Set();
  for (const i of s.list) { const d = MOD(i.id); for (let x = i.x; x < i.x + d.len; x++) { if (d.seat !== 'side' && d.seat !== 'pair' && d.seat !== 'belt' && x > i.x) inside.add(x); for (const l of lanes(d, i.t)) if (l) full.add(x * 8 + l); else if (d.seat === 'core') core.add(x); } }
  for (let i = 0; i < s.n; i++) y.at(x0 + i * S, 0, 0, R.bay); for (let i = 0; i <= s.n; i++) if (!inside.has(i)) y.at(x0 + i * S, 0, 0, R.hoop); for (const x of core) for (let l = 1; l < 5; l++) if (!full.has(x * 8 + l)) y.at(x0 + x * S, 0, 0, R.plate, (l - 1) * Math.PI / 2);
  for (const it of s.list) { const d = MOD(it.id), p = middle(s, it), n = y.mods.length; y.pal = pal(d.from); y.mod(d.kind, d.name, ...p, 7); mine.set(it.uid, y.mods[n]); y.at(x0 + it.x * S, 0, 0, K.shapes[it.id] || K.shapes.plain(d), it.t * Math.PI / 2); }
  y.pal = pal('exu'); y.marks.reactor = middle(s, s.list.find((i) => MOD(i.id).kind === 'reactor')); const G = K.assemble(y, K.fleets.exu.look, 3, 'nmb'), u = G.userData; u.arm(); u.joints?.(); const where = new Map(), all = new Map(); u.spec.units.forEach((q, i) => q.mods.forEach((m, k) => all.set(m.m, [i, k]))); for (const [uid, m] of mine) if (all.has(m)) where.set(uid, all.get(m)); return { G, u, where };
}
