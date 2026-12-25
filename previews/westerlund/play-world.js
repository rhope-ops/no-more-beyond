// The ships of the world as ships for a fight, and what a fight leaves of them. Pure: it runs in the worker of the world and in the page. Plan: docs/tasks/westerlund-joined-fight.md
//   fighter(S)              the ship for battle.js, with its own parts, modules and people. The only maker: the systems change what it gives, nobody makes it again
//   after(P)                what is left: [[number, hurt]] for each part that is not as new. The magazines belong to the economy (ship.ammo)
//   kept(entry, S)          the same list, less what was repaired since then
//   tame(ship, mass)        an enemy with less than its usual arms
//   ready(setup)            the place and both ships for the page. told(battle, setup, was, systems): what the world hears at the end
import { HULLS, HABIT } from './intel-data.js';
import { dress } from './intel.js';
import { PARTS } from './parts.js';
import { dataOf, isOurs } from './join-yard.js';
import { cls } from './game-map.js';
import { hauler, role } from './space.js';
import { arena, result, roster } from './game-arena.js';
import { looks } from './game-core.js';
import { jump } from './play-choice.js';
import { aftermath, flown } from './adrift.js';
import { fieldOf, hexAt, content } from './game-hex.js';
import { DANGER, frac, sightOf, startDistance, strengthSign } from './danger.js';
import { CARRIES, extractHexMines, loadOf } from './weapons.js';
// Gather all ships for a world meeting: own second ships & escorts travel with the player, meeting group joins, nearby friends arrive late.
export function gather(w, sides, place, { maxLate = 2, maxExtra = 2 } = {}) {
  const own = [...(sides[0] || [])], foe = [...(sides[1] || [])];
  const me = own[0], meShip = w.ships[me], myHex = meShip?.at ? hexAt(w, me) : hexAt(w, place);
  const myField = myHex ? fieldOf(myHex) : null;
  // Own second ships & escorts join only when fit and in the same hex/place
  const esc = w.sys?.pirates?.deals?.escort;
  const pirGroup = esc && !esc.turned && esc.until >= w.day ? w.sys?.pirates?.P?.groups?.find((g) => g.id === esc.group && !g.over) : null;
  const pirIds = new Set(pirGroup ? pirGroup.ships.map((q) => (typeof q === 'string' ? q : q.id)) : []);
  for (const id of Object.keys(w.ships)) {
    const S = w.ships[id];
    if (!S || S.state !== 'fit' || S.at == null || own.includes(id) || foe.includes(id)) continue;
    const here = S.at === place || (myHex && hexAt(w, id) === myHex);
    if (!here) continue;
    if (S.own === 'me' || pirIds.has(id)) own.push(id);
  }
  // Extra ships from the meeting group (capped at own.length + maxExtra per plan)
  const meet = w.sys?.me?.meet;
  const cap = own.length + maxExtra;
  if (meet && meet.n > foe.length && foe.length < cap && meet.f) {
    for (const id of Object.keys(w.ships)) {
      if (foe.length >= Math.min(meet.n, cap)) break;
      const S = w.ships[id];
      if (!S || S.own !== meet.f || S.state !== 'fit' || own.includes(id) || foe.includes(id)) continue;
      if (S.at === place || (myHex && S.at != null && hexAt(w, id) === myHex)) foe.push(id);
    }
  }
  // More enemies than the player can meet: the rest stays out, and the fight tells who
  const absent = foe.splice(cap);
  // Nearby friendly ships (same faction, same field, different hex) can arrive late on turn 2
  const late = [];
  const allyFac = w.me?.faction;
  if (allyFac && myField) {
    for (const id of Object.keys(w.ships)) {
      if (late.length >= maxLate) break;
      const S = w.ships[id];
      if (!S || S.own !== allyFac || S.state !== 'fit' || own.includes(id) || foe.includes(id) || absent.includes(id)) continue;
      const h = S.at != null ? hexAt(w, id) : null;
      if (h && fieldOf(h) === myField && h !== myHex) late.push({ id, team: 0, come: { turn: 2 } });
    }
  }
  return { sides: [own, foe], late, place, ...(absent.length && { absent }) };
}
// TEST OPTION ONLY: default is now false (replaced by danger.js profile by class & place).
export const SOFT_ENEMIES = false;
export const HURT = .5; // hurt of each part for a wear of 1, when nobody knows which parts were hit (as before)
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0), spread = (parts, wear) => (wear > 0 ? parts.map((p) => (p.kind === 'none' ? p : { ...p, worn: wear * HURT })) : parts.map((p) => ({ ...p })));
export function fighter(S, { soft = SOFT_ENEMIES && S.own !== 'me' /* a hull that the player took keeps its strength */ } = {}) {
  const tally = { owner: S.own, ...(S.hold?.nevenite > 0 && { nevenite: S.hold.nevenite }), ...(S.tags?.includes('can:carry') && { digs: true }), ...(S.mineSigns && { mineSigns: S.mineSigns }) /* weapons.js: whose mines let it pass, and what a gravity well pulls */, kills: S.kills || 0, robbed: S.robbed || 0, ...(S.was && { was: S.was }) };
  if (isOurs(S)) { const q = dataOf({ ...S, wear: 0 }); /* the parts carry the damage, so the hull is not slowed a second time */ return { ...q, ...flown(S), ...tally, hull: S.hull, mods: [...S.mods], wear: S.wear || 0, parts: spread(q.parts, S.wear) }; }
  const hull = HULLS[S.hull] ? S.hull : `any-${Math.min(2, cls(S))}`, h = HULLS[hull], d = dress(hull, S.mods || []), away = new Set(S.gone || []), parts = spread(d.parts, S.wear).map((p, i) => (away.has(i) ? { ...p, kind: 'none', arm: undefined, run: '', seats: 0, plate: null, share: 0 } : p));
  // dress() adds stations for its weapons, and the world counts people by the bare hull. So the same share of them is on board. Who has a station stays first
  const all = [...d.crew].sort((a, b) => (a.at < 0) - (b.at < 0)), n = Number.isFinite(S.crew) && h.crew.length ? Math.round(all.length * Math.min(1, S.crew / h.crew.length)) : all.length;
  return { ...d, ...flown(S), ...tally, level: soft ? 1 : d.level || 1, hull: S.hull, mods: [...(S.mods || [])], wear: S.wear || 0, name: S.name || d.name, parts, crew: all.slice(0, Math.max(1, n)).map((c) => ({ ...c })), fit: { ...d.fit } };
}
// mass: share of the usual mass of arms, as in armed() of shipdata.js. Parts that armed() added keep their share
export function tame(ship, mass, soft = SOFT_ENEMIES) {
  if (!soft) return ship;  const h = HULLS[ship.hull]; if (!h || !(mass >= 0)) return ship; const mix = (q) => ['gun', 'missiles', 'flak', 'shield'].includes(q.kind), kg = (q) => (PARTS[q.part]?.mass || 0) * (q.share || 0), n = h.parts.length, bare = sum(h.parts.filter(mix), kg), more = sum(ship.parts.slice(n), kg), f = Math.max(0, bare * mass - more) / Math.max(1e-9, bare * (HABIT[h.fleet]?.mass || 1) - more);
  return { ...ship, parts: ship.parts.map((q, i) => (i < n && mix(q) ? { ...q, share: Math.round(q.share * f * 1000) / 1000 } : q)) };
}
const r3 = (x) => Math.round(x * 1000) / 1000;
export const after = (P) => P.map((p, i) => [i, p.kind === 'none' ? 0 : p.ok ? r3(p.hurt) : 1]).filter(([, h]) => h > .005);
// a repair takes wear away. It goes to the hurt parts first, the worst one first. What is left pays destroyed parts, and such a part works again only when all of it is paid: until then the money waits
export function kept(E, S) {
  const cost = (h) => (h >= 1 ? 1 : h * .5), l = E.parts.map((q) => [...q]), f = E.wear > 0 ? Math.min(1, (S.wear || 0) / E.wear) : S.wear > 0 ? 1 : 0; if (f === 0) return []; let pay = sum(l, (q) => cost(q[1])) * (1 - f) + 1e-9;
  for (const q of [...l].sort((a, b) => (a[1] >= 1) - (b[1] >= 1) || b[1] - a[1] || a[0] - b[0])) { const c = cost(q[1]); if (pay >= c) { pay -= c; q[1] = 0; } else if (q[1] < 1) { q[1] = r3(q[1] - pay / .5); break; } else break; } return l.filter((q) => q[1] > 0);
}
// new wear from something else than a fight on the page (a storm, a job): nobody knows which part, so each one that works gets the same
export function more(E, S) { const d = (S.wear || 0) - E.wear; if (d <= 1e-9) return E; const by = new Map(E.parts); return { ...E, wear: S.wear, parts: fighter({ ...S, wear: 0 }).parts.flatMap((p, i) => { const h = by.get(i) || 0; return p.kind === 'none' ? [] : [[i, h >= 1 ? 1 : r3(Math.min(.99, h + d * HURT))]]; }) }; }
export const fits = (E, S) => E.hull === S.hull && E.mods === JSON.stringify(S.mods || []); // a refit or another hull gives other parts
export const apply = (ship, l) => { const by = new Map(l); return { ...ship, parts: ship.parts.map(({ worn, ...q }, i) => { void worn; return by.has(i) ? { ...q, worn: by.get(i) } : q; }) }; };
const ARMED = new Set(['gun', 'missiles', 'flak', 'shield']);
// one enemy for the fight: level, wear and arms of its profile. All enemies together carry the arms of one for each own ship: its share is min(1, own / foes), and mass 1 is what its people usually carry (doctrine.js). Nobody weakens a Xenoform
const equip = (ship, prof, own, foes) => {
  const p = prof || { mass: 1 }, crowd = p.group?.[Math.min(p.group.length, foes - own) - 1] ?? 1, k = p.mass * crowd * (p.cls === 'xeno' ? 1 : Math.min(1, own / foes)); let out = { ...ship, level: p.level ?? ship.level ?? 1 };
  if (p.wear > (ship.wear || 0)) out = { ...out, wear: p.wear, parts: spread(out.parts, p.wear) };
  return k === 1 ? out : { ...out, parts: out.parts.map((q) => (ARMED.has(q.kind) ? { ...q, share: Math.max(.001, Math.round(q.share * k * 1000) / 1000) } : q)) }; // all arms alike, also a dear one that came on top. A weapon with share 0 has no heat and no mass, and the battle divides by both
};
function applyStartDist(place, start, teams) {
  if (!start?.d || !Array.isArray(place?.at) || place.at.length < 2) return;
  const x0 = place.at[0][0], firstFoe = teams ? teams.findIndex((t) => t !== 0) : 1;
  if (firstFoe < 1 || !place.at[firstFoe]) return;
  place.startNote = start.reason;
  const cur = Math.abs(place.at[firstFoe][0] - x0);
  if (!(cur > 100)) return;
  const dx = (start.d - cur) * Math.sign(place.at[firstFoe][0] - x0 || 1);
  if (Math.abs(dx) < 50) return;
  const movedFoes = [];
  place.at = place.at.map((pos, k) => {
    const isFoe = teams ? teams[k] !== 0 : k === 1;
    if (!isFoe || !Array.isArray(pos)) return pos;
    movedFoes.push(pos);
    return pos.length > 2 ? [pos[0] + dx, pos[1], pos[2]] : [pos[0] + dx, pos[1]];
  });
  if (Array.isArray(place.rocks) && movedFoes.length) {
    place.rocks = place.rocks.map((rk) => {
      if (!rk?.balls?.length) return rk;
      const near = movedFoes.some((mp) => rk.balls.some(([bx, , bz]) => Math.hypot(bx - mp[0], bz - mp[1]) < 1200));
      if (!near) return rk;
      return { ...rk, balls: rk.balls.map(([bx, by, bz, br]) => [bx + dx, by, bz, br]) };
    });
  }
}
// who sees whom first gives the distance, and the sensors of the player say how exact the sign is. Here, because the parts and the rocks are known only now
function meetAt(setup, place, owns, foes, teams) {
  const [lo, hi] = DANGER.quick, n = teams?.length || 2; place.quick = Array.from({ length: n }, (_, k) => lo + (hi - lo) * frac(`hot/${setup.seed}/${setup.place}/${k}`)); // for each ship, one time: the page shows it, and its small fights count with it
  const { dust = 0, foes: P } = setup.danger, rocks = place.rocks?.length || 0, id = setup.sides[1][0].id; applyStartDist(place, startDistance(owns, foes, { seed: setup.seed, at: setup.place, dust, rocks }), teams);
  place.dangerSign = strengthSign(owns[0], foes[0], P?.[id], { quality: Math.max(...owns.map((s) => sightOf(s, { dust, rocks }).quality)), own: owns.length, foe: foes.length, arms: foes.some(hasArms) });
}
// a gun, missiles or a weapon of weapons.js on board. A convoy has none of them: flak and shields only defend it
const SPECIAL = new Set(Object.values(CARRIES).flatMap((c) => Object.keys(c)));
export const hasArms = (ship) => ship.parts.some((p) => p.arm && p.kind !== 'none') || Object.keys(ship).some((k) => SPECIAL.has(k) && ship[k]);
export const armsNow = (w, id) => { const S = w.ships[id], f = fighter(S), r = role(S); return hasArms(load(r ? hauler(f, r) : f, id)); }; // on the map, before a fight: a freighter has bays in place of its guns, as fight() of join-salvage.js gives them
// the sight of a ship of the world as it is now, with the damage of its last fight. For the sign before a fight
export function sightNow(w, id) { const S = w.ships[id], E = w.sys.damage?.ships?.[id], k = hexAt(w, id), ship = fighter(S); return sightOf(E && fits(E, S) ? apply(ship, kept(E, S)) : ship, { dust: k ? content(w, k).dust : 0 }); }
// the weapons of weapons.js that a ship of a faction carries, by its name in the world. The player's ship has what is in it, and a ship that is not from the world has none
const load = (f, id) => (f.owner && f.owner !== 'me' ? { ...loadOf(id, { owner: f.owner, cls: f.cls, boards: f.board?.men > 0, digs: f.digs }), ...f } : f);
// the place and both ships, without a picture: for the tests too. A setup without fighter() still works, but then the systems did not change the enemy
export function ready(setup, { soft = SOFT_ENEMIES } = {}) {
  for (const l of setup.sides) for (const q of l) if (q.ship.parts && !q.ship.hull && HULLS[q.ship.id]) q.ship = { ...q.ship, hull: q.ship.id, ...(soft && { level: 1 }) }; /* dress() of the pirates gives no hull */
  const lay = setup.field?.content, { mines: savedMines, rest: left } = extractHexMines(lay?.left), cleanSetup = savedMines.length ? { ...setup, field: { ...setup.field, content: { ...lay, left } } } : setup; // a mine that lies here is no wreck: makeField() must not make a rock of it
  const late = Array.isArray(setup.late) ? setup.late.filter((q) => q?.ship) : [];
  const total = setup.sides.reduce((n, l) => n + l.length, 0) + late.length;
  const dangerInfo = !soft ? setup.danger : null;
  if (total > 2) {
    const foeEntries = setup.sides[1];
    const owns = setup.sides[0].map((q) => load(q.ship.parts ? q.ship : fighter(q.ship, { soft: false }), q.id));
    const foes = foeEntries.map((q) => load(q.ship.parts ? q.ship : fighter(q.ship, { soft }), q.id));
    const place = arena(cleanSetup, owns, foes);
    place.day = setup.day; if (savedMines.length) place.mines = [...(place.mines || []), ...savedMines];
    late.forEach((q, i) => { setup.at[q.id] = owns.length + foes.length + i; });
    if (setup.styles?.[1]) place.enemy = { ...place.enemy, style: setup.styles[1] };
    const many = foes.length + late.filter((q) => q.team).length, share = Math.min(1, owns.length / many), arm = (f, id) => (soft ? tame(f, place.mass * share, true) : equip(f, dangerInfo?.foes?.[id], owns.length, many)); // who comes late is an enemy too
    const tamedFoes = foes.map((f, i) => arm(f, foeEntries[i].id));
    const lateShips = late.map((q) => { const s = load(q.ship.parts ? q.ship : fighter(q.ship, { soft: q.team && soft }), q.id); return q.team ? arm(s, q.id) : s; });
    const all = [...owns, ...tamedFoes, ...lateShips];
    const teams = [...owns.map(() => 0), ...tamedFoes.map(() => 1), ...late.map((q) => q.team ?? 0)];
    const come = late.length ? [...owns.map(() => null), ...tamedFoes.map(() => null), ...late.map((q) => q.come || null)] : null;
    if (dangerInfo) meetAt(setup, place, owns, tamedFoes, teams);
    return { place, own: owns[0], foe: tamedFoes[0], owns, foes: tamedFoes, all, teams, ...(come && { come }) };
  }
  const [own, enemy] = setup.sides.map((l) => load(l[0].ship.parts ? l[0].ship : fighter(l[0].ship, { soft }), l[0].id)), place = arena(cleanSetup, own, enemy);
  place.day = setup.day; if (savedMines.length) place.mines = [...(place.mines || []), ...savedMines];
  if (setup.styles?.[1]) place.enemy = { ...place.enemy, style: setup.styles[1] };
  const foeOut = soft ? tame(enemy, place.mass, true) : equip(enemy, dangerInfo?.foes?.[setup.sides[1]?.[0]?.id], 1, 1);
  if (dangerInfo) meetAt(setup, place, [own], [foeOut], null);
  return { place, own, foe: foeOut };
}
// all that the world hears: the result, what each system reads in the battle, and the nevenite of an escape, as the screen said it
export function told(b, setup, was, systems) {
  const after = b.out ? aftermath(b, b.choice || [], { me: 0 }) : null;
  const r = result(b, setup, was), o = b.over;
  const of = {}; if (after) for (const { q, slot } of roster(setup)) of[slot] = q.id;
  if (after) r.after = { adrift: after.adrift.map(({ name, what, ...q }, i) => ({ ...q, ship: of[q.side] ?? null, built: b.sides[q.side].ship.fleet /* who made its ship: a call for help names that faction, also for a pirate */, ...(q.state === 'taken' && of[q.by] && { on: of[q.by] }) /* the ship that has them */, ...(q.state === 'left' && after.people[i].pass?.includes(0) && { passed: true }) /* the player could take them and did not */, ...(name != null && { name }), ...(what != null && { what }) })), food: after.food, growth: after.growth, deeds: after.deeds, minutes: after.minutes };
  if (b.many) {
    const ships = {};
    const entries = roster(setup).filter((e) => !r.absent?.includes(e.id));
    for (const { q, side, slot } of entries) {
      const S = b.sides[slot]; if (!S) continue;
      const other = entries.find((e) => e.side !== side) || entries[0];
      const otherS = b.sides[other.slot] || S;
      const won = o?.winner != null && o.winner === S.team;
      const subOver = S.end
        ? { winner: S.end.gone ? 1 - side : (S.end.by != null ? 1 - side : (won ? side : 1 - side)), how: S.end.how, t: S.end.t, turn: S.end.turn, gone: S.end.gone ? side : undefined }
        : { winner: o?.winner == null ? null : (won ? side : 1 - side), how: o?.how || 'time', t: b.t, turn: b.turns };
      const subLog = Array.isArray(b.log) ? b.log.map((e) => (e && 'side' in e ? { ...e, side: e.side === slot ? side : e.side === other.slot ? 1 - side : -1 } : e)) : b.log;
      const sub = Object.assign(Object.create(b), {
        sides: side === 0 ? [S, otherS] : [otherS, S],
        over: subOver,
        log: subLog,
        many: false,
      });
      const subSetup = { ...setup, sides: side === 0 ? [[q], [other.q]] : [[other.q], [q]] };
      const out = looks(systems, sub, subSetup);
      ships[q.id] = out[q.id] || {};
    }
    r.ships = ships;
  } else {
    r.ships = looks(systems, b, setup);
  }
  // who was outside: what became of them is known only here. The rescue rules (join-rescue.js) speak for a lost ship and see nobody outside, so whom the other side has on board is in no pod
  if (after) for (const { q, slot } of roster(setup)) {
    const F = after.fate[slot]; if (!F?.some((f) => f) || r.absent?.includes(q.id)) continue; const o = r.ships[q.id] ??= {}, R = o.rescue; if (!R?.fate) { o.rescue = { ...R, fate: F }; continue; }
    const held = new Set(after.adrift.filter((p) => p.side === slot && p.state === 'taken').map((p) => p.id)), B = R.boats; if (!held.size) continue; o.rescue = { ...R, fate: R.fate.map((f, i) => (held.has(i) ? F[i] || 'taken' : f) /* who takes a person decides: home, prisoner, or dead */), ...(B && { boats: { ...B, dead: [...B.dead.filter((i) => !held.has(i)), ...[...held].filter((i) => F[i] === 'dead')], held: [...held].filter((i) => F[i] !== 'dead' && F[i] !== 'home'), boats: B.boats.map((p) => ({ ...p, who: p.who.filter((m) => !held.has(m.i)) })).filter((p) => p.me || p.who.length) } }) };
  }
  if ((b.many ? b.sides[0].end?.how === 'leaves' : (b.sides[0].flee && o?.how === 'leaves' && o.winner === 1))) r.nevenite = jump(b);
  if (b.sides[0].spilt > 0) r.nevenite = (r.nevenite || 0) + Math.ceil(b.sides[0].spilt); // a gravity well tore it out of the hold
  if (r.lost?.length) {
    const entries = roster(setup), byId = new Map(entries.map((e) => [e.id, e])), bySlot = new Map(entries.map((e) => [e.slot, e])), killedBy = {};
    for (const id of r.lost) {
      const e = byId.get(id), S = e ? b.sides[e.slot] : null;
      const bySlotId = b.many && S?.end?.by != null ? bySlot.get(S.end.by)?.id : null;
      const fallback = e ? (entries.find((q) => q.side !== e.side && !r.lost.includes(q.id) && !r.fled?.includes(q.id) && !r.absent?.includes(q.id)) || entries.find((q) => q.side !== e.side))?.id : null;
      if (bySlotId || fallback) killedBy[id] = bySlotId || fallback;
    }
    if (Object.keys(killedBy).length) r.killedBy = killedBy;
  }
  r.trick = trickOf(b, r, setup);
  return r;
}
function trickOf(b, r, setup) {
  const entries = roster(setup);
  const team0 = new Set(b.many ? entries.filter((e) => e.side === 0).map((e) => e.slot) : [0]);
  const foeIds = new Set(entries.filter((e) => e.side === 1).map((e) => e.id));
  const meId = setup.sides?.[0]?.[0]?.id;
  const log = b.log || [];
  let board = 0, missiles = 0, emp = 0, beams = 0, slugs = 0;
  for (const e of log) {
    if (!team0.has(e.side)) continue;
    if (e.kind === 'launch') {
      if (e.what === 'pod' || e.what === 'ram' || e.what === 'miner') board++;
      else if (e.what === 'missile' || e.what === 'cutter') missiles++;
      else if (e.what === 'slug') slugs++;
    } else if (e.kind === 'beam' && e.on) {
      if (e.arm === 'emp') emp++;
      else if (e.arm === 'laser' || e.arm === 'beam' || e.arm === 'lance') beams++;
    }
  }
  if (board > 0 || (r.taken?.some((id) => foeIds.has(id)))) return 'board';
  if (emp > 0) return 'emp';
  if (missiles >= 4 && missiles >= slugs) return 'missiles';
  if (beams > 0 && beams >= slugs) return 'beams';
  if (slugs > 0) return 'railguns';
  if (meId && r.fled?.includes(meId)) return 'flee';
  return 'guns';
}
