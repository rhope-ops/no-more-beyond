// M2.5 M4 (Wave A5.3d) R87 replay UI logic: live input capture, export, isolated in-memory playback at 1x-8x.
// Pure module. It never reads or writes localStorage (E88): the caller injects the engine factory.
// Playback runs one fixed 0.1 s sim step per tick, so the final state hash is identical at every speed.
import { GAME } from '../catalog.js';
import { createReplayRecorder, recordReplayInput, validateReplayPayload } from '../sim/m25_engines.js';

export const RI = Object.freeze({
  PING: 1, CLEAR_PING: 2, DIRECTIVE: 3, SPEED: 4, RISK: 5, PRIORITY: 6,
  PICK_CARD: 7, CONFIRM_POOLS: 8, REROLL: 9, DORMANCY: 10, COLLAPSE: 11, MIRACLE: 12, SKIP_INTRO: 13,
  // S2 player inputs and gambits (R87): a/b = encodeXY for the world-point inputs; GAMBIT a = index in GAME.gambits
  FOCAL: 14, QUORUM: 15, AVATAR: 16, REABSORB: 17, CHAIN: 18, SLING: 19, GAMBIT: 20
});
// World-point inputs and the engine method each one replays (faction 0, world coords as placePriorityPing)
const XY_INPUT = Object.freeze({ 14: 'toggleFocalCoherence', 15: 'openQuorumCall', 16: 'manifestAvatar', 18: 'growLivingChain' });
const NO_ARG_INPUT = Object.freeze({ 17: 'reabsorbPlayerAvatar', 19: 'triggerPlayerWhipSling' });
export const REPLAY_BYTES_CAP = 25600;
export const REPLAY_FILE_EXT = '.nmb-replay.json';

const POOLS = Object.freeze(['accumulation', 'hivemind', 'blueprint']);
const MIRACLE = Object.freeze(['archive', 'autonomy', 'field']);
const COLLAPSE = Object.freeze(['assimilate', 'dismantle']);
// Inputs that answer a prompt are applied in order when that prompt is open, not by tick.
const GATED = new Set([RI.DIRECTIVE, RI.PICK_CARD, RI.CONFIRM_POOLS, RI.REROLL, RI.COLLAPSE, RI.MIRACLE]);

export function encodeXY(x, y) {
  const qx = Math.round(Math.max(-1, Math.min(1, Number.isFinite(x) ? x : 0)) * 10000);
  const qy = Math.round(Math.max(-1, Math.min(1, Number.isFinite(y) ? y : 0)) * 10000) + 10000;
  return { a: qx, b: qy };
}

export function decodeXY(a, b) {
  return { x: (a | 0) / 10000, y: ((b | 0) - 10000) / 10000 };
}

export function sanitizeReplayConfig(cfg) {
  const src = cfg && typeof cfg === 'object' ? cfg : {};
  const out = {};
  for (const k of ['worldSize', 'rivalAggression', 'richness', 'stormRate', 'volatility', 'decayRate', 'playerSpecies', 'systemSize', 'm25', 'm4', 'maxProbes', 'hwTier', 'reducedMotion']) {
    const v = src[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string' && v.length <= 32) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

export function engineReplayTick(engine) {
  return Math.max(0, Math.round((engine && Number.isFinite(engine.totalTime) ? engine.totalTime : 0) * 10));
}

// --- Live capture ---
export function createReplayCapture(engine, extra = {}) {
  const muts = engine && engine.m25 && Array.isArray(engine.m25.mutators) ? engine.m25.mutators : [];
  const rec = createReplayRecorder(engine ? engine.seed : 0, muts);
  rec.config = sanitizeReplayConfig(engine ? engine.config : {});
  if (typeof extra.hwTier === 'string') rec.hwTier = extra.hwTier;
  if (Number.isFinite(extra.maxProbes)) rec.maxProbes = extra.maxProbes | 0;
  return { rec, bytes: JSON.stringify(rec).length, full: false };
}

// Adds one input. Returns false and sets `full` once the 25 KB / 2000-input cap is reached.
export function captureInput(cap, engine, type, a = 0, b = 0) {
  if (!cap || cap.full) return false;
  const tick = engineReplayTick(engine);
  const add = JSON.stringify([tick, type | 0, a | 0, b | 0]).length + 1;
  if (cap.bytes + add > REPLAY_BYTES_CAP - 64) {
    cap.full = true;
    return false;
  }
  if (!recordReplayInput(cap.rec, tick, type | 0, a | 0, b | 0)) {
    cap.full = true;
    return false;
  }
  cap.bytes += add;
  return true;
}

export const poolIndex = (name) => POOLS.indexOf(name);
export const miracleIndex = (name) => MIRACLE.indexOf(name);
export const collapseIndex = (name) => COLLAPSE.indexOf(name);
export const directiveIndex = (id) => GAME.directives.findIndex((d) => d.id === id);
export const gambitIndex = (id) => (Array.isArray(GAME.gambits) ? GAME.gambits.findIndex((g) => g.id === id) : -1);

export function exportReplayJson(cap) {
  return JSON.stringify(cap && cap.rec ? cap.rec : {});
}

// --- Import (E87 clean notice) ---
export const REPLAY_NOTICES = Object.freeze({
  version_mismatch: 'THIS REPLAY IS FROM A DIFFERENT GAME VERSION. THE GAME CANNOT PLAY IT.',
  too_large: 'THIS REPLAY FILE IS TOO LARGE. THE LIMIT IS 25 KB.',
  invalid_json: 'THIS FILE IS NOT A REPLAY FILE.',
  parse_error: 'THIS FILE IS NOT A REPLAY FILE.',
  malformed: 'THIS REPLAY FILE IS DAMAGED.'
});

export function importReplay(raw) {
  const v = validateReplayPayload(raw);
  if (!v.ok) return { ok: false, reason: v.reason, notice: REPLAY_NOTICES[v.reason] || REPLAY_NOTICES.malformed };
  const inputs = [];
  for (const row of v.data.inputs) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const t = Number(row[0]);
    const ty = Number(row[1]);
    if (!Number.isFinite(t) || !Number.isFinite(ty)) continue;
    inputs.push([Math.max(0, t | 0), ty | 0, Number(row[2]) | 0, Number(row[3]) | 0]);
  }
  return {
    ok: true,
    data: {
      m25Version: v.data.m25Version,
      seed: v.data.seed >>> 0,
      mutators: Array.isArray(v.data.mutators) ? v.data.mutators.filter((m) => typeof m === 'string').slice(0, 8) : [],
      config: sanitizeReplayConfig(v.data.config),
      hwTier: typeof v.data.hwTier === 'string' ? v.data.hwTier : null,
      maxProbes: Number.isFinite(v.data.maxProbes) ? v.data.maxProbes | 0 : null,
      inputs
    }
  };
}

// --- Isolated playback ---
// makeEngine(seed, config, mutators) returns a fresh engine that is not bound to the live save.
export function createReplayPlayer(data, makeEngine) {
  const cfg = { ...(data.config || {}) };
  if (Number.isFinite(data.maxProbes)) cfg.maxProbes = data.maxProbes;
  if (typeof data.hwTier === 'string') cfg.hwTier = data.hwTier;
  const engine = makeEngine(data.seed >>> 0, cfg, data.mutators || []);
  const timed = [];
  const gated = [];
  for (const row of data.inputs || []) (GATED.has(row[1]) ? gated : timed).push(row);
  timed.sort((p, q) => p[0] - q[0]);
  return { engine, timed, gated, ti: 0, gi: 0, steps: 0, speed: 1, paused: false, done: false };
}

function nextGated(pl, types) {
  const row = pl.gated[pl.gi];
  return row && types.includes(row[1]) ? row : null;
}

function applyTimed(engine, row) {
  const [, type, a, b] = row;
  if (type === RI.PING) {
    const p = decodeXY(a, b >> 2);
    engine.placePriorityPing(p.x, p.y, b & 3);
  } else if (type === RI.CLEAR_PING) {
    const p = decodeXY(a, b);
    engine.removePingAt(p.x, p.y);
  } else if (type === RI.SPEED) {
    engine.setSpeed(a);
  } else if (type === RI.RISK) {
    engine.setDoctrine(a, engine.priorityIdx);
  } else if (type === RI.PRIORITY) {
    engine.setDoctrine(engine.riskIdx, a);
  } else if (type === RI.DORMANCY) {
    engine.forceDormancy();
  } else if (type === RI.SKIP_INTRO) {
    engine.skipIntro();
  } else if (XY_INPUT[type]) {
    // Guarded: an engine without the method (an older build) skips the row instead of throwing
    const fn = engine[XY_INPUT[type]];
    if (typeof fn === 'function') {
      const p = decodeXY(a, b);
      fn.call(engine, p.x, p.y);
    }
  } else if (NO_ARG_INPUT[type]) {
    const fn = engine[NO_ARG_INPUT[type]];
    if (typeof fn === 'function') fn.call(engine);
  } else if (type === RI.GAMBIT) {
    const g = Array.isArray(GAME.gambits) ? GAME.gambits[a] : null;
    if (g && typeof engine.activateGambit === 'function') engine.activateGambit(g.id);
  }
}

// Answers open prompts from the gated queue, or with the deterministic default when the queue has no answer.
function resolvePrompts(pl) {
  const e = pl.engine;
  if (e.phase === 'contemplation' && e.directivePrompt && !e.directiveLocked) {
    const row = nextGated(pl, [RI.DIRECTIVE]);
    const d = row ? GAME.directives[row[2]] : null;
    if (row) pl.gi++;
    e.chooseDirective(d ? d.id : (e.windowDirective || GAME.directives[0].id));
  }
  if (e.phase === 'introspection') {
    let row;
    while ((row = nextGated(pl, [RI.PICK_CARD, RI.REROLL]))) {
      pl.gi++;
      const pool = POOLS[row[2]];
      if (!pool) continue;
      if (row[1] === RI.PICK_CARD) e.pickPoolCard(pool, row[3]);
      else e.rerollPoolCard(pool, row[3]);
    }
    if (nextGated(pl, [RI.CONFIRM_POOLS])) pl.gi++;
    for (const pool of POOLS) {
      const list = (e.introspectionPools && e.introspectionPools[pool]) || [];
      const picks = (e.introspectionPicks && e.introspectionPicks[pool]) || [];
      const need = Math.min(2, list.length);
      for (let s = 0; s < list.length && picks.length < need; s++) if (!picks.includes(s)) e.pickPoolCard(pool, s);
    }
    e.confirmIntrospectionPools();
  }
  if (e.collapsePrompt) {
    const row = nextGated(pl, [RI.COLLAPSE]);
    if (row) pl.gi++;
    e.resolveCollapseChoice(COLLAPSE[row ? row[2] : 0] || COLLAPSE[0]);
  }
  if (e.miraclePrompt) {
    const row = nextGated(pl, [RI.MIRACLE]);
    if (row) pl.gi++;
    e.resolveMiracleChoice(MIRACLE[row ? row[2] : 0] || MIRACLE[0]);
  }
  // Skip gated rows that no prompt can use any more, so the queue never blocks.
  while (pl.gi < pl.gated.length && pl.gated[pl.gi][1] === RI.CONFIRM_POOLS && e.phase !== 'introspection') pl.gi++;
}

export function stepReplayOnce(pl) {
  if (!pl || pl.done) return false;
  const e = pl.engine;
  const tick = pl.steps;
  while (pl.ti < pl.timed.length && pl.timed[pl.ti][0] <= tick) applyTimed(e, pl.timed[pl.ti++]);
  resolvePrompts(pl);
  const dt = GAME.m25Ux.replay.fixedDt;
  const spd = e.phase === 'accumulation' ? Math.max(1, e.speedMult || 1) : 1;
  e.step(dt / spd, 0);
  pl.steps++;
  return true;
}

// Steps for one rendered frame: speed 1..8 = sim steps per frame (capped).
export function advanceReplay(pl, endTick = Infinity) {
  if (!pl || pl.paused || pl.done) return 0;
  const n = Math.min(GAME.m25Ux.replay.maxStepsPerFrame, Math.max(1, pl.speed | 0));
  let k = 0;
  for (; k < n && pl.steps < endTick; k++) stepReplayOnce(pl);
  if (pl.steps >= endTick) pl.done = true;
  return k;
}

export function setReplaySpeed(pl, speed) {
  const speeds = GAME.m25Ux.replay.speeds;
  pl.speed = speeds.includes(speed) ? speed : speeds[0];
  return pl.speed;
}

export function replayEndTick(data) {
  let last = 0;
  for (const row of (data && data.inputs) || []) if (row[0] > last) last = row[0];
  return last + 600; // play 60 s past the last input
}

// FNV-1a hash over core sim state for the A76 bit-identical check.
export function replayStateHash(engine) {
  let h = 0x811c9dc5;
  const mix = (v) => {
    const s = String(v);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  mix(engine.totalTime.toFixed(6));
  mix(engine.phase);
  mix(engine.windowNum);
  mix(engine.playerProbeCount);
  mix(engine.remainingPlanetMass);
  mix(engine.coreHp);
  mix(engine.pings ? engine.pings.length : 0);
  const hw = Math.min(engine.maxProbes || 0, engine._highWaterSlot || 0);
  for (let i = 0; i < hw; i++) {
    if (!engine.alive[i]) continue;
    mix(i);
    mix(engine.px[i]);
    mix(engine.py[i]);
  }
  if (engine.m25 && engine.m25.enabled) mix(engine.m25.tick);
  return h >>> 0;
}
