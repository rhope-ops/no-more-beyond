// Live 3D tactical war map for Westerlund (war-view.html).
// Runs the real game world in a worker (war-view-world.js) and reads hourly asks.traffic snapshots:
// freighters, raiders, escorts, and fleets fly hex by hex in formation, dock, meet, and fight on real hexes.
import * as THREE from 'three';
import { HULL } from './war-view-hulls.js';
import { routeHexes, HOURS } from './war-view-traffic.js';
import { flat, parse, SPACE, WIDE, EDGE, sun as bodySun } from './game-hex.js';
import { GROUND, radius as bodyRadius } from './game-stars.js';

const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed')) || 7;
const SKIP = params.has('skip') ? Math.max(0, Number(params.get('skip')) || 0) : 5;
const INIT_SYS = params.get('system') || 'y1';
const INIT_SPEED = [1, 2, 5, 10].includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1;
const DAY_SEC = 10; // seconds per game day at 1x speed
const SYS_R = 960;  // Three.js scene units for system outer edge (EDGE)
const TAU = Math.PI * 2;
const S3 = Math.sqrt(3);
const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

const WHO = {
  gfd: ['Federation', '#dcb45c'],
  exu: ['Union', '#8cc09a'],
  jsn: ['Navy', '#7391ad'],
  nmb: ['No More Beyond', '#e8e5de'],
  spc: ['Guild', '#cf8f5a'],
  mma: ['Reach', '#d8a69c'],
  cng: ['Congress', '#7fd3d6'],
  uic: ['Combine', '#9d97d8'],
  asi: ['ASI', '#b8c3ca'],
  free: ['Free port', '#c5cdd2'],
  pir: ['Pirates', '#ff6f61'],
  xft: ['Xenoforms', '#b184ff'],
  me: ['You', '#38b6ff'],
};
// Warship armor fill blend toward faction hue (0 = near-black hull with faction edge, 1 = full faction hull)
const HULL_FILL = {
  jsn: 0.14, // black closed square monoliths with crisp steel-blue tactical rim
  asi: 0.12, // near-black slivers with silver edge
  gfd: 0.28, // dark armored wedge with gold trim
  mma: 0.48, // dark organic hull with readable bone-rose ribs/trim
  pir: 0.36,
  exu: 0.46, // olive-steel wedge
  spc: 0.44,
  cng: 0.50, // dark silver-teal diamonds/stars
  xft: 0.48,
  me: 0.54,
  nmb: 0.68, // pearl triangle
  uic: 0.78, // smooth white hull
};
const facName = (f) => WHO[f]?.[0] || (f ? f.toUpperCase() : 'Unclaimed');
const facCol = (f) => WHO[f]?.[1] || '#87939c';

const ORDER_TEXT = {
  home: 'Returning to base',
  back: 'Returning to port',
  docked: 'Docked',
  travel: 'In transit',
  trade: 'Hauling cargo',
  food: 'Hauling food supply',
  refugee: 'Carrying refugees',
  escort: 'Escorting convoy',
  guard_line: 'Guarding supply line',
  raid: 'Raiding target',
  hunt: 'Hunting hostile fleet',
  hunt_line: 'Raiding supply lines',
  hold: 'Holding position',
  aid: 'Reinforcing ally',
  visit: 'Xenoform incursion',
  xeno_raid: 'Xenoform raid',
  patrol: 'Patrolling sector',
};
const GOOD_NAME = { food: 'food', gas: 'gas', nevenite: 'nevenite', plate: 'plate', parts: 'parts', supplies: 'supplies', fuel: 'fuel', ore: 'ore', ice: 'ice' };
const SUN_COL = { red: '#ffb08a', orange: '#ffcf9c', yellow: '#fff0c8', white: '#e8f0ff', blue: '#bcd4ff' };
const LAND_COL = { rocks: 0x8d857a, ice: 0xa9d4e6, dust: 0x9a7f66, gas: 0xc79a70, ring: 0xd8c8a0, moon: 0xb9b4ab };
const LONG = [20, 27, 36, 46]; // base tactical ship length in scene units by hull class 0..3

function turnTo(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

function parseHexRGB(hex, fallback = [140, 145, 150]) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}/i.test(hex)) return fallback;
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

// Fast seeded 3D value noise for one-time startup texture baking (planets, sky, dust disc)
function makeNoise(seedStr) {
  const T = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) T[i] = hash(`${seedStr}/${i}`);
  const at = (x, y, z) => T[(Math.imul(x, 73) ^ Math.imul(y, 1571) ^ Math.imul(z, 911)) & 1023];
  const n3 = (x, y, z) => {
    const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
    const fx = x - a, fy = y - b, fz = z - c;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const m00 = mix(at(a, b, c), at(a + 1, b, c), u);
    const m10 = mix(at(a, b + 1, c), at(a + 1, b + 1, c), u);
    const m01 = mix(at(a, b, c + 1), at(a + 1, b, c + 1), u);
    const m11 = mix(at(a, b + 1, c + 1), at(a + 1, b + 1, c + 1), u);
    return mix(mix(m00, m10, v), mix(m01, m11, v), w);
  };
  return (x, y, z, oct = 3) => {
    let s = 0, a = 0.5;
    for (let i = 0; i < oct; i++) {
      s += a * n3(x, y, z);
      x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3;
      a *= 0.5;
    }
    return s;
  };
}

// ---- World worker host (falls back to main thread if Worker unavailable)
async function createHost() {
  const page = async () => {
    const run = (await import('./war-view-world.js')).world();
    return async (o) => run(o);
  };
  let w;
  try {
    w = new Worker(new URL('./war-view-world.js', import.meta.url), { type: 'module' });
  } catch {
    return page();
  }
  const okStart = await new Promise((ok) => {
    const timer = setTimeout(() => ok(false), 12000);
    w.onmessage = () => { clearTimeout(timer); ok(true); };
    w.onerror = (e) => { clearTimeout(timer); e.preventDefault?.(); ok(false); };
  });
  if (!okStart) {
    w.terminate();
    return page();
  }
  let seq = 0;
  const pending = new Map();
  w.onmessage = ({ data }) => {
    const q = pending.get(data.n);
    pending.delete(data.n);
    if (!q) return;
    if (data.bad) q.no(new Error(data.bad));
    else q.ok(data.s);
  };
  w.onerror = (e) => {
    for (const q of pending.values()) q.no(new Error(e.message || 'the world worker stopped'));
    pending.clear();
  };
  return (o) => new Promise((ok, no) => {
    pending.set(++seq, { ok, no });
    w.postMessage({ ...o, n: seq });
  });
}

// ---- Polygon simplification & hull geometry builder (from war-view-hulls.js)
function simplifyRing(pts, eps) {
  const n = pts.length;
  if (n <= 12) return pts;
  const perpDist = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq, 0, 1);
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };
  const rdp = (arr) => {
    if (arr.length <= 2) return arr;
    let maxD = -1, idx = 0;
    const a = arr[0], b = arr[arr.length - 1];
    for (let i = 1; i < arr.length - 1; i++) {
      const d = perpDist(arr[i], a, b);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps) {
      const left = rdp(arr.slice(0, idx + 1));
      const right = rdp(arr.slice(idx));
      return left.slice(0, -1).concat(right);
    }
    return [a, b];
  };
  let minI = 0, maxI = 0;
  for (let i = 1; i < n; i++) {
    if (pts[i][0] < pts[minI][0]) minI = i;
    if (pts[i][0] > pts[maxI][0]) maxI = i;
  }
  const a0 = Math.min(minI, maxI), a1 = Math.max(minI, maxI);
  const seg1 = pts.slice(a0, a1 + 1);
  const seg2 = pts.slice(a1).concat(pts.slice(0, a0 + 1));
  const out = rdp(seg1).slice(0, -1).concat(rdp(seg2).slice(0, -1));
  return out.length >= 4 ? out : pts;
}

const DEFAULT_OUTLINE = [500, 0, 40, 210, -480, 150, -340, 0, -480, -150, 40, -210];
const hullGeoCache = new Map();

function getHullGeos(hullId) {
  if (hullGeoCache.has(hullId)) return hullGeoCache.get(hullId);
  const raw = HULL[hullId]?.[0] || DEFAULT_OUTLINE;
  const pts = [];
  for (let i = 0; i < raw.length; i += 2) pts.push([raw[i], raw[i + 1]]);
  const simp = simplifyRing(pts, 20);
  let area = 0;
  for (let i = 0; i < simp.length; i++) {
    const a = simp[i], b = simp[(i + 1) % simp.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (area < 0) simp.reverse();

  const shape = new THREE.Shape();
  for (let i = 0; i < simp.length; i++) {
    const x = simp[i][0] / 1000, y = simp[i][1] / 1000;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const baseShapeGeo = new THREE.ShapeGeometry(shape);
  const posAttr = baseShapeGeo.attributes.position;
  const idx = baseShapeGeo.index;
  const triCount = idx ? idx.count : posAttr.count;
  const m = simp.length;
  const borderW = 0.052;
  const totalVerts = triCount + m * 6;
  const pos = new Float32Array(totalVerts * 3);
  const edge = new Float32Array(totalVerts);
  const shade = new Float32Array(totalVerts);

  for (let i = 0; i < triCount; i++) {
    const vi = idx ? idx.getX(i) : i;
    const x = posAttr.getX(vi), y = posAttr.getY(vi);
    pos[i * 3] = x;
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = y;
    edge[i] = 0;
    // Directional armor plate shading along hull spine and across deck
    shade[i] = 0.78 + 0.34 * clamp(x + 0.5, 0, 1) - 0.14 * clamp(y * 1.6, -0.5, 0.5);
  }

  const ox = new Float32Array(m), oz = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const prev = simp[(i + m - 1) % m], cur = simp[i], next = simp[(i + 1) % m];
    const e1x = cur[0] - prev[0], e1z = cur[1] - prev[1];
    const e2x = next[0] - cur[0], e2z = next[1] - cur[1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    const n1x = e1z / l1, n1z = -e1x / l1;
    const n2x = e2z / l2, n2z = -e2x / l2;
    let nx = n1x + n2x, nz = n1z + n2z;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const dot = Math.max(0.45, nx * n1x + nz * n1z);
    const miter = Math.min(1.65, 1 / dot) * borderW;
    ox[i] = cur[0] / 1000 + nx * miter;
    oz[i] = cur[1] / 1000 + nz * miter;
  }

  let off = triCount;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    const ax = simp[i][0] / 1000, az = simp[i][1] / 1000;
    const bx = simp[j][0] / 1000, bz = simp[j][1] / 1000;
    const cx = ox[i], cz = oz[i];
    const dx = ox[j], dz = oz[j];
    const verts = [
      ax, 0.02, az, bx, 0.02, bz, dx, 0.02, dz,
      ax, 0.02, az, dx, 0.02, dz, cx, 0.02, cz,
    ];
    for (let k = 0; k < 6; k++) {
      pos[(off + k) * 3] = verts[k * 3];
      pos[(off + k) * 3 + 1] = verts[k * 3 + 1];
      pos[(off + k) * 3 + 2] = verts[k * 3 + 2];
      edge[off + k] = 1;
      shade[off + k] = 1.08;
    }
    off += 6;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  baseShapeGeo.dispose();

  hullGeoCache.set(hullId, geo);
  return geo;
}

const shipMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `
    attribute float aEdge;
    attribute float aShade;
    attribute float aFill;
    attribute float aAlpha;
    varying vec3 vColor;
    varying float vEdge;
    varying float vShade;
    varying float vFill;
    varying float vAlpha;
    void main() {
      #ifdef USE_INSTANCING_COLOR
        vColor = instanceColor;
      #else
        vColor = vec3(0.9);
      #endif
      vEdge = aEdge;
      vShade = aShade;
      vFill = aFill;
      vAlpha = aAlpha;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vEdge;
    varying float vShade;
    varying float vFill;
    varying float vAlpha;
    void main() {
      vec3 darkHull = vFill < 0.01 ? vec3(0.022, 0.032, 0.048) : vec3(0.095, 0.115, 0.145) * vShade;
      vec3 bodyCol = mix(darkHull, vColor * vShade, vFill);
      vec3 rimCol = mix(vColor, vec3(1.0), 0.22) * 1.24;
      vec3 col = mix(bodyCol, rimCol, vEdge);
      gl_FragColor = vec4(col, vAlpha);
    }
  `,
});

// ---- Lightweight photoreal space sky, star, dust disc, and textured 3D planets (fast startup + <4ms render)
function buildFastSky(scene) {
  // 1. Subtle deep-space nebula backdrop baked once into a 160x80 equirectangular DataTexture (~3 ms)
  const W = 160, H = 80;
  const data = new Uint8Array(W * H * 4);
  const fbm = makeNoise('westerlund-sky');
  for (let y = 0; y < H; y++) {
    const phi = ((y + 0.5) / H) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let x = 0; x < W; x++) {
      const th = (x / W) * TAU;
      const dx = sp * Math.cos(th), dy = cp, dz = sp * Math.sin(th);
      const band = Math.exp(-Math.pow((dx * 0.25 + dy * 0.92 - dz * 0.28) * 2.1, 2));
      const w = fbm(dx * 2.2, dy * 2.2, dz * 2.2, 3);
      const d = smooth(0.28, 0.72, w) * (0.45 + 1.25 * band);
      const t = smooth(0.28, 0.72, fbm(dx * 1.3 + 5, dy * 1.3, dz * 1.3, 2));
      const r = clamp(6 + mix(36, 20, t) * d * 1.25, 0, 255);
      const g = clamp(10 + mix(42, 36, t) * d * 1.25, 0, 255);
      const b = clamp(16 + mix(56, 62, t) * d * 1.3, 0, 255);
      const i = (y * W + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: { uMap: { value: tex } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 p = projectionMatrix * vec4((viewMatrix * vec4(position * 1000.0, 0.0)).xyz, 1.0);
          gl_Position = p.xyww;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uMap;
        void main() { gl_FragColor = texture2D(uMap, vUv); }
      `,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  scene.add(dome);

  // 2. Crisp 3D starfield (2,600 stars in 1 Points draw call)
  const N = 2600;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const sz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = hash(`su${i}`) * 2 - 1;
    const a = hash(`sa${i}`) * TAU;
    const q = Math.sqrt(Math.max(0, 1 - u * u));
    pos[i * 3] = q * Math.cos(a) * 60000;
    pos[i * 3 + 1] = u * 60000;
    pos[i * 3 + 2] = q * Math.sin(a) * 60000;
    const t = hash(`sc${i}`);
    const k = Math.pow(hash(`sk${i}`), 4.5) * 0.95 + 0.18;
    const c = t < 0.62 ? [0.76, 0.87, 1.0] : t < 0.88 ? [1.0, 0.96, 0.90] : [1.0, 0.74, 0.50];
    col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k;
    sz[i] = 1.1 + k * 2.0;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sg.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 color;
      attribute float sz;
      varying vec3 vC;
      void main() {
        vC = color;
        gl_Position = projectionMatrix * vec4((viewMatrix * vec4(position, 0.0)).xyz, 1.0);
        gl_PointSize = sz;
      }
    `,
    fragmentShader: `
      varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vC * smoothstep(1.0, 0.0, d), 1.0);
      }
    `,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -900;
  scene.add(stars);
}

function buildFastStar(scene, starKind) {
  const starHex = SUN_COL[starKind] || '#ffe4b8';
  const c = new THREE.Color(starHex);
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(20, 28, 18),
    new THREE.ShaderMaterial({
      uniforms: { uC: { value: c } },
      vertexShader: `
        varying vec3 vN, vV, vP;
        void main() {
          vP = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vN, vV, vP;
        uniform vec3 uC;
        void main() {
          float mu = clamp(dot(vN, vV), 0.0, 1.0);
          // Subtle solar granulation + physical limb darkening
          float g = 0.5 + 0.25 * sin(vP.x * 19.0 + vP.y * 13.0) * cos(vP.z * 17.0 - vP.x * 11.0)
                        + 0.25 * sin(vP.y * 31.0 - vP.z * 23.0);
          float limb = pow(mu, 0.55);
          vec3 edgeCol = uC * vec3(0.95, 0.62, 0.38);
          vec3 midCol = mix(edgeCol, uC * 1.12, smoothstep(0.0, 0.65, limb));
          vec3 col = mix(midCol, vec3(1.0, 0.99, 0.95), pow(mu, 1.4)) * (0.90 + 0.16 * g);
          gl_FragColor = vec4(col * 1.28, 1.0);
        }
      `,
    }),
  );
  scene.add(sphere);

  // Smooth wide multi-layer corona halo
  const corona = new THREE.Mesh(
    new THREE.PlaneGeometry(480, 480),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: c } },
      vertexShader: `
        varying vec2 v;
        void main() {
          v = uv - 0.5;
          vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          center.xy += position.xy;
          gl_Position = projectionMatrix * center;
        }
      `,
      fragmentShader: `
        varying vec2 v;
        uniform vec3 uC;
        void main() {
          float r = length(v) * 2.0;
          float core = exp(-r * r * 95.0) * 0.95;
          float inner = exp(-r * 6.5) * 0.52;
          float outer = pow(max(1.0 - r, 0.0), 3.2) * 0.14;
          float a = (core + inner + outer) * smoothstep(1.0, 0.35, r);
          vec3 col = mix(uC, vec3(1.0, 0.98, 0.94), clamp(core * 1.2, 0.0, 1.0));
          gl_FragColor = vec4(col * a, 1.0);
        }
      `,
    }),
  );
  corona.frustumCulled = false;
  scene.add(corona);

  // Seam-free polar dust disc: compute atan(z, x) per pixel so no UV seam ever occurs
  const A = 256, B = 64;
  const d = new Uint8Array(A * B * 4);
  const fbm = makeNoise('system-dust-v2');
  for (let y = 0; y < B; y++) {
    const rNorm = y / (B - 1);
    let gap = 1;
    for (const gp of [0.22, 0.46, 0.72]) gap *= 1 - 0.24 * Math.exp(-(((rNorm - gp) / 0.07) ** 2));
    const radEnv = smooth(0.02, 0.16, rNorm) * smooth(1.0, 0.42, rNorm) * (0.28 + 0.72 * Math.exp(-rNorm * 2.4));
    for (let x = 0; x < A; x++) {
      const ang = (x / A) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const swirl = ang + rNorm * 1.6;
      const v = 0.55 * fbm(Math.cos(swirl) * 2.0, rNorm * 3.2, Math.sin(swirl) * 2.0, 3)
              + 0.45 * fbm(ca * 3.4 + 4, rNorm * 2.5, sa * 3.4, 2);
      const val = clamp((0.30 + 0.80 * v) * gap * radEnv, 0, 1);
      const warm = Math.exp(-rNorm * 2.4);
      const i = (y * A + x) * 4;
      d[i] = Math.round(mix(115, 195, warm) * val * 0.36);
      d[i + 1] = Math.round(mix(125, 190, warm) * val * 0.36);
      d[i + 2] = Math.round(mix(145, 215, warm) * val * 0.38);
      d[i + 3] = Math.round(val * 165);
    }
  }
  const dTex = new THREE.DataTexture(d, A, B);
  dTex.wrapS = THREE.RepeatWrapping;
  dTex.wrapT = THREE.ClampToEdgeWrapping;
  dTex.minFilter = dTex.magFilter = THREE.LinearFilter;
  dTex.needsUpdate = true;

  const dustGeo = new THREE.PlaneGeometry(SYS_R * 2.2, SYS_R * 2.2);
  dustGeo.rotateX(-Math.PI / 2);
  const dustMesh = new THREE.Mesh(dustGeo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uMap: { value: dTex }, uMaxR: { value: SYS_R * 1.08 } },
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vXZ;
      uniform sampler2D uMap;
      uniform float uMaxR;
      void main() {
        float r = length(vXZ) / uMaxR;
        if (r > 1.0 || r < 0.03) discard;
        float u = fract(atan(vXZ.y, vXZ.x) / 6.2831853 + 1.0);
        gl_FragColor = texture2D(uMap, vec2(u, r));
      }
    `,
  }));
  dustMesh.position.y = -8;
  dustMesh.renderOrder = -2;
  scene.add(dustMesh);
}

function buildFastPlanet(bodyId, look, r, hasRing) {
  const W = 128, H = 64;
  const data = new Uint8Array(W * H * 4);
  const fbm = makeNoise(bodyId);
  const c0 = parseHexRGB(look.colours[0], [135, 130, 125]);
  const c1 = parseHexRGB(look.colours[1] || look.colours[0], c0);
  const c2 = parseHexRGB(look.colours[2] || look.colours[0], [220, 225, 230]);
  const isGas = look.type === 'gas';
  const isSea = look.type === 'ocean';
  const isIce = look.type === 'ice';

  for (let y = 0; y < H; y++) {
    const phi = ((y + 0.5) / H) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let x = 0; x < W; x++) {
      const th = (x / W) * TAU;
      const px = sp * Math.cos(th), py = cp, pz = sp * Math.sin(th);
      let rC, gC, bC;
      if (isGas) {
        const w = fbm(px * 2.2, py * 4.5, pz * 2.2, 3);
        const band = 0.5 + 0.5 * Math.sin(py * 16 + w * 5.2);
        const t = smooth(0.18, 0.82, band * 0.72 + w * 0.42);
        const st = smooth(0.55, 0.78, fbm(px * 3.5 + 4, py * 9.0, pz * 3.5, 2)) * 0.45;
        rC = mix(mix(c1[0], c0[0], t), c2[0], st);
        gC = mix(mix(c1[1], c0[1], t), c2[1], st);
        bC = mix(mix(c1[2], c0[2], t), c2[2], st);
      } else if (isSea) {
        const h = fbm(px * 2.4, py * 2.4, pz * 2.4, 3);
        const land = smooth(0.49, 0.54, h);
        const ice = smooth(0.76, 0.90, Math.abs(py) + (h - 0.5) * 0.2);
        const cl = smooth(0.54, 0.74, fbm(px * 3.2 + 9, py * 4.5, pz * 3.2, 2)) * 0.65;
        rC = mix(mix(mix(c1[0], c0[0], land), 225, ice), c2[0], cl);
        gC = mix(mix(mix(c1[1], c0[1], land), 232, ice), c2[1], cl);
        bC = mix(mix(mix(c1[2], c0[2], land), 238, ice), c2[2], cl);
      } else if (isIce) {
        const k = Math.abs(fbm(px * 3.8, py * 3.8, pz * 3.8, 3) - 0.5);
        const t = smooth(0.0, 0.12, k);
        rC = mix(c1[0], c0[0], t); gC = mix(c1[1], c0[1], t); bC = mix(c1[2], c0[2], t);
      } else {
        const h = fbm(px * 2.6, py * 2.6, pz * 2.6, 3);
        const d = fbm(px * 7.5 + 3, py * 7.5, pz * 7.5, 2);
        const t = smooth(0.32, 0.68, h);
        const sh = 0.76 + 0.50 * d;
        rC = mix(c1[0], c0[0], t) * sh;
        gC = mix(c1[1], c0[1], t) * sh;
        bC = mix(c1[2], c0[2], t) * sh;
      }
      const i = (y * W + x) * 4;
      data[i] = clamp(rC, 0, 255);
      data[i + 1] = clamp(gC, 0, 255);
      data[i + 2] = clamp(bC, 0, 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H);
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const airCol = (isGas || isSea) && look.air ? new THREE.Color(look.air.slice(0, 7)) : new THREE.Color('#4d6278');
  const u = {
    uMap: { value: tex },
    uSun: { value: new THREE.Vector3(-0.5, 0.6, 0.5).normalize() },
    uAir: { value: airCol },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vN, vW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vN, vW;
      uniform sampler2D uMap;
      uniform vec3 uSun, uAir;
      void main() {
        vec3 n = normalize(vN);
        vec3 e = normalize(cameraPosition - vW);
        vec3 base = texture2D(uMap, vUv).rgb;
        float ndl = dot(n, uSun);
        float day = smoothstep(-0.18, 0.88, ndl);
        vec3 col = base * (0.24 + 1.24 * day) + vec3(0.035, 0.045, 0.060);
        float rim = 1.0 - max(dot(n, e), 0.0);
        col += uAir * (pow(rim, 2.6) * 0.95 + 0.14 * rim) * smoothstep(-0.45, 0.55, ndl);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), mat);
  mesh.userData.u = u;

  if (hasRing) {
    const ringGeo = new THREE.RingGeometry(r * 1.32, r * 1.84, 56, 1);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uR: { value: r }, uSun: u.uSun, uC: { value: new THREE.Color('#c8b89a') } },
      vertexShader: `
        varying vec3 vLocal, vWorldOff;
        void main() {
          vLocal = position;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorldOff = w.xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        varying vec3 vLocal, vWorldOff;
        uniform float uR;
        uniform vec3 uSun, uC;
        void main() {
          float rr = length(vLocal.xz) / uR;
          float band = 0.55 + 0.35 * sin(rr * 38.0) + 0.2 * cos(rr * 92.0);
          float env = smoothstep(1.32, 1.38, rr) * smoothstep(1.84, 1.76, rr);
          float gap = 1.0 - 0.65 * exp(-pow((rr - 1.58) / 0.025, 2.0));
          float k = dot(vWorldOff, uSun);
          float sh = (k < 0.0 && length(vWorldOff - uSun * k) < uR) ? 0.12 : 1.0;
          gl_FragColor = vec4(uC * band * sh, clamp(band * env * gap * 0.62, 0.0, 0.85));
        }
      `,
    });
    mesh.add(new THREE.Mesh(ringGeo, ringMat));
  }
  return mesh;
}

// ---- Main page setup
const canvas = $('scene');
const labelsEl = $('labels');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); window.stopped('the graphics card dropped the picture'); });

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 2, 180000);

buildFastSky(scene);

// ---- System layout & merged static 3D map geometry
let sysInfo = null;
let layout = null;
let layoutWorld = null;
const planetMeshes = [];
let fieldGridMat = null;

// Station instanced layers (4 draw calls total for ALL stations!)
const placeIndex = new Map(); // placeId -> { idx, x, z, kind }
let placeFillInst = null;
let placeBorderInst = null;
let placeCoreInst = null;

function buildSystemLayout(info) {
  const sysObj = info.systems[info.system];
  const bodies = Object.entries(sysObj.bodies).map(([b, o]) => {
    const f = `${info.system}.${b}`;
    const rHex = bodyRadius(o) + 1;
    const sx = Math.cos(o.angle * TAU) * o.orbit * SYS_R;
    const sz = Math.sin(o.angle * TAU) * o.orbit * SYS_R;
    return { f, b, raw: o, rHex, sx, sz, sunM: bodySun(o) };
  });

  let U = 0.0088 * SYS_R;
  for (const a of bodies) {
    U = Math.min(U, ((a.raw.orbit - 0.045) * SYS_R) / a.rHex);
    for (const b of bodies) {
      if (a === b) continue;
      U = Math.min(U, (Math.hypot(a.sx - b.sx, a.sz - b.sz) * 0.90) / (a.rHex + b.rHex));
    }
  }
  // Allow small bodies (class 1..2) a larger local hex scale B.u so their stations and ships have breathing room
  const minDisc = U * 12.5;
  for (const a of bodies) {
    let bu = Math.max(U, Math.min(U * 1.95, minDisc / a.rHex));
    bu = Math.min(bu, ((a.raw.orbit - 0.045) * SYS_R) / a.rHex);
    for (const b of bodies) {
      if (a === b) continue;
      const dist = Math.hypot(a.sx - b.sx, a.sz - b.sz) * 0.88;
      const bMinR = Math.max(b.rHex * U, Math.min(minDisc, b.rHex * U * 1.95));
      bu = Math.min(bu, Math.max(U, (dist - bMinR) / a.rHex));
    }
    a.u = bu;
    a.rDisc = a.rHex * a.u;
  }

  let bestYaw = 0.45, bestScore = -1, bestSpan = 1600, bestCenter = [0, 0];
  for (let yaw = 0; yaw < Math.PI; yaw += 0.08) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const b of bodies) {
      const rx = b.sx * c - b.sz * s;
      const rz = b.sx * s + b.sz * c;
      minX = Math.min(minX, rx - b.rDisc);
      maxX = Math.max(maxX, rx + b.rDisc);
      minZ = Math.min(minZ, rz - b.rDisc);
      maxZ = Math.max(maxZ, rz + b.rDisc);
    }
    const w = maxX - minX, h = maxZ - minZ;
    const score = Math.min(16 / w, 9 / (h * 0.72));
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
      bestSpan = Math.max(w * 0.54, h * 0.72);
      const midX = (minX + maxX) / 2, midZ = (minZ + maxZ) / 2;
      bestCenter = [midX * c + midZ * s, -midX * s + midZ * c];
    }
  }

  return {
    U,
    openW: (SPACE / EDGE) * SYS_R,
    bodies: new Map(bodies.map((b) => [b.f, b])),
    bodyList: bodies,
    defaultYaw: bestYaw,
    defaultDist: clamp(bestSpan * 2.15, 1900, 3200),
    defaultTarget: bestCenter,
  };
}

function bodyU(hexKey) {
  const p = parse(hexKey);
  if (p.b === 'o') return layout.U;
  return layout.bodies.get(p.f)?.u ?? layout.U;
}

function hexCenter3D(hexKey) {
  const p = parse(hexKey);
  const [hx, hz] = flat(hexKey);
  if (p.b === 'o') return [hx * layout.openW, hz * layout.openW];
  const B = layout.bodies.get(p.f);
  if (!B) return [0, 0];
  return [B.sx + hx * B.u, B.sz + hz * B.u];
}

function mapPoint3D(hexKey, point, fallbackDir = null) {
  const p = parse(hexKey);
  if (p.b !== 'o') {
    const B = layout.bodies.get(p.f);
    if (!B) return hexCenter3D(hexKey);
    const hx = (point[0] - B.sunM[0]) / WIDE;
    const hz = (point[2] - B.sunM[2]) / WIDE;
    return [B.sx + hx * B.u, B.sz + hz * B.u];
  }
  let sx = (point[0] / EDGE) * SYS_R;
  let sz = (point[2] / EDGE) * SYS_R;
  for (const B of layout.bodyList) {
    const dx = sx - B.sx, dz = sz - B.sz;
    const d = Math.hypot(dx, dz);
    const edgeR = B.rDisc + 6;
    if (d < edgeR) {
      let nx, nz;
      if (d > 2.0) {
        nx = dx / d;
        nz = dz / d;
      } else if (fallbackDir != null && Number.isFinite(fallbackDir)) {
        nx = Math.cos(fallbackDir);
        nz = Math.sin(fallbackDir);
      } else {
        nx = 1;
        nz = 0;
      }
      sx = B.sx + nx * edgeR;
      sz = B.sz + nz * edgeR;
      break;
    }
  }
  return [sx, sz];
}

function insideAnyBodyDisc(x, z, margin = 0) {
  for (const B of layout.bodyList) {
    const r = B.rDisc + margin;
    const dx = x - B.sx, dz = z - B.sz;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

function pushUniqueHexSegments(arr, seen, cx, cz, w, y = 0, scale = 1) {
  const R = (w / S3) * scale;
  const q = (v) => Math.round(v * 20);
  for (let i = 0; i < 6; i++) {
    const a0 = (i + 0.5) * TAU / 6, a1 = (i + 1.5) * TAU / 6;
    const x0 = cx + Math.cos(a0) * R, z0 = cz + Math.sin(a0) * R;
    const x1 = cx + Math.cos(a1) * R, z1 = cz + Math.sin(a1) * R;
    const k0 = `${q(x0)},${q(z0)}`, k1 = `${q(x1)},${q(z1)}`;
    const ek = k0 < k1 ? `${k0}|${k1}` : `${k1}|${k0}`;
    if (seen.has(ek)) continue;
    seen.add(ek);
    arr.push(x0, y, z0, x1, y, z1);
  }
}

function pushCircleSegments(arr, cx, cz, r, segs, y = 0) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
    arr.push(cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r);
  }
}

// Unit flat hex shape (width = 1, radius = 1/sqrt(3))
const unitHexShape = new THREE.Shape();
for (let i = 0; i < 6; i++) {
  const a = (i + 0.5) * TAU / 6;
  const vx = Math.cos(a) / S3, vy = Math.sin(a) / S3;
  if (i === 0) unitHexShape.moveTo(vx, vy);
  else unitHexShape.lineTo(vx, vy);
}
unitHexShape.closePath();

// Unit thin hex border ring geometry (width = 1)
function makeHexBorderGeo(thickness = 0.08) {
  const rOut = 1 / S3, rIn = rOut * (1 - thickness);
  const pos = [];
  for (let i = 0; i < 6; i++) {
    const a0 = (i + 0.5) * TAU / 6, a1 = (i + 1.5) * TAU / 6;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    pos.push(
      c0 * rIn, 0, s0 * rIn, c0 * rOut, 0, s0 * rOut, c1 * rOut, 0, s1 * rOut,
      c0 * rIn, 0, s0 * rIn, c1 * rOut, 0, s1 * rOut, c1 * rIn, 0, s1 * rIn,
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
let terrainMat = null;

function buildStaticScene(info) {
  buildFastStar(scene, info.star);

  // 1. Orbital rings + deduplicated open-space hex grid (2 draw calls)
  const orbitVerts = [];
  for (const B of layout.bodyList) pushCircleSegments(orbitVerts, 0, 0, B.raw.orbit * SYS_R, 128, -1.6);
  const orbitGeo = new THREE.BufferGeometry();
  orbitGeo.setAttribute('position', new THREE.Float32BufferAttribute(orbitVerts, 3));
  scene.add(new THREE.LineSegments(orbitGeo, new THREE.LineBasicMaterial({ color: 0x9ab0c4, transparent: true, opacity: 0.14, depthWrite: false })));

  const openVerts = [];
  const openSeen = new Set();
  const ow = layout.openW;
  for (let q = -11; q <= 11; q++) {
    for (let r = -11; r <= 11; r++) {
      const cx = (q + r / 2) * ow, cz = (r * S3 / 2) * ow;
      if (Math.hypot(cx, cz) > SYS_R * 1.18) continue;
      if (insideAnyBodyDisc(cx, cz, -ow * 0.25)) continue;
      pushUniqueHexSegments(openVerts, openSeen, cx, cz, ow, -1.4, 1.0);
    }
  }
  const openGeo = new THREE.BufferGeometry();
  openGeo.setAttribute('position', new THREE.Float32BufferAttribute(openVerts, 3));
  scene.add(new THREE.LineSegments(openGeo, new THREE.LineBasicMaterial({ color: 0x8ea4b8, transparent: true, opacity: 0.13, depthWrite: false })));

  // 2. Merged body backing discs (1 draw call), rings (1 draw call), deduplicated field hex grids (1 draw call), terrain fills (1 draw call), and fast 3D planets
  const bgPos = [];
  const discRingVerts = [];
  const fieldGridVerts = [];
  const terrainPos = [];
  const terrainCol = [];

  for (const B of layout.bodyList) {
    const segs = 48;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
      bgPos.push(B.sx, -1.1, B.sz, B.sx + Math.cos(a0) * B.rDisc, -1.1, B.sz + Math.sin(a0) * B.rDisc, B.sx + Math.cos(a1) * B.rDisc, -1.1, B.sz + Math.sin(a1) * B.rDisc);
    }
    pushCircleSegments(discRingVerts, B.sx, B.sz, B.rDisc, 64, -0.45);
    pushCircleSegments(discRingVerts, B.sx, B.sz, (GROUND[B.raw.class] + 0.55) * B.u, 40, -0.45);

    const R = bodyRadius(B.raw), G = GROUND[B.raw.class];
    const fieldSeen = new Set();
    for (let q = -R; q <= R; q++) {
      for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        const d = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
        if (d <= G) continue;
        const cx = B.sx + (q + r / 2) * B.u;
        const cz = B.sz + (r * S3 / 2) * B.u;
        pushUniqueHexSegments(fieldGridVerts, fieldSeen, cx, cz, B.u, -0.55, 1.0);
      }
    }

    const hexR = (B.u / S3) * 0.96;
    for (const [hk, kind] of info.lies[B.f] || []) {
      const cHex = LAND_COL[kind];
      if (!cHex) continue;
      tmpColor.setHex(cHex);
      const [cx, cz] = hexCenter3D(hk);
      for (let i = 0; i < 6; i++) {
        const a0 = (i + 0.5) * TAU / 6, a1 = (i + 1.5) * TAU / 6;
        terrainPos.push(cx, -0.75, cz, cx + Math.cos(a0) * hexR, -0.75, cz + Math.sin(a0) * hexR, cx + Math.cos(a1) * hexR, -0.75, cz + Math.sin(a1) * hexR);
        for (let k = 0; k < 3; k++) terrainCol.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    const look = info.looks[B.f];
    const pRad = Math.max(6.2, (GROUND[B.raw.class] + 0.34) * B.u);
    B.pRad = pRad;
    const pMesh = buildFastPlanet(B.f, look, pRad, !!B.raw.ring);
    pMesh.position.set(B.sx, 0, B.sz);
    pMesh.rotation.set(0.22, hash(B.f) * TAU, 0.12);
    scene.add(pMesh);
    planetMeshes.push(pMesh);
  }

  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute('position', new THREE.Float32BufferAttribute(bgPos, 3));
  scene.add(new THREE.Mesh(bgGeo, new THREE.MeshBasicMaterial({ color: 0x05090e, transparent: true, opacity: 0.60, depthWrite: false, side: THREE.DoubleSide })));

  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(discRingVerts, 3));
  scene.add(new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({ color: 0xa9bccb, transparent: true, opacity: 0.36, depthWrite: false })));

  const fgGeo = new THREE.BufferGeometry();
  fgGeo.setAttribute('position', new THREE.Float32BufferAttribute(fieldGridVerts, 3));
  fieldGridMat = new THREE.LineBasicMaterial({ color: 0x9fb4c4, transparent: true, opacity: 0.12, depthWrite: false });
  scene.add(new THREE.LineSegments(fgGeo, fieldGridMat));

  if (terrainPos.length) {
    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(terrainPos, 3));
    tGeo.setAttribute('color', new THREE.Float32BufferAttribute(terrainCol, 3));
    terrainMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
    scene.add(new THREE.Mesh(tGeo, terrainMat));
  }

  // 3. Instanced station markers (3 draw calls total for ALL stations + gates!)
  const entries = Object.entries(info.places);
  const N = Math.max(1, entries.length);
  const pFillGeo = new THREE.ShapeGeometry(unitHexShape);
  pFillGeo.rotateX(Math.PI / 2);
  placeFillInst = new THREE.InstancedMesh(pFillGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }), N);
  placeBorderInst = new THREE.InstancedMesh(makeHexBorderGeo(0.10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }), N);
  const coreGeo = new THREE.CircleGeometry(1, 18);
  coreGeo.rotateX(-Math.PI / 2);
  placeCoreInst = new THREE.InstancedMesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), N);
  placeFillInst.frustumCulled = placeBorderInst.frustumCulled = placeCoreInst.frustumCulled = false;

  // Decorative static ring/spoke accents for capitals & gates merged into 1 LineSegments
  const accentVerts = [];
  entries.forEach(([id, p], idx) => {
    const [x, z] = hexCenter3D(p.hex);
    const bu = bodyU(p.hex);
    placeIndex.set(id, { idx, x, z, kind: p.kind, u: bu });
    const hexScale = p.kind === 'capital' ? 1.38 : 1.04;

    dummy.position.set(x, 0.22, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(bu * hexScale, 1, bu * hexScale);
    dummy.updateMatrix();
    placeFillInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 0.34, z);
    dummy.updateMatrix();
    placeBorderInst.setMatrixAt(idx, dummy.matrix);

    const coreR = p.kind === 'capital' ? bu * 0.26 : p.kind === 'field' ? bu * 0.09 : bu * 0.16;
    dummy.position.set(x, 0.85, z);
    dummy.scale.set(coreR, 1, coreR);
    dummy.updateMatrix();
    placeCoreInst.setMatrixAt(idx, dummy.matrix);

    if (p.kind === 'capital') {
      pushCircleSegments(accentVerts, x, z, bu * 0.58, 24, 0.85);
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3 - Math.PI / 2;
        accentVerts.push(x + Math.cos(a) * bu * 0.26, 0.85, z + Math.sin(a) * bu * 0.26, x + Math.cos(a) * bu * 0.58, 0.85, z + Math.sin(a) * bu * 0.58);
      }
    } else if (p.kind === 'gate') {
      for (const [aStart, aEnd] of [[0.4, 2.74], [3.54, 5.88]]) {
        const steps = 12;
        for (let k = 0; k < steps; k++) {
          const a0 = mix(aStart, aEnd, k / steps), a1 = mix(aStart, aEnd, (k + 1) / steps);
          const rr = bu * 0.50;
          accentVerts.push(x + Math.cos(a0) * rr, 0.9, z + Math.sin(a0) * rr, x + Math.cos(a1) * rr, 0.9, z + Math.sin(a1) * rr);
        }
      }
    } else {
      pushCircleSegments(accentVerts, x, z, bu * 0.36, 20, 0.85);
    }
  });
  placeFillInst.count = placeBorderInst.count = placeCoreInst.count = entries.length;
  scene.add(placeFillInst, placeBorderInst, placeCoreInst);

  if (accentVerts.length) {
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(accentVerts, 3));
    scene.add(new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0xdce6ec, transparent: true, opacity: 0.72, depthWrite: false })));
  }

  syncPlaceColors(info.places);
}

function syncPlaceColors(places) {
  if (!placeFillInst) return;
  for (const [id, p] of Object.entries(places)) {
    const rec = placeIndex.get(id);
    if (!rec) continue;
    tmpColor.set(facCol(p.own));
    placeFillInst.setColorAt(rec.idx, tmpColor);
    placeBorderInst.setColorAt(rec.idx, tmpColor);
    placeCoreInst.setColorAt(rec.idx, tmpColor);
  }
  if (placeFillInst.instanceColor) placeFillInst.instanceColor.needsUpdate = true;
  if (placeBorderInst.instanceColor) placeBorderInst.instanceColor.needsUpdate = true;
  if (placeCoreInst.instanceColor) placeCoreInst.instanceColor.needsUpdate = true;
}

// ---- Dynamic WebGL layers (Instanced ships, plumes, passed-hex trails, merged tactical rings, beams, sparks, route)
const shipBuckets = new Map();

function getShipBucket(hullId) {
  let b = shipBuckets.get(hullId);
  if (!b) {
    const baseGeo = getHullGeos(hullId);
    const geo = baseGeo.clone();
    const cap = 48;
    const fills = new Float32Array(cap);
    const alphas = new Float32Array(cap);
    const fillAttr = new THREE.InstancedBufferAttribute(fills, 1);
    const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
    fillAttr.setUsage(THREE.DynamicDrawUsage);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFill', fillAttr);
    geo.setAttribute('aAlpha', alphaAttr);
    const mesh = new THREE.InstancedMesh(geo, shipMat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    for (let i = 0; i < cap; i++) mesh.setColorAt(i, tmpColor.set('#ffffff'));
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    b = { mesh, baseGeo, geo, fills, fillAttr, alphas, alphaAttr, cap, count: 0 };
    shipBuckets.set(hullId, b);
  }
  return b;
}

function pushShipInstance(hullId, fillVal, alphaVal, x, y, z, heading, len, colorHex) {
  const b = getShipBucket(hullId);
  if (b.count >= b.cap) {
    const newCap = b.cap * 2;
    const newGeo = b.baseGeo.clone();
    const newFills = new Float32Array(newCap);
    const newAlphas = new Float32Array(newCap);
    newFills.set(b.fills);
    newAlphas.set(b.alphas);
    const newFillAttr = new THREE.InstancedBufferAttribute(newFills, 1);
    const newAlphaAttr = new THREE.InstancedBufferAttribute(newAlphas, 1);
    newFillAttr.setUsage(THREE.DynamicDrawUsage);
    newAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    newGeo.setAttribute('aFill', newFillAttr);
    newGeo.setAttribute('aAlpha', newAlphaAttr);
    const next = new THREE.InstancedMesh(newGeo, shipMat, newCap);
    next.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    next.frustumCulled = false;
    next.renderOrder = 3;
    for (let i = 0; i < b.count; i++) {
      b.mesh.getMatrixAt(i, dummy.matrix);
      next.setMatrixAt(i, dummy.matrix);
      b.mesh.getColorAt(i, tmpColor);
      next.setColorAt(i, tmpColor);
    }
    for (let i = b.count; i < newCap; i++) next.setColorAt(i, tmpColor.set('#ffffff'));
    scene.remove(b.mesh);
    b.mesh.dispose();
    b.geo.dispose();
    scene.add(next);
    b.mesh = next;
    b.geo = newGeo;
    b.fills = newFills;
    b.fillAttr = newFillAttr;
    b.alphas = newAlphas;
    b.alphaAttr = newAlphaAttr;
    b.cap = newCap;
  }
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, -heading, 0);
  dummy.scale.set(len, len, len);
  dummy.updateMatrix();
  b.mesh.setMatrixAt(b.count, dummy.matrix);
  b.mesh.setColorAt(b.count, tmpColor.set(colorHex));
  b.fills[b.count] = fillVal;
  b.alphas[b.count] = alphaVal;
  b.count++;
}

// Engine thruster glow dots behind moving ships (1 draw call)
const MAX_PLUMES = 512;
const plumeGeo = new THREE.PlaneGeometry(1, 1);
plumeGeo.rotateX(-Math.PI / 2);
const plumeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vColor;
    void main() {
      vUv = uv - 0.5;
      #ifdef USE_INSTANCING_COLOR
        vColor = instanceColor;
      #else
        vColor = vec3(0.75, 0.88, 1.0);
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    varying vec3 vColor;
    void main() {
      float r = length(vUv) * 2.0;
      float a = smoothstep(1.0, 0.0, r);
      gl_FragColor = vec4(vColor * (a * a * 1.15), a * 0.85);
    }
  `,
});
const plumeMesh = new THREE.InstancedMesh(plumeGeo, plumeMat, MAX_PLUMES);
plumeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
plumeMesh.frustumCulled = false;
plumeMesh.renderOrder = 2;
for (let i = 0; i < MAX_PLUMES; i++) plumeMesh.setColorAt(i, tmpColor.set('#bfe0ff'));
plumeMesh.count = 0;
scene.add(plumeMesh);

// Passed-hex trails (1 InstancedMesh draw call)
const MAX_TRAILS = 360;
const unitHexGeo = new THREE.ShapeGeometry(unitHexShape);
unitHexGeo.rotateX(Math.PI / 2);
const trailAlphaAttr = new Float32Array(MAX_TRAILS);
unitHexGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(trailAlphaAttr, 1));
const trailMesh = new THREE.InstancedMesh(unitHexGeo, new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `
    attribute float aAlpha;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      #ifdef USE_INSTANCING_COLOR
        vColor = instanceColor;
      #else
        vColor = vec3(0.6);
      #endif
      vAlpha = aAlpha;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;
    void main() { gl_FragColor = vec4(vColor, vAlpha); }
  `,
}), MAX_TRAILS);
trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
trailMesh.frustumCulled = false;
trailMesh.renderOrder = 1;
for (let i = 0; i < MAX_TRAILS; i++) trailMesh.setColorAt(i, tmpColor.set('#ffffff'));
trailMesh.count = 0;
scene.add(trailMesh);

// Merged dynamic rings (battle rings + explosion rings + selection/hover rings = 1 single LineSegments draw call!)
const RING_SEGS = 36;
const MAX_DYN_RINGS = 60;
const ringPos = new Float32Array(MAX_DYN_RINGS * RING_SEGS * 6);
const ringCol = new Float32Array(MAX_DYN_RINGS * RING_SEGS * 6);
const dynRingGeo = new THREE.BufferGeometry();
dynRingGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
dynRingGeo.setAttribute('color', new THREE.BufferAttribute(ringCol, 3));
dynRingGeo.setDrawRange(0, 0);
const dynRingLines = new THREE.LineSegments(dynRingGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false }));
dynRingLines.frustumCulled = false;
dynRingLines.renderOrder = 6;
scene.add(dynRingLines);

let dynRingVertCount = 0;
function pushDynRing(x, y, z, r, hexColor, gain = 1) {
  if (dynRingVertCount + RING_SEGS * 2 > MAX_DYN_RINGS * RING_SEGS * 2) return;
  tmpColor.set(hexColor);
  const cr = tmpColor.r * gain, cg = tmpColor.g * gain, cb = tmpColor.b * gain;
  for (let i = 0; i < RING_SEGS; i++) {
    const a0 = (i / RING_SEGS) * TAU, a1 = ((i + 1) / RING_SEGS) * TAU;
    const o = dynRingVertCount * 3;
    ringPos[o] = x + Math.cos(a0) * r; ringPos[o + 1] = y; ringPos[o + 2] = z + Math.sin(a0) * r;
    ringPos[o + 3] = x + Math.cos(a1) * r; ringPos[o + 4] = y; ringPos[o + 5] = z + Math.sin(a1) * r;
    ringCol[o] = cr; ringCol[o + 1] = cg; ringCol[o + 2] = cb;
    ringCol[o + 3] = cr; ringCol[o + 4] = cg; ringCol[o + 5] = cb;
    dynRingVertCount += 2;
  }
}

// Weapon beams during standing hex battles (1 draw call)
const MAX_BEAMS = 160;
const beamPos = new Float32Array(MAX_BEAMS * 6);
const beamCol = new Float32Array(MAX_BEAMS * 6);
const beamGeo = new THREE.BufferGeometry();
beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
beamGeo.setAttribute('color', new THREE.BufferAttribute(beamCol, 3));
beamGeo.setDrawRange(0, 0);
const beamLines = new THREE.LineSegments(beamGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }));
beamLines.frustumCulled = false;
beamLines.renderOrder = 5;
scene.add(beamLines);

// Ship death explosion sparks (1 Points draw call)
const MAX_BURSTS = 32;
const SPARKS_PER_BURST = 10;
const burstList = [];
const sparkPos = new Float32Array(MAX_BURSTS * SPARKS_PER_BURST * 3);
const sparkCol = new Float32Array(MAX_BURSTS * SPARKS_PER_BURST * 3);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
sparkGeo.setDrawRange(0, 0);
const sparkPts = new THREE.Points(sparkGeo, new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute vec3 color;
    varying vec3 vC;
    void main() {
      vC = color;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = 3.2;
    }
  `,
  fragmentShader: `
    varying vec3 vC;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float a = pow(1.0 - d, 2.0);
      gl_FragColor = vec4(vC * a * 0.85, a);
    }
  `,
}));
sparkPts.frustumCulled = false;
sparkPts.renderOrder = 6;
scene.add(sparkPts);

// Selected ship real hex route polyline (1 draw call)
const MAX_ROUTE_PTS = 256;
const routePos = new Float32Array(MAX_ROUTE_PTS * 3);
const routeGeo = new THREE.BufferGeometry();
routeGeo.setAttribute('position', new THREE.BufferAttribute(routePos, 3));
routeGeo.setDrawRange(0, 0);
const routeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.80, depthWrite: false });
const routeLine = new THREE.Line(routeGeo, routeMat);
routeLine.frustumCulled = false;
routeLine.renderOrder = 4;
scene.add(routeLine);

// ---- Simulation buffer & playback state
let callWorker = null;
const hourQueue = [];
const shipMeta = new Map();
let placesNow = {};
let askedPacks = 0;
let clockH = 0;
let baseAbsH = 0;
let lastAppliedAbsH = -1;
let speed = INIT_SPEED;
let running = true;

const trailMap = new Map();
const smoothShip = new Map();
const berths = new Map();
let renderedShips = [];
let renderedBattles = [];

let workerFailures = 0;
let packEpoch = 0;
let activeBattle = null;
let chosenSide = 0;
let lastAftermath = null;
let aftermathTimer = 0;

function ingestPack(pack) {
  for (const h of pack.hours) hourQueue.push(h);
}

function renderFoodSummary(food) {
  const el = $('supply');
  if (!el || !food) return;
  const parts = [];
  if (food.hungry > 0) parts.push(`${food.hungry} hungry`);
  if (food.inWay > 0) parts.push(`${food.inWay} food convoy${food.inWay === 1 ? '' : 's'}`);
  if (food.lost > 0) parts.push(`${food.lost} lost`);
  if (food.flipped > 0) parts.push(`${food.flipped} flip${food.flipped === 1 ? '' : 's'}`);
  if (food.refugees > 0) parts.push(`${Math.round(food.refugees).toLocaleString('en-US')} refugees`);
  if (food.xenoSigns > 0) parts.push(`${food.xenoSigns} sign${food.xenoSigns === 1 ? '' : 's'}`);
  if (food.xenoLive > 0) parts.push(`${food.xenoLive} unknown contact${food.xenoLive === 1 ? '' : 's'}`);
  el.textContent = parts.join(' · ');
  el.hidden = !parts.length;
}

function prefetchDays() {
  if (workerFailures >= 2 || activeBattle) return;
  const myEpoch = packEpoch;
  while (hourQueue.length - Math.floor(clockH) + askedPacks * HOURS < 48) {
    askedPacks++;
    callWorker({}).then(({ pack, food }) => {
      askedPacks--;
      if (myEpoch !== packEpoch) return;
      workerFailures = 0;
      ingestPack(pack);
      if (food) renderFoodSummary(food);
    }).catch((err) => {
      askedPacks--;
      if (myEpoch !== packEpoch) return;
      workerFailures++;
      console.error('world step failed:', err);
      if (workerFailures >= 2) {
        running = false;
        window.stopped(err?.message || 'the world worker stopped');
      }
    });
  }
}

function applyHourSideEffects(frame) {
  const absH = frame.day * HOURS + frame.hour;
  if (absH <= lastAppliedAbsH) return;
  lastAppliedAbsH = absH;
  if (frame.meta) {
    for (const id in frame.meta) shipMeta.set(id, frame.meta[id]);
  }
  if (frame.places) {
    placesNow = frame.places;
    if (layoutWorld) layoutWorld.places = placesNow;
    syncPlaceColors(placesNow);
  }
  if (frame.taken) {
    for (const t of frame.taken) {
      if (placesNow[t.place]) placesNow[t.place].own = t.own;
    }
    syncPlaceColors(placesNow);
  }
  if (frame.lost) {
    for (const dead of frame.lost) {
      const prev = smoothShip.get(dead.id);
      const [bx, bz] = prev ? [prev.x, prev.z] : mapPoint3D(dead.hex, dead.point);
      shipMeta.delete(dead.id);
      if (burstList.length >= MAX_BURSTS) burstList.shift();
      burstList.push({ id: dead.id, x: bx, z: bz, col: facCol(dead.owner), age: 0, dur: 0.85 });
    }
  }
}

function getBerth(placeId, shipId) {
  let list = berths.get(placeId);
  if (!list) berths.set(placeId, list = []);
  let idx = list.indexOf(shipId);
  if (idx < 0) {
    idx = list.indexOf(null);
    if (idx < 0) idx = list.length;
    list[idx] = shipId;
  }
  return idx;
}

function berthOffset(idx, U) {
  let ring = 0, cap = 8, i = idx;
  while (i >= cap) { i -= cap; ring++; cap += 6; }
  const ang = (i / cap) * TAU - Math.PI / 2 + ring * 0.35;
  const r = (1.35 + ring * 0.92) * U;
  return [Math.cos(ang) * r, Math.sin(ang) * r, ang];
}

// ---- Camera (angled 3D orbit + pan + zoom, zero pointer lock)
const camTarget = { tx: 0, tz: 0, yaw: 0.45, pitch: 0.90, dist: 2500 };
const camNow = { tx: 0, tz: 0, yaw: 0.45, pitch: 0.90, dist: 2500 };
const projMatrix = new THREE.Matrix4();
const vSun = new THREE.Vector3(), vEye = new THREE.Vector3(), vProj = new THREE.Vector3();
let viewW = window.innerWidth, viewH = window.innerHeight;

function updateCamera(dt) {
  const k = dt > 0 ? 1 - Math.exp(-dt * 12) : 1;
  camNow.tx += (camTarget.tx - camNow.tx) * k;
  camNow.tz += (camTarget.tz - camNow.tz) * k;
  camNow.yaw = turnTo(camNow.yaw, camTarget.yaw, k);
  camNow.pitch += (camTarget.pitch - camNow.pitch) * k;
  camNow.dist += (camTarget.dist - camNow.dist) * k;

  const cp = Math.cos(camNow.pitch), sp = Math.sin(camNow.pitch);
  cam.position.set(
    camNow.tx + Math.sin(camNow.yaw) * cp * camNow.dist,
    sp * camNow.dist,
    camNow.tz + Math.cos(camNow.yaw) * cp * camNow.dist,
  );
  cam.lookAt(camNow.tx, 0, camNow.tz);
  cam.updateMatrixWorld();
  projMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

  for (const m of planetMeshes) {
    vSun.copy(m.position).negate().normalize();
    vEye.copy(cam.position).sub(m.position).normalize();
    m.userData.u.uSun.value.copy(vSun).addScaledVector(vEye, 0.72).normalize();
  }

  if (fieldGridMat) {
    fieldGridMat.opacity = mix(0.05, 0.14, smooth(2600, 480, camNow.dist));
  }
  if (terrainMat) {
    terrainMat.opacity = mix(0.05, 0.10, smooth(2500, 480, camNow.dist));
  }

  const yawDiff = Math.abs((((camTarget.yaw - layout.defaultYaw) % TAU) + TAU + Math.PI) % TAU - Math.PI);
  const moved = Math.abs(camTarget.dist - layout.defaultDist) > 40
    || Math.hypot(camTarget.tx - layout.defaultTarget[0], camTarget.tz - layout.defaultTarget[1]) > 25
    || Math.abs(camTarget.pitch - 0.90) > 0.05
    || yawDiff > 0.05;
  $('whole').hidden = !moved;
}

function projectToScreen(x, y, z) {
  vProj.set(x, y, z).applyMatrix4(projMatrix);
  if (vProj.z > 1 || vProj.z < -1) return null;
  return [(vProj.x + 1) * 0.5 * viewW, (1 - vProj.y) * 0.5 * viewH];
}

function worldRadiusPx(x, y, z, worldR) {
  const d = Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z);
  if (d < 1) return 60;
  return (worldR * viewH) / (2 * Math.tan((cam.fov * Math.PI) / 360) * d);
}

function raycastPlane(clientX, clientY) {
  const ndcX = (clientX / viewW) * 2 - 1;
  const ndcY = 1 - (clientY / viewH) * 2;
  const dir = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(cam).sub(cam.position);
  if (Math.abs(dir.y) < 1e-6) return null;
  const t = -cam.position.y / dir.y;
  if (t <= 0) return null;
  return [cam.position.x + dir.x * t, cam.position.z + dir.z * t];
}

// ---- Pooled HTML labels with obstacle avoidance (sun, planets, battles, HUD) & viewport clamping
const labelPool = [];
function updateLabels() {
  const boxes = [];
  // Reserve HUD chrome
  boxes.push([0, 0, 310, 150]);
  boxes.push([viewW - 310, 0, 310, 56]);
  boxes.push([0, viewH - 42, viewW, 42]);
  if (!$('card').hidden) boxes.push([viewW - 344, 54, 344, 320]);

  // Reserve sun disc + inner glare so no label touches the star
  const sunSc = projectToScreen(0, 0, 0);
  if (sunSc) {
    const sr = Math.max(26, worldRadiusPx(0, 0, 0, 52));
    boxes.push([sunSc[0] - sr, sunSc[1] - sr, sr * 2, sr * 2]);
  }

  // Reserve planet spheres so body/station labels never cross bright planetary bands
  const bodyScreen = [];
  for (const B of layout.bodyList) {
    const sc = projectToScreen(B.sx, 0, B.sz);
    if (!sc) continue;
    const pr = Math.max(12, worldRadiusPx(B.sx, 0, B.sz, (B.pRad || 10) * 1.12));
    boxes.push([sc[0] - pr, sc[1] - pr, pr * 2, pr * 2]);
    bodyScreen.push({ B, sc, pr });
  }

  // Reserve active battle areas so station labels never cover ships or weapon fire
  const battlePlaces = new Set();
  for (const rb of renderedBattles) {
    if (rb.b.place) battlePlaces.add(rb.b.place);
    const sc = projectToScreen(rb.x, 2, rb.z);
    if (!sc) continue;
    const br = Math.max(24, worldRadiusPx(rb.x, 2, rb.z, rb.r * 1.15));
    boxes.push([sc[0] - br, sc[1] - br, br * 2, br * 2]);
  }

  // Reserve selected ship + white ring so no label ever overlaps the inspected ship
  if (selected?.kind === 'ship') {
    const sel = renderedShips.find((r) => r.s.id === selected.id);
    if (sel) {
      const sc = projectToScreen(sel.x, sel.y, sel.z);
      if (sc) {
        const sr = Math.max(24, worldRadiusPx(sel.x, sel.y, sel.z, Math.max(sel.len * 0.95, 10)));
        boxes.push([sc[0] - sr, sc[1] - sr, sr * 2, sr * 2]);
      }
    }
  }

  let used = 0;
  const putLabel = (text, sx, sy, cls, col, tryOffsets) => {
    const w = text.length * (cls === 'fight' ? 8.0 : 7.4) + 12;
    const h = 18;
    if (sx < 14 || sx > viewW - 14 || sy < 14 || sy > viewH - 52) return false;
    const cx = clamp(sx - w / 2, 10, viewW - w - 10);
    let placedY = null;
    for (const dy of tryOffsets) {
      const cy = sy + dy - h / 2;
      if (cy < 10 || cy > viewH - h - 46) continue;
      const hit = boxes.some((b) => cx < b[0] + b[2] && cx + w > b[0] && cy < b[1] + b[3] && cy + h > b[1]);
      if (!hit) { placedY = cy; break; }
    }
    if (placedY == null) return false;
    boxes.push([cx - 3, placedY - 2, w + 6, h + 4]);
    let el = labelPool[used];
    if (!el) {
      el = document.createElement('p');
      labelsEl.appendChild(el);
      labelPool.push(el);
    }
    used++;
    if (el._cls !== cls) el.className = el._cls = cls;
    if (el._txt !== text) el.textContent = el._txt = text;
    if (el._col !== col) el.style.color = el._col = col;
    const tf = `translate3d(${Math.round(cx)}px,${Math.round(placedY)}px,0)`;
    if (el._tf !== tf) el.style.transform = el._tf = tf;
    if (el._hide) { el._hide = false; el.style.display = ''; }
    return true;
  };

  // 1. On-screen live battles anchored directly above the red battle ring
  for (const rb of renderedBattles) {
    const sc = projectToScreen(rb.x, 3, rb.z);
    if (!sc || sc[0] < 30 || sc[0] > viewW - 30 || sc[1] < 30 || sc[1] > viewH - 64) continue;
    const br = Math.max(22, worldRadiusPx(rb.x, 2, rb.z, rb.r * 1.02));
    const pName = rb.b.place && placesNow[rb.b.place]?.name;
    const score = `${facName(rb.b.factions[0])} ${rb.b.sides[0]} vs ${facName(rb.b.factions[1])} ${rb.b.sides[1]}`;
    const txt = pName ? `${pName} · ${score}` : score;
    putLabel(txt, sc[0], sc[1], 'fight', '#ff8d7d', [-(br + 10), br + 12, -(br + 28), br + 30]);
  }

  const overviewMode = camNow.dist > 1450;

  // 2. Body names prioritized cleanly below planet limb (close up) or outer field rim (overview)
  for (const { B, sc, pr } of bodyScreen) {
    if (sc[0] < 24 || sc[0] > viewW - 24 || sc[1] < 24 || sc[1] > viewH - 56) continue;
    if (overviewMode) {
      const dr = Math.max(pr + 14, worldRadiusPx(B.sx, 0, B.sz, B.rDisc * 0.78));
      putLabel(B.raw.name, sc[0], sc[1], 'body', '#b2c2cc', [dr + 10, -(dr + 10), pr + 14, -(pr + 14)]);
    } else {
      putLabel(B.raw.name, sc[0], sc[1], 'body', '#b2c2cc', [pr + 16, -(pr + 16), pr + 34, -(pr + 34)]);
    }
  }

  // 3. Station labels: at close zoom reserve station icon boxes so names never touch icons; at overview show major stations cleanly
  const rank = (k) => (k === 'capital' ? 0 : k === 'port' ? 1 : k === 'gate' ? 2 : k === 'station' ? 3 : 4);
  const placeList = Object.entries(placesNow).sort((a, b) => rank(a[1].kind) - rank(b[1].kind));
  if (!overviewMode) {
    for (const [id] of placeList) {
      const v = placeIndex.get(id);
      if (!v) continue;
      const sc = projectToScreen(v.x, 1, v.z);
      if (!sc || sc[0] < 10 || sc[0] > viewW - 10 || sc[1] < 10 || sc[1] > viewH - 48) continue;
      const ir = Math.max(10, worldRadiusPx(v.x, 1, v.z, (v.u || layout.U) * 0.78));
      boxes.push([sc[0] - ir, sc[1] - ir, ir * 2, ir * 2]);
    }
  }
  for (const [id, p] of placeList) {
    if (battlePlaces.has(id) && overviewMode) continue;
    const isMajor = p.kind === 'capital' || p.kind === 'port' || p.kind === 'gate';
    if (overviewMode && !isMajor) continue;
    const v = placeIndex.get(id);
    if (!v) continue;
    const sc = projectToScreen(v.x, 1, v.z);
    if (!sc || sc[0] < 20 || sc[0] > viewW - 20 || sc[1] < 20 || sc[1] > viewH - 54) continue;
    const ir = overviewMode ? 14 : Math.max(14, worldRadiusPx(v.x, 1, v.z, (v.u || layout.U) * 0.92));
    putLabel(p.name, sc[0], sc[1], '', isMajor ? '#eef3f5' : '#cfd8de', [ir + 10, -(ir + 10), ir + 26, -(ir + 26)]);
  }

  for (let i = used; i < labelPool.length; i++) {
    if (!labelPool[i]._hide) {
      labelPool[i]._hide = true;
      labelPool[i].style.display = 'none';
    }
  }
}

// ---- Selection, hover, and inspector card ("what it is, carries, and wants")
let selected = null;
let hovered = null;
let pointer = null;
let lastCardSig = '';
let lastHoverSig = '';
let lastRouteKey = '';

function formatCargo(carries) {
  if (!carries) return 'Unknown (sensors blocked)';
  const items = Object.entries(carries).filter(([, kg]) => kg > 0).sort((a, b) => b[1] - a[1]);
  if (!items.length) return 'Empty hold';
  return items.slice(0, 4).map(([g, kg]) => {
    const label = GOOD_NAME[g] || g;
    if (g === 'nevenite' && kg < 2000) return `${Math.round(kg).toLocaleString('en-US')} kg ${label}`;
    return `${(kg >= 10000 ? Math.round(kg / 1000) : +(kg / 1000).toFixed(1)).toLocaleString('en-US')} t ${label}`;
  }).join(', ');
}

function humanLoc(hexKey, placeId = null) {
  if (placeId && placesNow[placeId]) return placesNow[placeId].name;
  const p = parse(hexKey);
  if (p.b === 'o') return `Open space (${p.q}, ${p.r})`;
  const B = layout.bodies.get(p.f);
  return B ? `${B.raw.name} orbit (${p.q}, ${p.r})` : hexKey;
}

function describeWant(s, meta, battle) {
  if (battle) {
    const pName = battle.place && placesNow[battle.place]?.name;
    return pName ? `In battle at ${pName}` : `In en-route battle (${humanLoc(battle.hex)})`;
  }
  const base = ORDER_TEXT[s.order] || (s.moving ? 'In transit' : 'Holding station');
  if (s.moving && meta?.toName) {
    const eta = meta.due != null ? ` · arrives Day ${meta.due}` : '';
    return `${base} → ${meta.toName}${eta}`;
  }
  if (!s.moving && meta?.atName) return `${base} at ${meta.atName}`;
  return base;
}

function updateRouteLine(shipRec) {
  if (!shipRec || !shipRec.s.moving || (!shipRec.meta?.route && (!shipRec.meta?.from || !shipRec.meta?.to))) {
    if (lastRouteKey) { routeGeo.setDrawRange(0, 0); lastRouteKey = ''; }
    return;
  }
  const key = `${shipRec.s.id}|${shipRec.meta.from}|${shipRec.meta.to}|${shipRec.s.hex}`;
  if (key === lastRouteKey) return;
  lastRouteKey = key;

  const hexes = shipRec.meta.route || routeHexes(layoutWorld, shipRec.meta.from, shipRec.meta.to);
  if (hexes.length < 2) { routeGeo.setDrawRange(0, 0); return; }
  const sys = sysInfo.system;
  let startIdx = hexes.indexOf(shipRec.s.hex);
  if (startIdx < 0) {
    let bestD = Infinity;
    startIdx = 0;
    for (let i = 0; i < hexes.length; i++) {
      if (parse(hexes[i]).y !== sys) break;
      const [hx, hz] = hexCenter3D(hexes[i]);
      const d = Math.hypot(hx - shipRec.x, hz - shipRec.z);
      if (d < bestD) { bestD = d; startIdx = i; }
    }
  }
  let n = 0;
  routePos[0] = shipRec.x; routePos[1] = 1.1; routePos[2] = shipRec.z; n++;
  for (let i = startIdx + 1; i < hexes.length && n < MAX_ROUTE_PTS; i++) {
    const hk = hexes[i];
    if (parse(hk).y !== sys) break;
    const [hx, hz] = hexCenter3D(hk);
    let rx = hx, rz = hz;
    if (parse(hk).b === 'o') {
      let dir = null;
      const prevPx = routePos[(n - 1) * 3], prevPz = routePos[(n - 1) * 3 + 2];
      const nextHk = i + 1 < hexes.length && parse(hexes[i + 1]).y === sys ? hexes[i + 1] : null;
      if (nextHk) {
        const [nx, nz] = hexCenter3D(nextHk);
        if (Math.hypot(nx - prevPx, nz - prevPz) > 1e-3) dir = Math.atan2(nz - prevPz, nx - prevPx);
      } else if (Math.hypot(hx - prevPx, hz - prevPz) > 1e-3) {
        dir = Math.atan2(hz - prevPz, hx - prevPx);
      }
      const [mx, mz] = mapPoint3D(hk, [(hx / SYS_R) * EDGE, 0, (hz / SYS_R) * EDGE], dir);
      rx = mx; rz = mz;
    }
    routePos[n * 3] = rx; routePos[n * 3 + 1] = 1.1; routePos[n * 3 + 2] = rz; n++;
  }
  routeGeo.attributes.position.needsUpdate = true;
  routeGeo.setDrawRange(0, n);
  routeMat.color.set(facCol(shipRec.s.owner));
}

function showAftermathToast(text) {
  const el = $('aftermath');
  if (!el) return;
  clearTimeout(aftermathTimer);
  el.textContent = text;
  el.hidden = !text;
  if (text) {
    aftermathTimer = setTimeout(() => { el.hidden = true; }, 8000);
  }
}

let lastDefaultSideKey = '';

function applyPackNow(pack, { clearMeta = false } = {}) {
  if (!pack?.hours?.length) return false;
  hourQueue.length = 0;
  ingestPack(pack);
  clockH = 0;
  baseAbsH = hourQueue[0].day * HOURS + hourQueue[0].hour;
  lastAppliedAbsH = -1;
  if (clearMeta) shipMeta.clear();
  applyHourSideEffects(hourQueue[0]);
  return true;
}

async function resyncFromWorker(battleId) {
  packEpoch++;
  try {
    const restored = await callWorker({ cmd: 'cancel', battleId });
    if (restored?.ok && restored.pack?.hours?.length) {
      applyPackNow(restored.pack);
      if (restored.places) {
        placesNow = restored.places;
        if (layoutWorld) layoutWorld.places = placesNow;
        syncPlaceColors(placesNow);
      }
    }
  } catch (err) {
    console.error('worker resync failed:', err);
  }
}

function renderBattleActions(b, defaultSide = null, defaultKey = '') {
  const box = $('card-actions');
  if (!box) return;
  if (!b) { box.hidden = true; box.replaceChildren(); lastDefaultSideKey = ''; return; }
  if (defaultKey && defaultKey !== lastDefaultSideKey) {
    lastDefaultSideKey = defaultKey;
    if (defaultSide === 0 || defaultSide === 1) chosenSide = defaultSide;
  } else if (defaultSide === 0 || defaultSide === 1) {
    if (!defaultKey) chosenSide = defaultSide;
  }
  const f0 = facName(b.factions[0]);
  const f1 = facName(b.factions[1]);
  const sidesRow = document.createElement('div');
  sidesRow.className = 'sides';
  const b0 = document.createElement('button');
  b0.type = 'button';
  b0.className = 'side-btn';
  b0.textContent = `Join ${f0}`;
  b0.setAttribute('aria-pressed', String(chosenSide === 0));
  b0.onclick = () => { chosenSide = 0; lastCardSig = ''; renderBattleActions(b, 0); };
  const b1 = document.createElement('button');
  b1.type = 'button';
  b1.className = 'side-btn';
  b1.textContent = `Join ${f1}`;
  b1.setAttribute('aria-pressed', String(chosenSide === 1));
  b1.onclick = () => { chosenSide = 1; lastCardSig = ''; renderBattleActions(b, 1); };
  sidesRow.append(b0, b1);

  const flyBtn = document.createElement('button');
  flyBtn.type = 'button';
  flyBtn.id = 'fly-battle-btn';
  flyBtn.className = 'fly-btn';
  flyBtn.textContent = `Fly in this battle (${chosenSide === 0 ? f0 : f1})`;
  flyBtn.disabled = !!activeBattle;
  flyBtn.onclick = () => void joinSelectedBattle(b.id, chosenSide);

  box.replaceChildren(sidesRow, flyBtn);
  box.hidden = false;
}

function summarizeBattleOutcome(snap, res, applied) {
  const nameOf = {};
  for (const side of snap.sides || []) {
    for (const s of side || []) nameOf[s.id] = s.name || s.id;
  }
  const lostIds = applied?.lost || [];
  const takenIds = applied?.taken || [];
  const parts = [];
  if (lostIds.length === 1) parts.push(`${nameOf[lostIds[0]] || '1 ship'} destroyed`);
  else if (lostIds.length > 1) parts.push(`${lostIds.length} lost`);
  if (takenIds.length === 1) parts.push(`${nameOf[takenIds[0]] || '1 ship'} captured`);
  else if (takenIds.length > 1) parts.push(`${takenIds.length} captured`);
  if (res.playerLost) parts.push('Your ship lost');
  return parts.length ? parts.join(', ') : 'No losses';
}

async function joinSelectedBattle(battleId, side = chosenSide, { skipBrief = false } = {}) {
  if (activeBattle) return false;
  const idx = Math.floor(clockH);
  const cur = hourQueue[idx];
  if (!cur) return false;

  const wasRunning = running;
  setPaused(true);
  packEpoch++;
  activeBattle = { battleId, side, opening: true };
  lastCardSig = '';
  const overlay = $('battle-overlay');
  overlay.hidden = false;
  $('hover-tip').hidden = true;
  let joinedOk = false;

  try {
    const [joined, { buildWarFight }, { openLockPlay }] = await Promise.all([
      callWorker({ cmd: 'join', battleId, day: cur.day, hour: cur.hour }),
      import('./war-play.js'),
      import('./lock-play.js'),
    ]);

    if (!joined?.ok || !joined.fight) {
      await resyncFromWorker(battleId);
      activeBattle = null;
      overlay.hidden = true;
      showAftermathToast(joined?.why || 'That battle has already ended.');
      if (wasRunning) setPaused(false);
      prefetchDays();
      return false;
    }
    joinedOk = true;

    const snap = joined.fight;
    const player = joined.player || null;
    const placeTitle = snap.field?.placeName ? `Battle at ${snap.field.placeName}` : 'En-Route Battle';
    const inJoined = !!(player && (snap.sides[side] || []).some((s) => s.id === player.id));
    const c0 = `${snap.sides[0].length}${player && side === 0 && !inJoined ? ' + you' : ''}`;
    const c1 = `${snap.sides[1].length}${player && side === 1 && !inJoined ? ' + you' : ''}`;
    const sub = `${facName(snap.factions[0])} (${c0}) vs ${facName(snap.factions[1])} (${c1}) · Day ${joined.day}, ${String(joined.hour).padStart(2, '0')}:00`;
    const battlePos = mapPoint3D(snap.hex, snap.field?.point || [0, 0, 0]);

    const handle = openLockPlay(overlay, {
      title: placeTitle,
      subtitle: sub,
      leaveLabel: 'Leave fight (resolve rest)',
      returnLabel: 'Return to map',
      skipBrief,
      buildConfig: (kit) => buildWarFight(snap, { side, player, load: kit }),
      onCancel: async () => {
        try {
          await resyncFromWorker(battleId);
        } finally {
          activeBattle = null;
          overlay.hidden = true;
          lastCardSig = '';
          if (wasRunning) setPaused(false);
          prefetchDays();
        }
      },
      onDone: async (res, meta) => {
        try {
          packEpoch++;
          const resolved = await callWorker({
            cmd: 'resolve',
            battleId,
            res,
            playerWear: res.playerWear,
            playerLost: !!res.playerLost,
            battleShipIds: meta.allBattleIds,
          });
          if (resolved?.ok && resolved.pack?.hours?.length) {
            applyPackNow(resolved.pack, { clearMeta: true });
            if (resolved.places) {
              placesNow = resolved.places;
              if (layoutWorld) layoutWorld.places = placesNow;
              syncPlaceColors(placesNow);
            }
            // Spawn visible bursts on the battle hex for every destroyed ship
            for (const deadId of resolved.applied?.lost || []) {
              const info = resolved.shipsAfter?.[deadId];
              const prev = smoothShip.get(deadId);
              const bx = prev ? prev.x : battlePos[0];
              const bz = prev ? prev.z : battlePos[1];
              if (burstList.length >= MAX_BURSTS) burstList.shift();
              burstList.push({ id: deadId, x: bx, z: bz, col: facCol(info?.own), age: 0, dur: 0.95 });
            }
            lastAftermath = {
              battleId,
              day: joined.day,
              hour: joined.hour,
              side,
              res,
              applied: resolved.applied,
              shipsAfter: resolved.shipsAfter,
              player: resolved.player,
              balance: resolved.balance,
            };
            const winFac = resolved.applied?.won != null ? facName(snap.factions[resolved.applied.won]) : 'Draw';
            const tag = res.partial ? 'Settled after exit' : `${winFac} won`;
            const detail = summarizeBattleOutcome(snap, res, resolved.applied);
            showAftermathToast(`${placeTitle}: ${tag}. ${detail}.`);
          } else {
            await resyncFromWorker(battleId);
            showAftermathToast(resolved?.why || 'Could not record battle result.');
          }
        } catch (err) {
          console.error('battle resolve failed:', err);
          await resyncFromWorker(battleId);
          showAftermathToast(`Could not record battle result: ${err?.message || err}`);
        } finally {
          selected = null;
          lastCardSig = '';
          $('card').hidden = true;
          activeBattle = null;
          overlay.hidden = true;
          if (wasRunning) setPaused(false);
          prefetchDays();
        }
      },
    });
    activeBattle = { battleId, side, handle };
    return true;
  } catch (err) {
    console.error('join battle failed:', err);
    if (joinedOk || activeBattle) await resyncFromWorker(battleId);
    activeBattle = null;
    overlay.hidden = true;
    showAftermathToast(`Could not enter battle: ${err?.message || err}`);
    if (wasRunning) setPaused(false);
    prefetchDays();
    return false;
  }
}

function renderInspector(curTraffic) {
  const card = $('card');
  const tip = $('hover-tip');

  let selShip = null;
  if (selected?.kind === 'ship') {
    selShip = renderedShips.find((r) => r.s.id === selected.id) || null;
    if (!selShip) selected = null;
  }
  updateRouteLine(selShip);

  if (!selected) {
    if (!card.hidden) { card.hidden = true; lastCardSig = ''; renderBattleActions(null); }
  } else if (selected.kind === 'ship' && selShip) {
    const { s, meta, inBattle } = selShip;
    const rows = [
      ['Role', meta?.sort || (s.order === 'food' || s.order === 'trade' ? 'Freighter' : 'Warship')],
      ['Wants', describeWant(s, meta, inBattle), !!inBattle],
      ['Carries', formatCargo(s.carries)],
      ['Where', humanLoc(s.hex, !s.moving ? meta?.at : null)],
    ];
    if (s.fleet) {
      const fleetCount = curTraffic.ships.filter((q) => q.fleet === s.fleet).length;
      rows.push(['Group', `${fleetCount} ship${fleetCount === 1 ? '' : 's'} in formation`]);
    }
    const title = meta?.name || s.id;
    const sub = `${facName(s.owner)} · ${meta?.job === 'freighter' ? 'Freighter' : meta?.job === 'salvage' ? 'Salvage ship' : 'Warship'}`;
    const sig = `${title}|${sub}|${inBattle?.id || ''}|${chosenSide}|${rows.map((r) => r.join(':')).join('|')}`;
    if (sig !== lastCardSig) {
      lastCardSig = sig;
      $('card-title').textContent = title;
      $('card-sub').textContent = sub;
      $('card-sub').style.color = facCol(s.owner);
      $('card-body').replaceChildren(...rows.map(([k, v, warn]) => {
        const row = document.createElement('div'); row.className = 'row';
        const ke = document.createElement('span'); ke.className = 'k'; ke.textContent = k;
        const ve = document.createElement('span'); ve.className = warn ? 'v warn' : 'v'; ve.textContent = v;
        row.append(ke, ve);
        return row;
      }));
      const shipSide = inBattle ? (inBattle.shipIds?.[1]?.includes(s.id) ? 1 : 0) : null;
      renderBattleActions(inBattle, shipSide, inBattle ? `S:${s.id}:${inBattle.id}` : '');
      card.hidden = false;
    }
    pushDynRing(selShip.x, 4.6, selShip.z, Math.max(selShip.len * 0.78, 7), '#ffffff', 1.0);
  } else if (selected.kind === 'place') {
    const p = placesNow[selected.id], v = placeIndex.get(selected.id);
    if (!p || !v) {
      selected = null; card.hidden = true; renderBattleActions(null);
    } else {
      const docked = curTraffic.ships.filter((q) => !q.moving && q.hex === p.hex);
      const wars = docked.filter((q) => shipMeta.get(q.id)?.job === 'warship').length;
      const bHere = curTraffic.battles.find((b) => b.place === selected.id || b.hex === p.hex);
      const kindWord = { capital: 'Capital', port: 'Free port', station: 'Station', field: 'Mining field', gate: 'Demiurge gate' }[p.kind] || p.kind;
      const rows = [
        ['Type', p.leads ? `${kindWord} → ${p.leads}` : kindWord],
        ['Where', humanLoc(p.hex)],
        ['Docked', docked.length ? `${wars} warship${wars === 1 ? '' : 's'}, ${docked.length - wars} other` : 'No docked ships'],
      ];
      if (p.foodDays != null) rows.push(['Food', `${p.foodDays.toFixed(1)}d${p.hungry ? ` · relief ~${p.spotMult}×` : ''}${p.selfGrow ? ' · grows 50%' : ''}`, !!p.hungry]);
      if (p.refugees > 0) rows.push(['Refugees', `${Math.round(p.refugees).toLocaleString('en-US')} crowding docks`, true]);
      if (p.blow > .02) rows.push(['Strain', `Recent blows (${Math.round(p.blow * 100)}%)`, true]);
      if (p.xenoHere) rows.push(['Contact', 'Unknown contact present', true]);
      else if (p.xenoSignAge != null) rows.push(['Sign', `Quiet anomaly (${p.xenoSignAge < 1 ? 'today' : `${p.xenoSignAge}d ago`})`, true]);
      if (bHere) rows.push(['Battle', `${facName(bHere.factions[0])} (${bHere.sides[0]}) vs ${facName(bHere.factions[1])} (${bHere.sides[1]})`, true]);
      const sig = `P|${p.name}|${p.own}|${bHere?.id || ''}|${chosenSide}|${rows.map((r) => r.join(':')).join('|')}`;
      if (sig !== lastCardSig) {
        lastCardSig = sig;
        $('card-title').textContent = p.name;
        $('card-sub').textContent = p.own ? facName(p.own) : 'Unclaimed';
        $('card-sub').style.color = facCol(p.own);
        $('card-body').replaceChildren(...rows.map(([k, vTxt, warn]) => {
          const row = document.createElement('div'); row.className = 'row';
          const ke = document.createElement('span'); ke.className = 'k'; ke.textContent = k;
          const ve = document.createElement('span'); ve.className = warn ? 'v warn' : 'v'; ve.textContent = vTxt;
          row.append(ke, ve);
          return row;
        }));
        renderBattleActions(bHere || null);
        card.hidden = false;
      }
      pushDynRing(v.x, 1.4, v.z, (v.u || layout.U) * 1.15, '#ffffff', 1.0);
    }
  } else if (selected.kind === 'battle') {
    const rb = renderedBattles.find((q) => q.b.id === selected.id);
    if (!rb) {
      selected = null; card.hidden = true; renderBattleActions(null);
    } else {
      const b = rb.b;
      const nowAbs = curTraffic.day * HOURS + curTraffic.hour;
      const leftH = Math.max(1, (b.endH ?? nowAbs + 1) - nowAbs);
      const fav = b.sides[0] === b.sides[1]
        ? 'Evenly matched'
        : `${facName(b.sides[0] > b.sides[1] ? b.factions[0] : b.factions[1])} outnumbers ${facName(b.sides[0] > b.sides[1] ? b.factions[1] : b.factions[0])}`;
      const pOwn = b.place && placesNow[b.place]?.own;
      const roleTxt = b.enRoute
        ? 'En-route interception'
        : pOwn && b.factions.includes(pOwn)
          ? `${facName(b.factions.find((f) => f !== pOwn))} attacking ${facName(pOwn)} station`
          : 'Station assault';
      const rows = [
        ['Action', roleTxt],
        ['Odds', fav],
        ['Duration', `~${leftH} hour${leftH === 1 ? '' : 's'} remaining`],
      ];
      const sig = `B|${b.id}|${chosenSide}|${rows.map((r) => r.join(':')).join('|')}`;
      if (sig !== lastCardSig) {
        lastCardSig = sig;
        $('card-title').textContent = b.place && placesNow[b.place]?.name ? `Battle at ${placesNow[b.place].name}` : 'En-Route Battle';
        $('card-sub').textContent = `${facName(b.factions[0])} ${b.sides[0]} vs ${facName(b.factions[1])} ${b.sides[1]}`;
        $('card-sub').style.color = '#ff8d7d';
        $('card-body').replaceChildren(...rows.map(([k, vTxt]) => {
          const row = document.createElement('div'); row.className = 'row';
          const ke = document.createElement('span'); ke.className = 'k'; ke.textContent = k;
          const ve = document.createElement('span'); ve.className = 'v'; ve.textContent = vTxt;
          row.append(ke, ve);
          return row;
        }));
        renderBattleActions(b);
        card.hidden = false;
      }
      pushDynRing(rb.x, 1.8, rb.z, rb.r * 1.06, '#ffffff', 0.85);
    }
  }

  if (!hovered || (selected && selected.kind === hovered.kind && selected.id === hovered.id)) {
    if (!tip.hidden) { tip.hidden = true; lastHoverSig = ''; }
    return;
  }
  let hTitle = '', hSub = '', hx = 0, hz = 0, hr = 10, screenPos = null;
  if (hovered.kind === 'ship') {
    const r = renderedShips.find((q) => q.s.id === hovered.id);
    if (r) {
      hTitle = r.meta?.name || r.s.id;
      hSub = `${facName(r.s.owner)} · ${describeWant(r.s, r.meta, r.inBattle)}`;
      hx = r.x; hz = r.z; hr = Math.max(r.len * 0.85, 8);
      screenPos = projectToScreen(r.x, 2, r.z);
    }
  } else if (hovered.kind === 'place') {
    const p = placesNow[hovered.id], v = placeIndex.get(hovered.id);
    if (p && v) {
      hTitle = p.name; hSub = p.own ? facName(p.own) : 'Unclaimed';
      hx = v.x; hz = v.z; hr = layout.U * 1.05;
      screenPos = projectToScreen(v.x, 1, v.z);
    }
  } else if (hovered.kind === 'battle') {
    const rb = renderedBattles.find((q) => q.b.id === hovered.id);
    if (rb) {
      hTitle = 'Standing Battle';
      hSub = `${facName(rb.b.factions[0])} ${rb.b.sides[0]} vs ${facName(rb.b.factions[1])} ${rb.b.sides[1]}`;
      hx = rb.x; hz = rb.z; hr = rb.r * 1.08;
      screenPos = projectToScreen(rb.x, 2, rb.z);
    }
  }
  if (!screenPos) { tip.hidden = true; lastHoverSig = ''; return; }
  pushDynRing(hx, 2.0, hz, hr, '#ffffff', 0.5);
  const hSig = `${hTitle}|${hSub}`;
  if (hSig !== lastHoverSig) {
    lastHoverSig = hSig;
    const bEl = document.createElement('b'); bEl.textContent = hTitle;
    const sEl = document.createElement('span'); sEl.textContent = hSub;
    tip.replaceChildren(bEl, sEl);
    tip.hidden = false;
  }
  const tw = tip.offsetWidth || 180, th = tip.offsetHeight || 46;
  tip.style.transform = `translate3d(${Math.round(clamp(screenPos[0] + 18, 10, viewW - tw - 10))}px,${Math.round(clamp(screenPos[1] + 14, 10, viewH - th - 48))}px,0)`;
}

function pickAt(clientX, clientY) {
  let best = null, bestD = 20;
  for (const r of renderedShips) {
    const sc = projectToScreen(r.x, r.y, r.z);
    if (!sc) continue;
    const d = Math.hypot(sc[0] - clientX, sc[1] - clientY);
    if (d < bestD) { bestD = d; best = { kind: 'ship', id: r.s.id }; }
  }
  if (best) return best;
  for (const rb of renderedBattles) {
    const sc = projectToScreen(rb.x, 1, rb.z);
    if (!sc) continue;
    const d = Math.hypot(sc[0] - clientX, sc[1] - clientY);
    if (d < 26) return { kind: 'battle', id: rb.b.id };
  }
  for (const [id, v] of placeIndex) {
    const sc = projectToScreen(v.x, 1, v.z);
    if (!sc) continue;
    const d = Math.hypot(sc[0] - clientX, sc[1] - clientY);
    if (d < 18) return { kind: 'place', id };
  }
  return null;
}

// ---- Legend
let lastLegendSig = '';
function updateLegend(curTraffic = null) {
  const present = new Set();
  for (const p of Object.values(placesNow)) if (p.own && WHO[p.own] && p.own !== 'free') present.add(p.own);
  if (curTraffic) for (const s of curTraffic.ships) if (WHO[s.owner] && s.owner !== 'free') present.add(s.owner);
  const order = Object.keys(WHO);
  const sorted = [...present].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const sig = sorted.join(',');
  if (sig === lastLegendSig) return;
  lastLegendSig = sig;
  const kids = sorted.map((f) => {
    const sp = document.createElement('span');
    sp.textContent = facName(f);
    sp.style.color = facCol(f);
    return sp;
  });
  const say = document.createElement('span');
  say.className = 'say';
  say.textContent = 'Solid: warship · Outline: freighter · Drag pan · Right-drag orbit · Wheel zoom';
  kids.push(say);
  $('who').replaceChildren(...kids);
}

// ---- Per-frame dynamic update (fxDt & fxTime freeze while paused)
function updateDynamic(dt, fxDt, fxTime) {
  const idx = Math.floor(clockH);
  const cur = hourQueue[idx];
  const nxt = hourQueue[idx + 1] || cur;
  const u = clamp(clockH - idx, 0, 1);
  if (!cur) return null;

  applyHourSideEffects(cur);
  const tr = cur.traffic;
  updateLegend(tr);
  const nextShips = new Map();
  if (nxt && nxt !== cur) for (const s of nxt.traffic.ships) nextShips.set(s.id, s);

  for (const b of shipBuckets.values()) b.count = 0;
  let plumeCount = 0;
  dynRingVertCount = 0;
  renderedShips = [];
  renderedBattles = [];

  const shipScaleFactor = Math.pow(camNow.dist / 2400, 0.68);
  const battleSlot = new Map();
  const battleCenters = [];

  tr.battles.forEach((b, bi) => {
    const [bx, bz] = mapPoint3D(b.hex, b.point);
    const bu = bodyU(b.hex);
    const maxSide = Math.max(b.sides[0] || 1, b.sides[1] || 1);
    const rowsCap = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(maxSide))));
    const maxCols = Math.max(1, Math.ceil(maxSide / rowsCap));
    const unitGap = Math.max(bu * 1.65, 14 * shipScaleFactor);
    const colGap = unitGap * 1.48;
    const gapX = Math.max(bu * 2.5, 20 * shipScaleFactor);
    const r = Math.max(gapX + (maxCols - 0.5) * colGap + bu * 1.4, 28 * shipScaleFactor);
    battleCenters.push({ b, x: bx, z: bz, r, bu, sidePos: [[], []] });
    renderedBattles.push({ b, x: bx, z: bz, r });
    if (b.shipIds) {
      b.shipIds.forEach((list, side) => {
        const rows = Math.min(4, Math.max(1, Math.ceil(list.length / Math.max(1, Math.ceil(list.length / 4)))));
        list.forEach((shipId, i) => {
          const colIdx = Math.floor(i / rows);
          const inCol = Math.min(rows, list.length - colIdx * rows);
          const dir = side === 0 ? -1 : 1;
          const ox = dir * (gapX * 0.72 + colIdx * colGap);
          const oz = ((i % rows) - (inCol - 1) / 2) * (unitGap * 1.02) + (colIdx % 2 ? unitGap * 0.28 : 0);
          battleSlot.set(shipId, { b, bi, side, bx, bz, ox, oz, i, bu });
        });
      });
    }
  });

  const liveDockedByPlace = new Map();
  for (const s of tr.ships) {
    if (s.moving || battleSlot.has(s.id)) continue;
    const m = shipMeta.get(s.id);
    const pid = m?.at || s.hex;
    let set = liveDockedByPlace.get(pid);
    if (!set) liveDockedByPlace.set(pid, set = new Set());
    set.add(s.id);
  }
  for (const [pid, list] of berths) {
    const active = liveDockedByPlace.get(pid);
    for (let i = 0; i < list.length; i++) if (list[i] && (!active || !active.has(list[i]))) list[i] = null;
  }

  const liveIds = new Set();
  const absClock = baseAbsH + clockH;
  const overviewMode = camNow.dist > 1450;

  for (const s of tr.ships) {
    liveIds.add(s.id);
    const m = shipMeta.get(s.id);
    const job = m?.job || ((s.order === 'food' || s.order === 'trade' || s.order === 'refugee') ? 'freighter' : 'warship');
    const isOutline = job !== 'warship';
    const bInfo = battleSlot.get(s.id) || null;
    const isSel = selected?.kind === 'ship' && selected.id === s.id;
    const bu = bodyU(s.hex);

    let tx, tz, heading, len, yPos = 2.8, targetAlpha = 0.97;
    if (bInfo) {
      const sway = Math.sin(fxTime * 2.2 + bInfo.i * 1.7 + bInfo.side) * (0.9 * shipScaleFactor);
      tx = bInfo.bx + bInfo.ox + sway * 0.4;
      tz = bInfo.bz + bInfo.oz + sway;
      heading = bInfo.side === 0 ? 0 : Math.PI;
      len = Math.max(bInfo.bu * 1.45, Math.min(LONG[clamp(s.class, 0, 3)] * shipScaleFactor * 0.92, bInfo.bu * (1.45 + clamp(s.class, 0, 3) * 0.28)));
      yPos = 3.8;
    } else if (s.moving) {
      const sn = nextShips.get(s.id);
      const arrivingDir = sn && parse(s.hex).b === 'o' && parse(sn.hex).b !== 'o' ? s.heading + Math.PI : s.heading;
      const [x0, z0] = mapPoint3D(s.hex, s.point, arrivingDir);
      if (sn && sn.moving) {
        const [x1, z1] = mapPoint3D(sn.hex, sn.point, sn.heading);
        const stepD = Math.hypot(x1 - x0, z1 - z0);
        if (stepD < 360) {
          tx = mix(x0, x1, u);
          tz = mix(z0, z1, u);
          heading = stepD > 0.08 ? Math.atan2(z1 - z0, x1 - x0) : s.heading;
        } else {
          tx = x0; tz = z0; heading = s.heading;
        }
      } else {
        tx = x0; tz = z0; heading = s.heading;
      }
      len = Math.max(overviewMode ? 22 : 10, LONG[clamp(s.class, 0, 3)] * shipScaleFactor);
      // Keep every moving ship (body-field or open-space) strictly clear of planet spheres
      const pHex = parse(s.hex);
      const checkBodies = pHex.b !== 'o' ? [layout.bodies.get(pHex.f)].filter(Boolean) : layout.bodyList;
      for (const B of checkBodies) {
        const dx = tx - B.sx, dz = tz - B.sz, d = Math.hypot(dx, dz);
        const minClear = (B.pRad || 8) + len * 0.58;
        if (d < minClear && d > 1e-3) {
          tx = B.sx + (dx / d) * minClear;
          tz = B.sz + (dz / d) * minClear;
        }
      }
      yPos = isSel ? 4.4 : 3.0;

      const isOpen = pHex.b === 'o';
      const [rawX, rawZ] = hexCenter3D(s.hex);
      if (!isOpen || !insideAnyBodyDisc(rawX, rawZ, layout.openW * 0.35)) {
        trailMap.set(s.hex, { x: rawX, z: rawZ, w: isOpen ? layout.openW : bu, col: facCol(s.owner), absH: absClock, isOpen });
      }
    } else {
      const [px, pz] = hexCenter3D(s.hex);
      const pid = m?.at || s.hex;
      const bi = getBerth(pid, s.id);
      const [ox, oz, ang] = berthOffset(bi, bu);
      tx = px + ox; tz = pz + oz;
      heading = ang;
      len = Math.min(LONG[clamp(s.class, 0, 3)] * shipScaleFactor * 0.34, bu * (0.72 + clamp(s.class, 0, 3) * 0.12));
      yPos = isSel ? 4.2 : 2.3;
      targetAlpha = overviewMode ? 0.62 : 0.90;
    }

    let sm = smoothShip.get(s.id);
    if (!sm) {
      sm = { x: tx, z: tz, heading, alpha: dt > 0 ? 0.15 : targetAlpha };
      smoothShip.set(s.id, sm);
    } else {
      const dx = tx - sm.x, dz = tz - sm.z;
      const jump = Math.hypot(dx, dz);
      if (jump > 420) {
        sm.x = tx; sm.z = tz; sm.heading = heading;
        sm.alpha = 0.20;
      } else {
        const damp = 1 - Math.exp(-Math.max(dt, 0.008) * (s.moving ? 16 : 12));
        let stepX = dx * damp, stepZ = dz * damp;
        const stepLen = Math.hypot(stepX, stepZ);
        const maxStep = Math.max(12, 160 * Math.max(dt, 0.016) * Math.max(1, speed * 0.5));
        if (stepLen > maxStep) {
          stepX *= maxStep / stepLen;
          stepZ *= maxStep / stepLen;
        }
        sm.x += stepX;
        sm.z += stepZ;
        sm.heading = turnTo(sm.heading, heading, damp);
        sm.alpha += (targetAlpha - sm.alpha) * Math.min(1, Math.max(dt, 0.016) * 5.0);
      }
    }

    const fillVal = isOutline ? 0.0 : (HULL_FILL[s.owner] ?? 0.44);
    pushShipInstance(s.hull, fillVal, sm.alpha, sm.x, yPos, sm.z, sm.heading, len, facCol(s.owner));
    renderedShips.push({ s, meta: m, x: sm.x, y: yPos, z: sm.z, heading: sm.heading, len, inBattle: bInfo?.b || null });

    if (bInfo) {
      battleCenters[bInfo.bi].sidePos[bInfo.side].push({ x: sm.x, y: yPos, z: sm.z, heading: sm.heading, len, col: facCol(s.owner) });
    }

    if (s.moving && !bInfo && plumeCount < MAX_PLUMES) {
      const back = len * 0.52;
      dummy.position.set(sm.x - Math.cos(sm.heading) * back, yPos - 0.1, sm.z - Math.sin(sm.heading) * back);
      dummy.rotation.set(0, 0, 0);
      const ps = len * 0.48;
      dummy.scale.set(ps, ps, ps);
      dummy.updateMatrix();
      plumeMesh.setMatrixAt(plumeCount, dummy.matrix);
      plumeMesh.setColorAt(plumeCount, tmpColor.set(s.owner === 'xft' ? '#c9a6ff' : '#c6e2ff'));
      plumeCount++;
    }
  }

  for (const id of smoothShip.keys()) if (!liveIds.has(id)) smoothShip.delete(id);

  for (const b of shipBuckets.values()) {
    b.mesh.count = b.count;
    b.mesh.visible = b.count > 0;
    if (b.count > 0) {
      b.mesh.instanceMatrix.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      b.fillAttr.needsUpdate = true;
      b.alphaAttr.needsUpdate = true;
    }
  }

  // Flush passed-hex trails
  let trailN = 0;
  const TRAIL_HOURS = 14;
  for (const [k, v] of trailMap) {
    const age = absClock - v.absH;
    if (age < -0.5 || age >= TRAIL_HOURS) { trailMap.delete(k); continue; }
    if (trailN >= MAX_TRAILS) break;
    const fade = 1 - Math.max(0, age) / TRAIL_HOURS;
    dummy.position.set(v.x, 0.12, v.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(v.w * 0.96, 1, v.w * 0.96);
    dummy.updateMatrix();
    trailMesh.setMatrixAt(trailN, dummy.matrix);
    trailMesh.setColorAt(trailN, tmpColor.set(v.col));
    trailAlphaAttr[trailN] = (v.isOpen ? 0.09 : 0.22) * fade * fade;
    trailN++;
  }
  trailMesh.count = trailN;
  trailMesh.visible = trailN > 0;
  if (trailN > 0) {
    trailMesh.instanceMatrix.needsUpdate = true;
    if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
    unitHexGeo.attributes.aAlpha.needsUpdate = true;
  }

  // Battle rings + travelling weapon pulses + muzzle & impact glow flashes (frozen while paused)
  let beamN = 0;
  for (let i = 0; i < battleCenters.length; i++) {
    const bc = battleCenters[i];
    const pulse = 1 + 0.03 * Math.sin(fxTime * 5 + i);
    const gain = 0.72 + 0.22 * Math.sin(fxTime * 6 + i);
    pushDynRing(bc.x, 0.75, bc.z, bc.r * pulse, '#ff6f61', gain);

    const A = bc.sidePos[0], B = bc.sidePos[1];
    if (A.length && B.length) {
      for (let k = 0; k < 8 && beamN < MAX_BEAMS; k++) {
        const rate = 1.6 + (k % 3) * 0.45;
        const phase = fxTime * rate + hash(`${bc.b.id}/p${k}`) * 10;
        const cycle = Math.floor(phase);
        const frac = phase - cycle;
        const key = `${bc.b.id}/${k}/${cycle}`;
        const fromA = (k % 2 === 0);
        const shooters = fromA ? A : B;
        const targets = fromA ? B : A;
        const s0 = shooters[Math.floor(hash(key + 'a') * shooters.length)];
        const t0 = targets[Math.floor(hash(key + 'b') * targets.length)];
        const bowX = s0.x + Math.cos(s0.heading) * s0.len * 0.50;
        const bowZ = s0.z + Math.sin(s0.heading) * s0.len * 0.50;
        const hitX = t0.x + (hash(key + 'x') - 0.5) * t0.len * 0.35;
        const hitZ = t0.z + (hash(key + 'z') - 0.5) * t0.len * 0.35;

        const tHead = Math.min(1, frac * 1.35);
        const tTail = Math.max(0, tHead - 0.34);
        if (tHead > tTail && frac < 0.88) {
          const off = beamN * 6;
          beamPos[off] = mix(bowX, hitX, tTail);
          beamPos[off + 1] = s0.y + 0.3;
          beamPos[off + 2] = mix(bowZ, hitZ, tTail);
          beamPos[off + 3] = mix(bowX, hitX, tHead);
          beamPos[off + 4] = t0.y + 0.3;
          beamPos[off + 5] = mix(bowZ, hitZ, tHead);
          tmpColor.set(s0.col);
          beamCol[off] = tmpColor.r * 0.55; beamCol[off + 1] = tmpColor.g * 0.55; beamCol[off + 2] = tmpColor.b * 0.55;
          beamCol[off + 3] = mix(tmpColor.r, 1, 0.7); beamCol[off + 4] = mix(tmpColor.g, 1, 0.7); beamCol[off + 5] = mix(tmpColor.b, 1, 0.7);
          beamN++;
        }

        if (frac < 0.25 && plumeCount < MAX_PLUMES) {
          const flash = (1 - frac / 0.25) * s0.len * 0.55;
          dummy.position.set(bowX, s0.y + 0.35, bowZ);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(flash, flash, flash);
          dummy.updateMatrix();
          plumeMesh.setMatrixAt(plumeCount, dummy.matrix);
          plumeMesh.setColorAt(plumeCount, tmpColor.set('#fff3d4'));
          plumeCount++;
        }

        if (frac > 0.65 && plumeCount < MAX_PLUMES) {
          const imp = Math.sin(((frac - 0.65) / 0.35) * Math.PI) * t0.len * 0.85;
          dummy.position.set(hitX, t0.y + 0.4, hitZ);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(imp, imp, imp);
          dummy.updateMatrix();
          plumeMesh.setMatrixAt(plumeCount, dummy.matrix);
          plumeMesh.setColorAt(plumeCount, tmpColor.set('#ffcf94'));
          plumeCount++;
        }
      }
    }
  }
  beamGeo.setDrawRange(0, beamN * 2);
  beamLines.visible = beamN > 0;
  if (beamN > 0) {
    beamGeo.attributes.position.needsUpdate = true;
    beamGeo.attributes.color.needsUpdate = true;
  }

  plumeMesh.count = plumeCount;
  plumeMesh.visible = plumeCount > 0;
  if (plumeCount > 0) {
    plumeMesh.instanceMatrix.needsUpdate = true;
    if (plumeMesh.instanceColor) plumeMesh.instanceColor.needsUpdate = true;
  }

  // Ship death bursts (age only while running)
  let sparkN = 0;
  for (let i = burstList.length - 1; i >= 0; i--) {
    burstList[i].age += fxDt;
    if (burstList[i].age >= burstList[i].dur) burstList.splice(i, 1);
  }
  for (const b of burstList) {
    const t = b.age / b.dur;
    const rad = (5 + 24 * (1 - (1 - t) ** 3)) * shipScaleFactor;
    pushDynRing(b.x, 2.2, b.z, rad, '#ffdca8', (1 - t) ** 1.5);
    tmpColor.set(b.col);
    for (let k = 0; k < SPARKS_PER_BURST; k++) {
      const ang = hash(`${b.id}a${k}`) * TAU;
      const dist = rad * (0.4 + hash(`${b.id}d${k}`) * 1.0);
      const o = sparkN * 3;
      sparkPos[o] = b.x + Math.cos(ang) * dist;
      sparkPos[o + 1] = 2.4 + (1 - t) * 2;
      sparkPos[o + 2] = b.z + Math.sin(ang) * dist;
      const fade = (1 - t) ** 1.3;
      sparkCol[o] = mix(1, tmpColor.r, t) * fade;
      sparkCol[o + 1] = mix(0.85, tmpColor.g, t) * fade;
      sparkCol[o + 2] = mix(0.55, tmpColor.b, t) * fade;
      sparkN++;
    }
  }
  sparkGeo.setDrawRange(0, sparkN);
  sparkPts.visible = sparkN > 0;
  if (sparkN > 0) {
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
  }

  const hh = String(tr.hour).padStart(2, '0');
  const dayTxt = `Day ${tr.day} · ${hh}:00`;
  if ($('day').textContent !== dayTxt) $('day').textContent = dayTxt;
  const shipTxt = `${tr.ships.length} ships`;
  if ($('ship-count').textContent !== shipTxt) $('ship-count').textContent = shipTxt;
  const bBtn = $('battle-btn');
  if (tr.battles.length) {
    const bTxt = tr.battles.length === 1 ? '1 live battle' : `${tr.battles.length} live battles`;
    if (bBtn.textContent !== bTxt) bBtn.textContent = bTxt;
    bBtn.hidden = false;
  } else {
    bBtn.hidden = true;
  }

  return tr;
}

// ---- Controls & interactions (no pointer lock ever)
function focusTarget(x, z, dist = 520, offsetForCard = false) {
  const d = clamp(dist, 190, 3800);
  let tx = x, tz = z;
  if (offsetForCard) {
    // Shift camera center right in screen-right space so focused subject sits left-of-center away from #card
    const shift = d * 0.10;
    tx += Math.cos(camTarget.yaw) * shift;
    tz -= Math.sin(camTarget.yaw) * shift;
  }
  camTarget.tx = tx; camTarget.tz = tz; camTarget.dist = d;
}

function resetView() {
  camTarget.tx = layout.defaultTarget[0];
  camTarget.tz = layout.defaultTarget[1];
  camTarget.yaw = layout.defaultYaw;
  camTarget.pitch = 0.90;
  camTarget.dist = layout.defaultDist;
}

function setSpeed(x) {
  speed = x;
  for (const b of document.querySelectorAll('[data-x]')) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.x) === x));
  }
  if (!running) setPaused(false);
}

function setPaused(p) {
  running = !p;
  $('play').textContent = running ? 'Pause' : 'Play';
}

function bindControls() {
  $('play').onclick = () => setPaused(running);
  for (const b of document.querySelectorAll('[data-x]')) {
    b.onclick = () => setSpeed(Number(b.dataset.x));
    b.setAttribute('aria-pressed', String(Number(b.dataset.x) === speed));
  }
  $('whole').onclick = resetView;
  $('card-close').onclick = () => { selected = null; lastCardSig = ''; $('card').hidden = true; };
  $('battle-btn').onclick = () => {
    if (!renderedBattles.length) return;
    const rb = renderedBattles[0];
    selected = { kind: 'battle', id: rb.b.id };
    focusTarget(rb.x, rb.z, 220, true);
  };

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    const orbit = e.button === 2 || e.button === 1 || e.shiftKey;
    drag = { x: e.clientX, y: e.clientY, far: 0, orbit };
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    pointer = [e.clientX, e.clientY];
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.far += Math.abs(dx) + Math.abs(dy);
    if (drag.far > 4) canvas.classList.add('drag');
    if (drag.orbit) {
      camTarget.yaw -= dx * 0.006;
      camTarget.pitch = clamp(camTarget.pitch + dy * 0.005, 0.36, 1.44);
      drag.x = e.clientX; drag.y = e.clientY;
    } else if (drag.far > 4) {
      const scale = camNow.dist / Math.max(viewH, 600) * 0.85;
      const sy = Math.sin(camNow.yaw), cy = Math.cos(camNow.yaw);
      camTarget.tx = clamp(camTarget.tx - (dx * cy + dy * sy) * scale, -SYS_R * 1.35, SYS_R * 1.35);
      camTarget.tz = clamp(camTarget.tz - (-dx * sy + dy * cy) * scale, -SYS_R * 1.35, SYS_R * 1.35);
      drag.x = e.clientX; drag.y = e.clientY;
    }
  });

  const endDrag = (e) => {
    if (drag && drag.far <= 5 && e.type === 'pointerup' && e.button === 0) {
      const hit = pickAt(e.clientX, e.clientY);
      selected = hit && !(selected && selected.kind === hit.kind && selected.id === hit.id) ? hit : null;
      lastCardSig = '';
    }
    drag = null;
    canvas.classList.remove('drag');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { pointer = null; hovered = null; canvas.classList.remove('on'); });

  canvas.addEventListener('dblclick', (e) => {
    const hit = pickAt(e.clientX, e.clientY);
    if (hit?.kind === 'ship') {
      const r = renderedShips.find((q) => q.s.id === hit.id);
      if (r) { selected = hit; focusTarget(r.x, r.z, 360, true); return; }
    } else if (hit?.kind === 'battle') {
      const rb = renderedBattles.find((q) => q.b.id === hit.id);
      if (rb) { selected = hit; focusTarget(rb.x, rb.z, 220, true); return; }
    } else if (hit?.kind === 'place') {
      const v = placeIndex.get(hit.id);
      if (v) { selected = hit; focusTarget(v.x, v.z, 420, true); return; }
    }
    const pt = raycastPlane(e.clientX, e.clientY);
    if (pt) focusTarget(pt[0], pt[1], camTarget.dist * 0.5);
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.exp(clamp(e.deltaY, -240, 240) * 0.0014);
    const oldDist = camTarget.dist;
    const newDist = clamp(oldDist * factor, 190, 4200);
    const pt = raycastPlane(e.clientX, e.clientY);
    if (pt) {
      const ratio = 1 - newDist / oldDist;
      camTarget.tx = clamp(camTarget.tx + (pt[0] - camTarget.tx) * ratio, -SYS_R * 1.35, SYS_R * 1.35);
      camTarget.tz = clamp(camTarget.tz + (pt[1] - camTarget.tz) * ratio, -SYS_R * 1.35, SYS_R * 1.35);
    }
    camTarget.dist = newDist;
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (activeBattle) return;
    if (e.target.matches('input,select,textarea')) return;
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); document.activeElement?.blur?.(); setPaused(running); }
    else if (e.key === '1') setSpeed(1);
    else if (e.key === '2') setSpeed(2);
    else if (e.key === '3') setSpeed(5);
    else if (e.key === '4') setSpeed(10);
    else if (e.key === 'r' || e.key === 'R') resetView();
    else if (e.key === 'b' || e.key === 'B') $('battle-btn').click();
    else if (e.key === 'Escape') { selected = null; lastCardSig = ''; $('card').hidden = true; renderBattleActions(null); }
  });

  addEventListener('resize', () => {
    viewW = window.innerWidth; viewH = window.innerHeight;
    cam.aspect = viewW / viewH; cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewW, viewH, false);
  });
}

// ---- Main render loop
const cpuSamples = [];
const frameSamples = [];
const rafSamples = [];
let prevT = 0;
let fxTime = 0;

function frame(now) {
  if (activeBattle) {
    prevT = now;
    if (window.war) {
      window.war.inBattle = true;
      window.war.lastAftermath = lastAftermath;
    }
    requestAnimationFrame(frame);
    return;
  }

  const t0 = performance.now();
  const rawDt = prevT ? Math.max(0, (now - prevT) / 1000) : 0;
  const dt = Math.min(0.05, rawDt);
  const simDt = Math.min(0.25, rawDt);
  const fxDt = running ? dt : 0;
  if (running) fxTime += fxDt;
  if (prevT) {
    rafSamples.push(now - prevT);
    if (rafSamples.length > 120) rafSamples.shift();
  }
  prevT = now;

  if (running && hourQueue.length) {
    const prevIdx = Math.floor(clockH);
    clockH += simDt * speed * (HOURS / DAY_SEC);
    const maxIdx = hourQueue.length - 1;
    if (clockH > maxIdx) clockH = maxIdx;
    const curIdx = Math.floor(clockH);
    for (let i = prevIdx + 1; i <= curIdx; i++) applyHourSideEffects(hourQueue[i]);
    while (clockH >= 24 && hourQueue.length > 36) {
      hourQueue.splice(0, 24);
      clockH -= 24;
      baseAbsH += 24;
    }
    prefetchDays();
  }

  updateCamera(dt);
  const tr = updateDynamic(dt, fxDt, fxTime);
  if (pointer && !canvas.classList.contains('drag')) {
    hovered = pickAt(pointer[0], pointer[1]);
    canvas.classList.toggle('on', !!hovered);
  }
  if (tr) renderInspector(tr);

  // Flush merged dynamic rings (battle + burst + selection + hover)
  dynRingGeo.setDrawRange(0, dynRingVertCount);
  dynRingLines.visible = dynRingVertCount > 0;
  if (dynRingVertCount > 0) {
    dynRingGeo.attributes.position.needsUpdate = true;
    dynRingGeo.attributes.color.needsUpdate = true;
  }

  updateLabels();
  const cpuMs = performance.now() - t0;
  cpuSamples.push(cpuMs);
  if (cpuSamples.length > 120) cpuSamples.shift();

  renderer.render(scene, cam);

  const frameMs = performance.now() - t0;
  frameSamples.push(frameMs);
  if (frameSamples.length > 120) frameSamples.shift();

  window.war = {
    day: tr?.day ?? 0,
    hour: tr?.hour ?? 0,
    time: tr ? tr.day + tr.hour / HOURS : 0,
    speed,
    paused: !running,
    inBattle: !!activeBattle,
    lastAftermath,
    traffic: tr,
    ships: renderedShips,
    battles: renderedBattles,
    places: placesNow,
    selected,
    view: { ...camNow },
    stats: {
      cpuAvg: cpuSamples.reduce((a, b) => a + b, 0) / Math.max(1, cpuSamples.length),
      cpuMax: Math.max(0, ...cpuSamples),
      frameAvg: frameSamples.reduce((a, b) => a + b, 0) / Math.max(1, frameSamples.length),
      frameMax: Math.max(0, ...frameSamples),
      rafAvg: rafSamples.reduce((a, b) => a + b, 0) / Math.max(1, rafSamples.length),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      bufferedHours: Math.max(0, hourQueue.length - Math.floor(clockH)),
    },
    screenOf: (x, y, z) => projectToScreen(x, y, z),
    focusBattle: (i = 0) => {
      const rb = renderedBattles[i];
      if (!rb) return false;
      selected = { kind: 'battle', id: rb.b.id };
      lastCardSig = '';
      focusTarget(rb.x, rb.z, 220, true);
      Object.assign(camNow, camTarget);
      if (tr) renderInspector(tr);
      return true;
    },
    focusBody: (f, dist = 560) => {
      const B = layout.bodies.get(f) || layout.bodyList[0];
      if (!B) return false;
      focusTarget(B.sx, B.sz, dist);
      Object.assign(camNow, camTarget);
      return true;
    },
    focusShip: (id, dist = 360) => {
      const r = renderedShips.find((q) => q.s.id === id);
      if (!r) return false;
      selected = { kind: 'ship', id };
      lastCardSig = '';
      focusTarget(r.x, r.z, dist, true);
      Object.assign(camNow, camTarget);
      if (tr) renderInspector(tr);
      return true;
    },
    selectShip: (id) => { selected = id ? { kind: 'ship', id } : null; lastCardSig = ''; if (tr) renderInspector(tr); },
    joinBattle: (battleId, side = 0, opts = {}) => joinSelectedBattle(battleId, side, opts),
    inspectWorld: (ids = []) => callWorker({ cmd: 'inspect', ids, day: tr?.day, hour: tr?.hour }),
    resetView: () => { resetView(); Object.assign(camNow, camTarget); },
    stepSim: (sec) => {
      if (!hourQueue.length) return { day: 0, hour: 0, battles: [], bufferedHours: 0 };
      const prevIdx = Math.floor(clockH);
      clockH = Math.min(hourQueue.length - 1, clockH + sec * speed * (HOURS / DAY_SEC));
      const curIdx = Math.floor(clockH);
      for (let i = prevIdx + 1; i <= curIdx; i++) applyHourSideEffects(hourQueue[i]);
      while (clockH >= 24 && hourQueue.length > 36) {
        hourQueue.splice(0, 24);
        clockH -= 24;
        baseAbsH += 24;
      }
      prefetchDays();
      const curF = hourQueue[Math.floor(clockH)];
      return {
        day: curF?.day ?? 0,
        hour: curF?.hour ?? 0,
        battles: curF?.traffic?.battles || [],
        bufferedHours: Math.max(0, hourQueue.length - Math.floor(clockH)),
      };
    },
    setSpeed,
    setPaused,
  };

  requestAnimationFrame(frame);
}

// ---- Boot
callWorker = await createHost();
const boot = await callWorker({ seed: SEED, skip: SKIP, system: INIT_SYS, all: true });
sysInfo = boot.init;
layout = buildSystemLayout(sysInfo);
layoutWorld = { systems: sysInfo.systems, places: sysInfo.places };
placesNow = sysInfo.places;
const sysRole = sysInfo.coreDepth >= .85 ? 'Core' : sysInfo.rim ? 'Rim' : 'Mid';
$('sys').textContent = `${sysInfo.name} · ${sysRole}`;
const sysPick = $('sys-pick');
if (sysPick && Array.isArray(sysInfo.region) && sysInfo.region.length > 1) {
  sysPick.replaceChildren(...sysInfo.region.map((r) => {
    const opt = document.createElement('option');
    opt.value = r.id;
    const tag = r.coreDepth >= .85 ? 'Core' : r.rim ? `Rim${r.homeOf ? ` · ${facName(r.homeOf)}` : ''}` : 'Mid';
    opt.textContent = `${r.name} (${tag})`;
    opt.selected = r.id === sysInfo.system;
    return opt;
  }));
  sysPick.onchange = () => {
    const next = new URLSearchParams(location.search);
    next.set('system', sysPick.value);
    location.search = next.toString();
  };
  sysPick.hidden = false;
}
renderFoodSummary(sysInfo.food);

buildStaticScene(sysInfo);
ingestPack(boot.pack);
baseAbsH = hourQueue[0].day * HOURS + hourQueue[0].hour;
applyHourSideEffects(hourQueue[0]);
// Pre-warm hull geometries before first rendered frame so Frame 1 has no triangulation spike
for (const s of hourQueue[0].traffic.ships) getHullGeos(s.hull);

resetView();
Object.assign(camNow, camTarget);
updateCamera(0);
updateLegend(hourQueue[0].traffic);
bindControls();

$('keys').hidden = false;
$('meta').hidden = false;
$('say').hidden = true;
prefetchDays();
window.running = true;
requestAnimationFrame(frame);
