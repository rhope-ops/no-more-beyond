// Space colonies: the parts that all of them share. One unit of a colony model is 10 m (KM units are one kilometre), so a colony of 40 km fits the same camera, light and stars as a ship.
// The hard structure comes from the kit. Land, glass and traffic are extra meshes with their own cheap shaders: dress() adds them to the parts that they turn with.
import { M } from './kit.js';
import { THREE } from './stage.js';
export { M };
export const UNIT = 10, KM = 1000 / UNIT, TAU = Math.PI * 2;
export const LIT = [1, 0, .75, 0], DIM = [1, 0, .32, 0], SOFT = [1, 0, .16, 0];
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- structure
// a plain block: a quarter of the cost of a bevelled one
export const bx = (k, x, y, z, l, h, w, col = 'hull', mat = M.hull) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
// a habitat that turns for g at the radius r (in units). The real radius is ten times that
export const hab = (k, x, r, g, fn, way = 1) => { k.info.spin ??= [r * UNIT, g]; return k.spin(x, r, g / UNIT, fn, way); };
// part of a cylinder wall: from x0 to x1, radius R (middle), thickness t, a0 and arc in turns from the top
export const wall = (k, x0, x1, R, t, col = 'hull', mat = M.hull, a0 = 0, arc = 1, n = 120) => k.ring((x0 + x1) / 2, R, t / 2, (x1 - x0) / 2, col, mat, { a0, arc, n: Math.max(3, Math.round(n * arc)) });
// a surface turned round x. line: [[x, r], ...]; its left side is the outside. Smooth round the axis, flat along the line. close: the line is a closed loop
export const lathe = (k, line, o = {}) => { const a0 = (o.a0 || 0) * TAU, arc = (o.arc ?? 1) * TAU, n = Math.max(3, Math.round((o.n || 120) * (o.arc ?? 1))), c = k.c(o.col || 'hull'), mat = o.mat || M.hull, L = o.close ? [...line, line[0]] : line, C = Array.from({ length: n + 1 }, (_, j) => [Math.cos(a0 + arc * j / n), Math.sin(a0 + arc * j / n)]);
  const T = L.slice(1).map(([x, r], i) => { const d = [x - L[i][0], r - L[i][1]], m = Math.hypot(...d) || 1; return [-d[1] / m, d[0] / m]; }), at = (i, j) => V(L[i][0], L[i][1] * C[j][0], L[i][1] * C[j][1]), nor = (t, j) => V(t[0], t[1] * C[j][0], t[1] * C[j][1]);
  for (let i = 0; i + 1 < L.length; i++) { const e = T[i], f = (q) => { if (!o.soft || !q) return e; const m = Math.hypot(e[0] + q[0], e[1] + q[1]) || 1; return [(e[0] + q[0]) / m, (e[1] + q[1]) / m]; }, u = f(T[i - 1]), w = f(T[i + 1]); for (let j = 0; j < n; j++) k.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), c, mat, [nor(u, j), nor(u, j + 1), nor(w, j + 1), nor(w, j)]); } return k; };
// a wall with a thickness t on the outside of a line, closed on all sides
export const shell = (k, line, t, o = {}) => { const n = line.length, off = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / m * t, p[1] + (b[0] - a[0]) / m * t]; });
  lathe(k, off, o); lathe(k, [...line].reverse(), { ...o, col: o.inner || o.col, mat: o.imat || o.mat }); lathe(k, [line[0], off[0]], { ...o, soft: 0, col: o.edge || o.col }); lathe(k, [off[n - 1], line[n - 1]], { ...o, soft: 0, col: o.edge || o.col });
  if ((o.arc ?? 1) < .999) { const c = k.c(o.edge || o.col || 'hull'); for (const [a, f] of [[o.a0 || 0, 1], [(o.a0 || 0) + o.arc, 0]]) { const p = ([x, r]) => V(x, r * Math.cos(a * TAU), r * Math.sin(a * TAU)); for (let i = 0; i + 1 < n; i++) f ? k.quad(p(line[i]), p(off[i]), p(off[i + 1]), p(line[i + 1]), c, o.mat || M.hull) : k.quad(p(line[i + 1]), p(off[i + 1]), p(off[i]), p(line[i]), c, o.mat || M.hull); } } return k; };
// a part of a ball or of a rounded end as a line: from angle a to b (turns, 0 = the +x pole), radius R, centre x, sx = stretch along x
export const dome = (x, R, a, b, n, sx = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * TAU; return [x + Math.cos(t) * R * sx, Math.max(.01, Math.sin(t) * R)]; });
// fn(k) at the angle a (turns) and radius r. Inside, +y points away from the axis. inward: +y points to the axis
export const spoke = (k, a, r, fn, inward) => k.at(0, 0, 0, (q) => q.at(0, r, 0, fn, inward ? Math.PI : 0), a * TAU);
// buildings on the inner floor of a turning habitat, in towns: dense and high in the middle, low at the edge. at: list of [x, a (turns), size]
export const towns = (k, r, at, n, o = {}) => { const C = o.cols || ['hull', 'hull2', 'tank'], h = o.h || 14, w = o.w || 6; for (const [X, a, s] of at) for (let i = 0; i < n; i++) { const d = Math.sqrt(k.r()) * s, t = k.r() * TAU, f = 1 - d / s, x = X + Math.cos(t) * d, b = a + Math.sin(t) * d / (r * TAU), H = h * (.18 + f * f * k.rand(.3, 1.2)), q = w * k.rand(.5, 1.2);
  spoke(k, b, r, (p) => { bx(p, x, H / 2, 0, q, H, q * k.rand(.7, 1.3), C[Math.floor(k.r() * C.length)], M.win); if (f > .45 && i % 4 === 0) bx(p, x, H + .5, 0, q * .5, 1, q * .5, 'window', LIT); }, true); } return k; };
// blocks, pipes and lit slots on the outside of a round hull: they give the eye its scale
export const crust = (k, x0, x1, r, n, s, o = {}) => { for (let i = 0; i < n; i++) { const x = k.rand(x0, x1), a = (o.a0 || 0) + k.r() * (o.arc ?? 1), t = k.r(), l = s * k.rand(.4, 1.8); spoke(k, a, r, (p) => { if (t < .5) bx(p, x, s * .1, 0, l, s * k.rand(.2, .6), s * k.rand(.3, 1.2), t < .2 ? 'dark' : 'hull2'); else if (t < .72) bx(p, x, s * .07, 0, l * 3.2, s * .16, s * .16, 'dark', M.bare); else if (t < .9) bx(p, x, s * .08, 0, s * .16, s * .22, l * 2.4, 'hull2', M.bare); else bx(p, x, s * .06, 0, l * .7, s * .16, s * .1, 'window', LIT); }, o.inward); } return k; };
// a row of small lights round a hull
export const beads = (k, x, r, n, s, col = 'window', a0 = 0, arc = 1, mat = LIT) => { for (let i = 0; i < n; i++) spoke(k, a0 + (i + .5) / n * arc, r, (p) => bx(p, x, 0, 0, s, s, s, col, mat)); return k; };
export const beam = (k, a, b, r, col = 'dark', mat = M.bare, n = 4) => k.strut(a, b, r, col, mat, n);
// a ship at work or at a dock, l units long. Three shapes, so a port is not a row of copies
export const boat = (k, x, y, z, l, o = {}) => k.at(x, y, z, (q) => { const h = l * .13, t = o.kind ?? Math.floor(q.r() * 3); if (t === 0) { bx(q, -l * .1, 0, 0, l * .7, h, h, 'hull'); q.loft([[l * .25, h * .6, h * .6], [l * .5, h * .2, h * .2]], 'oct', 'hull2', M.hull); bx(q, -l * .15, h * .7, 0, l * .4, h * .5, h * .8, 'c1'); bx(q, -l * .05, -h * .7, 0, l * .3, h * .5, h * .8, 'c2'); }
  else if (t === 1) { q.loft([[-l * .4, h * .4, h * .4], [-l * .3, h * .7, h * .6], [l * .2, h * .6, h * .5], [l * .5, h * .1, h * .1]], 'oct', 'hull', M.hull); bx(q, -l * .1, 0, 0, l * .12, h * .2, h * 3.4, 'rad', M.plain); } else { bx(q, 0, 0, 0, l * .9, h * .3, h * .3, 'dark', M.bare); for (const e of [-.25, 0, .25]) bx(q, l * e, 0, 0, l * .2, h * 1.1, h * 1.1, e ? 'c1' : 'c3'); q.loft([[l * .4, h * .5, h * .5], [l * .5, h * .3, h * .3]], 'oct', 'hull', M.hull); }
  q.cyl(-l * .52, -l * .42, h * .45, h * .3, 0, 0, 'dark', M.bare, 'hex'); bx(q, -l * .525, 0, 0, l * .01, h * .5, h * .5, 'engine', LIT); bx(q, l * .3, h * .55, 0, l * .06, h * .1, h * .5, 'window', LIT); }, o.rx || 0, o.ry || 0, o.rz || 0);
// a comb of piers with ships, out along +y from (x, 0, z)
export const quay = (k, x, y, z, len, n, s, o = {}) => k.at(x, y, z, (q) => { q.at(0, 0, 0, (p) => p.truss(0, len, s * .32, 0, 0, 'truss', s * .025, s * .6), 0, 0, Math.PI / 2); q.box(0, len, 0, s * .5, s * .3, s * .5, 'hull', M.win); for (let i = 0; i < n; i++) { const h = len * (i + .8) / (n + .3), e = i % 2 ? 1 : -1; bx(q, 0, h, e * s * .45, s * .1, s * .1, s * .8, 'hull2', M.bare); bx(q, 0, h, e * s * .5, s * .03, s * .16, s * .03, 'beacon', LIT); if (q.r() < .85) boat(q, 0, h + s * .1, e * s * .95, s * q.rand(.7, 1.15), { ry: o.ry || 0 }); } }, o.rx || 0, 0, o.rz || 0);
// a tower crane that stands on +y and holds a plate
export const lift = (k, x, y, z, s, a = 0, o = {}) => k.at(x, y, z, (q) => { q.at(0, 0, 0, (p) => p.truss(0, s, s * .08, 0, 0, 'truss', s * .008, s * .13), 0, 0, Math.PI / 2); q.truss(-s * .3, s * .85, s * .06, s, 0, 'truss', s * .007, s * .12); bx(q, -s * .26, s * .97, 0, s * .12, s * .1, s * .12, 'dark'); beam(q, [0, s * 1.2, 0], [s * .8, s * 1.03, 0], s * .006); beam(q, [0, s * 1.2, 0], [-s * .28, s * 1.03, 0], s * .006); beam(q, [0, s, 0], [0, s * 1.2, 0], s * .012); bx(q, 0, s * 1.02, 0, s * .1, s * .08, s * .1, 'trim', M.haz); const r = s * (o.reach || .7); beam(q, [r, s * .98, 0], [r, s * .62, 0], s * .004); bx(q, r, s * .6, 0, s * .26, s * .03, s * .2, o.col || 'hull', M.hull); bx(q, r, s * .99, 0, s * .03, s * .03, s * .03, 'beacon', LIT); }, 0, a, 0);
// a scaffold grid on a curved wall: rings and bars, with lamps at the crossings
export const scaffold = (k, x0, x1, r, a0, arc, nx, na, t, o = {}) => { for (let i = 0; i <= nx; i++) k.ring(x0 + (x1 - x0) * i / nx, r, t, t, o.col || 'truss', M.bare, { a0, arc, n: Math.max(4, Math.round(na * 2)) }); for (let j = 0; j <= na; j++) spoke(k, a0 + arc * j / na, r, (p) => { bx(p, (x0 + x1) / 2, 0, 0, x1 - x0, t * 1.4, t * 1.4, o.col || 'truss', M.bare); if (j % 2) bx(p, x0 + (x1 - x0) * k.r(), t * 1.6, 0, t * 1.6, t * 1.2, t * 1.6, 'window', LIT); }); return k; };
// a yard for material: stacked plates, bars and tanks on a frame, l x w, flat at y = 0
export const stock = (k, x, y, z, l, w, s, o = {}) => k.at(x, y, z, (q) => { for (const e of [-1, 1]) { q.truss(-l / 2, l / 2, s * .3, 0, e * w / 2, 'truss', s * .025, s * .6); } q.row(Math.max(2, Math.round(l / s / 2)), -l / 2, l / 2, (u) => bx(q, u, 0, 0, s * .12, s * .12, w, 'dark', M.bare)); const n = Math.round(l * w / s / s * .55); for (let i = 0; i < n; i++) { const a = q.rand(-.45, .45) * l, b = q.rand(-.42, .42) * w, t = q.r(); if (t < .5) bx(q, a, s * .22, b, s * 1.2, s * q.rand(.2, .5), s * .8, ['c1', 'c2', 'c3', 'hull'][i % 4]); else if (t < .8) for (const e of [-.2, 0, .2]) bx(q, a, s * .2, b + e * s, s * 2, s * .1, s * .1, 'hull2', M.bare); else q.cyl(a - s * .4, a + s * .4, s * .22, s * .22, s * .3, b, 'tank', M.hull, 'oct'); } }, o.rx || 0, o.ry || 0, o.rz || 0);

// ---------- things that dress() makes: each is kept with the part and the place that it belongs to
const keep = (k, kind, o) => { (k.info.extra ??= []).push({ kind, part: k.cur, m: k.m.clone(), ...o }); return k; };
// Land. line: [[x, r], ...] turned round x from a0 over arc (turns), seen from the side `face` (1: from the axis, -1: from outside). flat: [x0, x1, z0, z1] at y = 0, seen from above
// day: light, sea: water level 0..1, town: how much of it is city, zone: 0 the same light everywhere, 1 one half has night. tone, wood, field: colours. tile: size of the largest forms
export const land = (k, line, o = {}) => keep(k, 'land', { line, a0: 0, arc: 1, face: 1, ...o });
export const glass = (k, line, o = {}) => keep(k, 'glass', { line, a0: 0, arc: 1, face: 1, ...o });
// ships as moving lights: n of them on lines between two boxes. way: [[from], [to], spread]
export const traffic = (k, way, n, o = {}) => keep(k, 'traffic', { way, n, ...o });
// welding: lights that flicker near the given places
export const sparks = (k, at, s) => keep(k, 'sparks', { at, s });

const NOISE_N = 64; let vol;
export function noise() { // a small volume that tiles: r and g soft fractal noise, b plain noise, a hard ridges
  if (vol) return vol; const N = NOISE_N, d = new Uint8Array(N ** 3 * 4); let q = 4711; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647), sum = [new Float32Array(N ** 3), new Float32Array(N ** 3), new Float32Array(N ** 3), new Float32Array(N ** 3)];
  const add = (ch, per, amp, ridge) => { const L = Float32Array.from({ length: per ** 3 }, rnd), i0 = [], i1 = [], w = []; for (let i = 0; i < N; i++) { const x = i * per / N, f = x - Math.floor(x); i0.push(Math.floor(x)); i1.push((Math.floor(x) + 1) % per); w.push(f * f * (3 - 2 * f)); } const S = sum[ch]; for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) { const a = i0[z] * per * per, b = i1[z] * per * per, c = i0[y] * per, e = i1[y] * per, wz = w[z], wy = w[y]; for (let x = 0; x < N; x++, o++) { const m = (r) => L[r + i0[x]] + (L[r + i1[x]] - L[r + i0[x]]) * w[x], p = m(a + c), u = m(a + e), r = m(b + c), t = m(b + e), g = p + (u - p) * wy, h = r + (t - r) * wy, v = g + (h - g) * wz; S[o] += amp * (ridge ? 1 - Math.abs(v * 2 - 1) : v); } } };
  for (const [ch, l, ridge] of [[0, [4, 8, 16, 32]], [1, [4, 8, 16, 32]], [2, [32]], [3, [4, 8, 16], 1]]) { const all = l.reduce((s, _, i) => s + .55 ** i, 0); l.forEach((per, i) => add(ch, per, .55 ** i / all, ridge)); }
  for (let c = 0; c < 4; c++) { const S = sum[c]; let lo = 1, hi = 0; for (const v of S) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < S.length; i++) d[i * 4 + c] = (S[i] - lo) / (hi - lo) * 255; }
  vol = new THREE.Data3DTexture(d, N, N, N); vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.minFilter = THREE.LinearMipmapLinearFilter; vol.magFilter = THREE.LinearFilter; vol.generateMipmaps = true; vol.needsUpdate = true; return vol;
}
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const LAND = `precision highp sampler3D;uniform sampler3D uN;uniform float uT,uDay,uSea,uTown,uZone,uTile,uSeed,uHaze;uniform vec3 uTone,uWood,uField,uAir,uLamp;varying vec2 vU;varying vec3 vN,vP;varying float vA;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hill(vec2 p){return texture(uN,vec3(p,uSeed)).r*.72+texture(uN,vec3(p*4.,uSeed+.37)).g*.2+texture(uN,vec3(p*16.,.2)).r*.08;}
void main(){vec2 p=vU/uTile;float h=hill(p),e=.004,px=length(fwidth(p));vec2 g=vec2(hill(p+vec2(e,0.))-h,hill(p+vec2(0.,e))-h)/e;
 float wet=texture(uN,vec3(p*2.,uSeed+.61)).g,riv=abs(texture(uN,vec3(p,uSeed+.8)).g-.5),sea=smoothstep(.012,-.004,h-uSea)+(1.-smoothstep(.006,.014,riv))*step(uSea,h)*step(h,.74);sea=clamp(sea,0.,1.);
 float day=uZone>0.?smoothstep(-.35,.35,cos(vA*6.28318+uSeed*6.)+1.-2.*uZone*.55):1.;
 vec3 c=mix(uTone,uWood,smoothstep(.36,.6,wet));c=mix(c,uWood*.55,smoothstep(.45,.8,texture(uN,vec3(p*8.,.7)).r)*.6);
 vec2 F=p*44.;vec2 fc=floor(F);float fh=h2(fc+uSeed*9.),fm=smoothstep(.5,.4,wet)*smoothstep(.70,.6,h);vec2 fe=min(fract(F),1.-fract(F));float hedge=smoothstep(.02,.07,min(fe.x,fe.y))*1.;
 c=mix(c,mix(uField,uTone*(.6+fh),.5*fh)*(.75+.5*fh)*mix(.6,1.,hedge),fm*clamp(1.3-px*30.,.25,1.));
 c=mix(c,vec3(.34,.32,.29),smoothstep(.70,.86,h)*.8);c=mix(c,vec3(.8,.82,.84),smoothstep(.86,.93,h));c=mix(vec3(.42,.38,.27),c,smoothstep(.0,.02,h-uSea));
 c*=clamp(1.+(g.x*.8+g.y*.5)*.55,.35,1.7);
 float tm=smoothstep(.72-uTown*.36,.84-uTown*.36,texture(uN,vec3(p*1.,uSeed+.13)).r*.6+texture(uN,vec3(p*4.,.5)).g*.4)*(1.-sea);vec2 B=p*150.;vec2 bc=floor(B),bf=fract(B);float bh=h2(bc),fade=clamp(1.5-px*150.*.9,0.,1.);
 float st=1.-smoothstep(.08,.14,min(min(bf.x,1.-bf.x),min(bf.y,1.-bf.y)));vec3 town=mix(vec3(.15,.145,.135)*(.4+bh),vec3(.10),st*fade);c=mix(c,town,tm*(.55+.35*step(.25,bh)));
 vec3 wc=mix(vec3(.020,.055,.075),vec3(.05,.13,.14),smoothstep(-.06,.0,h-uSea));vec3 v=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(v,vN)),3.);wc+=uAir*(.12+.7*f)*day;c=mix(c,wc,sea);
 float cl=.75*smoothstep(.66,.90,texture(uN,vec3(p*1.5+vec2(uT*.0007,0.),uT*.0004+.3)).g*.7+texture(uN,vec3(p*6.,.9)).r*.3);
 vec3 o=c*uDay*(.045+.955*day);o=mix(o,vec3(.82,.86,.9)*uDay*(.05+.8*day),cl*.8);o=mix(o,uAir*uDay*(.03+.8*day),clamp(uHaze*(.25+f),0.,.9));
 float lamps=tm*mix(.16,(st*.55+step(.72,bh)*1.4),fade);o+=uLamp*lamps*mix(1.,.10,day)*1.25;
 gl_FragColor=vec4(o,1.);${OUT}}`;
const CLOCKED = [];
// geometry of a line turned round x, or of a flat field. uv: metres along the line, and round the axis; the round is stretched so that the pattern closes
function sheet(o) {
  const P = [], N = [], T = [], I = [], A = [], t = o.tile || 700; if (o.flat) { const [x0, x1, z0, z1] = o.flat; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { P.push(x, 0, z); N.push(0, 1, 0); T.push(x, z); A.push(.5); } I.push(0, 2, 1, 0, 3, 2); }
  else { const n = Math.max(6, Math.round((o.n || 128) * o.arc)), L = o.line, R = Math.max(...L.map((q) => q[1])), round = Math.max(1, Math.round(TAU * R / t)) * t; let s = 0; for (let i = 0; i < L.length; i++) { const [x, r] = L[i], a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; if (i) s += Math.hypot(x - L[i - 1][0], r - L[i - 1][1]); let nx = b[1] - a[1], ny = -(b[0] - a[0]); const m = Math.hypot(nx, ny) || 1; nx *= o.face / m; ny *= o.face / m; for (let j = 0; j <= n; j++) { const u = o.a0 + o.arc * j / n, c = Math.cos(u * TAU), d = Math.sin(u * TAU); P.push(x, r * c, r * d); N.push(nx, ny * c, ny * d); T.push(s, u * round); A.push(u); } }
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('turn', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return g;
}
const col = (c) => new THREE.Color(c);
const MAKE = {
  land: (o, clock, i) => new THREE.Mesh(sheet(o), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute float turn;varying vec2 vU;varying vec3 vN,vP;varying float vA;void main(){vU=uv;vA=turn;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: LAND,
    uniforms: { uN: { value: noise() }, uT: clock, uDay: { value: o.day ?? .8 }, uSea: { value: o.sea ?? .36 }, uTown: { value: o.town ?? .4 }, uZone: { value: o.zone ?? 0 }, uTile: { value: o.tile || 700 }, uSeed: { value: ((o.seed ?? i) * .137 + .11) % 1 }, uHaze: { value: o.haze ?? .22 }, uTone: { value: col(o.tone || '#6f7f3c') }, uWood: { value: col(o.wood || '#2b4a22') }, uField: { value: col(o.field || '#a08a45') }, uAir: { value: col(o.air || '#7fa4c8') }, uLamp: { value: col(o.lamp || '#ffb765') } } })),
  glass: (o) => { const m = new THREE.Mesh(sheet(o), new THREE.MeshStandardMaterial({ color: o.col || '#8fb0c4', transparent: true, opacity: o.a ?? .12, roughness: .08, metalness: .2, envMapIntensity: 3, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; return m; },
  traffic: (o, clock) => lamps(o.n, clock, 0, (i, r) => { const [a, b, s] = o.way, j = () => (r() - .5) * 2; const p = a.map((x, q) => x + j() * s[q]), e = b.map((x, q) => x + j() * s[q]); return { p, d: e.map((x, q) => x - p[q]), c: i % 5 === 0 ? [.5, 1, .7] : i % 7 === 0 ? [1, .5, .35] : [1, .95, .85], s: o.s || 5, f: 1 / (o.time || 160) * (.6 + r() * .8) }; }),
  sparks: (o, clock) => lamps(o.at.length, clock, 1, (i) => ({ p: o.at[i], d: [0, 0, 0], c: [.7, .85, 1.3], s: o.s, f: 1 })),
};
function lamps(n, clock, weld, fn) { let q = 991 + n; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647), D = { position: [], way: [], tone: [], how: [] }; for (let i = 0; i < n; i++) { const x = fn(i, r); D.position.push(...x.p); D.way.push(...x.d); D.tone.push(...x.c); D.how.push(x.s, x.f, r()); }
  const g = new THREE.BufferGeometry(); for (const k in D) g.setAttribute(k, new THREE.Float32BufferAttribute(D[k], 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: clock }, vertexShader: `attribute vec3 way,tone,how;uniform float uT;varying vec3 vC;void main(){float t=fract(how.z+uT*how.y),k=1.;vec3 p=position+way*smoothstep(0.,1.,t);${weld ? 'float s=floor(uT*11.)+how.z*91.;k=step(.55,fract(sin(s*12.98)*43758.5))*step(.35,fract(sin(floor(uT*.35+how.z*17.)*7.7+how.z*50.)*4375.));' : 'k=.45+1.6*step(.86,fract(uT*.9+how.z*7.));k*=smoothstep(0.,.04,t)*smoothstep(1.,.96,t);'}vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(how.x*projectionMatrix[1][1]*900./-v.z,1.6,${weld ? '26.' : '7.'});vC=tone*k;}`, fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC*(pow(1.-d,2.)*1.2+smoothstep(.4,.0,d)*1.4),1.);}' })); m.frustumCulled = false; m.renderOrder = 3; return m; }
// adds the land, the glass and the lights to a built colony. After this, its clock drives them
export function dress(G) {
  const u = G.userData, clock = { value: 0 }; (u.info.extra || []).forEach((o, i) => { const m = MAKE[o.kind](o, clock, i); m.matrixAutoUpdate = false; m.matrix.copy(o.m); m.raycast = () => {}; o.part.node.add(m); });
  const step = u.step; u.step = (dt, run, jump) => { const b = step(dt, run, jump); clock.value = u.st.t; return b; }; u.unit = UNIT; u.colony = true; return G;
}
