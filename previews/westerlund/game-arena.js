// From a hex of the world to a fight and back, as plain data. Pure: no drawing, so node can test the whole way (game-arena.test.mjs). The page of the fight is game-fight.js
import { makeField } from './field-make.js';
import { after } from './field-battle.js';
import { PLACES } from './field-data.js';
import { jump } from './play-choice.js';
// how much of its usual arms an enemy carries against the first ship: tuned so that a crew without its captain wins about 3 of 10 fights (24 fights for each step, 2026-12-23), in the open and between rocks of the old fixed fields. A raider that is not in the list: LEAST. Samples
const LEAST = .15, ARMS = { 'gfd-R-role3': [.466, .472], 'gfd-A-ship1': [.431, .431], 'spc-R-role1': [.29, .273], 'spc-R-role2': [.296, .284], 'exu-P-role1': [.214, .214], 'exu-P-role3': [.232, .226], 'jsn-A-ship1': [.161, .15], 'jsn-R-role1': [.144, .15], 'uic-A-ship2': [.161, .167], 'uic-R-role4': [.167, .226], 'nmb-P-role1': [.519, .519], 'nmb-P-role2': [.525, .519], 'asi-A-ship1': [.425, .46], 'asi-R-role2': [.425, .425], 'mma-P-ship1': [.191, .144], 'mma-P-role1': [.478, .425] };
// the place of the fight. setup: Game.setup(). ship: the player's ship as data for battle.js. foe: the hull of the enemy as data, when the caller has it (its size asks for larger cover)
// Several ships: ship and foe are lists, in the order of setup.sides, own team first. Then place.at has a place for each ship, and setup.at says which number a ship of the world has in it. Up to 4 on each side
export function arena(setup, ship, foe = null) {
  if (Array.isArray(ship)) { const ids = setup.sides.flat().map((q) => q.id), hulls = setup.sides[1].map((q, i) => ({ ...foe?.[i], id: q.ship.hull })), P = arena({ ...setup, sides: [setup.sides[0].slice(0, 1), setup.sides[1].slice(0, 1)] }, ship[0], foe?.[0]), F = makeField({ seed: setup.seed, ...setup.field, ships: [...ship, ...hulls], mates: ship.length }); setup.at = Object.fromEntries(ids.map((id, i) => [id, i])); return ids.length === 2 ? P : { ...P, at: F.at, team: F.team, rocks: F.rocks, fixed: F.fixed, clouds: F.clouds, mines: F.mines, sheet: F.sheet, ships: ['own', ...F.ships.slice(1)] }; }
  const FIRST = PLACES.yard1, hull = setup.sides[1][0].ship.hull, F = makeField({ seed: setup.seed, ...setup.field, ships: [ship, { ...foe, id: hull }] }), cover = F.rocks.length > 1 || !!F.sheet || !!F.clouds;
  return { ...F, ships: ['own', hull], seed: setup.seed, mass: ARMS[hull]?.[cover ? 1 : 0] ?? LEAST, jump: FIRST.jump, enemy: { ...FIRST.enemy, ...(cover && { cover: 'peek', nerve: F.enemy.nerve }) }, ...(cover && { plan: { style: 'full', cover: 'peek' } }), fair: false, ...setup.rules, vary: 0 };
}
export const share = (S) => { const l = S.P.filter((p) => p.kind !== 'none'); return Math.round(l.reduce((n, p) => n + (p.ok ? p.hurt * .5 : 1), 0) / Math.max(1, l.length) * 1000) / 1000; };
// every ship of the fight: both lists, then who comes late. slot: its number in the battle
export function roster(setup) { const l = []; setup.sides.forEach((L, side) => L.forEach((q) => l.push({ q, id: q.id, side, hull: q.ship.hull, slot: setup.at?.[q.id] ?? l.length }))); for (const q of setup.late || []) if (q?.ship) l.push({ q, id: q.id, side: (q.team ?? 0) === 0 ? 0 : 1, late: true, hull: q.ship.hull, slot: setup.at?.[q.id] ?? l.length }); return l; }
const gone = (S) => S.P.length > 0 && !S.P.some((p) => p.ok && p.kind !== 'none'); // nothing of it is left: it blew itself up, and the other side fell with it. Who won the field is then no matter
// b: the finished battle. 'leaves' and 'breaks off': that ship is gone, not lost. left: all that lies in the hex now, for content.left of the next fight there. A lost ship has the id that it has in the world
export function result(b, setup, was = [0, 0]) {
  if (b.many) {
    const o = b.over || { winner: null, how: 'time' }, r = { won: o.winner ?? null, how: o.how, lost: [], fled: [], taken: [], hurt: {}, dead: {}, ships: {}, ammo: {} };
    const entries = roster(setup).filter((e) => { const S = b.sides[e.slot], here = !e.late || !S || !!S.end || b.arrived(S); if (!here) (r.absent ??= []).push(e.id); return here; }); // who did not come before the end has no part in it
    const bySlot = new Map(entries.map((e) => [e.slot, e]));
    for (const e of entries) {
      const S = b.sides[e.slot]; if (!S) continue;
      if (S.end) {
        if (S.end.gone || S.end.how === 'breaks off') r.fled.push(e.id);
        else if (S.end.how === 'capture') r.taken.push(e.id);
        else r.lost.push(e.id);
      } else if (gone(S)) r.lost.push(e.id); else if (o.winner != null && o.winner !== S.team) {
        if (/leaves|breaks off/.test(o.how)) r.fled.push(e.id);
        else if (o.how === 'capture') r.taken.push(e.id);
        else r.lost.push(e.id);
      }
      const w = Math.max(0, share(S) - (was[e.slot] || 0));
      if (w > 0 && !r.lost.includes(e.id)) r.hurt[e.id] = Math.round(Math.min(.9, w * 1.6) * 1000) / 1000;
      const n = S.crew.filter((m) => m.state === 'dead').length;
      if (n) r.dead[e.id] = n;
      const railguns = S.P.filter((p) => p.arm === 'rail');
      r.ammo[e.id] = { missiles: S.P.reduce((t, p) => t + (p.kind === 'missiles' && p.ok ? p.stock : 0), 0), ...(railguns.length && { slugs: S.slugs }) };
    }
    const me = entries[0];
    if (me && r.fled.includes(me.id) && (b.sides[me.slot]?.end?.how === 'leaves' || o.how === 'leaves')) r.nevenite = jump(b);
    r.left = after(b).left.filter((q) => q.side == null || (bySlot.has(q.side) && r.lost.includes(bySlot.get(q.side).id))).map(({ side, ...q }) => (side == null ? q : { ...q, id: bySlot.get(side).id, hull: bySlot.get(side).hull }));
    const have = new Set(r.left.map((q) => q.id));
    for (const s of r.lost) if (!have.has(s)) { const e = entries.find((x) => x.id === s), S = b.sides[e.slot]; r.left.push({ kind: 'wreck', id: s, hull: e.hull, pos: place(b, S), yaw: +S.yaw.toFixed(3), len: S.ship.len }); }
    return r;
  }
  const id = setup.sides.map((l) => l[0].id), o = b.over || { winner: null, how: 'time' }, r = { won: o.winner ?? null, how: o.how, lost: [], fled: [], taken: [], hurt: {}, dead: {}, ships: {} };
  if (o.how === 'both') r.lost.push(...id); else if (o.winner != null) { const l = id[1 - o.winner]; if (gone(b.sides[o.winner])) r.lost.push(id[o.winner]); if (/leaves|breaks off/.test(o.how)) r.fled.push(l); else if (o.how === 'capture') r.taken.push(l); else r.lost.push(l); } id.forEach((s, k) => { const w = Math.max(0, share(b.sides[k]) - was[k]); if (w > 0 && !r.lost.includes(s)) r.hurt[s] = Math.round(Math.min(.9, w * 1.6) * 1000) / 1000; const n = b.sides[k].crew.filter((m) => m.state === 'dead').length; if (n) r.dead[s] = n; });
  if (r.fled.includes(id[0]) && o.how === 'leaves') r.nevenite = jump(b); // kg that the jump of the player's ship used
  r.left = after(b).left.filter((q) => q.side == null || r.lost.includes(id[q.side])).map(({ side, ...q }) => (side == null ? q : { ...q, id: id[side], hull: setup.sides[side][0].ship.hull })); const have = new Set(r.left.map((q) => q.id)); for (const s of r.lost) if (!have.has(s)) { const k = id.indexOf(s), S = b.sides[k]; r.left.push({ kind: 'wreck', id: s, hull: setup.sides[k][0].ship.hull, pos: place(b, S), yaw: +S.yaw.toFixed(3), len: S.ship.len }); } return r; // a ship that the crew left is lost with most of its parts whole: it lies there too
}
const place = (b, S) => { const { L, dx = 0, dz = 0 } = b.lay || {}, far = L?.made && S.at[0] - dx > L.at[1][0] / 2; return [S.at[0] - (far ? dx : 0), S.y, S.at[1] - (far ? dz : 0)].map(Math.round); };
