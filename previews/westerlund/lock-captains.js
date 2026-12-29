// The battle of a squadron: every ship has a captain, and every captain has one opponent. Pure rules, no picture. Plan: docs/tasks/westerlund-squadron.md
//   muster(f): who fights whom at the beginning   captains(f, dt): who looks for another opponent now   duel(f, s, dt): one ship fights another one, without a hand   spot(f, s): its place on the ways round the player
// s.on: whom it fights, the number of a ship. 0: the player. s.back: an enemy that finds no room round the player and waits. s.P: how far it has solved its opponent, 0 … 1. Only an enemy whose opponent is the player uses s.T, the flares and the red lines
import { len, sub, unit } from './duel-law.js'; import { sideOf } from './lock-walls.js'; import { PARTS } from './lock-ships.js'; import { FLEETS, foesOf } from './lock-fleets.js';
// points of a captain for each ship that he could fight. every: s between two looks round. weak: little hull (low) or a part gone. saves: it attacks a friend who is nearly done (dire). two: two are on it already, most: never more than that. crowd: so many on the player at most. alone: nobody is on the player. angry: the player hit it, or kept the cursor on it for `eyes` s; it lasts `calms` s
export const CAPTAIN = { every: 4, weak: 4, now: 2, near: 1, saves: 3, two: -4, most: 3, crowd: 2, alone: 4, leaves: -3 /* he leaves it alone, and another one is on him: it goes back to the others */, pack: 2.5 /* a friend is on this weak ship already */, angry: 4, low: .8, dire: .35, eyes: 1.5, calms: 6 };
// a duel without a hand. secs: until a ship has solved its opponent. harm: of one volley. miss: the other one got out of the way. part: chance that a volley on the bare hull breaks something. down: s that a broken shield stays down
export const DUEL = { secs: { escort: 4.4, cruiser: 5.4, flag: 7 }, harm: { escort: 32, cruiser: 48, flag: 85 }, miss: .22, part: .12, down: 5 };
export const SQUAD = { tough: 2 /* so much more hull and shield than in the other fights, on both sides: the duels need time to be seen */, theirs: 1.4 /* and theirs a little more: your captains do not win it without you */, press: .85 /* so fast the two on the player solve him, against the other fights */, mates: [['cruiser', ''], ['escort', ''], ['escort', '']], near: 2700 /* m: so far away the duels are fought, much nearer than the ships that line up on the player, so that he sees them */, side: [1, -1, 0] /* where each of them stands beside its opponent: right, left, high behind it. The cruiser right: on the left it lay before the player's own ship */ };
// the own ships of such a battle: the same numbers as theirs
// taken: the names of the enemies, who can be of the same faction
const free = (fleet, kind, taken) => { const size = { cruiser: 'cruiser', escort: 'small' }[kind]; return [...FLEETS[fleet][size].slice(1).reverse(), FLEETS[fleet].capital[1]].find((n) => !taken.includes(n)); };
export const wing = (fleet, KIND, taken = []) => { let n = 0; return foesOf(SQUAD.mates, fleet, KIND).map(([kind, , more], i) => ({ ...KIND[kind], ...more, hull: Math.round((more.hull || KIND[kind].hull) * SQUAD.tough), shield: Math.round((more.shield || KIND[kind].shield) * SQUAD.tough), kind, mate: true, name: kind === 'escort' ? FLEETS[fleet].wing[n++] || free(fleet, kind, taken) : free(fleet, kind, taken), stands: SQUAD.side[i] })); };
const last = (s) => s.way.slots.at(-1).s, weak = (s) => s.hull < s.full * CAPTAIN.low || s.hurt.length > 0, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const provoked = (f, s) => f.t - (s.angry ?? -99) < CAPTAIN.calms, near = (f, s, o) => len(sub(f.at(s.k), f.at(o.k)));
const near1 = (f) => SQUAD.near * Math.sqrt(f.big); export const onIt = (f, k, but = null) => f.s.filter((q) => q !== but && q.k && !q.gone && !q.back && q.on === k && (k ? q.mate !== f.s[k].mate : !q.mate));
// where a ship stands. An own ship goes to its opponent and keeps to its own side of it. An enemy that turns to an own ship comes toward it. All of them stay in the picture
export function spot(f, s) {
  if (s.mate) { const o = f.s[s.on] || f.foes[0], q = last(o), a = s.stands, R = o.on || o.back ? near1(f) * (a ? .76 : 1.3) : (q.R + q.near) / 2 * (a ? .66 : 1.12); return { ...f.seat(s), az: clamp(q.az + (a ? a * 15 : 3), -32, 32), el: a ? Math.max(6, q.el - 1) : Math.min(21, q.el + 10), R: R * 1.12, near: R, dart: 0 }; }
  const n = f.seat(s); if (!s.on) return n; const q = f.s[s.on].way ? last(f.s[s.on]) : n, R = near1(f); return { ...n, dart: 0, az: clamp(n.az * .7 + q.az * .3, -20, 20), R: R * 1.1, near: R };
}
// a ship that a gravity missile holds goes when it is free again
function goes(f, s) { s.waits = s.held0 > f.t; if (!s.lame && !s.waits) s.way.go(spot(f, s), f.t, 3.2 + f.r(), 6); }
function turns(f, s, to, why) { const was = s.on; s.on = to ? to.k : 0; s.back = !to; s.think = f.t + CAPTAIN.every * (.8 + .4 * f.r()); if (was === s.on && !why) return; s.P = (s.P || 0) * .3; s.T = 0; s.flare = null; if (s.steps) { s.steps = 0; f.say('step', { k: s.k, n: 0 }); } goes(f, s); if (why) f.say('turns', { k: s.k, to: s.on, was, why }); }
// their leader begins with the player. All others pair off, the same size where it can be
export function muster(f) {
  const them = f.foes, ours = f.mates; for (const s of them) { const x = SQUAD.tough * (s.k > 1 ? SQUAD.theirs : 1); s.full = s.hull = Math.round(s.hull * x); s.top = s.sh = Math.round(s.top * x); } them.forEach((s) => { s.on = 0; s.P = .3 * f.r(); s.think = 5 + 2 * f.r(); }); const left = them.slice(1); for (const m of ours) { const o = left.sort((a, b) => (b.kind === m.kind) - (a.kind === m.kind))[0] || them[0]; left.splice(left.indexOf(o), 1); m.on = o.k; m.P = .3 * f.r(); m.think = 5 + 2 * f.r(); if (!o.on) o.on = m.k; }
}
// the points of ship o for the captain of s. null: not possible
function worth(f, s, o, close) {
  const n = onIt(f, o.k, s).length, now = s.on === o.k && !s.back; let v = (now ? CAPTAIN.now : 0) + (o === close ? CAPTAIN.near : 0);
  if (!o.k) { if (f.ghost) return null; if (n >= CAPTAIN.crowd && !(provoked(f, s) && onIt(f, 0, s).some((q) => !provoked(f, q) && !q.flare))) return null; return v + (n ? provoked(f, s) ? 0 : CAPTAIN.leaves : CAPTAIN.alone) + (provoked(f, s) ? CAPTAIN.angry : 0); }
  if (n >= CAPTAIN.most) return null; if (weak(o)) v += CAPTAIN.weak + (n === 1 ? CAPTAIN.pack : 0); if (n >= 2) v += CAPTAIN.two; const friend = o.back ? null : f.s[o.on]; if (friend && friend !== s && !friend.gone && (friend.mate || !friend.k ? s.mate : !s.mate) /* the player is a friend too */ && friend.hull < friend.full * CAPTAIN.dire) v += CAPTAIN.saves; return v;
}
export function captains(f, dt) {
  if (f.practice) return;
  const c = f.s[f.cur]; if (f.on?.k === f.cur && f.on.err < 1.15 && !c.gone) { c.eyed2 = (c.eyed2 || 0) + dt; if (c.eyed2 > CAPTAIN.eyes) c.angry = f.t; } for (const s of f.foes) if (s.k !== f.cur) s.eyed2 = 0;
  if (!f.ghost && !f.onMe.length) { const s = f.foes.filter((q) => q.phase !== 'off').sort((a, b) => near(f, a, f.me) - near(f, b, f.me))[0]; if (s) turns(f, s, f.me, 'player'); } // somebody always fights the player
  for (const s of f.s) {
    if (s.waits && !(s.held0 > f.t) && !s.gone) goes(f, s);
    if (!s.k || s.gone || s.flare || s.phase === 'off' || !s.mate && !s.on && !s.back && !f.ghost && f.onMe.length < 2 /* the last one stays */) continue; const o = f.s[s.on], lost = !s.back && s.on && o.gone, calls = !s.mate && s.on && provoked(f, s) && !s.told && (s.told = true); if (!lost && !calls && f.t < s.think) continue; if (!provoked(f, s)) s.told = false;
    const all = s.mate ? f.foes : [...(f.ghost ? [] : [f.me]), ...f.mates]; if (!all.length) { s.back = true; continue; } const close = all.filter((q) => q.k).sort((a, b) => near(f, s, a) - near(f, s, b))[0], l = all.map((q) => [q, worth(f, s, q, close)]).filter((q) => q[1] != null).sort((a, b) => b[1] - a[1]), to = l[0]?.[0] || null;
    if (to && !to.k && onIt(f, 0, s).length >= CAPTAIN.crowd) { const q = onIt(f, 0, s).find((x) => !provoked(f, x) && !x.flare); q.back = true; q.T = 0; q.think = f.t; } // it takes the place of one that the player leaves alone
    if ((to ? to.k : 0) === s.on && !to === !!s.back) { s.think = f.t + CAPTAIN.every * (.8 + .4 * f.r()); continue; } turns(f, s, to, lost ? 'free' : !to ? 'waits' : !to.k ? 'player' : weak(to) ? 'weak' : 'helps');
  }
}
export function duel(f, s, dt) {
  const o = f.s[s.on]; if (f.practice || s.back || !s.on || !o || o.gone || s.dark > f.t) return; s.P = (s.P || 0) + dt / DUEL.secs[s.kind] * s.x.grow * s.x.load * (.9 + .2 * f.r()) / o.x.hide; if (s.P < 1) return; s.P = 0;
  const side = o.walls ? sideOf(o.helm, unit(sub(f.at(s.k), f.at(o.k)))) : null, wall = () => (side ? (f.t < o.downs[side] ? 0 : o.walls[side]) : o.sh), t = f.t, what = s.arms?.[0] || 'slug', beam = what === 'beam', big = s.kind !== 'escort', land = t + (beam ? .05 : .55), miss = f.r() < DUEL.miss * o.x.throw, harm = DUEL.harm[s.kind] * (.8 + .4 * f.r()), wide = miss ? 1.8 : .5;
  for (let j = 0; j < (beam ? 1 : big ? 3 : 2); j++) f.say('shot', { k: s.k, to: o.k, gun: big ? 'port' : 'light', what, small: true, j, go: t + j * .12, land: land + j * .12, miss, held: wall() > harm * .5, off: [(f.r() - .5) * 2 * wide, miss ? wide : (f.r() - .5) * 2 * wide] });
  if (!miss) f.later.push({ t: land + .06, do: () => { if (o.gone || f.over) return; const part = wall() <= 1 && f.r() < DUEL.part ? PARTS.filter((p) => !o.hurt.includes(p)) : []; f.from = s.k; try { f.hurt(o.k, harm, what, part[Math.floor(f.r() * part.length)] || null, side); } finally { f.from = null; } } });
}
