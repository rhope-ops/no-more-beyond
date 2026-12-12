// Adaptive render scale for the WebGL back buffer (lag fix 2026-12-12).
// Measured: frame time grows with pixel count, so large screens start at a lower scale and
// the scale moves in GAME.render.step steps when the frame-time EMA stays slow or fast.
// Override: localStorage 'nmb.renderScale' = a number 0.25..1 fixes the scale (adaptive off); remove it to go back to auto.

export function renderStartScale(cssW, cssH, devDpr, cfg) {
  const px = cssW * cssH * devDpr * devDpr;
  if (!(px > 0)) return 1;
  const s = Math.sqrt(cfg.maxPixels / px);
  return Math.max(cfg.minScale, Math.min(1, s));
}

export function readScaleOverride(storage) {
  try {
    const v = storage && storage.getItem('nmb.renderScale');
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0.25 && n <= 1 ? n : null;
  } catch (_) { return null; }
}

// state: { scale, cap, ema, slowT, fastT, bad, badT }. 'bad' is the last scale that was too slow: the scale never rises back
// to it until GAME.render.badForgetSec pass (no up/down oscillation; a one-off spike is forgotten after that time). Returns true when state.scale changed.
export function adaptRenderScaleState(state, frameMs, cfg) {
  if (!(frameMs > 0) || frameMs > 1000) return false; // tab switch or stall: ignore
  const dt = frameMs / 1000;
  if (state.bad < Infinity) { state.badT += dt; if (state.badT >= cfg.badForgetSec) { state.bad = Infinity; state.badT = 0; } }
  state.ema = state.ema > 0 ? state.ema * 0.9 + frameMs * 0.1 : frameMs;
  if (state.ema > cfg.slowFrameMs && state.scale > cfg.minScale + 1e-6) {
    state.slowT += dt; state.fastT = 0;
    if (state.slowT >= cfg.slowHoldSec) {
      state.bad = state.scale; state.badT = 0;
      state.scale = Math.max(cfg.minScale, Math.round((state.scale - cfg.step) * 100) / 100);
      state.slowT = 0; state.ema = 0;
      return true;
    }
  } else if (state.ema <= cfg.fastFrameMs && state.scale < state.cap - 1e-6 && Math.round((state.scale + cfg.step) * 100) < Math.round(state.bad * 100)) {
    state.fastT += dt; state.slowT = 0;
    if (state.fastT >= cfg.fastHoldSec) {
      state.scale = Math.min(state.cap, Math.round((state.scale + cfg.step) * 100) / 100);
      state.fastT = 0; state.ema = 0;
      return true;
    }
  } else {
    state.slowT = 0; state.fastT = 0;
  }
  return false;
}
