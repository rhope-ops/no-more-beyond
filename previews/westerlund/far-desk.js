// The desk of the long fight: what a player sets on the page far-fight.html, as orders for far-battle.js, and what the page tells about the fight. Pure: no page, no drawing.
import { sight } from './sight.js'; import { FAR, window, chance, aimed, shellTime, missileTime, large } from './far-law.js'; import { HANDS, orders, targets, flashes } from './far-plan.js';
export const MOVES = [['close', 'Close in', 80], ['circle', 'Stay at 300 km', 300], ['open', 'Open the gap', 0], ['bow', 'Bow to the enemy', 0], ['coast', 'Coast', 0]];
export const AIMS = [['arms', 'His weapons'], ['drive', 'His drives'], ['bridge', 'His bridge'], ['hull', 'Any part']];
export const fresh = (b) => ({ guns: Object.fromEntries(rails(b).map((p) => [p.i, { hold: false, t: 0 }])), aim: 'arms', missiles: { n: 0, t: 0, second: 0 }, light: 'near', vent: false, move: 'close', hard: false, dodge: null, guard: { dodge: 'through', flak: true, decoy: true }, flee: false });
const own = (b) => b.sides[0], foe = (b) => b.sides[1], light = (b) => own(b).guns.filter((p) => p.arm && p.arm !== 'rail' && p.ok);
export const rails = (b) => own(b).guns.filter((p) => p.arm === 'rail');
export const stock = (b, k = 0) => b.sides[k].P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0);
// the parts to shoot at, in this order. aim: a word of AIMS, or the number of one part
export function aimList(b, aim) { const l = targets(sight(b, 0)), P = foe(b).P, first = (f) => [...l.filter(f), ...l.filter((i) => !f(i))]; return aim === 'hull' || !l.length ? [-1] : typeof aim === 'number' ? first((i) => i === aim) : aim === 'arms' ? l : first((i) => P[i].kind === aim); }
// light heats the own ship too. From far away it does nothing else
export const shines = (b, d) => d.light === 'on' || d.light === 'near' && b.d < FAR.beam * 2;
export function ordersOf(b, d) {
  const S = own(b), at = aimList(b, d.aim), l = [], left = stock(b);
  for (const p of rails(b)) if (p.ok) { const g = d.guns[p.i]; l.push(g.hold ? { do: 'hold', gun: p.i } : { do: 'fire', gun: p.i, at, on: 1, keep: true, t: g.t }); }
  for (const arm of new Set(light(b).map((p) => p.arm))) l.push(shines(b, d) ? { do: 'fire', arm, at, on: 1 } : { do: 'hold', arm });
  const n = Math.min(left, d.missiles.n), two = d.missiles.second > 0 && n > 1, a = two ? Math.ceil(n / 2) : n, to = at.slice(0, 4); if (a) l.push({ do: 'missiles', n: a, at: to, on: 1, t: d.missiles.t }); if (two) l.push({ do: 'missiles', n: n - a, at: to, on: 1, t: d.missiles.t + d.missiles.second });
  const near = MOVES.find((m) => m[0] === d.move)[2] * 1000, go = S.go || {}; if (go.move !== d.move || !!go.hard !== !!d.hard) l.push({ do: 'go', move: d.move, on: 1, ...(near && { near }), hard: d.hard });
  if (d.vent && !S.vented) l.push({ do: 'vent' }); if (d.dodge) l.push({ do: 'dodge', ...d.dodge }); l.push({ do: 'guard', dodge: d.guard.dodge, flak: d.guard.flak ? 3 : 0, decoy: d.guard.decoy ? 3 : 0 }); if (d.flee && !S.flee) l.push({ do: 'flee' }); if (!d.flee && S.flee) l.push({ do: 'stay' }); return l;
}
// after a turn: what was ordered for one time is gone, what goes on stays
export function next(b, d) { for (const g of Object.values(d.guns)) g.t = 0; d.missiles = { n: 0, t: 0, second: d.missiles.second }; d.dodge = null; d.vent = false; if (typeof d.aim === 'number' && !foe(b).P[d.aim].ok) d.aim = 'arms'; d.flee = !!own(b).flee; return d; }
// the seconds at which the guns shoot, so that their shells land in the same second or so many s apart, the smallest first
export function pace(b, d, apart) { const l = rails(b).filter((p) => p.ok && !d.guns[p.i].hold).sort((a, c) => a.need - c.need), ready = l.map((p) => b.loads0(own(b), p)), T = Math.max(0, ...ready.map((r, i) => r - i * apart)); l.forEach((p, i) => { d.guns[p.i].t = Math.min(119, Math.round(T + i * apart)); }); return d; }
export const enemy = (b) => orders(b, 1, HANDS.captain);
export const crew = (b) => orders(b, 0, HANDS.auto);
// what each weapon does if it shoots now. All numbers for the enemy as he flies at this moment
export function weapons(b) {
  const S = own(b), F = foe(b), e = b.eyes(S), D = b.away(S, F); return rails(b).map((p) => { const q = b.ask(S, F, p); return { i: p.i, name: p.name, ok: p.ok, ready: q.ready, secs: q.secs, chance: q.chance, part: aimed(q.secs, e), heavy: p.shot.J / 1e6 }; }).concat(light(b).length ? [{ light: true, name: light(b).map((p) => p.name).join(' and '), ok: true, share: D > FAR.beam ? (FAR.beam / D) ** 2 : 1 }] : []);
}
export const missileSecs = (b) => missileTime(b.away(own(b), foe(b)), b.closing(own(b), foe(b)));
// what comes: { id, slug, t (s from now), p (chance to hit), seen }. Not seen: the shells that he can send when his guns are loaded again
export function comes(b) {
  const S = own(b), F = foe(b), g = b.pushed(0) / 10, l = b.comes(S).map((m) => ({ id: m.id, slug: m.kind === 'slug', t: m.t1 - b.t, p: m.kind === 'slug' ? chance(m.t1 - m.t0, g) : null, seen: true })), c = b.closing(S, F), D = b.away(S, F);
  for (const at of flashes(b, F, sight(b, 0))) { const T = shellTime(Math.max(0, D - c * at), c); l.push({ slug: true, t: at + T, p: chance(T, g), seen: false }); } return l.filter((m) => m.t < 240).sort((x, y) => x.t - y.t);
}
export const goes = (b) => b.fly.filter((m) => m.side === 0 && !m.dead && (m.kind === 'slug' || m.kind === 'missile')).map((m) => ({ id: m.id, slug: m.kind === 'slug', t: m.t1 - b.t })).filter((m) => m.t < 240);
// the dodge: from which second to which it beats what lands
export function dodge(b, order) { const S = own(b), rest = Math.max(0, S.jets - b.t), [a, z] = window(b.pushed(0) / 10), m = order && b.fly.find((q) => q.id === order.of), start = order ? (order.of != null ? (m ? m.t1 - b.t - order.lead : null) : order.t) : null; return { can: b.ready(S), rest, large: large(S.ship.tonnes), lead: Math.round((a + z) / 2), start, from: start == null ? null : start + a, to: start == null ? null : start + z }; }
// the order for a dodge of this shell, or null when the drive still rests at that moment or the shell is too near
export function pickDodge(b, id) { const { lead, rest } = dodge(b), m = b.fly.find((q) => q.id === id); if (!m || large(own(b).ship.tonnes)) return null; const l = Math.min(lead, Math.floor(m.t1 - b.t - rest - 1)); return l >= FAR.dodge.from + 1 ? { of: id, lead: l } : null; }
const WHO = ['You', 'Enemy'], SHELL = { slug: 'shell', missile: 'missile' };
// the news of the fight in words. side: whose news it is, good: for the player
export function news(e) {
  const k = e.side, o = (text, good) => ({ t: e.t, side: k, text, good }); switch (e.kind) {
    case 'lost': return o(`${WHO[k]}: ${e.say.replace(/ lost:.*/, '')} is destroyed`, k === 1); case 'shield': return o(`${WHO[k]}: ${e.on ? 'the shield is on again' : 'the shield goes off'}`, e.on ? k === 0 : k === 1); case 'stopped': return e.by === 'shield' ? o(`${WHO[k]}: the shield stops a ${SHELL[e.what] || 'shot'}`, k === 0) : null;
    case 'miss': return SHELL[e.what] ? o(`${k ? 'Your' : 'His'} ${SHELL[e.what]} misses${e.by === 'dodge' ? ': the dodge beat it' : ''}`, k === 0) : null; case 'flak': return o(`${WHO[k]}: flak stops a missile`, k === 0); case 'decoyed': return o(`${WHO[k]}: a decoy draws a missile away`, k === 0);
    case 'impact': return SHELL[e.what] ? o(`${k ? 'Your' : 'His'} ${SHELL[e.what]} hits`, k === 1) : null; case 'heat': return o(`${WHO[k]}: ${e.hot ? 'too hot, the guns stop' : 'cool again, the guns run'}`, e.hot ? k === 1 : k === 0); case 'crew': return e.state === 'dead' || e.state === 'down' ? o(`${WHO[k]}: one of the crew is out`, k === 1) : null; case 'order': return e.say && (e.failed ? k === 0 : ['dodge', 'missiles', 'barrage', 'vent', 'flee', 'stay'].includes(e.do)) ? o(`${WHO[k]}: ${e.say}`, null) : null; default: return null; }
}
const HOW = { arms: 'has no weapon left that it can use', abandoned: 'is given up by its crew', crew: 'has nobody left who can work', leaves: 'got away', both: 'Both ships are out of the fight', capture: 'is taken' };
export function result(b) { if (!b.over) return null; const { winner: w, how } = b.over, loser = w === 0 ? 'The enemy' : 'Your ship'; if (how === 'leaves') return { won: w === 0, title: b.over.gone === 0 ? 'You got away' : 'The enemy got away', text: `After ${b.turns} turns.` }; if (w == null) return { won: null, title: 'Nobody wins', text: how === 'both' ? HOW.both + '.' : `Both ships break off after ${b.turns} turns.` }; return { won: w === 0, title: w === 0 ? 'You win' : 'You lose', text: how === 'breaks off' ? `After ${b.turns} turns ${w === 0 ? 'the enemy' : 'your ship'} has much less firepower and breaks off.` : `${loser} ${HOW[how] || 'is out of the fight'}, after ${b.turns} turns.` }; }
