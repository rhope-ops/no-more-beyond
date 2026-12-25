// Fight, auto or flee: what each one costs before the fight. Pure. The numbers come from small fights with the real rules, not from a table.
// The rules are those of battle.js: auto() is the crew without its captain, LEAVE_IN the seconds of an escape. odds() and flee() there know no rocks and no hidden parts, so the page runs the same crew in the place of the fight. sample: free to change
import { match, start, shelter, placeOf } from './field-battle.js';
import { Melee, shipOrders } from './melee.js';
import { sight } from './sight.js';
import { Eyes } from './play-plan.js';
import { auto, running, HOLDS, SHIFT, SHIELD, JETS, slugTime } from './battle.js';
export const TRIALS = 24;                       // sample: fights for each number
export const NEV = 2.4, HASTE = .15;            // NEV: kg of nevenite for 1,000 t in one hop (folder2 in parts.js). HASTE: sample, a jump in a fight costs this share more for each turn that has passed, and the heat of the ship comes on top
// the orders of the crew without a captain. see: Eyes, so it knows no more than the player. Call it once for each turn
export const autoOrders = (b, see = (v) => v) => { const v = see(sight(b, 0), b), l = auto(v, b.mind[0]).filter((o) => !Array.isArray(o.at) || o.at.length); return b.sides[0].flee ? l : shelter(b, 0, v, l, { calm: true }); }; // it also takes cover, over, under or behind a rock, when it is in need
// it runs, and defends itself as well as it can alone
export const fleeOrders = (b, see) => running(b, b.sides[0], autoOrders(b, see)); // a ship that cannot jump any more has to fight
// the line at the order to flee. Nothing when the usual time holds
export const soon = (b) => (b.leaves(b.sides[0]) < b.leaveIn ? `Hot Folder engine: jump in ${Math.round(b.leaves(b.sides[0]))} s now, ${Math.round(b.leaveIn)} s later. ` : '');
export const heat = (S) => Math.max(0, (S.T - S.T0) / (S.Tmax - S.T0));
// what the hop out costs now, in kg
export const jump = (b, burn = NEV) => { const S = b.sides[0]; return Math.round(burn * S.ship.tonnes / 1000 * (1 + HASTE * b.turns + heat(S))); };
// one fight to its end, one turn for each next(), so that the page never waits long. how: 'auto' | 'flee'. { good: won, or got away. lost: parts, hot: the most heat on the way, won: the side that won in a fight of two ships, or null, way: how it ended }
export function* trial(id, ships, how, o = {}) {
  const eyes = new Eyes(), see = (v, b) => eyes.see(v, b);
  if (ships.length > 2) {
    const P = placeOf(id), teams = id?.teams || o.teams || P.teams || P.team || ships.map((_, k) => (k === 0 ? 0 : 1)), come = id?.come || o.come || P.come || null;
    const sk0 = Array.isArray(o.skill) ? o.skill[0] : (o.skill ?? .7), sk1 = Array.isArray(o.skill) ? (o.skill[1] ?? .6) : .6;
    const at = o.at && o.at.length >= ships.length ? o.at : P.at;
    const b = new Melee(ships, { seed: o.seed, at, teams, ...(come && { come }), rocks: P.rocks, sheet: P.sheet, clouds: P.clouds, mines: P.mines, day: P.day, sun: P.sun, yaw: P.yaw, sims: false, skill: ships.map((_, k) => (k === 0 ? sk0 : sk1)) /* as in show-field.js: only the ship of the player has the skill of the player */, ...(P.jump && { leave: P.jump[0], bare: P.jump[1] }), ...(P.quick && { quick: P.quick }) });
    let hot = 0;
    for (let n = 0; n < 30 && !b.over; n++) {
      const orders = b.sides.map((S, k) => {
        if (S.end || !b.arrived(S)) return [];
        if (k === 0) return how === 'flee' ? fleeOrders(b, see) : autoOrders(b, see);
        return shipOrders(b, k, { style: 'full', cover: b.rocks.bodies.length ? 'peek' : null }).orders;
      });
      b.turn(orders);
      hot = Math.max(hot, heat(b.sides[0]));
      yield;
    }
    const fled = !!(b.sides[0].flee && (b.sides[0].end?.how === 'leaves' || (b.over?.how === 'leaves' && b.over?.winner !== teams[0])));
    return { good: how === 'flee' ? fled : b.over?.winner === teams[0], lost: b.sides[0].P.filter((p) => p.kind !== 'none' && !p.ok).length, hot, kg: jump(b) };
  }
  const m = match(id, ships, { ...o, style: null, see, sims: false }) /* this crew knows no more than the real one */, b = m.b; let hot = 0; for (let n = 0; n < 30 && !b.over; n++) { m.next(); b.turn([how === 'flee' ? fleeOrders(b, see) : autoOrders(b, see), m.enemy]); hot = Math.max(hot, heat(b.sides[0])); yield; } return { good: how === 'flee' ? b.over?.how === 'leaves' && b.over.winner === 1 : b.over?.winner === 0, won: b.over?.winner ?? null, way: b.over?.how ?? 'time', lost: b.sides[0].P.filter((p) => p.kind !== 'none' && !p.ok).length, hot, kg: jump(b) };
}
export const turns = (g) => { let q; do q = g.next(); while (!q.done); return q.value; }; // the whole fight at once
// law: Wilson interval, 80%. A few fights give a wide range, and the screen shows the range
export const range = (k, n) => { if (!n) return [0, 1]; const z = 1.28, p = k / n, d = 1 + z * z / n, c = p + z * z / 2 / n, w = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n); return [Math.max(0, (c - w) / d), Math.min(1, (c + w) / d)]; };
// what the screen counts for the player: who wanted to flee is also safe when the enemy went first (rows of two ships only). ran: the enemy got away, so the player keeps the place and no wreck
export const seen = (how, r) => ({ ...r, good: r.good || how === 'flee' && r.won === 0, ran: how === 'auto' && r.won === 0 && ['breaks off', 'leaves'].includes(r.way) });
// adds one fight to a table { n, good, lost, hot }, so that the page can make one between two pictures
export const add = (t, r) => { t.n++; t.good += r.good; t.lost += r.lost; t.hot += r.hot; if (r.ran) t.ran = (t.ran || 0) + 1; t.kg = Math.max(t.kg || 0, r.kg); return t; };
export const empty = () => ({ n: 0, good: 0, lost: 0, hot: 0, kg: 0 });

// ---- which defenses can work now, by the same conditions as obey() in battle.js: { order: { no: reason or '', from: the first second at which it works } }
export function defenses(b, k = 0) {
  const S = b.sides[k], agile = b.agile(S), D = {}, put = (o, no, from = 0) => { D[o] = { no, from }; }, push = S.ship.fit.push * SHIFT.burst * agile, fly = slugTime(b.d, b.close()), w = S.ship.fit.roll * agile, turn = S.ship.tonnes * 1000 * (S.ship.len / 12) ** 2 / 2 * w * w / JETS.eff, charge = S.P.reduce((n, p) => n + p.cap, 0), load = Math.max(0, S.reload - b.t);
  put('dodge', !push ? 'no drive' : S.dv <= 0 ? 'no propellant' : S.on && !S.flee && S.Q < b.cap(S) / 2 && push * fly * fly / 2 - SHIFT.jink <= S.ship.len / 12 ? 'the shield takes them' : S.jets - b.t >= 9.5 ? `jets cool ${Math.ceil(S.jets - b.t)} s` : push * fly * fly / 2 <= SHIFT.jink ? `only from ${Math.ceil(Math.sqrt(2 * SHIFT.jink / push) * b.d / fly / 1000)} km` : '', Math.max(0, Math.ceil((S.jets - b.t) * 2 + .2) / 2)); // law: way = a t2 / 2. A slug corrects SHIFT.jink m of a jink
  put('roll', !agile ? 'no drive' : b.t <= S.rollEnd + .5 || S.batt >= turn ? '' : 'no battery'); put('overcharge', !S.on ? 'shield is off' : charge < .1 * SHIELD.more * b.cap(S) / HOLDS ? 'guns are empty' : ''); put('barrage', !S.flaks.some((p) => b.runs(S, p)) ? 'no flak' : load >= 9.5 ? `loads ${Math.ceil(load)} s` : '', load ? Math.ceil(load * 2 + .2) / 2 : 0);
  const hands = b.hands(S) ? '' : 'no crew'; put('decoy', S.decoys < 3 ? 'none left' : hands); put('sand', !S.sands ? 'none left' : hands); put('vent', S.vented ? 'used' : ''); put('drop', S.on ? '' : 'it is off'); put('raise', b.jumps(S) ? 'the jump needs it off' : S.on ? 'it is on' : S.why !== 'order' ? 'it must cool' : S.shields.some((p) => p.ok) ? '' : 'no shield'); put('seal', S.sealed ? 'done' : ''); return D;
}
// what the small fights of the choice screen need to know about the fight that it shows: { seed: the first one, at: where that fight starts, skill }. own: a ship from the builder. The worker and the timer of show-field.js use this one
export const asked = (id, seed, games, own) => ({ seed: 7000 + games, at: start(id, seed), ...(own && { skill: [.7 + own.skill, .6] }) });
