// Milestone M2 — Planet GPU Overhaul (A5.3a + A5.3b + A5.3c Visual + R62-HW) Test Suite
// Runs headlessly in Node.js with both unit checks and a full mock WebGL2RenderingContext.

import assert from 'node:assert/strict';
import {
  HW_TIERS, HW_MIN_PROBES, HW_MAX_PROBES,
  detectHardwareTier, resolveMaxProbes
} from '../src/hw_probe.js';
import {
  NMBRenderer, PLANET_DRAW_CAP, SHADER_BUDGET, BIOME_PALETTES, HIVE_BASE_PALETTE,
  LINEAGE_SCALES, COLORBLIND_MATRICES, SHADER_SOURCES,
  applyColorblindRGB, buildFogTexRGBA8, buildTerrTexRG8, buildLensTexRGBA8, computeE59Stride,
  buildProbeSilhouetteTable, PROBE_SIL_POINTS
} from '../src/renderer.js';
import { GAME } from '../src/catalog.js';
import { NMBEngine } from '../src/sim/index.js';
import { createSwarm64kPool, spawnSwarm64kProbe, killSwarm64kProbe, stepSwarm64k } from '../src/sim/swarm64k.js';
import { initM25ChainsState, createLivingChain } from '../src/sim/m25_chains.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}: ${err.message}`);
  }
}

/**
 * Full-featured mock WebGL2RenderingContext tracking allocations, frees, draws,
 * and bufferSubData byte sizes so we can verify zero GL leaks, draw-call caps,
 * and dirty-slice upload budgets headlessly.
 */
function createMockWebGL2(opts = {}) {
  const rendererName = opts.renderer ?? 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11 vs_5_0 ps_5_0)';
  const vendorName = opts.vendor ?? 'Google Inc. (NVIDIA)';
  const maxTex = opts.maxTextureSize ?? 16384;
  const maxVUniforms = opts.maxVertexUniformVectors ?? 4096;

  let nextId = 1;
  const live = {
    shaders: new Set(),
    programs: new Set(),
    buffers: new Set(),
    vaos: new Set(),
    textures: new Set(),
    fbos: new Set()
  };

  const stats = {
    drawCalls: 0,
    instancedDraws: [],
    arrayDraws: [],
    elementDraws: [],
    subDataCalls: [],
    bufferDataCalls: [],
    texSubImageCalls: [],
    uniform1iCalls: [],
    activeTexUnit: 0x84C0,
    lastFrameDraws: 0,
    currentProgram: null,
    programs: new Map()
  };

  const gl = {
    VERTEX_SHADER: 0x8B31,
    FRAGMENT_SHADER: 0x8B30,
    COMPILE_STATUS: 0x8B81,
    LINK_STATUS: 0x8B82,
    ARRAY_BUFFER: 0x8892,
    ELEMENT_ARRAY_BUFFER: 0x8893,
    STATIC_DRAW: 0x88E4,
    DYNAMIC_DRAW: 0x88E8,
    FLOAT: 0x1406,
    UNSIGNED_BYTE: 0x1401,
    UNSIGNED_SHORT: 0x1403,
    UNSIGNED_INT: 0x1405,
    TRIANGLES: 0x0004,
    LINES: 0x0001,
    POINTS: 0x0000,
    TEXTURE_2D: 0x0DE1,
    TEXTURE0: 0x84C0,
    TEXTURE1: 0x84C1,
    TEXTURE2: 0x84C2,
    TEXTURE3: 0x84C3,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    LINEAR: 0x2601,
    NEAREST: 0x2600,
    REPEAT: 0x2901,
    CLAMP_TO_EDGE: 0x812F,
    UNPACK_ALIGNMENT: 0x0CF5,
    RGBA: 0x1908,
    RGBA8: 0x8058,
    RG: 0x8227,
    RG8: 0x822B,
    RED: 0x1903,
    R8: 0x8229,
    FRAMEBUFFER: 0x8D40,
    COLOR_ATTACHMENT0: 0x8CE0,
    FRAMEBUFFER_BINDING: 0x8CA6,
    CURRENT_PROGRAM: 0x8B8D,
    VERTEX_ARRAY_BINDING: 0x85B5,
    VIEWPORT: 0x0BA2,
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    DEPTH_TEST: 0x0B71,
    CULL_FACE: 0x0B44,
    BLEND: 0x0BE2,
    POLYGON_OFFSET_FILL: 0x8037,
    BACK: 0x0405,
    FRONT: 0x0404,
    CCW: 0x0901,
    SRC_ALPHA: 0x0302,
    ONE: 1,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    RENDERER: 0x1F01,
    VENDOR: 0x1F00,
    MAX_TEXTURE_SIZE: 0x0D33,
    MAX_VERTEX_UNIFORM_VECTORS: 0x8DFB,

    _live: live,
    _stats: stats,
    _resetFrameStats() {
      stats.drawCalls = 0;
      stats.instancedDraws.length = 0;
      stats.arrayDraws.length = 0;
      stats.elementDraws.length = 0;
      stats.subDataCalls.length = 0;
      stats.bufferDataCalls.length = 0;
      stats.texSubImageCalls.length = 0;
    },

    getExtension(name) {
      if (name === 'WEBGL_debug_renderer_info') {
        return { UNMASKED_RENDERER_WEBGL: 0x9246, UNMASKED_VENDOR_WEBGL: 0x9245 };
      }
      return null;
    },
    getParameter(p) {
      if (p === 0x9246 || p === 0x1F01) return rendererName;
      if (p === 0x9245 || p === 0x1F00) return vendorName;
      if (p === 0x0D33) return maxTex;
      if (p === 0x8DFB) return maxVUniforms;
      if (p === 0x0BA2) return new Int32Array([0, 0, 1280, 720]);
      return null;
    },
    createShader() { const id = nextId++; live.shaders.add(id); return id; },
    shaderSource() {},
    compileShader() {},
    getShaderParameter() { return true; },
    getShaderInfoLog() { return ''; },
    deleteShader(id) { live.shaders.delete(id); },

    createProgram() { const id = nextId++; live.programs.add(id); return id; },
    attachShader() {},
    linkProgram() {},
    getProgramParameter() { return true; },
    getProgramInfoLog() { return ''; },
    deleteProgram(id) { live.programs.delete(id); },
    useProgram(p) { stats.currentProgram = p; },
    getUniformLocation(p, name) { return { p, name }; },

    createBuffer() { const id = nextId++; live.buffers.add(id); return id; },
    bindBuffer() {},
    bufferData(target, sizeOrData) {
      const bytes = typeof sizeOrData === 'number' ? sizeOrData : (sizeOrData ? sizeOrData.byteLength : 0);
      stats.bufferDataCalls.push({ target, bytes });
    },
    bufferSubData(target, offset, data) {
      stats.subDataCalls.push({ target, offset, bytes: data ? data.byteLength : 0, program: stats.currentProgram });
    },
    deleteBuffer(id) { live.buffers.delete(id); },

    createVertexArray() { const id = nextId++; live.vaos.add(id); return id; },
    bindVertexArray() {},
    deleteVertexArray(id) { live.vaos.delete(id); },

    createTexture() { const id = nextId++; live.textures.add(id); return id; },
    activeTexture(u) { stats.activeTexUnit = u; },
    bindTexture() {},
    texParameteri() {},
    pixelStorei() {},
    texImage2D() {},
    texSubImage2D(target, level, x, y, w, h) {
      stats.texSubImageCalls.push({ unit: stats.activeTexUnit, w, h });
    },
    deleteTexture(id) { live.textures.delete(id); },

    createFramebuffer() { const id = nextId++; live.fbos.add(id); return id; },
    bindFramebuffer() {},
    framebufferTexture2D() {},
    deleteFramebuffer(id) { live.fbos.delete(id); },

    enableVertexAttribArray() {},
    vertexAttribPointer() {},
    vertexAttribIPointer() {},
    vertexAttribDivisor() {},

    uniform1i(loc, v) { stats.uniform1iCalls.push({ loc, v, program: stats.currentProgram }); },
    uniform1iv() {},
    uniform1f() {},
    uniform1fv() {},
    uniform2f() {},
    uniform3f() {},
    uniform2fv() {},
    uniform3fv() {},
    uniform4f() {},
    uniformMatrix4fv() {},

    viewport() {},
    clearColor() {},
    clear() {},
    enable() {},
    disable() {},
    depthMask() {},
    cullFace() {},
    frontFace() {},
    blendFunc() {},
    polygonOffset() {},
    finish() {},

    drawArrays(mode, first, count) {
      stats.drawCalls++;
      stats.arrayDraws.push({ mode, first, count, program: stats.currentProgram });
    },
    drawElements(mode, count, type, offset) {
      stats.drawCalls++;
      stats.elementDraws.push({ mode, count, type, offset, program: stats.currentProgram });
    },
    drawArraysInstanced(mode, first, count, instCount) {
      stats.drawCalls++;
      stats.instancedDraws.push({ kind: 'arrays', mode, count, instCount, program: stats.currentProgram });
    },
    drawElementsInstanced(mode, count, type, offset, instCount) {
      stats.drawCalls++;
      stats.instancedDraws.push({ kind: 'elements', mode, count, offset, instCount, program: stats.currentProgram });
    }
  };
  return gl;
}

function createMockCanvas(gl) {
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = { devicePixelRatio: 1 };
  }
  return {
    width: 1280,
    height: 720,
    getContext(kind) { return kind === 'webgl2' ? gl : null; },
    getBoundingClientRect() { return { width: 1280, height: 720 }; }
  };
}

console.log('\n=== Milestone M2: Planet GPU Overhaul & R62-HW Probe Tests ===');

// --- 1. R62-HW Hardware Probe Tests ---
test('R62-HW: HW_TIERS 5-tier ladder matches spec (16k / 64k / 128k / 256k / 512k)', () => {
  assert.equal(HW_TIERS.Low, 16384);
  assert.equal(HW_TIERS.Mid, 65535);
  assert.equal(HW_TIERS.High, 131071);
  assert.equal(HW_TIERS.Ultra, 262144);
  assert.equal(HW_TIERS.Max, 524288);
  assert.equal(HW_MIN_PROBES, 4096);
  assert.equal(HW_MAX_PROBES, 524288);
});

test('R62-HW: detectHardwareTier(null) headless fallback completes in <= 50ms', () => {
  const prof = detectHardwareTier(null, { hardwareConcurrency: 8, deviceMemory: 8 });
  assert.ok(prof.elapsedMs <= 50, `Expected <= 50ms, got ${prof.elapsedMs}`);
  assert.equal(prof.isHeadless, true);
  assert.equal(prof.isSoftwareGL, false);
  assert.equal(prof.gpuMs, null);
  assert.ok(['Low', 'Mid', 'High', 'Ultra', 'Max'].includes(prof.tier));
  assert.equal(prof.maxProbes, HW_TIERS[prof.tier]);
  assert.ok(typeof prof.reason === 'string' && prof.reason.length > 0);
});

test('R62-HW: software GL detection (SwiftShader / llvmpipe / Mesa Offscreen) classifies Low', () => {
  for (const rStr of [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Mesa Offscreen Software Rasterizer'
  ]) {
    const gl = createMockWebGL2({ renderer: rStr, vendor: 'Google Inc.' });
    const prof = detectHardwareTier(gl, { hardwareConcurrency: 16, deviceMemory: 16 });
    assert.equal(prof.isSoftwareGL, true, `Expected software GL for ${rStr}`);
    assert.equal(prof.tier, 'Low');
    assert.equal(prof.maxProbes, 16384);
    assert.ok(prof.elapsedMs <= 50);
    // Zero GL leaks
    assert.equal(gl._live.shaders.size, 0);
    assert.equal(gl._live.programs.size, 0);
    assert.equal(gl._live.buffers.size, 0);
    assert.equal(gl._live.vaos.size, 0);
    assert.equal(gl._live.fbos.size, 0);
    assert.equal(gl._live.textures.size, 0);
  }
});

test('R62-HW: mock WebGL2 hardware GPU 5-tier classification (Low / Mid / High / Ultra / Max) & zero GL leaks', () => {
  const glMax = createMockWebGL2({ maxTextureSize: 16384, maxVertexUniformVectors: 4096 });
  const pMax = detectHardwareTier(glMax, { hardwareConcurrency: 16, deviceMemory: 16, cpuSliceMsOverride: 0.5, gpuBenchMsOverride: 1.2 });
  assert.equal(pMax.tier, 'Max');
  assert.equal(pMax.maxProbes, 524288);

  const glUltra = createMockWebGL2({ maxTextureSize: 16384, maxVertexUniformVectors: 4096 });
  const pUltra = detectHardwareTier(glUltra, { hardwareConcurrency: 12, deviceMemory: 8, cpuSliceMsOverride: 0.9, gpuBenchMsOverride: 2.5 });
  assert.equal(pUltra.tier, 'Ultra');
  assert.equal(pUltra.maxProbes, 262144);

  const glHigh = createMockWebGL2({ maxTextureSize: 8192, maxVertexUniformVectors: 1024 });
  const pHigh = detectHardwareTier(glHigh, { hardwareConcurrency: 8, deviceMemory: 4, cpuSliceMsOverride: 1.5, gpuBenchMsOverride: 4.0 });
  assert.equal(pHigh.tier, 'High');
  assert.equal(pHigh.maxProbes, 131071);

  const glMid = createMockWebGL2({ maxTextureSize: 8192, maxVertexUniformVectors: 1024 });
  const pMid = detectHardwareTier(glMid, { hardwareConcurrency: 4, deviceMemory: 4, cpuSliceMsOverride: 2.4, gpuBenchMsOverride: 7.0 });
  assert.equal(pMid.tier, 'Mid');
  assert.equal(pMid.maxProbes, 65535);

  const glLow = createMockWebGL2({ maxTextureSize: 2048, maxVertexUniformVectors: 128 });
  const pLow = detectHardwareTier(glLow, { hardwareConcurrency: 8, deviceMemory: 8, cpuSliceMsOverride: 0.5, gpuBenchMsOverride: 1.0 });
  assert.equal(pLow.tier, 'Low');
  assert.equal(pLow.maxProbes, 16384);

  // Genuine GPU micro-bench path (no overrides) cleans up 100% of temporary GL objects
  const glBench = createMockWebGL2({ maxTextureSize: 16384, maxVertexUniformVectors: 4096 });
  const pBench = detectHardwareTier(glBench, { hardwareConcurrency: 12, deviceMemory: 16 });
  assert.ok(pBench.elapsedMs <= 50, `GPU probe exceeded 50ms: ${pBench.elapsedMs}`);
  assert.ok(pBench.gpuMs !== null && pBench.gpuMs > 0);
  assert.equal(glBench._live.shaders.size, 0, 'Leaked GL shaders');
  assert.equal(glBench._live.programs.size, 0, 'Leaked GL programs');
  assert.equal(glBench._live.buffers.size, 0, 'Leaked GL buffers');
  assert.equal(glBench._live.vaos.size, 0, 'Leaked GL VAOs');
  assert.equal(glBench._live.fbos.size, 0, 'Leaked GL FBOs');
  assert.equal(glBench._live.textures.size, 0, 'Leaked GL textures');
});

test('R62-HW: resolveMaxProbes deterministic clamping & overrides', () => {
  assert.equal(resolveMaxProbes('Low', null), 16384);
  assert.equal(resolveMaxProbes('Mid', 'auto'), 65535);
  assert.equal(resolveMaxProbes('High', undefined), 131071);
  assert.equal(resolveMaxProbes({ tier: 'Ultra', maxProbes: 262144 }, 'auto'), 262144);
  assert.equal(resolveMaxProbes('Low', 'ultra'), 262144);
  assert.equal(resolveMaxProbes('Low', 'max'), 524288);
  assert.equal(resolveMaxProbes({ tier: 'Max', maxProbes: 524288 }, 'auto'), 524288);
  assert.equal(resolveMaxProbes('Ultra', 'low'), 16384);
  assert.equal(resolveMaxProbes('Mid', 100000), 100000);
  assert.equal(resolveMaxProbes('Mid', 100), HW_MIN_PROBES);
  assert.equal(resolveMaxProbes('Mid', 9999999), HW_MAX_PROBES);
  assert.equal(resolveMaxProbes('Mid', { maxProbes: 196608 }), 196608);
  assert.equal(resolveMaxProbes('High', 'bogus'), 131071);
});

// --- 2. Shader Syntax, Uniforms & Budget Static Audits ---
test('Shaders: GLSL ES 3.00 headers & required M2.5 uniforms present across all shaders', () => {
  for (const [name, src] of Object.entries(SHADER_SOURCES)) {
    assert.ok(src.trimStart().startsWith('#version 300 es'), `${name} missing #version 300 es`);
  }
  const pfs = SHADER_SOURCES.PLANET_FS;
  for (const u of ['uSun', 'uSun2', 'uFogTex', 'uGeoTex', 'uTerrTex', 'uLensTex', 'uBiomePal[8]', 'uHivePal[16]', 'uRouteStyle', 'uConquest', 'uStormInfo', 'uLensMode']) {
    assert.ok(pfs.includes(u), `PLANET_FS missing ${u}`);
  }
  const pvs = SHADER_SOURCES.PROBE_VS;
  for (const u of ['aInstFloat', 'aInstPacked', 'uSliceAge[16]', 'uBlockSize', 'uRenderStride', 'uLineageScale[7]', 'uLineageOfFaction[16]', 'uHivePal[16]', 'uHorizonDot', 'repMorph']) {
    assert.ok(pvs.includes(u), `PROBE_VS missing ${u}`);
  }
  assert.ok(SHADER_SOURCES.ATMO_FS.includes('uConquest') && SHADER_SOURCES.ATMO_FS.includes('uStormKind'));
  assert.ok(SHADER_SOURCES.SKYBOX_FS.includes('uCamRight') && SHADER_SOURCES.SKYBOX_FS.includes('uProjScale'));
});

test('A5.3b: PLANET_FS added texture fetches <= 6 and E58 uTerrTex masked by fog.r', () => {
  const pfs = SHADER_SOURCES.PLANET_FS;
  const terrFetches = (pfs.match(/texelFetch\s*\(\s*uTerrTex/g) || []).length;
  const lensFetches = (pfs.match(/texture\s*\(\s*uLensTex/g) || []).length;
  assert.equal(terrFetches, 4, `Expected 4 uTerrTex fetches, got ${terrFetches}`);
  assert.equal(lensFetches, 1, `Expected 1 uLensTex fetch, got ${lensFetches}`);
  assert.ok(terrFetches + lensFetches <= SHADER_BUDGET.maxAddedFetches);
  // E58: uTerrTex border strictly masked by fog.r
  assert.ok(/texelFetch\s*\(\s*uTerrTex[\s\S]{0,700}fog\.r/.test(pfs), 'uTerrTex must be masked by fog.r (E58)');
});

// --- 3. Biomes (E63), Colorblind (R85), Textures & E59 ---
test('R67 / E63: 6 Alien Biomes sunlit terrain luma strictly <= 0.34 with distinct palettes', () => {
  assert.equal(BIOME_PALETTES.length, 6);
  const plainRgbs = [];
  for (const b of BIOME_PALETTES) {
    assert.equal(b.colors.length, 8);
    // Simulate sunlit diffuse (ndotl=1.0 -> diff=1.10 -> mul = 0.24 + 1.10 * 0.86 = 1.186) on plainCol & highland
    const plain = b.colors[2];
    const high = b.colors[3];
    const sunlitPlainLuma = (0.2126 * plain[0] + 0.7152 * plain[1] + 0.0722 * plain[2]) * 1.186;
    const sunlitHighLuma = (0.2126 * high[0] + 0.7152 * high[1] + 0.0722 * high[2]) * 1.186;
    assert.ok(sunlitPlainLuma <= SHADER_BUDGET.maxSunlitLuma, `Biome ${b.name} plain sunlit luma ${sunlitPlainLuma.toFixed(3)} > 0.34`);
    assert.ok(sunlitHighLuma <= SHADER_BUDGET.maxSunlitLuma, `Biome ${b.name} highland sunlit luma ${sunlitHighLuma.toFixed(3)} > 0.34`);
    plainRgbs.push(plain);
  }
  // Ensure inter-biome distinctness
  let maxDelta = 0;
  for (let i = 0; i < plainRgbs.length; i++) {
    for (let j = i + 1; j < plainRgbs.length; j++) {
      const d = (Math.abs(plainRgbs[i][0] - plainRgbs[j][0]) + Math.abs(plainRgbs[i][1] - plainRgbs[j][1]) + Math.abs(plainRgbs[i][2] - plainRgbs[j][2])) * 255;
      if (d > maxDelta) maxDelta = d;
    }
  }
  assert.ok(maxDelta >= 30, `Expected strong inter-biome RGB delta >= 30, got ${maxDelta.toFixed(1)}`);
});

test('R85: Colorblind palette transforms (normal / deuteranopia / protanopia / tritanopia) preserve distinctness', () => {
  for (const mode of ['normal', 'deuteranopia', 'protanopia', 'tritanopia']) {
    assert.ok(COLORBLIND_MATRICES[mode], `Missing matrix for ${mode}`);
    const p0 = applyColorblindRGB(HIVE_BASE_PALETTE[0], mode);
    const p1 = applyColorblindRGB(HIVE_BASE_PALETTE[1], mode);
    const dist = Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]);
    assert.ok(dist > 0.25, `Mode ${mode} collapsed faction 0 vs 1 contrast (${dist.toFixed(3)})`);
  }
});

test('A5.3b: buildFogTexRGBA8 packs 256x192 RGBA8 with A[7:4] shelter and A[3:0] quarryDepth <= 15', () => {
  const eng = new NMBEngine(42, { m25: true });
  eng.m25.enabled = true;
  eng.m25.presence.quarryDepth[0] = 11;
  eng.m25.presence.cellFx[0] = 4; // CELLFX_QUARRY_COVER
  eng.fog[0] = 1;
  eng.liveVision[0] = 0.75;
  const buf = buildFogTexRGBA8(eng);
  assert.equal(buf.length, 256 * 192 * 4);
  assert.equal(buf[0], 255); // R explored
  assert.ok(buf[1] >= 190 && buf[1] <= 192); // G live
  assert.ok(buf[2] > 0); // B conversion
  const lowNib = buf[3] & 0x0F;
  const highNib = (buf[3] >> 4) & 0x0F;
  assert.equal(lowNib, 11);
  assert.equal(highNib, 15);
});

test('R61 & R81: buildTerrTexRG8 (6 KB) and buildLensTexRGBA8 (12 KB) pack valid data', () => {
  const eng = new NMBEngine(42, { m25: true });
  eng.m25.enabled = true;
  eng.m25.swarm64k.cellFactionCounts[0] = 12; // faction 0 cell 0
  eng.m25.swarm64k.cellTotalCounts[0] = 12;
  eng.m25.coop.truceActive[1] = 1;
  eng.m25.swarm64k.cellFactionCounts[3072 + 1] = 10; // faction 1 cell 1
  const terr = buildTerrTexRG8(eng);
  assert.equal(terr.length, 64 * 48 * 2);
  assert.equal(terr[0], 0);
  assert.ok(terr[1] > 0);
  assert.equal(terr[2], 1 | 0x80); // Truce bit 7 set

  for (const mode of [1, 2, 3]) {
    const lens = buildLensTexRGBA8(eng, mode);
    assert.equal(lens.length, 64 * 48 * 4);
  }
});

test('E59: Render-only stride governor adapts to frame time and never mutates swarm64k sim state', () => {
  let st = computeE59Stride(1, 10.2, false, 0);
  assert.equal(st.stride, 2);
  st = computeE59Stride(st.stride, 11.0, false, st.lowStreak);
  assert.equal(st.stride, 4);
  // Software GL stays at stride 1
  assert.equal(computeE59Stride(1, 25.0, true, 0).stride, 1);

  // Verify pool data untouched by stride
  const pool = createSwarm64kPool(1024);
  for (let i = 0; i < 64; i++) spawnSwarm64kProbe(pool, 0.1, 0.1, 0, i % 6, 0);
  const snapFloat = new Float32Array(pool.vboFloat.subarray(0, 64 * 4));
  const snapPacked = new Uint32Array(pool.vboPacked.subarray(0, 64));
  pool.renderStride = 4;
  assert.equal(pool.activeCount, 64);
  assert.deepEqual(pool.vboFloat.subarray(0, 64 * 4), snapFloat);
  assert.deepEqual(pool.vboPacked.subarray(0, 64), snapPacked);
});

// --- 4. Full NMBRenderer Mock WebGL2 Integration Tests ---
test('A5.3a/b/c Integration: 65,535 & 262,144 & 524,288 probes + chains + 4 lenses stay <= 16 draws (cap 20), 0 violations, dirty-slice <= 640 KB', () => {
    const gl = createMockWebGL2();
    const canvas = createMockCanvas(gl);
    const renderer = new NMBRenderer(canvas);

    // Check R62-HW profile attached
    assert.ok(renderer.hwProfile && HW_TIERS[renderer.hwProfile.tier] === renderer.hwProfile.maxProbes);

    // Test at 65,535 probes first
    const eng64k = new NMBEngine(777, { m25: true, maxProbes: 65535 });
    eng64k.m25.enabled = true;
    const pool64 = eng64k.m25.swarm64k;
    pool64.activeHives = 1;
    while (pool64.activeCount < 65535) {
      const idx = spawnSwarm64kProbe(pool64, ((pool64.activeCount % 100) / 50) - 1, 0.1, pool64.activeCount & 3, pool64.activeCount % 6, 0);
      if (idx === pool64.nullSentinel) break;
    }
    // Start a Living Probe Chain (A5.3c)
    if (!eng64k.m25.chains) eng64k.m25.chains = initM25ChainsState();
    const cid = createLivingChain(eng64k, 0, 0.0, 0.0, -1, 0, 1);
    if (cid >= 0) {
      eng64k.m25.chains.linkCount[cid] = 8;
      for (let k = 0; k < 8; k++) eng64k.m25.chains.linkProbes[cid * 192 + k] = k;
      eng64k.m25.chains.packetLink[cid] = 3;
      eng64k.m25.chains.slingCharging[cid] = 1;
      eng64k.m25.chains.slingChargeT[cid] = 1.5;
    }

    // Warm frame (full upload)
    gl._resetFrameStats();
    renderer.draw(eng64k, 1.0);
    assert.ok(renderer.lastDrawCalls > 0 && renderer.lastDrawCalls <= PLANET_DRAW_CAP, `Draws ${renderer.lastDrawCalls} > ${PLANET_DRAW_CAP}`);
    assert.ok(renderer.lastDrawCalls <= 16, `Expected <= 16 M2.5 Planet draws, got ${renderer.lastDrawCalls}`);
    assert.equal(renderer.drawAssertViolations, 0);
    assert.equal(eng64k.m25.perf.drawAssertViolations, 0);
    // Verify legacy probe buckets 0..4 were NOT drawn when _progProbe ran
    for (let m = 0; m < 5; m++) {
      assert.equal(renderer._meshBuckets[m].count, 0, `Legacy probe bucket ${m} must be empty when PROBE_VS is active`);
    }

    // Steady-state K-block step -> verify dirty-slice bufferSubData <= 640 KB/tick!
    stepSwarm64k(pool64, eng64k.m25.flow?.slots, 0.033);
    gl._resetFrameStats();
    renderer.draw(eng64k, 1.033);
    assert.ok(renderer._lastDirtySliceBytes <= SHADER_BUDGET.maxDirtySliceBytes,
      `Dirty-slice upload ${renderer._lastDirtySliceBytes} B exceeded 640 KB cap`);

    // Cycle all 4 Shader Lenses (0..3) and all 6 Biomes (0..5)
    for (let lm = 0; lm < 4; lm++) {
      renderer.setLensMode(lm);
      renderer.setBiome(lm);
      renderer.draw(eng64k, 1.1 + lm * 0.3);
      assert.ok(renderer.lastDrawCalls <= 16);
      assert.equal(renderer.drawAssertViolations, 0);
    }

    // Scale to 262,144 probes (Ultra tier) and verify single-draw + <= 640 KB dirty-slice!
    const eng256k = new NMBEngine(888, { m25: true, maxProbes: 262144 });
    eng256k.m25.enabled = true;
    const pool256 = eng256k.m25.swarm64k;
    pool256.activeHives = 1;
    while (pool256.activeCount < 262144) {
      const idx = spawnSwarm64kProbe(pool256, ((pool256.activeCount % 200) / 100) - 1, 0.05, pool256.activeCount & 7, pool256.activeCount % 6, 0);
      if (idx === pool256.nullSentinel) break;
    }
    renderer.draw(eng256k, 2.0); // initial full upload
    stepSwarm64k(pool256, eng256k.m25.flow?.slots, 0.033);
    gl._resetFrameStats();
    renderer.draw(eng256k, 2.033);
    assert.ok(renderer.lastDrawCalls <= 16, `262k draws ${renderer.lastDrawCalls} > 16`);
    assert.ok(renderer._lastDirtySliceBytes <= SHADER_BUDGET.maxDirtySliceBytes,
      `262k dirty-slice upload ${renderer._lastDirtySliceBytes} B exceeded 640 KB`);
    assert.equal(renderer.drawAssertViolations, 0);

    // Scale to 524,288 probes (Max tier, K=16) and verify dynamic VBO growth + single-draw + <= 640 KB dirty-slice + E59 stride!
    const eng512k = new NMBEngine(999, { m25: true, maxProbes: 524288 });
    eng512k.m25.enabled = true;
    if (eng512k.m25.swarm64k.maxProbes < 524288) {
      eng512k.m25.swarm64k = createSwarm64kPool(524288);
    }
    const pool512 = eng512k.m25.swarm64k;
    pool512.activeHives = 1;
    while (pool512.activeCount < 524288) {
      const idx = spawnSwarm64kProbe(pool512, ((pool512.activeCount % 200) / 100) - 1, 0.02, pool512.activeCount & 15, pool512.activeCount % 6, 0);
      if (idx === pool512.nullSentinel) break;
    }
    assert.equal(pool512.activeCount, 524288);
    renderer.draw(eng512k, 3.0); // initial full upload resizes VBO to 524,288
    assert.equal(renderer._probeUploadedCap, 524288);
    stepSwarm64k(pool512, eng512k.m25.flow?.slots, 0.033);
    renderer.e59Stride = 2;
    gl._resetFrameStats();
    renderer.draw(eng512k, 3.033);
    assert.ok(renderer.lastDrawCalls <= 16, `512k draws ${renderer.lastDrawCalls} > 16`);
    assert.ok(renderer._lastDirtySliceBytes <= SHADER_BUDGET.maxDirtySliceBytes,
      `512k dirty-slice upload ${renderer._lastDirtySliceBytes} B exceeded 640 KB`);
    assert.equal(pool512.activeCount, 524288, 'E59 stride must never mutate activeCount');
    assert.equal(renderer.drawAssertViolations, 0);

    // Orbit zoom: every probe draws on its own (probe rebuild), still one probe draw
    renderer.zoom = 0.60;
    renderer.targetZoom = 0.60;
    gl._resetFrameStats();
    renderer.draw(eng512k, 3.1);
    assert.ok(renderer.lastDrawCalls <= 16);
    assert.equal(renderer.drawAssertViolations, 0);
});

test('Probe rebuild: silhouette table has 7 lineages x 8 points, counter-clockwise fans from the facet centre, foot down', () => {
  const { pts, centre } = buildProbeSilhouetteTable();
  assert.equal(pts.length, 7 * PROBE_SIL_POINTS * 2);
  assert.equal(centre.length, 7 * 2);
  for (let l = 0; l < 7; l++) {
    const mx = centre[l * 2], my = centre[l * 2 + 1];
    let minY = Infinity, maxY = -Infinity, areaSum = 0;
    for (let i = 0; i < PROBE_SIL_POINTS; i++) {
      const ax = pts[(l * 8 + i) * 2], ay = pts[(l * 8 + i) * 2 + 1];
      const j = (i + 1) % PROBE_SIL_POINTS;
      const bx = pts[(l * 8 + j) * 2], by = pts[(l * 8 + j) * 2 + 1];
      const tri = (ax - mx) * (by - my) - (bx - mx) * (ay - my);
      assert.ok(tri >= -1e-6, `lineage ${l} fan triangle ${i} is clockwise`);
      areaSum += tri;
      minY = Math.min(minY, ay); maxY = Math.max(maxY, ay);
    }
    assert.ok(areaSum > 0.5, `lineage ${l} outline has area`);
    assert.ok(minY >= 0 && minY < 0.2, `lineage ${l} foot sits on the ground (min y ${minY})`);
    assert.ok(maxY > my, `lineage ${l} nose is above the facet centre`);
  }
});

test('Phase A Backwards Compatibility: m25 disabled renders cleanly within <= 20 draws', () => {
  const gl = createMockWebGL2();
  const renderer = new NMBRenderer(createMockCanvas(gl));
  const eng = new NMBEngine(101, { m25: false });
  renderer.draw(eng, 1.0);
  assert.ok(renderer.lastDrawCalls > 0 && renderer.lastDrawCalls <= PLANET_DRAW_CAP);
  assert.equal(renderer.drawAssertViolations, 0);
});

// --- 5. Iteration 2 Regression Tests ---
test('Regression MAJOR-1: uTerrTex (>= 0.5s) and uLensTex (>= 0.25s) refresh periodically across frames', () => {
  const gl = createMockWebGL2();
  const renderer = new NMBRenderer(createMockCanvas(gl));
  const eng = new NMBEngine(4242, { m25: true, maxProbes: 16384 });
  eng.m25.enabled = true;
  renderer.setLensMode(1);

  // Frame 0 at t=1.0 initializes _lastDrawT and uploads lens immediately
  renderer.draw(eng, 1.0);
  gl._resetFrameStats();

  // Advance in 0.05s increments across 0.60s (12 frames)
  for (let i = 1; i <= 12; i++) {
    renderer.draw(eng, 1.0 + i * 0.05);
  }
  const terrUploads = gl._stats.texSubImageCalls.filter(c => c.unit === gl.TEXTURE2 && c.w === 64 && c.h === 48);
  const lensUploads = gl._stats.texSubImageCalls.filter(c => c.unit === gl.TEXTURE3 && c.w === 64 && c.h === 48);
  assert.ok(terrUploads.length >= 1, `Expected >= 1 periodic uTerrTex upload over 0.6s, got ${terrUploads.length}`);
  assert.ok(lensUploads.length >= 2, `Expected >= 2 periodic uLensTex uploads over 0.6s, got ${lensUploads.length}`);
});

test('Regression C1 Iter2 DEFECT-1: sparse-frame wall-clock cadence for uTerrTex (0.5s) & uLensTex (0.25s) + lensMode 0 guard', () => {
  const gl = createMockWebGL2();
  const renderer = new NMBRenderer(createMockCanvas(gl));
  const eng = new NMBEngine(4243, { m25: true, maxProbes: 16384 });
  eng.m25.enabled = true;
  renderer.setLensMode(1);

  const times = [0.0, 0.1, 0.3, 0.6, 1.1];
  const terrTimes = [];
  const lensTimes = [];
  for (const t of times) {
    gl._resetFrameStats();
    renderer.draw(eng, t);
    if (gl._stats.texSubImageCalls.some(c => c.unit === gl.TEXTURE2 && c.w === 64 && c.h === 48)) {
      terrTimes.push(t);
    }
    if (gl._stats.texSubImageCalls.some(c => c.unit === gl.TEXTURE3 && c.w === 64 && c.h === 48)) {
      lensTimes.push(t);
    }
  }
  assert.deepEqual(terrTimes, [0.0, 0.6, 1.1], `Expected uTerrTex uploads at [0.0, 0.6, 1.1], got ${JSON.stringify(terrTimes)}`);
  assert.deepEqual(lensTimes, [0.0, 0.3, 0.6, 1.1], `Expected uLensTex uploads at [0.0, 0.3, 0.6, 1.1], got ${JSON.stringify(lensTimes)}`);

  // lensMode = 0 must trigger 0 uLensTex uploads across the same cadence
  const gl0 = createMockWebGL2();
  const renderer0 = new NMBRenderer(createMockCanvas(gl0));
  renderer0.setLensMode(0);
  let lens0Uploads = 0;
  for (const t of times) {
    gl0._resetFrameStats();
    renderer0.draw(eng, t);
    lens0Uploads += gl0._stats.texSubImageCalls.filter(c => c.unit === gl0.TEXTURE3 && c.w === 64 && c.h === 48).length;
  }
  assert.equal(lens0Uploads, 0, `Expected 0 uLensTex uploads when lensMode=0, got ${lens0Uploads}`);
});

test('Regression MAJOR-2 & MAJOR-3: PROBE_VS samples uGeoTex elevation and gates enemy probes on uFogTex.g', () => {
  const src = SHADER_SOURCES.PROBE_VS;
  assert.ok(src.includes('uniform sampler2D uFogTex;'), 'PROBE_VS must declare uFogTex');
  assert.ok(src.includes('uniform sampler2D uGeoTex;'), 'PROBE_VS must declare uGeoTex');
  assert.ok(src.includes('texture(uFogTex, geoUV).g < 0.08'), 'PROBE_VS must gate non-player probes on uFogTex.g');
  assert.ok(src.includes('texture(uGeoTex, geoUV).r'), 'PROBE_VS must sample uGeoTex elevation');
  assert.ok(src.includes('1.0015 + hGeo + alt'), 'PROBE_VS must displace probes above terrain hGeo');

  const gl = createMockWebGL2();
  const renderer = new NMBRenderer(createMockCanvas(gl));
  const fogBind = gl._stats.uniform1iCalls.find(c => c.program === renderer._progProbe && c.loc?.name === 'uFogTex');
  const geoBind = gl._stats.uniform1iCalls.find(c => c.program === renderer._progProbe && c.loc?.name === 'uGeoTex');
  assert.equal(fogBind?.v, 0, 'PROBE_VS uFogTex must be bound to texture unit 0');
  assert.equal(geoBind?.v, 1, 'PROBE_VS uGeoTex must be bound to texture unit 1');
});

test('Regression C1 #1 & R2 MINOR-1: activeCount overflow/Infinity clamping + casualty swap-remove full VBO sync', () => {
  const gl = createMockWebGL2();
  const renderer = new NMBRenderer(createMockCanvas(gl));
  const eng = new NMBEngine(5151, { m25: true, maxProbes: 16384 });
  eng.m25.enabled = true;
  const pool = eng.m25.swarm64k;
  for (let i = 0; i < 100; i++) spawnSwarm64kProbe(pool, 0.1, 0.1, 0, 0, 0);

  // 1) Infinity activeCount -> returns 0, no instanced probe draw, no VBO blowup
  pool.activeCount = Infinity;
  const capBefore = renderer._probeUploadedCap;
  gl._resetFrameStats();
  renderer.draw(eng, 1.0);
  const probeDrawsInf = gl._stats.instancedDraws.filter(d => d.program === renderer._progProbe);
  assert.equal(probeDrawsInf.length, 0, 'Infinity activeCount must not draw probes');
  assert.equal(renderer._probeUploadedCap, capBefore, 'Infinity activeCount must not grow VBO');

  // 2) activeCount > maxProbes -> clamped cleanly to pool buffer capacity (16384)
  pool.activeCount = 999999;
  gl._resetFrameStats();
  renderer.draw(eng, 1.05);
  const probeDrawsOob = gl._stats.instancedDraws.filter(d => d.program === renderer._progProbe);
  assert.equal(probeDrawsOob.length, 1);
  assert.ok(probeDrawsOob[0].instCount <= 16384, `OOB activeCount must clamp <= 16384, got ${probeDrawsOob[0].instCount}`);
  assert.equal(renderer._probeUploadedCap, capBefore, 'OOB activeCount must not reallocate VBO above pool cap');

  // 3) Casualty swap-remove (activeCount drops while dirtySliceCount > 0) -> forces full VBO sync
  pool.activeCount = 100;
  renderer.draw(eng, 1.10);
  pool.tick = (pool.tick || 0) + 1;
  pool.activeCount = 80;
  pool.dirtySliceStart = 0;
  pool.dirtySliceCount = 8;
  renderer.draw(eng, 1.133);
  assert.equal(renderer._lastDirtySliceBytes, 80 * 20, 'Casualty swap-remove must trigger full VBO sync');
});

test('Regression C1 #2 & #3: quarryDepth out-of-range/NaN/Infinity clamped to [0, 15] in Fog & Lens mode 2', () => {
  const qd = new Float32Array(64 * 48);
  qd[0] = -1;
  qd[1] = 16;
  qd[2] = 999;
  qd[3] = NaN;
  qd[4] = Infinity;
  qd[5] = 7;

  const mockEng = {
    fogW: 64,
    fogH: 48,
    fog: new Uint8Array(64 * 48).fill(1),
    liveVision: new Float32Array(64 * 48).fill(1),
    m25: { enabled: true, presence: { quarryDepth: qd, cellFx: new Uint8Array(64 * 48) } }
  };

  const fogPx = buildFogTexRGBA8(mockEng);
  assert.equal(fogPx[0 * 4 + 3] & 0x0F, 0, '-1 must clamp to 0');
  assert.equal(fogPx[1 * 4 + 3] & 0x0F, 15, '16 must clamp to 15 (not wrap to 0)');
  assert.equal(fogPx[2 * 4 + 3] & 0x0F, 15, '999 must clamp to 15');
  assert.equal(fogPx[3 * 4 + 3] & 0x0F, 0, 'NaN must clamp to 0');
  assert.equal(fogPx[4 * 4 + 3] & 0x0F, 15, 'Infinity must clamp to 15');
  assert.equal(fogPx[5 * 4 + 3] & 0x0F, 7, '7 must remain 7');

  const lensPx = buildLensTexRGBA8(mockEng, 2);
  assert.equal(lensPx[0 * 4], 0, 'Lens mode 2: -1 -> 0');
  assert.equal(lensPx[1 * 4], 255, 'Lens mode 2: 16 -> 255 (15 * 17)');
  assert.equal(lensPx[2 * 4], 255, 'Lens mode 2: 999 -> 255');
  assert.equal(lensPx[3 * 4], 0, 'Lens mode 2: NaN -> 0');
  assert.equal(lensPx[4 * 4], 255, 'Lens mode 2: Infinity -> 255');
  assert.equal(lensPx[5 * 4], 7 * 17, 'Lens mode 2: 7 -> 119');
});

test('Regression C1 #4: applyColorblindRGB sanitizes NaN / -Infinity / +Infinity before matrix multiply', () => {
  const modes = ['normal', 'deuteranopia', 'protanopia', 'tritanopia'];
  const badInputs = [
    [Infinity, 0, 0],
    [NaN, -Infinity, 0.5],
    [-10, Infinity, NaN]
  ];
  for (const mode of modes) {
    for (const inp of badInputs) {
      const out = applyColorblindRGB(inp, mode);
      for (let k = 0; k < 3; k++) {
        assert.ok(Number.isFinite(out[k]) && out[k] >= 0 && out[k] <= 1,
          `applyColorblindRGB(${JSON.stringify(inp)}, ${mode})[${k}] = ${out[k]} not finite in [0,1]`);
      }
    }
  }
});

test('Regression C2 #1: throwing getExtension(WEBGL_debug_renderer_info) still falls back to RENDERER & detects SwiftShader', () => {
  const gl = createMockWebGL2({
    renderer: 'Google SwiftShader',
    vendor: 'Google Inc.',
    maxTextureSize: 8192,
    maxVertexUniformVectors: 1024
  });
  gl.getExtension = () => { throw new Error('blocked by privacy sandbox'); };
  const profile = detectHardwareTier(gl, { hardwareConcurrency: 16, deviceMemory: 16, cpuSliceMsOverride: 0.4 });
  assert.equal(profile.isSoftwareGL, true, 'SwiftShader must still be detected via gl.RENDERER fallback');
  assert.equal(profile.tier, 'Low');
  assert.equal(profile.maxTextureSize, 8192);
  assert.equal(profile.maxVertexUniformVectors, 1024);
});

test('Regression C2 #2: slow 19 ms/draw GPU warmup bailout reports real >= 19 ms cost, classifies Low, <= 50 ms wall, 0 leaks', () => {
  const gl = createMockWebGL2({
    renderer: 'Mock Slow GPU',
    vendor: 'Mock Vendor',
    maxTextureSize: 16384,
    maxVertexUniformVectors: 4096
  });
  gl.drawElementsInstanced = () => {
    const end = performance.now() + 19;
    while (performance.now() < end) { /* simulate 19 ms GPU stall */ }
  };
  const profile = detectHardwareTier(gl, { hardwareConcurrency: 16, deviceMemory: 16, cpuSliceMsOverride: 0.4 });
  assert.ok(profile.gpuMs >= 19, `Expected gpuMs >= 19 on slow GPU, got ${profile.gpuMs}`);
  assert.equal(profile.tier, 'Low', `Slow GPU must classify Low, got ${profile.tier}`);
  assert.ok(profile.elapsedMs <= 50, `Wall time ${profile.elapsedMs.toFixed(2)} ms exceeded 50 ms cap`);
  assert.equal(gl._live.shaders.size, 0, 'Zero shader leaks');
  assert.equal(gl._live.programs.size, 0, 'Zero program leaks');
  assert.equal(gl._live.buffers.size, 0, 'Zero buffer leaks');
  assert.equal(gl._live.vaos.size, 0, 'Zero VAO leaks');
  assert.equal(gl._live.textures.size, 0, 'Zero texture leaks');
  assert.equal(gl._live.fbos.size, 0, 'Zero FBO leaks');
});

test('Regression C2 Iter3 DEFECT-1: hostile navigator with throwing getters falls back to cores=4, memoryGB=4', () => {
  const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    const hostileNav = {};
    Object.defineProperty(hostileNav, 'hardwareConcurrency', {
      get() { throw new Error('SecurityError: hardwareConcurrency blocked'); }
    });
    Object.defineProperty(hostileNav, 'deviceMemory', {
      get() { throw new Error('SecurityError: deviceMemory blocked'); }
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: hostileNav,
      configurable: true,
      writable: true
    });
    const profile = detectHardwareTier(null, { cpuSliceMsOverride: 1.5 });
    assert.equal(profile.cores, 4, `Expected cores fallback to 4, got ${profile.cores}`);
    assert.equal(profile.memoryGB, 4, `Expected memoryGB fallback to 4, got ${profile.memoryGB}`);

    // Also verify a throwing globalThis.navigator getter itself falls back cleanly
    Object.defineProperty(globalThis, 'navigator', {
      get() { throw new Error('SecurityError: navigator blocked'); },
      configurable: true
    });
    const profile2 = detectHardwareTier(null, { cpuSliceMsOverride: 1.5 });
    assert.equal(profile2.cores, 4, `Expected cores fallback to 4 when navigator getter throws, got ${profile2.cores}`);
    assert.equal(profile2.memoryGB, 4, `Expected memoryGB fallback to 4 when navigator getter throws, got ${profile2.memoryGB}`);
  } finally {
    if (origDesc) {
      Object.defineProperty(globalThis, 'navigator', origDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('Regression C1 Iter4 DEFECT-1: same-tick kill+spawn (net activeCount unchanged, totalCasualties increased) triggers full VBO sync', () => {
  const gl = createMockWebGL2();
  const canvas = createMockCanvas(gl);
  const renderer = new NMBRenderer(canvas);

  const eng = new NMBEngine(1234, { m25: true, maxProbes: 65535 });
  eng.m25.enabled = true;
  const pool = eng.m25.swarm64k;
  pool.activeHives = 1;
  const targetActive = 4096;
  while (pool.activeCount < targetActive) {
    const idx = spawnSwarm64kProbe(pool, ((pool.activeCount % 100) / 50) - 1, 0.1, pool.activeCount & 3, pool.activeCount % 6, 0);
    if (idx === pool.nullSentinel) break;
  }
  assert.equal(pool.activeCount, targetActive);

  // Warm frame (initial full upload) + one steady-state tick
  renderer.draw(eng, 1.0);
  stepSwarm64k(pool, eng.m25.flow?.slots, 0.033);
  renderer.draw(eng, 1.033);

  const prevTick = renderer._lastSwarmTick;
  const prevActive = renderer._lastSwarmActiveCount;
  const prevCas = renderer._lastSwarmCasualties;
  assert.equal(prevActive, targetActive);

  // Simulate same-tick casualty + replacement spawn:
  // kill slot 0 (swap-removes tail into slot 0), increment totalCasualties,
  // then spawn 1 replacement probe at the tail so activeCount is UNCHANGED,
  // while advancing tick by +1 with a small dirtySliceCount (< activeCount).
  killSwarm64kProbe(pool, 0);
  pool.totalCasualties = prevCas + 1;
  const repIdx = spawnSwarm64kProbe(pool, 0.42, -0.37, 2, 1, 0);
  assert.equal(repIdx, targetActive - 1, 'Replacement probe must occupy the tail slot');
  assert.equal(pool.activeCount, prevActive, 'Net activeCount must be unchanged');
  pool.tick = prevTick + 1;
  pool.dirtySliceStart = 0;
  pool.dirtySliceCount = 256;

  gl._resetFrameStats();
  renderer.draw(eng, 1.066);

  const probeUploads = gl._stats.subDataCalls.filter(c => c.program === renderer._progProbe);
  assert.equal(probeUploads.length, 2, `Expected 2 full VBO uploads (float + packed), got ${probeUploads.length}`);
  assert.equal(probeUploads[0].offset, 0, 'Float VBO full sync must start at offset 0');
  assert.equal(probeUploads[0].bytes, targetActive * 16, `Float VBO full sync must upload ${targetActive * 16} B`);
  assert.equal(probeUploads[1].offset, 0, 'Packed VBO full sync must start at offset 0');
  assert.equal(probeUploads[1].bytes, targetActive * 4, `Packed VBO full sync must upload ${targetActive * 4} B`);
  assert.equal(renderer._lastDirtySliceBytes, targetActive * 20);
  assert.equal(renderer._lastSwarmCasualties, pool.totalCasualties);

  // Next tick with no new casualties must return to partial dirty-slice upload
  pool.tick = prevTick + 2;
  pool.dirtySliceStart = 256;
  pool.dirtySliceCount = 256;
  gl._resetFrameStats();
  renderer.draw(eng, 1.099);

  const sliceUploads = gl._stats.subDataCalls.filter(c => c.program === renderer._progProbe);
  assert.equal(sliceUploads.length, 2, `Expected 2 dirty-slice uploads, got ${sliceUploads.length}`);
  assert.equal(sliceUploads[0].offset, 256 * 16, 'Steady-state float upload must use dirtySliceStart offset');
  assert.equal(sliceUploads[0].bytes, 256 * 16, 'Steady-state float upload must only upload dirtySliceCount');
  assert.equal(sliceUploads[1].offset, 256 * 4, 'Steady-state packed upload must use dirtySliceStart offset');
  assert.equal(sliceUploads[1].bytes, 256 * 4, 'Steady-state packed upload must only upload dirtySliceCount');
  assert.equal(renderer._lastDirtySliceBytes, 256 * 20);
});

console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
