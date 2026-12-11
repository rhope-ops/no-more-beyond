// Phase B Wave B0 — Seamless Zoom-Out Star System WebGL2 + 2D HUD Renderer (R37, A23)
// Shares NMBRenderer's existing WebGL2 context (`gl`) and 2D overlay (`hudCtx`).
// Hard GPU draw-call budget: <= 6 draw calls in Space view (<= 24 combined cap).

import { GAME } from './catalog.js';
import { ORBIT_SIN_LUT, ORBIT_COS_LUT } from './sim/system/orbits.js';

const STARFIELD_COUNT = 420;
const ORBIT_SEGMENTS = 96;
const MAX_BODY_INSTANCES = 32;
const MAX_SPACE_LINES = 256;       // Relay links + patrol route segments + ore stream trails
const MAX_SPACE_ENTITIES = 192;    // Relays (64) + Ore streams (64) + Corsairs (24) + Patrols (32)
const _wpScratchA = { x: 0, y: 0 };
const _wpScratchB = { x: 0, y: 0 };

function compileSpaceShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('SpaceRenderer shader compile error: ' + log);
  }
  return s;
}

function createSpaceProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileSpaceShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileSpaceShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('SpaceRenderer program link error: ' + gl.getProgramInfoLog(p));
  }
  return p;
}

const VS_STARFIELD = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in float aSize;
layout(location = 2) in float aBright;
uniform float uTime;
uniform float uAlpha;
out float vBright;
void main() {
  gl_Position = vec4(aPos, 0.99, 1.0);
  gl_PointSize = aSize;
  float twinkle = 0.82 + 0.18 * sin(uTime * 1.4 + aPos.x * 37.0 + aPos.y * 53.0);
  vBright = aBright * twinkle * uAlpha;
}`;

const FS_STARFIELD = `#version 300 es
precision highp float;
in float vBright;
out vec4 outColor;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = dot(c, c);
  if (d > 0.25) discard;
  float a = smoothstep(0.25, 0.02, d) * vBright;
  outColor = vec4(0.86, 0.90, 0.96, a);
}`;

const VS_ORBIT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aColor;
uniform vec2 uScale;
uniform vec2 uPan;
uniform float uAlpha;
out vec4 vColor;
void main() {
  vec2 ndc = (aPos + uPan) * uScale;
  gl_Position = vec4(ndc, 0.5, 1.0);
  vColor = vec4(aColor.rgb, aColor.a * uAlpha);
}`;

const FS_ORBIT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
  outColor = vColor;
}`;

const VS_DISC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec2 aCenter;
layout(location = 2) in float aRadius;
layout(location = 3) in vec4 aColor;
layout(location = 4) in float aKind; // 0=star, 1=home, 2=mineable, 3=rival
uniform vec2 uScale;
uniform vec2 uPan;
uniform float uAlpha;
out vec2 vUv;
out vec4 vColor;
out float vKind;
out float vAlpha;
void main() {
  vec2 world = aCenter + aQuad * aRadius;
  vec2 ndc = (world + uPan) * uScale;
  gl_Position = vec4(ndc, 0.1, 1.0);
  vUv = aQuad;
  vColor = aColor;
  vKind = aKind;
  vAlpha = uAlpha;
}`;

const FS_DISC = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
in float vKind;
in float vAlpha;
uniform float uTime;
out vec4 outColor;
void main() {
  float r = length(vUv);
  if (vKind < 0.5) {
    // Central Star + soft corona
    if (r > 1.0) discard;
    float core = smoothstep(0.46, 0.22, r);
    float corona = exp(-r * 3.4) * (0.85 + 0.15 * sin(uTime * 2.1 + atan(vUv.y, vUv.x) * 4.0));
    vec3 col = mix(vec3(0.95, 0.62, 0.22), vec3(1.0, 0.96, 0.84), core);
    float a = clamp(core + corona * 0.72, 0.0, 1.0) * vAlpha;
    outColor = vec4(col, a);
    return;
  }
  if (r > 1.0) discard;
  float edge = smoothstep(1.0, 0.72, r);
  // Subtle directional starlight shading
  float shade = 0.68 + 0.32 * clamp(1.0 - r * 0.6, 0.0, 1.0);
  vec3 col = vColor.rgb * shade;
  // Focused/home rim glow
  if (vKind > 0.5 && vKind < 1.5 && r > 0.72) {
    col += vec3(0.28, 0.42, 0.48) * smoothstep(0.72, 0.92, r);
  }
  outColor = vec4(col, vColor.a * edge * vAlpha);
}`;

export class SpaceRenderer {
  constructor(gl, hudCtx) {
    this.gl = gl;
    this.hudCtx = hudCtx;
    this.panX = 0;
    this.panY = 0;
    this._inited = false;
    this._orbitSeedKey = '';
    this._orbitVertCount = 0;
    this._bodyInstanceData = new Float32Array(MAX_BODY_INSTANCES * 8);
    this._entityInstanceData = new Float32Array(MAX_SPACE_ENTITIES * 8);
    this._dynLineData = new Float32Array(MAX_SPACE_LINES * 2 * 6);
    this._starInstanceData = new Float32Array(8);
    this._lastScaleX = 1;
    this._lastScaleY = 1;
    this._lastW = 1280;
    this._lastH = 720;
    if (gl) this._initGl();
  }

  _initGl() {
    const gl = this.gl;
    this._progStar = createSpaceProgram(gl, VS_STARFIELD, FS_STARFIELD);
    this._uStar = {
      uTime: gl.getUniformLocation(this._progStar, 'uTime'),
      uAlpha: gl.getUniformLocation(this._progStar, 'uAlpha')
    };

    this._progOrbit = createSpaceProgram(gl, VS_ORBIT, FS_ORBIT);
    this._uOrbit = {
      uScale: gl.getUniformLocation(this._progOrbit, 'uScale'),
      uPan: gl.getUniformLocation(this._progOrbit, 'uPan'),
      uAlpha: gl.getUniformLocation(this._progOrbit, 'uAlpha')
    };

    this._progDisc = createSpaceProgram(gl, VS_DISC, FS_DISC);
    this._uDisc = {
      uScale: gl.getUniformLocation(this._progDisc, 'uScale'),
      uPan: gl.getUniformLocation(this._progDisc, 'uPan'),
      uAlpha: gl.getUniformLocation(this._progDisc, 'uAlpha'),
      uTime: gl.getUniformLocation(this._progDisc, 'uTime')
    };

    // 1. Static deterministic starfield VAO
    const starData = new Float32Array(STARFIELD_COUNT * 4);
    let s = 0x13579BDF;
    const nextRand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < STARFIELD_COUNT; i++) {
      starData[i * 4 + 0] = nextRand() * 2 - 1;
      starData[i * 4 + 1] = nextRand() * 2 - 1;
      starData[i * 4 + 2] = 1.0 + nextRand() * 2.2;
      starData[i * 4 + 3] = 0.22 + nextRand() * 0.58;
    }
    this._starVao = gl.createVertexArray();
    this._starVb = gl.createBuffer();
    gl.bindVertexArray(this._starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._starVb);
    gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 16, 12);

    // 2. Orbit lines VAO (rebuilt only when system seed/bodies change)
    this._orbitVao = gl.createVertexArray();
    this._orbitVb = gl.createBuffer();
    gl.bindVertexArray(this._orbitVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._orbitVb);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_BODY_INSTANCES * ORBIT_SEGMENTS * 2 * 6 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);

    // 3. Instanced disc quad VAO (shared for Star + all System Bodies)
    const quadVerts = new Float32Array([
      -1, -1,  1, -1, -1,  1,
      -1,  1,  1, -1,  1,  1
    ]);
    this._discVao = gl.createVertexArray();
    this._quadVb = gl.createBuffer();
    this._instVb = gl.createBuffer();
    gl.bindVertexArray(this._discVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._quadVb);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this._instVb);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_SPACE_ENTITIES * 8 * 4, gl.DYNAMIC_DRAW);
    // loc 1: aCenter (vec2), loc 2: aRadius (float), loc 3: aColor (vec4), loc 4: aKind (float)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 8);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 12);
    gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 32, 28);
    gl.vertexAttribDivisor(4, 1);

    // 4. Dynamic lines VAO (Relay links, Patrol routes, Mass-Driver beams — 1 batched gl.LINES call)
    this._dynLineVao = gl.createVertexArray();
    this._dynLineVb = gl.createBuffer();
    gl.bindVertexArray(this._dynLineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._dynLineVb);
    gl.bufferData(gl.ARRAY_BUFFER, this._dynLineData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);

    gl.bindVertexArray(null);
    this._inited = true;
  }

  _rebuildOrbitsIfNeeded(engine) {
    const sp = engine.space;
    if (!sp || !sp.bodies) return;
    const key = `${engine.seed}:${sp.bodies.length}:${sp.systemSize}`;
    if (key === this._orbitSeedKey) return;
    this._orbitSeedKey = key;

    const bodies = sp.bodies;
    const count = Math.min(bodies.length, MAX_BODY_INSTANCES);
    const floatsPerVert = 6;
    const verts = new Float32Array(count * ORBIT_SEGMENTS * 2 * floatsPerVert);
    const lutLen = ORBIT_SIN_LUT.length;
    let ptr = 0;

    for (let i = 0; i < count; i++) {
      const b = bodies[i];
      const a = b.orbitR;
      const e = b.ecc || 0;
      const sm = b.semiMinor !== undefined ? b.semiMinor : a * Math.sqrt(Math.max(0.01, 1 - e * e));
      const cArg = b.cosArgP !== undefined ? b.cosArgP : 1;
      const sArg = b.sinArgP !== undefined ? b.sinArgP : 0;

      let cr = 0.42, cg = 0.56, cb = 0.64, ca = 0.24;
      if (b.kind === 'home') { cr = 0.35; cg = 0.80; cb = 0.76; ca = 0.48; }
      else if (b.kind === 'rival') { cr = 0.85; cg = 0.42; cb = 0.34; ca = 0.34; }

      for (let seg = 0; seg < ORBIT_SEGMENTS; seg++) {
        const idx0 = Math.floor((seg / ORBIT_SEGMENTS) * lutLen) & (lutLen - 1);
        const idx1 = Math.floor(((seg + 1) / ORBIT_SEGMENTS) * lutLen) & (lutLen - 1);

        const lx0 = a * (ORBIT_COS_LUT[idx0] - e);
        const ly0 = sm * ORBIT_SIN_LUT[idx0];
        const x0 = lx0 * cArg - ly0 * sArg;
        const y0 = lx0 * sArg + ly0 * cArg;

        const lx1 = a * (ORBIT_COS_LUT[idx1] - e);
        const ly1 = sm * ORBIT_SIN_LUT[idx1];
        const x1 = lx1 * cArg - ly1 * sArg;
        const y1 = lx1 * sArg + ly1 * cArg;

        verts[ptr++] = x0; verts[ptr++] = y0;
        verts[ptr++] = cr; verts[ptr++] = cg; verts[ptr++] = cb; verts[ptr++] = ca;
        verts[ptr++] = x1; verts[ptr++] = y1;
        verts[ptr++] = cr; verts[ptr++] = cg; verts[ptr++] = cb; verts[ptr++] = ca;
      }
    }

    this._orbitVertCount = ptr / floatsPerVert;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this._orbitVb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts.subarray(0, ptr));
  }

  _computeScale(w, h, zoom) {
    const zMin = GAME.space.zoomBlendStart ?? 0.92;
    const zMax = GAME.space.zoomSystemMax ?? 2.0;
    const tZoom = Math.max(0, Math.min(1, (zoom - zMin) / Math.max(0.01, zMax - zMin)));
    // Closer zoom shows inner system larger; zoom=2.0 shows entire 1.0-radius outer belt comfortably
    const systemRadiusScale = 1.35 - tZoom * 0.48;
    const aspect = w / Math.max(1, h);
    const scaleX = systemRadiusScale / Math.max(1, aspect);
    const scaleY = systemRadiusScale * Math.min(1, aspect);
    this._lastScaleX = scaleX;
    this._lastScaleY = scaleY;
    this._lastW = w;
    this._lastH = h;
    return { scaleX, scaleY };
  }

  worldToScreen(wx, wy) {
    const ndcX = (wx + this.panX) * this._lastScaleX;
    const ndcY = (wy + this.panY) * this._lastScaleY;
    return {
      sx: (ndcX * 0.5 + 0.5) * this._lastW,
      sy: (0.5 - ndcY * 0.5) * this._lastH
    };
  }

  pickBodyAt(sx, sy, engine, w, h, zoom) {
    const sp = engine && engine.space;
    if (!sp || !sp.unlocked || !sp.bodies) return null;
    this._computeScale(w, h, zoom);
    let best = null;
    let bestDist = 26; // px hit radius
    for (let i = 0; i < sp.bodies.length; i++) {
      const b = sp.bodies[i];
      const pos = this.worldToScreen(sp.bodyX[i], sp.bodyY[i]);
      const d = Math.hypot(sx - pos.sx, sy - pos.sy);
      const hitR = Math.max(16, b.radius * Math.min(w, h) * 0.65);
      if (d <= Math.max(bestDist, hitR) && d < bestDist + 10) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  /**
   * Renders Star System pass using <= 4 GPU draw calls.
   * Returns exact GPU draw call count for honest reporting in NMBRenderer.lastDrawCalls.
   */
  draw(engine, t, w, h, dpr, zoom, isFullSystem = true) {
    if (!this._inited || !engine || !engine.space || !engine.space.unlocked) return 0;
    const gl = this.gl;
    const sp = engine.space;
    let drawCalls = 0;

    const blendStart = GAME.space.zoomBlendStart ?? 0.92;
    const fullStart = GAME.space.zoomSystemFull ?? 1.15;
    const alpha = isFullSystem
      ? 1.0
      : Math.max(0, Math.min(1, (zoom - blendStart) / Math.max(0.01, fullStart - blendStart)));
    if (alpha <= 0.005) return 0;

    const { scaleX, scaleY } = this._computeScale(w, h, zoom);
    this._rebuildOrbitsIfNeeded(engine);

    gl.viewport(0, 0, Math.round(w * dpr), Math.round(h * dpr));
    if (isFullSystem) {
      gl.clearColor(0.025, 0.032, 0.048, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Draw 1: Starfield (only in full system view; planet pass already has backdrop during cross-fade)
    if (isFullSystem) {
      gl.useProgram(this._progStar);
      gl.uniform1f(this._uStar.uTime, t);
      gl.uniform1f(this._uStar.uAlpha, alpha);
      gl.bindVertexArray(this._starVao);
      gl.drawArrays(gl.POINTS, 0, STARFIELD_COUNT);
      drawCalls++;
    }

    // Draw 2: All Orbital Ellipses (1 batched gl.LINES draw call)
    if (this._orbitVertCount > 0) {
      gl.useProgram(this._progOrbit);
      gl.uniform2f(this._uOrbit.uScale, scaleX, scaleY);
      gl.uniform2f(this._uOrbit.uPan, this.panX, this.panY);
      gl.uniform1f(this._uOrbit.uAlpha, alpha);
      gl.bindVertexArray(this._orbitVao);
      gl.drawArrays(gl.LINES, 0, this._orbitVertCount);
      drawCalls++;
    }

    // Draw 3: Central Star + Corona (1 instanced quad)
    const starR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 1.45;
    const sd = this._starInstanceData;
    sd[0] = 0; sd[1] = 0; sd[2] = starR;
    sd[3] = 1.0; sd[4] = 0.82; sd[5] = 0.45; sd[6] = 1.0; sd[7] = 0.0;
    gl.useProgram(this._progDisc);
    gl.uniform2f(this._uDisc.uScale, scaleX, scaleY);
    gl.uniform2f(this._uDisc.uPan, this.panX, this.panY);
    gl.uniform1f(this._uDisc.uAlpha, alpha);
    gl.uniform1f(this._uDisc.uTime, t);
    gl.bindVertexArray(this._discVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._instVb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sd);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    drawCalls++;

    // Draw 4: All System Bodies (1 instanced draw call for Home + Asteroids/Moons + Rivals)
    const bodies = sp.bodies;
    const count = Math.min(bodies.length, MAX_BODY_INSTANCES);
    if (count > 0) {
      const bd = this._bodyInstanceData;
      for (let i = 0; i < count; i++) {
        const b = bodies[i];
        const base = i * 8;
        bd[base + 0] = sp.bodyX[i];
        bd[base + 1] = sp.bodyY[i];
        bd[base + 2] = Math.max(0.012, b.radius * (b.id === sp.focusedPlanetId ? 1.25 : 1.0));
        const occDim = sp.bodyOccluded[i] ? 0.52 : 1.0;
        if (b.kind === 'home') {
          bd[base + 3] = 0.34 * occDim; bd[base + 4] = 0.82 * occDim; bd[base + 5] = 0.78 * occDim; bd[base + 6] = 1.0;
          bd[base + 7] = 1.0;
        } else if (b.kind === 'rival') {
          bd[base + 3] = 0.88 * occDim; bd[base + 4] = 0.38 * occDim; bd[base + 5] = 0.30 * occDim; bd[base + 6] = 1.0;
          bd[base + 7] = 3.0;
        } else {
          bd[base + 3] = 0.68 * occDim; bd[base + 4] = 0.72 * occDim; bd[base + 5] = 0.76 * occDim; bd[base + 6] = 0.92;
          bd[base + 7] = 2.0;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this._instVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bd.subarray(0, count * 8));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
      drawCalls++;
    }

    // Draw 5: Batched Relay Links, Mass-Driver Beams & Patrol Route Segments (1 gl.LINES call)
    const ld = this._dynLineData;
    let lPtr = 0;
    const maxLineFloats = MAX_SPACE_LINES * 12;
    const pushSeg = (x0, y0, x1, y1, r, g, b, a) => {
      if (lPtr + 12 > maxLineFloats) return;
      ld[lPtr++] = x0; ld[lPtr++] = y0; ld[lPtr++] = r; ld[lPtr++] = g; ld[lPtr++] = b; ld[lPtr++] = a;
      ld[lPtr++] = x1; ld[lPtr++] = y1; ld[lPtr++] = r; ld[lPtr++] = g; ld[lPtr++] = b; ld[lPtr++] = a;
    };

    if (sp.relays && Array.isArray(sp.relays.nodes)) {
      const rNodes = sp.relays.nodes;
      for (let i = 1; i < rNodes.length; i++) {
        const nd = rNodes[i];
        if (!nd.alive || !nd.reachable || nd.routePrev < 0 || nd.routePrev >= rNodes.length) continue;
        const prev = rNodes[nd.routePrev];
        if (!prev || !prev.alive) continue;
        pushSeg(prev.x, prev.y, nd.x, nd.y, 0.32, 0.84, 0.78, 0.42);
      }
    }

    if (sp.patrols) {
      const routes = sp.patrols.routes || [];
      for (let i = 0; i < routes.length; i++) {
        const rt = routes[i];
        if (rt.alive === false || !rt.waypoints || rt.waypoints.length < 2) continue;
        for (let w = 0; w < rt.waypoints.length; w++) {
          const wpA = rt.waypoints[w];
          const wpB = rt.waypoints[(w + 1) % rt.waypoints.length];
          const pA = this._resolveWpCoords(sp, wpA, _wpScratchA);
          const pB = this._resolveWpCoords(sp, wpB, _wpScratchB);
          if (pA && pB) {
            pushSeg(pA.x, pA.y, pB.x, pB.y, 0.42, 0.72, 0.96, 0.34);
          }
        }
      }
      const streams = sp.patrols.oreStreams || [];
      for (let i = 0; i < streams.length; i++) {
        const pkt = streams[i];
        if (!pkt.active) continue;
        const d = Math.hypot(pkt.x, pkt.y);
        if (d > 0.05) {
          const tx = pkt.x - (pkt.x / d) * 0.045;
          const ty = pkt.y - (pkt.y / d) * 0.045;
          pushSeg(pkt.x, pkt.y, tx, ty, 0.96, 0.78, 0.32, 0.65);
        }
      }
    }

    // Wave B5: Dyson Lattice ring segments around Central Star (batched into Draw 5 — 0 extra GPU draw calls)
    if (sp.dyson && sp.dyson.dysonCoveragePct > 0) {
      const covFrac = Math.max(0.02, Math.min(1.0, sp.dyson.dysonCoveragePct / 100));
      const ringR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 1.55;
      const totalSegs = 36;
      const activeSegs = Math.max(1, Math.round(totalSegs * covFrac));
      const step = (Math.PI * 2) / totalSegs;
      for (let s = 0; s < activeSegs; s++) {
        const a0 = s * step + t * 0.08;
        const a1 = (s + 0.85) * step + t * 0.08;
        pushSeg(
          Math.cos(a0) * ringR, Math.sin(a0) * ringR,
          Math.cos(a1) * ringR, Math.sin(a1) * ringR,
          0.98, 0.82, 0.36, 0.88
        );
      }
    }

    if (lPtr > 0) {
      gl.useProgram(this._progOrbit);
      gl.uniform2f(this._uOrbit.uScale, scaleX, scaleY);
      gl.uniform2f(this._uOrbit.uPan, this.panX, this.panY);
      gl.uniform1f(this._uOrbit.uAlpha, alpha);
      gl.bindVertexArray(this._dynLineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._dynLineVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ld.subarray(0, lPtr));
      gl.drawArrays(gl.LINES, 0, lPtr / 6);
      drawCalls++;
    }

    // Draw 6: Batched Space Entities (Lagrange Relays + Ore Packets + Corsairs + Patrols — 1 instanced call)
    const ed = this._entityInstanceData;
    let eCnt = 0;
    const pushEnt = (x, y, r, cr, cg, cb, ca, kind) => {
      if (eCnt >= MAX_SPACE_ENTITIES) return;
      const base = eCnt * 8;
      ed[base + 0] = x; ed[base + 1] = y; ed[base + 2] = r;
      ed[base + 3] = cr; ed[base + 4] = cg; ed[base + 5] = cb; ed[base + 6] = ca;
      ed[base + 7] = kind;
      eCnt++;
    };

    if (sp.relays && Array.isArray(sp.relays.nodes)) {
      const rNodes = sp.relays.nodes;
      for (let i = 0; i < rNodes.length; i++) {
        const nd = rNodes[i];
        if (nd.kind === 'relay' && nd.alive) {
          pushEnt(nd.x, nd.y, 0.011, 0.34, 0.92, 0.86, 0.95, 1.0);
        }
      }
    }
    if (sp.patrols) {
      const streams = sp.patrols.oreStreams || [];
      for (let i = 0; i < streams.length; i++) {
        const pkt = streams[i];
        if (pkt.active) pushEnt(pkt.x, pkt.y, 0.008, 0.98, 0.80, 0.30, 0.92, 2.0);
      }
      const corsairs = sp.patrols.corsairs || [];
      for (let i = 0; i < corsairs.length; i++) {
        const c = corsairs[i];
        if (c.hp > 0) pushEnt(c.x, c.y, 0.012, 0.94, 0.30, 0.28, 0.95, 3.0);
      }
      const routes = sp.patrols.routes || [];
      for (let i = 0; i < routes.length; i++) {
        const rt = routes[i];
        if (rt.alive !== false) pushEnt(rt.x, rt.y, 0.012, 0.45, 0.78, 1.0, 0.95, 1.0);
      }
    }
    if (sp.o2s && Array.isArray(sp.o2s.holdoutRaiders)) {
      const raiders = sp.o2s.holdoutRaiders;
      for (let i = 0; i < raiders.length; i++) {
        const rd = raiders[i];
        if (rd.hp > 0) pushEnt(rd.x, rd.y, 0.013, 0.98, 0.48, 0.24, 0.95, 3.0);
      }
    }

    if (eCnt > 0) {
      gl.useProgram(this._progDisc);
      gl.uniform2f(this._uDisc.uScale, scaleX, scaleY);
      gl.uniform2f(this._uDisc.uPan, this.panX, this.panY);
      gl.uniform1f(this._uDisc.uAlpha, alpha);
      gl.uniform1f(this._uDisc.uTime, t);
      gl.bindVertexArray(this._discVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._instVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ed.subarray(0, eCnt * 8));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, eCnt);
      drawCalls++;
    }

    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    // 2D Diegetic System HUD Overlay (only clear in fullSystem mode)
    if (this.hudCtx) {
      this._drawSpaceHud(engine, w, h, dpr, alpha, isFullSystem);
    }

    return drawCalls;
  }

  _resolveWpCoords(sp, wp, out = _wpScratchA) {
    if (!wp) return null;
    if (wp.kind === 'relay' && sp.relays && Array.isArray(sp.relays.nodes)) {
      for (let i = 0; i < sp.relays.nodes.length; i++) {
        const nd = sp.relays.nodes[i];
        if (nd.id === wp.id && nd.alive) {
          out.x = nd.x;
          out.y = nd.y;
          return out;
        }
      }
      return null;
    }
    if (sp.bodies) {
      for (let i = 0; i < sp.bodies.length; i++) {
        if (sp.bodies[i].id === wp.id) {
          out.x = sp.bodyX[i];
          out.y = sp.bodyY[i];
          return out;
        }
      }
    }
    return null;
  }

  _drawSpaceHud(engine, w, h, dpr, alpha, clearFirst) {
    const ctx = this.hudCtx;
    const sp = engine.space;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (clearFirst) ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = alpha;
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';

    // Star label + Dyson Coverage % vs Optimum % readout (E32: "—" at 0)
    const starPos = this.worldToScreen(0, 0);
    ctx.fillStyle = 'rgba(255, 224, 165, 0.85)';
    ctx.fillText(sp.star?.name || 'HELIOS-PRIME', starPos.sx, starPos.sy + 26);
    if (typeof engine.getDysonScoreSummary === 'function') {
      const ds = engine.getDysonScoreSummary();
      ctx.fillStyle = 'rgba(240, 210, 138, 0.88)';
      ctx.fillText(`DYSON ${ds.coverageDisplay} / OPT ${ds.optimumDisplay}`, starPos.sx, starPos.sy + 39);
    }

    const bodies = sp.bodies || [];
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const pos = this.worldToScreen(sp.bodyX[i], sp.bodyY[i]);
      const isFocused = b.id === sp.focusedPlanetId;
      if (isFocused) {
        ctx.strokeStyle = 'rgba(88, 212, 198, 0.92)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isFocused || b.kind === 'home' || b.kind === 'rival') {
        ctx.fillStyle = b.kind === 'rival'
          ? 'rgba(240, 142, 126, 0.90)'
          : 'rgba(220, 238, 240, 0.90)';
        const lagStr = (b.id !== 0 && !b.occluded && b.telemetryLabel) ? ` · ${b.telemetryLabel.toUpperCase()}` : '';
        const tag = b.occluded
          ? `${b.name.toUpperCase()} [OCCLUDED]`
          : `${b.name.toUpperCase()}${lagStr}`;
        ctx.fillText(tag, pos.sx, pos.sy - 16);
      }
    }

    // Expanding light-cone rings (Wave B2)
    const rings = sp.relays?.lightRings;
    if (Array.isArray(rings) && rings.length > 0) {
      const pxScale = Math.abs(this._lastScaleX) * 0.5 * w;
      ctx.lineWidth = 1.25;
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const pos = this.worldToScreen(r.x, r.y);
        const radPx = Math.max(2, r.radius * pxScale);
        const fade = Math.max(0.12, 1.0 - (r.radius / Math.max(0.01, r.maxRadius)));
        ctx.strokeStyle = r.severed
          ? `rgba(240, 96, 86, ${(fade * 0.85).toFixed(2)})`
          : `rgba(110, 235, 220, ${(fade * 0.78).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, radPx, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // O2S visual impact/tool pulses (Wave B4)
    const pulses = sp.o2s?.visualPulses;
    if (Array.isArray(pulses) && pulses.length > 0) {
      ctx.lineWidth = 1.6;
      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i];
        let bIdx = -1;
        for (let j = 0; j < bodies.length; j++) {
          if (bodies[j].id === p.bodyId) { bIdx = j; break; }
        }
        if (bIdx < 0) continue;
        const pos = this.worldToScreen(sp.bodyX[bIdx], sp.bodyY[bIdx]);
        const frac = Math.max(0, Math.min(1, p.age / Math.max(0.1, p.ttl)));
        const radPx = 10 + frac * 26;
        const fade = (1 - frac) * 0.9;
        ctx.strokeStyle = p.tool === 'kinetic_rod'
          ? `rgba(245, 92, 74, ${fade.toFixed(2)})`
          : p.tool === 'shade_array'
            ? `rgba(162, 180, 214, ${fade.toFixed(2)})`
            : `rgba(104, 224, 210, ${fade.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, radPx, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
