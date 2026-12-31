// Fleet count table runner for No More Beyond (Part C, Tables 1-7).
// Runs matchups in parallel across up to 4 worker threads and prints tables with fights N, win% +/- SE%,
// battle seconds, remaining hull %, and ships lost on each side.
// Usage: node previews/westerlund/fleet-count.mjs [--tables=1,2,3,4,5,6,7] [--scale=1] [--json]
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SHIPS } from './gun-list.js';
import { CLASSES, CARRIERS, FLEET_MIX } from './fleet-rules.js';
import { classOf, shipBlueprint, fight } from './fleet-fight.js';

const THIS_FILE = fileURLToPath(import.meta.url);
const BY_ID = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

// Typical warship per faction and class (0..6). null means the faction has no armed hull in that length band.
// Selection rationale:
// - Prefer mainline combat hulls with non-blind primary weapons (avoiding unarmed tenders/cargo craft and the
//   buried-muzzle spinal bug on exu-P-ship1/2/4; exu-P-ship3 is kept as Union's flagship Dreadnought because its
//   19 twin rails + 2 lasers make it the true mainline Dreadnought, while exu-P-role8 serves the Union BC slot).
// - Sovereigns match the Administrator's settled choices in docs/westerlund/ships.md.
export const ROSTER = {
  exu: {
    Fighter: 'exu-P-fighter1',
    Corvette: 'exu-P-role3',
    Frigate: null, // Union has no armed hull in 251-500 m; fleet slot uses exu-P-role3 at Frigate class
    Cruiser: 'exu-P-role5',
    Battlecruiser: null, // Union has no hull in 801-1300 m; fleet slot uses exu-P-role8 at Battlecruiser class
    Dreadnought: 'exu-P-ship3',
    Sovereign: 'exu-P-ship5',
    carrier: 'exu-P-role7',
    fighter: 'exu-P-fighter1',
  },
  jsn: {
    Fighter: 'jsn-P-fighter1',
    Corvette: 'jsn-P-ship1',
    Frigate: 'jsn-P-ship2',
    Cruiser: 'jsn-A-ship2',
    Battlecruiser: 'jsn-P-ship3',
    Dreadnought: 'jsn-B-ship3',
    Sovereign: 'jsn-A-ship4',
    carrier: 'jsn-R-role7',
    fighter: 'jsn-P-fighter1',
  },
  gfd: {
    Fighter: 'gfd-B-fighter1',
    Corvette: 'gfd-A-ship1',
    Frigate: 'gfd-R-role7',
    Cruiser: 'gfd-A-ship2',
    Battlecruiser: null, // only 801-1300 m hull is gfd-B-carrier1; non-carrier BC slots use Union fallback
    Dreadnought: 'gfd-A-ship3',
    Sovereign: 'gfd-A-ship4',
    carrier: 'gfd-B-carrier1',
    fighter: 'gfd-B-fighter1',
  },
  nmb: {
    Fighter: 'nmb-P-fighter1',
    Corvette: 'nmb-P-role2',
    Frigate: 'nmb-P-ship2',
    Cruiser: 'nmb-P-ship4',
    Battlecruiser: 'nmb-P-role8',
    Dreadnought: 'nmb-P-ship3',
    Sovereign: 'nmb-P-role10',
    carrier: null, // falls back to Union exu-P-role7
    fighter: 'nmb-P-fighter1',
  },
  spc: {
    Fighter: 'spc-P-fighter1',
    Corvette: 'spc-P-role2',
    Frigate: 'spc-P-carrier1',
    Cruiser: 'spc-P-role5',
    Battlecruiser: null,
    Dreadnought: 'spc-R-role8',
    Sovereign: 'spc-A-ship4',
    carrier: 'spc-R-role7',
    fighter: 'spc-P-fighter1',
  },
  mma: {
    Fighter: 'mma-P-fighter1',
    Corvette: 'mma-P-ship5',
    Frigate: 'mma-P-ship2',
    Cruiser: 'mma-P-role5',
    Battlecruiser: null, // only 801-1300 m hull is mma-P-carrier1; non-carrier BC slots use Union fallback
    Dreadnought: 'mma-P-ship3',
    Sovereign: 'mma-P-role10',
    carrier: 'mma-P-carrier1',
    fighter: 'mma-P-fighter1',
  },
  cng: {
    Fighter: 'cng-O-fighter1',
    Corvette: 'cng-O-craft2',
    Frigate: 'cng-A-ship1',
    Cruiser: 'cng-A-ship2',
    Battlecruiser: 'cng-O-ship5',
    Dreadnought: 'cng-A-ship3',
    Sovereign: 'cng-A-ship4',
    carrier: 'cng-O-carrier1',
    fighter: 'cng-O-fighter1',
  },
  uic: {
    Fighter: null, // no fighter1; falls back to exu-P-fighter1
    Corvette: 'uic-R-role1',
    Frigate: 'uic-A-ship2',
    Cruiser: 'uic-A-ship3',
    Battlecruiser: null,
    Dreadnought: 'uic-R-role10',
    Sovereign: null,
    carrier: null,
    fighter: 'exu-P-fighter1',
  },
  asi: {
    Fighter: 'asi-A-fighter1',
    Corvette: 'asi-A-ship1',
    Frigate: null,
    Cruiser: 'asi-A-ship2',
    Battlecruiser: 'asi-A-ship3',
    Dreadnought: 'asi-R-role8',
    Sovereign: 'asi-A-ship4',
    carrier: null,
    fighter: 'asi-A-fighter1',
  },
  xft: {
    Fighter: null,
    Corvette: 'xft-R-role1',
    Frigate: null,
    Cruiser: 'xft-R-role5',
    Battlecruiser: null,
    Dreadnought: 'xft-A-ship3',
    Sovereign: 'xft-A-ship4',
    carrier: null,
    fighter: 'exu-P-fighter1',
  },
};

// Union fallback hulls for slots where even Union has no hull in that exact length band:
// Frigate slot -> exu-P-role3 at Frigate class; Battlecruiser slot -> exu-P-role8 at Battlecruiser class;
// Carrier slot -> exu-P-role7 at Battlecruiser class (48 fighters, per Part B.13 & C.3).
const UNION_SLOT_FALLBACK = {
  Frigate: { id: 'exu-P-role3', clsOverride: 2 },
  Battlecruiser: { id: 'exu-P-role8', clsOverride: 4 },
  Carrier: { id: 'exu-P-role7', clsOverride: 4 },
};

const FIGHTER_BPS = Object.fromEntries(
  Object.entries(ROSTER).map(([f, r]) => [f, shipBlueprint(BY_ID[r.fighter || CARRIERS.fallbackFighter])]),
);
FIGHTER_BPS[CARRIERS.fallbackFighter] = shipBlueprint(BY_ID[CARRIERS.fallbackFighter]);

export function slotBlueprint(fleet, clsName, { isCarrier = false, noTorps = false } = {}) {
  const r = ROSTER[fleet];
  if (isCarrier) {
    if (r.carrier) {
      const hull = BY_ID[r.carrier];
      const lenCls = classOf(hull.len);
      return {
        bp: shipBlueprint(hull, { clsOverride: 4, noTorps }),
        sub: lenCls !== 4 ? `${r.carrier}[Battlecruiser]` : null,
      };
    }
    const fb = UNION_SLOT_FALLBACK.Carrier;
    return { bp: shipBlueprint(BY_ID[fb.id], { clsOverride: fb.clsOverride, noTorps }), sub: `${fb.id}[Battlecruiser]` };
  }
  const ownId = r[clsName];
  if (ownId) return { bp: shipBlueprint(BY_ID[ownId], { noTorps }), sub: null };
  if (UNION_SLOT_FALLBACK[clsName]) {
    const fb = UNION_SLOT_FALLBACK[clsName];
    return { bp: shipBlueprint(BY_ID[fb.id], { clsOverride: fb.clsOverride, noTorps }), sub: `${fb.id}[${clsName}]` };
  }
  const uId = ROSTER.exu[clsName];
  return { bp: shipBlueprint(BY_ID[uId], { noTorps }), sub: uId };
}

// Build a standard 24-ship fleet (Part C.3): 1 DN, 2 BC + 1 Carrier (3 BC total), 8 Cr, 12 Fr.
export function buildFleet(fleet, { fleets = 1, addSovereign = false, noTorps = false } = {}) {
  const list = [];
  const subs = new Set();
  const push = (n, clsName, isCarrier = false) => {
    const { bp, sub } = slotBlueprint(fleet, clsName, { isCarrier, noTorps });
    if (sub) subs.add(`${isCarrier ? 'Carrier' : clsName}->${sub}`);
    for (let i = 0; i < n; i++) list.push(bp);
  };
  for (let f = 0; f < fleets; f++) {
    push(FLEET_MIX.Dreadnought, 'Dreadnought');
    push(FLEET_MIX.Battlecruiser, 'Battlecruiser');
    push(FLEET_MIX.Carrier, 'Battlecruiser', true);
    push(FLEET_MIX.Cruiser, 'Cruiser');
    push(FLEET_MIX.Frigate, 'Frigate');
  }
  if (addSovereign) {
    const sovId = ROSTER[fleet].Sovereign;
    if (!sovId) throw new Error(`No Sovereign for ${fleet}`);
    list.push(shipBlueprint(BY_ID[sovId], { noTorps }));
  }
  return { list, subs: [...subs] };
}

// Resolve a serializable side spec into blueprint arrays (used inside worker threads).
function materializeSide(spec, noTorps) {
  if (spec.kind === 'fleet') return buildFleet(spec.fleet, { fleets: spec.fleets || 1, addSovereign: !!spec.addSovereign, noTorps }).list;
  if (spec.kind === 'ships') {
    const out = [];
    for (const item of spec.items) {
      const bp = item.clsOverride != null
        ? shipBlueprint(BY_ID[item.id], { clsOverride: item.clsOverride, noTorps })
        : shipBlueprint(BY_ID[item.id], { noTorps });
      for (let i = 0; i < (item.n || 1); i++) out.push(bp);
    }
    return out;
  }
  throw new Error(`unknown side spec: ${spec.kind}`);
}

export function runMatchup(job) {
  const { specA, specB, n, seedBase = 1, opts = {} } = job;
  const listA = materializeSide(specA, !!opts.noTorps);
  const listB = materializeSide(specB, !!opts.noTorps);
  let winScore = 0, winScoreSq = 0, draws = 0;
  let secSum = 0, hullA = 0, hullB = 0, lostA = 0, lostB = 0, fLostA = 0, fLostB = 0;
  let sovSoloSum = 0, sovSoloN = 0;
  const fOpts = { ...opts, fighterBps: FIGHTER_BPS };
  for (let i = 0; i < n; i++) {
    const r = fight(listA, listB, { ...fOpts, seed: seedBase + i });
    winScore += r.winScore;
    winScoreSq += r.winScore * r.winScore;
    if (r.winner === -1) draws++;
    secSum += r.seconds;
    hullA += r.sides[0].hullLeft;
    hullB += r.sides[1].hullLeft;
    lostA += r.sides[0].shipsLost;
    lostB += r.sides[1].shipsLost;
    fLostA += r.sides[0].fightersLost;
    fLostB += r.sides[1].fightersLost;
    if (r.sides[0].sovSoloSeconds != null) {
      sovSoloSum += r.sides[0].sovSoloSeconds;
      sovSoloN++;
    }
  }
  const win = winScore / n;
  const variance = n > 1 ? Math.max(0, (winScoreSq - n * win * win) / (n - 1)) : 0;
  const se = Math.sqrt(variance / n);
  return {
    id: job.id,
    table: job.table,
    label: job.label,
    n,
    win,
    se,
    draws,
    sec: secSum / n,
    hullA: hullA / n,
    hullB: hullB / n,
    lostA: lostA / n,
    lostB: lostB / n,
    fLostA: fLostA / n,
    fLostB: fLostB / n,
    sovSolo: sovSoloN > 0 ? sovSoloSum / sovSoloN : null,
    sovSoloN,
  };
}

if (!isMainThread && workerData?.__fleetCountWorker) {
  parentPort.on('message', (job) => {
    parentPort.postMessage(runMatchup(job));
  });
} else if (isMainThread && process.argv[1] && resolve(process.argv[1]) === resolve(THIS_FILE)) {
  const args = process.argv.slice(2);
  const flag = (name, def) => {
    const hit = args.find((a) => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : def;
  };
  const tablesArg = flag('tables', '1,2,3,4,5,6,7');
  const wanted = new Set(tablesArg.split(',').map((x) => Number(x.trim())));
  const scale = Math.max(0.1, Number(flag('scale', '1')));
  const asJson = args.includes('--json');
  const N = (base) => Math.max(4, Math.round(base * scale));

  const jobs = [];
  let jid = 0;
  const add = (table, label, specA, specB, n, opts = {}) => {
    jobs.push({ id: jid++, table, label, specA, specB, n: N(n), seedBase: 1000 + jid * 500, opts });
  };
  const ships = (...items) => ({ kind: 'ships', items });
  const fleetSpec = (fleet, fleets = 1, addSovereign = false) => ({ kind: 'fleet', fleet, fleets, addSovereign });
  const unitOf = (f, clsName) => {
    const own = ROSTER[f][clsName];
    if (own) return { id: own, n: 1 };
    const fb = UNION_SLOT_FALLBACK[clsName];
    return fb ? { id: fb.id, clsOverride: fb.clsOverride, n: 1 } : { id: ROSTER.exu[clsName], n: 1 };
  };

  // Table 1: 1v1 across all 7 classes (same faction mirror + key cross-faction pairs)
  if (wanted.has(1)) {
    const pairs = [
      ['exu', 'exu'], ['nmb', 'nmb'], ['jsn', 'jsn'],
      ['nmb', 'exu'], ['jsn', 'exu'], ['gfd', 'exu'], ['mma', 'exu'], ['cng', 'exu'], ['asi', 'exu'], ['spc', 'exu'], ['xft', 'exu'],
    ];
    for (const clsName of CLASSES) {
      for (const [a, b] of pairs) {
        if (!ROSTER[a][clsName] || !ROSTER[b][clsName]) continue;
        add(1, `${clsName}: ${ROSTER[a][clsName]} vs ${ROSTER[b][clsName]}`,
          ships({ id: ROSTER[a][clsName], n: 1 }),
          ships({ id: ROSTER[b][clsName], n: 1 }),
          60);
      }
    }
  }

  // Table 2: Steps of docs/westerlund/ships.md (goal: 40-60%)
  if (wanted.has(2)) {
    for (const f of ['exu', 'jsn', 'gfd', 'nmb', 'mma', 'cng']) {
      const fr = unitOf(f, 'Frigate'), cr = unitOf(f, 'Cruiser'), bc = unitOf(f, 'Battlecruiser'), dn = unitOf(f, 'Dreadnought');
      add(2, `${f}: 1 Cruiser vs 2 Frigates`, ships(cr), ships({ ...fr, n: 2 }), 100);
      add(2, `${f}: 1 Battlecruiser vs 3 Cruisers`, ships(bc), ships({ ...cr, n: 3 }), 100);
      add(2, `${f}: 1 Dreadnought vs 4 Battlecruisers`, ships(dn), ships({ ...bc, n: 4 }), 100);
    }
  }

  // Table 4: Each Sovereign alone vs 1, 2, 3, 4 Union fleets (goal: beats 1, mostly beats 2 badly hurt, dies to 3)
  if (wanted.has(4)) {
    for (const f of ['exu', 'jsn', 'gfd', 'nmb', 'spc', 'mma', 'cng', 'asi', 'xft']) {
      const sov = ROSTER[f].Sovereign;
      if (!sov) continue;
      for (const k of [1, 2, 3, 4]) {
        add(4, `${sov} (${f}) vs ${k} exu fleet${k > 1 ? 's' : ''}`, ships({ id: sov, n: 1 }), fleetSpec('exu', k), 40);
      }
    }
  }

  // Table 5: 3 fleets + Sovereign vs 3 fleets (same faction vs same faction, plus vs Union)
  if (wanted.has(5)) {
    for (const f of ['exu', 'jsn', 'gfd', 'nmb', 'spc', 'mma', 'cng', 'asi', 'xft']) {
      if (!ROSTER[f].Sovereign) continue;
      add(5, `3 ${f}+Sov vs 3 ${f}`, fleetSpec(f, 3, true), fleetSpec(f, 3, false), 20);
    }
  }

  // Table 6: Same fleets with/without fighters, with/without torpedoes, focus vs spread
  if (wanted.has(6)) {
    const basePairs = [
      ['exu vs exu (1v1 fleet)', 'exu', 'exu', 1],
      ['jsn vs exu (1v1 fleet)', 'jsn', 'exu', 1],
      ['gfd vs exu (1v1 fleet)', 'gfd', 'exu', 1],
      ['nmb vs exu (1v1 fleet)', 'nmb', 'exu', 1],
      ['exu+Sov vs exu (1v1 fleet)', 'exu', 'exu', 1, true],
    ];
    for (const [tag, a, b, k, sov = false] of basePairs) {
      const sA = fleetSpec(a, k, sov), sB = fleetSpec(b, k, false);
      add(6, `${tag} | base (focus, F+T)`, sA, sB, 40, {});
      add(6, `${tag} | no fighters`, sA, sB, 40, { noFighters: true });
      add(6, `${tag} | no torpedoes`, sA, sB, 40, { noTorps: true });
      add(6, `${tag} | A=focus vs B=spread`, sA, sB, 40, { fireMode: ['focus', 'spread'] });
      add(6, `${tag} | both spread`, sA, sB, 40, { fireMode: 'spread' });
    }
  }

  // Table 7: Sensitivity of Tables 2 and 4 to speed x0.5, x2, start 8 km, 25 km, and noMove
  if (wanted.has(7)) {
    const variants = [
      ['base (15km,1x)', {}],
      ['speed x0.5', { speedMult: 0.5 }],
      ['speed x2.0', { speedMult: 2.0 }],
      ['start 8km', { startDist: 8000 }],
      ['start 25km', { startDist: 25000 }],
      ['noMove', { noMove: true }],
    ];
    for (const [vName, vOpts] of variants) {
      // Representative Table 2 steps (jsn has real ships in all 4 classes; exu & nmb too)
      for (const f of ['jsn', 'nmb']) {
        const fr = unitOf(f, 'Frigate'), cr = unitOf(f, 'Cruiser'), bc = unitOf(f, 'Battlecruiser'), dn = unitOf(f, 'Dreadnought');
        add(7, `T2 ${f} 1Cr vs 2Fr | ${vName}`, ships(cr), ships({ ...fr, n: 2 }), 60, vOpts);
        add(7, `T2 ${f} 1BC vs 3Cr | ${vName}`, ships(bc), ships({ ...cr, n: 3 }), 60, vOpts);
        add(7, `T2 ${f} 1DN vs 4BC | ${vName}`, ships(dn), ships({ ...bc, n: 4 }), 60, vOpts);
      }
      // Representative Table 4 Sovereigns vs 2 Union fleets
      for (const f of ['exu', 'jsn', 'gfd', 'nmb']) {
        add(7, `T4 ${ROSTER[f].Sovereign} vs 2 exu | ${vName}`, ships({ id: ROSTER[f].Sovereign, n: 1 }), fleetSpec('exu', 2), 30, vOpts);
      }
    }
  }

  // Execute all jobs dynamically across up to 4 worker threads
  const t0 = Date.now();
  const nWorkers = Math.min(4, Math.max(1, cpus().length), Math.max(1, jobs.length));
  const results = new Array(jobs.length);
  let nextIdx = 0, done = 0;

  await new Promise((ok, fail) => {
    if (jobs.length === 0) { ok(); return; }
    const workers = [];
    const finish = (err) => {
      for (const w of workers) w.terminate();
      if (err) fail(err); else ok();
    };
    for (let i = 0; i < nWorkers; i++) {
      const w = new Worker(THIS_FILE, { workerData: { __fleetCountWorker: true } });
      workers.push(w);
      w.on('message', (res) => {
        results[res.id] = res;
        done++;
        if (nextIdx < jobs.length) w.postMessage(jobs[nextIdx++]);
        else if (done === jobs.length) finish();
      });
      w.on('error', finish);
      if (nextIdx < jobs.length) w.postMessage(jobs[nextIdx++]);
    }
  });

  const elapsed = (Date.now() - t0) / 1000;
  if (asJson) {
    console.log(JSON.stringify({ elapsed, nWorkers, results }, null, 2));
    process.exit(0);
  }

  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const f1 = (x) => x.toFixed(1);
  console.log(`Fleet count finished: ${jobs.length} matchups (${results.reduce((s, r) => s + r.n, 0)} fights) on ${nWorkers} workers in ${elapsed.toFixed(1)}s`);

  // Print Table 3 (fleet composition & Union substitutions) if requested
  if (wanted.has(3)) {
    console.log('\n=== TABLE 3: Standard 24-ship fleet compositions (1 DN, 2 BC, 1 Carrier, 8 Cr, 12 Fr + fighters) ===');
    for (const f of Object.keys(ROSTER)) {
      const { subs } = buildFleet(f);
      const carId = ROSTER[f].carrier || 'exu-P-role7';
      const fCnt = CARRIERS.counts[carId] || 0;
      console.log(`  ${f.padEnd(4)} carrier=${carId}(+${fCnt}f) subs=${subs.length ? subs.join(', ') : 'none'}`);
    }
  }

  for (const tNum of [1, 2, 4, 5, 6, 7]) {
    const rows = results.filter((r) => r.table === tNum);
    if (!rows.length) continue;
    console.log(`\n=== TABLE ${tNum} ===`);
    for (const r of rows) {
      const solo = r.sovSolo != null ? ` | sovSolo=${f1(r.sovSolo)}s(${r.sovSoloN}/${r.n})` : '';
      const drw = r.draws > 0 ? ` draws=${r.draws}` : '';
      console.log(`${r.label.padEnd(46)} | N=${String(r.n).padStart(3)} | win=${pct(r.win).padStart(6)} ±${pct(r.se).padStart(5)}${drw} | ${f1(r.sec).padStart(6)}s | hull=${pct(r.hullA).padStart(5)}/${pct(r.hullB).padStart(5)} | lost=${f1(r.lostA).padStart(4)}/${f1(r.lostB).padStart(4)}${solo}`);
    }
  }
}
