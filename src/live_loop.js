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

export function createSimClock() {
  return { acc: 0 };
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
export function stepLiveEngine(engine, clock, rawDt, dilatedScale = 1, m25Scale = 1) {
  if (engine.miraclePrompt || engine.collapsePrompt) {
    clock.acc = 0;
    engine.step(rawDt, dilatedScale);
    return 1;
  }
  const phase = engine.phase;
  const spd = phase === 'accumulation' ? Math.max(1, engine.speedMult || 1) : 1;
  const stepSec = GAME.pacing.simStepSec;
  const n = planSimSteps(clock, rawDt, dilatedScale * m25Scale * spd, stepSec);
  let done = 0;
  while (done < n) {
    if (engine.phase !== phase || engine.miraclePrompt || engine.collapsePrompt) {
      clock.acc = 0;
      break;
    }
    engine.step(stepSec / spd, 0);
    done++;
  }
  return done;
}
