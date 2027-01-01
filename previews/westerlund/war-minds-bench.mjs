// Parallel 24-world x 3-year benchmark for Job 8:
// compares careful vs careless:{freighters, odds, xft} across target factions (exu, gfd, jsn).
// Run: node previews/westerlund/war-minds-bench.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { create } from './game-systems.js';
import { might } from './intel.js';
import { blowLoad } from './war-minds.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? Number(process.argv[i + 1]) || d : d; };
const YEARS = arg('years', 3);
const DAYS = YEARS * 365;
const WORLDS = arg('worlds', 24);
const WORKERS = arg('workers', 4);
const TARGETS = ['exu', 'gfd', 'jsn'];
const MODES = ['careful', 'freighters', 'odds', 'xft'];

function runOne(seed, mode) {
  const careless = mode === 'careful' ? {} : Object.fromEntries(TARGETS.map((f) => [f, mode]));
  const g = create({ seed, options: { careless } });
  const w = g.w;
  const war = w.sys.war;
  const tr = w.sys.trade;
  let foodLost = 0;
  let xftBlows = 0;
  const prevHear = g.hear;
  g.hear = (e) => {
    if (prevHear) prevHear(e);
    if (e.kind === 'ship.lost' && TARGETS.includes(e.own) && w.ships[e.ship]?.tags?.includes('role:food')) foodLost++;
    if (e.kind === 'xeno.strike' && TARGETS.includes(w.places[e.place]?.own)) xftBlows++;
  };
  for (let d = 0; d < DAYS; d++) {
    g.days(1);
    if (w.fight) g.end({ won: null });
  }
  const places = TARGETS.reduce((s, f) => s + Object.values(w.places).filter((p) => p.own === f && p.kind !== 'gate').length, 0) / TARGETS.length;
  const strength = TARGETS.reduce((s, f) => s + Object.values(w.ships).filter((sh) => sh.own === f && sh.state !== 'wreck').reduce((a, sh) => a + (sh.hull && sh.hull !== 'yard:small' ? might(f, sh) : 0), 0), 0) / TARGETS.length;
  const ships = TARGETS.reduce((s, f) => s + Object.values(w.ships).filter((sh) => sh.own === f && sh.state !== 'wreck').length, 0) / TARGETS.length;
  const blow = TARGETS.reduce((s, f) => s + blowLoad(war, w.day, f), 0) / TARGETS.length;
  const dead = Object.keys(war.ended || {}).length;
  const flips = tr.food?.stats?.flipped || 0;
  return { seed, mode, places, strength, ships, foodLost: foodLost / TARGETS.length, xftBlows: xftBlows / TARGETS.length, blow, dead, flips, bal: g.balance() };
}

if (!isMainThread) {
  const out = [];
  for (const job of workerData) {
    const r = runOne(job.seed, job.mode);
    out.push(r);
    parentPort.postMessage({ progress: 1, r });
  }
  parentPort.postMessage({ done: true, out });
} else {
  const jobs = [];
  for (let s = 1; s <= WORLDS; s++) for (const mode of MODES) jobs.push({ seed: s, mode });
  const nWorkers = Math.max(1, Math.min(WORKERS, cpus().length));
  const buckets = Array.from({ length: nWorkers }, () => []);
  jobs.forEach((j, i) => buckets[i % nWorkers].push(j));
  const t0 = performance.now();
  const me = fileURLToPath(import.meta.url);
  let finished = 0;
  Promise.all(buckets.map((b) => new Promise((res, rej) => {
    const w = new Worker(me, { workerData: b });
    w.on('message', (m) => {
      if (m.progress) {
        finished++;
        if (finished % 8 === 0 || finished === jobs.length) {
          process.stderr.write(`[bench] ${finished}/${jobs.length} (${((performance.now() - t0) / 1000).toFixed(1)}s)\n`);
        }
      } else if (m.done) res(m.out);
    });
    w.on('error', rej);
    w.on('exit', (c) => { if (c !== 0) rej(new Error(`worker exit ${c}`)); });
  }))).then((chunks) => {
    const rows = chunks.flat();
    const stat = (arr) => {
      const m = arr.reduce((a, b) => a + b, 0) / arr.length;
      const v = arr.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, arr.length - 1);
      return { mean: m, se: Math.sqrt(v / arr.length) };
    };
    const by = Object.fromEntries(MODES.map((m) => [m, rows.filter((r) => r.mode === m)]));
    const baseP = stat(by.careful.map((r) => r.places)).mean;
    const baseS = stat(by.careful.map((r) => r.strength)).mean;
    console.log(`# ${WORLDS} worlds x ${YEARS} years (${TARGETS.join(', ')}), ${((performance.now() - t0) / 1000).toFixed(1)}s`);
    for (const m of MODES) {
      const L = by[m];
      const p = stat(L.map((r) => r.places));
      const s = stat(L.map((r) => r.strength));
      const fl = stat(L.map((r) => r.foodLost));
      const xb = stat(L.map((r) => r.xftBlows));
      const bl = stat(L.map((r) => r.blow));
      const deadWars = L.filter((r) => r.dead > 0).length;
      const dp = ((p.mean - baseP) / baseP * 100).toFixed(1);
      const ds = ((s.mean - baseS) / baseS * 100).toFixed(1);
      console.log(`${m.padEnd(11)} places ${p.mean.toFixed(2)} ± ${p.se.toFixed(2)} (${m === 'careful' ? 'base' : dp + '%'}) | str ${s.mean.toFixed(2)} ± ${s.se.toFixed(2)} (${m === 'careful' ? 'base' : ds + '%'}) | foodLost ${fl.mean.toFixed(2)} | xftBlows ${xb.mean.toFixed(2)} | blow ${bl.mean.toFixed(2)} | deadWars ${deadWars}/${WORLDS}`);
    }
    const maxBal = Math.max(...rows.map((r) => r.bal));
    console.log(`maxBalanceError=${maxBal.toExponential(2)}`);
  }).catch((e) => { console.error(e); process.exit(1); });
}
