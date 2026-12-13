// Phase C (M4) Wave C4: Active Scouting, Continuous Weighted Intel, Signal Spoof,
// Thinking Overlay, Orientation-First Cycle, Pick 2 of 5 Draft Pool, Domino Collapse & Progressive Disclosure.
// Spec: docs/specs/von-neumann-phase-c-spec.md (R96, R105, E105, E108; Q3, Q8, Q9, Q10).
import { GAME } from '../catalog.js';

export const PHASE_ORDER = Object.freeze(['orientation', 'introspection', 'accumulation']);
export const PICKS_PER_WINDOW = 6; // 3 pools x 2 picks per pool (R96)
export const DRAFT_ORIENTATION_WEIGHT = 1.75; // Q3 REC: 4 weighted slots favor chosen (Direction, Scale)

export const INTEL_GENOME_AXES = Object.freeze([
  'aggression',
  'expansion',
  'solarCaution',
  'scaleAffinity',
  'riskAdaptation',
  'grudgeMemory',
  'opportunism',
  'archiveFocus'
]);

const _M4I_DIRECTIONS = Object.freeze(['collection', 'expansion', 'aggression', 'consolidation']);
const _M4I_SCALES = Object.freeze(['swarm', 'condensed']);
const _M4I_MAX_FACTIONS = 16;

const _M4I_RARITY_TO_NUM = Object.freeze({
  Core: 1,
  Specialized: 2,
  Rare: 3,
  Volatile: 4,
  Aberrant: 4
});

const _M4I_NUM_TO_RARITY = Object.freeze(['Core', 'Core', 'Specialized', 'Rare', 'Volatile', 'Aberrant']);

const _M4I_DIRECTION_MATCH = Object.freeze({
  collection: Object.freeze({ tags: ['collection', 'replication', 'salvage', 'orbital'], cats: ['collector'] }),
  expansion: Object.freeze({ tags: ['expansion', 'endurance', 'delegation', 'protocol'], cats: ['explorer'] }),
  aggression: Object.freeze({ tags: ['aggression', 'salvage', 'aberrant', 'diplomacy'], cats: ['soldier'] }),
  consolidation: Object.freeze({ tags: ['consolidation', 'energy', 'capacity', 'fidelity', 'relay', 'stability', 'structure', 'command', 'mastery', 'learning', 'cognition'], cats: ['logistic', 'director', 'architect'] })
});

const _M4I_SCALE_MATCH = Object.freeze({
  swarm: Object.freeze(['replication', 'expansion', 'collection', 'aggression', 'salvage']),
  condensed: Object.freeze(['consolidation', 'energy', 'fidelity', 'capacity', 'stability', 'cognition', 'command'])
});

// Concrete map entities / rule terms for R96 / A95 card rewrite audit (0 bare +X% filler cards)
const _M4I_CONCRETE_ENTITY_RE = /\b(core|relay|relays|vein|veins|deposit|deposits|wreck|wrecks|black-box|cache|caches|vent|vents|probe|probes|soldier|soldiers|explorer|explorers|logistic|logistics|director|directors|collector|collectors|architect|architects|trial|trials|terminator|recession|umbra|heliostat|capacitor|artery|arteries|chain|chains|pass|passes|choke|basalt|terrain|ridge|ridges|strait|straits|orbital|sky-scout|aberration|aberrations|revelation|insight|memory|archive|archival|nursery|nurseries|ping|gaze|quorum|solar|dust|storm|storms|fidelity|ratchet|twin|domino|surrender|assimilation|orientation|directive|directives|vortex|thermal|scavenger|cargo|haul|salvage|vertex|superlinear|rival|rivals|raiding|drift)\b/i;

function _m4iClampPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function _m4iCardMatchesDirection(card, dir) {
  if (!card) return false;
  const spec = _M4I_DIRECTION_MATCH[dir];
  if (!spec) return false;
  const tag = String(card.tag || '').toLowerCase();
  const cat = String(card.cat || '').toLowerCase();
  return spec.tags.includes(tag) || spec.cats.includes(cat);
}

function _m4iCardMatchesScale(card, scale) {
  if (!card) return false;
  const list = _M4I_SCALE_MATCH[scale];
  if (!list) return false;
  const tag = String(card.tag || '').toLowerCase();
  return list.includes(tag);
}

export function cardCountersFor(card) {
  if (!card) return 'swarm';
  const tag = String(card.tag || '').toLowerCase();
  const cat = String(card.cat || '').toLowerCase();
  if (card.effect?.thermalBall || card.effect?.chokeBonus || cat === 'soldier' || tag === 'aggression') {
    return card.effect?.thermalBall ? 'condensed' : 'swarm';
  }
  if (tag === 'consolidation' || tag === 'fidelity' || tag === 'capacity' || cat === 'director') {
    return 'condensed';
  }
  return 'swarm';
}

export function auditCardCatalogForFiller(catalog = GAME) {
  const pools = ['accumulationPool', 'hivemindPool', 'blueprintPool'];
  const offenders = [];
  let checked = 0;
  for (const pName of pools) {
    const list = catalog?.[pName];
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c) continue;
      checked++;
      const desc = String(c.desc || '');
      if (!_M4I_CONCRETE_ENTITY_RE.test(desc)) {
        offenders.push({ id: c.id, pool: pName, desc });
      }
    }
  }
  return { checked, fillerCount: offenders.length, offenders };
}

// ---- R105 / Q10: Progressive Disclosure Ladder (W1-W4+) ----
export function progressiveDisclosureStage(windowNum = 1) {
  const w = Math.max(1, Math.trunc(Number(windowNum) || 1));
  return {
    window: w,
    sun: true,
    core: true,
    scout: true,
    thinkingOverlay: w >= 2,
    modularRelays: w >= 3,
    sitedTrials: w >= 3,
    umbraEclipses: w >= 4,
    thermalSignatures: w >= 4,
    signalSpoof: w >= (GAME.m4Config?.spoofUnlockWindow ?? 4)
  };
}

export function isSignalSpoofUnlocked(eng) {
  const w = Math.max(1, Math.trunc(Number(eng?.windowNum) || 1));
  return w >= (GAME.m4Config?.spoofUnlockWindow ?? 4);
}

// ---- R105 / A93-01..02 / Q8 / Q9: Continuous Weighted Intel Matrix ----
export function newIntelMatrix(eng) {
  const rivalCount = Array.isArray(eng?.rivals) ? eng.rivals.length : 0;
  const size = Math.max(_M4I_MAX_FACTIONS, 1 + rivalCount);
  const data = new Float32Array(size * size);
  const recentlyLostScouts = new Uint8Array(size * size);
  const contacted = new Uint8Array(size * size);
  const lastObservedAt = new Float32Array(size * size);

  if (eng?.m4?.intelMatrix) {
    const rows = eng.m4.intelMatrix;
    for (let r = 0; r < rows.length && r < size; r++) {
      const row = rows[r];
      if (!row) continue;
      for (let c = 0; c < row.length && c < size; c++) {
        const v = _m4iClampPct(row[c]);
        data[r * size + c] = v;
        if (v > 0) contacted[r * size + c] = 1;
      }
    }
  }

  return {
    size,
    data,
    recentlyLostScouts,
    contacted,
    lastObservedAt,
    get(observer, target) {
      const o = Math.trunc(Number(observer) || 0);
      const t = Math.trunc(Number(target) || 0);
      if (o < 0 || o >= size || t < 0 || t >= size) return 0;
      return data[o * size + t];
    },
    set(observer, target, value) {
      const o = Math.trunc(Number(observer) || 0);
      const t = Math.trunc(Number(target) || 0);
      if (o < 0 || o >= size || t < 0 || t >= size) return 0;
      const clamped = _m4iClampPct(value);
      data[o * size + t] = clamped;
      if (clamped > 0) contacted[o * size + t] = 1;
      return clamped;
    },
    isRecentlyLost(observer, target) {
      const o = Math.trunc(Number(observer) || 0);
      const t = Math.trunc(Number(target) || 0);
      if (o < 0 || o >= size || t < 0 || t >= size) return false;
      return recentlyLostScouts[o * size + t] === 1;
    },
    isContacted(observer, target) {
      const o = Math.trunc(Number(observer) || 0);
      const t = Math.trunc(Number(target) || 0);
      if (o < 0 || o >= size || t < 0 || t >= size) return false;
      return contacted[o * size + t] === 1;
    }
  };
}

const _M4I_EMPTY_ARR = Object.freeze([]);

function _stepIntelFast(matrix, o, t, scouts, dens, stepDt, isExpansion, ionBlocked, expMult, decayRate) {
  const idx = o * matrix.size + t;
  const cur = matrix.data[idx];
  let next = cur;
  if (scouts > 0 && !ionBlocked) {
    const mult = isExpansion ? expMult : 1.0;
    const gain = scouts * (0.4 + 0.6 * dens) * 2.5 * mult * stepDt;
    next = Math.min(100, cur + gain);
    matrix.contacted[idx] = 1;
    matrix.recentlyLostScouts[idx] = 0;
    matrix.lastObservedAt[idx] += stepDt;
  } else {
    // Q8: -8 percentage points/s while unmonitored on [0, 100]
    next = Math.max(0, cur - decayRate * stepDt);
  }
  matrix.data[idx] = next;
  return next;
}

export function stepIntel(matrix, observer, target, {
  explorersWatching = 0,
  sectorDensity = 0.5,
  dt = 0.1,
  direction = null,
  ionBlocked = false
} = {}) {
  if (!matrix) return 0;
  const o = Math.trunc(Number(observer) || 0);
  const t = Math.trunc(Number(target) || 0);
  if (o < 0 || o >= matrix.size || t < 0 || t >= matrix.size) return 0;
  const stepDt = Math.max(0, Number(dt) || 0);
  const scouts = Math.max(0, Number(explorersWatching) || 0);
  const dens = Math.max(0, Math.min(1, Number(sectorDensity) || 0));
  const isExpansion = String(direction || '').toLowerCase() === 'expansion';
  const cfg = GAME.m4Config;
  const expMult = cfg?.expansionIntelMult ?? 1.35;
  const decayRate = cfg?.intelDecayPerSec ?? 8;
  return _stepIntelFast(matrix, o, t, scouts, dens, stepDt, isExpansion, Boolean(ionBlocked), expMult, decayRate);
}

function _killScoutsFast(matrix, o, t, lostClusters, killDropPts) {
  if (!matrix || o < 0 || o >= matrix.size || t < 0 || t >= matrix.size) return 0;
  const idx = o * matrix.size + t;
  const lost = lostClusters > 0 ? lostClusters : 0;
  const next = Math.max(0, matrix.data[idx] - lost * killDropPts);
  matrix.data[idx] = next;
  if (lost > 0) matrix.recentlyLostScouts[idx] = 1;
  return next;
}

export function killScouts(matrix, observer, target, { clusters = 1 } = {}) {
  if (!matrix) return 0;
  const o = Math.trunc(Number(observer) || 0);
  const t = Math.trunc(Number(target) || 0);
  if (o < 0 || o >= matrix.size || t < 0 || t >= matrix.size) return 0;
  const lost = Math.max(0, Math.trunc(Number(clusters) || 0));
  // Q8: -20 percentage points per lost scout cluster on [0, 100], clamped >= 0
  const dropPts = GAME.m4Config?.intelKillDropPts ?? 20;
  return _killScoutsFast(matrix, o, t, lost, dropPts);
}

// Q9: LIVE >= 70, PARTIAL 35-69, STALE < 35, SPOOFED when compromised / spoofed
export function intelState(intelPct, { recentlyLostScouts = false, spoofed = false } = {}) {
  if (spoofed || recentlyLostScouts) return 'SPOOFED';
  const pct = _m4iClampPct(intelPct);
  const liveMin = GAME.m4Config?.intelLiveMin ?? 70;
  const partialMin = GAME.m4Config?.intelPartialMin ?? 35;
  if (pct >= liveMin) return 'LIVE';
  if (pct >= partialMin) return 'PARTIAL';
  return 'STALE';
}

// ---- R105 / A93-03: Ultra-Minimalist Thinking Overlay Formatting ----
export function overlayLine({
  rival = 'RIVAL-01',
  intelPct = 0,
  contacted = false,
  recentlyLostScouts = false,
  spoofed = false,
  direction = '',
  scale = '',
  message = ''
} = {}) {
  if (!contacted) return null; // E105: uncontacted rivals hidden
  const pct = Math.round(_m4iClampPct(intelPct));
  const tier = intelState(pct, { recentlyLostScouts, spoofed });
  const dirUp = (direction || 'EXPANSION').toUpperCase();
  const scaleUp = (scale || 'SWARM').toUpperCase();
  let body = message;
  if (!body) {
    if (tier === 'SPOOFED') {
      body = 'SCOUTS LOST · SIGNAL COMPROMISED · INTENT UNCONFIRMED';
    } else if (tier === 'LIVE') {
      body = `${dirUp} / ${scaleUp} · ACTIVE SECTOR TRACKING`;
    } else if (tier === 'PARTIAL') {
      body = `${dirUp} / ${scaleUp} · PARTIAL TELEMETRY`;
    } else {
      body = 'SCOUTS LOST · INTENT UNCONFIRMED';
    }
  }
  return `${String(rival).toUpperCase()} [INTEL ${pct}% · ${tier}] · "${body}"`;
}

// ---- R100 / R105 / A90-07: Top-2 Genome Tells ----
export function tellsFor({ intelPct = 0, genome = null } = {}) {
  const minPct = GAME.m4Config?.intelMatchupMin ?? 50;
  if (_m4iClampPct(intelPct) < minPct) return [];
  const arr = (genome && genome.length >= 8) ? genome : [300, 250, 120, 80, 60, 40, 20, 10];
  const scored = [];
  for (let i = 0; i < INTEL_GENOME_AXES.length; i++) {
    const val = Number(arr[i]) || 0;
    scored.push({ axis: INTEL_GENOME_AXES[i], value: val, abs: Math.abs(val), idx: i });
  }
  scored.sort((a, b) => (b.abs - a.abs) || (a.idx - b.idx));
  return scored.slice(0, 2).map((s) => ({
    axis: s.axis,
    value: s.value,
    label: `${s.axis.toUpperCase()} ${s.value >= 0 ? '+' : ''}${s.value}`
  }));
}

// ---- R96 / R105 / A93-04 / A90-07: Intel-Gated Card Matchup Tags ----
export function matchupTagFor({
  intelPct = 0,
  scale = 'swarm',
  direction = '',
  rival = 'RIVAL',
  cardCounters = null
} = {}) {
  const pct = _m4iClampPct(intelPct);
  const minPct = GAME.m4Config?.intelMatchupMin ?? 50;
  if (pct < minPct) {
    return { text: 'INTEL INSUFFICIENT', visible: false, effective: null, intelPct: pct };
  }
  const rivalUp = String(rival || 'RIVAL').toUpperCase();
  const scaleUp = String(scale || 'swarm').toUpperCase();
  if (cardCounters) {
    const cLow = String(cardCounters).toLowerCase();
    const sLow = String(scale || '').toLowerCase();
    const dLow = String(direction || '').toLowerCase();
    const isEffective = cLow === sLow || (dLow.length > 0 && cLow === dLow);
    return {
      text: `${isEffective ? 'EFFECTIVE' : 'INEFFECTIVE'} VS ${rivalUp} (${scaleUp})`,
      visible: true,
      effective: isEffective,
      intelPct: pct
    };
  }
  return {
    text: `TRACKED VS ${rivalUp} (${scaleUp})`,
    visible: true,
    effective: null,
    intelPct: pct
  };
}

// ---- R105 / A93-05 / Q10: Signal Spoof (Equal Parity, 1/window, pierced at >= 85% or contact) ----
export function spoofRead(spoof, { intelPct = 0, contact = false } = {}) {
  if (!spoof) return { direction: null, scale: null, pierced: true, spoofed: false };
  const piercePct = GAME.m4Config?.spoofPierceIntel ?? 85;
  const pierced = Boolean(contact) || _m4iClampPct(intelPct) >= piercePct;
  if (pierced) {
    return {
      direction: spoof.realDirection ?? null,
      scale: spoof.realScale ?? null,
      pierced: true,
      spoofed: false
    };
  }
  return {
    direction: spoof.shownDirection ?? spoof.realDirection ?? null,
    scale: spoof.shownScale ?? spoof.realScale ?? null,
    pierced: false,
    spoofed: true
  };
}

export function spoofUsesLeft(eng, faction = 0) {
  const m = eng?.m4;
  const fac = Math.max(0, Math.min(_M4I_MAX_FACTIONS - 1, Math.trunc(Number(faction) || 0)));
  if (!m || !m.spoofUsed) return 1;
  return m.spoofUsed[fac] ? 0 : 1;
}

export function activateSignalSpoof(eng, faction = 0, { shownDirection = 'collection', shownScale = 'swarm' } = {}) {
  const m = eng?.m4;
  if (!m || !m.enabled) return { ok: false, reason: 'm4_disabled' };
  if (!isSignalSpoofUnlocked(eng)) return { ok: false, reason: 'locked_until_w4' };
  const fac = Math.max(0, Math.min(_M4I_MAX_FACTIONS - 1, Math.trunc(Number(faction) || 0)));
  if (spoofUsesLeft(eng, fac) <= 0) return { ok: false, reason: 'no_uses_left' };
  const realDirection = fac === 0 ? (eng.windowDirective || 'collection') : (eng.rivals?.[fac - 1]?.directive || 'collection');
  const realScale = m.factionScales?.[fac] || 'swarm';
  const dir = _M4I_DIRECTIONS.includes(shownDirection) ? shownDirection : 'collection';
  const scl = _M4I_SCALES.includes(shownScale) ? shownScale : realScale;
  m.spoofUsed[fac] = 1;
  m.activeSpoofs[fac] = {
    realDirection,
    realScale,
    shownDirection: dir,
    shownScale: scl,
    windowNum: eng.windowNum || 1
  };
  return { ok: true, spoof: m.activeSpoofs[fac] };
}

// ---- R96 / A84-01 / A90-01 / E105: Orientation Commit & Intel Brief ----
export function commitOrientation(eng, faction = 0, { direction = 'collection', scale = 'swarm' } = {}) {
  const m = eng?.m4;
  if (!m || !m.enabled) return { locked: false };
  const fac = Math.max(0, Math.min(_M4I_MAX_FACTIONS - 1, Math.trunc(Number(faction) || 0)));
  const win = Math.max(1, Math.trunc(Number(eng.windowNum) || 1));
  if (!m.orientationLocked) m.orientationLocked = new Int32Array(_M4I_MAX_FACTIONS);
  if (!m.factionDirections) m.factionDirections = new Array(_M4I_MAX_FACTIONS).fill('collection');

  if (m.orientationLocked[fac] === win) {
    throw new Error(`Orientation is locked for hive ${fac} in window ${win}`);
  }

  const dir = _M4I_DIRECTIONS.includes(String(direction).toLowerCase()) ? String(direction).toLowerCase() : 'collection';
  const scl = _M4I_SCALES.includes(String(scale).toLowerCase()) ? String(scale).toLowerCase() : 'swarm';

  m.orientationLocked[fac] = win;
  m.factionDirections[fac] = dir;
  m.factionScales[fac] = scl;
  if (fac === 0) {
    m.swarmScale = scl;
    eng.windowDirective = dir;
    eng.directiveLocked = true;
    eng.directivePrompt = false;
  } else if (eng.rivals?.[fac - 1]) {
    eng.rivals[fac - 1].directive = dir;
  }
  return { locked: true, windowNum: win, faction: fac, direction: dir, scale: scl };
}

export function orientationBrief(eng) {
  const win = Math.max(1, Math.trunc(Number(eng?.windowNum) || 1));
  const m = eng?.m4;
  const disclosure = progressiveDisclosureStage(win);

  // E105: Window 1 leaks zero rival fog intel
  if (win <= 1 || !m || !m.enabled) {
    return {
      windowNum: win,
      rivals: [],
      skyForecast: m?.sky || null,
      faultForecast: m?.faultForecast || null,
      frostLosses: m?.lastWindowFrostLosses || 0,
      disclosure
    };
  }

  const rivalsOut = [];
  const rivals = Array.isArray(eng.rivals) ? eng.rivals : [];
  for (let i = 0; i < rivals.length; i++) {
    const rv = rivals[i];
    if (!rv || !rv.alive) continue;
    const fac = rv.id || (i + 1);
    const pct = m.intelTracker ? m.intelTracker.get(0, fac) : (m.intelMatrix?.[0]?.[fac] || 0);
    const contacted = m.intelTracker ? m.intelTracker.isContacted(0, fac) : (pct > 0 || Boolean(rv.lastSeen));
    if (!contacted) continue; // E105: hide uncontacted rivals

    const recentlyLost = m.intelTracker ? m.intelTracker.isRecentlyLost(0, fac) : false;
    const activeSpoof = m.activeSpoofs?.[fac] || null;
    const read = activeSpoof
      ? spoofRead(activeSpoof, { intelPct: pct, contact: Boolean(rv.inCombatWithPlayer) })
      : { direction: rv.directive || 'collection', scale: m.factionScales?.[fac] || 'swarm', pierced: true, spoofed: false };

    const state = intelState(pct, { recentlyLostScouts: recentlyLost, spoofed: read.spoofed });
    const tells = tellsFor({ intelPct: pct, genome: m.policyGenomes?.[fac] });
    rivalsOut.push({
      id: fac,
      name: rv.name || `RIVAL-0${fac}`,
      intelPct: Math.round(pct),
      state,
      direction: read.direction,
      scale: read.scale,
      tells,
      spoofed: read.spoofed
    });
  }

  rivalsOut.sort((a, b) => b.intelPct - a.intelPct);
  return {
    windowNum: win,
    rivals: rivalsOut,
    skyForecast: m.sky || null,
    faultForecast: m.faultForecast || null,
    frostLosses: m.lastWindowFrostLosses || 0,
    disclosure
  };
}

// ---- R96 / Q3 / A84-02: Pick 2 of 5 Draft Pool (4 weighted + 1 unweighted off-Direction at +1 rarity) ----
function _m4iWeightedPickOne(candidates, weights, rngFn) {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i];
  if (total <= 0) return 0;
  let roll = rngFn() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return candidates.length - 1;
}

export function buildDraftPool(eng, poolName = 'accumulation', { direction, scale, weight } = {}) {
  const dir = _M4I_DIRECTIONS.includes(String(direction || eng?.windowDirective || '').toLowerCase())
    ? String(direction || eng?.windowDirective).toLowerCase()
    : 'collection';
  const scl = _M4I_SCALES.includes(String(scale || eng?.m4?.swarmScale || '').toLowerCase())
    ? String(scale || eng?.m4?.swarmScale).toLowerCase()
    : 'swarm';
  const orientationWeight = Number.isFinite(Number(weight)) && Number(weight) > 0
    ? Number(weight)
    : (GAME.m4Config?.draftOrientationWeight ?? DRAFT_ORIENTATION_WEIGHT);

  const catalogKey = poolName === 'hivemind' ? 'hivemindPool' : (poolName === 'blueprint' ? 'blueprintPool' : 'accumulationPool');
  const baseSrc = Array.isArray(GAME[catalogKey]) ? GAME[catalogKey] : GAME.accumulationPool;
  const spaceUnlocked = Boolean(eng?.space?.unlocked);
  const spacePool = (spaceUnlocked && GAME.spaceCards && Array.isArray(GAME.spaceCards[poolName]))
    ? GAME.spaceCards[poolName]
    : null;
  const m25Pool = (eng?.m25?.enabled && GAME.m25StrainCards && Array.isArray(GAME.m25StrainCards[poolName]))
    ? GAME.m25StrainCards[poolName]
    : null;
  let source = spaceUnlocked
    ? baseSrc.filter((c) => c && !(c.era === 'early' && !c.spaceCard))
    : baseSrc;
  if (spacePool) source = source.concat(spacePool);
  if (m25Pool) source = source.concat(m25Pool);
  const rngFn = typeof eng?.rng?.draft === 'function' ? eng.rng.draft : Math.random;

  const ownedUnique = eng?.ownedUniqueIds;
  const cardRanks = eng?.m2?.cardRanks;
  const eligible = (ownedUnique || cardRanks)
    ? source.filter((c) => {
        if (!c) return false;
        if (!spaceUnlocked && c.spaceCard) return false;
        if (c.unique && ownedUnique && ownedUnique.has(c.id)) return false;
        if (cardRanks) {
          const maxRank = c.maxRank || (c.unique ? 1 : 3);
          if ((cardRanks[c.id] || 0) >= maxRank) return false;
        }
        return true;
      })
    : source;
  const remaining = (eligible.length >= 5 ? eligible : source).slice();
  const offered = [];

  // Top scouted rival for live matchup tags
  const brief = eng ? orientationBrief(eng) : { rivals: [] };
  const topRival = brief.rivals[0] || null;

  // 1. 4 weighted slots modestly favoring (Direction, Scale)
  const dirOnlyWeight = 1.0 + (orientationWeight - 1.0) * 0.75;
  const scaleOnlyWeight = 1.0 + (orientationWeight - 1.0) * 0.35;
  for (let slot = 0; slot < 4 && remaining.length > 0; slot++) {
    const weights = remaining.map((c) => {
      const dirMatch = _m4iCardMatchesDirection(c, dir);
      const scaleMatch = _m4iCardMatchesScale(c, scl);
      if (dirMatch && scaleMatch) return orientationWeight;
      if (dirMatch) return dirOnlyWeight;
      if (scaleMatch) return scaleOnlyWeight;
      return 1.0;
    });
    const pickIdx = _m4iWeightedPickOne(remaining, weights, rngFn);
    const raw = remaining.splice(pickIdx, 1)[0];
    const baseRarity = _M4I_RARITY_TO_NUM[raw.rarity] ?? 1;
    const counters = cardCountersFor(raw);
    offered.push({
      ...raw,
      baseRarity,
      rarity: baseRarity,
      rarityLabel: raw.rarity || 'Core',
      weighted: true,
      offDirection: false,
      onDirection: _m4iCardMatchesDirection(raw, dir),
      cardCounters: counters,
      matchupTag: topRival
        ? matchupTagFor({ intelPct: topRival.intelPct, scale: topRival.scale, direction: topRival.direction, rival: topRival.name, cardCounters: counters })
        : matchupTagFor({ intelPct: 0 })
    });
  }

  // 2. 1 unweighted off-Direction slot at +1 rarity for organic pivots (R96)
  const offCandidates = remaining.filter((c) => !_m4iCardMatchesDirection(c, dir));
  const offPool = offCandidates.length > 0 ? offCandidates : remaining;
  if (offPool.length > 0) {
    const offIdx = Math.floor(rngFn() * offPool.length);
    const raw = offPool[offIdx];
    const baseRarity = _M4I_RARITY_TO_NUM[raw.rarity] ?? 1;
    const bumped = baseRarity + 1;
    const counters = cardCountersFor(raw);
    offered.push({
      ...raw,
      baseRarity,
      rarity: bumped,
      rarityLabel: _M4I_NUM_TO_RARITY[Math.min(_M4I_NUM_TO_RARITY.length - 1, bumped)] || 'Rare',
      weighted: false,
      offDirection: true,
      onDirection: false,
      cardCounters: counters,
      matchupTag: topRival
        ? matchupTagFor({ intelPct: topRival.intelPct, scale: topRival.scale, direction: topRival.direction, rival: topRival.name, cardCounters: counters })
        : matchupTagFor({ intelPct: 0 })
    });
  }

  return {
    poolName,
    direction: dir,
    scale: scl,
    orientationWeight,
    offered,
    picksAllowed: 2,
    rerollsLeft: 1
  };
}

// ---- R105 / A93-06: Build <= 3 Live Thinking Overlay Lines (Self + Top Scouted Rivals) ----
export function buildThinkingOverlayLines(eng) {
  const m = eng?.m4;
  if (!m || !m.enabled) return [];
  const dir = (eng.windowDirective || 'collection').toUpperCase();
  const scale = (m.swarmScale || 'swarm').toUpperCase();
  const activeRelays = Array.isArray(m.modularRelays) ? m.modularRelays.filter((r) => r && r.powered !== false).length : 0;
  const phaseUp = (eng.phase || 'accumulation').toUpperCase();
  const lines = [
    {
      kind: 'self',
      tier: 'SELF',
      text: `SELF · ${dir} / ${scale} · PHASE ${phaseUp} · RELAYS ${activeRelays} ONLINE`
    }
  ];

  // Up to 2 top contacted rivals so total rendered lines <= 3 (A93-06)
  const rivals = Array.isArray(eng.rivals) ? eng.rivals : [];
  const candidates = [];
  for (let i = 0; i < rivals.length; i++) {
    const rv = rivals[i];
    if (!rv || !rv.alive) continue;
    const fac = rv.id || (i + 1);
    const pct = m.intelTracker ? m.intelTracker.get(0, fac) : (m.intelMatrix?.[0]?.[fac] || 0);
    const contacted = m.intelTracker ? m.intelTracker.isContacted(0, fac) : (pct > 0 || Boolean(rv.lastSeen));
    if (!contacted) continue;
    const recentlyLost = m.intelTracker ? m.intelTracker.isRecentlyLost(0, fac) : false;
    const activeSpoof = m.activeSpoofs?.[fac] || null;
    const read = activeSpoof
      ? spoofRead(activeSpoof, { intelPct: pct, contact: Boolean(rv.inCombatWithPlayer) })
      : { direction: rv.directive || 'collection', scale: m.factionScales?.[fac] || 'swarm', spoofed: false };
    const lineText = overlayLine({
      rival: rv.name || `RIVAL-0${fac}`,
      intelPct: pct,
      contacted: true,
      recentlyLostScouts: recentlyLost,
      spoofed: read.spoofed,
      direction: read.direction,
      scale: read.scale
    });
    if (lineText) {
      candidates.push({
        pct,
        kind: 'rival',
        tier: intelState(pct, { recentlyLostScouts: recentlyLost, spoofed: read.spoofed }),
        text: lineText
      });
    }
  }
  candidates.sort((a, b) => b.pct - a.pct);
  for (let i = 0; i < Math.min(2, candidates.length); i++) {
    lines.push(candidates[i]);
  }
  return lines;
}

// ---- R105 / A94: Late-Game Domino Collapse (>= 65% dominance -> R34 Vassalage) ----
export function evaluateDominoCollapse(eng, {
  dominancePct = null,
  collapseThreshold = 0.25
} = {}) {
  const m = eng?.m4;
  if (!m || !m.enabled) return { triggered: false, vassalizedIds: [] };
  const domReq = GAME.m4Config?.dominoDominancePct ?? 65;
  const dom = dominancePct !== null && Number.isFinite(Number(dominancePct))
    ? Number(dominancePct)
    : (typeof eng.getPlanetControlPct === 'function' ? eng.getPlanetControlPct() : 0);

  if (!m.rivalCollapseWindows) m.rivalCollapseWindows = new Int32Array(_M4I_MAX_FACTIONS);
  const vassalizedIds = [];
  if (dom < domReq) {
    m.rivalCollapseWindows.fill(0);
    return { triggered: false, dominancePct: dom, vassalizedIds };
  }

  const rivals = Array.isArray(eng.rivals) ? eng.rivals : [];
  const playerProbes = Math.max(1, eng.playerProbeCount || 1);
  for (let i = 0; i < rivals.length; i++) {
    const rv = rivals[i];
    if (!rv || !rv.alive || rv.disposition === 'vassal' || rv.disposition === 'merged') continue;
    const fac = rv.id || (i + 1);
    const probeRatio = (rv.probes || 0) / playerProbes;
    const relayScore = (rv.relays ? rv.relays.length : 0) * 0.1;
    const strength = probeRatio + relayScore;
    if (strength < collapseThreshold) {
      m.rivalCollapseWindows[fac] = (m.rivalCollapseWindows[fac] || 0) + 1;
      if (m.rivalCollapseWindows[fac] >= 1) {
        rv.disposition = 'vassal';
        rv.raidTarget = null;
        vassalizedIds.push(fac);
        if (typeof eng.logEvent === 'function') {
          eng.logEvent(`DOMINO COLLAPSE · ${rv.name || `RIVAL-${fac}`} ENTERED VASSALAGE (${Math.round(dom)}% DOMINANCE)`, rv.x || 0, rv.y || 0);
        }
      }
    } else {
      m.rivalCollapseWindows[fac] = 0;
    }
  }
  return { triggered: vassalizedIds.length > 0, dominancePct: dom, vassalizedIds };
}

// ---- R105: Live O(rivals) Scouting Integration (fed by stepM4Tick single pass, < 0.01 ms/step) ----
export function stepM4Scouting(eng, dt) {
  const m = eng?.m4;
  if (!m || !m.enabled || !m.intelTracker) return;
  const rivals = Array.isArray(eng.rivals) ? eng.rivals : _M4I_EMPTY_ARR;
  if (rivals.length === 0) return;
  const watch = m._scoutWatchCounts;
  const prev = m._prevScoutWatchCounts;
  if (!watch || !prev) return;
  const expCounts = m._scoutExplorerCounts;
  const prevExpCounts = m._prevScoutExplorerCounts;
  const tracker = m.intelTracker;
  const stepDt = Math.max(0, Number(dt) || 0);
  const cfg = GAME.m4Config;
  const expMult = cfg?.expansionIntelMult ?? 1.35;
  const decayRate = cfg?.intelDecayPerSec ?? 8;
  const partialMin = cfg?.intelPartialMin ?? 35;
  const killDropPts = cfg?.intelKillDropPts ?? 20;

  const hiveCount = Math.min(_M4I_MAX_FACTIONS, 1 + rivals.length);
  for (let obs = 0; obs < hiveCount; obs++) {
    const obsDir = obs === 0 ? (eng.windowDirective || 'collection') : (rivals[obs - 1]?.directive || 'collection');
    const isExpansion = obsDir === 'expansion' || obsDir === 'EXPANSION';
    const curExp = expCounts ? expCounts[obs] : 0;
    const prevExp = prevExpCounts ? prevExpCounts[obs] : 0;
    const hasExpTracking = Boolean(expCounts && prevExpCounts);
    const expLost = (hasExpTracking && prevExp > 0 && curExp < prevExp) ? (prevExp - curExp) : 0;
    const row = m.intelMatrix[obs];
    for (let tgt = 0; tgt < hiveCount; tgt++) {
      if (obs === tgt) continue;
      const key = obs * _M4I_MAX_FACTIONS + tgt;
      const curWatch = watch[key];
      const prevWatch = prev[key];
      if (prevWatch > 0 && curWatch < prevWatch && (!hasExpTracking || expLost > 0)) {
        const rawDrop = Math.max(1, Math.floor((prevWatch - curWatch + 1) / 2));
        const lostClusters = hasExpTracking ? Math.min(expLost, rawDrop) : rawDrop;
        const afterKill = _killScoutsFast(tracker, obs, tgt, lostClusters, killDropPts);
        if (obs === 0 && afterKill < partialMin && eng.phase === 'accumulation' && m.interruptBus) {
          const tgtRival = tgt > 0 ? rivals[tgt - 1] : null;
          const rx = Number.isFinite(tgtRival?.x) ? tgtRival.x : 0;
          const ry = Number.isFinite(tgtRival?.y) ? tgtRival.y : 0;
          const evt = m._interruptEvt || (m._interruptEvt = { scope: 'planet', priority: 4, eventId: 0, coord: 0, coordY: 0, label: '' });
          evt.scope = 'planet';
          evt.priority = 4;
          evt.eventId = 400 + tgt;
          evt.coord = rx;
          evt.coordY = ry;
          evt.label = 'SCOUT NETWORK COMPROMISED';
          const iOpts = m._interruptOpts || (m._interruptOpts = { autoCycle: false, modalOpen: false });
          iOpts.autoCycle = Boolean(eng.autoCycle);
          iOpts.modalOpen = Boolean(eng._uiModalOpen);
          m.interruptBus.offer(evt, Math.round((eng.totalTime || 0) * 10), iOpts);
        }
      }
      const nextVal = _stepIntelFast(tracker, obs, tgt, curWatch, curWatch > 0 ? 0.5 : 0, stepDt, isExpansion, false, expMult, decayRate);
      if (row && tgt < row.length) {
        row[tgt] = nextVal;
      }
      prev[key] = curWatch;
    }
    if (prevExpCounts) prevExpCounts[obs] = curExp;
  }
}
