// Live-page sim scheduling and new-world config for src/main.js (pure: no DOM, so node tests drive it).
// - liveWorldConfig: each new world on the playable page runs M2.5 unless its config sets m25 (GAME.m25Live).
// - Fixed-step clock: the engine always advances in GAME.pacing.simStepSec game-second steps (10 Hz at 1x),
//   at most GAME.pacing.maxSimStepsPerFrame per screen frame, so the 0.5 s swarm systems (_tickSeq % 5)
//   run every 0.5 s of game time at any frame rate and speed.
import { GAME } from './catalog.js';
import { applyTierToConfig, resolveActiveTier, loadTierChoice } from './ux/hw_tier_pref.js';

// boot (optional, the first world at page load, before the M2.5 HUD exists): { hwProfile, storage, reducedMotion }
// applies the R62-HW probe tier and reduced motion that m25Hud.newWorldConfig applies to later worlds.
export function liveWorldConfig(cfg, boot = null) {
  const base = cfg || GAME.presets.standard;
  const out = typeof base.m25 === 'boolean' ? base : { ...base, m25: Boolean(GAME.m25Live) };
  if (!boot || out.m25 !== true) return out;
  const tiered = applyTierToConfig(out, resolveActiveTier(boot.hwProfile || 'Mid', loadTierChoice(boot.storage)));
  if (boot.reducedMotion) tiered.reducedMotion = true;
  return tiered;
}

// Next World keeps the finished world's M2.5 state: an old flag-off world stays flag-off.
export function nextWorldConfig(engine) {
  return { ...engine.config, m25: Boolean(engine.m25 && engine.m25.enabled) };
}

// While GAME.m25Live is false, a save with M2.5 on is copied to a backup key and a fresh M2.5-off world starts.
// If the backup write fails, the loaded engine stays untouched (zero data loss).
export function archiveM25SaveIfDisabled(loadRes, storage, {
  saveKey = GAME.saveKey,
  createFresh,
  m25Live = Boolean(GAME.m25Live),
  now = Date.now
} = {}) {
  let engine = loadRes && loadRes.engine ? loadRes.engine : null;
  if (!loadRes || loadRes.status !== 'loaded' || !loadRes.raw || m25Live || !engine || !engine.m25 || !engine.m25.enabled) {
    return { engine, archived: false, backupKey: null };
  }
  const backupKey = `${saveKey}.m25-backup-${now()}`;
  try {
    storage.setItem(backupKey, loadRes.raw);
    const fresh = createFresh();
    storage.setItem(saveKey, fresh.serialize());
    return { engine: fresh, archived: true, backupKey };
  } catch (_) {
    return { engine: loadRes.engine, archived: false, backupKey: null };
  }
}

// Render interpolation state (read by src/renderer.js as renderer.simInterp; read-only for the sim, so every step
// stays bit-identical). Regular probes are drawn between their position before the frame's last step (px/py,
// stamped with seq) and the current one; swarm64k probes extrapolate in PROBE_VS by subTick game seconds.
export function createSimClock() {
  return {
    acc: 0,
    interp: {
      engine: null, seq: 1, alpha: 1, subTick: 0, px: null, py: null, stamp: null,
      at(engine, i) { return interpProbe(this, engine, i); } // the renderer calls this (no import: keeps the module order)
    }
  };
}

// Copies the live regular-probe positions before a step (O(active probes); arrays pooled once, GAME.maxRenderedProbes).
function snapshotProbes(ip, engine) {
  const n = engine.px ? engine.px.length : 0;
  if (!ip.px || ip.px.length < n) {
    ip.px = new Float32Array(n);
    ip.py = new Float32Array(n);
    ip.stamp = new Uint32Array(n);
  }
  ip.seq = (ip.seq + 1) >>> 0 || 1;
  ip.engine = engine;
  const ids = engine._activeIds;
  const len = ids && engine._internal ? engine._internal.activeLen : 0;
  const seq = ip.seq, px = engine.px, py = engine.py, sx = ip.px, sy = ip.py, st = ip.stamp;
  for (let k = 0; k < len; k++) {
    const i = ids[k];
    sx[i] = px[i];
    sy[i] = py[i];
    st[i] = seq;
  }
}

// Drops every snapshot (a variable step, a skipped step or a new engine): probes draw at their sim position.
function invalidateInterp(ip) {
  ip.seq = (ip.seq + 1) >>> 0 || 1;
  ip.alpha = 1;
  ip.subTick = 0;
}

const INTERP_OUT = new Float64Array(2);
// Drawn world position of regular probe i: prev + (current - prev) * alpha, with the x seam wrap.
// A probe without a snapshot this step (spawned) or that jumped further than GAME.pacing.interpMaxJump draws as is.
// Returns a shared 2-slot array (copy the values before the next call).
export function interpProbe(ip, engine, i) {
  let x = engine.px[i], y = engine.py[i];
  if (ip && ip.engine === engine && ip.alpha < 1 && ip.stamp[i] === ip.seq) {
    let dx = x - ip.px[i];
    if (dx > 1) dx -= 2;
    else if (dx < -1) dx += 2;
    const dy = y - ip.py[i];
    const mj = GAME.pacing.interpMaxJump;
    if (dx * dx + dy * dy <= mj * mj) {
      const k = 1 - ip.alpha;
      x -= dx * k;
      y -= dy * k;
      if (x < -1) x += 2;
      else if (x > 1) x -= 2;
    }
  }
  INTERP_OUT[0] = x;
  INTERP_OUT[1] = y;
  return INTERP_OUT;
}

// Adds one frame of game time (frameDt * rate) to the clock and returns how many fixed steps to run now.
// The sub-step remainder carries to the next frame; whole steps beyond maxSteps are dropped (no catch-up spiral).
export function planSimSteps(clock, frameDt, rate, stepSec = GAME.pacing.simStepSec, maxSteps = GAME.pacing.maxSimStepsPerFrame) {
  if (!(frameDt > 0) || !(rate > 0)) return 0;
  const acc = clock.acc + frameDt * rate;
  const whole = Math.floor((acc + 1e-9) / stepSec);
  clock.acc = Math.max(0, acc - whole * stepSec);
  return whole > maxSteps ? maxSteps : whole;
}

// One screen frame of the live engine. Returns the number of engine.step calls.
// Decision prompts keep their own per-frame 0.02x breathing step (dilatedScale); the clock restarts after them.
// Sets clock.interp.alpha (remainder / step) and subTick (remainder in game seconds) for the renderer.
// frameSec is the real screen-frame interval; it is capped at GAME.pacing.maxFrameDtSec (lag fix 2026-12-12), so at
// 4 FPS or more 1x still runs 10 steps/s, and a tab switch adds at most the cap.
export function stepLiveEngine(engine, clock, frameSec, dilatedScale = 1, m25Scale = 1, maxDt = GAME.pacing.maxFrameDtSec) {
  const rawDt = Math.min(maxDt, frameSec > 0 ? frameSec : 0);
  const ip = clock.interp;
  if (engine.miraclePrompt || engine.collapsePrompt) {
    clock.acc = 0;
    invalidateInterp(ip);
    engine.step(rawDt, dilatedScale);
    return 1;
  }
  if (ip.engine !== engine) invalidateInterp(ip);
  const phase = engine.phase;
  const spd = phase === 'accumulation' ? Math.max(1, engine.speedMult || 1) : 1;
  const m4Bus = (engine.m4 && engine.m4.enabled && engine.m4.interruptBus) ? engine.m4.interruptBus : null;
  const m4Scale = m4Bus ? m4Bus.simScale() : 1;
  const stepSec = GAME.pacing.simStepSec;
  const n = planSimSteps(clock, rawDt, dilatedScale * m25Scale * m4Scale * spd, stepSec);
  let done = 0;
  while (done < n) {
    if (engine.phase !== phase || engine.miraclePrompt || engine.collapsePrompt) {
      clock.acc = 0;
      invalidateInterp(ip);
      return done;
    }
    if (done === n - 1) snapshotProbes(ip, engine);
    engine.step(stepSec / spd, 0);
    if (m4Bus && m4Bus.dilatedStepsRemaining > 0) m4Bus.tickDilation(1);
    done++;
  }
  if (ip.engine === engine) {
    ip.alpha = clock.acc / stepSec;
    ip.subTick = clock.acc;
  }
  return done;
}
