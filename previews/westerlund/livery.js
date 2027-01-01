import * as THREE from 'three';
// Paint on the hulls: a picture for each ship, projected on the hull in the space of the ship and read in the hull shader (stage.js, PAINT). No decal meshes.
//
// ===== INTERFACE for livery-<fleet>.js =====
//   export function sheet(ctx, s)    draws ONE view. ctx: 2D canvas context, transparent at the start. Alpha is cover: what you leave clear shows the color of the hull.
//                                    It is called one time for each view ('side', then 'top'), and one more time for the left side when sides = 'own' (see below).
//   export const finish = {          optional
//     rough: .5                        shine of the paint, 0 mirror to 1 chalk. Or [a, b]: a for black paint, b for paint of 20 % gray or lighter, so that black on black can differ in shine only
//     metal: .1                        0 paint, 1 bare metal
//     wear: .4                         0 new, 1 old. The SYSTEM chips the paint at the edges of the hull, makes streaks and fades it. Do not draw your own scratches
//     leaf: 1                          gold paint reads as metal leaf: where red is over .2, (red - blue) / red over .5 and green / red over .55, in the values you draw with (0 to 1). Reds stay paint. Keep gold at 5 % of the sheet at most
//   }
//   export const sides = 'flip'      optional: what the left side of the ship (z < 0) shows
//     'flip' (default)                 the side view, turned round: text reads correctly, but what is at the bow on the right side is at the STERN on the left side
//     'same'                           the side view through the ship: the bow stays at the bow, text would be mirrored. For art with no text and no direction
//     'own'                            sheet() is called again with s.port = true, in the same coordinates (x still grows to the bow). Draw text with s.word() and it reads correctly there: the bow number is at the bow on both sides
//   export const belly = true        optional: sheet() is called again for the belly with view 'top' and s.belly = true, in the same coordinates (y still grows to starboard). Draw text with s.word(). Without it the belly shows the top view, turned over
//   export const earned = true       optional: no paint before the first confirmed kill. paintShip(..., { kills }) and s.kills give the number
//   export const guns = true         optional: the plate on gun houses takes paint too. For fleets whose gun doors are flush with the hull
//   s = {
//     view   'side' (x along the ship, y up) | 'top' (x along the ship, y = starboard, seen from above)
//     port   true in the extra call for the left side
//     W, H   size of this view in pixels. x = 0 is the stern, x = W the bow. y = 0 is the top of the ship (side) or the left edge, port (top)
//     L, T   the same size in metres. px: pixels for one metre
//     D      half of the height of the ship in pixels: about the height of the deck over the middle, for a line that goes on from the side to the top
//     key    'P-ship1', set 'P', name 'Lamplighter', cls 'Frigate', kind 'ship' | 'role' | 'craft' | 'fighter' | 'station', fleet 'exu'
//     rnd()  seeded random from 0 to 1. It starts again for each view, so both views draw the same numbers. seed: the number itself
//     mask   ImageData, W x H: alpha 255 where the ship is, in this view. s.clip(ctx) keeps what is drawn on it (rarely needed: paint off the hull is never seen)
//     plate  { w, h, at(x, y) }: at() is true where paint of THIS view really lands (x, y in pixels). A flat ship shows its paint on 'top', a tall one on 'side'. Look here before you place something important
//     share  how much of all the plate of the ship belongs to this view, 0 to 1. The larger one carries the main mark
//     place(ratio, o)   finds free, flat plate for a mark with width / height = ratio. o: { max, min: height in pixels, x: wanted place 0 to 1 (0 stern, 1 bow), y, from: nothing nearer to the stern than this (0 to 1), pull: 0 to 1 how much x and y matter, clear: true keeps off boxes, twin: true wants plate on the roof AND under it, so roof and belly get the same place, pad: free border in heights, .14 }. Returns { x, y, w, h } in pixels, or null
//     girth(q)  how much plate lies round the hull at q (0 stern, 1 bow), all views together: use it to give a band the same good place in both views
//     word(ctx, cx, fn) draws something that has a reading direction round the line x = cx: on the port sheet it is turned the right way. fn draws in normal coordinates
//     boxes  [{ name, x, y, w, h }] in pixels: modules, doors, mouths
//   }
// Helpers for all fleets: letters(ctx, text, x, y, h, o) draws exact block letters as shapes (no font is loaded). It returns the width; o: { gap, weight, align: 0 left, .5 middle, 1 right, measure: true }
// Not painted by the system: glass, lamps, engines, guns, bare metal, foil, plants, inner parts. The bow and stern faces take no paint.
// Do not use large areas of red: red is for danger. Fleets with no paint: cng, xft.
//
//   const p = await paintShip(group, { fleet, set, key, name, role, seed, big, kills, raids })    puts paint on a ship from app.js. big: 2048 x 1024, else 512 x 256. Call again to change seed or size. null: this fleet has no paint
//   bare(group)                                                                     takes the paint off and frees the picture


// ---------- the shader part. stage.js puts it in every hull, and the preprocessor drops it from a hull without paint: such a hull has the same program as before
export const PAINT = {
  head: `
#ifdef PAINT
uniform sampler2D uPaint;uniform vec4 uPa[4],uPf;uniform float uLeaf;
// the sheet is chosen by the main direction of the face, so a face never shows a smear. One read for each pixel. Bow and stern faces take none
void paint(vec3 n,vec3 an,float w){vec3 gx=dFdx(vO),gy=dFdy(vO);if(vMat.z>-.5||an.x>.86)return;bool sd=an.z>=an.y;vec4 b=uPa[sd?(vON.z<0.?1:0):(vON.y<0.?3:2)];
 vec4 t=textureGrad(uPaint,vec2(vO.x,sd?vO.y:vO.z)*b.xy+b.zw,vec2(gx.x,sd?gx.y:gx.z)*b.xy,vec2(gy.x,sd?gy.y:gy.z)*b.xy);if(t.a<.004)return;
 vec3 c=t.rgb/t.a;float g=dot(c,vec3(.33)),leaf=uLeaf*smoothstep(.44,.54,(c.r-c.b)/max(c.r,.01))*smoothstep(.16,.24,c.r)*smoothstep(.50,.60,c.g/max(c.r,.01));c=c*(c*(c*.305+.682)+.0125);float a=t.a*(1.-smoothstep(.70,.86,an.x))*(1.-uPf.w*.75*smoothstep(.50,.72,w+.2*(1.-gOcc)));
 gA=mix(gA,c,a);gR=mix(gR,mix(uPf.x,uPf.y,smoothstep(.04,.20,g)),a);gM=mix(gM,uPf.z,a);gR=mix(gR,.28,leaf*a);gM=mix(gM,1.,leaf*a);}
#endif
`,
  call: `
#ifdef PAINT
 paint(n,an,w);
#endif
`,
};
// every material of one ship shares u, also those that the damage code makes later
export function paintOf(m, u) { u.uPaint ??= { value: null, on: new Set() }; u.uPa ??= { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }; u.uPf ??= { value: new THREE.Vector4() }; u.uLeaf ??= { value: 0 }; const { on } = u.uPaint; on.add(m); if (u.uPaint.value) m.defines.PAINT = 1; m.addEventListener('dispose', () => on.delete(m)); }

// ---------- letters
const O = '1,0 2,0 3,1 3,5 2,6 1,6 0,5 0,1 z', ABC = { A: '0,6 0,1 1,0 2,0 3,1 3,6|0,3.5 3,3.5', B: '0,3 2.1,3 3,2.2 3,.9 2.1,0 0,0 0,6 2.1,6 3,5.1 3,3.8 2.1,3', C: '3,1.5 3,1 2,0 1,0 0,1 0,5 1,6 2,6 3,5 3,4.5', D: '0,0 2,0 3,1 3,5 2,6 0,6 z', E: '3,0 0,0 0,6 3,6|0,3 2.5,3', F: '3,0 0,0 0,6|0,3 2.5,3', G: '3,1.5 3,1 2,0 1,0 0,1 0,5 1,6 2,6 3,5 3,3.3 1.7,3.3', H: '0,0 0,6|3,0 3,6|0,3 3,3', I: '0,0 0,6', J: '3,0 3,5 2,6 1,6 0,5 0,4.4', K: '0,0 0,6|3,-.4 0,3.7|1.05,2.5 3.1,6.4', L: '0,0 0,6 3,6', M: '0,6.5 0,0 1.95,3.6 3.9,0 3.9,6.5', N: '0,6.5 0,0 3,6 3,-.5', O, P: '0,6.5 0,0 2,0 3,1 3,2.5 2,3.5 0,3.5', Q: `${O}|1.7,4.3 3.3,6.4`, R: '0,6.5 0,0 2,0 3,1 3,2.5 2,3.5 0,3.5|1.5,3.5 3.05,6.5', S: '3,1.5 3,1 2,0 1,0 0,1 0,2.1 1,3 2,3 3,3.9 3,5 2,6 1,6 0,5 0,4.5', T: '-.2,0 3.2,0|1.5,0 1.5,6.5', U: '0,-.5 0,5 1,6 2,6 3,5 3,-.5', V: '-.1,-.5 1.5,6.2 3.1,-.5', W: '-.1,-.5 .95,6.2 2.1,1.5 3.25,6.2 4.3,-.5', X: '-.1,-.5 3.1,6.5|3.1,-.5 -.1,6.5', Y: '-.1,-.5 1.5,3.2 3.1,-.5|1.5,3 1.5,6.5', Z: '-.2,0 3,0 0,6 3.2,6',
  0: O, 1: '0,1.3 1.3,0 1.3,6.5', 2: '0,1.5 0,1 1,0 2,0 3,1 3,2.3 0,5.2 0,6 3.4,6', 3: '0,1.4 0,1 1,0 2,0 3,1 3,2.2 2.2,3 3,3.8 3,5 2,6 1,6 0,5 0,4.6|1.1,3 2.2,3', 4: '2.4,6.5 2.4,0 0,4.4 3.4,4.4', 5: '3.2,0 0,0 0,2.7 2,2.7 3,3.6 3,5 2,6 1,6 0,5 0,4.6', 6: '3,1.4 3,1 2,0 1,0 0,1 0,5 1,6 2,6 3,5 3,3.7 2,2.7 0,2.7', 7: '-.4,0 3,0 1.1,6.5', 8: '1,0 2,0 3,1 3,2.1 2.1,3 3,3.9 3,5 2,6 1,6 0,5 0,3.9 .9,3 0,2.1 0,1 z|.9,3 2.1,3', 9: '0,4.6 0,5 1,6 2,6 3,5 3,1 2,0 1,0 0,1 0,2.3 1,3.3 3,3.3', '-': '.2,3.1 2,3.1', '/': '-.1,6.5 2.4,-.5', '.': '0,5.8 0,6.5', ' ': '' }, WIDE = { I: 0, M: 3.9, W: 4.2, 1: 1.3, '-': 2.2, '/': 2.3, '.': 0, ' ': 1.4 };
export function letters(ctx, text, x, y, h, o = {}) { const w = o.weight ?? 1.05, u = h / (6 + w), gap = o.gap ?? .95, list = [...String(text).toUpperCase()], len = list.reduce((n, c) => n + (WIDE[c] ?? 3) + w + gap, -gap) * u; if (o.measure) return len;
  let at = x - len * (o.align || 0) + w * u / 2; ctx.save(); ctx.beginPath(); ctx.rect(x - len * (o.align || 0) - h, y, len + h * 2, h); ctx.clip(); ctx.lineWidth = w * u; ctx.lineJoin = 'miter'; ctx.miterLimit = 6; ctx.lineCap = 'butt'; ctx.strokeStyle = ctx.fillStyle;
  for (const c of list) { for (const l of (ABC[c] ?? '').split('|')) { if (!l) continue; ctx.beginPath(); l.split(' ').forEach((p, i) => { if (p === 'z') return ctx.closePath(); const [a, b] = p.split(','); ctx[i ? 'lineTo' : 'moveTo'](at + a * u, y + (+b + w / 2) * u); }); ctx.stroke(); } at += ((WIDE[c] ?? 3) + w + gap) * u; } ctx.restore(); return len; }

// ---------- what the hull looks like from the side and from above: a small depth picture for each direction, made from the triangles at rest
const GRID = 512, DIRS = [[2, 1], [2, -1], [1, 1], [1, -1]]; // the axis and the sign that look out of the hull: right, left, top, belly
const OFF = new Set(['sweep', 'haul', 'core', 'loose']);     // guns, loads, minds and boxes: they cover the plate behind them and take no paint
// hull plate and white ceramic. Not: lamps, foil, warning stripes, glass, bare metal, dark insides
const can = (m, i, c, j) => { const r = m[i], me = m[i + 1], d = Math.floor(m[i + 3]); /* small.js adds a quarter */ if (m[i + 2] > 0 || d === 3 || d === 5 || d > 5 || me > .6 || r < .1 || r > .9 && d !== 4 || Math.abs(r - .7) < .01 && Math.abs(me - .5) < .01) return false; if (d === 0 && me > .46) return false; return c[j] + c[j + 1] + c[j + 2] > .012; };
export function survey(parts, guns = false) {
  const T = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let n = 0; for (const p of parts) { if (!p.geo || p.kind === 'haul') continue; const a = p.geo.attributes, P = a.position.array; T.push({ p, P, M: a.mat, C: a.color.array, at: n, n: P.length / 9 }); n += P.length / 9; for (let i = 0; i < P.length; i++) { const k = i % 3, v = P[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } }
  const D = hi.map((v, i) => Math.max(.01, v - lo[i])), g = Math.max(...D) / GRID, w = Math.ceil(D[0] / g) + 1, hh = [Math.ceil(D[1] / g) + 1, Math.ceil(D[2] / g) + 1], N = new Float32Array(n * 3), S = DIRS.map(([k]) => { const h = k === 2 ? hh[0] : hh[1]; return { w, h, z: new Float32Array(w * h).fill(-1e9), id: new Int32Array(w * h).fill(-1) }; });
  // y of a picture goes down: the top of the ship is row 0 in the side view, the left edge is row 0 in the top view
  const Y = (k, q) => (k === 2 ? (hi[1] - q[1]) / g : (q[2] - lo[2]) / g), A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
  for (const t of T) for (let i = 0; i < t.n; i++) { const P = t.P, o = i * 9; for (let k = 0; k < 3; k++) { A[k] = P[o + k]; B[k] = P[o + 3 + k]; C[k] = P[o + 6 + k]; }
    let nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); const l = Math.hypot(nx, ny, nz) || 1, q = (t.at + i) * 3; N[q] = nx /= l; N[q + 1] = ny /= l; N[q + 2] = nz /= l;
    for (let d = 0; d < 4; d++) { const [k, s] = DIRS[d], e = (k === 2 ? nz : ny) * s; if (e < .02) continue; const R = S[d], x0 = (A[0] - lo[0]) / g, x1 = (B[0] - lo[0]) / g, x2 = (C[0] - lo[0]) / g, y0 = Y(k, A), y1 = Y(k, B), y2 = Y(k, C), det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(det) < 1e-9) continue;
      const a0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), a1 = Math.min(R.w - 1, Math.floor(Math.max(x0, x1, x2) + .5)), b0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), b1 = Math.min(R.h - 1, Math.floor(Math.max(y0, y1, y2) + .5)), tol = -.001 - .02;
      for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / det, v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / det; if (u < tol || v < tol || u + v > 1 - tol) continue; const z = (A[k] + (B[k] - A[k]) * u + (C[k] - A[k]) * v) * s, j = y * R.w + x; if (z > R.z[j]) { R.z[j] = z; R.id[j] = t.at + i; } } } }
  // a triangle takes paint when it is plate and no other part lies far in front of it
  const mark = new Uint8Array(n), eps = Math.max(g * 2, Math.min(D[1], D[2]) * .05), W = [[1 / 3, 1 / 3], [.06, .06], [.88, .06], [.06, .88], [.47, .47], [.47, .06], [.06, .47]];
  for (const t of T) { const go = !OFF.has(t.p.kind) || guns && t.p.kind === 'sweep', m = t.M.array; for (let i = 0; i < t.n; i++) { const o = i * 9, q = (t.at + i) * 3, was = m[i * 12 + 2]; if (was < 0) { mark[t.at + i] = 1; continue; } if (!go || !can(m, i * 12, t.C, o)) continue; const nx = Math.abs(N[q]), side = Math.abs(N[q + 2]) >= Math.abs(N[q + 1]), k = side ? 2 : 1, d = (side ? 0 : 2) + (N[q + k] < 0 ? 1 : 0), R = S[d], s = DIRS[d][1]; if (nx > .9) continue;
      for (const [u, v] of W) { for (let c = 0; c < 3; c++) A[c] = t.P[o + c] + (t.P[o + 3 + c] - t.P[o + c]) * u + (t.P[o + 6 + c] - t.P[o + c]) * v; const x = Math.min(R.w - 1, Math.max(0, Math.round((A[0] - lo[0]) / g))), y = Math.min(R.h - 1, Math.max(0, Math.round(Y(k, A)))); if (A[k] * s >= R.z[y * R.w + x] - eps) { mark[t.at + i] = 1; break; } } } }
  // for each view: where paint lands, and where the hull has an edge
  const V = S.map((R, d) => { const [k] = DIRS[d], land = new Uint8Array(R.w * R.h), step = new Uint8Array(R.w * R.h), edge = new Uint8Array(R.w * R.h), body = new Uint8Array(R.w * R.h); for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { const j = y * R.w + x, i = R.id[j]; if (i < 0) continue; body[j] = 1; const q = i * 3; if (mark[i] && Math.abs(N[q]) < .8 && (Math.abs(N[q + 2]) >= Math.abs(N[q + 1])) === (k === 2)) land[j] = 1;
      for (const e of [1, R.w]) { if (e === 1 && x + 1 >= R.w || e > 1 && y + 1 >= R.h) continue; const b = R.id[j + e]; if (b < 0) { edge[j] = 10; continue; } if (b === i) continue; const r = b * 3, dz = Math.abs(R.z[j] - R.z[j + e]), slope = g * 2.2; if (dz > slope) { edge[j] = edge[j + e] = 10; if (dz > g * 3) step[j] = 1; } else if (N[q] * N[r] + N[q + 1] * N[r + 1] + N[q + 2] * N[r + 2] < .86) { edge[j] = edge[j + e] = Math.max(edge[j], 8); step[j] ||= 1; } } }
    return { w: R.w, h: R.h, body, land, step, edge }; });
  return { T, mark, lo, hi, D, g, V }; }
const sums = (f, w, h) => { const s = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += f[y * w + x]; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + r; } } return (x0, y0, x1, y1) => s[y1 * (w + 1) + x1] - s[y0 * (w + 1) + x1] - s[y1 * (w + 1) + x0] + s[y0 * (w + 1) + x0]; };

// ---------- noise for old paint, one small tile that repeats
let TILE; const tile = () => { if (TILE) return TILE; const N = 256, t = new Float32Array(N * N), r = mulberry(77); for (const [per, amp] of [[8, .36], [16, .26], [32, .18], [64, .12], [128, .08]]) { const L = Float32Array.from({ length: per * per }, r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * per / N, v = y * per / N, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (m, n) => L[(n % per) * per + m % per]; t[y * N + x] += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } } return (TILE = t); };
export function mulberry(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (text) => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ---------- one ship
const FLEETS = new Set(['exu', 'jsn', 'nmb', 'uic', 'spc', 'gfd', 'mma']), mods = {}; // The Congress and the Xenoforms have no paint: nothing is loaded and no shader changes
const load = (f) => (mods[f] ??= import(`./livery-${f}.js`).catch((e) => { console.warn('No paint file for', f, e.message); return null; }));
const KIND = (key) => (/^role/.test(key) ? 'role' : /^craft/.test(key) ? 'craft' : /^(fighter|drone)/.test(key) ? 'fighter' : /^(station|colony|yard|def)/.test(key) ? 'station' : 'ship');
const LARGE = [];
const uniforms = (G) => { let u = null; G.traverse((o) => { u ??= o.material?.userData?.u?.uPaint ? o.material.userData.u : null; }); return u; };
export function bare(G) { const u = uniforms(G); if (!u?.uPaint.value) return; u.uPaint.value.dispose(); u.uPaint.value = null; for (const m of u.uPaint.on) { delete m.defines.PAINT; m.needsUpdate = true; } delete G.userData.paint; G.userData.undye?.(); const i = LARGE.findIndex((x) => x.G === G); if (i >= 0) LARGE.splice(i, 1); }
// the marks of one ship of the world: real kills on a Reach ship, robbed ships on a ship of the Spacers Guild. No marks: the hull is clean. s: { name, kills, robbed }
export async function marked(G, [fleet, set, key], s) { const kills = fleet === 'mma' ? s?.kills || 0 : 0, raids = fleet === 'spc' ? s?.robbed || 0 : 0; if (!kills && !raids) { bare(G); return null; } return paintShip(G, { fleet, set, key, name: s.name, seed: hash(s.name || '') % 9973 + 1, kills, raids }); }
export async function paintShip(G, o) {
  if (!FLEETS.has(o.fleet) || o.set === 'K') return null; const mod = await load(o.fleet);
  const L = G.userData, u = uniforms(G); if (!mod?.sheet || !u || !L.parts) return null; const raids = o.fleet === 'spc' ? o.raids || 0 : 0, kills = mod.earned ? o.kills || 0 : 0; if (mod.earned && !kills) { bare(G); return null; } const t0 = performance.now();
  const seed = o.seed ?? 1, big = !!o.big, id = `${o.fleet}-${o.set}-${o.key}-${seed}-${big}-${kills}-${raids}`; if (L.paint?.id === id && u.uPaint.value) { const i = LARGE.findIndex((x) => x.G === G); if (i >= 0) LARGE.push(...LARGE.splice(i, 1)); /* it is in use: not the oldest one any more */ return L.paint; }
  if (mod.dye) { mod.dye(L.parts, { key: o.key, seed: o.seed ?? 1 }); L.undye = () => mod.dye(L.parts, null); } const Q = (L.survey ??= survey(L.parts, mod.guns)), { T, mark, lo, hi, D, V, g } = Q, t1 = performance.now();
  if (!L.surveyed) { L.surveyed = true; for (const t of T) { const m = t.M.array; let hit = false; for (let i = 0; i < t.n; i++) if (mark[t.at + i]) { m[i * 12 + 2] = m[i * 12 + 6] = m[i * 12 + 10] = -1; hit = true; } if (hit) t.M.needsUpdate = true; } Q.T = Q.mark = null; }
  // the cells: right side, left side (only when it is drawn), top. Two ways to lay them out; the one with more pixels for a metre wins
  const TW = big ? 2048 : 512, TH = big ? 1024 : 256, own = mod.sides === 'own', low = !!mod.belly, gap = big ? 12 : 4, hs = [D[1], ...(own ? [D[1]] : []), D[2], ...(low ? [D[2]] : [])], sum = hs.reduce((a, b) => a + b), stack = Math.min((TW - gap * 2) / D[0], (TH - gap * (hs.length + 1)) / sum), pair = own ? Math.min((TW - gap * 3) / 2 / D[0], (TH - gap * 3) / (D[1] + D[2])) : 0, px = Math.max(stack, pair), W = Math.round(px * D[0]), cells = [];
  { let y = gap; const add = (view, port, x, h, belly = false) => { cells.push({ view, port, belly, x, y, W, H: Math.max(1, Math.round(px * h)), T: h }); }; add('side', false, gap, D[1]); if (own) { if (pair > stack) add('side', true, gap * 2 + W, D[1]); else { y += cells[0].H + gap; add('side', true, gap, D[1]); } } y += cells[0].H + gap; add('top', false, gap, D[2]); if (low) { const two = pair > stack; if (!two) y += cells.at(-1).H + gap; add('top', true, two ? gap * 2 + W : gap, D[2], true); } }
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const ctx = cv.getContext('2d', { willReadFrequently: true }), base = { px, L: D[0], D: D[1] * px * .5, key: `${o.set}-${o.key}`, set: o.set, name: o.name || L.name || '', role: o.role || L.role || '', kind: KIND(o.key), fleet: o.fleet, seed, big, kills, raids }; base.cls = o.cls || (/^([^:]{3,24}):/.exec(base.role)?.[1] ?? '');
  const boxes = L.parts.filter((p) => p.geo && ['sweep', 'open', 'door', 'hatch', 'core'].includes(p.kind)).map((p) => ({ name: p.o.name || p.kind, b: p.geo.boundingBox ?? (p.geo.computeBoundingBox(), p.geo.boundingBox) })).concat((L.mouths || []).map((m) => ({ name: m.name || m.kind, b: { min: { x: m.p.x - m.r, y: m.p.y - m.r, z: m.p.z - m.r }, max: { x: m.p.x + m.r, y: m.p.y + m.r, z: m.p.z + m.r } } })));
  const girth = (q) => { let n = 0; for (const R of V) for (let y = 0, x = Math.min(R.w - 1, Math.round(q * R.w)); y < R.h; y++) n += R.land[y * R.w + x]; return n; };
  const area = [0, 2].map((i) => V[i].land.reduce((a, b) => a + b, 0));
  for (const c of cells) { const side = c.view === 'side', R = V[side ? +c.port : 2 + c.belly], f = px * g; // f: pixels of the sheet for one cell of the depth picture
    const s = { ...base, view: c.view, port: c.port, belly: c.belly, W: c.W, H: c.H, T: c.T, rnd: mulberry(hash(`${base.key}/${seed}`)), boxes: boxes.map(({ name, b }) => ({ name, x: (b.min.x - lo[0]) * px, y: (side ? hi[1] - b.max.y : b.min.z - lo[2]) * px, w: (b.max.x - b.min.x) * px, h: (side ? b.max.y - b.min.y : b.max.z - b.min.z) * px })) };
    s.girth = girth; s.share = area[side ? 0 : 1] / (area[0] + area[1] || 1);
    s.plate = { w: R.w, h: R.h, at: (x, y) => { const i = Math.round(x / f), j = Math.round(y / f); return i >= 0 && j >= 0 && i < R.w && j < R.h && !!R.land[j * R.w + i]; } };
    let m = null; Object.defineProperty(s, 'mask', { get() { if (m) return m; m = new ImageData(c.W, c.H); for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) if (R.body[Math.min(R.h - 1, Math.round(y / f)) * R.w + Math.min(R.w - 1, Math.round(x / f))]) m.data[(y * c.W + x) * 4 + 3] = 255; return m; } });
    s.clip = (k) => { const q = document.createElement('canvas'); q.width = c.W; q.height = c.H; q.getContext('2d').putImageData(s.mask, 0, 0); k.save(); k.globalCompositeOperation = 'destination-in'; k.drawImage(q, 0, 0); k.restore(); };
    s.word = (k, cx, fn) => { if (!c.port) return fn(k); k.save(); k.translate(cx * 2, 0); k.scale(-1, 1); fn(k); k.restore(); };
    let A0, B0, A1, B1, X; s.place = (ratio, q = {}) => { const t = q.twin && !side; if (t) { A1 ??= sums(V[2].land.map((v, i) => v & V[3].land[i]), R.w, R.h); B1 ??= sums(V[2].step.map((v, i) => v | V[3].step[i]), R.w, R.h); } else { A0 ??= sums(R.land, R.w, R.h); B0 ??= sums(R.step, R.w, R.h); } const A = t ? A1 : A0, B = t ? B1 : B0; if (q.clear && !X) { const z = new Uint8Array(R.w * R.h); for (const b of s.boxes) for (let y = Math.max(0, Math.floor(b.y / f)); y <= Math.min(R.h - 1, (b.y + b.h) / f); y++) for (let x = Math.max(0, Math.floor(b.x / f)); x <= Math.min(R.w - 1, (b.x + b.w) / f); x++) z[y * R.w + x] = 1; X = sums(z, R.w, R.h); }
      const max = Math.min(R.h, (q.max ?? 1e9) / f, R.w / ratio), min = Math.max(1.2, (q.min ?? 0) / f), pull = q.pull ?? .5, pad = q.pad ?? .14; let best = null; for (let h = max; h >= min; h *= .88) { const w = h * ratio, st = Math.max(1, h * .16), e = h * pad; for (let y = 0; y + h <= R.h; y += st) for (let x = (q.from ?? 0) * R.w; x + w <= R.w; x += Math.max(st, w * .03)) { const x0 = Math.max(0, x - e | 0), y0 = Math.max(0, y - e | 0), x1 = Math.min(R.w, Math.ceil(x + w + e)), y1 = Math.min(R.h, Math.ceil(y + h + e)); const n = (x1 - x0) * (y1 - y0), on = A(x0, y0, x1, y1) / n; if (on < (q.cover ?? .985)) continue; if (B(x0, y0, x1, y1) > (q.steps ?? .16) * (x1 - x0)) continue; if (q.clear && X(x0, y0, x1, y1) > 0) continue; const far = (q.x == null ? 0 : Math.abs((x + w / 2) / R.w - q.x)) + (q.y == null ? 0 : Math.abs((y + h / 2) / R.h - q.y)), v = h * (1 - Math.min(.98, pull * far * 1.6)); if (!best || v > best.v) best = { v, x: x * f, y: y * f, w: w * f, h: h * f }; } if (best && h < best.v) break; } return best; };
    ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y, c.W, c.H); ctx.clip(); ctx.translate(c.x, c.y); mod.sheet(ctx, s); ctx.restore(); c.R = R; c.f = f; }
  const t2 = performance.now(), F = { rough: .5, metal: .08, wear: .3, ...(typeof mod.finish === 'function' ? mod.finish(base) : mod.finish) }, img = ctx.getImageData(0, 0, TW, TH).data; cv.width = cv.height = 1;
  // old paint: gone at the edges of the hull and in small chips, thin in wide patches and along streaks. Then the color is multiplied by its cover, so that small sizes have no dark rim
  const N = tile(), fine = Math.min(4, Math.max(.6, 128 / Math.max(3, px * .5) / 64)), wide = Math.min(1, 24 / Math.max(24, px * 10)); for (const c of cells) for (let y = 0; y < c.H; y++) { const gy = Math.min(c.R.h - 1, Math.round(y / c.f)); for (let x = 0; x < c.W; x++) { const i = ((c.y + y) * TW + c.x + x) * 4, a = img[i + 3]; if (!a) continue;
    const n1 = N[((y * fine | 0) & 255) * 256 + ((x * fine | 0) & 255)], n2 = N[(((y + 91) * wide | 0) & 255) * 256 + (((x + 37) * wide | 0) & 255)], n3 = N[((y * 1.7 | 0) & 255) * 256 + ((x * .06 | 0) & 255)], jx = Math.round((n1 - .5) * 5), e = c.R.edge[gy * c.R.w + Math.min(c.R.w - 1, Math.max(0, Math.round(x / c.f) + jx))] / 10;
    const chip = n1 * .7 + n2 * .3 + e * .13 * (.4 + F.wear) - (.74 - F.wear * .11), gone = chip > 0 ? Math.min(1, chip * 40) : 0, thin = 1 - F.wear * (.55 * Math.max(0, n2 - .42) * 2 + .5 * Math.max(0, n3 - .5) * 2), k = a * (1 - gone) * Math.max(.2, thin), q = k / 255 * (1 - F.wear * .35 * (1 - n2)); img[i] *= q; img[i + 1] *= q; img[i + 2] *= q; img[i + 3] = k; } }
  const t = new THREE.DataTexture(new Uint8Array(img.buffer), TW, TH, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; if (!o.keep) t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; // the picture lives on the graphics card only
  const was = u.uPaint.value; was?.dispose(); u.uPaint.value = t; if (!u.uPaint.free) { u.uPaint.free = true; u.uAO.value.addEventListener('dispose', () => { bare(G); }); }
  const sx = px / TW, sy = px / TH, at = (c) => new THREE.Vector4(sx, c.view === 'side' ? -sy : sy, c.x / TW - lo[0] * sx, c.view === 'side' ? c.y / TH + hi[1] * sy : c.y / TH - lo[2] * sy), a = at(cells[0]), top = at(cells.find((c) => c.view === 'top')), under = low ? at(cells.at(-1)) : top.clone(); if (!low) { under.y = -sy; under.w = top.w + (lo[2] + hi[2]) * sy; } let b = own ? at(cells[1]) : a.clone(); if (!own && mod.sides !== 'same') { b.x = -sx; b.z = cells[0].x / TW + hi[0] * sx; } u.uPa.value = [a, b, top, under];
  const [r0, r1] = [F.rough].flat(); u.uPf.value.set(r0, r1 ?? r0, F.metal, F.wear); u.uLeaf.value = F.leaf ? 1 : 0; if (!was) for (const m of u.uPaint.on) { m.defines.PAINT = 1; m.needsUpdate = true; }
  // at most two ships keep the large picture. The oldest one gets a small one again
  { const i = LARGE.findIndex((x) => x.G === G); if (i >= 0) LARGE.splice(i, 1); if (big) LARGE.push({ G, o: { ...o, big: false } }); if (LARGE.length > 2) { const x = LARGE.shift(); const was = x.G.userData.paint?.id; if (was) load(x.o.fleet).then(() => { if (x.G.userData.paint?.id === was) paintShip(x.G, x.o); }); } }
  const end = performance.now(); return (L.paint = { id, seed, px, bytes: TW * TH * 4 * 4 / 3, ms: { survey: t1 - t0, draw: t2 - t1, wear: end - t2, all: end - t0 } }); }
