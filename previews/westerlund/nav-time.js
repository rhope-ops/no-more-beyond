// Smooth time dilation controller for quiet flight and sensor surprises.
// Pure rules: no drawing, no three.js, no Math.random, no Date. Same inputs give the exact same state.

export const DEFAULTS = {
  cruiseScale: 600, // quiet flight speed (sim seconds per real second; 600 = 10 min/s)
  minScale: 1, // slowest normal time scale (1 = real time)
  maxScale: 3600, // hard upper cap on cruise scale (1 sim hour per real second)
  slowDownRate: 12, // max log(scale) decrease per real second (smooth rapid deceleration)
  speedUpRate: 2.2, // max log(scale) increase per real second (gentle acceleration back to cruise)
  releaseHysteresisSec: 0.8, // real seconds of calm after events end before ramping back up
  maxHoldRealSec: 8, // real seconds one unacknowledged contact may hold time down before auto-expiry
  retriggerCooldownSimSec: 1800, // sim seconds of absence before a contact resets and may re-trigger
  maxEscalations: 2, // maximum severity escalations allowed per contact id
  substepRealSec: 0.05, // internal integration substep to prevent jumps on large realDt
  maxKnownEntries: 256, // cap on remembered contact records (oldest cleared records pruned first)
  severityScales: {
    hazard: 1,
    hostile: 1,
    proximity: 1,
    anomaly: 1.5,
    signal: 2,
    unknown: 2,
    wreck: 2.5,
    ship: 4,
    familiar: null, // null = does not slow time
  },
  severityRanks: {
    familiar: 0,
    ship: 1,
    wreck: 2,
    unknown: 3,
    signal: 3,
    anomaly: 4,
    proximity: 5,
    hostile: 6,
    hazard: 7,
  },
};

const EPS = 1e-9;

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const posNum = (v, fallback) => (Number.isFinite(v) && v > 0 ? v : fallback);
const nonNegNum = (v, fallback) => (Number.isFinite(v) && v >= 0 ? v : fallback);

function cloneConfig(cfg = {}) {
  const minScale = posNum(cfg?.minScale, DEFAULTS.minScale);
  const maxRaw = posNum(cfg?.maxScale, DEFAULTS.maxScale);
  const maxScale = Math.max(minScale, maxRaw);
  const cruiseScale = clamp(posNum(cfg?.cruiseScale, DEFAULTS.cruiseScale), minScale, maxScale);
  return {
    cruiseScale,
    minScale,
    maxScale,
    slowDownRate: posNum(cfg?.slowDownRate, DEFAULTS.slowDownRate),
    speedUpRate: posNum(cfg?.speedUpRate, DEFAULTS.speedUpRate),
    releaseHysteresisSec: nonNegNum(cfg?.releaseHysteresisSec, DEFAULTS.releaseHysteresisSec),
    maxHoldRealSec: nonNegNum(cfg?.maxHoldRealSec, DEFAULTS.maxHoldRealSec),
    retriggerCooldownSimSec: nonNegNum(cfg?.retriggerCooldownSimSec, DEFAULTS.retriggerCooldownSimSec),
    maxEscalations: Math.max(0, Math.floor(nonNegNum(cfg?.maxEscalations, DEFAULTS.maxEscalations))),
    substepRealSec: posNum(cfg?.substepRealSec, DEFAULTS.substepRealSec),
    maxKnownEntries: Math.max(1, Math.floor(posNum(cfg?.maxKnownEntries, DEFAULTS.maxKnownEntries))),
    severityScales: { ...DEFAULTS.severityScales, ...(cfg?.severityScales || {}) },
    severityRanks: { ...DEFAULTS.severityRanks, ...(cfg?.severityRanks || {}) },
  };
}

function sanitizeContact(c, cfg) {
  if (!c || typeof c !== 'object' || c.id == null) return null;
  const id = String(c.id);
  const kind = typeof c.kind === 'string' && c.kind ? c.kind : (c.unusual ? 'anomaly' : 'unknown');
  if (c.unusual === false) return null;
  const baseScale = c.severity != null && Number.isFinite(c.severity)
    ? c.severity
    : Object.hasOwn(cfg.severityScales, kind)
      ? cfg.severityScales[kind]
      : (c.unusual ? cfg.severityScales.anomaly : null);
  if (baseScale == null || !Number.isFinite(baseScale)) return null;
  const desiredScale = clamp(baseScale, cfg.minScale, cfg.maxScale);
  const rank = Number.isFinite(c.rank) ? c.rank : (Object.hasOwn(cfg.severityRanks, kind) ? cfg.severityRanks[kind] : 3);
  const timeToEnter = Number.isFinite(c.timeToEnter) && c.timeToEnter >= 0 ? c.timeToEnter : null;
  return { id, kind, desiredScale, rank, timeToEnter };
}

function newKnown() {
  return Object.create(null);
}

function cloneKnown(known) {
  const out = newKnown();
  if (!known || typeof known !== 'object') return out;
  for (const k of Object.keys(known)) {
    const v = known[k];
    if (v && typeof v === 'object') out[k] = { ...v };
  }
  return out;
}

// Evict cleared (acknowledged or expired) records oldest-first before touching active/uncleared records.
function pruneKnown(known, presentSet, limit) {
  const keys = Object.keys(known);
  if (keys.length <= limit) return;
  const droppable = keys
    .filter((k) => !presentSet.has(k))
    .sort((a, b) => {
      const ca = known[a].acknowledged || known[a].expired ? 0 : 1;
      const cb = known[b].acknowledged || known[b].expired ? 0 : 1;
      if (ca !== cb) return ca - cb;
      return (known[a].lastSeenSimT - known[b].lastSeenSimT) || (a < b ? -1 : 1);
    });
  const dropCount = keys.length - limit;
  for (let i = 0; i < dropCount && i < droppable.length; i++) {
    delete known[droppable[i]];
  }
}

export function createTimeState(overrides = {}) {
  const config = cloneConfig(overrides);
  const cruise = clamp(posNum(overrides.cruiseScale, config.cruiseScale), config.minScale, config.maxScale);
  const startScale = clamp(posNum(overrides.initialScale, cruise), config.minScale, cruise);
  return {
    scale: startScale,
    targetScale: startScale,
    cruiseScale: cruise,
    simTime: Number.isFinite(overrides.simTime) ? overrides.simTime : 0,
    realTime: Number.isFinite(overrides.realTime) ? overrides.realTime : 0,
    paused: !!overrides.paused,
    releaseTimer: 0,
    known: newKnown(),
    activeIds: [],
    primaryId: null,
    config,
  };
}

// Integrate log(scale) smoothly over dt real seconds toward targetScale.
// Returns { endScale, simDt } using exact integral of exp(logScale) over linear log-scale ramp.
function integrateScale(curScale, targetScale, dt, cfg) {
  if (dt <= 0) return { endScale: curScale, simDt: 0 };
  const logCur = Math.log(curScale);
  const logTgt = Math.log(targetScale);
  const diff = logTgt - logCur;
  if (Math.abs(diff) <= EPS) {
    return { endScale: targetScale, simDt: targetScale * dt };
  }
  const rate = diff < 0 ? cfg.slowDownRate : cfg.speedUpRate;
  const dir = diff < 0 ? -1 : 1;
  const maxStep = rate * dt;
  if (Math.abs(diff) <= maxStep) {
    const tRamp = Math.abs(diff) / rate;
    const tRest = dt - tRamp;
    const rampSim = Math.abs(targetScale - curScale) / rate;
    return { endScale: targetScale, simDt: rampSim + targetScale * tRest };
  }
  const endScale = Math.exp(logCur + dir * maxStep);
  const simDt = (endScale - curScale) / (dir * rate);
  return { endScale, simDt };
}

// Exact inverse of integrateScale: real time dt required to advance targetSim seconds from curScale toward targetScale.
function timeForSimDt(curScale, targetScale, targetSim, cfg) {
  if (targetSim <= 0) return 0;
  const logCur = Math.log(curScale);
  const logTgt = Math.log(targetScale);
  const diff = logTgt - logCur;
  if (Math.abs(diff) <= EPS) return targetSim / targetScale;
  const rate = diff < 0 ? cfg.slowDownRate : cfg.speedUpRate;
  const dir = diff < 0 ? -1 : 1;
  const tRamp = Math.abs(diff) / rate;
  const rampSim = Math.abs(targetScale - curScale) / rate;
  if (targetSim <= rampSim) {
    const endScale = Math.max(EPS, curScale + dir * rate * targetSim);
    return Math.abs(Math.log(endScale / curScale)) / rate;
  }
  return tRamp + (targetSim - rampSim) / targetScale;
}

function pickPrimary(candidates, known) {
  if (!candidates.length) return null;
  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.desiredScale !== best.desiredScale) {
      if (c.desiredScale < best.desiredScale) best = c;
      continue;
    }
    if (c.rank !== best.rank) {
      if (c.rank > best.rank) best = c;
      continue;
    }
    const ta = known[c.id]?.firstRealT ?? Infinity;
    const tb = known[best.id]?.firstRealT ?? Infinity;
    if (ta !== tb) {
      if (ta < tb) best = c;
      continue;
    }
    if (c.id < best.id) best = c;
  }
  return best;
}

function resetRec(rec, c, simTime, realTime) {
  rec.firstRealT = realTime;
  rec.holdRealUsed = 0;
  rec.acknowledged = false;
  rec.expired = false;
  rec.escalations = 0;
  rec.lastSeverityRank = c.rank;
  rec.lastSeenSimT = simTime;
  rec.latched = false;
}

// Pure step: never mutates input state. Advances realTime/simTime smoothly with exact anti-tunneling
// substep splitting, bounded hold time per contact, clean escalation/cooldown, and hysteresis.
export function stepTime(prev, realDt, contacts = [], opts = {}) {
  const cfg = prev.config;
  const dtRaw = Number.isFinite(realDt) && realDt > 0 ? realDt : 0;
  const cruise = clamp(posNum(opts.cruiseScale, prev.cruiseScale), cfg.minScale, cfg.maxScale);
  const paused = opts.paused != null ? !!opts.paused : prev.paused;

  const state = {
    scale: clamp(posNum(prev.scale, cruise), cfg.minScale, cfg.maxScale),
    targetScale: clamp(posNum(prev.targetScale, cruise), cfg.minScale, cfg.maxScale),
    cruiseScale: cruise,
    simTime: prev.simTime,
    realTime: prev.realTime,
    paused,
    releaseTimer: prev.releaseTimer,
    known: cloneKnown(prev.known),
    activeIds: [...prev.activeIds],
    primaryId: prev.primaryId,
    config: cfg,
  };

  // Deduplicate incoming contacts deterministically (keep lowest desiredScale / highest rank per id).
  const byId = new Map();
  if (Array.isArray(contacts)) {
    for (const raw of contacts) {
      const c = sanitizeContact(raw, cfg);
      if (!c) continue;
      const old = byId.get(c.id);
      if (!old || c.desiredScale < old.desiredScale || (c.desiredScale === old.desiredScale && c.rank > old.rank)) {
        byId.set(c.id, c);
      }
    }
  }
  const parsedContacts = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));

  // Clear latch on contacts no longer supplied by caller.
  for (const k of Object.keys(state.known)) {
    if (!byId.has(k)) state.known[k].latched = false;
  }

  if (paused || dtRaw <= 0) {
    const activeSet = new Set(state.activeIds);
    const active = parsedContacts.filter((c) => activeSet.has(c.id)).map((c) => ({ ...c }));
    const primary = active.find((c) => c.id === state.primaryId) || (active.length ? pickPrimary(active, state.known) : null);
    return {
      state,
      simDt: 0,
      scale: state.scale,
      startScale: prev.scale,
      endScale: state.scale,
      active,
      primary: primary ? { ...primary } : null,
      newlyDetected: [],
      expired: [],
      slowed: state.scale < cruise - 1e-3 || state.targetScale < cruise - 1e-3,
      splitCount: 0,
    };
  }

  const newlyDetected = [];
  const expired = [];
  const startScale = state.scale;
  const maxSub = Math.max(0.005, cfg.substepRealSec);
  let remainingDt = dtRaw;
  let totalSimDt = 0;
  let splitCount = 0;
  let lastActive = [];
  let lastPrimary = null;

  while (remainingDt > EPS) {
    // 1. Evaluate contacts that are already present (or latched from crossing) at the START of this substep.
    const active = [];
    const presentIds = new Set();
    let nextCrossingSim = Infinity;

    for (const c of parsedContacts) {
      const rec0 = state.known[c.id];
      const alreadyPresent = c.timeToEnter == null || c.timeToEnter <= totalSimDt + EPS || !!(rec0 && rec0.latched);
      if (!alreadyPresent) {
        const remSim = c.timeToEnter - totalSimDt;
        const cooledAtEntry = rec0 && (state.simTime + remSim - rec0.lastSeenSimT >= cfg.retriggerCooldownSimSec - EPS);
        const canTrigger = !rec0 || (!rec0.acknowledged && !rec0.expired) || cooledAtEntry || (c.rank > rec0.lastSeverityRank && rec0.escalations < cfg.maxEscalations);
        if (canTrigger && remSim > EPS && remSim < nextCrossingSim) nextCrossingSim = remSim;
        continue;
      }

      presentIds.add(c.id);
      let rec = state.known[c.id];
      if (!rec) {
        rec = { firstRealT: state.realTime, holdRealUsed: 0, acknowledged: false, expired: false, lastSeverityRank: c.rank, lastSeenSimT: state.simTime, escalations: 0, latched: c.timeToEnter != null };
        state.known[c.id] = rec;
        newlyDetected.push(c.id);
      } else {
        const absentSim = state.simTime - rec.lastSeenSimT;
        if (absentSim >= cfg.retriggerCooldownSimSec - EPS) {
          resetRec(rec, c, state.simTime, state.realTime);
          rec.latched = c.timeToEnter != null;
          newlyDetected.push(c.id);
        } else if (c.rank > rec.lastSeverityRank && rec.escalations < cfg.maxEscalations) {
          // Escalation resets hold budget for both active and cleared contacts, capped at maxEscalations.
          rec.acknowledged = false;
          rec.expired = false;
          rec.holdRealUsed = 0;
          rec.escalations += 1;
          rec.lastSeverityRank = c.rank;
          rec.latched = c.timeToEnter != null;
          newlyDetected.push(c.id);
        } else if (c.timeToEnter != null) {
          rec.latched = true;
        }
        rec.lastSeenSimT = state.simTime;
      }

      if (rec.acknowledged || rec.expired) continue;
      if (rec.holdRealUsed >= cfg.maxHoldRealSec - EPS) {
        rec.expired = true;
        expired.push(c.id);
        continue;
      }
      active.push(c);
    }

    // 2. Update targetScale with one-way hysteresis so close events never oscillate.
    let desiredTarget = cruise;
    for (const c of active) {
      if (c.desiredScale < desiredTarget) desiredTarget = c.desiredScale;
    }
    if (desiredTarget < state.targetScale - EPS) {
      state.targetScale = desiredTarget;
      state.releaseTimer = 0;
    }

    // 3. Choose bounded substep dt, splitting precisely at the earliest future crossing (exact ramp inverse).
    let dt = Math.min(remainingDt, maxSub);
    if (nextCrossingSim < Infinity) {
      const predSim = integrateScale(state.scale, state.targetScale, dt, cfg).simDt;
      if (nextCrossingSim < predSim - EPS) {
        const dtHit = timeForSimDt(state.scale, state.targetScale, nextCrossingSim, cfg);
        if (dtHit > EPS && dtHit < dt - EPS) {
          dt = dtHit;
          splitCount++;
        }
      }
    }
    remainingDt -= dt;

    if (desiredTarget > state.targetScale + EPS) {
      state.releaseTimer += dt;
      if (state.releaseTimer >= cfg.releaseHysteresisSec - EPS) {
        state.targetScale = desiredTarget;
        state.releaseTimer = 0;
      }
    } else {
      state.releaseTimer = 0;
    }

    const stepRes = integrateScale(state.scale, state.targetScale, dt, cfg);
    state.scale = clamp(stepRes.endScale, cfg.minScale, cfg.maxScale);
    state.simTime += stepRes.simDt;
    state.realTime += dt;
    totalSimDt += stepRes.simDt;

    for (const id of presentIds) {
      const rec = state.known[id];
      if (rec) rec.lastSeenSimT = state.simTime;
    }
    for (const c of active) {
      const rec = state.known[c.id];
      rec.holdRealUsed += dt;
      if (rec.holdRealUsed >= cfg.maxHoldRealSec - EPS && !rec.expired) {
        rec.expired = true;
        if (!expired.includes(c.id)) expired.push(c.id);
      }
    }

    lastActive = active;
    lastPrimary = pickPrimary(active, state.known);
    pruneKnown(state.known, presentIds, cfg.maxKnownEntries);
  }

  state.activeIds = lastActive.map((c) => c.id);
  state.primaryId = lastPrimary ? lastPrimary.id : null;

  return {
    state,
    simDt: totalSimDt,
    scale: state.scale,
    startScale,
    endScale: state.scale,
    active: lastActive.map((c) => ({ ...c })),
    primary: lastPrimary ? { ...lastPrimary } : null,
    newlyDetected,
    expired,
    slowed: state.scale < cruise - 1e-3 || state.targetScale < cruise - 1e-3,
    splitCount,
  };
}

export function acknowledge(prev, idOrAll = 'all') {
  const known = cloneKnown(prev.known);
  if (idOrAll === 'all' || idOrAll == null) {
    for (const id of prev.activeIds) {
      if (known[id]) known[id].acknowledged = true;
    }
  } else {
    const key = String(idOrAll);
    if (known[key]) known[key].acknowledged = true;
  }
  const activeIds = prev.activeIds.filter((id) => known[id] && !known[id].acknowledged && !known[id].expired);
  return {
    ...prev,
    known,
    activeIds,
    primaryId: activeIds.includes(prev.primaryId) ? prev.primaryId : (activeIds[0] ?? null),
  };
}

export function setCruiseScale(prev, scale) {
  if (!Number.isFinite(scale) || scale <= 0) return prev;
  const cruiseScale = clamp(scale, prev.config.minScale, prev.config.maxScale);
  return { ...prev, cruiseScale };
}

export function setPaused(prev, paused) {
  return { ...prev, paused: !!paused };
}

export function serialize(state) {
  return JSON.stringify(state);
}

export function restore(textOrObj) {
  const o = typeof textOrObj === 'string' ? JSON.parse(textOrObj) : textOrObj;
  if (!o || typeof o !== 'object' || Array.isArray(o)) {
    throw new Error('nav-time: invalid saved state.');
  }
  const config = cloneConfig(o.config || {});
  const cruiseScale = clamp(posNum(o.cruiseScale, config.cruiseScale), config.minScale, config.maxScale);
  return {
    scale: clamp(posNum(o.scale, cruiseScale), config.minScale, config.maxScale),
    targetScale: clamp(posNum(o.targetScale, cruiseScale), config.minScale, config.maxScale),
    cruiseScale,
    simTime: Number.isFinite(o.simTime) ? o.simTime : 0,
    realTime: Number.isFinite(o.realTime) ? o.realTime : 0,
    paused: !!o.paused,
    releaseTimer: nonNegNum(o.releaseTimer, 0),
    known: cloneKnown(o.known || {}),
    activeIds: Array.isArray(o.activeIds) ? o.activeIds.map(String) : [],
    primaryId: o.primaryId != null ? String(o.primaryId) : null,
    config,
  };
}
