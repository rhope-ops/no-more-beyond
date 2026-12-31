// People who go out of an opened ship: who lives, who picks them up, who shoots, and what happens to them after the fight. Pure: no drawing, no library. battle.js calls it; it reads the fight and changes only what stands here.
// The Administrator, 2026-12-23: "when ships are broken open and modules cracked I want to see crew spill out into space"; "I want the Reach to enjoy ripping open ships to pull out crew for consumption"; "Other factions would shoot to kill spilled crew, like the Federation"; "depends."
//
// b.out: one line for each person outside, never more than both crews: { who: 'side:id', id, side, fleet, kind, value, alive, suit, end: second at which the air ends, t, part, p: m in ship space, v: m/s, is: adrift | boat | saved | taken | shot | left | dead }
// Orders: pick { whom: own | all | foe }   shoot { whom: foe | own }: the own ones, before the Reach has them.
// Events: spill { part, p, who: [...] }   act { who, by, fleet, do: pick | take | shoot, take: s }   air { who }   boat { id, home, who }
// They stay near the ship that they fell out of (assumption: a fight is short and a large ship is slow), so the way to them is the way to that ship. Every number is a sample, if the line does not say law.
import { KINDS, able, soft, valued } from './crew.js';
export const SPILL = { out: .85, live: .5, suit: .8, slow: 2, fast: 8 }; // share of those whom a lost part puts out who go outside, share of these who live, share of the crew in a suit at battle stations, m/s
// s of air without a suit. law for a person: awake for about 10 s, dead after about 90 s without pressure. A machine and a body of The Congress need no air, their battery ends
export const AIR = { person: 90, xeno: 180, cyborg: 1200, tissue: 600, machine: 21600, body: 21600 }, SUIT = 1800;
export const BOAT = { each: 25, seats: 4, own: 25, speed: 800, land: 5, load: 8, open: 2, reach: 10000, kill: .15, taker: .04, every: 2 }; // kill: chance of a burst to stop a boat, taker: the same for a living boat of the Reach, cold and with bone on it. each: one boat for so many of the crew. own: s to the people near the own ship. open: s for which the shield has a hole when a boat goes out or comes in
export const SHOOT = { every: 2, most: 10 };      // s for one person and one battery, s that one order lasts. The flak does nothing else in that time
export const HOLD = { share: .025, least: 3, near: 25000 };     // the Reach is full with so many living people, as a share of its own crew. near: m from which its boats go
export const FEAR = { nerve: .9, each: .02 };     // the nerve of a crew that meets the Reach, and what it loses for each person taken in its sight
const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }; // its own dice, so that no shot of the fight changes when somebody goes out
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), flag = (S) => S.ship.own ?? S.ship.fleet /* who owns the ship. Nothing: who built it. A pirate in a Union hull is a pirate: own 'pir' */, eats = (S) => flag(S) === 'mma', flesh = (p) => !KINDS[p.kind].hard || p.kind === 'tissue';

// whose people are on board: a pirate in a Union hull is a pirate (flag()). A ship of the player has no such mark, as before: its people belong to who built it
export const flown = (S) => (S.own && S.own !== 'me' ? { own: S.own } : {});
// ---- it depends: the captain, the person, who watches, the danger, the orders
// where each faction leans. save: free, to the next port. exchange: a prisoner, for one of ours. study: the ASI wants to know something. keep: a pilot of the Reach
export const LEAN = {
  exu: { save: .8, exchange: 1 }, nmb: { recruit: .9, exchange: .8, save: .6 }, uic: { save: 1.6 }, jsn: { convert: 1, exchange: .7, save: .4 }, spc: { ransom: 1, save: .7, recruit: .3 },
  gfd: { shoot: 1, ransom: .7, save: .3 }, cng: { join: 1, save: .6 }, asi: { ignore: .8, study: .6, shoot: .3 }, mma: { food: 1.4, keep: .9 }, xft: { ignore: 1 }, pir: { ransom: 1.1, recruit: .5, save: .3, shoot: .3 }, // pirates (the coordinator, 2026-12-23: ransom)
};
const WORDS = { mercy: { save: .8, exchange: .3, shoot: -.9, food: -.5, ignore: -.4, study: -.3 }, profit: { ransom: .4, recruit: .2, save: -.1 }, toward: { save: .5, exchange: .2, shoot: -.7, ignore: -.2 } };
// a captain has the shape of a person in leaders.js: { name, values: { mercy, profit, kin }, toward: { faction: -1..1 } }. A ship without one draws its own
export const captain = (ship, r) => { const c = ship.captain, draw = () => (r() + r() - 1) * .8, v = { mercy: draw(), profit: draw(), kin: draw() }; return { name: c?.name, values: { ...v, ...c?.values }, toward: { ...c?.toward } }; };
export const toward = (c, fleet) => c.toward[fleet] ?? (fleet === 'mma' ? -.9 : -.2);
// scene: { seen: a third ship watches, near: own people drift among them, danger: missiles are on the way, order: a word of LEAN that the employer wants }. r: dice, or nothing for the most probable answer
export function will(c, fleet, p, scene = {}, r = null) {
  const L = { ignore: .1, ...(LEAN[fleet] || { save: 1 }) }, robot = p.kind === 'machine' || p.kind === 'body', t = toward(c, p.fleet); if (robot) { for (const k of ['ransom', 'recruit', 'convert', 'food', 'keep', 'study', 'join']) delete L[k]; L.repair = fleet === 'mma' || fleet === 'xft' ? 0 : fleet === 'uic' ? .3 : 1.3; if (fleet === 'cng') L.join = 1.5; }
  if (p.fleet === 'mma') { delete L.exchange; delete L.ransom; } if (scene.order) L[scene.order] ??= 0; if (!p.value) delete L.keep; // nobody trades with the Reach. It keeps only who is worth it
  for (const k in L) { L[k] += (WORDS.mercy[k] || 0) * (c.values.mercy || 0) + (WORDS.profit[k] || 0) * (c.values.profit || 0) + (WORDS.toward[k] || 0) * t; if (p.value) L[k] += { ransom: .4, recruit: .4, exchange: .3, convert: .4, keep: .8, study: .4, shoot: -.3 }[k] || 0; if (scene.seen && (k === 'shoot' || k === 'study')) L[k] -= .4; if (scene.near && k === 'shoot') L[k] -= .5; if (scene.danger && k !== 'ignore') L[k] -= 1; if (scene.order === k) L[k] += .5 + .5 * (c.values.kin || 0); if (r) L[k] += (r() - .5) * (fleet === 'asi' ? 1.6 : .5); }
  return Object.keys(L).reduce((a, k) => (L[k] > L[a] ? k : a));
}
// what the player can know of a captain, in words. No number leaves the rules
export const known = (c, fleet) => { const l = [], m = c.values.mercy, t = toward(c, fleet); l.push(m > .3 ? 'They have let people live before.' : m < -.3 ? 'They have left nobody alive before.' : 'Nobody can say what they do with people adrift.'); if (t < -.5) l.push('They hate your people.'); else if (t > .3) l.push('They owe your people something.'); if (c.values.profit > .3) l.push('They like money.'); return l; };

// ---- the start, and one look every half second
export function begin(b) {
  b.out = []; b.boats = []; b.fate = dice(b.seed * 32452843 + 17); for (const S of b.sides) { const n = S.crew.length; Object.assign(S, { boats: S.ship.boats ?? (n ? Math.ceil(n / BOAT.each) : 0), room: eats(S) ? S.ship.hold ?? Math.max(HOLD.least, Math.ceil(n * HOLD.share)) : Infinity, aboard: [], open: -1, shoots: null, captain: captain(S.ship, b.fate) }); }
  for (const S of b.sides) if (!eats(S) && (b.foes ? b.foes(S) : [b.sides[1 - S.k]]).some(eats)) S.nerve *= FEAR.nerve;
}
const alive = (b, side) => b.out.filter((p) => p.is === 'adrift' && p.alive && p.side === side), member = (b, p) => b.sides[p.side].crew[p.id], ends = (b, p, is) => { p.is = is; p.alive = false; const m = member(b, p); m.state = 'dead'; };
export function step(b) {
  const t = b.t; for (const S of b.sides) { for (const q of S.P) if (!q.ok && !q.spilt && q.kind !== 'none') { q.spilt = true; spill(b, S, q); } for (const m of S.crew) if (m.state === 'dead') m.cold = true; } // who was dead before the part opened stays dead
  for (const p of b.out) if (p.is === 'adrift' && p.alive && t >= p.end) { ends(b, p, 'dead'); b.tell('air', p.side, { who: p.who }); }
  for (const B of b.boats) row(b, B); b.boats = b.boats.filter((B) => !B.done);
}
function spill(b, S, q) {
  const r = b.fate, l = []; for (const m of S.crew) { if (m.at !== q.i || m.go || m.out || m.captive || able(m) || m.state !== 'dead' && m.wake !== Infinity && m.wake > 0) continue; /* a machine that sleeps after a pulse holds on to its place */ if (r() > SPILL.out) continue;
    const suit = r() < SPILL.suit, live = m.state === 'down' || !m.cold && r() < SPILL.live, a = r() * 6.28, z = r() * 2 - 1, w = Math.sqrt(1 - z * z), v = SPILL.slow + r() * (SPILL.fast - SPILL.slow);
    const p = { who: `${S.k}:${m.id}`, id: m.id, side: S.k, fleet: flag(S), kind: KINDS[m.kind] ? m.kind : 'person', value: valued(m), name: m.notable, alive: live, suit, t: b.t, end: b.t + AIR[KINDS[m.kind] ? m.kind : 'person'] + (suit && soft(m) ? SUIT : 0), part: q.i, p: [...m.p], v: [w * Math.cos(a) * v, w * Math.sin(a) * v, z * v], is: live ? 'adrift' : 'dead' };
    m.out = p; m.wake = Infinity; if (live) m.state = 'down'; b.out.push(p); l.push(p); }
  if (l.length) b.tell('spill', S.k, { part: q.i, p: [...q.p], who: l.map((p) => ({ who: p.who, kind: p.kind, alive: p.alive, suit: p.suit })) }, `${l.length} ${l.length > 1 ? 'people go' : 'person goes'} out of ${q.name}, ${l.filter((p) => p.alive).length} alive`);
}

// ---- boats
export function order(b, S, o) {
  const blind = S.sees === false; if (blind && o.whom !== 'own' && !(o.do === 'pick' && (o.whom || 'own') !== 'foe')) return false; // a rock stands before the other ship (field-battle.js): nobody sees its people
  if (o.do === 'shoot') { S.shoots = { whom: o.whom || 'foe', until: b.t + SHOOT.most, next: b.t }; return true; } const w = o.whom || 'own'; if (w !== 'foe' && w !== 'none') launch(b, S, S.k); if (w !== 'own' && w !== 'none' && !blind) { const F = b.foe ? b.foe(S, o) : b.sides[1 - S.k]; if (F) launch(b, S, F.k); } return true;
}
function launch(b, S, side) {
  const busy = new Set(b.boats.filter((B) => B.side === S.k).flatMap((B) => B.who)), l = alive(b, side).filter((p) => !busy.has(p) && !(eats(S) && side !== S.k && !flesh(p))); l.sort((x, y) => (side === S.k ? 0 : y.value - x.value) || x.end - y.end || x.id - y.id); const way = side === S.k ? BOAT.own : (b.away ? b.away(S, b.sides[side]) : b.d) / BOAT.speed + BOAT.land;
  while (S.boats > 0 && l.length) { const who = l.splice(0, BOAT.seats); if (!who.some((p) => p.end > b.t + way)) continue; S.boats--; S.open = b.t + BOAT.open; const B = { id: ++b.ids, side: S.k, to: side, who, t0: b.t, at: b.t + way, back: b.t + way * 2 + who.length * BOAT.load, next: b.t + BOAT.every, in: false }; b.boats.push(B); b.tell('launch', S.k, { id: B.id, what: 'boat', to: side, t1: B.at }, side === S.k ? 'A boat goes out for our people' : `A boat goes out for the people of ${b.sides[side].ship.name}`); }
}
// does the other captain let this boat work? Nobody spares a boat of the Reach that comes for people
const honours = (F, S, B) => !(eats(S) && B.to !== S.k) && (['exu', 'uic', 'nmb'].includes(flag(F)) ? F.captain.values.mercy > -.5 : F.captain.values.mercy > .4);
const flak = (b, F) => b.t >= F.reload || b.t < F.barrage ? F.flaks.filter((p) => b.runs(F, p)).length : 0;
function row(b, B) {
  const S = b.sides[B.side], F = B.to !== S.k && b.sides[B.to] ? b.sides[B.to] : (b.mark ? b.mark(S) : b.sides[1 - B.side]), d = b.away && F ? b.away(S, F) : b.d, t = b.t; if (!B.in && t >= B.at) { B.in = true; B.who = B.who.filter((p) => p.is === 'adrift' && p.alive); for (const p of B.who) { p.is = 'boat'; b.tell('act', S.k, { who: p.who, by: S.k, fleet: flag(S), do: p.side === S.k ? 'pick' : 'take', take: BOAT.load }); } if (!B.who.length) B.back = Math.min(B.back, t + B.at - B.t0); }
  if (t >= B.next) { B.next += BOAT.every; const x = t < B.at ? (t - B.t0) / (B.at - B.t0) : clamp((B.back - t) / (B.at - B.t0), 0, 1), far = B.to === S.k ? d : d * (1 - x); if (F && !F.end && far < BOAT.reach && flak(b, F) && !honours(F, S, B) && b.fate() < (eats(S) ? BOAT.taker : BOAT.kill)) { B.done = true; for (const p of B.in ? B.who : []) ends(b, p, 'dead'); b.tell('boat', S.k, { id: B.id, home: false, who: B.in ? B.who.map((p) => p.who) : [] }, 'A boat is shot down'); return; } }
  if (t >= B.back) { B.done = true; S.boats++; S.open = t + BOAT.open; land(b, S, B); b.tell('boat', S.k, { id: B.id, home: true, who: B.who.map((p) => p.who) }, B.who.length ? `A boat brings ${B.who.length} ${B.who.length > 1 ? 'people' : 'person'} on board of ${S.ship.name}` : null); }
}
function land(b, S, B) { for (const p of B.who) if (p.side === S.k) p.is = 'saved'; else { p.is = 'taken'; p.by = S.k; S.aboard.push(p); if (eats(S)) b.sides[p.side].nerve -= FEAR.each; } }
// the flak shoots at people: true = it has no time for anything else. Only what is near: BOAT.reach, as flak on a missile
export function shooting(b, S) {
  const o = S.shoots; if (!o) return false; const F = b.mark ? b.mark(S) : b.sides[1 - S.k], d = b.away && F ? b.away(S, F) : b.d, l = o.whom === 'own' ? alive(b, S.k) : (b.many && b.foes ? b.foes(S).flatMap((X) => alive(b, X.k)) : alive(b, 1 - S.k)), n = flak(b, S); if (b.t >= o.until || o.whom !== 'own' && S.sees === false || !l.length || !n || o.whom !== 'own' && d > BOAT.reach) { S.shoots = null; return false; }
  if (b.t >= o.next) { o.next += SHOOT.every; for (const p of l.slice(0, n)) { ends(b, p, 'shot'); p.by = S.k; b.tell('act', S.k, { who: p.who, by: S.k, fleet: flag(S), do: 'shoot', take: SHOOT.every }); } } return true;
}
// has the Reach enough on board? Those whom its boarders hold are still on the other ship, so they do not count
export const full = (b, S) => S.room < Infinity && S.aboard.length >= S.room;

// ---- what a planned captain orders. out: from outside(). Own people first, and nobody goes out when missiles come
export const outside = (b, k) => { if (!b.out) return null; const S = b.sides[k], busy = new Set(b.boats.filter((B) => B.side === k).flatMap((B) => B.who)), free = (s) => alive(b, s).filter((p) => !busy.has(p)), foes = b.many && b.foes ? b.foes(S).flatMap((X) => free(X.k)) : free(1 - k); return { own: free(k), foe: foes, boats: S.boats, room: S.room - S.aboard.length }; };
export function wishes(v) {
  const o = v.out, S = v.own, l = []; if (!o || !o.own.length && !o.foe.length) return l; const danger = v.missiles.some((m) => m.eta < 12); if (danger) return l; const calm = !S.on || S.Q < .1 || !v.foe.parts.some((p) => p.ok && p.arm);
  if (eats(S)) { if (o.foe.length && o.boats && o.room > 0 && v.d < HOLD.near) l.push({ t: 0, do: 'pick', whom: 'foe' }); else if (o.own.length && o.boats && calm) l.push({ t: 0, do: 'pick', whom: 'own' }); return l; }
  if (o.own.length && o.boats && (calm || v.d > 1e4)) l.push({ t: 0, do: 'pick', whom: 'own' });
  if (o.foe.length && v.d < BOAT.reach && will(S.captain, flag(S), o.foe[0], { near: o.own.length > 0 }) === 'shoot') l.push({ t: 0, do: 'shoot', whom: 'foe' }); return l;
}

// ---- after the fight
export const AFTER = { trip: 240, brief: 300, cells: 18, call: 3600 }; // call: who has so many seconds of air left after the last boat stays alive and can call for help. s for one trip of a boat, s that a side has when it leaves without a jump, people in one boat of the Reach when nobody shoots
export const GAIN = { food: { person: 1, xeno: 1.2, cyborg: .7, tissue: 1.5 }, growth: { person: .2, xeno: 1, cyborg: .4, tissue: 1.5 } }; // for the stores of the Reach: one person = 1
// choice: for each side { first: own | foe, whom: all | own | foe | none, do: a word of LEAN for foreign people, or nothing: the captain decides, order: what the employer wants }. seen: a third ship watches
// Gives { fate: [for each side, for each id of its crew: home | taken | dead | nothing: the usual rules of the crew (after() in staff.js reads it)], adrift: [one line for each person of b.out, for the rescue system: { who, side, id, fleet, kind, name, state: saved | taken | left | dead, by: side or null, what, inside, hurt, air: s that are left for who is left }], people: b.out, minutes, food, growth, deeds: [{ do, who, side, by, fleet, of, own, seen }] }
// do: save, shoot, ended (own, before the Reach), left, refused (the order of the employer), or what was done with the person. It counts one time: a second call gives the first answer
// me: the side of the player. No dice decide for a player: without a choice (do) the people come on board and nothing happens to them
export function aftermath(b, choice = [], { seen = false, me = null } = {}) {
  if (b.after) return b.after; const o = b.over || {}, t0 = b.t, deeds = [], ally = (S, pSide) => (b.many ? (S.team ?? S.k) === (b.sides[pSide]?.team ?? pSide) : S.k === pSide), say = (what, p, by) => deeds.push({ do: what, who: p.who, side: p.side, by, fleet: flag(b.sides[by]), of: p.fleet, own: ally(b.sides[by], p.side), seen });
  const jumped = (S) => (b.many ? !!S.end?.gone : o.gone === S.k), lost = (S) => (b.many ? !!S.end && !S.end.gone && S.end.how !== 'breaks off' : o.winner != null && o.winner !== S.k && o.gone == null && o.how !== 'breaks off'); // lost: the ship lies there, and the other side does with it what it wants
  const time = b.sides.map((S) => (jumped(S) ? 0 : b.many ? (lost(S) && S.end.how !== 'arms' ? 0 : !S.end && o.winner === S.team ? Infinity : AFTER.brief) : (o.gone != null || o.winner === S.k ? Infinity : lost(S) && o.how !== 'arms' ? 0 : AFTER.brief))); let last = 0;
  // what a captain does with one foreign person, one time for each. True: the person comes on board
  const judge = (S, p) => { const c = choice[S.k] || {}; let w = c.do || (S.k === me ? 'save' : null) || will(S.captain, flag(S), p, { seen, order: c.order }, b.fate); if (p.fleet === 'mma' && (w === 'exchange' || w === 'ransom')) w = 'save'; if (c.order && w !== c.order) say('refused', p, S.k); if (w === 'shoot') { ends(b, p, 'shot'); p.by = S.k; return false; } if (w === 'ignore') { if (p.is === 'adrift' || p.inside) { (p.pass ??= []).push(S.k); return false; } w = 'save'; } p.what = w; p.is = 'taken'; p.by = S.k; return true; };
  // boats that are still out. A ship that jumped or is lost brings nobody home any more
  for (const B of b.boats) { const S = b.sides[B.side], home = !jumped(S) && !lost(S), l = B.in ? B.who : B.who.filter((p) => home && p.is === 'adrift' && p.alive && p.end > B.at); if (home) { land(b, S, { who: l }); S.boats++; } else for (const p of l) p.is = 'adrift'; } b.boats = [];
  // a lost ship gives back whom it held, and who was saved onto it is a member of its crew again. Whom the boarders caught belongs to them when they have the ship
  const inside = (F, m, by) => { const p = m.out || { who: `${F.k}:${m.id}`, id: m.id, side: F.k, fleet: flag(F), kind: KINDS[m.kind] ? m.kind : 'person', value: valued(m), name: m.notable, alive: true }; const was = p.inside; p.inside = true; if (!judge(b.sides[by], p) && p.is !== 'shot') { p.inside = was; return; } if (!m.out) { m.out = p; b.out.push(p); } if (p.is === 'taken') b.sides[by].aboard.push(p); }; // left inside: the usual rules
  for (const S of b.sides) if (lost(S)) { for (const p of S.aboard) p.is = 'saved'; S.aboard = []; }
  for (const S of b.sides) S.aboard = S.aboard.filter((p) => judge(S, p));
  const runs = b.sides.flatMap((S) => Array.from({ length: S.boats }, () => ({ S, t: 0 }))); for (;;) { // the boat that is free first goes first
    const R = runs.filter((q) => q.t + AFTER.trip / 2 <= time[q.S.k]).sort((x, y) => x.t - y.t)[0]; if (!R) break; const S = R.S, c = choice[S.k] || {}, whom = c.whom || 'all', at = t0 + R.t + AFTER.trip / 2, pref = (p) => (ally(S, p.side) === (c.first !== 'foe') ? 0 : 1);
    const list = b.out.filter((p) => p.is === 'adrift' && p.alive && p.end > at && !(lost(S) && !ally(S, p.side)) /* a beaten ship takes nobody */ && (whom === 'all' || whom === (ally(S, p.side) ? 'own' : 'foe')) && !p.pass?.includes(S.k) && !(eats(S) && !ally(S, p.side) && !flesh(p))).sort((x, y) => pref(x) - pref(y) || y.value - x.value || x.end - y.end); if (!list.length) { runs.splice(runs.indexOf(R), 1); continue; }
    let n = 0; for (const p of list) { if (n >= (eats(S) ? AFTER.cells : BOAT.seats)) break; if (ally(S, p.side)) { p.is = 'saved'; n++; } else if (judge(S, p)) { S.aboard.push(p); n++; } } if (n) { R.t += AFTER.trip; last = Math.max(last, R.t); } }
  for (const S of b.sides) { const listF = b.many && b.hostile ? b.sides.filter((X) => b.hostile(S, X)) : [b.sides[1 - S.k]], c = choice[S.k] || {}; for (const F of listF) { if (!lost(F)) continue; let n = eats(S) && c.whom !== 'own' && c.whom !== 'none' ? S.boats * AFTER.cells : 0; for (const m of F.crew) if (m.state !== 'dead' && (!m.out || m.out.is === 'saved')) { if (m.captive) inside(F, m, S.k); else if (soft(m) && n > 0) { n--; inside(F, m, S.k); } } } } // the Reach opens the lost ship and takes who is still inside
  let food = 0, growth = 0; for (const S of b.sides) for (const p of S.aboard) { say(p.what, p, S.k); if (eats(S) && p.what === 'food') { food += GAIN.food[p.kind] || 0; growth += GAIN.growth[p.kind] || 0; } }
  for (const p of b.out) if (p.is === 'adrift') { if (p.end >= t0 + last + AFTER.call) p.is = 'left'; /* it lives, and the rescue system makes a call of it */ else ends(b, p, 'dead'); for (const S of b.sides) if (time[S.k] > 0 || jumped(S) && p.side === S.k) say('left', p, S.k); } else if (p.is === 'saved') { if (!lost(b.sides[p.side])) say('save', p, p.side); } else if (p.is === 'shot') say(p.by === p.side ? 'ended' : 'shoot', p, p.by);
  const end = (S, p) => ({ saved: lost(S) ? null : 'home', taken: p.what === 'save' ? 'home' : p.what === 'food' ? 'dead' : 'taken', shot: 'dead', dead: 'dead', left: 'taken' /* not on board any more, alive: gone */ }[p.is]);
  const adrift = b.out.map((p) => ({ who: p.who, side: p.side, id: p.id, fleet: p.fleet, kind: p.kind, name: p.name, state: p.is === 'shot' ? 'dead' : p.is, by: p.is === 'saved' ? p.side : p.by ?? null, what: p.what, inside: !!p.inside, hurt: member(b, p).state !== 'fit', air: p.is === 'left' ? Math.round(p.end - t0 - last) : 0 })); return b.after = { adrift,  fate: b.sides.map((S) => S.crew.map((m) => (m.out ? end(S, m.out) : null))), people: b.out, minutes: Math.round(last / 60), food, growth, deeds };
}

// ---- the words for the page: what the player can do with foreign people, what it brings and what it costs. who: list of persons, fleet: for whom the player flies. deed: the name in leaders-data.js; own: the price with one's own employer. Numbers of money and standing belong to the economy and the leaders
export const DEAL = {
  save: { say: 'Bring them home', gain: 'Their faction remembers it.', price: 'Air, food and days.', deed: 'save' }, exchange: { say: 'Hold them for an exchange', gain: 'One of ours for one of theirs.', price: 'Room and guards.', deed: 'spare' }, ransom: { say: 'Ask for money', gain: 'Credits.', price: 'They call you a pirate, more quietly.', deed: 'sell' },
  recruit: { say: 'Offer them work', gain: 'Hands for your ship.', price: 'Pay, and a crew that must learn to trust them.', deed: 'spare' }, convert: { say: 'Take them into the Navy', gain: 'Sailors with new parts.', price: 'Their faction calls it theft.', deed: 'rob' }, join: { say: 'Ask their minds to join', gain: 'One more voice.', price: 'Who says no goes home.', deed: 'spare' },
  repair: { say: 'Repair the machines', gain: 'A robot for each two.', price: 'Spare parts.', deed: 'rob' }, study: { say: 'Keep one for an experiment', gain: 'Knowledge.', price: 'Nobody forgets it.', deed: 'kill' }, keep: { say: 'Make a pilot of them', gain: 'A pilot for the Reach.', price: 'All others hate the Reach for it.', deed: 'kill' },
  food: { say: 'Give them to the Reach', gain: 'Food and growth.', price: 'Every other faction hears of it.', deed: 'kill' }, shoot: { say: 'Leave nobody alive', gain: 'Nobody comes back to fight.', price: 'Witnesses talk, and your crew has a conscience.', deed: 'kill' }, ignore: { say: 'Leave them', gain: 'You are gone sooner.', price: 'Who hears of it remembers.', deed: 'abandon' },
};
// how many of these people somebody of ours can come back for
const swaps = (l, held) => { const n = {}; for (const p of l) if (p.fleet !== 'mma') n[p.fleet] = (n[p.fleet] || 0) + 1; return Object.keys(n).reduce((a, f) => a + Math.min(n[f], held[f] || 0), 0); };
// held: { faction: how many of the player's people it holds }. Without anybody to bring back there is no exchange. Nothing: the caller does not know
export function offers(people, fleet, { order = null, held = null } = {}) { const l = people.filter((p) => p.alive || p.is === 'taken'), men = l.filter(flesh), can = new Set(['save', 'shoot', 'ignore', ...Object.keys(LEAN[fleet] || {})]); if (men.length < l.length && fleet !== 'mma') can.add('repair'); if (fleet !== 'mma') { can.delete('food'); can.delete('keep'); } if (l.length && l.every((p) => p.fleet === 'mma')) { can.delete('exchange'); can.delete('ransom'); }
  const swap = held ? swaps(l, held) : l.length; if (!swap) can.delete('exchange');
  return [...can].map((k) => ({ do: k, ...DEAL[k], n: held && k === 'exchange' ? swap : k === 'repair' ? l.length - men.length : k === 'keep' ? l.filter((p) => p.value).length : k === 'food' ? men.length : l.length, ...(k === 'food' && { food: men.reduce((n, p) => n + (GAIN.food[p.kind] || 0), 0), growth: men.reduce((n, p) => n + (GAIN.growth[p.kind] || 0), 0) }), ordered: order === k, refuses: !!order && order !== k })); }
