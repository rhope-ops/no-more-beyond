// Debug readout (lag fix 2026-12-12; asked by the Administrator so each load reports what happened).
// A small DOM panel, top-left: FPS, frame ms p50/p95, sim ms per frame, sim steps/s, render scale and
// GL back-buffer size, renderer and GPU name, hardware tier and cap, error count, game version.
// On by default; F8 toggles it; the choice is saved in localStorage ('nmb.debugReadout' = '0' or '1').
// Cost: two numbers into ring buffers per frame; the text updates every 500 ms.

const DBG_READOUT_KEY = 'nmb.debugReadout';
const DBG_RING = 240;

function dbgReadPref() {
  try { return localStorage.getItem(DBG_READOUT_KEY) !== '0'; } catch (_) { return true; }
}
function dbgWritePref(on) {
  try { localStorage.setItem(DBG_READOUT_KEY, on ? '1' : '0'); } catch (_) { /* private mode */ }
}

export function gpuNameOf(gl) {
  if (!gl) return 'NO WEBGL';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return String(name || '?');
  } catch (_) { return '?'; }
}

export function dbgPct(buf, n, q) {
  if (!n) return 0;
  const a = Array.from(buf.subarray(0, n)).sort((x, y) => x - y);
  return a[Math.min(n - 1, Math.floor(n * q))];
}

// opts: { renderer, getEngine, version, doc, win }
export function createDebugReadout(opts) {
  const doc = opts.doc || document;
  const win = opts.win || window;
  const frames = new Float32Array(DBG_RING);
  const sims = new Float32Array(DBG_RING);
  let fCount = 0, fIdx = 0, sCount = 0, sIdx = 0;
  let steps = 0, stepsT0 = 0, stepsRate = 0, lastText = 0;
  let errors = 0, lastError = '';
  let on = dbgReadPref();
  let gpu = null;

  win.addEventListener('error', (e) => { errors++; lastError = String((e && e.message) || 'error').slice(0, 80); });
  win.addEventListener('unhandledrejection', (e) => { errors++; lastError = String((e && e.reason && e.reason.message) || e.reason || 'rejection').slice(0, 80); });

  const el = doc.createElement('div');
  el.id = 'debugReadout';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;pointer-events:none;'
    + 'font:600 10px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;color:#cbd5e1;'
    + 'background:rgba(6,10,18,0.78);border:1px solid rgba(125,211,252,0.35);padding:4px 6px;white-space:pre;';
  el.hidden = !on;
  (doc.body || doc.documentElement).appendChild(el);

  function render(now) {
    const r = opts.renderer;
    if (gpu === null) gpu = gpuNameOf(r && r.gl);
    const p50 = dbgPct(frames, fCount, 0.5), p95 = dbgPct(frames, fCount, 0.95);
    const simP50 = dbgPct(sims, sCount, 0.5);
    const fps = p50 > 0 ? 1000 / p50 : 0;
    const hw = r && r.hwProfile;
    const eng = opts.getEngine ? opts.getEngine() : null;
    const cw = r && r.canvas ? r.canvas.width : 0, ch = r && r.canvas ? r.canvas.height : 0;
    const scale = r && Number.isFinite(r.renderScale) ? r.renderScale : 1;
    el.textContent =
      `FPS ${fps.toFixed(1)} · FRAME p50 ${p50.toFixed(1)} p95 ${p95.toFixed(1)} MS\n`
      + `SIM ${simP50.toFixed(2)} MS · ${stepsRate.toFixed(1)} STEPS/S · ${eng ? String(eng.phase).toUpperCase() : '-'} · SPEED ${eng ? (eng.speedMult || 1) : '-'}X\n`
      + `RENDER ${Math.round(scale * 100)}% · GL ${cw}x${ch}\n`
      + `GPU ${gpu.toUpperCase().slice(0, 64)}\n`
      + `TIER ${hw ? String(hw.tier).toUpperCase() : '?'} · CAP ${hw ? hw.maxProbes : '?'} · ERRORS ${errors}${lastError ? ' · ' + lastError.toUpperCase() : ''}\n`
      + `V${opts.version} · F8 HIDES`;
    lastText = now;
  }

  return {
    get on() { return on; },
    get errors() { return errors; },
    toggle() { on = !on; el.hidden = !on; dbgWritePref(on); },
    frame(now, ms) {
      if (ms > 0 && ms < 10000) { frames[fIdx] = ms; fIdx = (fIdx + 1) % DBG_RING; if (fCount < DBG_RING) fCount++; }
      if (!stepsT0) stepsT0 = now;
      if (now - stepsT0 >= 1000) { stepsRate = steps * 1000 / (now - stepsT0); steps = 0; stepsT0 = now; }
      if (on && now - lastText >= 500) render(now);
    },
    sim(n, ms) {
      steps += n;
      sims[sIdx] = ms; sIdx = (sIdx + 1) % DBG_RING; if (sCount < DBG_RING) sCount++;
    }
  };
}
