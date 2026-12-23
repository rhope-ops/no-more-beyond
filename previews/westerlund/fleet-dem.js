// The Demiurges: what they left in space that a person can touch. Two ships that sleep, and three structures. All are works of demi-form.js: one mass, cut into blocks, with one way through it.
// Three or more blocks stay in contact while they slide, so an open work needs no frame, no hinge and no engine that you can see. People gave them names after the parts of a door.
import { work, edged, normal, add } from './demi-form.js';
export const pal = { arms: 'xft', hull: '#8a919b', hull2: '#6b727c', dark: '#15181d', cut: '#39414d', edge: '#c3cad4', core: '#cfe0ff' };
export const look = { wear: 0, plume: '#000000', panel: 14 };
export const langs = { A: ['The Opening', 'One old mass with one exact way through it. Shut, it is a stone. Open, you see the stars on the other side, and they are the wrong stars.'] };
// codes below -10 in the last value of mat: the surface of demi-draw.js, made for a hull that can break (dress)
const COL = ['hull', 'cut', 'dark', 'edge', 'cut'], CODE = [-11, -12, -13, -14, -15], ROUGH = [.42, .2, .7, .22, .16];
export function draw(k, S, e) { for (const F of edged(S, e)) { const n = normal(F), v = F.p.map((p) => new k.V(...p)), c = k.c(COL[F.k]), m = [ROUGH[F.k], .85, 0, CODE[F.k]], N = new k.V(...n); for (let i = 2; i < v.length; i++) k.tri(v[0], v[i - 1], v[i], c, m, N, N, N); } return k; }
// one block of each length stays, the other ones slide on it. late: how much later each length starts
function build(k, w, o = {}) {
  const L = w.len, a0 = w.blocks[0].way, groups = new Map(); k.marks.way = [0, 0, 0]; k.mod('reactor', 'Still warm (?)', 0, 0, 0, w.thick * .5); if (o.folds) { k.mod('folder', 'Bends space (?)', -L * .2, 0, 0, w.wide); k.marks.folder = [-L * .2, 0, 0]; }
  for (const b of w.blocks) { const g = Math.floor(b.j / w.cuts * (o.steps || 1)), id = b.i ? `${g}/${b.i}` : 'still'; groups.has(id) ? groups.get(id).push(b) : groups.set(id, [b]); }
  for (const [id, l] of groups) { if (id === 'still') { for (const b of l) draw(k, b.S, w.edge); continue; } const g = +id.split('/')[0], way = add(l[0].way, a0, -1).map((v) => v * w.wide), T = g / (o.steps || 1) * .5; k.open({ slide: way, from: T, to: T + .5 }, (q) => { for (const b of l) draw(q, b.S, w.edge); }); }
  return k; }
const as = (seed, o, p) => { const w = work(seed, { state: 'awake', turn: 0, ...o }); w.wide *= p?.open || 1; // so far that every block still touches its neighbour: connect.mjs
  const f = (k) => build(k, w, p); f.work = w; return f; };
export const models = { A: {
  ship1: ['Sill', 'It has not moved since the first survey. Its own way through is shut', as('7', { size: 'small', mass: 'bar', sides: 3, cuts: 3, len: 236 }, { folds: 1 })],
  ship2: ['Lintel', 'It slept for all of history. Then it opened, from the front to the back, and it was somewhere else', as('5', { size: 'medium', mass: 'wedge', sides: 3, cuts: 12, len: 3140 }, { folds: 1, steps: 4 })],
  station1: ['Latch', 'A small work. It opens at the same second of each day, and no ship is there', as('21', { size: 'small', mass: 'block', sides: 3, cuts: 2, len: 420 }, { open: .55 })],
  station2: ['Embrasure', 'An upright work with a way through its middle. Light comes out of it later than it went in', as('4', { size: 'medium', mass: 'pier', sides: 3, cuts: 1, len: 3600 }, { open: .6 })],
  station3: ['Keep', 'A disc of six blocks. What waits inside, waits', as('9', { size: 'medium', mass: 'disc', sides: 6, cuts: 2, len: 9400 }, { steps: 2 })],
} };

const HEAD = '\nuniform vec3 uRim;uniform float uWake;', FACE = `bool dem=det<-10.;float code=-det;if(dem)det=0.;
 if(dem){float P=min(uP,max(uSz.x,uSz.y)*.03),fa=clamp(1.4-px/(P*.25),0.,1.),fb=clamp(1.4-px/(P*.05),0.,1.);vec3 p=vO/P;float a=fbm(p*.13+uSeed),b=fbm(p*.9+3.),c=vn(p*7.);bool skin=code<11.5,cu=code>11.5&&code<12.5,wall=code>14.5;gB=vec3(0.);gE=vec3(0.);
  if(skin||cu||wall){vec2 S=vec2(P*5.,P*3.4),lo=floor(uv/S)*S,hi=lo+S;float t=h12(floor(uv/S)+uSeed);for(int i=0;i<4;i++){if(i>1&&fract(t*17.31)<.35)break;vec2 z=hi-lo;float r=.26+.48*fract(t*91.73);if(z.x>z.y*(.7+.8*fract(t*7.77))){float k=lo.x+z.x*r;if(uv.x<k){hi.x=k;t=fract(t*13.13+.171);}else{lo.x=k;t=fract(t*29.71+.532);}}else{float k=lo.y+z.y*r;if(uv.y<k){hi.y=k;t=fract(t*11.37+.313);}else{lo.y=k;t=fract(t*23.93+.719);}}}vec2 e=min(uv-lo,hi-uv);float m=min(e.x,e.y),ln=(1.-smoothstep(P*.008,P*.008+px*1.2,m))*min(1.,P*.014/px+.1);gA*=mix(1.,.93+.14*t,skin?1.:.5);gR*=.9+.2*t;gA*=1.-(skin?.6:.35)*ln;}
  if(skin){float d=smoothstep(.36,.70,a*.5+b*.5);gA=mix(gA,vec3(.17,.173,.178)*(.82+.36*b),d*.55);gR=mix(gR,.8,d*.7);gM=mix(gM,.25,d*.8);gA*=mix(1.,.75+.5*c,fb);
   for(int i=0;i<2;i++){float s=i==0?.42:1.9,f=i==0?fa:fb;vec3 g=p*s,ip=floor(g),fp=fract(g)-.5;float h=h12(ip.xy+ip.z*7.3),r=.05+.24*h*h,dd=length(fp-(vec3(h12(ip.yz+3.),h12(ip.zx+5.),h12(ip.xy+9.))-.5)*.4)/r,on=step(.55,h)*f;gA*=1.-.5*on*smoothstep(1.,.5,dd);gA+=.09*on*exp(-pow((dd-1.1)*5.,2.));gB-=normalize(fp+1e-5)*on*smoothstep(1.15,.6,dd)*.5;}}
  if(wall)gE+=vec3(.62,.75,1.)*uWake*(.035+.30*exp(-pow(fract(vO.x/uSz.x*1.0-uTime*.12)*4.-2.,2.)));
 }`;
// the light in the way through follows the blocks: shut is dark
export function dress(_, G) { const wake = { value: 0 }, done = new Set(), L = G.userData;
  const one = (m) => { if (!m?.userData?.u || done.has(m)) return; done.add(m); const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { was(s); s.uniforms.uWake = wake; s.fragmentShader = s.fragmentShader.replace('uniform vec3 uRim;', HEAD).replace(' if(vMat.z>0.){gE+=', ` ${FACE}\n if(vMat.z>0.&&vMat.w>-.5){gE+=`); }; m.customProgramCacheKey = () => 'burn-dem'; m.needsUpdate = true; }, skin = () => { G.traverse((o) => one(o.material)); for (const p of L.parts || []) one(p.home?.mat); }; skin();
  for (const f of ['arm', 'step']) { const was = L[f]; if (was) L[f] = (...a) => { const v = was(...a); if (f === 'arm' || L.sim?.hits) skin(); wake.value = Math.max(0, (L.st.open - .1) / .9); return v; }; } }
