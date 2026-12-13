// Phase B + M2.5 Wave A5.5 — Seamless Zoom-Out Star System WebGL2 + 2D HUD Renderer (R37, R57, R74-R79, R83)
// Shares NMBRenderer's existing WebGL2 context (`gl`) and 2D overlay (`hudCtx`).
// Hard GPU draw-call budget: <= 5 draw calls in Full System, <= 4 in Cross-Fade (<= 24 combined cap).

import { GAME } from './catalog.js';
import { ORBIT_SIN_LUT, ORBIT_COS_LUT } from './sim/system/orbits.js';

const STARFIELD_COUNT = 420;
const ORBIT_SEGMENTS = 96;
const MAX_BODY_INSTANCES = 32;
const MAX_STAR_BODY_INSTANCES = 2 + MAX_BODY_INSTANCES; // Up to 2 stars (R83 binary) + 32 bodies in 1 draw
const MAX_SPACE_LINES = 512;       // Relays + patrols + ore + Dyson + R57/R74-R79 lines
const MAX_SPACE_ENTITIES = 256;    // Relays + ore + corsairs + patrols + raiders + R74-R78 entities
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
layout(location = 4) in float aKind; // 0=star, 1=home, 2=mineable, 3=rival, 4=gas_giant, 5=jammer_ring, 6=feral_reef, 7=rogue_visitor, 8=mega_node
uniform vec2 uScale;
uniform vec2 uPan;
uniform float uAlpha;
out vec2 vUv;
out vec2 vCenter;
out vec4 vColor;
out float vKind;
out float vAlpha;
void main() {
  vec2 world = aCenter + aQuad * aRadius;
  vec2 ndc = (world + uPan) * uScale;
  gl_Position = vec4(ndc, 0.1, 1.0);
  vUv = aQuad;
  vCenter = aCenter;
  vColor = aColor;
  vKind = aKind;
  vAlpha = uAlpha;
}`;

const FS_DISC = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vCenter;
in vec4 vColor;
in float vKind;
in float vAlpha;
uniform float uTime;
uniform vec4 uSun2; // xy = companion pos, z = luminosity, w = 1 if binary else 0
out vec4 outColor;
void main() {
  float r = length(vUv);
  if (vKind < 0.5) {
    // Concept-Book Star + 3D Dark Obsidian-Graphite Spherical Dyson Shell (coverage in vColor.a)
    if (r > 1.0) discard;
    float core = smoothstep(0.52, 0.44, r);
    float corona = exp(-r * 3.0) * (0.85 + 0.15 * sin(uTime * 2.1 + atan(vUv.y, vUv.x) * 4.0));
    vec3 starCol = mix(vColor.rgb, mix(vColor.rgb, vec3(1.0, 0.97, 0.90), 0.78), smoothstep(0.46, 0.16, r));
    float dysonCov = clamp(vColor.a, 0.0, 1.0);
    if (r < 0.48 && dysonCov > 0.02) {
      vec2 spUv = vUv / 0.48;
      float sr2 = dot(spUv, spUv);
      float sz = sqrt(max(0.0, 1.0 - sr2));
      vec3 N = vec3(spUv, sz);
      float lon = atan(N.x, N.z) + uTime * 0.22;
      float lat = asin(clamp(N.y, -1.0, 1.0));
      float latBand = abs(lat) / 1.5708;
      float lonCell = fract((lon / 6.28318) * 12.0);
      float latCell = fract(((lat + 1.5708) / 3.14159) * 6.0);
      float tileHash = fract(sin(floor((lon / 6.28318) * 12.0) * 12.9898 + floor(((lat + 1.5708) / 3.14159) * 6.0) * 78.233) * 43758.5453);
      float tileThresh = latBand * 0.62 + tileHash * 0.38;
      if (tileThresh < dysonCov) {
        float seam = 1.0 - smoothstep(0.04, 0.10, min(min(lonCell, 1.0 - lonCell), min(latCell, 1.0 - latCell)));
        float lit = 0.28 + 0.72 * max(0.0, dot(N, normalize(vec3(-0.35, 0.45, 0.82))));
        vec3 shellCol = vec3(0.055, 0.068, 0.084) * lit;
        vec3 goldSeam = vec3(0.96, 0.76, 0.36) * (0.65 + 0.35 * dysonCov);
        starCol = mix(shellCol, goldSeam, seam * 0.82);
      }
    }
    // Equatorial Dyson closure ring when coverage > 25%
    float eqRing = 0.0;
    if (dysonCov > 0.25) {
      vec2 rUv = vec2(vUv.x * 0.96 + vUv.y * 0.28, (-vUv.x * 0.28 + vUv.y * 0.96) * 3.4);
      float rr = length(rUv);
      eqRing = smoothstep(0.06, 0.015, abs(rr - 0.62)) * (r > 0.46 || vUv.y > 0.0 ? 1.0 : 0.0) * smoothstep(0.25, 0.85, dysonCov);
    }
    vec3 col = mix(starCol, vec3(0.95, 0.78, 0.42), eqRing * 0.85);
    float a = clamp(core + corona * (0.72 - 0.30 * dysonCov) + eqRing * 0.9, 0.0, 1.0) * vAlpha;
    outColor = vec4(col, a);
    return;
  }
  if (vKind > 4.5 && vKind < 5.5) {
    // R77: Jammer Ring / Lag Shroud animated interference annulus
    if (r > 1.0 || r < 0.56) discard;
    float ang = atan(vUv.y, vUv.x);
    float ring = smoothstep(0.56, 0.74, r) * smoothstep(1.0, 0.80, r);
    float scan = 0.65 + 0.35 * sin(ang * 8.0 - uTime * 4.0);
    outColor = vec4(vColor.rgb, vColor.a * ring * scan * vAlpha);
    return;
  }
  if (vKind > 5.5 && vKind < 6.5) {
    // R78: Feral Berserker Reef jagged crystalline cluster
    float ang = atan(vUv.y, vUv.x);
    float jag = r + 0.14 * sin(ang * 7.0 + uTime * 2.5);
    if (jag > 1.0) discard;
    float edge = smoothstep(1.0, 0.62, jag);
    outColor = vec4(vColor.rgb * (0.75 + 0.25 * sin(uTime * 3.0 + ang)), vColor.a * edge * vAlpha);
    return;
  }
  if (vKind > 6.5 && vKind < 7.5) {
    // R78: Rogue Interstellar Visitor elongated bright monolith/coma
    if (r > 1.0) discard;
    float core = smoothstep(0.52, 0.12, r);
    float halo = exp(-r * 2.8) * 0.65;
    vec3 col = mix(vColor.rgb, vec3(1.0, 1.0, 1.0), core);
    outColor = vec4(col, clamp(core + halo, 0.0, 1.0) * vColor.a * vAlpha);
    return;
  }
  if (vKind > 7.5) {
    // R74 / R75: Megastructure / Refinery octagonal ring indicator
    if (r > 1.0) discard;
    float ring = smoothstep(0.20, 0.04, abs(r - 0.72));
    float dotC = smoothstep(0.32, 0.16, r);
    float a = clamp(ring + dotC, 0.0, 1.0) * vColor.a * vAlpha;
    if (a <= 0.01) discard;
    outColor = vec4(vColor.rgb, a);
    return;
  }
  if (vKind > 3.5 && vKind < 4.5) {
    // Concept-Book Banded & Ringed Gas Giant (1 instanced impostor call, analytic rings + shadow)
    float bodyR = 0.52;
    vec2 rUv = vec2(vUv.x * 0.94 + vUv.y * 0.34, (-vUv.x * 0.34 + vUv.y * 0.94) * 3.1);
    float rr = length(rUv);
    float inRing = smoothstep(0.62, 0.67, rr) * smoothstep(0.98, 0.93, rr);
    float ringStripes = 0.70 + 0.30 * sin(rr * 58.0);
    vec2 toStar = normalize(-vCenter + vec2(1e-4));
    float shadowDot = dot(vUv, -toStar);
    float ringShadow = (shadowDot > 0.0 && abs(vUv.x * toStar.y - vUv.y * toStar.x) < bodyR * 0.85) ? 0.25 : 1.0;
    vec3 ringCol = mix(vec3(0.58, 0.66, 0.74), vec3(0.84, 0.78, 0.68), 0.45) * ringStripes * ringShadow;
    bool inBody = r <= bodyR;
    if (inBody && !(inRing > 0.01 && rUv.y > 0.0)) {
      vec2 buv = vUv / bodyR;
      float bz = sqrt(max(0.0, 1.0 - dot(buv, buv)));
      vec3 N = vec3(buv, bz);
      float band = sin(buv.y * 16.0 + sin(buv.x * 4.0 + uTime * 0.15) * 0.35) * 0.5 + 0.5;
      float fine = sin(buv.y * 38.0) * 0.5 + 0.5;
      vec3 gCol = mix(vColor.rgb * 0.55, vColor.rgb * 1.18, band * 0.72 + fine * 0.28);
      // Great anticyclonic storm oval
      vec2 stD = (buv - vec2(0.24, 0.22)) * vec2(0.65, 1.35);
      float storm = smoothstep(0.18, 0.05, length(stD));
      gCol = mix(gCol, vec3(0.88, 0.50, 0.32), storm * 0.72);
      float ndl = max(0.08, dot(N, normalize(vec3(toStar * 0.85, 0.52))));
      outColor = vec4(gCol * ndl, smoothstep(bodyR, bodyR - 0.03, r) * vAlpha);
      return;
    }
    if (inRing > 0.01) {
      outColor = vec4(ringCol, inRing * 0.68 * vAlpha);
      return;
    }
    discard;
  }
  if (r > 1.0) discard;
  float edge = smoothstep(1.0, 0.72, r);
  float shade = 0.68 + 0.32 * clamp(1.0 - r * 0.6, 0.0, 1.0);
  vec3 col = vColor.rgb * shade;
  // R83: Optional Binary Twin secondary star rim highlight (<= 4 ALU)
  if (uSun2.w > 0.5) {
    vec2 toS2 = normalize(uSun2.xy - vCenter + vec2(1e-4));
    float s2Rim = clamp(dot(vUv, toS2), 0.0, 1.0) * smoothstep(0.45, 0.95, r) * uSun2.z;
    col += vec3(0.32, 0.50, 0.68) * s2Rim;
  }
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
    this._starBodyInstanceData = new Float32Array(MAX_STAR_BODY_INSTANCES * 8);
    this._entityInstanceData = new Float32Array(MAX_SPACE_ENTITIES * 8);
    this._dynLineData = new Float32Array(MAX_SPACE_LINES * 2 * 6);
    this._lastScaleX = 1;
    this._lastScaleY = 1;
    this._lastW = 1280;
    this._lastH = 720;
    this.lastDrawCalls = 0;
    this.lastStats = {
      drawCalls: 0,
      isFullSystem: false,
      stars: 0,
      bodies: 0,
      lineSegments: 0,
      entities: 0,
      binaryActive: false,
      megastructureKind: null,
      siphons: 0,
      shepherded: 0,
      jammers: 0,
      hasFeralReef: false,
      hasRogueVisitor: false
    };
    if (gl) this._initGl();
  }

  getDrawBudgetSummary() {
    return {
      lastDrawCalls: this.lastDrawCalls,
      maxFullSystem: 5,
      maxCrossFade: 4,
      hardCap: GAME.m25Config?.spaceMaxDraws ?? 24,
      stats: this.lastStats
    };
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
      uTime: gl.getUniformLocation(this._progDisc, 'uTime'),
      uSun2: gl.getUniformLocation(this._progDisc, 'uSun2')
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

    // 2. Orbit lines VAO (rebuilt only when system seed/ngCycle/starType/bodies change)
    this._orbitVao = gl.createVertexArray();
    this._orbitVb = gl.createBuffer();
    gl.bindVertexArray(this._orbitVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._orbitVb);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_BODY_INSTANCES * ORBIT_SEGMENTS * 2 * 6 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);

    // 3. Instanced disc quad VAO (shared for unified Stars+Bodies and Space Entities)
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

    // 4. Dynamic lines VAO (1 batched gl.LINES call)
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
    const ngCycle = (sp.ngCycle | 0) || (engine.m25?.ngPlus?.cycle | 0) || 0;
    const starType = (sp.ngCycle > 0
      ? sp.starType
      : (engine.m25?.ngPlus?.cycle > 0 ? engine.m25.ngPlus.starType : sp.starType)) ?? sp.star?.type ?? 'G';
    const key = `${engine.seed}:${ngCycle}:${starType}:${sp.bodies.length}:${sp.systemSize}`;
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
    const safeZoom = Number.isFinite(zoom) ? zoom : zMin;
    const tZoom = Math.max(0, Math.min(1, (safeZoom - zMin) / Math.max(0.01, zMax - zMin)));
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

  screenToWorld(sx, sy) {
    const ndcX = (sx / Math.max(1, this._lastW)) * 2 - 1;
    const ndcY = 1 - (sy / Math.max(1, this._lastH)) * 2;
    return {
      wx: (ndcX / Math.max(1e-6, this._lastScaleX)) - this.panX,
      wy: (ndcY / Math.max(1e-6, this._lastScaleY)) - this.panY
    };
  }

  pickBodyAt(sx, sy, engine, w, h, zoom) {
    const sp = engine && engine.space;
    if (!sp || !sp.unlocked || !sp.bodies) return null;
    this._computeScale(w, h, zoom);
    let best = null;
    let bestDist = 26;
    const bodyCount = Math.min(sp.bodies.length, sp.bodyX ? sp.bodyX.length : 0, MAX_BODY_INSTANCES);
    for (let i = 0; i < bodyCount; i++) {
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
   * Renders Star System pass using <= 5 GPU draw calls in Full System and <= 4 in Cross-Fade
   * (<= 24 combined cap with Planet pass). Returns exact GPU draw call count.
   */
  draw(engine, t, w, h, dpr, zoom, isFullSystem = true, hudDpr = dpr) {
    if (!this._inited || !engine || !engine.space || !engine.space.unlocked) {
      this.lastDrawCalls = 0;
      this.lastStats.drawCalls = 0;
      return 0;
    }
    const gl = this.gl;
    const sp = engine.space;
    let drawCalls = 0;

    const blendStart = GAME.space.zoomBlendStart ?? 0.92;
    const fullStart = GAME.space.zoomSystemFull ?? 1.15;
    const safeZoom = Number.isFinite(zoom) ? zoom : blendStart;
    const alpha = isFullSystem
      ? 1.0
      : Math.max(0, Math.min(1, (safeZoom - blendStart) / Math.max(0.01, fullStart - blendStart)));
    if (alpha <= 0.005) {
      this.lastDrawCalls = 0;
      this.lastStats.drawCalls = 0;
      return 0;
    }

    const { scaleX, scaleY } = this._computeScale(w, h, safeZoom);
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

    // Draw 3: Unified Stars (1-2 for R83 Binary) + All System Bodies (1 single instanced draw call!)
    const sb = this._starBodyInstanceData;
    let sbCnt = 0;
    const pushSB = (x, y, r, cr, cg, cb, ca, kind) => {
      if (sbCnt >= MAX_STAR_BODY_INSTANCES) return;
      const base = sbCnt * 8;
      sb[base + 0] = x; sb[base + 1] = y; sb[base + 2] = r;
      sb[base + 3] = cr; sb[base + 4] = cg; sb[base + 5] = cb; sb[base + 6] = ca;
      sb[base + 7] = kind;
      sbCnt++;
    };

    const starR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 1.55;
    const sCol = Array.isArray(sp.star?.color) ? sp.star.color : [0.95, 0.62, 0.22];
    const dysonCov = Math.max(0, Math.min(1, Math.max((sp.dyson?.dysonCoveragePct || sp.dyson?.coveragePct || 0) / 100, sp.ring?.arcFrac || 0)));
    pushSB(sp.star?.x || 0, sp.star?.y || 0, starR, sCol[0], sCol[1], sCol[2], dysonCov, 0.0);
    let starCount = 1;

    const binaryActive = Boolean((sp.star2 && sp.star2.active) || sp.binarySun || engine.m25?.ngPlus?.binarySun);
    let sun2X = 0, sun2Y = 0, sun2Lum = 0, sun2W = 0;
    if (binaryActive) {
      sun2X = Number.isFinite(sp.star2?.x) ? sp.star2.x : 0.12;
      sun2Y = Number.isFinite(sp.star2?.y) ? sp.star2.y : 0;
      sun2Lum = sp.star2?.luminosity ?? 0.75;
      sun2W = 1.0;
      const s2R = (sp.star2?.radius ?? (GAME.space.starRadius * 0.72)) * 1.45;
      const s2Col = Array.isArray(sp.star2?.color) ? sp.star2.color : [0.52, 0.78, 1.0];
      pushSB(sun2X, sun2Y, s2R, s2Col[0], s2Col[1], s2Col[2], 0.0, 0.0);
      starCount = 2;
    }

    const bodies = sp.bodies || [];
    const bodyCount = Math.min(bodies.length, sp.bodyX ? sp.bodyX.length : 0, MAX_BODY_INSTANCES);
    const gasGiants = sp.starLift?.gasGiants;
    for (let i = 0; i < bodyCount; i++) {
      const b = bodies[i];
      const rad = Math.max(0.012, b.radius * (b.id === sp.focusedPlanetId ? 1.25 : 1.0));
      const occDim = (sp.bodyOccluded && sp.bodyOccluded[i]) ? 0.52 : 1.0;
      let isGasGiant = b.kind === 'gas_giant';
      if (!isGasGiant && Array.isArray(gasGiants)) {
        for (let g = 0; g < gasGiants.length; g++) {
          if (gasGiants[g].bodyId === b.id) { isGasGiant = true; break; }
        }
      }
      if (b.kind === 'home') {
        pushSB(sp.bodyX[i], sp.bodyY[i], rad, 0.34 * occDim, 0.82 * occDim, 0.78 * occDim, 1.0, 1.0);
      } else if (b.kind === 'rival') {
        pushSB(sp.bodyX[i], sp.bodyY[i], rad, 0.88 * occDim, 0.38 * occDim, 0.30 * occDim, 1.0, 3.0);
      } else if (isGasGiant) {
        pushSB(sp.bodyX[i], sp.bodyY[i], rad * 1.95, 0.82 * occDim, 0.66 * occDim, 0.44 * occDim, 0.96, 4.0);
      } else {
        pushSB(sp.bodyX[i], sp.bodyY[i], rad, 0.68 * occDim, 0.72 * occDim, 0.76 * occDim, 0.92, 2.0);
      }
    }

    gl.useProgram(this._progDisc);
    gl.uniform2f(this._uDisc.uScale, scaleX, scaleY);
    gl.uniform2f(this._uDisc.uPan, this.panX, this.panY);
    gl.uniform1f(this._uDisc.uAlpha, alpha);
    gl.uniform1f(this._uDisc.uTime, t);
    if (this._uDisc.uSun2) gl.uniform4f(this._uDisc.uSun2, sun2X, sun2Y, sun2Lum, sun2W);
    gl.bindVertexArray(this._discVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._instVb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sb.subarray(0, sbCnt * 8));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sbCnt);
    drawCalls++;

    // Draw 4: Batched Dynamic Lines (Relays, Patrols, Ore, Dyson, R57 Beam, R74 Mega, R75 Siphons/CME, R76 Arcs, R78 Visitor, R79)
    const ld = this._dynLineData;
    let lPtr = 0;
    const maxLineFloats = MAX_SPACE_LINES * 12;
    const pushSeg = (x0, y0, x1, y1, r, g, b, a) => {
      if (lPtr + 12 > maxLineFloats) return;
      ld[lPtr++] = x0; ld[lPtr++] = y0; ld[lPtr++] = r; ld[lPtr++] = g; ld[lPtr++] = b; ld[lPtr++] = a;
      ld[lPtr++] = x1; ld[lPtr++] = y1; ld[lPtr++] = r; ld[lPtr++] = g; ld[lPtr++] = b; ld[lPtr++] = a;
    };

    const mega = sp.megastructure;
    const megaKind = mega && mega.active ? (mega.kind || mega.type || null) : null;
    const linkedRelays = (megaKind === 'matrioshka_shells' && Array.isArray(mega.linkedRelayIds)) ? mega.linkedRelayIds : null;

    if (sp.relays && Array.isArray(sp.relays.nodes)) {
      const rNodes = sp.relays.nodes;
      for (let i = 1; i < rNodes.length; i++) {
        const nd = rNodes[i];
        if (!nd.alive || !nd.reachable || nd.routePrev < 0 || nd.routePrev >= rNodes.length) continue;
        const prev = rNodes[nd.routePrev];
        if (!prev || !prev.alive) continue;
        if ((nd.jamLag || 0) > 0) {
          pushSeg(prev.x, prev.y, nd.x, nd.y, 0.84, 0.30, 0.62, 0.45);
        } else if (linkedRelays && (linkedRelays.includes(nd.id) || linkedRelays.includes(prev.id))) {
          pushSeg(prev.x, prev.y, nd.x, nd.y, 0.56, 0.98, 0.96, 0.78);
        } else {
          pushSeg(prev.x, prev.y, nd.x, nd.y, 0.32, 0.84, 0.78, 0.42);
        }
      }
    }

    if (sp.patrols) {
      const routes = sp.patrols.routes || [];
      for (let i = 0; i < routes.length; i++) {
        const rt = routes[i];
        if (rt.alive === false || !rt.waypoints || rt.waypoints.length < 2) continue;
        for (let wIdx = 0; wIdx < rt.waypoints.length; wIdx++) {
          const wpA = rt.waypoints[wIdx];
          const wpB = rt.waypoints[(wIdx + 1) % rt.waypoints.length];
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

    // Dyson Lattice ring segments around Central Star
    const ringFrac = Math.max((sp.dyson?.dysonCoveragePct || 0) / 100, sp.ring?.arcFrac || 0);
    if (ringFrac > 0) {
      const covFrac = Math.max(0.02, Math.min(1.0, ringFrac));
      const ringR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 1.55;
      const totalSegs = 36;
      const activeSegs = Math.max(1, Math.round(totalSegs * covFrac));
      const step = (Math.PI * 2) / totalSegs;
      const closed = Boolean(sp.ring?.closureBonusActive);
      for (let s = 0; s < activeSegs; s++) {
        const a0 = s * step + t * 0.08;
        const a1 = (s + (closed ? 1.0 : 0.85)) * step + t * 0.08;
        pushSeg(
          Math.cos(a0) * ringR, Math.sin(a0) * ringR,
          Math.cos(a1) * ringR, Math.sin(a1) * ringR,
          closed ? 1.0 : 0.98, closed ? 0.92 : 0.82, closed ? 0.52 : 0.36, 0.88
        );
      }
    }

    // R57: Active Lagrange Focal Beam
    if (sp.focalBeam && sp.focalBeam.active) {
      const fb = sp.focalBeam;
      pushSeg(fb.srcX, fb.srcY, fb.dstX, fb.dstY, 0.45, 0.96, 0.98, 0.85);
    }

    // R74: Megastructure visuals (0 extra GPU draw calls)
    if (mega && (mega.active || mega.firing)) {
      const mk = mega.kind || mega.type;
      const baseR = sp.star ? sp.star.radius : GAME.space.starRadius;
      if (mk === 'star_lance' && (mega.firing || mega.chargeSec > 0)) {
        const tx = Number.isFinite(mega.targetX) ? mega.targetX : 0.5;
        const ty = Number.isFinite(mega.targetY) ? mega.targetY : 0;
        pushSeg(0, 0, tx, ty, 1.0, 0.94, 0.72, 0.95);
        pushSeg(0.008, -0.008, tx, ty, 0.98, 0.42, 0.24, 0.65);
        pushSeg(-0.008, 0.008, tx, ty, 0.98, 0.42, 0.24, 0.65);
      } else if (mk === 'shkadov_foundry') {
        const mirR = baseR * 1.85;
        const arcSpan = (150 * Math.PI) / 180;
        const aStart = (mega.angle || 0) + t * 0.04;
        for (let k = 0; k < 18; k++) {
          const a0 = aStart + (k / 18) * arcSpan;
          const a1 = aStart + ((k + 1) / 18) * arcSpan;
          pushSeg(Math.cos(a0) * mirR, Math.sin(a0) * mirR, Math.cos(a1) * mirR, Math.sin(a1) * mirR, 0.98, 0.76, 0.30, 0.85);
        }
      } else if (mk === 'matrioshka_shells') {
        const r1 = baseR * 1.75;
        const r2 = baseR * 2.05;
        for (let k = 0; k < 24; k++) {
          const a0 = (k / 24) * Math.PI * 2 + t * 0.06;
          const a1 = ((k + 0.8) / 24) * Math.PI * 2 + t * 0.06;
          pushSeg(Math.cos(a0) * r1, Math.sin(a0) * r1, Math.cos(a1) * r1, Math.sin(a1) * r1, 0.45, 0.92, 0.94, 0.72);
          const b0 = (k / 24) * Math.PI * 2 - t * 0.04;
          const b1 = ((k + 0.8) / 24) * Math.PI * 2 - t * 0.04;
          pushSeg(Math.cos(b0) * r2, Math.sin(b0) * r2, Math.cos(b1) * r2, Math.sin(b1) * r2, 0.88, 0.82, 0.46, 0.56);
        }
      }
    }

    // R75: Siphons & CME solar-flare discharges
    let siphonCount = 0;
    if (Array.isArray(sp.siphons)) {
      for (let i = 0; i < sp.siphons.length; i++) {
        const sf = sp.siphons[i];
        if (!sf || !sf.active) continue;
        siphonCount++;
        pushSeg(sf.srcX, sf.srcY, sf.dstX, sf.dstY, 0.96, 0.64, 0.28, 0.78);
      }
    } else if (sp.starLift && sp.starLift.siphonFlux > 0) {
      siphonCount++;
      const sR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 2.2;
      pushSeg(0, 0, Math.cos(t * 0.3) * sR, Math.sin(t * 0.3) * sR, 0.98, 0.66, 0.26, 0.82);
    }
    if ((sp.dyson?.solarStormTimer || 0) > 0 || (sp.starLift?.ownerScrambleTimer || 0) > 0) {
      const fR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 2.4;
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2 + t * 0.6;
        pushSeg(0, 0, Math.cos(ang) * fR, Math.sin(ang) * fR, 1.0, 0.48, 0.24, 0.72);
      }
    }

    // R76: Shepherded Asteroids & Kinetic Impactors dashed arcs
    const transfers = Array.isArray(sp.shepherded) ? sp.shepherded : (sp.shepherding?.activeTransfers || []);
    let shepherdedCount = 0;
    for (let i = 0; i < transfers.length; i++) {
      const tr = transfers[i];
      if (!tr || !tr.active) continue;
      shepherdedCount++;
      const isImp = tr.mode === 'impactor' || tr.kind === 'impactor';
      const cr = isImp ? 0.98 : 0.45;
      const cg = isImp ? 0.36 : 0.88;
      const cb = isImp ? 0.24 : 0.82;
      const ca = isImp ? 0.82 : 0.60;
      for (let d = 0; d < 8; d += 2) {
        const u0 = d / 8;
        const u1 = (d + 1) / 8;
        pushSeg(
          tr.x + (tr.tx - tr.x) * u0, tr.y + (tr.ty - tr.y) * u0,
          tr.x + (tr.tx - tr.x) * u1, tr.y + (tr.ty - tr.y) * u1,
          cr, cg, cb, ca
        );
      }
      if (tr.interceptedBy) {
        pushSeg(tr.interceptedBy.x, tr.interceptedBy.y, tr.x, tr.y, 0.72, 0.98, 1.0, 0.90);
      }
    }

    // R78: Rogue Interstellar Visitor hyperbolic dashed trajectory
    const hasRogueVisitor = Boolean(sp.rogueVisitor && (sp.rogueVisitor.active || sp.rogueVisitor.state === 'transiting'));
    if (hasRogueVisitor) {
      const rv = sp.rogueVisitor;
      const vx = rv.vx || 0.004;
      const vy = rv.vy || -0.002;
      const norm = Math.max(1e-5, Math.hypot(vx, vy));
      const dx = vx / norm;
      const dy = vy / norm;
      // Coma tail opposite velocity
      pushSeg(rv.x, rv.y, rv.x - dx * 0.09, rv.y - dy * 0.09, 0.72, 0.96, 1.0, 0.88);
      for (let k = -4; k <= 4; k++) {
        if (k === 0) continue;
        const s0 = k * 0.07;
        const s1 = s0 + 0.035;
        pushSeg(rv.x + dx * s0, rv.y + dy * s0, rv.x + dx * s1, rv.y + dy * s1, 0.55, 0.88, 0.96, 0.42);
      }
    }

    // R79: Space Rival Archetype visual indicators (Gardener hex perimeter / Corsair occlusion vector)
    for (let i = 1; i < bodyCount; i++) {
      const b = bodies[i];
      if (b.spaceArchetype === 'silent_gardener') {
        const hx = sp.bodyX[i], hy = sp.bodyY[i], hr = Math.max(0.035, b.radius * 1.9);
        for (let k = 0; k < 6; k++) {
          const a0 = (k / 6) * Math.PI * 2;
          const a1 = ((k + 1) / 6) * Math.PI * 2;
          pushSeg(hx + Math.cos(a0) * hr, hy + Math.sin(a0) * hr, hx + Math.cos(a1) * hr, hy + Math.sin(a1) * hr, 0.48, 0.86, 0.62, 0.45);
        }
      } else if (b.spaceArchetype === 'solar_occlusion_corsair') {
        const bx = sp.bodyX[i], by = sp.bodyY[i];
        const d = Math.max(0.05, Math.hypot(bx, by));
        pushSeg(bx, by, (-bx / d) * 0.22, (-by / d) * 0.22, 0.82, 0.24, 0.28, 0.28);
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

    // Draw 5: Batched Space Entities (Relays, Ore, Corsairs, Patrols, Raiders, R74-R78 Entities — 1 instanced draw)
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

    // R74: Megastructure node markers
    if (megaKind) {
      const mR = (sp.star ? sp.star.radius : GAME.space.starRadius) * 1.9;
      pushEnt(Math.cos(t * 0.2) * mR, Math.sin(t * 0.2) * mR, 0.016, 0.98, 0.86, 0.44, 0.95, 8.0);
    }

    // R76: Shepherded asteroids & Kinetic Impactors
    for (let i = 0; i < transfers.length; i++) {
      const tr = transfers[i];
      if (!tr || !tr.active) continue;
      const isImp = tr.mode === 'impactor' || tr.kind === 'impactor';
      pushEnt(tr.x, tr.y, isImp ? 0.013 : 0.010, isImp ? 0.98 : 0.62, isImp ? 0.34 : 0.88, isImp ? 0.24 : 0.82, 0.96, isImp ? 3.0 : 2.0);
    }

    // R77: Lagrange Jammers + Jammed-body Lag Shroud halos
    const jamList = Array.isArray(sp.jammers) ? sp.jammers : (sp.jammers?.nodes || []);
    let jammerCount = 0;
    for (let i = 0; i < jamList.length; i++) {
      const jm = jamList[i];
      if (!jm || !jm.alive) continue;
      jammerCount++;
      pushEnt(jm.x, jm.y, 0.012, 0.92, 0.28, 0.62, 0.95, 3.0);
      pushEnt(jm.x, jm.y, Math.min(0.18, jm.radius || 0.06), 0.86, 0.28, 0.62, 0.55, 5.0);
    }
    for (let i = 1; i < bodyCount; i++) {
      const b = bodies[i];
      if (b.jammed || (b.jamLag || 0) > 0) {
        pushEnt(sp.bodyX[i], sp.bodyY[i], Math.max(0.028, b.radius * 1.9), 0.64, 0.42, 0.92, 0.48, 5.0);
      }
    }

    // R78: Feral Berserker Reef & Rogue Interstellar Visitor
    const hasFeralReef = Boolean(sp.feralReef && sp.feralReef.active);
    if (hasFeralReef) {
      const fr = sp.feralReef;
      const fx = Number.isFinite(fr.x) ? fr.x : 0.82;
      const fy = Number.isFinite(fr.y) ? fr.y : 0.14;
      pushEnt(fx, fy, 0.018, 0.94, 0.32, 0.58, 0.92, 6.0);
      pushEnt(fx + 0.018, fy - 0.012, 0.013, 0.96, 0.54, 0.26, 0.88, 6.0);
      pushEnt(fx - 0.015, fy + 0.014, 0.014, 0.88, 0.26, 0.62, 0.88, 6.0);
    }
    if (hasRogueVisitor) {
      const rv = sp.rogueVisitor;
      pushEnt(rv.x, rv.y, 0.018, 0.72, 0.96, 1.0, 0.98, 7.0);
    }

    if (eCnt > 0) {
      gl.useProgram(this._progDisc);
      gl.uniform2f(this._uDisc.uScale, scaleX, scaleY);
      gl.uniform2f(this._uDisc.uPan, this.panX, this.panY);
      gl.uniform1f(this._uDisc.uAlpha, alpha);
      gl.uniform1f(this._uDisc.uTime, t);
      if (this._uDisc.uSun2) gl.uniform4f(this._uDisc.uSun2, sun2X, sun2Y, sun2Lum, sun2W);
      gl.bindVertexArray(this._discVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._instVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ed.subarray(0, eCnt * 8));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, eCnt);
      drawCalls++;
    }

    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    // Update introspection stats & full-system M2.5 profiler telemetry
    this.lastDrawCalls = drawCalls;
    const st = this.lastStats;
    st.drawCalls = drawCalls;
    st.isFullSystem = isFullSystem;
    st.stars = starCount;
    st.bodies = bodyCount;
    st.lineSegments = Math.floor(lPtr / 12);
    st.entities = eCnt;
    st.binaryActive = binaryActive;
    st.megastructureKind = megaKind;
    st.siphons = siphonCount;
    st.shepherded = shepherdedCount;
    st.jammers = jammerCount;
    st.hasFeralReef = hasFeralReef;
    st.hasRogueVisitor = hasRogueVisitor;

    if (isFullSystem && engine.m25 && engine.m25.perf) {
      engine.m25.perf.drawCalls = drawCalls;
      const cap = GAME.m25Config?.spaceMaxDraws ?? 24;
      if (drawCalls > cap) {
        engine.m25.perf.drawAssertViolations = (engine.m25.perf.drawAssertViolations || 0) + 1;
      }
    }

    // 2D Diegetic System HUD Overlay (only clear in fullSystem mode)
    if (this.hudCtx) {
      this._drawSpaceHud(engine, w, h, hudDpr, alpha, isFullSystem);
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
      const bodyCount = Math.min(sp.bodies.length, sp.bodyX ? sp.bodyX.length : 0, MAX_BODY_INSTANCES);
      for (let i = 0; i < bodyCount; i++) {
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

    // Star label + R83 NG+ badge + Dyson Coverage % vs Optimum % readout (E32: "—" at 0)
    const starPos = this.worldToScreen(0, 0);
    const ngCycle = (sp.ngCycle | 0) || (engine.m25?.ngPlus?.cycle | 0) || 0;
    const ngTag = ngCycle > 0 ? ` · NG+${ngCycle}` : '';
    ctx.fillStyle = 'rgba(255, 224, 165, 0.85)';
    ctx.fillText(`${(sp.star?.name || 'HELIOS-PRIME').toUpperCase()}${ngTag}`, starPos.sx, starPos.sy + 26);
    if (typeof engine.getDysonScoreSummary === 'function') {
      const ds = engine.getDysonScoreSummary();
      ctx.fillStyle = 'rgba(240, 210, 138, 0.88)';
      ctx.fillText(`DYSON ${ds.coverageDisplay} / OPT ${ds.optimumDisplay}`, starPos.sx, starPos.sy + 39);
    }
    if (sp.megastructure && sp.megastructure.active) {
      const mk = (sp.megastructure.kind || sp.megastructure.type || '').toUpperCase();
      ctx.fillStyle = 'rgba(130, 236, 232, 0.88)';
      ctx.fillText(mk, starPos.sx, starPos.sy + 52);
    } else if ((sp.starLift?.quenchTimer || 0) > 0) {
      ctx.fillStyle = 'rgba(245, 168, 92, 0.90)';
      ctx.fillText(`LIFT QUENCHED ${Math.ceil(sp.starLift.quenchTimer)}S`, starPos.sx, starPos.sy + 52);
    } else if ((sp.starLift?.ownerScrambleTimer || 0) > 0) {
      ctx.fillStyle = 'rgba(245, 108, 92, 0.92)';
      ctx.fillText('CME SCRAMBLE', starPos.sx, starPos.sy + 52);
    }

    const avatarBodyId = sp.avatar ? (sp.avatar.bodyId | 0) : (sp.avatarBody ?? 0);
    const bodies = sp.bodies || [];
    const hudBodyCount = Math.min(bodies.length, sp.bodyX ? sp.bodyX.length : 0, MAX_BODY_INSTANCES);
    for (let i = 0; i < hudBodyCount; i++) {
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
      if (isFocused || b.kind === 'home' || b.kind === 'rival' || b.id === avatarBodyId || b.jammed) {
        ctx.fillStyle = b.kind === 'rival'
          ? 'rgba(240, 142, 126, 0.90)'
          : 'rgba(220, 238, 240, 0.90)';
        let suffix = '';
        if (b.id === avatarBodyId && b.id !== 0) {
          suffix = ' [LIVE · AVATAR]';
        } else if (b.occluded) {
          suffix = ' [OCCLUDED]';
        } else if (b.jammed || (b.jamLag || 0) > 0) {
          suffix = ` [JAMMED +${Math.round(b.jamLag || 0)}S]`;
        } else if (b.id !== 0 && b.telemetryLabel) {
          suffix = ` · ${b.telemetryLabel.toUpperCase()}`;
        }
        if (b.spaceArchetype) {
          const badge = b.spaceArchetype === 'silent_gardener' ? 'GARDENER'
            : (b.spaceArchetype === 'locust_nomad' ? 'NOMAD' : 'CORSAIR');
          suffix += ` · ${badge}`;
        }
        ctx.fillText(`${b.name.toUpperCase()}${suffix}`, pos.sx, pos.sy - 16);
      }
    }

    // R78: Feral Reef & Rogue Visitor HUD tags
    if (sp.feralReef && sp.feralReef.active) {
      const fx = Number.isFinite(sp.feralReef.x) ? sp.feralReef.x : 0.82;
      const fy = Number.isFinite(sp.feralReef.y) ? sp.feralReef.y : 0.14;
      const fp = this.worldToScreen(fx, fy);
      ctx.fillStyle = 'rgba(240, 118, 168, 0.88)';
      ctx.fillText(`FERAL REEF [${sp.feralReef.provoked ? 'PROVOKED' : 'QUARANTINE'}]`, fp.sx, fp.sy - 14);
    }
    if (sp.rogueVisitor && (sp.rogueVisitor.active || sp.rogueVisitor.state === 'transiting')) {
      const vp = this.worldToScreen(sp.rogueVisitor.x, sp.rogueVisitor.y);
      const eta = Math.max(0, Math.round((sp.rogueVisitor.durationSec || 600) - (sp.rogueVisitor.elapsedSec || 0)));
      ctx.fillStyle = 'rgba(154, 244, 255, 0.92)';
      ctx.fillText(`ROGUE VISITOR · T−${eta}S`, vp.sx, vp.sy - 16);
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
        for (let j = 0; j < hudBodyCount; j++) {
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

    // Selected body reticle + Relay/Jammer placement ghost ring (pure 2D #hudCanvas, 0 GPU draws)
    if (typeof this.selectedBodyId === 'number' && this.selectedBodyId >= 0) {
      for (let j = 0; j < hudBodyCount; j++) {
        if (bodies[j].id === this.selectedBodyId) {
          const spos = this.worldToScreen(sp.bodyX[j], sp.bodyY[j]);
          ctx.save();
          ctx.strokeStyle = 'rgba(216, 166, 87, 0.92)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(spos.sx, spos.sy, 19, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }
      }
    }
    if (this.placementMode && this.placementHover && Number.isFinite(this.placementHover.wx) && Number.isFinite(this.placementHover.wy)) {
      const gpos = this.worldToScreen(this.placementHover.wx, this.placementHover.wy);
      const isJammer = this.placementMode === 'jammer';
      ctx.save();
      ctx.strokeStyle = isJammer ? 'rgba(240, 118, 128, 0.90)' : 'rgba(88, 212, 198, 0.90)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(gpos.sx, gpos.sy, isJammer ? 24 : 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isJammer ? 'rgba(240, 142, 142, 0.92)' : 'rgba(130, 236, 224, 0.92)';
      ctx.fillText(isJammer ? 'DEPLOY JAMMER' : 'DEPLOY RELAY', gpos.sx, gpos.sy - (isJammer ? 28 : 20));
      ctx.restore();
    }

    ctx.restore();
  }
}
