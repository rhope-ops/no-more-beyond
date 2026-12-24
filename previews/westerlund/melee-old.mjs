// 60 fights of one ship against one, as short sums of all that happened: log, frames and end. They prove that the battle of several ships (docs/tasks/westerlund-group.md) changes nothing for two ships
// Make the stored sums again only for a change of a rule that is named in the commit: node melee-old.mjs write
import { createHash } from 'node:crypto'; import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { Battle, look, plan, auto, STYLES } from './battle.js';
import { FieldBattle, captain, match, outfit } from './field-battle.js';
import { fleeOrders, autoOrders } from './play-choice.js';
import { SHIPS } from './battle-ships.js'; import { HULLS as PLAY } from './play-ships.js'; import { HULLS } from './intel-data.js';
import { dress } from './intel.js'; import { HABITS } from './doctrine.js'; import { habit as plays } from './battle.js';
import { toShip } from './yard-ship.js'; import { START, LARGE } from './show-panels-build.js';
const sum = (b) => { const h = createHash('sha1'); for (const e of b.log) h.update(JSON.stringify(e)); h.update(JSON.stringify([b.over, b.t, b.turns, b.d, b.drift, b.sides.map((S) => [S.Q, S.T, S.batt, S.dv, S.yaw, S.roll, S.at, S.vel, S.flee, S.party.n, S.P.map((p) => [p.ok, p.hurt, p.cap, p.stock]), S.crew.map((m) => [m.state, m.dose, m.at])])])); return h.digest('hex').slice(0, 12); };
const run = (b, orders, n) => { const h = createHash('sha1'); for (let i = 0; i < n && !b.over; i++) { b.turn(orders(b)); h.update(JSON.stringify(b.frames)); } return `${sum(b)}${h.digest('hex').slice(0, 6)} ${b.over?.how ?? 'open'} ${b.turns}`; };
const small = Object.keys(HULLS).filter((h) => HULLS[h].cls === 0 && HULLS[h].fleet !== 'any'), of = (f, c) => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === c);
export function fights() {
  const L = [], F = ['exu', 'gfd', 'spc', 'jsn', 'nmb', 'uic', 'asi', 'mma', 'cng', 'xft'], ways = (b, H) => b.habits ??= H.map((s, k) => plays(HABITS[s.fleet], b.mind[k]));
  // the base class, as the war uses it: each faction with its own habit, small, large and capital
  for (let i = 0; i < 20; i++) { const a = of(F[i % 10], i % 3), z = of(F[(i * 3 + 1) % 10], i % 3); if (!a || !z) continue; L.push([`base ${a} ${z}`, () => { const S = [dress(a), dress(z)]; return run(new Battle(S, { seed: 100 + i, d: 12000 + i * 1500, sims: false }), (b) => [0, 1].map((k) => plan(look(b, k), ways(b, S)[k], b.mind[k])), 14); }]); }
  // the base class with the model of the hull
  for (let i = 0; i < 6; i++) { const a = SHIPS[i % SHIPS.length], z = SHIPS[(i + 1) % SHIPS.length]; L.push([`hull ${a.id} ${z.id}`, () => run(new Battle([a, z], { seed: 200 + i, d: 14000 }), (b) => [plan(look(b, 0), STYLES[i % 2 ? 'careful' : 'brutal'], b.mind[0]), auto(look(b, 1), b.mind[1])], 8)]); }
  // the places of the page: the captain by hand, the crew alone, an escape
  const own = { yard1: START, yard2: LARGE }; for (const id of ['c1', 'l1', 'a1', 'yard1', 'yard2']) for (const how of ['hand', 'auto', 'flee']) for (const seed of [31, 77]) L.push([`${id} ${how} ${seed}`, () => { const ships = outfit(id, { ...PLAY, ...(own[id] && { own: toShip(own[id], 'Test') }) }), m = match(id, ships, { seed, sims: false, ...(how !== 'hand' && { style: null }) }); return run(m.b, (b) => { m.next(); return [how === 'hand' ? m.own : how === 'auto' ? autoOrders(b) : fleeOrders(b), m.enemy]; }, 25); }]);
  // rocks, height, boarders, cutters, relays
  for (let i = 0; i < 6; i++) { const f = ['spc', 'cng', 'gfd', 'mma', 'exu', 'asi'][i], a = dress(of(f, 1) || of(f, 0) || small[0]), z = dress(of(['nmb', 'exu', 'uic', 'jsn', 'spc', 'gfd'][i], 1)); L.push([`field ${a.id} ${z.id}`, () => run(new FieldBattle([a, z], { seed: 300 + i, sims: false, at: [[0, 0], [9000 + i * 900, 400, 200]], rocks: [{ balls: [[3000, 0, 500, 260]] }, { balls: [[6500, 100, -300, 320]] }] }), (b) => [0, 1].map((k) => captain(b, k, { style: ways(b, [a, z])[k], cover: 'peek' }).orders), 14)]); }
  return L;
}
export const file = new URL('./melee-old.json', import.meta.url);
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === 'write') { const t = Date.now(), o = Object.fromEntries(fights().map(([n, f]) => [n, f()])); writeFileSync(file, `${JSON.stringify(o, null, 0).replaceAll('","', '",\n"')}\n`); console.log(Object.keys(o).length, 'fights', Date.now() - t, 'ms'); const how = {}; for (const v of Object.values(o)) { const k = v.split(' ').slice(1, -1).join(' '); how[k] = (how[k] || 0) + 1; } console.log(how); }
