// The desk of the long fight: what a player sets on the page far-fight.html, as orders for far-battle.js, and what the page tells about the fight. Pure: no page, no drawing.
import { sight } from './sight.js'; import { FAR, window, chance, aimed, eye, shellTime, missileTime, large } from './far-law.js'; import { HANDS, orders, targets, flashes } from './far-plan.js'; import { say } from './fleet-orders.js';
export const MOVES = [['close', 'Close in', 80], ['circle', 'Fight at 300 km', 300], ['open', 'Open the gap', 0], ['coast', 'Coast', 0]];
export const AIMS = [['arms', 'His weapons'], ['drive', 'His drives'], ['bridge', 'His bridge'], ['hull', 'Any part']];
export const fresh = (b) => ({ guns: Object.fromEntries(rails(b).map((p) => [p.i, { hold: false, t: 0 }])), aim: 'arms', missiles: { n: 0, t: 0, second: 0 }, light: 'near', vent: false, move: 'close', hard: false, dodge: null, guard: { dodge: 'through', flak: true, decoy: true }, flee: false, on: foe(b)?.k });
const own = (b) => b.sides[0], light = (b) => own(b).guns.filter((p) => p.arm && p.arm !== 'rail' && p.ok);
// whom the player shoots at: with groups the ship that is marked, and any enemy when all of them are gone
export const foe = (b) => (b.many ? b.mark(b.sides[0]) || b.sides.find((S) => S.team !== b.sides[0].team) : b.sides[1]);
export const rails = (b) => own(b).guns.filter((p) => p.arm === 'rail');
export const stock = (b, k = 0) => b.sides[k].P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0);
// the parts to shoot at, in this order. aim: a word of AIMS, or the number of one part
export function aimList(b, aim) { const l = targets(sight(b, 0)), P = foe(b).P, first = (f) => [...l.filter(f), ...l.filter((i) => !f(i))]; return aim === 'hull' || !l.length ? [-1] : typeof aim === 'number' ? first((i) => i === aim) : aim === 'arms' ? l : first((i) => P[i].kind === aim); }
// light heats the own ship too. From far away it does nothing else
export const shines = (b, d) => d.light === 'on' || d.light === 'near' && b.d < FAR.beam * 2;
export function ordersOf(b, d) {
  const S = own(b), at = aimList(b, d.aim), l = [], left = stock(b);
  for (const p of rails(b)) if (p.ok) { const g = d.guns[p.i]; l.push(g.hold ? { do: 'hold', gun: p.i } : { do: 'fire', gun: p.i, at, on: foe(b).k, keep: true, t: g.t }); }
  for (const arm of new Set(light(b).map((p) => p.arm))) l.push(shines(b, d) ? { do: 'fire', arm, at, on: foe(b).k } : { do: 'hold', arm });
  const n = Math.min(left, d.missiles.n), two = d.missiles.second > 0 && n > 1, a = two ? Math.ceil(n / 2) : n, to = at.slice(0, 4); if (a) l.push({ do: 'missiles', n: a, at: to, on: foe(b).k, t: d.missiles.t }); if (two) l.push({ do: 'missiles', n: n - a, at: to, on: foe(b).k, t: d.missiles.t + d.missiles.second });
  if (d.dodge) l.push({ do: 'dodge', ...d.dodge }); /* before the move: hard thrust waits for it */ else if (S.plan) l.push({ do: 'dodge', of: -1 }); /* no shell: the plan is off */
  const near = MOVES.find((m) => m[0] === d.move)[2] * 1000, go = S.go || {}; if (go.move !== d.move || !!go.hard !== !!d.hard || near && go.near !== near) l.push({ do: 'go', move: d.move, on: foe(b).k, ...(near && { near }), hard: d.hard });
  if (d.vent && !S.vented) l.push({ do: 'vent' }); l.push({ do: 'guard', dodge: d.guard.dodge, flak: d.guard.flak ? 3 : 0, decoy: d.guard.decoy ? 3 : 0 }); if (d.flee && !S.flee) l.push({ do: 'flee' }); if (!d.flee && S.flee) l.push({ do: 'stay' }); return l;
}
// after a turn: what was ordered for one time is gone, what goes on stays
export function next(b, d) { for (const g of Object.values(d.guns)) g.t = 0; d.missiles = { n: 0, t: 0, second: d.missiles.second }; d.dodge = own(b).plan ? { ...own(b).plan } : null; d.vent = false; const on = foe(b).k; if (typeof d.aim === 'number' && (on !== d.on || !foe(b).P[d.aim]?.ok)) d.aim = 'arms'; d.on = on; d.flee = !!own(b).flee; return d; }
// the seconds at which the guns shoot, so that their shells land in the same second or so many s apart, the smallest first
export function pace(b, d, apart) { const l = rails(b).filter((p) => p.ok && !d.guns[p.i].hold).sort((a, c) => a.need - c.need), ready = l.map((p) => b.loads0(own(b), p)), T = Math.max(0, ...ready.map((r, i) => r - i * apart)); l.forEach((p, i) => { d.guns[p.i].t = Math.min(119, Math.round(T + i * apart)); }); return d; }
// all orders of one turn. mine: those of the player, f: the orders to the own ships (fleet-orders.js)
export const every = (b, mine, f = null, nerve = Infinity) => { if (!b.many) return [mine, enemy(b, nerve)]; const own = f ? say(b, f) : []; return b.sides.map((S) => (S.k === 0 ? mine : S.team === b.sides[0].team ? own[f?.ships.findIndex((s) => s.k === S.k)] || orders(b, S.k, HANDS.captain) : orders(b, S.k, HANDS.captain))); };
export const enemy = (b, nerve = Infinity) => { const l = orders(b, 1, nerve === Infinity ? HANDS.captain : HANDS.auto), F = foe(b); if (b.turns < nerve && (nerve === Infinity || F.guns.some((p) => p.arm === 'rail' && p.ok))) return l; return [...l.filter((o) => o.do !== 'go' && o.do !== 'flee'), { do: 'go', move: 'open', on: 0 }, ...(F.flee || b.stuck(F) ? [] : [{ do: 'flee' }])]; }; // nerve: a raider looks for cargo and not for a hero's end: after so many turns, or without its gun, it runs
export const crew = (b) => orders(b, 0, HANDS.auto);
// what each weapon does if it shoots now. why: the reason when it cannot
export function weapons(b) {
  const S = own(b), F = foe(b), e = b.eyes(S), D = b.away(S, F); return rails(b).map((p) => { const q = b.ask(S, F, p); return { i: p.i, name: p.name, ok: p.ok, why: !p.ok ? 'destroyed' : S.few && S.slugs < 1 ? 'no shells left' : !b.runs(S, p) ? 'nobody can serve it' : S.hot ? 'too hot' : null, ready: q.ready, secs: q.secs, chance: q.chance, part: aimed(q.secs, e), heavy: p.shot.J / 1e6 }; }).concat(light(b).length ? [{ light: true, name: light(b).map((p) => p.name).join(' and '), ok: true, share: D > FAR.beam ? (FAR.beam / D) ** 2 : 1 }] : []);
}
export const missileSecs = (b) => missileTime(b.away(own(b), foe(b)), b.closing(own(b), foe(b)));
// the thrust in g that the ship will use, by the move that is set
export const mine = (b, d) => (d?.move === 'coast' ? 0 : b.push(own(b)) / 10 * (d?.hard ? d.move === 'open' ? FAR.g.hard : 1.05 : 1)); // sample, measured: with hard thrust it coasts for the rest of the way, so over a long flight the mean is almost the same
// the share of his shells that hit when he sends them now, as I can know it: his class, a usual crew, and whether his sensor is gone
export const danger = (b, d) => { const F = foe(b); return chance(shellTime(b.d, b.closing(own(b), F)), mine(b, d), eye({ level: F.level, blind: F.sensors.length > 0 && !F.sensors.some((p) => p.ok) })); };
// what comes: { id, slug, t (s from now), p (chance to hit), seen }. Not seen: the shells that he can send when his guns are loaded again
export function comes(b, d = null) {
  const S = own(b), F = foe(b), g = mine(b, d), l = b.comes(S).map((m) => ({ id: m.id, slug: m.kind === 'slug', t: m.t1 - b.t, p: m.kind === 'slug' ? chance(m.t1 - m.t0, (S.burnt - m.burnt + g * (m.t1 - b.t)) / (m.t1 - m.t0)) /* the thrust that was, and the one that is ordered */ : null, seen: true })), c = b.closing(S, F), D = b.away(S, F);
  for (const at of flashes(b, F, sight(b, 0))) { const T = shellTime(Math.max(0, D - c * at), c); l.push({ slug: true, t: at + T, p: chance(T, g), seen: false }); } return l.filter((m) => m.t < 240).sort((x, y) => x.t - y.t);
}
export const goes = (b) => b.fly.filter((m) => m.side === 0 && !m.dead && (m.kind === 'slug' || m.kind === 'missile')).map((m) => ({ id: m.id, slug: m.kind === 'slug', t: m.t1 - b.t })).filter((m) => m.t < 240);
// the dodge: from which second to which it beats what lands
export function dodge(b, order) { const S = own(b), rest = Math.max(0, S.jets - b.t, S.hardEnd + FAR.dodge.settle - b.t), [a, z] = window(b.pushed(0) / 10), why = large(S.ship.tonnes) ? 'The ship is too large for a sudden dodge.' : S.anchored ? 'Cables hold the ship: no dodge.' : !(b.agile(S) > .5) ? 'The drives are too damaged for a dodge.' : !(S.dv > S.tank * FAR.dodge.cost) ? 'There is no propellant for a dodge.' : null, m = order && b.fly.find((q) => q.id === order.of), start = order ? (order.of != null ? (m ? m.t1 - b.t - order.lead : null) : order.t) : null; return { can: b.ready(S), why, rest, large: large(S.ship.tonnes), lead: Math.round((a + z) / 2), start, from: start == null ? null : start + a, to: start == null ? null : start + z }; }
// the order for a dodge of this shell, or null when the drive still rests at that moment or the shell is too near
export function pickDodge(b, id) { const { lead, rest, why } = dodge(b), m = b.fly.find((q) => q.id === id); if (!m || why) return null; const l = Math.min(lead, Math.floor((m.t1 - b.t) * .95 - rest - 1) /* it can land a little sooner than told */); return l >= FAR.dodge.from + 1 ? { of: id, lead: l } : null; }
const YOU = ['You', 'Enemy'], SHELL = { slug: 'shell', missile: 'missile' };
// the news of the fight in words. side: whose news it is, good: for the player
export function news(e, b = null) {
  const at = e.side, k = b?.many ? +(b.sides[at]?.team !== b.sides[0].team) : at, name = b?.many && at ? b.sides[at]?.ship.name : null, WHO = name ? [name, name] : YOU , o = (text, good) => ({ t: e.t, side: k, text, good }); switch (e.kind) {
    case 'lost': return o(`${WHO[k]}: ${e.say.replace(/ lost:.*/, '')} is destroyed`, k === 1); case 'shield': return o(`${WHO[k]}: ${e.on ? 'the shield is on again' : 'the shield goes off'}`, e.on ? k === 0 : k === 1); case 'stopped': return e.by === 'shield' ? o(`${WHO[k]}: the shield stops a ${SHELL[e.what] || 'shot'}`, k === 0) : null;
    case 'miss': return SHELL[e.what] ? o(`${name ? `A ${SHELL[e.what]} misses ${name}` : `${k ? 'Your' : 'His'} ${SHELL[e.what]} misses`}${e.by === 'dodge' ? ': the dodge beat it' : ''}`, k === 0) : null; case 'flak': return o(`${WHO[k]}: flak stops a missile`, k === 0); case 'decoyed': return o(`${WHO[k]}: a decoy draws a missile away`, k === 0);
    case 'impact': return SHELL[e.what] ? o(name ? `A ${SHELL[e.what]} hits ${name}` : `${k ? 'Your' : 'His'} ${SHELL[e.what]} hits`, k === 1) : null; case 'heat': return e.hot ? o(`${WHO[k]}: too hot, the guns stop`, k === 1) : null; case 'crew': return e.state === 'dead' || e.state === 'down' ? o(`${WHO[k]}: one of the crew is out`, k === 1) : null; case 'order': return e.say && (e.failed ? k === 0 : ['dodge', 'missiles', 'barrage', 'vent', 'flee', 'stay'].includes(e.do)) ? o(`${WHO[k]}: ${e.say}`, null) : null; default: return null; }
}
const HOW = { arms: 'has no weapon left that it can use', abandoned: 'is given up by its crew', crew: 'has nobody left who can work', leaves: 'got away', both: 'Both ships are out of the fight', capture: 'is taken' };
export function result(b) { if (!b.over) return null; const { winner: w, how } = b.over; if (b.many) { const n = (t) => b.sides.filter((S) => (S.team === 0) === t && !S.end).length; return { won: w == null ? null : w === 0, title: w == null ? 'Nobody wins' : w === 0 ? 'Your side wins' : 'Your side loses', text: `After ${b.turns} turns. ${n(true)} of your ships and ${n(false)} of his are still in the fight.` }; } const loser = w === 0 ? 'The enemy' : 'Your ship'; if (how === 'leaves') return { won: w === 0, title: b.over.gone === 0 ? 'You got away' : 'The enemy got away', text: `After ${b.turns} turns.` }; if (w == null) return { won: null, title: how === 'went' ? 'It goes' : 'Nobody wins', text: how === 'went' ? 'It stops. Then it turns away, and goes dark between two stars.' : how === 'both' ? HOW.both + '.' : `Both ships break off after ${b.turns} turns.` }; return { won: w === 0, title: w === 0 ? 'You win' : 'You lose', text: how === 'breaks off' ? `After ${b.turns} turns ${w === 0 ? 'the enemy' : 'your ship'} has much less firepower and breaks off.` : `${loser} ${HOW[how] || 'is out of the fight'}, after ${b.turns} turns.` }; }
