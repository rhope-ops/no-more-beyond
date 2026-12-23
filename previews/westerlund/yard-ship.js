// A ship from the builder, for the fight. toShip(): plain data for battle.js, pure. raise(): the same ship as a real model that can break, from the shapes of the builder and the hull code of yard.js.
import { S, MODS, lanes, totals, plated, ribs } from './show-panels-build.js';
import { PARTS, cls } from './parts.js';
import { LOOP, RISE } from './yard-life.js';
const OUT = 13; // m from the axis to the middle of a part on a face
const middle = (s, it) => { const d = MODS[it.id], a = (it.t % 4) * Math.PI / 2, r = d.seat === 'side' ? OUT : 0; return [(it.x + d.len / 2 - s.n / 2) * S, Math.cos(a) * r, Math.sin(a) * r].map((x) => Math.round(x * 10) / 10); };
// why a ship may not go into a fight, or ''
export function unarmed(s) { const arms = s.list.filter((i) => ['gun', 'missiles'].includes(MODS[i.id].kind)); return !arms.length ? 'It has no weapon. Fit a gun or missile cells first.' : arms.every((i) => MODS[i.id].run === 'inter' && !i.op) ? 'Nobody runs its guns. Give one of them a person or a machine.' : ''; }
// where: Map of uid -> [unit, module] in the damage model, or nothing
export function toShip(s, name = 'Your ship', where = null) {
  const T = totals(s), crew = [], len = s.n * S, mass = Math.round(T.mass[0]), count = (k) => s.list.reduce((n, i) => n + (MODS[i.id].kind === k ? MODS[i.id].shots : 0), 0);
  const parts = s.list.map((it, i) => { const d = MODS[it.id], P = PARTS[it.id], p = middle(s, it), r = d.seat === 'core' || d.seat === 'stern' || d.seat === 'bow' ? 7 : d.seat === 'ring' ? 9 : 5, hands = d.crew || (d.run === 'inter' ? d.seats || 1 : 0), who = d.crew ? 'person' : it.op, mm = plated(s, it.uid, 'sides') || 0; if (who) for (let k = 0; k < hands; k++) crew.push({ kind: who, at: i, p });
    return { part: it.id, kind: P.kind, arm: P.arm, name: d.name.replace(/,.*/, ''), p, r, share: 1, run: hands ? 'inter' : P.run === 'ai' ? 'ai' : '', seats: hands, plate: mm ? { t: mm / 1000, half: [d.len * S / 2 + 1, r + 1, r + 1] } : null, ...(where?.has(it.uid) && { sim: where.get(it.uid) }) }; });
  for (const p of s.armor) { const it = s.list.find((i) => i.uid === p.uid); if (p.side === 'sides' || !p.mm || !it) continue; const d = MODS[it.id], q = middle(s, it), r = parts[s.list.indexOf(it)].r + 1; parts.push({ part: 'plate', kind: 'plate', name: 'Armour plate', p: [q[0] + (p.side === 'front' ? 1 : -1) * (d.len * S / 2 + 2), q[1], q[2]], r: .1, share: 1, run: '', seats: 0, plate: { t: p.mm / 1000, half: [.5, r, r] } }); } // a wall of plate in front or behind
  const seen = {}; for (const q of parts) if (parts.filter((x) => x.name === q.name).length > 1) seen[q.name] = 0; for (const q of parts) if (q.name in seen) q.name = `${q.name} ${++seen[q.name]}`;
  const at = (k) => parts.find((q) => q.kind === k)?.p || [0, 0, 0], b = at('bridge'), e = at('reactor'), citadel = b.map((x, k) => Math.round((x + (e[k] - x) * .12) * 10) / 10), sinks = s.list.reduce((n, i) => n + (PARTS[i.id].kind === 'sink' ? PARTS[i.id].sink : 0), 0), tanks = s.list.filter((i) => MODS[i.id].kind === 'tank').length;
  // fit. loop: coolant from the mass, and a heat sink is more of it. turn: half a turn in the time that the builder shows. roll and push: the usual frigate (4,000 t, 14 MN) as the measure. dv: 600 m/s, and 150 more for each tank. Boarding craft: none, the yard has no bay for them
  return { id: 'own', name, fleet: 'nmb', ai: true, len, cls: cls(len), tonnes: mass, parts, crew, citadel, board: { craft: 'pod', count: 0, men: 0, dead: 0 }, fit: { loop: mass * LOOP + sinks / RISE, turn: T.turn ? Math.PI / T.turn : 0, roll: .3 * Math.min(1.5, Math.sqrt(4000 / mass)), push: T.life.push * 1.7, dv: 600 + 150 * tanks, pods: 0, sand: count('sand'), decoy: count('decoy') } };
}
// K: loadKit() of the builder. Gives { G, u, where }: G.userData.arm() has run, so the damage model is there
export function raise(s, K, seed = 11) {
  const pal = (f) => ({ slab: '#7d868d', nev: K.fleets[f].pal.trim, ...K.fleets[f].pal }), y = new K.Yard(pal('exu'), seed), x0 = -s.n * S / 2, mine = new Map(), R = ribs(K.M, y.pal.white ? 'white' : y.pal.bone ? 'bone' : 'hull'), inside = new Set(), full = new Set(), core = new Set();
  for (const i of s.list) { const d = MODS[i.id]; for (let x = i.x; x < i.x + d.len; x++) { if (d.seat !== 'side' && d.seat !== 'pair' && d.seat !== 'belt' && x > i.x) inside.add(x); for (const l of lanes(d, i.t)) if (l) full.add(x * 8 + l); else if (d.seat === 'core') core.add(x); } }
  for (let i = 0; i < s.n; i++) y.at(x0 + i * S, 0, 0, R.bay); for (let i = 0; i <= s.n; i++) if (!inside.has(i)) y.at(x0 + i * S, 0, 0, R.hoop); for (const x of core) for (let l = 1; l < 5; l++) if (!full.has(x * 8 + l)) y.at(x0 + x * S, 0, 0, R.plate, (l - 1) * Math.PI / 2);
  for (const it of s.list) { const d = MODS[it.id], p = middle(s, it), n = y.mods.length; y.pal = pal(d.from); y.mod(d.kind, d.name, ...p, 7); mine.set(it.uid, y.mods[n]); y.at(x0 + it.x * S, 0, 0, K.shapes[it.id], it.t * Math.PI / 2); }
  y.pal = pal('exu'); y.marks.reactor = middle(s, s.list.find((i) => MODS[i.id].kind === 'reactor')); const G = K.assemble(y, K.fleets.exu.look, 3, 'nmb'), u = G.userData; u.arm(); u.joints?.(); const where = new Map(), all = new Map(); u.spec.units.forEach((q, i) => q.mods.forEach((m, k) => all.set(m.m, [i, k]))); for (const [uid, m] of mine) if (all.has(m)) where.set(uid, all.get(m)); return { G, u, where };
}
