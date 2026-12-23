// The fight of the world on the page: two ships of the world go into the playable fight (open() in show-field.js), and its result comes back as plain data for fight.end. The ships are finished when they come (fighter() in play-world.js)
import { open } from './show-field.js';
import { PLACES } from './field-data.js';
import { loadKit } from './show-panels-build.js';
import { raise } from './yard-ship.js';
import { screenOf } from './join-yard.js';
import { fleet } from './game-models.js';
import { looks } from './game-core.js';
import { fighter, tame } from './play-world.js';
// how much of its usual arms an enemy carries against the first ship: tuned so that a crew without its captain wins about 3 of 10 fights (24 fights for each step, 2026-12-23), in the open and between rocks. A raider that is not in the list: LEAST. Samples, until the common balance pass
const LEAST = .15;
export const ARMS = { 'gfd-R-role3': [.466, .472], 'gfd-A-ship1': [.431, .431], 'spc-R-role1': [.29, .273], 'spc-R-role2': [.296, .284], 'exu-P-role1': [.214, .214], 'exu-P-role3': [.232, .226], 'jsn-A-ship1': [.161, .15], 'jsn-R-role1': [.144, .15], 'uic-A-ship2': [.161, .167], 'uic-R-role4': [.167, .226], 'nmb-P-role1': [.519, .519], 'nmb-P-role2': [.525, .519], 'asi-A-ship1': [.425, .46], 'asi-R-role2': [.425, .425], 'mma-P-ship1': [.191, .144], 'mma-P-role1': [.478, .425] };
export const share = (S) => { const l = S.P.filter((p) => p.kind !== 'none'); return Math.round(l.reduce((n, p) => n + (p.ok ? p.hurt * .5 : 1), 0) / Math.max(1, l.length) * 1000) / 1000; };
// b: the finished battle. 'leaves' and 'breaks off': that ship is gone, not lost. was: the share that was hurt before the fight
export function result(b, setup, was = [0, 0]) {
  const [me, foe] = setup.sides.map((l) => l[0].id), id = [me, foe], o = b.over || { winner: null, how: 'time' }, r = { won: o.winner ?? null, how: o.how, lost: [], fled: [], taken: [], hurt: {}, dead: {}, ships: {} };
  if (o.winner != null) { const l = id[1 - o.winner]; if (/leaves|breaks off/.test(o.how)) r.fled.push(l); else if (o.how === 'capture') r.taken.push(l); else r.lost.push(l); } id.forEach((s, k) => { const w = Math.max(0, share(b.sides[k]) - was[k]); if (w > 0 && !r.lost.includes(s)) r.hurt[s] = Math.round(Math.min(.9, w * 1.6) * 1000) / 1000; const n = b.sides[k].crew.filter((m) => m.state === 'dead').length; if (n) r.dead[s] = n; }); return r;
}
// what the page gives to open(), without a picture: for the tests too
export function ready(setup) {
  const [own, enemy] = setup.sides.map((l) => (l[0].ship.parts ? l[0].ship : fighter(l[0].ship))) /* a setup without fighter() */, rocks = ['rocks', 'ice'].includes(setup.field?.content.kind) ? PLACES.l1.rocks : [], { mass = ARMS[enemy.hull]?.[rocks.length ? 1 : 0] ?? LEAST, ...rules } = setup.rules || {};
  return { own, foe: tame(enemy, mass), rocks, rules, seed: setup.seed, style: setup.styles?.[1] ?? null };
}
export async function fightView(ctx, setup, done, systems = []) {
  const o = ready(setup), S = setup.sides[0][0].ship, [f, l] = o.foe.hull.split('-'); await fleet(f, l); const K = await loadKit(), D = screenOf({ hull: S.hull, mods: S.mods }), m = raise(D, K);
  const ship = { ...o.own, parts: o.own.parts.map((p, i) => { const at = m.where.get(D.list[i]?.uid); return at ? { ...p, sim: at } : p; }) }; let was = [0, 0];
  const v = await open(ctx, { ...o, own: { ...m, ship }, done: (b) => { const r = result(b, setup, was); r.ships = looks(systems, b, setup); done(r); } }); was = v.fight.b.sides.map(share); return v;
}
