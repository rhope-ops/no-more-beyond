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
  retriggerCooldownSimSec: 1800, // sim seconds before a cleared contact may re-trigger (unless escalated)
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
const cloneConfig = (cfg) => ({
  ...DEFAULTS,
  ...cfg,
  severityScales: { ...DEFAULTS.severityScales, ...(cfg?.severityScales || {}) },
  severityRanks: { ...DEFAULTS.severityRanks, ...(cfg?.severityRanks || {}) },
});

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
  const rank = Number.isFinite(c.rank) ? c.rank : (cfg.severityRanks[kind] ?? 3);
  const timeToEnter = Number.isFinite(c.timeToEnter) && c.timeToEnter >= 0 ? c.timeToEnter : null;
  return { id, kind, desiredScale, rank, timeToEnter };
}

function cloneKnown(known) {
  const out = {};
  for (const k of Object.keys(known)) out[k] = { ...known[k] };
  return out;
}

function pruneKnown(known, activeSet, limit) {
  const keys = Object.keys(known);
  if (keys.length <= limit) return;
  const droppable = keys
    .filter((k) => !activeSet.has(k))
    .sort((a, b) => (known[a].lastSeenSimT - known[b].lastSeenSimT) || (a < b ? -1 : 1));
  const dropCount = keys.length - limit;
  for (let i = 0; i < dropCount && i < droppable.length; i++) {
    delete known[droppable[i]];
  }
}

export function createTimeState(overrides = {}) {
  const config = cloneConfig(overrides);
  const cruise = clamp(config.cruiseScale, config.minScale, config.maxScale);
  const startScale = clamp(overrides.initialScale ?? cruise, config.minScale, cruise);
  return {
    scale: startScale,
    targetScale: startScale,
    cruiseScale: cruise,
    simTime: Number.isFinite(overrides.simTime) ? overrides.simTime : 0,
    realTime: Number.isFinite(overrides.realTime) ? overrides.realTime : 0,
    paused: !!overrides.paused,
    releaseTimer: 0,
    known: {},
    activeIds: [],
    primaryId: null,
    config,
  };
}

// Integrate log(scale) smoothly over dt real seconds toward targetScale.
// Returns { endScale, simDt } using exact exponential integral of exp(logScale) over linear log-scale ramp.
function integrateScale(curScale, targetScale, dt, cfg) {
  if (dt <= 0) return { endScale: curScale, simDt: 0 };
  const logCur = Math.log(curScale);
  const logTgt = Math.log(targetScale);
  const diff = logTgt - logCur;
  if (Math.abs(diff) <= 1e-9) {
    return { endScale: targetScale, simDt: targetScale * dt };
  }
  const rate = diff < 0 ? cfg.slowDownRate : cfg.speedUpRate;
  const dir = diff < 0 ? -1 : 1;
  const maxStep = rate * dt;
  if (Math.abs(diff) <= maxStep) {
    // Ramp phase followed by constant phase at targetScale.
    const tRamp = Math.abs(diff) / rate;
    const tRest = dt - tRamp;
    const rampSim = Math.abs(targetScale - curScale) / rate;
    return { endScale: targetScale, simDt: rampSim + targetScale * tRest };
  }
  const logEnd = logCur + dir * maxStep;
  const endScale = Math.exp(logEnd);
  const simDt = (endScale - curScale) / (dir * rate);
  return { endScale, simDt };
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

// Pure step: never mutates input state. Advances realTime/simTime smoothly with anti-tunneling,
// bounded hold time per contact, and hysteresis so close events never oscillate.
export function stepTime(prev, realDt, contacts = [], opts = {}) {
  const cfg = prev.config;
  const dtRaw = Number.isFinite(realDt) && realDt > 0 ? realDt : 0;
  const cruise = clamp(opts.cruiseScale ?? prev.cruiseScale, cfg.minScale, cfg.maxScale);
  const paused = opts.paused != null ? !!opts.paused : prev.paused;

  const state = {
    scale: clamp(prev.scale, cfg.minScale, cfg.maxScale),
    targetScale: clamp(prev.targetScale, cfg.minScale, cfg.maxScale),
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

  if (paused || dtRaw <= 0) {
    return {
      state,
      simDt: 0,
      scale: state.scale,
      startScale: prev.scale,
      endScale: state.scale,
      active: [],
      primary: null,
      newlyDetected: [],
      expired: [],
      slowed: state.scale < cruise - 1e-6,
      splitCount: 0,
    };
  }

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

  // Anti-tunneling: if a contact reports timeToEnter inside the predicted cruise step, advance to entry first, then slow down.
  const newlyDetected = [];
  const expired = [];
  let remainingDt = dtRaw;
  let totalSimDt = 0;
  let splitCount = 0;
  const startScale = state.scale;

  const entering = parsedContacts.filter((c) => {
    if (c.timeToEnter == null) return false;
    const k = state.known[c.id];
    return !k || (!k.acknowledged && !k.expired);
  });

  if (entering.length && state.scale > cfg.minScale) {
    let earliest = Infinity;
    for (const c of entering) if (c.timeToEnter < earliest) earliest = c.timeToEnter;
    const predictedSim = integrateScale(state.scale, Math.max(state.targetScale, state.scale), remainingDt, cfg).simDt;
    if (earliest > EPS && earliest < predictedSim) {
      // Approximate real time to reach earliest crossing at current scale (safe conservative lower bound).
      const dtPre = clamp(earliest / Math.max(state.scale, cfg.minScale), 0, remainingDt);
      if (dtPre > EPS && dtPre < remainingDt) {
        const pre = integrateScale(state.scale, state.targetScale, dtPre, cfg);
        state.scale = clamp(pre.endScale, cfg.minScale, cfg.maxScale);
        state.simTime += pre.simDt;
        state.realTime += dtPre;
        totalSimDt += pre.simDt;
        remainingDt -= dtPre;
        splitCount++;
      }
    }
  }

  // Integrate remaining time in bounded substeps so large realDt never overshoots hold timers or hysteresis.
  const maxSub = Math.max(0.005, cfg.substepRealSec);
  let lastActive = [];
  let lastPrimary = null;

  while (remainingDt > EPS) {
    const dt = Math.min(remainingDt, maxSub);
    remainingDt -= dt;

    const active = [];
    const presentIds = new Set();

    for (const c of parsedContacts) {
      // Ignore contacts whose crossing is still ahead of this substep.
      if (c.timeToEnter != null && c.timeToEnter > totalSimDt + state.scale * dt + EPS) continue;
      presentIds.add(c.id);

      let rec = state.known[c.id];
      if (!rec) {
        rec = {
          firstRealT: state.realTime,
          holdRealUsed: 0,
          acknowledged: false,
          expired: false,
          lastSeverityRank: c.rank,
          lastSeenSimT: state.simTime,
          escalations: 0,
        };
        state.known[c.id] = rec;
        newlyDetected.push(c.id);
      } else {
        const escalated = c.rank > rec.lastSeverityRank && rec.escalations < cfg.maxEscalations;
        const cooledDown = (rec.acknowledged || rec.expired)
          && (state.simTime - rec.lastSeenSimT) >= cfg.retriggerCooldownSimSec
          && c.rank > rec.lastSeverityRank;
        if ((rec.acknowledged || rec.expired) && (escalated || cooledDown)) {
          rec.acknowledged = false;
          rec.expired = false;
          rec.holdRealUsed = 0;
          rec.escalations += 1;
          rec.lastSeverityRank = c.rank;
          newlyDetected.push(c.id);
        } else if (c.rank > rec.lastSeverityRank && !rec.expired && !rec.acknowledged) {
          rec.lastSeverityRank = c.rank;
        }
        rec.lastSeenSimT = state.simTime;
      }

      if (rec.acknowledged || rec.expired) continue;

      if (rec.holdRealUsed >= cfg.maxHoldRealSec) {
        rec.expired = true;
        expired.push(c.id);
        continue;
      }

      active.push(c);
    }

    // Determine desired target scale using hysteresis so two close events never fight/oscillate.
    let desiredTarget = cruise;
    for (const c of active) {
      if (c.desiredScale < desiredTarget) desiredTarget = c.desiredScale;
    }

    if (desiredTarget < state.targetScale - EPS) {
      // Lower immediately when a stronger or new event enters; cancel any release timer.
      state.targetScale = desiredTarget;
      state.releaseTimer = 0;
    } else if (desiredTarget > state.targetScale + EPS) {
      // Only relax upward after releaseHysteresisSec of calm (no stronger event appearing).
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

    // Advance hold timers for every active contact so no single object holds time forever.
    for (const c of active) {
      const rec = state.known[c.id];
      rec.holdRealUsed += dt;
      rec.lastSeenSimT = state.simTime;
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
  if (!Number.isFinite(scale)) return prev;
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
  const config = cloneConfig(o?.config || {});
  const cruiseScale = clamp(o.cruiseScale ?? config.cruiseScale, config.minScale, config.maxScale);
  return {
    scale: clamp(o.scale ?? cruiseScale, config.minScale, config.maxScale),
    targetScale: clamp(o.targetScale ?? cruiseScale, config.minScale, config.maxScale),
    cruiseScale,
    simTime: Number.isFinite(o.simTime) ? o.simTime : 0,
    realTime: Number.isFinite(o.realTime) ? o.realTime : 0,
    paused: !!o.paused,
    releaseTimer: Number.isFinite(o.releaseTimer) && o.releaseTimer >= 0 ? o.releaseTimer : 0,
    known: cloneKnown(o.known || {}),
    activeIds: Array.isArray(o.activeIds) ? o.activeIds.map(String) : [],
    primaryId: o.primaryId != null ? String(o.primaryId) : null,
    config,
  };
}
