// M2.5 M4 (Wave A5.3d) R88 F9 Live Profiler text (Canvas 2D on the HUD canvas, 0 WebGL draws).
// Pure module: percentiles and the line builder. E89: no WebGL timer query -> "GPU: N/A".

export function percentilesOf(buf, count) {
  const n = Math.max(0, Math.min(count | 0, buf ? buf.length : 0));
  if (n === 0) return { p50: 0, p95: 0, p99: 0 };
  const sorted = Array.from(buf.subarray ? buf.subarray(0, n) : buf.slice(0, n))
    .map((v) => (Number.isFinite(v) ? v : 0))
    .sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(n - 1, Math.floor(n * q))] || 0;
  return { p50: at(0.50), p95: at(0.95), p99: at(0.99) };
}

export function pushSample(ring, v) {
  ring.buf[ring.idx] = Number.isFinite(v) ? v : 0;
  ring.idx = (ring.idx + 1) % ring.buf.length;
  if (ring.count < ring.buf.length) ring.count++;
}

export function createSampleRing(n = 60) {
  return { buf: new Float32Array(n), idx: 0, count: 0 };
}

export function formatGpuLine(gpu) {
  if (!gpu || !gpu.supported) return 'GPU: N/A';
  if (!Number.isFinite(gpu.ms)) return 'GPU: WAIT';
  return `GPU: ${gpu.ms.toFixed(2)} ms`;
}

const f2 = (v) => (Number.isFinite(v) ? v : 0).toFixed(2);

// snap: { drawCalls, maxDraws, probes, frame{p50,p95,p99}, sim{p50,p95,p99}, tier, tierSource, cap,
//         voices, maxVoices, gpu{supported,ms}, fogMs, terrMs, lens, violations, stride }
export function buildProfilerLines(snap) {
  const s = snap || {};
  const fr = s.frame || {};
  const sm = s.sim || {};
  return [
    `F9 PROFILER · DRAWS ${s.drawCalls | 0}/${s.maxDraws | 0} · PROBES ${Math.max(0, s.probes | 0)}`,
    `FRAME p50 ${f2(fr.p50)}  p95 ${f2(fr.p95)}  p99 ${f2(fr.p99)} ms`,
    `SIM p50 ${f2(sm.p50)}  p95 ${f2(sm.p95)}  p99 ${f2(sm.p99)} ms · STRIDE ${s.stride | 0 || 1}x`,
    `TIER ${String(s.tier || 'Mid').toUpperCase()} (${s.tierSource === 'override' ? 'SET' : 'AUTO'}) · CAP ${Math.max(0, s.cap | 0)} · ${formatGpuLine(s.gpu)}`,
    `AUDIO ${Math.max(0, s.voices | 0)}/${s.maxVoices | 0 || 14} VOICES · FOG ${f2(s.fogMs)} · TERR ${f2(s.terrMs)} ms`,
    `M2.5 ON · LENS ${s.lens || 'none'} · VIOLATIONS ${s.violations | 0}`
  ];
}
