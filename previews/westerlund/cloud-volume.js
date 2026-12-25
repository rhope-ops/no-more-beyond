// The noise of the world films and of the stations of No More Beyond: one small volume that tiles, for the graphics card (r, g soft fractal; b plain; a hard ridges).
import { THREE } from './stage.js';
import { rnd } from './noise.js';

let vol; export function volume() { if (vol) return vol; const N = 64, d = new Uint16Array(N * N * N * 4), r = rnd(99), H = THREE.DataUtils.toHalfFloat, F = [0, 1, 2, 3].map(() => new Float32Array(N * N * N));
  const add = (c, per, amp, ridge) => { const L = Float32Array.from({ length: per ** 3 }, r), i0 = new Int32Array(N), i1 = new Int32Array(N), w = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i * per / N, f = x - Math.floor(x); i0[i] = Math.floor(x); i1[i] = (i0[i] + 1) % per; w[i] = f * f * (3 - 2 * f); }
    let o = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const a = i0[x], b = i1[x], u = w[x], p = (q) => L[q + a] + (L[q + b] - L[q + a]) * u, y0 = i0[y] * per, y1 = i1[y] * per, z0 = i0[z] * per * per, z1 = i1[z] * per * per, e = p(z0 + y0) + (p(z0 + y1) - p(z0 + y0)) * w[y], f = p(z1 + y0) + (p(z1 + y1) - p(z1 + y0)) * w[y], v = e + (f - e) * w[z]; F[c][o] += (ridge ? 1 - Math.abs(v * 2 - 1) : v) * amp; } };
  for (const c of [0, 1]) { add(c, 6, .52); add(c, 12, .27); add(c, 24, .14); add(c, 48, .07); } add(2, 16, 1); add(3, 5, .5, 1); add(3, 10, .3, 1); add(3, 20, .2, 1); for (let i = 0; i < F[0].length; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = H(F[c][i]);
  vol = new THREE.Data3DTexture(d, N, N, N); vol.type = THREE.HalfFloatType; vol.format = THREE.RGBAFormat; vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.needsUpdate = true; return vol; }
// f: soft fractal 0..1, about .5 in the middle. rg: ridges
export const NOISE = `uniform highp sampler3D uN;float sq(float x){return x*x;}vec4 T(vec3 p){return texture(uN,p);}
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float fbm(vec3 p){p*=.17;return T(p).r*.62+T(p*3.7+.31).g*.24+T(p*13.1+.7).r*.14;}
float rg(vec3 p){p*=.2;return T(p).a*.65+T(p*3.3+.4).a*.35;}
`;
