// Intelligent Hardware Auto-Detection Probe (R62-HW)
// Zero-dependency ES module: works in browser WebGL2, standalone bundle, and headless Node.js.
// Classifies the host PC in <= 50 ms wall time into Low / Mid / High / Ultra / Max probe tiers
// while preserving 100% save/replay determinism (cap persisted in config/save/replay header).

export const HW_TIERS = Object.freeze({
  Low: 16384,
  Mid: 65535,
  High: 131071,
  Ultra: 262144,
  Max: 524288
});

export const HW_TIER_ORDER = Object.freeze(['Low', 'Mid', 'High', 'Ultra', 'Max']);

export const HW_TIER_META = Object.freeze({
  Low:   Object.freeze({ tier: 'Low',   maxProbes: 16384,  label: 'Low (16k)',    desc: 'Software GL or low-core/memory host' }),
  Mid:   Object.freeze({ tier: 'Mid',   maxProbes: 65535,  label: 'Mid (64k)',    desc: 'Integrated GPU / mainstream desktop' }),
  High:  Object.freeze({ tier: 'High',  maxProbes: 131071, label: 'High (128k)',  desc: 'Discrete GPU / Apple Silicon (6+ cores)' }),
  Ultra: Object.freeze({ tier: 'Ultra', maxProbes: 262144, label: 'Ultra (256k)', desc: 'High-end discrete GPU (8+ cores, 8+ GB)' }),
  Max:   Object.freeze({ tier: 'Max',   maxProbes: 524288, label: 'Max (512k)',   desc: 'Enthusiast desktop GPU (16+ cores, 16+ GB)' })
});

export const HW_MIN_PROBES = 4096;
export const HW_MAX_PROBES = 524288;

const SOFTWARE_GL_RE = /swiftshader|llvmpipe|softpipe|mesa\s+offscreen|microsoft\s+basic\s+render|angle.*swiftshader/i;

const PROBE_BENCH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aLocal;
layout(location=1) in vec4 aPosVel;
layout(location=2) in uint aPacked;
out vec3 vCol;
void main() {
  uint fac = (aPacked >> 6u) & 15u;
  float sc = 0.004 + float((aPacked >> 3u) & 7u) * 0.0005;
  vec2 p = aPosVel.xy + aLocal.xy * sc;
  gl_Position = vec4(p, aLocal.z * 0.01, 1.0);
  vCol = vec3(0.2 + float(fac) * 0.05, 0.7, 0.9);
}`;

const PROBE_BENCH_FS = `#version 300 es
precision highp float;
in vec3 vCol;
out vec4 fragColor;
void main() {
  fragColor = vec4(vCol, 1.0);
}`;

function _now() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function _matchTierKey(name) {
  if (typeof name !== 'string') return null;
  const low = name.trim().toLowerCase();
  for (let i = 0; i < HW_TIER_ORDER.length; i++) {
    const k = HW_TIER_ORDER[i];
    if (k.toLowerCase() === low) return k;
  }
  return null;
}

/**
 * Warm CPU typed-array micro-benchmark mimicking stepSwarm64k inner-loop work.
 * Hard-capped to <= maxBudgetMs (default 12 ms).
 * Returns { cpuMs, cpuSliceMs, passes, checksum }.
 */
function _runCpuMicroBench(maxBudgetMs) {
  const tFunc0 = _now();
  const N = 4096;
  const vboFloat = new Float32Array(N * 4);
  const vboPacked = new Uint32Array(N);
  const cellTot = new Int32Array(3072);

  // Deterministic initialization (no Math.random)
  for (let i = 0; i < N; i++) {
    const o = i << 2;
    vboFloat[o]     = ((i * 2654435761 >>> 0) / 4294967296) * 2.0 - 1.0;
    vboFloat[o + 1] = (((i * 2246822519 + 13) >>> 0) / 4294967296) * 1.68 - 0.84;
    vboFloat[o + 2] = 0.012;
    vboFloat[o + 3] = -0.008;
    vboPacked[i] = ((i & 15) << 6) | (i & 7);
  }

  let sink = 0;
  const runPass = () => {
    cellTot.fill(0);
    const dt = 0.033;
    const invLat = 48.0 / 1.70;
    for (let i = 0; i < N; i++) {
      const o = i << 2;
      let px = vboFloat[o];
      let py = vboFloat[o + 1];
      let vx = vboFloat[o + 2] * 0.96 + 0.001;
      let vy = vboFloat[o + 3] * 0.96 - 0.0005;
      px += vx * dt;
      py += vy * dt;
      if (px > 1.0) px -= 2.0;
      else if (px < -1.0) px += 2.0;
      if (py > 0.84) py = 0.84;
      else if (py < -0.84) py = -0.84;
      vboFloat[o] = px;
      vboFloat[o + 1] = py;
      vboFloat[o + 2] = vx;
      vboFloat[o + 3] = vy;
      let gx = ((px + 1.0) * 32.0) | 0;
      let gy = ((py + 0.85) * invLat) | 0;
      if (gx < 0) gx = 0; else if (gx > 63) gx = 63;
      if (gy < 0) gy = 0; else if (gy > 47) gy = 47;
      const cell = (gy << 6) + gx;
      cellTot[cell]++;
      sink = (sink + (vboPacked[i] & 15) + cell) | 0;
    }
  };

  // 1 warmup pass
  const tWarm0 = _now();
  runPass();
  const warmElapsed = Math.max(0.001, _now() - tWarm0);
  if ((_now() - tFunc0) >= maxBudgetMs || warmElapsed >= maxBudgetMs) {
    const sliceMs = warmElapsed * (32768 / N);
    return { cpuMs: warmElapsed, cpuSliceMs: sliceMs, passes: 1, checksum: sink };
  }

  // Up to 4 timed passes within remaining budget
  const t0 = _now();
  let passes = 0;
  const maxPasses = 4;
  while (passes < maxPasses) {
    runPass();
    passes++;
    if ((_now() - tFunc0) >= maxBudgetMs) break;
  }
  const elapsed = Math.max(0.001, _now() - t0);
  const perPassMs = elapsed / passes;
  const cpuSliceMs = perPassMs * (32768 / N);
  return { cpuMs: elapsed, cpuSliceMs, passes, checksum: sink };
}

/**
 * Genuine WebGL2 instanced-diamond offscreen micro-benchmark.
 * Renders into a temporary 16x16 RGBA8 FBO and cleans up ALL temporary GL objects in finally.
 * Hard-capped to <= maxBudgetMs (default 20 ms).
 */
function _runGpuMicroBench(gl, maxBudgetMs, tGlobalStart, globalBudgetMs) {
  let prevFbo = null;
  let prevProg = null;
  let prevVao = null;
  let prevViewport = null;

  let vs = null;
  let fs = null;
  let prog = null;
  let vao = null;
  let meshVb = null;
  let meshIb = null;
  let instFloatVb = null;
  let instPackedVb = null;
  let fbo = null;
  let colorTex = null;

  try {
    if (typeof gl.getParameter === 'function') {
      try { prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING); } catch (_) { prevFbo = null; }
      try { prevProg = gl.getParameter(gl.CURRENT_PROGRAM); } catch (_) { prevProg = null; }
      try { prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING); } catch (_) { prevVao = null; }
      try { prevViewport = gl.getParameter(gl.VIEWPORT); } catch (_) { prevViewport = null; }
    }

    const t0 = _now();

    vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, PROBE_BENCH_VS);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) return null;

    fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, PROBE_BENCH_FS);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) return null;

    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    if ((_now() - t0) >= maxBudgetMs || (_now() - tGlobalStart) >= globalBudgetMs - 4) {
      return _now() - t0;
    }

    // 16x16 offscreen FBO so main canvas is never dirtied
    colorTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8 || gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
    gl.viewport(0, 0, 16, 16);

    // 6-vertex, 8-triangle octahedron diamond
    const diamondPos = new Float32Array([
       0,  0,  1,
       1,  0,  0,
       0,  1,  0,
      -1,  0,  0,
       0, -1,  0,
       0,  0, -1
    ]);
    const diamondIdx = new Uint16Array([
      0, 1, 2,  0, 2, 3,  0, 3, 4,  0, 4, 1,
      5, 2, 1,  5, 3, 2,  5, 4, 3,  5, 1, 4
    ]);

    const INST_COUNT = 4096;
    const instFloat = new Float32Array(INST_COUNT * 4);
    const instPacked = new Uint32Array(INST_COUNT);
    for (let i = 0; i < INST_COUNT; i++) {
      const o = i << 2;
      instFloat[o]     = ((i & 63) / 32.0) - 1.0;
      instFloat[o + 1] = (((i >> 6) & 63) / 32.0) - 1.0;
      instFloat[o + 2] = 0.0;
      instFloat[o + 3] = 0.0;
      instPacked[i] = ((i & 15) << 6) | (i & 7);
    }

    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    meshVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, meshVb);
    gl.bufferData(gl.ARRAY_BUFFER, diamondPos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);

    meshIb = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshIb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, diamondIdx, gl.STATIC_DRAW);

    instFloatVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instFloatVb);
    gl.bufferData(gl.ARRAY_BUFFER, instFloat, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(1, 1);

    instPackedVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instPackedVb);
    gl.bufferData(gl.ARRAY_BUFFER, instPacked, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 4, 0);
    gl.vertexAttribDivisor(2, 1);

    gl.useProgram(prog);
    // Warmup draw (timed so budget bailout on slow GPU reports real cost, never ~0.005 ms)
    const tWarm0 = _now();
    gl.drawElementsInstanced(gl.TRIANGLES, 24, gl.UNSIGNED_SHORT, 0, INST_COUNT);
    const warmMs = Math.max(0.001, _now() - tWarm0);

    // Timed draws (2 x 4096 = 8192 instanced diamonds)
    const tDraw0 = _now();
    let timedDraws = 0;
    for (let d = 0; d < 2; d++) {
      if ((_now() - t0) >= maxBudgetMs - 2 || (_now() - tGlobalStart) >= globalBudgetMs - 4) break;
      gl.drawElementsInstanced(gl.TRIANGLES, 24, gl.UNSIGNED_SHORT, 0, INST_COUNT);
      timedDraws++;
    }
    if (timedDraws === 0) {
      return Math.max(0.001, warmMs * 2);
    }
    if (typeof gl.finish === 'function' && (_now() - tDraw0) < 12 && (_now() - tGlobalStart) < globalBudgetMs - 4) {
      gl.finish();
    }
    const drawElapsed = Math.max(0.001, _now() - tDraw0);
    return timedDraws === 1 ? drawElapsed * 2 : drawElapsed;
  } catch (_) {
    return null;
  } finally {
    // Restore previous GL state and delete EVERY temporary GL resource (zero leaks!)
    try {
      if (gl.bindVertexArray) gl.bindVertexArray(prevVao || null);
      if (gl.useProgram) gl.useProgram(prevProg || null);
      if (gl.bindFramebuffer) gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo || null);
      if (prevViewport && prevViewport.length === 4 && gl.viewport) {
        gl.viewport(prevViewport[0], prevViewport[1], prevViewport[2], prevViewport[3]);
      }
      if (gl.bindTexture) gl.bindTexture(gl.TEXTURE_2D, null);
      if (gl.bindBuffer) {
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
      }
    } catch (_) { /* ignore restore errors on partial mocks */ }
    try { if (fbo && gl.deleteFramebuffer) gl.deleteFramebuffer(fbo); } catch (_) {}
    try { if (colorTex && gl.deleteTexture) gl.deleteTexture(colorTex); } catch (_) {}
    try { if (meshVb && gl.deleteBuffer) gl.deleteBuffer(meshVb); } catch (_) {}
    try { if (meshIb && gl.deleteBuffer) gl.deleteBuffer(meshIb); } catch (_) {}
    try { if (instFloatVb && gl.deleteBuffer) gl.deleteBuffer(instFloatVb); } catch (_) {}
    try { if (instPackedVb && gl.deleteBuffer) gl.deleteBuffer(instPackedVb); } catch (_) {}
    try { if (vao && gl.deleteVertexArray) gl.deleteVertexArray(vao); } catch (_) {}
    try { if (prog && gl.deleteProgram) gl.deleteProgram(prog); } catch (_) {}
    try { if (vs && gl.deleteShader) gl.deleteShader(vs); } catch (_) {}
    try { if (fs && gl.deleteShader) gl.deleteShader(fs); } catch (_) {}
  }
}

/**
 * Fast, non-blocking startup hardware probe (<= 50 ms total wall time).
 * Works with a live WebGL2RenderingContext, a mock GL object, or null (headless Node).
 */
export function detectHardwareTier(gl = null, opts = {}) {
  const tStart = _now();
  const budgetMs = Math.max(5, Math.min(50, Number.isFinite(opts.budgetMs) ? opts.budgetMs : 45));

  // Phase 1: Capability & Software-GL inspection (< 1 ms)
  let nav = null;
  try { nav = typeof navigator !== 'undefined' ? navigator : null; } catch (_) {}
  let navCores = NaN;
  if (nav && !Number.isFinite(opts.hardwareConcurrency)) {
    try { navCores = nav.hardwareConcurrency; } catch (_) {}
  }
  const cores = Number.isFinite(opts.hardwareConcurrency)
    ? opts.hardwareConcurrency
    : (Number.isFinite(navCores) && navCores > 0 ? navCores : 4);
  let navMem = NaN;
  if (nav && !Number.isFinite(opts.deviceMemory)) {
    try { navMem = nav.deviceMemory; } catch (_) {}
  }
  const memoryGB = Number.isFinite(opts.deviceMemory)
    ? opts.deviceMemory
    : (Number.isFinite(navMem) && navMem > 0 ? navMem : 4);

  let rendererStr = '';
  let vendorStr = '';
  let maxVertexUniformVectors = 0;
  let maxTextureSize = 0;
  let isWebGL2 = false;
  let isSoftwareGL = false;

  if (gl) {
    isWebGL2 = typeof gl.drawElementsInstanced === 'function' && typeof gl.vertexAttribIPointer === 'function';
    try {
      const dbgExt = typeof gl.getExtension === 'function' ? gl.getExtension('WEBGL_debug_renderer_info') : null;
      if (dbgExt && typeof gl.getParameter === 'function') {
        rendererStr = String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '');
        vendorStr = String(gl.getParameter(dbgExt.UNMASKED_VENDOR_WEBGL) || '');
      }
    } catch (_) {
      // Defensive: getExtension('WEBGL_debug_renderer_info') may be blocked or throw
    }
    if (typeof gl.getParameter === 'function') {
      if (!rendererStr && gl.RENDERER !== undefined) {
        try { rendererStr = String(gl.getParameter(gl.RENDERER) || ''); } catch (_) {}
      }
      if (!vendorStr && gl.VENDOR !== undefined) {
        try { vendorStr = String(gl.getParameter(gl.VENDOR) || ''); } catch (_) {}
      }
      try { maxVertexUniformVectors = Number(gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)) || 0; } catch (_) {}
      try { maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0; } catch (_) {}
    }
    isSoftwareGL = SOFTWARE_GL_RE.test(`${rendererStr} ${vendorStr}`);
  }

  // Phase 2: Warm CPU typed-array micro-benchmark (<= 12 ms)
  const cpuBudget = isSoftwareGL ? Math.min(5, budgetMs * 0.25) : Math.min(12, budgetMs * 0.35);
  let cpuMs = 0;
  let cpuSliceMs = 0;
  if (Number.isFinite(opts.cpuSliceMsOverride)) {
    cpuSliceMs = opts.cpuSliceMsOverride;
    cpuMs = cpuSliceMs * 0.125;
  } else {
    const cpuRes = _runCpuMicroBench(cpuBudget);
    cpuMs = cpuRes.cpuMs;
    cpuSliceMs = cpuRes.cpuSliceMs;
  }

  // Phase 3: WebGL2 instanced-diamond offscreen micro-benchmark (<= 20 ms)
  let gpuMs = null;
  if (Number.isFinite(opts.gpuBenchMsOverride)) {
    gpuMs = opts.gpuBenchMsOverride;
  } else if (gl && isWebGL2 && !isSoftwareGL && !opts.skipGpuBench) {
    const remaining = budgetMs - (_now() - tStart);
    if (remaining > 8) {
      const gpuBudget = Math.min(20, remaining - 4);
      gpuMs = _runGpuMicroBench(gl, gpuBudget, tStart, budgetMs);
    }
  }

  // Phase 4: Deterministic tier classification
  let tier = 'Mid';
  let reason = 'Mainstream GPU/CPU profile';

  if (isSoftwareGL) {
    tier = 'Low';
    reason = `Software WebGL detected (${rendererStr || 'software'})`;
  } else if (gl && (!isWebGL2 || (maxTextureSize > 0 && maxTextureSize < 4096) || (maxVertexUniformVectors > 0 && maxVertexUniformVectors < 256))) {
    tier = 'Low';
    reason = !isWebGL2
      ? 'WebGL2 instancing unavailable'
      : `Low GL limits (tex=${maxTextureSize}, vUniforms=${maxVertexUniformVectors})`;
  } else if (cores <= 2 || memoryGB <= 2 || cpuSliceMs > 3.5 || (gpuMs !== null && gpuMs > 12.0)) {
    tier = 'Low';
    reason = `Constrained hardware (cores=${cores}, mem=${memoryGB}GB, cpuSlice=${cpuSliceMs.toFixed(2)}ms)`;
  } else if (
    cores >= 16 &&
    memoryGB >= 16 &&
    cpuSliceMs <= 0.75 &&
    (gpuMs === null || gpuMs <= 2.0) &&
    (!gl || maxTextureSize === 0 || maxTextureSize >= 16384)
  ) {
    tier = 'Max';
    reason = `Enthusiast 512k hardware (cores=${cores}, mem=${memoryGB}GB, cpuSlice=${cpuSliceMs.toFixed(2)}ms)`;
  } else if (
    cores >= 8 &&
    memoryGB >= 8 &&
    cpuSliceMs <= 1.2 &&
    (gpuMs === null || gpuMs <= 3.5) &&
    (!gl || maxTextureSize === 0 || maxTextureSize >= 8192)
  ) {
    tier = 'Ultra';
    reason = `High-throughput hardware (cores=${cores}, mem=${memoryGB}GB, cpuSlice=${cpuSliceMs.toFixed(2)}ms)`;
  } else if (
    cores >= 6 &&
    memoryGB >= 4 &&
    cpuSliceMs <= 2.0 &&
    (gpuMs === null || gpuMs <= 6.5)
  ) {
    tier = 'High';
    reason = `Strong hardware (cores=${cores}, mem=${memoryGB}GB, cpuSlice=${cpuSliceMs.toFixed(2)}ms)`;
  } else {
    tier = 'Mid';
    reason = `Standard hardware (cores=${cores}, mem=${memoryGB}GB, cpuSlice=${cpuSliceMs.toFixed(2)}ms)`;
  }

  const elapsedMs = _now() - tStart;
  const maxProbes = HW_TIERS[tier];

  return {
    tier,
    maxProbes,
    elapsedMs,
    probeTotalMs: elapsedMs,
    isSoftwareGL,
    isHeadless: !gl,
    renderer: rendererStr,
    vendor: vendorStr,
    cores,
    memoryGB,
    deviceMemory: memoryGB,
    cpuMs,
    cpuSliceMs,
    gpuMs,
    gpuBenchMs: gpuMs,
    maxVertexUniformVectors,
    maxTextureSize,
    reason
  };
}

/**
 * Resolve final deterministic maxProbes cap from detectedTier and optional userOverride.
 * Supports:
 * - detectedTier: tier string ('Low'|'Mid'|'High'|'Ultra'|'Max') or profile object ({ tier, maxProbes })
 * - userOverride: 'auto' | null | undefined | '' -> use detectedTier
 *                 tier name string ('Low'|'Mid'|'High'|'Ultra'|'Max', case-insensitive) -> HW_TIERS[tier]
 *                 positive finite number or numeric string -> clamped to [4096, 524288]
 *                 { tier, maxProbes } object -> prefers finite maxProbes else tier
 */
export function resolveMaxProbes(detectedTier, userOverride = null) {
  let base = HW_TIERS.Mid;
  if (typeof detectedTier === 'string') {
    const k = _matchTierKey(detectedTier);
    if (k) base = HW_TIERS[k];
  } else if (detectedTier && typeof detectedTier === 'object') {
    if (Number.isFinite(detectedTier.maxProbes) && detectedTier.maxProbes > 0) {
      base = Math.max(HW_MIN_PROBES, Math.min(HW_MAX_PROBES, Math.trunc(detectedTier.maxProbes)));
    } else if (typeof detectedTier.tier === 'string') {
      const k = _matchTierKey(detectedTier.tier);
      if (k) base = HW_TIERS[k];
    }
  } else if (Number.isFinite(detectedTier) && detectedTier > 0) {
    base = Math.max(HW_MIN_PROBES, Math.min(HW_MAX_PROBES, Math.trunc(detectedTier)));
  }

  if (userOverride === null || userOverride === undefined || userOverride === '') {
    return base;
  }

  if (typeof userOverride === 'object') {
    if (Number.isFinite(userOverride.maxProbes) && userOverride.maxProbes > 0) {
      return Math.max(HW_MIN_PROBES, Math.min(HW_MAX_PROBES, Math.trunc(userOverride.maxProbes)));
    }
    if (typeof userOverride.tier === 'string') {
      const k = _matchTierKey(userOverride.tier);
      if (k) return HW_TIERS[k];
    }
    return base;
  }

  if (typeof userOverride === 'string') {
    const trimmed = userOverride.trim();
    if (!trimmed || trimmed.toLowerCase() === 'auto') return base;
    const k = _matchTierKey(trimmed);
    if (k) return HW_TIERS[k];
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.max(HW_MIN_PROBES, Math.min(HW_MAX_PROBES, Math.trunc(parsed)));
    }
    return base;
  }

  if (typeof userOverride === 'number') {
    if (Number.isFinite(userOverride) && userOverride > 0) {
      return Math.max(HW_MIN_PROBES, Math.min(HW_MAX_PROBES, Math.trunc(userOverride)));
    }
    return base;
  }

  return base;
}
