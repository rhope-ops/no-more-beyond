// One ship that turns slowly in 3D, for the new game page: small, no three.js. The models: turn-<ship>.js (tools/lives/models.py). A hull of the player's own: lines, with a block for each part
//   const t = new Turn(canvas); await t.show('role1'); t.hull(design); t.tint = [r, g, b] the light of the window; t.side = 1 the window is to the right, -1 to the left; t.hot = 0 to 1; t.angle, t.high in radians; t.fine = share of the points on a slow computer; t.draw(calm)
import { SEATS } from './ship-rules.js'; import { PARTS } from './parts.js';
const FILES = { role1: () => import('./turn-role1.js'), ship1: () => import('./turn-ship1.js'), role3: () => import('./turn-role3.js'), craft2: () => import('./turn-craft2.js') }, kept = {};
async function model(id) {
  const [n, m, s] = (await FILES[id]()).default, z = new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const v = new Uint8Array(n * 16), i = new Uint8Array(m * 4); for (let k = 0; k < 16; k++) for (let j = 0, o = k * n; j < n; j++) v[j * 16 + k] = z[o + j]; for (let k = 0; k < 4; k++) for (let j = 0, o = n * 16 + k * m; j < m; j++) i[j * 4 + k] = z[o + j]; return { v, i: new Uint32Array(i.buffer), lines: 0 };
}
export const ready = (id) => (kept[id] ??= model(id).catch((e) => { delete kept[id]; throw e; }));

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 m; layout(location=2) in vec4 n; layout(location=3) in vec4 c; uniform mat4 V, L; uniform mat3 R; out vec3 P, N, O, C; out vec4 S; out vec3 M;
void main(){ O = p; P = R * p; N = R * n.xyz; C = pow(c.rgb, vec3(2.2)); M = vec3(m, c.a); S = L * vec4(P + N * .006, 1.); S.w = n.w; gl_Position = V * vec4(P, 1.); }`, FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 P, N, O, C; in vec4 S; in vec3 M; uniform vec3 E, T, K; uniform float hot, flat_, side; uniform sampler2DShadow D; out vec4 o;
float h(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec3 q){ vec3 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 lit(vec3 n, vec3 v, vec3 l, vec3 a, float r, float me){ float nl = max(dot(n, l), 0.); vec3 q = normalize(l + v); float nh = max(dot(n, q), 0.), nv = max(dot(n, v), .05), r2 = r * r * r * r, d = nh * nh * (r2 - 1.) + 1., k = r * r * .5 + .04; vec3 f = mix(vec3(.04), a, me); f += (1. - f) * pow(1. - max(dot(q, v), 0.), 5.); return nl * (a * (1. - me) + f * r2 / (4. * d * d * (nv * (1. - k) + k) * (nl * (1. - k) + k))); }
void main(){
  if (flat_ > 0.) { o = vec4(pow(C, vec3(1. / 2.2)) * flat_, flat_); return; }
  vec3 n = normalize(N), v = normalize(E - P); if (dot(n, v) < 0.) n = -n; vec3 g = abs(normalize(cross(dFdx(O), dFdy(O)))), q = O * 26.; vec2 u = g.y > max(g.x, g.z) ? q.xz : g.x > g.z ? q.zy : q.xy; u.x *= .55; vec2 cell = floor(u + vec2(floor(u.y) * .37, 0.)), e = abs(fract(u + vec2(floor(u.y) * .37, 0.)) - .5), w = fwidth(u);
  float plate = h(vec3(cell, 3.)), seam = 1. - .34 * max(smoothstep(.5 - .03 - w.x, .5, e.x), smoothstep(.5 - .03 - w.y, .5, e.y)) * clamp(1.3 - max(w.x, w.y) * 3., 0., 1.), dirt = ns(O * 9.) * .5 + ns(O * vec3(30., 9., 30.)) * .3 + ns(O * 70.) * .2;
  vec3 a = C * (1.5 - .5 * M.y) * (.80 + .30 * plate) * seam * (.66 + .56 * dirt); float r = clamp(M.x * (.75 + .5 * dirt), .24, 1.), me = min(M.y, .6), sky = S.w * 2.; sky = mix(.12, 1., clamp(sky, 0., 1.));
  vec3 s = S.xyz * .5 + .5; float sh = 0.; for (int i = 0; i < 9; i++) sh += texture(D, vec3(s.xy + vec2(i % 3 - 1, i / 3 - 1) * .0011, s.z - .0016)); sh /= 9.;
  vec3 col = lit(n, v, K, a, r, me) * vec3(1., .95, .88) * 2.5 * sh + lit(n, v, normalize(vec3(side * .8, .1, -.7)), a, r, me) * T * 2.6 * sky;
  col += a * mix(vec3(.022, .025, .031), vec3(.085, .10, .125), n.y * .5 + .5) * sky; col += pow(1. - max(dot(n, v), 0.), 4.) * T * .22 * sky; col += C * M.z * 5.5; col *= .74 + .62 * hot;
  col = col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14); o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), 1.);
}`, SHADE = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 L; uniform mat3 R; void main(){ gl_Position = L * vec4(R * p, 1.); }`;
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (e, up = [0, 1, 0]) => { const f = unit(e), x = unit(cross(up, f)), y = cross(f, x); return new Float32Array([x[0], y[0], f[0], 0, x[1], y[1], f[1], 0, x[2], y[2], f[2], 0, -dot(x, e), -dot(y, e), -dot(f, e), 1]); };
const box = (x, y, z, n = .1, f = 6) => new Float32Array([1 / x, 0, 0, 0, 0, 1 / y, 0, 0, 0, 0, -2 / (f - n), 0, z, 0, -(f + n) / (f - n), 1]), lens = (t, a, n = .5, f = 20) => new Float32Array([1 / (t * a), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);

// the player's own hull: the outline in lines, a solid block for each part that is in it
const TONE = { gun: [255, 159, 99], missiles: [255, 159, 99], drive: [150, 140, 120], reactor: [159, 240, 226], folder: [160, 170, 235], bridge: [238, 245, 244] };
function yardHull(d) {
  const pts = [], idx = [], put = (p, n, c, g = 0) => pts.push([p, n, c, g]) - 1, S = [[-1, .07, .10], [-.84, .15, .19], [.72, .15, .19], [1, .06, .075]], ring = ([x, y, z]) => [[y, z * .62], [y * .5, z], [-y * .5, z], [-y, z * .62], [-y, -z * .62], [-y * .5, -z], [y * .5, -z], [y, -z * .62]].map(([a, b]) => [x, a, b]);
  for (const { id, x, t } of d.parts.map(([id, x, t = 0]) => ({ id, x, t }))) { const D = SEATS[id], w = 2 / d.n, a = -1 + x * w + .012, b = -1 + (x + D.len) * w - .012, k = D.seat === 'side' ? [.045, .035, [.115, .06, -.06, -.115][t % 4]] : D.seat === 'core' ? [.05, .045, 0] : [.105, .135, 0], c = (TONE[PARTS[id].kind] || [120, 146, 150]).map((x) => x * .78), end = Math.abs(a + b) / 2 > .8 ? .55 : 1; for (let q = 0; q < 6; q++) { const ax = q >> 1, s = q & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3, H = [(b - a) / 2, k[0] * end, k[1] * end], n = [0, 0, 0]; n[ax] = s; const f = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = i * H[u]; p[v] = j * H[v]; return put([p[0] + (a + b) / 2, p[1], p[2] + k[2]], n, c); }); idx.push(f[0], f[1], f[2], f[0], f[2], f[3]); } }
  const solid = idx.length, R = S.map((s) => ring(s).map((p) => put(p, [0, 1, 0], [190, 226, 222]))); for (const r of R) for (let i = 0; i < 8; i++) idx.push(r[i], r[(i + 1) % 8]); for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < 8; i++) idx.push(R[j][i], R[j + 1][i]); for (let k = 1; k < 7; k++) { const x = -.84 + 1.56 * k / 7, r = ring([x, .15, .19]).map((p) => put(p, [0, 1, 0], [84, 112, 114])); for (let i = 0; i < 8; i++) idx.push(r[i], r[(i + 1) % 8]); }
  const v = new Uint8Array(pts.length * 16), D = new DataView(v.buffer); pts.forEach(([p, n, c], i) => { for (let k = 0; k < 3; k++) { D.setInt16(i * 16 + k * 2, p[k] * 32000, true); D.setInt8(i * 16 + 8 + k, n[k] * 127); v[i * 16 + 12 + k] = c[k]; } v[i * 16 + 6] = 120; D.setInt8(i * 16 + 11, 110); }); return { v, i: new Uint32Array(idx), lines: idx.length - solid };
}

export class Turn {
  constructor(canvas) {
    this.canvas = canvas; this.tint = [.5, .7, .9]; this.hot = 0; this.angle = 0; this.high = .21; // the eye is a little over the ship: 12 degrees
   
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.g = null; }); canvas.addEventListener('webglcontextrestored', () => { this.vao = null; this.start(); if (this.m) this.set(this.m, this.id); }); this.start();
  }
  start() { try { this.setup(); } catch { this.g = null; /* no 3D here: the name and the words of the ship stay */ } }
  setup() {
    this.busy = null; const g = this.g = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!g) return; const make = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); return { p, u: (n) => g.getUniformLocation(p, n) }; };
    this.main = make(VS, FS); this.dark = make(SHADE, '#version 300 es\nprecision mediump float; void main(){}'); this.map = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.map); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, 1024, 1024); for (const [k, v] of [[g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.map, 0); g.drawBuffers([g.NONE]); g.enable(g.DEPTH_TEST);
  }
  set(m, id) { const g = this.g; this.id = id; this.m = m; this.new = true; if (!g) return; if (!this.vao) { this.vao = g.createVertexArray(); this.vb = g.createBuffer(); this.ib = g.createBuffer(); } g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferData(g.ARRAY_BUFFER, m.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.i, g.STATIC_DRAW); [[3, g.SHORT, 0], [2, g.UNSIGNED_BYTE, 6], [4, g.BYTE, 8], [4, g.UNSIGNED_BYTE, 12]].forEach(([n, t, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, t, true, 16, o); }); this.lines = m.lines; this.n = m.i.length - m.lines; }
  async show(id) { if (this.want !== id) this.clear(); this.want = id; const m = await ready(id); if (this.want === id && this.id !== id) this.set(m, id); }
  clear() { const g = this.g; this.id = null; if (g) { g.bindFramebuffer(g.FRAMEBUFFER, null); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); } }
  hull(d) { const id = JSON.stringify(d.parts); this.want = 'own'; if (this.id !== id) this.set(yardHull(d), id); }
  // calm: nothing turns, so it is drawn again only when something else is new
  draw(calm = false) {
    const g = this.g, c = this.canvas; if (!g || !this.id || (this.busy && g.getSyncParameter(this.busy, g.SYNC_STATUS) === g.UNSIGNALED)) return; /* the last picture is not finished: more of them would only wait in a line */ const now = `${this.tint}${this.hot.toFixed(2)}${c.clientWidth}`; if (calm && !this.new && now === this.was) return; this.was = now; this.new = false; const k = Math.min(2, devicePixelRatio || 1) * (this.fine || 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const a = this.angle, R = new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)]), K = unit([-.35, .82, .55]), L = mul(box(1.06, 1.06, 0), look(K.map((x) => x * 3))), eye = [0, 6.4 * Math.sin(this.high), 6.4 * Math.cos(this.high)], V = mul(lens(.1735 * h / w * Math.max(1, .42 * w / h), w / h), look(eye)); g.bindVertexArray(this.vao);
    if (this.n) { g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, 1024, 1024); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(this.dark.p); g.uniformMatrix4fv(this.dark.u('L'), false, L); g.uniformMatrix3fv(this.dark.u('R'), false, R); g.drawElements(g.TRIANGLES, this.n, g.UNSIGNED_INT, 0); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); const { p, u } = this.main; g.useProgram(p); g.uniformMatrix4fv(u('V'), false, V); g.uniformMatrix4fv(u('L'), false, L); g.uniformMatrix3fv(u('R'), false, R); g.uniform3fv(u('E'), eye); g.uniform3fv(u('T'), this.tint); g.uniform3fv(u('K'), K); g.uniform1f(u('hot'), this.hot); g.uniform1f(u('side'), this.side || 1); g.uniform1f(u('flat_'), 0); g.bindTexture(g.TEXTURE_2D, this.map); if (this.n) g.drawElements(g.TRIANGLES, this.n, g.UNSIGNED_INT, 0);
    if (this.lines) { g.uniform1f(u('flat_'), .55 + .4 * this.hot); g.drawElements(g.LINES, this.lines, g.UNSIGNED_INT, this.n * 4); }
    if (this.busy) g.deleteSync(this.busy); this.busy = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
  }
}
