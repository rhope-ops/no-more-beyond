// Phase C (M4) Wave C3: Sited Trials, Doctrine Priority XP Routing, Live Dyson/Star-Lifting & M3 Dehydration Seam.
// Spec: docs/specs/von-neumann-phase-c-spec.md (R102, R104, E109) & docs/specs/phase-c-test-plan.md (Q4, Q11, Q12).
// Zero circular imports: depends ONLY on catalog.js and sim/m4_solar.js.
import { GAME } from '../catalog.js';
import { coldCognitionAt, getFluxAtWorld } from './m4_solar.js';

const _M4T_FLAG_BLACKBOX = 8;

function _m4tClamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function _m4tAddBlackboxDeposit(pool, { x = 0, y = 0, mass = 0, xp = 0, owner = -1 } = {}) {
  if (!pool || mass < 0) return -1;
  if (pool.count >= pool.capacity) {
    const idx = pool.capacity - 1;
    pool.mass[idx] += mass;
    pool.xp[idx] += xp;
    pool.flags[idx] |= _M4T_FLAG_BLACKBOX;
    return idx;
  }
  const idx = pool.count++;
  pool.x[idx] = x;
  pool.y[idx] = y;
  pool.mass[idx] = mass;
  pool.xp[idx] = xp;
  pool.flags[idx] = _M4T_FLAG_BLACKBOX;
  pool.owner[idx] = owner;
  return idx;
}

function _m4tNormalizePriority(eng, priority) {
  if (typeof priority === 'string') {
    const p = priority.toLowerCase();
    if (p === 'archive' || p === 'consolidate') return 'archive';
    if (p === 'field' || p === 'operate') return 'field';
    if (p === 'autonomy' || p === 'self') return 'autonomy';
  }
  const idx = eng?.priorityIdx ?? 1;
  if (idx === 0) return 'archive';
  if (idx === 2) return 'field';
  return 'autonomy';
}

function _m4tFindNearestPoweredRelay(eng, x, y, faction = 0) {
  let best = null;
  let bestD2 = Infinity;
  const m = eng?.m4;
  if (m && Array.isArray(m.modularRelays)) {
    for (let i = 0; i < m.modularRelays.length; i++) {
      const r = m.modularRelays[i];
      if (!r || r.powered === false || r.destroyed) continue;
      if (r.faction !== undefined && r.faction !== faction) continue;
      const dx = (r.x || 0) - x;
      const dy = (r.y || 0) - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { x: r.x || 0, y: r.y || 0, relayId: r.id ?? i };
      }
    }
  }
  if (!best && faction === 0 && Array.isArray(eng?.bivouacs)) {
    // Player non-Core relays (index >= 1) act as powered relays when active and undamaged
    for (let b = 1; b < eng.bivouacs.length; b++) {
      const biv = eng.bivouacs[b];
      if (!biv || biv.active === false || (biv.hp !== undefined && biv.hp <= 0)) continue;
      const dx = (biv.x || 0) - x;
      const dy = (biv.y || 0) - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { x: biv.x || 0, y: biv.y || 0, relayId: biv.id ?? b };
      }
    }
  }
  return best;
}

// ---- R104 / Q4 / A84-03: Doctrine Priority Physical XP Routing ----
export function routeXp(eng, probe = {}, priority = null, opts = {}) {
  const mode = _m4tNormalizePriority(eng, priority);
  const px = Number.isFinite(probe?.x) ? probe.x : 0;
  const py = Number.isFinite(probe?.y) ? probe.y : 0;
  const xp = Math.max(0, Number(probe?.xp) || 0);
  const faction = Number.isFinite(probe?.faction) ? (probe.faction | 0) : 0;
  const core = (faction === 0 && eng?.bivouacs?.[0])
    ? { x: eng.bivouacs[0].x || 0, y: eng.bivouacs[0].y || 0 }
    : { x: 0, y: 0 };

  if (mode === 'archive') {
    return {
      priority: 'archive',
      bankAt: 'core',
      target: core,
      xp,
      volatile: false,
      schemaShare: 1.0,
      appliedShare: 0.0
    };
  }

  if (mode === 'field') {
    let hasPoweredRelay;
    let relayTarget = null;
    if (typeof opts?.poweredRelayNear === 'boolean') {
      hasPoweredRelay = opts.poweredRelayNear;
      if (hasPoweredRelay) relayTarget = _m4tFindNearestPoweredRelay(eng, px, py, faction) || { x: px, y: py };
    } else {
      relayTarget = _m4tFindNearestPoweredRelay(eng, px, py, faction);
      hasPoweredRelay = Boolean(relayTarget);
    }
    // Q4: Field Doctrine with no powered Relay falls back to Core haul
    if (hasPoweredRelay) {
      return {
        priority: 'field',
        bankAt: 'relay',
        target: relayTarget,
        xp,
        volatile: false,
        schemaShare: 0.35,
        appliedShare: 0.65
      };
    }
    return {
      priority: 'field',
      bankAt: 'core',
      target: core,
      xp,
      volatile: false,
      schemaShare: 0.75,
      appliedShare: 0.25
    };
  }

  // Autonomy: banks in-place without hauling, remains Volatile longer (vulnerable to terminator decay)
  return {
    priority: 'autonomy',
    bankAt: 'inPlace',
    target: { x: px, y: py },
    xp,
    volatile: true,
    schemaShare: 0.40,
    appliedShare: 0.60
  };
}

// ---- R104 / R98 / A84-04: Unified Sited Trial Outcome Odds ----
export function trialOutcomeOdds({
  flux = 0.5,
  heat = 0.2,
  drift = 0.1,
  contested = false,
  revBonus = 0,
  aberrRisk = 0
} = {}) {
  const f = _m4tClamp(Number(flux) || 0, 0, 2);
  const h = _m4tClamp(Number(heat) || 0, 0, 1);
  const d = _m4tClamp(Number(drift) || 0, 0, 1);
  const cold = coldCognitionAt(f);
  const coldMult = 1 + cold.revelationBonus; // +25% where Flux < 0.25 (R98)
  const effectiveDrift = d * cold.driftMult; // -20% Drift where Flux < 0.25 (R98)

  // Cold / low-heat / low-Drift sectors favor Revelation & Insight; hot / high-Drift / contested favor Aberration
  const calmFactor = Math.max(0.05, (1 - 0.55 * h) * (1 - 0.65 * effectiveDrift) * (contested ? 0.55 : 1.0));
  const revWeight = Math.max(0.01, (0.20 + _m4tClamp(Number(revBonus) || 0, 0, 0.35)) * coldMult * calmFactor);
  const insWeight = Math.max(0.05, 0.38 * (1 - 0.25 * h) * (contested ? 0.80 : 1.0));
  const anomWeight = Math.max(0.05, 0.22 + 0.18 * effectiveDrift + 0.12 * h + (contested ? 0.10 : 0));
  const aberrWeight = Math.max(
    0.01,
    (0.08 + 0.34 * h + 0.36 * effectiveDrift + (contested ? 0.32 : 0) + _m4tClamp(Number(aberrRisk) || 0, 0, 0.35))
  );

  const sum = revWeight + insWeight + anomWeight + aberrWeight;
  return {
    revelation: revWeight / sum,
    insight: insWeight / sum,
    anomaly: anomWeight / sum,
    aberration: aberrWeight / sum
  };
}

function _m4tFindRival(eng, owner) {
  if (!eng || !Array.isArray(eng.rivals) || owner <= 0) return null;
  const direct = eng.rivals[owner - 1];
  if (direct && (direct.id === undefined || direct.id === owner)) return direct;
  return eng.rivals.find((r) => r && r.id === owner) || direct || null;
}

// ---- R104 / E109 / A84-04: Sited Trial Registration & Raid/Abort ----
export function startSitedTrial(eng, {
  id = null,
  siteKind = 'planet',
  x = 0,
  y = 0,
  owner = 0,
  escrowMass = 0,
  escrowXp = 0,
  duration = 20
} = {}) {
  const m = eng?.m4;
  if (!m) return null;
  if (!Array.isArray(m.sitedTrials)) m.sitedTrials = [];
  const own = owner | 0;
  const reqMass = Math.max(0, Number(escrowMass) || 0);
  const xp = Math.max(0, Number(escrowXp) || 0);
  let actualMass = 0;
  if (reqMass > 0) {
    if (own === 0 && eng?.resources) {
      const avail = Math.max(0, Number(eng.resources.common) || 0);
      actualMass = Math.min(reqMass, avail);
      if (actualMass > 0) eng.resources.common -= actualMass;
    } else if (own > 0) {
      const rv = _m4tFindRival(eng, own);
      if (rv && rv.res) {
        const avail = Math.max(0, Number(rv.res.common) || 0);
        actualMass = Math.min(reqMass, avail);
        if (actualMass > 0) {
          rv.res.common -= actualMass;
          if (Number.isFinite(rv.mass)) rv.mass = Math.max(0, rv.mass - actualMass);
        }
      }
    }
  }
  const trial = {
    id: id || `ST-${m.sitedTrials.length + 1}`,
    siteKind,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    owner: own,
    escrowMass: actualMass,
    escrowXp: xp,
    progress: 0,
    duration: Math.max(0.1, Number(duration) || 20),
    active: true
  };
  m.sitedTrials.push(trial);
  return trial;
}

export function abortTrialAtSector(eng, {
  trialId = null,
  x = 0,
  y = 0,
  escrowMass = 0,
  escrowXp = 0,
  reason = 'captured',
  owner = 0,
  raider = -1
} = {}) {
  const m = eng?.m4;
  let mass = Math.max(0, Number(escrowMass) || 0);
  let xp = Math.max(0, Number(escrowXp) || 0);
  let tx = Number.isFinite(x) ? x : 0;
  let ty = Number.isFinite(y) ? y : 0;
  let trialOwner = owner | 0;
  let matchedLive = false;

  if (m && Array.isArray(m.sitedTrials) && trialId !== null) {
    const idx = m.sitedTrials.findIndex((t) => t && t.id === trialId && t.active !== false);
    if (idx >= 0) {
      const t = m.sitedTrials[idx];
      t.active = false;
      t.abortedReason = reason;
      mass = Math.max(0, Number(t.escrowMass) || 0);
      xp = Math.max(0, Number(t.escrowXp) || 0);
      t.escrowMass = 0;
      t.escrowXp = 0;
      tx = t.x;
      ty = t.y;
      trialOwner = t.owner | 0;
      matchedLive = true;
      m.sitedTrials.splice(idx, 1);
      if (trialOwner === 0 && m.interruptBus && eng.phase === 'accumulation') {
        m.interruptBus.offer(
          { scope: t.siteKind === 'planet' ? 'planet' : 'space', priority: 3, eventId: 300 + Math.round((eng.totalTime || 0) * 10), coord: tx, coordY: ty, label: 'SITED TRIAL RAIDED' },
          Math.round((eng.totalTime || 0) * 10),
          { autoCycle: Boolean(eng.autoCycle), modalOpen: Boolean(eng._uiModalOpen) }
        );
      }
    }
  }

  // E109: 50% escrow dropped as FLAG_BLACKBOX Deposit on the tile; 50% refunded (0 mass / 0 XP deleted)
  const dropMass = mass * 0.5;
  const dropXp = xp * 0.5;
  const refundMass = mass - dropMass;
  const refundXp = xp - dropXp;

  let depositIndex = -1;
  if (m && m.depositPool) {
    depositIndex = _m4tAddBlackboxDeposit(m.depositPool, {
      x: tx,
      y: ty,
      mass: dropMass,
      xp: dropXp,
      owner: raider >= 0 ? raider : trialOwner
    });
  }

  // Refund remaining 50% to owner when aborting a live escrowed trial
  if (matchedLive) {
    if (trialOwner === 0) {
      if (eng?.resources && refundMass > 0) eng.resources.common += refundMass;
      if (eng && refundXp > 0) eng.schemaXp = (eng.schemaXp || 0) + refundXp;
    } else if (trialOwner > 0 && refundMass > 0) {
      const rv = _m4tFindRival(eng, trialOwner);
      if (rv) {
        if (!rv.res) rv.res = { common: 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
        rv.res.common = (rv.res.common || 0) + refundMass;
        if (Number.isFinite(rv.mass)) rv.mass += refundMass;
      }
    }
  }

  return {
    aborted: true,
    reason,
    depositIndex,
    deposit: {
      x: tx,
      y: ty,
      mass: dropMass,
      xp: dropXp,
      flags: _M4T_FLAG_BLACKBOX
    },
    refund: {
      mass: refundMass,
      xp: refundXp
    }
  };
}

export function evaluateSitedTrialAt(eng, { x = 0, y = 0, contested = false, drift = null, heat = null } = {}) {
  const flux = eng?.m4?.enabled ? getFluxAtWorld(eng, x, y) : 0.5;
  const localHeat = heat !== null ? heat : (eng?.m4?.solarFx?.[1] || 0);
  const localDrift = drift !== null ? drift : Math.min(1, (eng?.m2?.windowExhaustion || 0) * 0.4 + (eng?.drift || 0));
  return trialOutcomeOdds({
    flux,
    heat: localHeat,
    drift: localDrift,
    contested,
    revBonus: (eng?.mods?.revBonus || 0) * 0.25,
    aberrRisk: (eng?.mods?.aberrRisk || 0) * 0.35
  });
}

// ---- R104 / A92-03: Live Solar-Coupled Star-Lifting & Dyson Coverage ----
export function applyStarLifting(star, { lifted = 0, kLift = 0.5, minLStar = 0.25 } = {}) {
  const baseL = Number.isFinite(star?.lStar)
    ? star.lStar
    : (Number.isFinite(star?.luminosity) ? star.luminosity : 1.0);
  const frac = _m4tClamp(Number(lifted) || 0, 0, 1);
  const k = _m4tClamp(Number(kLift) || 0.5, 0, 1);
  const floorL = _m4tClamp(Number(minLStar) || 0.25, 0.05, baseL);
  const nextL = Math.max(floorL, baseL * (1 - frac * k));
  return {
    ...(star || {}),
    lStar: nextL,
    luminosity: nextL
  };
}

export function applyDysonCoverage(world, { coverage = 0, arcWeight = 1.0 } = {}) {
  const baseOcc = _m4tClamp(Number(world?.sysOcclusion) || 0, 0, 1);
  const cov = _m4tClamp(Number(coverage) || 0, 0, 1);
  const weight = _m4tClamp(Number(arcWeight) || 1.0, 0, 1);
  const nextOcc = _m4tClamp(baseOcc + cov * weight, 0, 0.95);
  return {
    ...(world || {}),
    sysOcclusion: nextOcc
  };
}

// ---- R102 / Q11 / A92-01..02: Phase B M3 8-Scalar Dehydration Seam ----
// Q11 (DECIDED 2026-12-12): tierHist[5] counts as 1 scalar (7 single values + tierHist[5] = 8).
export const M4_SEAM_SCALARS = Object.freeze([
  'scale',
  'tierHist',
  'capacitorReserve',
  'lightIndependence',
  'sysOcclusion',
  'lStar',
  'coherenceCapacity',
  'quota'
]);

export function dehydrateM4(rec = {}) {
  const out = new Float64Array(12);
  const scaleNum = typeof rec.scale === 'string'
    ? (rec.scale === 'condensed' ? 1 : 0)
    : (Number.isFinite(rec.scale) ? (rec.scale ? 1 : 0) : 0);
  const th = rec.tierHist || [0, 0, 0, 0, 0];
  out[0] = scaleNum;
  for (let i = 0; i < 5; i++) {
    const c = Number(th[i]);
    out[1 + i] = Number.isFinite(c) && c > 0 ? Math.trunc(c) : 0;
  }
  out[6] = Number.isFinite(rec.capacitorReserve) ? rec.capacitorReserve : 0;
  out[7] = Number.isFinite(rec.lightIndependence) ? rec.lightIndependence : 0;
  out[8] = Number.isFinite(rec.sysOcclusion) ? rec.sysOcclusion : 0;
  out[9] = Number.isFinite(rec.lStar) ? rec.lStar : 1.0;
  out[10] = Number.isFinite(rec.coherenceCapacity) ? rec.coherenceCapacity : 0;
  out[11] = Number.isFinite(rec.quota) ? rec.quota : (GAME.m4Config?.maxProbesDefault ?? 131072);
  return out;
}

export function rehydrateM4(dry) {
  const arr = dry && dry.length >= 12 ? dry : new Float64Array(12);
  return {
    scale: arr[0] ? 1 : 0,
    tierHist: [arr[1] | 0, arr[2] | 0, arr[3] | 0, arr[4] | 0, arr[5] | 0],
    capacitorReserve: Number(arr[6]) || 0,
    lightIndependence: Number(arr[7]) || 0,
    sysOcclusion: Number(arr[8]) || 0,
    lStar: Number.isFinite(arr[9]) && arr[9] > 0 ? Number(arr[9]) : 1.0,
    coherenceCapacity: Number(arr[10]) || 0,
    quota: Number.isFinite(arr[11]) && arr[11] > 0 ? Number(arr[11]) : (GAME.m4Config?.maxProbesDefault ?? 131072)
  };
}

// ---- Q12 / A92-04: Frozen Space Extras Gate ----
// Q12 (DECIDED 2026-12-12): gate Feral Reef, Rogue Visitor, and Lagrange Jammers until Dyson & Star-Lifting
// feed Flux and the Wave C3 exit gate is green.
export function spaceExtrasEnabled({
  dysonWiredToFlux = false,
  starLiftingWiredToFlux = false,
  waveC3Green = true
} = {}) {
  const allowed = Boolean(dysonWiredToFlux && starLiftingWiredToFlux && waveC3Green);
  return {
    feralReef: allowed,
    rogueVisitor: allowed,
    lagrangeJammers: allowed
  };
}
