// Makes the effects of show-weapons-kit.js (class Fx) as good as the ones of fx-kit.js. The films do not change: gas, strike, muzzle, boil, sparks, puff and glow keep their names and arguments.
//   film():  const vfx = fine(fx, { scene, cam, sun, ships });  then show vfx.pane.scene with vfx.pane.cam
//   a Film with an Fx: better(f) finds it and calls finer()
import { THREE, V, HEAT, NOISE, OVER, SAFE, volume, heat } from './fx-core.js';
import { DEPTH } from './fx-pane.js';
import { FX } from './fx-kit.js';
import { hotHull } from './fx-fire.js';
import { skin } from './fx-shield.js';
import { streaks } from './fx-beam.js';
import { debris } from './fx-hull.js';
import { solidShip } from './fx-bounce.js';

const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, H = V(), W = V();
// kinds as before. 0 glow: a small hard middle and a wide weak edge, as light in a lens. 1 lit gas: a short march through a ball of thin threads. 2 ring. 3 flash
const PUFF_V = 'attribute vec4 iP,iC;attribute vec2 iK;varying vec2 vU,vK;varying vec4 vC;varying vec3 vQ;varying float vS;void main(){vec4 p=viewMatrix*vec4(iP.xyz,1.);vU=vec2(position.x*2.-1.,position.y);float m=max(iP.w,-p.z*.0022/projectionMatrix[1][1]);vS=max(iP.w*.7,.02);p.xy+=vU*m;vC=iC*min(1.,(iP.w*iP.w)/(m*m)+.02);vK=iK;vQ=(inverse(viewMatrix)*vec4(p.xyz,0.)).xyz;gl_Position=projectionMatrix*p;}';
const PUFF = `varying vec2 vU,vK;varying vec4 vC;varying vec3 vQ;varying float vS;uniform vec3 uL;${DEPTH}${NOISE}void main(){float r=length(vU);if(r>1.)discard;float dist=length(vQ),z=wall(vQ/dist),a;vec3 c=vC.rgb;bool gas=vK.x>.5&&vK.x<1.5;
 if(gas){float h=sqrt(1.-r*r),s=0.,l=0.,ij=fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)));vec3 o=vec3(vK.y*7.,vK.y*3.,vK.y*11.);for(float i=0.;i<4.;i++){float q=((i+ij)/4.*2.-1.)*h;vec3 p=vec3(vU,q);float e=max(0.,1.-dot(p,p));vec3 u=p*.23+o;float n=T(u).r,m=T(u*2.7+.4).a,n2=T(u+uL*.05).r,rr=dot(p,p),k=e*smoothstep(.34+.3*rr,.66+.3*rr,n*.6+m*.44)*(1.-rr*.5);s+=k;l+=k*(.32+max(-.25,(n-n2)*4.));}a=1.-exp(-s*h*.95);c*=l/max(s,1e-3)*1.25;}
 else if(vK.x<.5)a=(.05/(.05+r*r)-.0476)*(1.-r*r)*1.25;else if(vK.x<2.5)a=exp(-pow((r-.86)*22.,2.))*.7;else a=(.02/(.02+r*r)-.0196)*(1.-r)*1.5;
 gl_FragColor=vec4(c*a,clamp(vC.a*a,0.,1.)*(gas?.55:1.))*smoothstep(0.,1.,clamp((z-dist)/vS+.5,0.,1.));${SAFE}}`;
const PALE = [.9, .95, 1], ARC = [.75, 1, 1.5];

export function finer(fx, { vfx }) {
  if (fx.vfx) return vfx; fx.vfx = vfx;
  const { gas, blasts } = vfx, mat = new THREE.ShaderMaterial({ ...OVER, depthTest: false, uniforms: { ...vfx.pane.share, uL: fx.pm.uniforms.uL, uN: { value: volume() } }, vertexShader: PUFF_V, fragmentShader: PUFF });
  // the noise in a beam runs with the clock of the wall: a pure film has no clock of its own
  const now = { value: 0 }, lines = streaks(fx, now);
  fx.p.material = mat; fx.p.removeFromParent(); vfx.pane.gas.add(fx.p);
  // drops of metal: thin, white when new, then orange, then a dark red
  const drop = (x, y, z, ax, ay, az, w, T, f) => { heat(T, H); const k = Math.min(1, 7 / (H.x + 1e-3)) * f; fx.line(ax, ay, az, x, y, z, w * .3, w, H.x * k, H.y * k, H.z * k, 0, 1); };
  fx.sparks = (p, d, a, o) => { if (a < 0 || a > o.life) return; const own = o.c && o.c[2] > o.c[0] * .5 ? o.c : null; for (let i = 0; i < o.n; i++) { const s = (o.seed || 1) * 977 + i * 5, li = o.life * (.25 + .75 * rnd(s + 2)); if (a > li) continue;
    const w = fx.way(d, s, o.wide ?? .7), v = o.v * (.12 + .88 * rnd(s + 3) ** 2), q = 1 - a / li, x = a * v, y = x - Math.min(a, (o.tail ?? .05) * (.35 + .8 * rnd(s + 7))) * v, f = (o.gain ?? 1) * Math.min(1, q * 3), wd = o.w * (.3 + .55 * rnd(s + 6) ** 2);
    if (own) fx.line(p.x + w.x * y, p.y + w.y * y, p.z + w.z * y, p.x + w.x * x, p.y + w.y * x, p.z + w.z * x, wd * .3, wd, own[0] * f * q, own[1] * f * q, own[2] * f * q, 0, 1); else drop(p.x + w.x * x, p.y + w.y * x, p.z + w.z * x, p.x + w.x * y, p.y + w.y * y, p.z + w.z * y, wd, (2.9 + .5 * rnd(s + 8)) * (.42 + .58 * q), f * .8); } };
  // gas: a real cone, or a shell when it goes to all sides
  const G = { color: [1, 1, 1] };
  fx.gas = (p, d, a, o) => { const wide = o.wide ?? .5, all = wide > 1, k = (o.k ?? .5) * (o.gain ?? 1), c = o.c || PALE, m = Math.max(c[0], c[1], c[2], .01); G.r = Math.max(.02, o.s); G.v = o.v * (all ? .8 : 1.15); G.angle = all ? 3.2 : Math.max(.09, Math.min(1.2, wide * .95)); G.life = o.life; G.dur = Math.max(.12, o.dur || 0); G.amount = k * (all ? 34 : 46) * (o.dur ? .7 : 1.3); for (let i = 0; i < 3; i++) G.color[i] = c[i] / m * .95; G.seed = o.seed || 1; G.glow = o.glow || 0; G.reachMax = (o.v * .8 + o.grow) * o.life; gas.now(p, d, a, G); };
  const flash = (p, s, a, fall, r = 1, g = .9, b = .72) => { const f = Math.exp(-a * fall); if (f < .02) return; fx.puff(p.x, p.y, p.z, s * 3, r * 2.6 * f, g * 2.6 * f, b * 2.6 * f, 0, 0); fx.puff(p.x, p.y, p.z, s, r * 9 * f, g * 9 * f, b * 9 * f, 0, 3); };
  // plasma of a railgun: a flash of two or three frames, a narrow blue-white tongue, then a wide thin breath of gas
  const M1 = { r: 1, angle: .13, dur: .05, life: .45, color: [1, 1, 1], amount: 30 }, M2 = { r: 1, angle: .75, dur: .06, life: 1.3, color: [.8, .85, 1], amount: 10 }, S1 = { n: 34, wide: .2, life: .5, tail: .05, seed: 5 };
  fx.muzzle = (p, d, a, s, c = ARC) => { if (a < 0 || a > 1.6) return; const m = Math.max(c[0], c[1], c[2]), r = c[0] / m, g = c[1] / m, b = c[2] / m; flash(p, s * .9, a, 44, r, g, b); M1.r = s * .3; M1.v = s * 46; M1.glow = 4.4 * Math.exp(-a * 5); M1.color[0] = r; M1.color[1] = g; M1.color[2] = b; gas.now(p, d, a, M1); M2.r = s * .34; M2.v = s * 13; M2.glow = 2.6 * Math.exp(-a * 8); gas.now(p, d, a, M2); S1.v = s * 40; S1.w = s * .03; fx.sparks(p, d, a, S1); if (a < .3) vfx.lamp(W.copy(p).addScaledVector(d, s * .6), s * s * 700 * Math.exp(-a * 22), r, g, b); };
  const SK = { n: 90, wide: .8, life: 1.8, tail: .06 }, SP = { n: 40, wide: .7 }, B1 = { d: V(), heat: 2.6, grow: 4.4, dust: .7, gas: .8, shell: 1 }, SG = { angle: .62, dur: .15, life: 2.6, color: [.95, .9, .84] };
  fx.strike = (p, n, a, s, seed = 1) => { if (a < 0) return; flash(p, s * .9, a, 26); SK.v = s * 24; SK.w = s * .026; SK.seed = seed; fx.sparks(p, n, a, SK); B1.d.copy(n); B1.seed = seed; B1.life = 1.5 + Math.min(2, s * .05); blasts.now(W.copy(p).addScaledVector(n, s * .12), s * .42, a, B1); SG.r = s * .22; SG.v = s * 9; SG.amount = 16; SG.seed = seed + 3; gas.now(p, n, a, SG); SP.v = s * 4.2; SP.s = s * .42; SP.seed = seed + 5; fx.plates(p, n, a, SP); };
  // a beam that stands on metal: a white-hot pool, drops, and a steady plume that the pool lights
  const BG = { angle: .5, dur: 1e6, life: 1.2, color: [1, .93, .85] };
  fx.boil = (p, n, t, k, s, on, seed = 9) => { if (!(on > 0) || k < 0) return; const f = on * (.82 + .18 * Math.sin(t * 61) * Math.sin(t * 37)); fx.puff(p.x, p.y, p.z, s * (1.1 + .5 * Math.min(1, k * 1.6)), 1.3 * f, .7 * f, .3 * f, 0, 0); fx.puff(p.x, p.y, p.z, s * .3, 6 * f, 5.2 * f, 4.2 * f, 0, 3); BG.r = s * .2; BG.v = s * 11; BG.amount = 6 * on; BG.glow = 1.3; BG.seed = seed; gas.now(p, n, k, BG); vfx.lamp(W.copy(p).addScaledVector(n, s * .6), s * s * 200 * f, 1, .72, .45);
    for (let i = 0; i < 60; i++) { const li = .4 + rnd(i * 3 + seed) * 1.1, u = (t + rnd(i * 7 + seed) * li) % li; if (k < u) continue; const w = fx.way(n, i * 17 + Math.floor((t - u) / li) * 53 + seed, .85), v = s * (3 + 16 * rnd(i + seed + 40) ** 2), q = 1 - u / li, x = v * u, y = x - Math.min(u, .045) * v; drop(p.x + w.x * x, p.y + w.y * x, p.z + w.z * x, p.x + w.x * y, p.y + w.y * y, p.z + w.z * y, s * .03 * (.4 + rnd(i + 5)), 3.2 * (.45 + .55 * q), on * Math.min(1, q * 4)); } };
  // plates: no glow sprites on them
  const plates = fx.plates.bind(fx), PL = {}; fx.plates = (p, d, a, o) => { Object.assign(PL, o); PL.hot = 0; fx.heatNow = o.hot ? 1.9 * Math.exp(-Math.max(0, a) * .45) : 0; plates(p, d, a, PL); fx.heatNow = 0; };
  const rubble = debris(fx); fx.solids = vfx.solids;
  // rings and black balls of the films are bent space (fx-space.js). A long black line pulls the view to it
  const { folds } = vfx, puff = fx.puff.bind(fx), line = fx.line.bind(fx), RGB = [0, 0, 0], LA = V(), LB = V();
  fx.puff = (x, y, z, s, r, g, b, k = 0, kind = 0, seed) => { if (kind === 2) { RGB[0] = r; RGB[1] = g; RGB[2] = b; folds.wave(LA.set(x, y, z), s, RGB); } else if (kind === 0 && k > .02 && r + g + b < .02) folds.hole(LA.set(x, y, z), s * .8, Math.min(1, k)); else puff(x, y, z, s, r, g, b, k, kind, seed); };
  fx.line = (ax, ay, az, bx, by, bz, w0, w1, r, g, b, k = 0, tail = 0) => { if (k > 1 && !tail) folds.line(LA.set(ax, ay, az), LB.set(bx, by, bz), w0 * 1.3, k); line(ax, ay, az, bx, by, bz, w0, w1, r, g, b, k, tail); };
  const begin = fx.begin.bind(fx), end = fx.end.bind(fx), dispose = fx.dispose.bind(fx); fx.begin = () => { vfx.fresh(); vfx.solids.picture(); begin(); }; fx.end = () => { now.value = performance.now() / 1000 % 600; end(); vfx.step(vfx.w); }; fx.dispose = () => { mat.dispose(); lines.dispose(); rubble.free(); dispose(); if (fx.alone) vfx.free(); };
  return vfx; }
// for a film that has no fx-kit.js yet. ships: things with g (the group) whose burnt places should be torn and hot. parts: what the film keeps, so its shields change too
export function fine(fx, { scene, cam, sun, ships = [], parts = [] }) { const vfx = new FX(scene, cam, { sun, motes: 64, scrap: 4 }); fx.alone = true; for (const s of ships) { hotHull(s.g); if (s.u?.parts) vfx.solids.add(solidShip(s.g, s.u)); } for (const x of parts) if (x?.u?.uHit && x.mat && x.geo) skin(x, vfx); return finer(fx, { vfx }); }
