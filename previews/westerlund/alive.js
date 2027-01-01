// The renderer of the living new game: small, WebGL2, no three.js. It draws one frame from a list; alive-place.js says what is in it.
//   const a = new Alive(canvas); await a.load(module)   puts the things of a file (tools/lives/alive.py) in a.things
//   a.draw(scene)   scene: { eye, turn (3 x 3, rows: right, up, back), fov, earth, sun … items, lamps, streaks, shades }. Everything is in metres and in the space of the capital; the eye is taken off here, in double numbers, so nothing shakes far from the middle
import * as S from './alive-shade.js'; import { platePicture } from './alive-plates.js';

export const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(a[0], a[1], a[2]), unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
// a turn as three rows: where x, y and z go
export const rot = (axis, a) => { const [x, y, z] = V.unit(axis), c = Math.cos(a), s = Math.sin(a), k = 1 - c; return [[c + x * x * k, y * x * k + z * s, z * x * k - y * s], [x * y * k - z * s, c + y * y * k, z * y * k + x * s], [x * z * k + y * s, y * z * k - x * s, c + z * z * k]]; };
export const go = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]];
export const turned = (A, B) => B.map((r) => go(A, r)); // first B, then A
export const quat = (R) => { const m = [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]], t = m[0][0] + m[1][1] + m[2][2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; } const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2, q = [0, 0, 0, (m[k][j] - m[j][k]) / s]; q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s; return q; };
// the turn of a thing whose nose (x) shows to f and whose back (y) shows to up
export const nose = (f, up = [0, 1, 0]) => { const x = V.unit(f), z = V.unit(V.cross(x, up)); return [x, V.cross(z, x), z]; };
export const ONE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

const mat = (R, t, k = 1) => new Float32Array([R[0][0] * k, R[0][1] * k, R[0][2] * k, 0, R[1][0] * k, R[1][1] * k, R[1][2] * k, 0, R[2][0] * k, R[2][1] * k, R[2][2] * k, 0, t[0], t[1], t[2], 1]);
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k]; o[j * 4 + i] = s; } return o; };
const lens = (t, a, n, f) => new Float32Array([1 / (t * a), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);

async function open(d) {
  const z = Uint8Array.from(atob(d.d), (c) => c.charCodeAt(0)), out = {};
  for (const [name, [nv, ni, r, x, y, w, at, len]] of Object.entries(d.m)) {
    const b = new Uint8Array(await new Response(new Blob([z.subarray(at, at + len)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), v = new Uint8Array(nv * 20), i = new Uint32Array(ni);
    const lo3 = [1e9, 1e9, 1e9], hi3 = [-1e9, -1e9, -1e9], mid3 = [x, y, w];
    for (let k = 0; k < 3; k++) { let s = 0; const lo = k * 2 * nv, hi = lo + nv; for (let j = 0; j < nv; j++) { s = (s + b[lo + j] + b[hi + j] * 256) & 65535; v[j * 20 + k * 2] = s & 255; v[j * 20 + k * 2 + 1] = s >> 8; const p = (s > 32767 ? s - 65536 : s) / 32767 * r + mid3[k]; if (p < lo3[k]) lo3[k] = p; if (p > hi3[k]) hi3[k] = p; } }
    for (let k = 6; k < 20; k++) { let s = 0; const o = k * nv; for (let j = 0; j < nv; j++) { s = (s + b[o + j]) & 255; v[j * 20 + k] = s; } }
    let top = 0; const o = 20 * nv; for (let j = 0; j < ni; j++) { const q = top - (b[o + j] | b[o + ni + j] << 8 | b[o + 2 * ni + j] << 16 | b[o + 3 * ni + j] << 24); i[j] = q; if (q === top) top++; }
    out[name] = { v, i, size: [x, y, w, r], box: [...lo3, ...hi3] };
  } return out;
}

export class Alive {
  constructor(canvas, { samples = 4, scale = 1, shadow = 2048 } = {}) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g || !g.getExtension('EXT_color_buffer_float')) throw new Error('no picture in 3D here'); g.getExtension('OES_texture_float_linear'); this.canvas = canvas; this.scale = scale; this.things = {}; this.samples = Math.min(samples, g.getParameter(g.MAX_SAMPLES)); this.count = { draws: 0, corners: 0 };
    const make = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { at: g.getUniformLocation(p, a.name), type: a.type, size: a.size }; } return { p, u }; }; this.make = make;
    this.P = { sky: make(S.SKY_V, S.SKY_F), thing: make(S.THING_V, S.THING_F), shade: make(S.SHADOW_V, S.SHADOW_F), lamp: make(S.LAMP_V, S.LAMP_F), streak: make(S.STREAK_V, S.STREAK_F), down: make(S.FULL_V, S.DOWN_F), up: make(S.FULL_V, S.UP_F), film: make(S.FULL_V, S.FILM_F), inside: make(S.SKY_V, S.INSIDE_F), airs: make(S.SKY_V, S.AIR_F), house: make(S.HOUSE_V, S.HOUSE_F), glass: make(S.GLASS_V, S.GLASS_F) };
    this.none = g.createVertexArray(); this.aniso = g.getExtension('EXT_texture_filter_anisotropic'); this.tex = {}; this.blank = this.picture(1, 1, new Uint8Array([0, 0, 0, 255])); this.plates = this.picture(1024, 1024, platePicture()); this.maps = [shadow, shadow].map((n) => { const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, n, n); for (const [k, v] of [[g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return { t, f, n, L: mat(ONE, [9, 9, 9]) }; });
  }
  picture(w, h, d, { repeat = true, mips = true, srgb = false } = {}) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); if (d instanceof Uint8Array) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, d); else g.texImage2D(g.TEXTURE_2D, 0, srgb ? g.SRGB8_ALPHA8 : g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, d); if (mips) g.generateMipmap(g.TEXTURE_2D); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, repeat ? g.REPEAT : g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, repeat === true ? g.REPEAT : g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (this.aniso && mips) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; }
  async pictures(list, o = {}) { await Promise.all(Object.entries(list).map(async ([k, url]) => { const r = await fetch(url); if (!r.ok) throw new Error(url); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const big = this.g.getParameter(this.g.MAX_TEXTURE_SIZE); if (im.width > big) throw new Error('too large'); this.tex[k] = this.picture(im.width, im.height, im, { repeat: 'x', ...o }); im.close(); })); }
  async load(mod) { const d = (await mod).default, t = await open(d); for (const k in t) this.add(k, t[k]); return d.x; }
  add(name, { v, i, size, box }) { const g = this.g, a = g.createVertexArray(), vb = g.createBuffer(), ib = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, i, g.STATIC_DRAW); this.things[name] = { vb, ib, n: i.length, size, box, a, by: new Map() }; }
  async town(mod) { const g = this.g, [n, d] = (await mod).default, z = new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), q = new Uint16Array(z.buffer), v = new Uint16Array(n * 6); for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) v[i * 6 + k] = q[k * n + i]; const a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); for (const [i, m, o] of [[0, 4, 0], [1, 2, 8]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, m, g.UNSIGNED_SHORT, true, 12, o); g.vertexAttribDivisor(i, 1); } this.houses = { a, n }; }
  // copies: twelve numbers each, place and size, turn, own numbers
  copies(data) { const g = this.g, b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW); return { b, n: data.length / 12, data, set() { g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferSubData(g.ARRAY_BUFFER, 0, this.data); } }; }
  shape(t, c) { const g = this.g; let a = t.by.get(c); if (a) return a; a = g.createVertexArray(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, t.vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, t.ib); [[3, g.SHORT, 0], [2, g.UNSIGNED_BYTE, 6], [4, g.BYTE, 8], [4, g.UNSIGNED_BYTE, 12], [4, g.UNSIGNED_BYTE, 16]].forEach(([n, k, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, k, true, 20, o); }); if (c) { g.bindBuffer(g.ARRAY_BUFFER, c.b); for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(5 + i); g.vertexAttribPointer(5 + i, 4, g.FLOAT, false, 48, i * 16); g.vertexAttribDivisor(5 + i, 1); } } t.by.set(c, a); return a; }
  use(P, set) { const g = this.g; g.useProgram(P.p); this.now = P; this.units = 0; if (set) this.set(set); }
  set(o) { const g = this.g, U = this.now.u; for (const k in o) { const u = U[k], v = o[k]; if (!u || v === undefined) continue; switch (u.type) { case g.FLOAT: g.uniform1f(u.at, v); break; case g.FLOAT_VEC2: g.uniform2fv(u.at, v); break; case g.FLOAT_VEC3: g.uniform3fv(u.at, v); break; case g.FLOAT_VEC4: g.uniform4fv(u.at, v); break; case g.FLOAT_MAT3: g.uniformMatrix3fv(u.at, false, v); break; case g.FLOAT_MAT4: g.uniformMatrix4fv(u.at, false, v); break; default: { u.unit ??= Object.values(U).filter((q) => q !== u && q.unit !== undefined).length; g.activeTexture(g.TEXTURE0 + u.unit); g.bindTexture(g.TEXTURE_2D, v || this.blank); g.uniform1i(u.at, u.unit); } } } }
  size(w, h) {
    const g = this.g; if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const f of this.targets || []) { g.deleteFramebuffer(f.f); if (f.t) g.deleteTexture(f.t); for (const r of f.r || []) g.deleteRenderbuffer(r); }
    const flat = (x, y) => { const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16F, x, y); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w: x, h: y }; };
    const c = g.createRenderbuffer(), d = g.createRenderbuffer(), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); for (const [r, k, a] of [[c, g.RGBA16F, g.COLOR_ATTACHMENT0], [d, g.DEPTH_COMPONENT32F, g.DEPTH_ATTACHMENT]]) { g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, this.samples, k, w, h); g.framebufferRenderbuffer(g.FRAMEBUFFER, a, g.RENDERBUFFER, r); } this.main = { f, r: [c, d] }; this.flat = flat(w, h); this.soft = []; for (let i = 1, x = w, y = h; i < 7; i++) { x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); this.soft.push(flat(x, y)); } this.targets = [this.main, this.flat, ...this.soft];
  }
  planes(M) { // 6 frustum planes [a,b,c,d] from a 4x4 column-major clip matrix
    const p = [];
    for (const [row, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const a = M[3] + sign * M[row], b = M[7] + sign * M[4 + row], c = M[11] + sign * M[8 + row], d = M[15] + sign * M[12 + row], l = Math.hypot(a, b, c) || 1;
      p.push([a / l, b / l, c / l, d / l]);
    }
    return p;
  }
  vis(t, at, R, big, clip) { // exact OBB test against 6 frustum planes (uses exact local AABB)
    const [x0, y0, z0, x1, y1, z1] = t.box;
    const cx = (x0 + x1) * .5 * big, cy = (y0 + y1) * .5 * big, cz = (z0 + z1) * .5 * big;
    const ex = (x1 - x0) * .5 * big, ey = (y1 - y0) * .5 * big, ez = (z1 - z0) * .5 * big;
    const r0 = R[0], r1 = R[1], r2 = R[2];
    const wx = at[0] + r0[0] * cx + r1[0] * cy + r2[0] * cz;
    const wy = at[1] + r0[1] * cx + r1[1] * cy + r2[1] * cz;
    const wz = at[2] + r0[2] * cx + r1[2] * cy + r2[2] * cz;
    for (let k = 0; k < 6; k++) {
      const pl = clip[k], a = pl[0], b = pl[1], c = pl[2];
      const rad = Math.abs(a * r0[0] + b * r0[1] + c * r0[2]) * ex + Math.abs(a * r1[0] + b * r1[1] + c * r1[2]) * ey + Math.abs(a * r2[0] + b * r2[1] + c * r2[2]) * ez;
      if (a * wx + b * wy + c * wz + pl[3] < -rad) return false;
    }
    return true;
  }
  each(s, dark, clip) { // the things of a frame, for the picture or for a shadow, with exact OBB frustum culling
    const g = this.g;
    for (const q of s.items) {
      const t = this.things[q.is];
      if (!t || q.off || (q.ghost && dark === undefined)) continue;
      if (dark !== undefined && !((q.dark ?? 3) & (1 << dark))) continue;
      if (q.copies && !q.copies.n) continue;
      const at = V.sub(q.at || [0, 0, 0], s.eye), R = q.turn || ONE, big = q.big || 1;
      if (clip && !q.copies && !q.nocull && t.box && !this.vis(t, at, R, big, clip)) continue;
      const M = mat(R, at, big);
      g.bindVertexArray(this.shape(t, q.copies));
      if (!q.copies) { g.vertexAttrib4f(5, 0, 0, 0, 1); g.vertexAttrib4f(6, 0, 0, 0, 1); g.vertexAttrib4f(7, q.seed || 0, 0, 0, 0); }
      this.set({ M, S: t.size });
      if (dark === undefined) this.set({ own: q.plain ? 1 : 0, plate: q.plate ?? 24, glowy: q.glow ?? s.glow ?? 1, moved: q.moved || [0, 0, 0] });
      const n = Math.min(t.n, q.upto ?? t.n);
      if (q.copies) g.drawElementsInstanced(g.TRIANGLES, n, g.UNSIGNED_INT, 0, q.copies.n); else g.drawElements(g.TRIANGLES, n, g.UNSIGNED_INT, 0);
      this.count.draws++; this.count.corners += n * (q.copies?.n || 1);
    }
  }
  // points and streaks: twelve numbers each (see their shaders)
  marks(P, list, s, more) { const g = this.g; this.use(P, { V: s.VP, cam: s.cam, now: s.time, near: s.near * 4, ...more }); for (const q of list) { if (!q.n) continue; if (!q.a) { q.a = g.createVertexArray(); q.b = g.createBuffer(); g.bindVertexArray(q.a); g.bindBuffer(g.ARRAY_BUFFER, q.b); g.bufferData(g.ARRAY_BUFFER, q.data, g.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 48, i * 16); g.vertexAttribDivisor(i, 1); } } else if (q.fresh) { g.bindBuffer(g.ARRAY_BUFFER, q.b); g.bufferSubData(g.ARRAY_BUFFER, 0, q.data, 0, q.n * 12); } q.fresh = false; g.bindVertexArray(q.a); this.set({ M: mat(q.turn || ONE, V.sub(q.at || [0, 0, 0], s.eye)) }); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, q.n); this.count.draws++; } }
  draw(s) {
    const g = this.g, c = this.canvas, W = c.width, H = c.height, w = Math.max(2, Math.round(W * this.scale)), h = Math.max(2, Math.round(H * this.scale)); this.size(w, h); this.count.draws = this.count.corners = 0;
    const t = Math.tan(s.fov * Math.PI / 360), [r, u, b] = s.turn, view = new Float32Array([r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, 0, 0, 0, 1]); s.cam = [t * w / h, t, 2 / h, 0]; s.VP = mul(lens(t, w / h, s.near, s.far), view); const sun = V.unit(s.sun), mainClip = this.planes(s.VP);
    // ---- shadows, seen from the sun
    g.enable(g.DEPTH_TEST); g.depthMask(true); g.disable(g.BLEND); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); (s.shades || []).forEach((q, k) => { const m = this.maps[k]; if (!q) { m.L = mat(ONE, [9, 9, 9]); return; } const z = sun, x = V.unit(V.cross(Math.abs(z[1]) > .9 ? [1, 0, 0] : [0, 1, 0], z)), y = V.cross(z, x), o = V.sub(q.at, s.eye), e = 1 / q.r, d = 1 / (q.deep || q.r * 1.6), step = 2 * q.r / m.n, ax = V.dot(q.at, x), ay = V.dot(q.at, y), sx = Math.round(ax / step) * step - ax, sy = Math.round(ay / step) * step - ay; // the grid of the map stays put, so edges do not swim
      const L = m.L = new Float32Array([x[0] * e, y[0] * e, -z[0] * d, 0, x[1] * e, y[1] * e, -z[1] * d, 0, x[2] * e, y[2] * e, -z[2] * d, 0, -(V.dot(x, o) + sx) * e, -(V.dot(y, o) + sy) * e, V.dot(z, o) * d, 1]); g.bindFramebuffer(g.FRAMEBUFFER, m.f); g.viewport(0, 0, m.n, m.n); g.clear(g.DEPTH_BUFFER_BIT); this.use(this.P.shade, { V: L }); this.each(s, k, this.planes(L)); }); g.disable(g.POLYGON_OFFSET_FILL);
    // ---- the picture
    g.bindFramebuffer(g.FRAMEBUFFER, this.main.f); g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    if (!s.inside) { g.disable(g.DEPTH_TEST); g.depthMask(false); g.bindVertexArray(this.none); this.use(this.P.sky, { cam: s.cam, R: new Float32Array([...r, ...u, ...b]), earth: s.earth, sun, turn: new Float32Array(s.tilt.flat()), spin: s.spin, drift: s.drift, sunk: s.sunk ?? 1, dim: s.dim ?? 1, mode: s.skyMode ?? 0, tint2: s.skyCol || [0, 0, 0], day: this.tex.day, night: this.tex.night, cloud: this.tex.cloud, ground: this.tex.ground }); g.drawArrays(g.TRIANGLES, 0, 3); this.count.draws++; g.enable(g.DEPTH_TEST); g.depthMask(true); }
    else { const R9 = new Float32Array([...r, ...u, ...b]), o = { cam: s.cam, R: R9, eye: s.eye, spin: s.inside.spin, now: s.time, lands: this.tex.lands, cloud: this.tex.cloud }; g.disable(g.DEPTH_TEST); g.depthMask(false); g.bindVertexArray(this.none); this.use(this.P.inside, o); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST); g.depthMask(true);
      if (this.houses) { const hn = Math.min(this.houses.n, s.houseCount ?? this.houses.n); g.bindVertexArray(this.houses.a); this.use(this.P.house, { V: s.VP, eye: s.eye, spin: s.inside.spin }); g.drawArraysInstanced(g.TRIANGLES, 0, 30, hn); this.count.corners += 30 * hn; } // houses, then the air over all of it, then what is near
      g.disable(g.DEPTH_TEST); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.SRC_ALPHA); g.bindVertexArray(this.none); this.use(this.P.airs, o); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.clear(g.DEPTH_BUFFER_BIT); this.count.draws += 3; }
    const L = s.lights || [], lp = new Float32Array(16), lc = new Float32Array(12); L.slice(0, 4).forEach((q, i) => { lp.set([...V.sub(q.at, s.eye), q.r], i * 4); lc.set(q.c, i * 3); });
    this.use(this.P.thing, { V: s.VP, L0: this.maps[0].L, L1: this.maps[1].L, D0: this.maps[0].t, D1: this.maps[1].t, PL: this.plates, sun, sunc: s.sunc, s2: s.s2 || [0, 0, 0], s3: s.s3 || [0, 0, 0], c2: s.c2 || [0, 0, 0], c3: s.c3 || [0, 0, 0], air: s.air, ew: V.unit(s.earth), ec: s.ec, haze: s.haze || 0, lampy: s.cam[1] * s.cam[2], now: s.time, lp, lc }); this.each(s, undefined, mainClip);
    if (!s.inside) for (const q of s.windows || []) { g.bindVertexArray(this.none); this.use(this.P.glass, { V: s.VP, eye: V.sub(s.eye, q.at), spin: q.spin, sun, sunc: s.sunc, cam: s.cam, lands: this.tex.lands, cloud: this.tex.cloud, now: s.time }); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, 48); this.count.draws++; }
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); if (s.streaks) this.marks(this.P.streak, s.streaks, s); if (s.lamps) this.marks(this.P.lamp, s.lamps, s); g.depthMask(true); g.disable(g.BLEND);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, this.main.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.flat.f); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.READ_FRAMEBUFFER, this.main.f); g.invalidateFramebuffer(g.READ_FRAMEBUFFER, [g.COLOR_ATTACHMENT0, g.DEPTH_ATTACHMENT]);
    // ---- glow and the film step
    g.disable(g.DEPTH_TEST); g.bindVertexArray(this.none); let from = this.flat; this.soft.forEach((q, i) => { g.bindFramebuffer(g.FRAMEBUFFER, q.f); g.viewport(0, 0, q.w, q.h); this.use(this.P.down, { T: from.t, px: [1 / from.w, 1 / from.h], first: i ? 0 : 1 }); g.drawArrays(g.TRIANGLES, 0, 3); from = q; });
    g.enable(g.BLEND); for (let i = this.soft.length - 1; i > 0; i--) { const q = this.soft[i - 1], a = this.soft[i]; g.bindFramebuffer(g.FRAMEBUFFER, q.f); g.viewport(0, 0, q.w, q.h); this.use(this.P.up, { T: a.t, px: [1 / a.w, 1 / a.h], k: .8 }); g.drawArrays(g.TRIANGLES, 0, 3); } g.disable(g.BLEND);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); this.use(this.P.film, { T: this.flat.t, B: this.soft[0].t, ex: s.ex ?? 1, bloom: s.bloom ?? .035, sat: s.sat ?? 1.12, vig: s.vig ?? .5, tint: s.tint || [1, 1, 1], now: s.time, black: s.black ?? 1 }); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
