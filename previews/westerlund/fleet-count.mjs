// Fleet count table runner for No More Beyond.
// Supports --rules=2 (default, Part E Tables 1-9 with standard & drawn ships, plans, ambush, crews, turret damage)
// and --rules=1 (first count Tables 1-7 for Proof 3 backward compatibility).
// Usage: node previews/westerlund/fleet-count.mjs [--rules=2|1] [--tables=1,2,3,4,5,6,7,8,9] [--scale=1] [--json]
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SHIPS } from './gun-list.js';
import {
  CLASSES, CARRIERS, FLEET_MIX, POINTS, RULES_1, RULES_2, STANDARD_SHIP_SPECS, PLANS,
} from './fleet-rules.js';
import { classOf, dirBit, hasFreeBit, standardShipData, shipBlueprint, fight } from './fleet-fight.js';

const THIS_FILE = fileURLToPath(import.meta.url);
const BY_ID = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

// Typical warship per faction and class (0..6). null means no non-carrier armed hull in that length band.
export const ROSTER = {
  exu: {
    Fighter: 'exu-P-fighter1',
    Corvette: 'exu-P-role3',
    Frigate: null,
    Cruiser: 'exu-P-role5',
    Battlecruiser: null,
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
    Battlecruiser: null,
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
    carrier: null,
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
    Battlecruiser: null,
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
    Fighter: null,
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

const UNION_SLOT_FALLBACK = {
  Frigate: { id: 'exu-P-role3', clsOverride: 2 },
  Battlecruiser: { id: 'exu-P-role8', clsOverride: 4 },
  Carrier: { id: 'exu-P-role7', clsOverride: 4 },
};

// Candidate plans for Part D minimax screening (covers every Part D tactic: charge, hold, kite, hitAndRun, echelon/line, salvo/immediate, largest/smallest)
export const DUEL_PLANS = ['charge', 'hold', 'kite', 'hitAndRun'];
export const FLEET_PLANS = ['chargeBig', 'chargeSmall', 'holdEchSalvoB', 'holdImmSmall', 'kiteBig', 'hitRunBig'];

// Eight distinct 70-point mixes for Part E Table 8 (Fr 1, Cr 2, BC/Car 6, DN 24)
export const POINT_MIXES = [
  { name: 'Balanced(1DN,2BC,1C,8Cr,12Fr)',  dn: 1, bc: 2, car: 1, cr: 8,  fr: 12 },
  { name: 'DoubleDN(2DN,1C,4Cr,8Fr)',       dn: 2, bc: 0, car: 1, cr: 4,  fr: 8 },
  { name: 'BCHeavy(1DN,5BC,1C,5Cr)',        dn: 1, bc: 5, car: 1, cr: 5,  fr: 0 },
  { name: 'AllBC(9BC,2C,2Cr)',              dn: 0, bc: 9, car: 2, cr: 2,  fr: 0 },
  { name: 'CruiserSwarm(1C,32Cr)',          dn: 0, bc: 0, car: 1, cr: 32, fr: 0 },
  { name: 'FrigateSwarm(1C,64Fr)',          dn: 0, bc: 0, car: 1, cr: 0,  fr: 64 },
  { name: 'CarrierWing(1DN,5C,8Cr)',        dn: 1, bc: 0, car: 5, cr: 8,  fr: 0 },
  { name: 'MidLine(3BC,1C,15Cr,16Fr)',      dn: 0, bc: 3, car: 1, cr: 15, fr: 16 },
];

const STD_CACHE = Object.fromEntries(
  Object.keys(STANDARD_SHIP_SPECS).map((k) => [k, standardShipData(k)]),
);

function getRules(name) {
  return name === 'RULES_2' ? RULES_2 : RULES_1;
}

const FIGHTER_BPS_CACHE = new Map();
function getFighterBps(rules) {
  if (FIGHTER_BPS_CACHE.has(rules.name)) return FIGHTER_BPS_CACHE.get(rules.name);
  const map = Object.fromEntries(
    Object.entries(ROSTER).map(([f, r]) => [f, shipBlueprint(BY_ID[r.fighter || CARRIERS.fallbackFighter], { rules })]),
  );
  map[CARRIERS.fallbackFighter] = shipBlueprint(BY_ID[CARRIERS.fallbackFighter], { rules });
  map.std = shipBlueprint(STD_CACHE.Fighter, { rules });
  FIGHTER_BPS_CACHE.set(rules.name, map);
  return map;
}

export function slotBlueprint(fleet, clsName, { isCarrier = false, noTorps = false, rules = RULES_1 } = {}) {
  if (fleet === 'std') {
    const key = isCarrier ? 'Carrier' : clsName;
    return { bp: shipBlueprint(STD_CACHE[key], { noTorps, rules }), sub: null };
  }
  const r = ROSTER[fleet];
  if (isCarrier) {
    if (r.carrier) {
      const hull = BY_ID[r.carrier];
      const lenCls = classOf(hull.len, rules);
      return {
        bp: shipBlueprint(hull, { clsOverride: 4, noTorps, rules }),
        sub: lenCls !== 4 ? `${r.carrier}[Battlecruiser]` : null,
      };
    }
    const fb = UNION_SLOT_FALLBACK.Carrier;
    return { bp: shipBlueprint(BY_ID[fb.id], { clsOverride: fb.clsOverride, noTorps, rules }), sub: `${fb.id}[Battlecruiser]` };
  }
  const ownId = r[clsName];
  if (ownId) return { bp: shipBlueprint(BY_ID[ownId], { noTorps, rules }), sub: null };
  if (UNION_SLOT_FALLBACK[clsName]) {
    const fb = UNION_SLOT_FALLBACK[clsName];
    return { bp: shipBlueprint(BY_ID[fb.id], { clsOverride: fb.clsOverride, noTorps, rules }), sub: `${fb.id}[${clsName}]` };
  }
  const uId = ROSTER.exu[clsName];
  return { bp: shipBlueprint(BY_ID[uId], { noTorps, rules }), sub: uId };
}

export function buildFleet(fleet, { fleets = 1, addSovereign = false, noTorps = false, rules = RULES_1 } = {}) {
  const list = [];
  const subs = new Set();
  const push = (n, clsName, isCarrier = false) => {
    const { bp, sub } = slotBlueprint(fleet, clsName, { isCarrier, noTorps, rules });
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
    if (fleet === 'std') {
      list.push(shipBlueprint(STD_CACHE.Sovereign, { noTorps, rules }));
    } else {
      const sovId = ROSTER[fleet].Sovereign;
      if (!sovId) throw new Error(`No Sovereign for ${fleet}`);
      list.push(shipBlueprint(BY_ID[sovId], { noTorps, rules }));
    }
  }
  return { list, subs: [...subs] };
}

export function buildMix(fleet, mix, { noTorps = false, rules = RULES_2 } = {}) {
  const list = [];
  const push = (n, clsName, isCarrier = false) => {
    if (!n) return;
    const { bp } = slotBlueprint(fleet, clsName, { isCarrier, noTorps, rules });
    for (let i = 0; i < n; i++) list.push(bp);
  };
  push(mix.dn, 'Dreadnought');
  push(mix.bc, 'Battlecruiser');
  push(mix.car, 'Battlecruiser', true);
  push(mix.cr, 'Cruiser');
  push(mix.fr, 'Frigate');
  return list;
}

function materializeSide(spec, noTorps, rules) {
  if (spec.kind === 'fleet') return buildFleet(spec.fleet, { fleets: spec.fleets || 1, addSovereign: !!spec.addSovereign, noTorps, rules }).list;
  if (spec.kind === 'mix') return buildMix(spec.fleet, spec.mix, { noTorps, rules });
  if (spec.kind === 'std') {
    const out = [];
    for (const item of spec.items) {
      const raw = item.torpsOverride != null ? standardShipData(item.cls, { torpsOverride: item.torpsOverride }) : STD_CACHE[item.cls];
      const bp = shipBlueprint(raw, { noTorps, rules, fightersOverride: item.fightersOverride ?? null });
      for (let i = 0; i < (item.n || 1); i++) out.push(bp);
    }
    return out;
  }
  if (spec.kind === 'ships') {
    const out = [];
    for (const item of spec.items) {
      let raw = BY_ID[item.id];
      if (item.torpsOverride != null) raw = { ...raw, cells: item.torpsOverride * rules.TORPEDO.cellsPerTorp };
      const bp = shipBlueprint(raw, {
        clsOverride: item.clsOverride ?? null,
        fightersOverride: item.fightersOverride ?? null,
        noTorps,
        rules,
      });
      for (let i = 0; i < (item.n || 1); i++) out.push(bp);
    }
    return out;
  }
  throw new Error(`unknown side spec: ${spec.kind}`);
}

// Run fixed-plan or Part D minimax best-plan matchup.
export function runMatchup(job) {
  const { specA, specB, n, seedBase = 1, opts = {}, plansA = null, plansB = null, screenN = 4, refineN = 0 } = job;
  const rules = getRules(opts.rulesName || 'RULES_1');
  const listA = materializeSide(specA, !!opts.noTorps, rules);
  const listB = materializeSide(specB, !!opts.noTorps, rules);
  const fighterBps = getFighterBps(rules);
  const baseOpts = { ...opts, rules, fighterBps };

  let chosenPlan = opts.plan || 'hold';
  if (plansA && plansB && plansA.length > 0 && plansB.length > 0) {
    if (plansA.length === 1 && plansB.length === 1) {
      chosenPlan = [plansA[0], plansB[0]];
    } else {
      const m = plansA.length, k = plansB.length;
      const sum = Array.from({ length: m }, () => new Float64Array(k));
      const cnt = Array.from({ length: m }, () => new Int32Array(k));
      let sSeed = seedBase + 50000;
      const evalPair = (i, j, extra) => {
        for (let q = 0; q < extra; q++) {
          sum[i][j] += fight(listA, listB, { ...baseOpts, plan: [plansA[i], plansB[j]], seed: sSeed++ }).winScore;
          cnt[i][j]++;
        }
      };
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < k; j++) evalPair(i, j, screenN);
      }
      const rankRows = (rows, cols) => rows.map((i) => {
        let mn = 2, sm = 0;
        for (const j of cols) { const v = sum[i][j] / cnt[i][j]; if (v < mn) mn = v; sm += v; }
        return { idx: i, mn, avg: sm / cols.length };
      }).sort((a, b) => (Math.abs(b.mn - a.mn) > 1e-9 ? b.mn - a.mn : b.avg - a.avg));
      const rankCols = (rows, cols) => cols.map((j) => {
        let mx = -1, sm = 0;
        for (const i of rows) { const v = sum[i][j] / cnt[i][j]; if (v > mx) mx = v; sm += v; }
        return { idx: j, mx, avg: sm / rows.length };
      }).sort((a, b) => (Math.abs(a.mx - b.mx) > 1e-9 ? a.mx - b.mx : a.avg - b.avg));

      const allRows = Array.from({ length: m }, (_, i) => i);
      const allCols = Array.from({ length: k }, (_, j) => j);
      let candA = rankRows(allRows, allCols);
      let candB = rankCols(allRows, allCols);

      if (refineN > screenN) {
        const topA = candA.slice(0, Math.min(2, m)).map((r) => r.idx);
        const topB = candB.slice(0, Math.min(2, k)).map((c) => c.idx);
        for (const i of topA) {
          for (const j of topB) evalPair(i, j, refineN - cnt[i][j]);
        }
        candA = rankRows(topA, topB);
        candB = rankCols(topA, topB);
      }
      chosenPlan = [plansA[candA[0].idx], plansB[candB[0].idx]];
    }
  }

  let winScore = 0, winScoreSq = 0, draws = 0;
  let secSum = 0, hullA = 0, hullB = 0, lostA = 0, lostB = 0, fLostA = 0, fLostB = 0;
  let sovSoloSum = 0, sovSoloN = 0;
  const finalOpts = { ...baseOpts, plan: chosenPlan };
  for (let i = 0; i < n; i++) {
    const r = fight(listA, listB, { ...finalOpts, seed: seedBase + i });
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
  const pNames = Array.isArray(chosenPlan) ? chosenPlan : [chosenPlan, chosenPlan];
  return {
    id: job.id,
    table: job.table,
    label: job.label,
    extra: job.extra || null,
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
    planA: typeof pNames[0] === 'string' ? pNames[0] : pNames[0].name,
    planB: typeof pNames[1] === 'string' ? pNames[1] : pNames[1].name,
  };
}

// Helper: count working barrels & PD mounts on a drawn ship vs standard ship of its class (Part E Table 9)
export function gunDeltaVsStandard(shipId, clsName) {
  const bp = shipBlueprint(BY_ID[shipId], { rules: RULES_2 });
  const stdBp = shipBlueprint(STD_CACHE[clsName], { rules: RULES_2 });
  const countBarrels = (b) => b.weapons.filter((w) => w.role === 'turret' && w.freeAny).reduce((s, w) => s + w.barrels, 0);
  const countSpinal = (b) => b.weapons.filter((w) => w.role === 'spinal' && hasFreeBit(w.free, dirBit(w.d[0], 0, w.d[2]))).reduce((s, w) => s + w.barrels, 0);
  const countPd = (b) => b.pds.filter((p) => p.freeAny).length;
  const bHave = countBarrels(bp), bStd = countBarrels(stdBp);
  const pHave = countPd(bp), pStd = countPd(stdBp);
  const sHave = countSpinal(bp), sStd = countSpinal(stdBp);
  return {
    barrels: bHave, stdBarrels: bStd, dBarrels: bHave - bStd,
    pd: pHave, stdPd: pStd, dPd: pHave - pStd,
    spinals: sHave, stdSpinals: sStd,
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
  const rulesMode = Number(flag('rules', '2'));
  const rulesName = rulesMode === 1 ? 'RULES_1' : 'RULES_2';
  const tablesArg = flag('tables', rulesMode === 1 ? '1,2,3,4,5,6,7' : '1,2,3,4,5,6,7,8,9');
  const wanted = new Set(tablesArg.split(',').map((x) => Number(x.trim())));
  const scale = Math.max(0.1, Number(flag('scale', '1')));
  const asJson = args.includes('--json');
  const N = (base) => Math.max(4, Math.round(base * scale));

  const jobs = [];
  let jid = 0;
  const add = (table, label, specA, specB, n, opts = {}, extra = null, plans = null) => {
    const job = {
      id: jid++,
      table,
      label,
      specA,
      specB,
      n: N(n),
      seedBase: 1000 + jid * 500,
      opts: { rulesName, ...opts },
      extra,
    };
    if (plans) {
      job.plansA = plans.A;
      job.plansB = plans.B;
      job.screenN = Math.max(1, Math.round((plans.screenN || 4) * scale));
      job.refineN = plans.refineN ? Math.max(job.screenN, Math.round(plans.refineN * scale)) : 0;
    }
    jobs.push(job);
  };
  const ships = (...items) => ({ kind: 'ships', items });
  const std = (...items) => ({ kind: 'std', items });
  const fleetSpec = (fleet, fleets = 1, addSovereign = false) => ({ kind: 'fleet', fleet, fleets, addSovereign });
  const mixSpec = (fleet, mix) => ({ kind: 'mix', fleet, mix });
  const unitOf = (f, clsName) => {
    const own = ROSTER[f][clsName];
    if (own) return { id: own, n: 1 };
    const fb = UNION_SLOT_FALLBACK[clsName];
    return fb ? { id: fb.id, clsOverride: fb.clsOverride, n: 1 } : { id: ROSTER.exu[clsName], n: 1 };
  };

  if (rulesMode === 1) {
    // === Original Count 1 tables (preserved verbatim for --rules=1) ===
    if (wanted.has(1)) {
      const pairs = [
        ['exu', 'exu'], ['nmb', 'nmb'], ['jsn', 'jsn'],
        ['nmb', 'exu'], ['jsn', 'exu'], ['gfd', 'exu'], ['mma', 'exu'], ['cng', 'exu'], ['asi', 'exu'], ['spc', 'exu'], ['xft', 'exu'],
      ];
      for (const clsName of CLASSES) {
        for (const [a, b] of pairs) {
          if (!ROSTER[a][clsName] || !ROSTER[b][clsName]) continue;
          add(1, `${clsName}: ${ROSTER[a][clsName]} vs ${ROSTER[b][clsName]}`,
            ships({ id: ROSTER[a][clsName], n: 1 }), ships({ id: ROSTER[b][clsName], n: 1 }), 60);
        }
      }
    }
    if (wanted.has(2)) {
      for (const f of ['exu', 'jsn', 'gfd', 'nmb', 'mma', 'cng']) {
        const fr = unitOf(f, 'Frigate'), cr = unitOf(f, 'Cruiser'), bc = unitOf(f, 'Battlecruiser'), dn = unitOf(f, 'Dreadnought');
        add(2, `${f}: 1 Cruiser vs 2 Frigates`, ships(cr), ships({ ...fr, n: 2 }), 100);
        add(2, `${f}: 1 Battlecruiser vs 3 Cruisers`, ships(bc), ships({ ...cr, n: 3 }), 100);
        add(2, `${f}: 1 Dreadnought vs 4 Battlecruisers`, ships(dn), ships({ ...bc, n: 4 }), 100);
      }
    }
    if (wanted.has(4)) {
      for (const f of ['exu', 'jsn', 'gfd', 'nmb', 'spc', 'mma', 'cng', 'asi', 'xft']) {
        const sov = ROSTER[f].Sovereign;
        if (!sov) continue;
        for (const k of [1, 2, 3, 4]) add(4, `${sov} (${f}) vs ${k} exu fleet${k > 1 ? 's' : ''}`, ships({ id: sov, n: 1 }), fleetSpec('exu', k), 40);
      }
    }
    if (wanted.has(5)) {
      for (const f of ['exu', 'jsn', 'gfd', 'nmb', 'spc', 'mma', 'cng', 'asi', 'xft']) {
        if (!ROSTER[f].Sovereign) continue;
        add(5, `3 ${f}+Sov vs 3 ${f}`, fleetSpec(f, 3, true), fleetSpec(f, 3, false), 20);
      }
    }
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
    if (wanted.has(7)) {
      const variants = [
        ['base (15km,1x)', {}], ['speed x0.5', { speedMult: 0.5 }], ['speed x2.0', { speedMult: 2.0 }],
        ['start 8km', { startDist: 8000 }], ['start 25km', { startDist: 25000 }], ['noMove', { noMove: true }],
      ];
      for (const [vName, vOpts] of variants) {
        for (const f of ['jsn', 'nmb']) {
          const fr = unitOf(f, 'Frigate'), cr = unitOf(f, 'Cruiser'), bc = unitOf(f, 'Battlecruiser'), dn = unitOf(f, 'Dreadnought');
          add(7, `T2 ${f} 1Cr vs 2Fr | ${vName}`, ships(cr), ships({ ...fr, n: 2 }), 60, vOpts);
          add(7, `T2 ${f} 1BC vs 3Cr | ${vName}`, ships(bc), ships({ ...cr, n: 3 }), 60, vOpts);
          add(7, `T2 ${f} 1DN vs 4BC | ${vName}`, ships(dn), ships({ ...bc, n: 4 }), 60, vOpts);
        }
        for (const f of ['exu', 'jsn', 'gfd', 'nmb']) {
          add(7, `T4 ${ROSTER[f].Sovereign} vs 2 exu | ${vName}`, ships({ id: ROSTER[f].Sovereign, n: 1 }), fleetSpec('exu', 2), 30, vOpts);
        }
      }
    }
  } else {
    // === Count 2 (RULES_2) Part E Tables 1-9: Standard ships first, then drawn ships ===
    const duelSearch = { A: DUEL_PLANS, B: DUEL_PLANS, screenN: 4 };
    const duelSearchFast = { A: DUEL_PLANS, B: DUEL_PLANS, screenN: 2, refineN: 4 };
    const sovSearchFast = { A: FLEET_PLANS, B: FLEET_PLANS, screenN: 1, refineN: 3 };
    const fleetSearch = { A: FLEET_PLANS, B: FLEET_PLANS, screenN: 1, refineN: 3 };

    // Table 1: Steps with +-1 ship (standard first, then drawn exu, jsn, gfd, nmb)
    if (wanted.has(1)) {
      for (const nFr of [1, 2, 3]) add(1, `std: 1 Cr vs ${nFr} Fr`, std({ cls: 'Cruiser', n: 1 }), std({ cls: 'Frigate', n: nFr }), 60, {}, null, duelSearch);
      for (const nCr of [2, 3, 4]) add(1, `std: 1 BC vs ${nCr} Cr`, std({ cls: 'Battlecruiser', n: 1 }), std({ cls: 'Cruiser', n: nCr }), 60, {}, null, duelSearch);
      for (const nBc of [3, 4, 5]) add(1, `std: 1 DN vs ${nBc} BC`, std({ cls: 'Dreadnought', n: 1 }), std({ cls: 'Battlecruiser', n: nBc }), 60, {}, null, duelSearch);
      for (const f of ['exu', 'jsn', 'gfd', 'nmb']) {
        const fr = unitOf(f, 'Frigate'), cr = unitOf(f, 'Cruiser'), bc = unitOf(f, 'Battlecruiser'), dn = unitOf(f, 'Dreadnought');
        for (const nFr of [1, 2, 3]) add(1, `${f}: 1 Cr vs ${nFr} Fr`, ships(cr), ships({ ...fr, n: nFr }), 40, {}, null, duelSearch);
        for (const nCr of [2, 3, 4]) add(1, `${f}: 1 BC vs ${nCr} Cr`, ships(bc), ships({ ...cr, n: nCr }), 40, {}, null, duelSearch);
        for (const nBc of [3, 4, 5]) add(1, `${f}: 1 DN vs ${nBc} BC`, ships(dn), ships({ ...bc, n: nBc }), 40, {}, null, duelSearch);
      }
    }

    // Table 2: Lone Sovereign vs 1, 2, 3 fleets, crews 5, 7, 10; plus without fighters
    if (wanted.has(2)) {
      for (const noFighters of [false, true]) {
        const tag = noFighters ? 'noF' : 'F';
        for (const crew of [5, 7, 10]) {
          for (const k of [1, 2, 3]) {
            add(2, `std Sov vs ${k} std (${tag}, c${crew})`, std({ cls: 'Sovereign', n: 1 }), fleetSpec('std', k), 16, { crew, noFighters }, null, sovSearchFast);
          }
        }
      }
      for (const f of ['exu', 'nmb']) {
        const sov = ROSTER[f].Sovereign;
        for (const crew of [5, 7, 10]) {
          for (const k of [1, 2, 3]) {
            add(2, `${sov} vs ${k} exu (F, c${crew})`, ships({ id: sov, n: 1 }), fleetSpec('exu', k), 12, { crew }, null, sovSearchFast);
          }
        }
        for (const k of [1, 2, 3]) {
          add(2, `${sov} vs ${k} exu (noF, c5)`, ships({ id: sov, n: 1 }), fleetSpec('exu', k), 12, { crew: 5, noFighters: true }, null, sovSearchFast);
        }
      }
      for (const f of ['jsn', 'gfd']) {
        const sov = ROSTER[f].Sovereign;
        for (const k of [1, 2, 3]) {
          add(2, `${sov} vs ${k} exu (F, c5)`, ships({ id: sov, n: 1 }), fleetSpec('exu', k), 12, { crew: 5 }, null, sovSearchFast);
        }
      }
    }

    // Table 3: 3 fleets + Sovereign vs 3, 4, 5 fleets (standard first, then drawn)
    if (wanted.has(3)) {
      for (const k of [3, 4, 5]) add(3, `3 std+Sov vs ${k} std`, fleetSpec('std', 3, true), fleetSpec('std', k, false), 12, {}, null, fleetSearch);
      for (const f of ['exu', 'jsn', 'nmb']) {
        for (const k of [3, 4, 5]) add(3, `3 ${f}+Sov vs ${k} ${f}`, fleetSpec(f, 3, true), fleetSpec(f, k, false), 10, {}, null, fleetSearch);
      }
    }

    // Table 4: Hit-and-run & kite vs lone Sovereign (with/without carrier fighters + what stops it: fighters/reach/speed/torpedoes)
    if (wanted.has(4)) {
      const sovSolo = std({ cls: 'Sovereign', n: 1 });
      const sovWithCar = std({ cls: 'Sovereign', n: 1 }, { cls: 'Carrier', n: 1 });
      const fl1 = fleetSpec('std', 1);
      for (const mv of ['hitAndRun', 'kite']) {
        add(4, `std 1f(${mv}) vs lone Sov (F)`, fl1, sovSolo, 24, { plan: [mv, 'charge'] });
        add(4, `std 1f(${mv}) vs lone Sov (noF)`, fl1, sovSolo, 24, { plan: [mv, 'charge'], noFighters: true });
        add(4, `std 1f(${mv}) vs Sov+Car (F)`, fl1, sovWithCar, 24, { plan: [mv, 'charge'] });
        add(4, `std 1f(${mv}) vs Sov+Car (noF)`, fl1, sovWithCar, 24, { plan: [mv, 'charge'], noFighters: true });
      }
      add(4, 'diag: std 1f(hitAndRun) vs lone Sov (noTorps)', fl1, sovSolo, 24, { plan: ['hitAndRun', 'charge'], noTorps: true });
      add(4, 'diag: std 1f(hitAndRun) vs lone Sov (noMove)', fl1, sovSolo, 24, { plan: ['hitAndRun', 'charge'], noMove: true });
      add(4, 'diag: std 1f(hitAndRun) vs Sov+Car (noTorps)', fl1, sovWithCar, 24, { plan: ['hitAndRun', 'charge'], noTorps: true });
      add(4, 'diag: std 1f(hitAndRun) vs Sov(hold)', fl1, sovSolo, 24, { plan: ['hitAndRun', 'hold'] });
      const exuSov = ships({ id: 'exu-P-ship5', n: 1 });
      const exuSovCar = ships({ id: 'exu-P-ship5', n: 1 }, { id: 'exu-P-role7', clsOverride: 4, n: 1 });
      for (const mv of ['hitAndRun', 'kite']) {
        add(4, `exu 1f(${mv}) vs lone Sov (F)`, fleetSpec('exu', 1), exuSov, 20, { plan: [mv, 'charge'] });
        add(4, `exu 1f(${mv}) vs lone Sov (noF)`, fleetSpec('exu', 1), exuSov, 20, { plan: [mv, 'charge'], noFighters: true });
        add(4, `exu 1f(${mv}) vs Sov+Car (F)`, fleetSpec('exu', 1), exuSovCar, 20, { plan: [mv, 'charge'] });
      }
    }

    // Table 5: Focus vs spread in 1vMany and fleet vs fleet (standard & drawn, with Part D plan search)
    if (wanted.has(5)) {
      const pairs5 = [
        ['std 1Cr vs 2Fr', std({ cls: 'Cruiser', n: 1 }), std({ cls: 'Frigate', n: 2 }), 24, duelSearchFast],
        ['std 1BC vs 3Cr', std({ cls: 'Battlecruiser', n: 1 }), std({ cls: 'Cruiser', n: 3 }), 24, duelSearchFast],
        ['std 1DN vs 4BC', std({ cls: 'Dreadnought', n: 1 }), std({ cls: 'Battlecruiser', n: 4 }), 24, duelSearchFast],
        ['std 1Sov vs 1f', std({ cls: 'Sovereign', n: 1 }), fleetSpec('std', 1), 16, sovSearchFast],
        ['std 1f vs 1f', fleetSpec('std', 1), fleetSpec('std', 1), 16, fleetSearch],
        ['exu 1Sov vs 1f', ships({ id: 'exu-P-ship5', n: 1 }), fleetSpec('exu', 1), 16, sovSearchFast],
        ['exu 1f vs 1f', fleetSpec('exu', 1), fleetSpec('exu', 1), 16, fleetSearch],
        ['gfd 1f vs exu 1f', fleetSpec('gfd', 1), fleetSpec('exu', 1), 16, fleetSearch],
      ];
      for (const [tag, sA, sB, cnt, srch] of pairs5) {
        add(5, `${tag} | F vs F`, sA, sB, cnt, { fireMode: ['focus', 'focus'] }, null, srch);
        add(5, `${tag} | S vs F`, sA, sB, cnt, { fireMode: ['spread', 'focus'] }, null, srch);
        add(5, `${tag} | F vs S`, sA, sB, cnt, { fireMode: ['focus', 'spread'] }, null, srch);
        add(5, `${tag} | S vs S`, sA, sB, cnt, { fireMode: ['spread', 'spread'] }, null, srch);
      }
    }

    // Table 6: Ambush — Cruiser (7 & 17 torps) vs Dreadnought; 1 fleet vs sleeping Sovereign; crews 5, 7, 10 (with Part D plan search)
    if (wanted.has(6)) {
      for (const crew of [5, 7, 10]) {
        add(6, `std Cr(7t) ambush DN (c${crew})`, std({ cls: 'Cruiser', n: 1, torpsOverride: 7 }), std({ cls: 'Dreadnought', n: 1 }), 24, { ambush: true, crew }, null, duelSearchFast);
        add(6, `std Cr(17t) ambush DN (c${crew})`, std({ cls: 'Cruiser', n: 1, torpsOverride: 17 }), std({ cls: 'Dreadnought', n: 1 }), 24, { ambush: true, crew }, null, duelSearchFast);
        add(6, `std 1f ambush Sov (c${crew})`, fleetSpec('std', 1), std({ cls: 'Sovereign', n: 1 }), 16, { ambush: true, crew }, null, fleetSearch);
        add(6, `exu Cr(7t) ambush DN (c${crew})`, ships({ id: 'exu-P-role5', n: 1, torpsOverride: 7 }), ships({ id: 'exu-P-ship3', n: 1 }), 24, { ambush: true, crew }, null, duelSearchFast);
        add(6, `exu Cr(17t) ambush DN (c${crew})`, ships({ id: 'exu-P-role5', n: 1, torpsOverride: 17 }), ships({ id: 'exu-P-ship3', n: 1 }), 24, { ambush: true, crew }, null, duelSearchFast);
        add(6, `exu 1f ambush exu Sov (c${crew})`, fleetSpec('exu', 1), ships({ id: 'exu-P-ship5', n: 1 }), 16, { ambush: true, crew }, null, fleetSearch);
        add(6, `exu 1f ambush nmb Sov (c${crew})`, fleetSpec('exu', 1), ships({ id: 'nmb-P-role10', n: 1 }), 16, { ambush: true, crew }, null, fleetSearch);
      }
    }

    // Table 7: Battle durations (goals: Fr 30s, Cr/BC 60s, DN 120s, 72v72 <= 300s)
    if (wanted.has(7)) {
      for (const cls of ['Frigate', 'Cruiser', 'Battlecruiser', 'Dreadnought', 'Sovereign']) {
        add(7, `std 1v1 ${cls}`, std({ cls, n: 1 }), std({ cls, n: 1 }), 40, {}, null, duelSearch);
      }
      add(7, 'std 72v72 (3f vs 3f)', fleetSpec('std', 3), fleetSpec('std', 3), 12, {}, null, fleetSearch);
      for (const f of ['exu', 'jsn', 'nmb']) {
        for (const cls of ['Frigate', 'Cruiser', 'Battlecruiser', 'Dreadnought']) {
          const u = unitOf(f, cls);
          add(7, `${f} 1v1 ${cls}`, ships(u), ships(u), 30, {}, null, duelSearch);
        }
        add(7, `${f} 72v72 (3f vs 3f)`, fleetSpec(f, 3), fleetSpec(f, 3), 10, {}, null, fleetSearch);
      }
    }

    // Table 8: 70-point fleet mixes (8 mixes, round-robin on std + vs Balanced on exu)
    if (wanted.has(8)) {
      for (let i = 0; i < POINT_MIXES.length; i++) {
        for (let j = i + 1; j < POINT_MIXES.length; j++) {
          const a = POINT_MIXES[i], b = POINT_MIXES[j];
          add(8, `std: ${a.name.split('(')[0]} vs ${b.name.split('(')[0]}`, mixSpec('std', a), mixSpec('std', b), 12, {}, { mixA: i, mixB: j, fleet: 'std' }, fleetSearch);
        }
      }
      for (let j = 1; j < POINT_MIXES.length; j++) {
        const a = POINT_MIXES[0], b = POINT_MIXES[j];
        add(8, `exu: ${a.name.split('(')[0]} vs ${b.name.split('(')[0]}`, mixSpec('exu', a), mixSpec('exu', b), 12, {}, { mixA: 0, mixB: j, fleet: 'exu' }, fleetSearch);
      }
    }

    // Table 9: Every drawn Sovereign, Dreadnought, Battlecruiser, Cruiser in gun-list.js against its standard step + barrel/PD delta
    if (wanted.has(9)) {
      const stepFoe = {
        Cruiser: std({ cls: 'Frigate', n: 2 }),
        Battlecruiser: std({ cls: 'Cruiser', n: 3 }),
        Dreadnought: std({ cls: 'Battlecruiser', n: 4 }),
        Sovereign: fleetSpec('std', 2),
      };
      for (const clsName of ['Cruiser', 'Battlecruiser', 'Dreadnought', 'Sovereign']) {
        const clsIdx = CLASSES.indexOf(clsName);
        const list = SHIPS.filter((s) => classOf(s.len, RULES_2) === clsIdx);
        for (const s of list) {
          const delta = gunDeltaVsStandard(s.id, clsName);
          const isSov = clsName === 'Sovereign';
          add(
            9,
            `${clsName}: ${s.id} (${s.fleet})`,
            ships({ id: s.id, n: 1 }),
            stepFoe[clsName],
            isSov ? 10 : 16,
            {},
            delta,
            isSov ? sovSearchFast : duelSearchFast,
          );
        }
      }
    }
  }

  // Execute all jobs across up to 4 worker threads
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
    console.log(JSON.stringify({ rulesName, elapsed, nWorkers, results }, null, 2));
    process.exit(0);
  }

  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const f1 = (x) => x.toFixed(1);
  const sgn = (x) => (x >= 0 ? `+${x}` : `${x}`);
  console.log(`Fleet count (${rulesName}) finished: ${jobs.length} matchups (${results.reduce((s, r) => s + r.n, 0)} final fights) on ${nWorkers} workers in ${elapsed.toFixed(1)}s`);

  if (rulesMode === 1 && wanted.has(3)) {
    console.log('\n=== TABLE 3: Standard 24-ship fleet compositions ===');
    for (const f of Object.keys(ROSTER)) {
      const { subs } = buildFleet(f, { rules: RULES_1 });
      const carId = ROSTER[f].carrier || 'exu-P-role7';
      console.log(`  ${f.padEnd(4)} carrier=${carId}(+${CARRIERS.counts[carId] || 0}f) subs=${subs.length ? subs.join(', ') : 'none'}`);
    }
  }

  const tableOrder = rulesMode === 1 ? [1, 2, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (const tNum of tableOrder) {
    const rows = results.filter((r) => r.table === tNum);
    if (!rows.length) continue;
    console.log(`\n=== TABLE ${tNum} ===`);
    for (const r of rows) {
      const solo = r.sovSolo != null ? ` | sovSolo=${f1(r.sovSolo)}s(${r.sovSoloN}/${r.n})` : '';
      const drw = r.draws > 0 ? ` draws=${r.draws}` : '';
      const pl = rulesMode === 2 ? ` | ${r.planA} vs ${r.planB}` : '';
      const gunInfo = tNum === 9 && r.extra
        ? ` | bar=${r.extra.barrels}(${sgn(r.extra.dBarrels)}) pd=${r.extra.pd}(${sgn(r.extra.dPd)}) sp=${r.extra.spinals}/${r.extra.stdSpinals}`
        : '';
      console.log(`${r.label.padEnd(44)} | N=${String(r.n).padStart(3)} | win=${pct(r.win).padStart(6)} ±${pct(r.se).padStart(5)}${drw} | ${f1(r.sec).padStart(6)}s | hull=${pct(r.hullA).padStart(5)}/${pct(r.hullB).padStart(5)} | lost=${f1(r.lostA).padStart(4)}/${f1(r.lostB).padStart(4)}${pl}${gunInfo}${solo}`);
    }
    if (rulesMode === 2 && tNum === 8) {
      // Print per-mix average win rate across the 7 std opponents
      const sums = new Array(POINT_MIXES.length).fill(0);
      const cnts = new Array(POINT_MIXES.length).fill(0);
      for (const r of rows) {
        if (r.extra?.fleet !== 'std') continue;
        sums[r.extra.mixA] += r.win; cnts[r.extra.mixA]++;
        sums[r.extra.mixB] += (1 - r.win); cnts[r.extra.mixB]++;
      }
      console.log('--- 70-pt std mix summary (points check: Fr 1, Cr 2, BC/Car 6, DN 24) ---');
      for (let i = 0; i < POINT_MIXES.length; i++) {
        const m = POINT_MIXES[i];
        const pts = m.dn * POINTS.Dreadnought + (m.bc + m.car) * POINTS.Battlecruiser + m.cr * POINTS.Cruiser + m.fr * POINTS.Frigate;
        console.log(`  ${m.name.padEnd(32)} pts=${pts} avgWin=${cnts[i] ? pct(sums[i] / cnts[i]) : '—'}`);
      }
    }
  }
}
