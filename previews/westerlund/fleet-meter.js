// Counts what a page gives to the graphics card: draw calls, triangles, bytes, programs. Import it before three.js makes its context.
// dry: the drawing itself is left out, so the time that is left is the time of the script. A computer without a graphics card can then measure the script. Everything else (uploads, uniforms, state) still runs.
export const meter = { dry: false, draws: 0, tris: 0, bytes: 0, uniforms: 0, links: 0, switches: 0, textures: 0, buffers: 0, reset() { this.draws = this.tris = this.bytes = this.uniforms = this.links = this.switches = this.textures = this.buffers = 0; } };
const P = WebGL2RenderingContext.prototype, wrap = (k, fn) => { const f = P[k]; if (f) P[k] = fn(f); }, size = (d) => (d == null ? 0 : typeof d === 'number' ? 0 : d.byteLength ?? (d.width * d.height * 4 || 0));
const tri = (m, n, i = 1) => { meter.draws++; if (m === 4) meter.tris += n / 3 * i; else if (m === 5 || m === 6) meter.tris += (n - 2) * i; };
wrap('drawArrays', (f) => function (m, a, n) { tri(m, n); if (!meter.dry) f.call(this, m, a, n); });
wrap('drawElements', (f) => function (m, n, t, o) { tri(m, n); if (!meter.dry) f.call(this, m, n, t, o); });
wrap('drawArraysInstanced', (f) => function (m, a, n, i) { tri(m, n, i); if (!meter.dry) f.call(this, m, a, n, i); });
wrap('drawElementsInstanced', (f) => function (m, n, t, o, i) { tri(m, n, i); if (!meter.dry) f.call(this, m, n, t, o, i); });
wrap('clear', (f) => function (m) { if (!meter.dry) f.call(this, m); }); wrap('blitFramebuffer', (f) => function (...a) { if (!meter.dry) f.apply(this, a); }); wrap('generateMipmap', (f) => function (t) { if (!meter.dry) f.call(this, t); });
wrap('linkProgram', (f) => function (p) { meter.links++; f.call(this, p); }); wrap('useProgram', (f) => function (p) { meter.switches++; f.call(this, p); });
wrap('bufferData', (f) => function (t, d, u, o, l) { meter.bytes += size(d); meter.buffers++; o === undefined ? f.call(this, t, d, u) : f.call(this, t, d, u, o, l); });
wrap('bufferSubData', (f) => function (t, a, d, o, l) { meter.bytes += l ? l * d.BYTES_PER_ELEMENT : size(d); meter.buffers++; o === undefined ? f.call(this, t, a, d) : f.call(this, t, a, d, o, l); });
for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) wrap(k, (f) => function (...a) { for (const x of a) if (x && typeof x === 'object') meter.bytes += size(x); meter.textures++; f.apply(this, a); });
for (const k of Object.getOwnPropertyNames(P)) if (/^uniform(\d|M)/.test(k)) wrap(k, (f) => function (...a) { meter.uniforms++; f.apply(this, a); });
const X = WebGL2RenderingContext.prototype.getExtension; P.getExtension = function (n) { const e = X.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.met) { e.met = true; for (const [k, ci, ii] of [['multiDrawArraysWEBGL', 3, -1], ['multiDrawElementsWEBGL', 1, -1], ['multiDrawArraysInstancedWEBGL', 3, 5], ['multiDrawElementsInstancedWEBGL', 1, 6]]) { const f = e[k].bind(e); e[k] = (...a) => { const n = a.at(-1), c = a[ci], o = a[ci + 1]; meter.draws++; if (a[0] === 4) for (let i = 0; i < n; i++) meter.tris += c[o + i] / 3 * (ii > 0 ? a[ii][a[ii + 1] + i] : 1); if (!meter.dry) f(...a); }; } } return e; };
