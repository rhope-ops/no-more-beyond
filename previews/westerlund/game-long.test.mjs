// node --test previews/westerlund/game-long.test.mjs   20 seeds, 5 years each, with a player who trades, fights and gets lost. Each seed runs two times: in one piece, and with a save and a load in the middle
import test from 'node:test';
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const DAYS = 5 * 365, SEEDS = 20;
if (!isMainThread) {
  const { create, open } = await import('./game-systems.js'), { play } = await import('./game-bot.js');
  const dice = (g) => { let n = 0; return () => { const t = Math.sin(g.w.day * 12.9898 + ++n * 78.233 + g.w.seed) * 43758.5453; return t - Math.floor(t); }; };
  for (const seed of workerData) {
    const run = (split) => { let g = create({ seed }), n = {}; const last = {}, hear = (e) => { if (e.kind === 'ship.made') last[e.own] = e.day; }; g.hear = hear; for (let d = 365; d <= DAYS; d += 365) { const q = play(g, d, { r: dice(g) }); for (const k in q) n[k] = (n[k] || 0) + q[k]; if (split && d === 730) { g = open(g.save()); g.hear = hear; } } const { w } = g, S = Object.values(w.ships), alive = w.sys.war.fs.filter((f) => last[f] > DAYS - 365 || S.some((s) => s.own === f && s.state === 'fit')); return { text: g.save(), n, alive: alive.length, fly: S.filter((s) => s.state === 'fit' && s.own !== 'me').length, kg: g.balance(), day: w.day }; };
    const a = run(false), b = run(true); parentPort.postMessage({ seed, same: a.text === b.text, size: a.text.length, ...a, text: null });
  }
} else test(`${SEEDS} seeds run 5 years without a dead end`, async () => {
  const N = Math.min(4, availableParallelism()), all = []; await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: Array.from({ length: SEEDS }, (_, s) => s + 1).filter((s) => s % N === i) }); w.on('message', (m) => all.push(m)); w.on('error', no); w.on('exit', ok); })));
  assert.equal(all.length, SEEDS); for (const q of all) { const at = `seed ${q.seed}: ${JSON.stringify(q)}`; assert.ok(q.same, `not equal after a load, ${at}`); assert.ok(q.alive >= 3 && q.fly > 0, at); assert.equal(q.n.stuck, 0, at); assert.ok(q.n.trips > 20 && q.n.idle < 20, at); assert.ok(q.kg < 1e-9, at); assert.ok(q.size < 4e5, at); }
  const s = (k) => all.map((q) => q.n[k]).sort((a, b) => a - b), mid = (k) => s(k)[SEEDS >> 1]; console.log(`living factions ${Math.min(...all.map((q) => q.alive))} to ${Math.max(...all.map((q) => q.alive))}; trips ${mid('trips')}, fights ${mid('fights')}, rescues ${mid('pods')} (middle of ${SEEDS}); save up to ${Math.round(Math.max(...all.map((q) => q.size)) / 1024)} KB`);
});
