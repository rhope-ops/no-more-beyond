// A battle of six ships for the interface, by the real rules (melee.js). Pure: node can test it (one-battle.test.mjs). The setup is a sample: three against three, 14 km of open space
//   const F = battle()        F.view(): { ships: [{ k, id, ours, name, fleet, shield 0 to 1, on, works, of, end, km: from you, mark: our ship's target, seen, coming: [how many, first second] }], turn, at: your target, all: the others shoot at it too, over, said, fires: [[from, to]] who shot in the last ten seconds, as our eyes see it }
//   F.aim(k), F.all(on)       your target; do the others shoot at it too
//   F.start(), F.step(n)      ten seconds: n small steps at a time, so that a page never waits. step() gives false at the end
import { Melee, shipOrders } from './melee.js';
import { fighter } from './play-world.js';
import { sight } from './sight.js';
// units of 20 m: [id, hull, [x, y, z]]
export const PLACE = [['me', 'nmb-P-role5', [0, 0, 0]], ['wing', 'nmb-P-ship2', [-90, 40, 210]], ['ally', 'uic-A-ship3', [60, -30, -260]], ['a', 'mma-P-role5', [700, 60, -60]], ['b', 'mma-P-ship2', [620, -40, 250]], ['c', 'exu-P-role5', [790, 90, -330]]];
const clip = (x) => Math.max(0, Math.min(1, x));
export function battle({ seed = 7, place = PLACE } = {}) {
  let b, at, all, said, fires, from, left, plan = null;
  const parts = (S) => S.P.filter((p) => p.kind !== 'none');
  function again() { plan = null; b = new Melee(place.map(([, h]) => fighter({ hull: h, own: h, mods: [], wear: 0, hold: {} }, { soft: true })), { teams: [0, 0, 0, 1, 1, 1], at: place.map(([, , p]) => [p[0] * 20, p[2] * 20, p[1] * 20]), seed, sims: false, skill: [.6, .5, .5, .7, .6, .6] }); at = 3; all = false; said = []; fires = []; left = 0; start(); while (step(100)); }
  const living = () => b.sides.filter((S) => S.k > 2 && !S.end);
  // the orders of the next ten seconds: made one time for each choice, so what the page says is what the ships do
  const orders = () => { const key = `${b.turns}|${at}|${all}`; if (plan?.key !== key) plan = { key, l: b.sides.map((S, k) => (S.end ? [] : shipOrders(b, k, { style: 'full', on: k === 0 || k < 3 && all ? at : null }).orders)) }; return plan.l; };
  function start() { if (b.over || left) return false; const l = orders(); from = b.log.length; b.begin(l); left = 100; return true; }
  // what one of our ships does: { rail, light: how many guns shoot, missiles, guard: the other orders }
  const does = (S) => { const l = orders()[S.k], arm = (f) => new Set(l.filter((o) => o.do === 'fire' && f(o)).flatMap((o) => (o.gun != null ? S.P.filter((p) => p.i === o.gun) : S.P.filter((p) => p.ok && p.arm === o.arm)).map((p) => p.i))), rail = arm((o) => (o.gun != null ? S.P[o.gun]?.arm : o.arm) === 'rail'), light = arm((o) => (o.gun != null ? S.P[o.gun]?.arm : o.arm) !== 'rail'), stock = S.P.reduce((n, p) => n + (p.ok ? p.stock || 0 : 0), 0); return { rail: rail.size, light: light.size, missiles: Math.min(stock, l.filter((o) => o.do === 'missiles').reduce((n, o) => n + (o.n ?? stock), 0)), guard: [...new Set(l.filter((o) => !['fire', 'missiles', 'hold', 'pick', 'shoot'].includes(o.do)).map((o) => o.do))] }; };
  function step(n = 10) {
    if (!left) return false; for (let i = 0; i < n && left && !b.over; i++, left--) b.tick(); if (left && !b.over) return true; left = 0; b.turns++; b._arrive(); b.field();
    const l = b.log.slice(from), name = (k) => b.sides[k].ship.name; fires = [...new Set(l.filter((e) => (e.kind === 'launch' || e.kind === 'beam' && e.on) && (e.side < 3 || b.seesPair(0, e.side) || b.teamSees(0, e.side))).map((e) => `${e.side}|${e.to ?? e.foe ?? b.sides[e.side].mark}`))].map((q) => q.split('|').map(Number)).filter(([f, t]) => t >= 0 && f < 3 !== t < 3);
    said = []; for (const S of b.sides) { const mine = S.k < 3, lost = l.filter((e) => e.kind === 'lost' && e.side === S.k).length, off = l.some((e) => e.kind === 'shield' && e.side === S.k && !e.on && e.why === 'full'), end = S.end && !S.told; if (end) S.told = true; if (end) said.push([mine, `${name(S.k)} ${S.end.how === 'leaves' ? 'jumps away' : 'is out of the fight'}.`]); else if (lost) said.push([mine, `${name(S.k)} loses ${lost === 1 ? 'one part' : `${lost} parts`}.`]); else if (off) said.push([mine, `The shield of ${name(S.k)} goes off.`]); }
    if (b.sides[at].end && living().length) at = living().sort((x, y) => b.away(b.sides[0], x) - b.away(b.sides[0], y))[0].k; return false;
  }
  function view() {
    const me = b.sides[0]; return { turn: b.turns + 1, at, all, said, fires, over: b.over && { won: b.over.winner === 0, none: b.over.winner == null }, ships: b.sides.map((S, k) => {
      const ours = k < 3, F = ours ? null : sight(b, 0, null, k), now = ours || F.seen === 'now', p = ours ? parts(S) : F.foe.parts, Q = ours ? S : F.foe.shield, cap = ours ? b.cap(S) : Q.cap, com = ours ? b.fly.filter((m) => m.to === k && m.kind !== 'slug' && b.canSee(0, m)).map((m) => m.t1 - b.t) : [];
      return { k, id: place[k][0], ours, name: S.ship.name, fleet: S.ship.fleet, seen: ours ? 'now' : F.seen, on: !!Q.on, shield: Q.on ? 1 - clip(Q.Q / Math.max(1, cap)) : 0, works: p.filter((x) => x.ok).length, of: p.length, end: S.end?.how || null, km: b.away(me, S) / 1000, mark: ours ? (k === 0 || all ? at : b.mark(S)?.k ?? null) : null, does: ours && !S.end && !b.over && !left ? does(S) : null, coming: com.length ? [com.length, Math.max(0, Math.round(Math.min(...com)))] : null, now }; }) };
  }
  again(); return { view, start, step, again, aim(k) { if (k > 2 && !b.sides[k]?.end && !left) at = k; }, all(on) { if (!left) all = !!on; }, get runs() { return left > 0; } };
}
