// The test fights of the two ships (previews/westerlund/duel.js): every way to play against every other one, in some processes at once.
// Usage: node tools/duel_table.mjs [fights for each pair, 12] [first seed, 1] [--skill]
//   the table: share of wins of the Union ship in %, its plan in the row, the plan of The Congress in the column. --skill: the captain, who looks ahead, and three who only avoid the fight, against the six plans
import { fork } from 'node:child_process'; import { cpus } from 'node:os'; import { fileURLToPath } from 'node:url'; import { Duel, RESOLUTION, CASTING } from '../previews/westerlund/duel.js'; import { PLANS, COWARDS, captain } from '../previews/westerlund/duel-mind.js'; import { startOf, rocksOf } from '../previews/westerlund/duel-ships.js';
const P = Object.keys(PLANS), WHO = { ...PLANS, ...COWARDS, captain }, SIDES = ['nose', 'side', 'stern'], MOST = 25;
function play([a, z, seed]) {
  const b = new Duel([RESOLUTION(), CASTING()], { seed, at: startOf(seed), rocks: rocksOf(seed) }); while (!b.over && b.turns < MOST) b.turn([WHO[a](b, 0), WHO[z](b, 1)]); const H = b.log.filter((e) => e.kind === 'hit' && e.sec !== 'all'), sec = [0, 0, 0, 0, 0, 0]; for (const e of H) sec[e.k * 3 + SIDES.indexOf(e.sec)] += e.bite;
  return { a, z, won: b.over?.won ?? null, how: b.over?.how || 'no end', turns: b.turns, sec, near: H.filter((e) => e.what !== 'missile' && e.d <= 150).length, hits: H.filter((e) => e.what !== 'missile').length, folds: b.log.filter((e) => e.kind === 'fold').length };
}
if (process.send) process.on('message', (jobs) => { process.send(jobs.map(play)); });
else {
  const n = process.argv.slice(2).filter((a) => !a.startsWith('--')).map(Number), N = n[0] || 12, from = n[1] || 1, skill = process.argv.includes('--skill'), jobs = [], rest = ['captain', ...Object.keys(COWARDS)];
  for (let i = 0; i < N; i++) { if (skill) for (const c of rest) for (const p of P) jobs.push([c, p, from + jobs.length], [p, c, from + jobs.length + 1]); else for (const a of P) for (const z of P) jobs.push([a, z, from + jobs.length]); } // each fight has a start of its own
  const W = Math.min(8, cpus().length), res = (await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', (m) => { ok(m); c.kill(); }); c.send(jobs.filter((_j, i) => i % W === w)); })))).flat();
  const share = (l, k) => (l.length ? Math.round(100 * l.filter((r) => r.won === k).length / l.length) : 0), pad = (x) => String(x).padStart(9), pc = (a) => a.map((x) => Math.round(100 * x / (a.reduce((p, q) => p + q, 0) || 1))).join(' / ');
  if (skill) for (const c of rest) console.log(c.padEnd(9), 'wins as Resolution', pad(share(res.filter((r) => r.a === c), 0)), ' as Casting Vote', pad(share(res.filter((r) => r.z === c), 1)));
  else {
    console.log(`${res.length} fights. Wins of Resolution in %\n${' '.repeat(9)}${P.map(pad).join('')}${pad('all')}`); for (const a of P) console.log(a.padEnd(9) + P.map((z) => pad(share(res.filter((r) => r.a === a && r.z === z), 0))).join('') + pad(share(res.filter((r) => r.a === a), 0))); console.log(`Wins of Casting Vote\n${' '.repeat(9)}${P.map((z) => pad(share(res.filter((r) => r.z === z), 1))).join('')}${pad(share(res, 1))}`);
    const t = res.map((r) => r.turns).sort((x, y) => x - y), S = [0, 1, 2, 3, 4, 5].map((i) => res.reduce((x, r) => x + r.sec[i], 0)), ends = {}; for (const r of res) ends[r.how] = (ends[r.how] || 0) + 1;
    console.log(`turns: a quarter ends by ${t[t.length >> 2]}, half by ${t[t.length >> 1]}, three quarters by ${t[3 * t.length >> 2]} · with a winner ${Math.round(100 * res.filter((r) => r.won != null).length / res.length)} % · ends ${JSON.stringify(ends)}`); console.log(`hits on nose / side / stern in %: Resolution ${pc(S.slice(0, 3))}, Casting Vote ${pc(S.slice(3))} · within 150 km ${Math.round(100 * res.reduce((x, r) => x + r.near, 0) / res.reduce((x, r) => x + r.hits, 0))} % · folds in a fight ${(res.reduce((x, r) => x + r.folds, 0) / res.length).toFixed(1)}`);
  }
}
