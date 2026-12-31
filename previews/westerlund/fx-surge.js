// A heavy energy weapon that its ship can hardly hold. Four beats: strain, held breath, release, after. And what the shot does at the place where it arrives.
//   const s = new Surge(scene, { level: 'full' | 'cheap' });      once for a scene. s.dispose() at the end
//   s.begin(); const q = s.shot(fx, mouth, hit, a, o); s.end();    for each picture. a: seconds since the strain began, hit: Vector3 in the world
//   q.load 0 to 1.2 (uneven: it slips and catches), q.dark 0 to 1, q.held, q.fire 0 to 1, q.after 0 to 1, q.t: seconds since the light left (below 0: not yet)
// mouth: from mouths.js, or { p, d, r } in the world. fx: class Fx of show-weapons-kit.js, or anything with line, puff and bit
// The light is one straight line, and it does not stop at what it hits: it goes in small, comes out large on the other side, and goes on for o.through metres behind it (default 40 km) until the gun stops. Nothing bends it, its edge is even, and no light grows round the hit. What is violent is inside the line, at the mouth, and in what the target does
// o.strain, o.hold, o.burn, o.fade: seconds of the four beats. o.r: radius of the core (default: the mouth). o.c: colour of the coat. o.seed. o.k: strength. o.coat: width of the bright coat, o.ring: metres from the gun to the pulse that is out of step (0: no pulses)
// o.skin: places on the hull round the gun, [{ p, n }] in the world, for the arcs. o.late: seconds that the light needs to arrive. o.dark: strength of the dark line that comes before the light. o.soft: it ends in a shield: the only thing that stops it.
// o.calm: above 0 the core gives less light to the space round it (gold and green look much brighter than violet, and their glow must not hide the black sky)
// o.path: what the line goes through, [{ a, b, r }]: where it goes in, where it comes out, how wide the hole is there. o.path.n: how many of them count now
// o.sign: what makes this beam different from each other beam, one of SIGNS. No beam throws small straight streaks: they made all of them look the same. ring: rings of pressed light walk along the line. edge: a clean hard bar, and short discharges between the rails of the mouth. heat: hot air that bends the stars, and metal that drips. wet: threads and slow drops that fall back to the throat. facet: flat exact planes of light. dark: the stars near the line go out
// o.flash: seconds of a thin line that goes through everything at once, before the full force comes at o.late. o.full: how much wider than the mouth the full force is
// A pure function of a: it can run back or stand still. Fixed pools, no random call, nothing made in a picture. Two draw calls for all shots of a scene; no full-screen pass at any level (at 'full' the gas of fx-gas.js joins if the film has it)
import { THREE, NOISE, OVER, SAFE, volume } from './fx-core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { sin, cos, exp, floor, max, min, PI } = Math;
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ease = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (i) => { const x = sin(i * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
// two shots at a time. threads: for EACH shot, own: for the film itself (thread() and arc() called from outside), so nobody takes the threads of another
export const SHOTS = 2, THROUGH = 40000, CAP = { full: { threads: 104, own: 96, arcs: 40, lines: 150, puffs: 26, bits: 46, jet: 40, smoke: 14, slag: 32 }, cheap: { threads: 48, own: 96, arcs: 18, lines: 44, puffs: 12, bits: 12, jet: 12, smoke: 4, slag: 8 } }; // jet, smoke, slag: for each hole that the light comes out of
export const SIGNS = { none: 0, ring: 1, edge: 2, heat: 3, wet: 4, facet: 5, dark: 6 };
const NONE = {}, WHITE = [1, .97, .94], BLUE = [.35, .62, 1.5], HOTC = [3, 1.1, .25], HOTD = [0, 0, 0];

// ---------- the four beats as numbers. Kept apart from the drawing: the fight, the sound and the tests read them too
export const SPANS = { strain: 2.6, hold: .24, burn: 1.5, fade: 3.4 };
const SLIP = [.34, .58, .8];
// the load grows, slips and catches again. u: 0 to 1
export const load = (u, seed = 1) => { if (u <= 0) return 0; u = min(1, u); let k = u ** 1.7 * 1.15; for (let i = 0; i < 3; i++) { const at = SLIP[i] + .07 * (rnd(seed * 7 + i) - .5), d = u - at; if (d > 0) k *= 1 - .72 * exp(-d * 15) * (1 - exp(-d * 160)); } return k; };
export const beats = (a, o = NONE, q = {}) => {
  const strain = o.strain ?? SPANS.strain, hold = o.hold ?? SPANS.hold, burn = o.burn ?? SPANS.burn, fade = o.fade ?? SPANS.fade, seed = o.seed ?? 1, t = a - strain - hold; q.t = t; q.a = a;
  q.load = a > 0 && a < strain ? load(a / strain, seed) : 0; q.held = a >= strain && t < 0 ? 1 : 0; q.dark = t < 0 ? sat(a / max(strain, 1e-6) * 1.15) : exp(-t * .45) * (t < burn + fade ? 1 : 0);
  // it does not burn evenly: two slow heaves. Slow, so that it is no flicker. It keeps its full strength until the gun stops
  const wait = o.late > .2 ? o.late * .85 : 0, t1 = t - wait, u = t1 / (burn - wait); q.run = t1 < 0 ? 0 : min(1, t1 / max((o.late ?? .06) - wait, 1e-6)); q.fire = t1 >= 0 && u < 1 ? min(1, .55 + t1 * 9) * (1 - .1 * ease(.42, .5, u) * (1 - ease(.5, .62, u))) * (1 - ease(.955, 1, u)) * (.94 + .06 * sin(t * 13 + seed)) : 0;
  q.after = t < burn ? 0 : t < burn + fade ? 1 - (t - burn) / fade : 0; q.old = max(0, t - burn); return q; };

// ---------- the line itself: a ribbon that faces the camera, but each pixel looks through a round body of boiling gas. x: metres from the gun, y: in core radii
const SEG = 48, wide = (cheap) => (cheap ? 6.5 : 9); // half width of the ribbon in core radii: at 'cheap' the glow has fewer pixels
// The points stand close together where the camera is near, and none is behind it: so a line of 40 km is as clean as one of 100 m. x is only ever a distance on the straight line
export const LINE_V = (cheap) => `attribute vec3 iA,iB;attribute vec4 iC,iD,iE;uniform float uPx;varying vec2 vQ;varying vec3 vP;varying vec4 vC,vD,vE;varying float vL,vM,vT;
void main(){float L=length(iB-iA),r=iD.x;vec3 d=(iB-iA)/L,A=(viewMatrix*vec4(iA,1.)).xyz,q=mat3(viewMatrix)*d;float x0=0.,x1=min(L,iD.y),z=-.6;
 if(q.z>1e-6)x1=min(x1,(z-A.z)/q.z);else if(q.z<-1e-6)x0=max(x0,(z-A.z)/q.z);else if(A.z>z)x1=-1.;if(x1<=x0){gl_Position=vec4(2.,2.,2.,1.);return;}
 float n=-dot(A,q),h=max(length(A+q*n),r),x=n+h*sinh(mix(asinh((x0-n)/h),asinh((x1-n)/h),position.x));vec3 p=A+q*x,e=cross(q,normalize(A+q*n));float l=length(e);e=l>1e-3?e/l:vec3(0.,1.,0.);float px=-p.z*uPx/r,wide=max(${wide(cheap).toFixed(1)},px*3.);
 vP=iA+d*x;p+=e*position.y*wide*r;vQ=vec2(x,position.y*wide);vC=iC;vD=iD;vE=iE;vL=L;vM=px;float s=dot(q,normalize(A+q*x));vT=clamp(s/sqrt(max(1e-4,1.-s*s)),-9.,9.);gl_Position=projectionMatrix*vec4(p,1.);}`;
// vE: strength of the dark line, seconds since the light went out, width of the coat, pulses. The noise changes only how bright a place inside is, never where the edge is
export const LINE_F = (cheap) => `varying vec2 vQ;varying vec3 vP;varying vec4 vC,vD,vE;varying float vL,vM,vT;uniform float uW;${NOISE}
float H(float x){return fract(sin(x*127.1+3.7)*43758.5453);}
// one ring round the line, seen from where the camera stands: the near half in front of the core, the far half behind it. d: along the line from its middle, y: beside the line, R: its radius, t: how much the line points away from the eye
float hoop(float d,float y,float R,float t,float w,float b,float W,float k){float z2=R*R-y*y;if(z2<=0.)return 0.;float z=sqrt(z2),u=y/R,g=max(.3,1./sqrt(1.+t*t*y*y/max(z2,.05))),e0=(d+t*z)*g/w,e1=(d-t*z)*g/w,q0=T(vec3(u*.23+k,.1,k*3.)).a,q1=T(vec3(u*.23+k,.6,k*3.)).a,hid=smoothstep(W*.8,W*1.2,b),in2=smoothstep(abs(t)*z+w,abs(t)*z-w,abs(d));
 float n=(exp(-e0*e0)+.35*exp(-abs(e0+1.)*.42)*step(e0,0.))*(.15+1.9*pow(q0,2.)),f=(exp(-e1*e1)+.35*exp(-abs(e1+1.)*.42)*step(e1,0.))*(.15+1.9*pow(q1,2.))*hid;return (max(n,f*.7)+.16*in2*q0*hid)*smoothstep(0.,.12,1.-abs(u));}
void main(){float r=vD.x,x=vQ.x/r,b=abs(vQ.y),L=vL/r,X=min(vL,vD.y)/r,fire=vD.z,old=vE.y,seed=fract(vD.w),sg=floor(vD.w),left=vC.a,K=vE.z;vec3 c=vec3(0.);float a=0.,far=smoothstep(.05,.6,vM),px=max(vM,.02);
 if(vE.x>0.){float k=smoothstep(1.+px,1.-px,b/1.15)*min(1.,vE.x),y=(b-1.3)/(.16+px),n=T(vec3(x*.012-uW*2.,seed,uW*.4)).r;c+=vC.rgb*vE.x*(1.5*exp(-y*y)*(.35+1.3*n)+.10*exp(-b*.7))*(1.-k);a=max(a,k);}
 if(fire>0.){
  float root=exp(-x/2.6),head=smoothstep(0.,3.,X-x+(L-X<.01?3.:0.)),n0=T(vec3(x*.011-uW*4.6,seed,uW*.3)).r,n1=T(vec3(x*.0045-uW*3.1,vQ.y*.13+seed,uW*.5)).a;
  // pulses run along the line in step (vE.w above 0). One is out of step
  bool S1=sg==1.,S2=sg==2.,S3=sg==3.,S4=sg==4.,S5=sg==5.,S6=sg==6.;float beat=0.,odd=0.;if(vE.w>0.){float y=(fract(x/26.-uW*1.5)-.5)*26.,z=x-vE.w/r;beat=exp(-y*y*.3);odd=exp(-z*z*.035);beat*=1.-odd;}
  // the pressure in the core: hard fronts that race down the line
  float push=smoothstep(.42,.60,n0)*(1.-smoothstep(.60,.86,n0)),W=.86*(1.+(S1||S2?.08:.55)*root),R=(1.55+.75*K)*(1.+(S1||S2?.12:1.1)*root),core=smoothstep(W+.10+px,W-.10-px,b),m=0.;
  if(sg<1.){${cheap ? '  float n2=T(vec3(x*.016-uW*6.2,vQ.y*.33+seed,uW*.8)).a;m=pow(max(0.,n2*1.5-.5),2.)*2.4+.10;' : `  float Z=sqrt(max(0.,R*R-b*b));for(int i=0;i<5;i++){float z=((float(i)+.5)/2.5-1.)*Z;vec3 q=vec3(x*.0065-uW*4.2,vQ.y*.17+seed,z*.17+uW*.5);float e=T(q).a,f=T(q*vec3(2.7,2.4,2.4)+.3).a;m+=.05+5.2*pow(max(0.,e*.8+f*.8-.80),1.6);}m*=Z*.17;`}}
  float in1=smoothstep(R+.05+px,R-.12-px,b),y=(b-R)/(.10+px),lip=exp(-y*y)*(.30+.9*push),side=smoothstep(${wide(cheap).toFixed(1)},${cheap ? '3.' : '3.5'},b),dust=T(vP*.0037+uW*.003).r*.8+T(vP*.021).g*.6,h=(.030*exp(-(b-R)*.45)*(.3+2.2*dust*dust)+.05*exp(-(b-R)*1.6))*side*step(R,b)*(1.+1.4*root)*(1.-.7*left),hole=0.;vec3 own=vec3(0.),hue=vC.rgb;
  if(S1){m=.55*smoothstep(R,W,b);h=.05*exp(-(b-R)*1.3)*side*step(R,b);for(int i=0;i<2;i++){float g=x/30.-uW*.75+seed,j=floor(g)+float(i),d=(g-j)*30.,q=2.5+.9*H(j),near=smoothstep(1.,7.,x);own+=(hue*2.6+.6)*hoop(d,vQ.y,q,vT,.13+.10*H(j+5.)+px,b,W,H(j+2.))*near;push=max(push,exp(-d*d*.12)*.9);}}
  if(S2){m=1.05;h=.012*exp(-(b-R)*1.1)*side*step(R,b);push=.42;lip*=1.7;n1=.5;}
  if(S3){vec2 q=vec2(x-uW*9.,vQ.y);float e=T(vec3(q*.031+seed,uW*.10)).a,f=T(vec3(q*vec2(.052,.075)+vec2(e*.55,-e*.7)+seed,uW*.17+e*.3)).a,air=smoothstep(7.2,1.4,b)*smoothstep(0.,5.,x);m=.35+1.5*pow(T(vec3(x*.02-uW*1.3,vQ.y*.14+seed,uW*.4)).a,2.);h=.02*exp(-(b-R)*.6)*side*step(R,b);float w=abs(fract(f*2.6+e*1.2)-.5)*2.;own+=hue*air*step(W,b)*(.03+.42*pow(1.-w,3.)*smoothstep(.35,.7,e))*air;}
  if(S4){vec3 q=vec3(x*.055-uW*.55,vQ.y*.20+seed,uW*.16);float e=T(q).a,f=T(q*2.1+vec3(e*.5)).a,vein=pow(1.-abs(e*.6+f*.6-.62)*3.2>0.?1.-abs(e*.6+f*.6-.62)*3.2:0.,2.2);m=.10+.25*f;own+=in1*(hue*1.5*vein+vec3(1.)*pow(vein,6.)*1.3)*step(W*.7,b);h=.035*exp(-(b-R)*.9)*side*step(R,b);}
  if(S5){float Y=clamp(vQ.y/R,-1.,1.),g=acos(Y)/3.14159*7.,j=floor(g),v=x*(.028+.02*H(j))+Y*3.*(H(j+9.)-.5)*2.-uW*(.5+.6*H(j+4.)),l=H(j*7.+floor(v)),k0=min(fract(g),1.-fract(g)),cut=min(fract(v),1.-fract(v));m=0.;push=.45;own+=in1*(hue*(.12+1.5*l*l)+vec3(1.)*(smoothstep(.09+px,.02,k0)*.45+smoothstep(.03+px*.05,.0,cut)*.7));h=.01*exp(-(b-R))*side*step(R,b);}
  // the light takes all other light with it: a black sleeve, and one thin cold rim at the core
  if(S6){m=0.;h=0.;lip=0.;hole=smoothstep(9.,3.4,b)*.985;float z=(b-2.25)/(.10+px);own+=hue*(1.5*exp(-z*z)*(.55+.9*n1)+.55*smoothstep(1.25,.8,b));}
  float k=.62+.75*push+.45*(n1-.5)+.55*beat+.7*odd;
  c+=vC.rgb*((m*(.7+.6*push)+.12)*in1+lip*1.3+h)*(1.-.62*left)+own;c/=1.+left*max(0.,dot(c,vec3(.21,.72,.07))-1.);
  // the core stays white. far away the line is under a few pixels: it stays a hard bright thread
  vec3 w=mix(vC.rgb,vec3(1.,.98,.96),smoothstep(W,W*.35,b)*.72+.2)*core*(.35+1.35*k*k+.8*root)+mix(vC.rgb,vec3(1.),.6)*far*exp(-b*b*.5/(vM*vM+.3))*1.4;c=(c+w/(1.+2.*left*max(0.,w.g-1.05)))*fire*head*smoothstep(b*.5-.8,b*.5+.5,x);a=max(a,max(hole*min(1.,fire)*head,min(.92,(m*.3*in1+core)*head)));}
 else if(left>0.){
  // what stays: one straight tube of hot gas. It gets wider and thinner all along at the same rate
  float u=1.-left,R=1.+1.5*sqrt(u),e=T(vec3(x*.006-old*.06,vQ.y*.10+seed,old*.05)).a,f=T(vec3(x*.021,vQ.y*.26+seed,old*.09)).a,D=smoothstep(R+px,R*.25,b),hot=exp(-old*1.9)*(.35+.6*e)+.10*left;
  c+=mix(vC.rgb*vec3(.8,.55,.5),vC.rgb*1.1+.12,hot)*D*(hot*1.5*(.45+1.3*pow(max(0.,e*.9+f*.7-.6),1.4))+.03)*smoothstep(0.,.25,left)+mix(vC.rgb,vec3(1.),.7)*exp(-b*b*(3.+old*9.))*exp(-old*5.)*2.;a=max(a,D*.26*smoothstep(0.,.3,left));}
 // near the camera the line fills the picture: less light, so that its body is seen and the eye is not blind
 gl_FragColor=vec4(c*mix(.36,fire>0.?1.-.2*left:1.,smoothstep(.015,.2,vM)),a);${SAFE}}`;

// ---------- a thread: a bent line with soft light, for the arcs on a hull and for the fire at the mouth. jag above 0: broken as a spark
const TSEG = 44;
const THREAD_V = `attribute vec3 iA,iB,iC,iD;attribute vec4 iE,iF;uniform float uPx;varying vec2 vU;varying vec4 vC;varying vec2 vS;float h(float x){return fract(sin(x*127.1+iF.w*31.7)*43758.5453)*2.-1.;}
void main(){float t=position.x,q=1.-t;vec3 c=iA*q*q*q+iB*3.*q*q*t+iC*3.*q*t*t+iD*t*t*t,d=normalize(3.*q*q*(iB-iA)+6.*q*t*(iC-iB)+3.*t*t*(iD-iC)+1e-5);
 vec3 u=normalize(cross(d,abs(d.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),v=cross(d,u);float j=t*${TSEG}.,f=fract(j/6.+.001),i=floor(j/6.+.001),z=iF.z*min(1.,sin(t*3.1416)*1.6);j=floor(j+.5);c+=(u*(mix(h(i),h(i+1.),f)+.42*h(j+40.))+v*(mix(h(i+70.),h(i+71.),f)+.42*h(j+140.)))*z;
 vec4 p=viewMatrix*vec4(c,1.);vec3 e=cross(mat3(viewMatrix)*d,normalize(p.xyz));float l=length(e);e=l>1e-3?e/l:vec3(0.,1.,0.);float w=mix(iF.x,iF.y,t)*(iF.z<=0.?1.:.45+1.1*abs(h(floor(t*9.)+7.)*(1.-fract(t*9.))+h(floor(t*9.)+8.)*fract(t*9.))),m=-p.z*uPx*1.2,k=max(w,m);p.xyz+=e*position.y*k;vU=vec2(t,position.y);vC=vec4(iE.rgb*min(1.,w/m*.8+.2),iE.a);vS=vec2(iF.w,length(iD-iA)/max(w,.01));gl_Position=projectionMatrix*p;if(p.z>-.5)gl_Position=vec4(2.,2.,2.,1.);}`;
const THREAD_F = `varying vec2 vU;varying vec4 vC;varying vec2 vS;uniform float uW;${NOISE}void main(){float y=vU.y,n=T(vec3(vU.x*.6+vS.x,y*.08,uW*.8+vS.x*3.)).a,b=mix(1.,smoothstep(.40,.72,n)*1.5,vC.a);float g=exp(-y*y*60.)*1.5+exp(-y*y*6.)*.13-.001;gl_FragColor=vec4(vC.rgb*max(0.,g)*b,0.);${SAFE}}`;

const NAMES = { iA: 3, iB: 3, iC: 4, iD: 4, iE: 4 }, TNAMES = { iA: 3, iB: 3, iC: 3, iD: 3, iE: 4, iF: 4 };
const strip = (n) => { const p = [], x = []; for (let i = 0; i <= n; i++) { p.push(i / n, -1, 0, i / n, 1, 0); if (i < n) x.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(x); return g; };
const pool = (g, names, n) => { const A = []; for (const k in names) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * names[k]), names[k]).setUsage(THREE.DynamicDrawUsage); a.addUpdateRange(0, 1); a.clearUpdateRanges = () => {}; g.setAttribute(k, a); A.push(a); } g.instanceCount = 0; return A; };
const P = V(), A = V(), B = V(), C = V(), D = V(), E = V(), U = V(), W = V(), H = V(), AT = V(), N = V(), F = V(), GASO = { r: 4, v: 60, angle: .9, amount: 2, dur: .5, life: 1.8, color: [1, 1, 1], heat: 0, glow: .5, reach: 40, reachMax: 200, seed: 3 };

export class Surge {
  constructor(scene, { level = 'full' } = NONE) {
    this.level = level; this.cap = CAP[level]; const cheap = level !== 'full'; this.u = { uN: { value: volume() }, uW: { value: 0 }, uPx: { value: .001 } }; this.qs = Array.from({ length: SHOTS }, () => ({})); this.made = []; this.n = this.nt = this.shots = this.used = this.own = this.refused = 0; this.inside = false; // refused: threads that found no room in this picture
    const mesh = (g, vertexShader, fragmentShader, order, more = NONE) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: this.u, vertexShader, fragmentShader, ...more })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); this.made.push(m); return m; };
    const g = strip(SEG); this.L = pool(g, NAMES, SHOTS); this.line = mesh(g, LINE_V(cheap), LINE_F(cheap), 7); const t = strip(TSEG); this.T = pool(t, TNAMES, this.cap.threads * SHOTS + this.cap.own); this.threads = mesh(t, THREAD_V, THREAD_F, 8);
    const z = new THREE.Vector2();
    this.line.onBeforeRender = this.threads.onBeforeRender = (r, _, c) => { const k = r.getRenderTarget(); this.u.uPx.value = 2 / (c.projectionMatrix.elements[5] * (k ? k.height : r.getDrawingBufferSize(z).y)); };
  }
  begin(w) { this.n = this.nt = this.shots = this.own = this.refused = 0; if (w !== undefined) this.u.uW.value = w; }
  end() { this.send(this.line, this.L, this.n); this.send(this.threads, this.T, this.nt); }
  // the ranges are made once (pool) and stay after the upload: a picture makes no object
  send(m, l, n) { m.geometry.instanceCount = n; m.visible = n > 0; if (n) for (let i = 0; i < l.length; i++) { const a = l[i]; a.updateRanges[0].count = n * a.itemSize; a.needsUpdate = true; } }
  dispose() { for (const m of this.made) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.made.length = 0; }
  // jag: metres that the line breaks to the side, 0: an even line. gaps 0 to 1
  thread(a, b, c, d, w0, w1, col, k, jag, seed, gaps = 0) { if (!(k > .004)) return; if (this.inside ? this.used >= this.cap.threads : this.own >= this.cap.own) { this.refused++; return; } if (this.inside) this.used++; else this.own++; const i = this.nt++, [x0, x1, x2, x3, e, f] = this.T; x0.setXYZ(i, a.x, a.y, a.z); x1.setXYZ(i, b.x, b.y, b.z); x2.setXYZ(i, c.x, c.y, c.z); x3.setXYZ(i, d.x, d.y, d.z); e.setXYZW(i, col[0] * k, col[1] * k, col[2] * k, gaps); f.setXYZW(i, w0, w1, jag, (seed * .618) % 97); }
  // a spark that jumps from one place of a hull to the next and stands off the plate between them
  arc(p, n, q, m, w, col, k, seed) { const l = p.distanceTo(q); A.copy(p).lerp(q, .3).addScaledVector(n, l * .16); B.copy(p).lerp(q, .7).addScaledVector(m, l * .16); this.thread(p, A, B, q, w, w * .5, col, k, l * .07, seed, .35); }
  // a to b: the whole line. run: metres that its head has come, fire: strength of the light, dark: strength of the dark line, old, left: the gas that stays
  beam(a, b, r, col, run, fire, dark, old, left, seed, coat = 1, ring = 0, sign = 0) { if (this.n >= SHOTS) return; const i = this.n++, [x, y, c, d, e] = this.L; x.setXYZ(i, a.x, a.y, a.z); y.setXYZ(i, b.x, b.y, b.z); c.setXYZW(i, col[0], col[1], col[2], left); d.setXYZW(i, r, run, fire, sign + (seed * .271) % .999); e.setXYZW(i, dark, old, coat, ring); }

  // more than SHOTS shots in one picture: the others get their beats and no light. The q of a shot is good until the next picture
  shot(fx, m, hit, a, o = NONE) {
    const i = this.shots++; if (i >= SHOTS) return beats(a, o, {}); this.inside = true; this.used = 0; const q = this.one(fx, m, hit, a, o, this.qs[i]); this.inside = false; return q;
  }
  one(fx, m, hit, a, o, out) {
    const q = beats(a, o, out), { t } = q, r = o.r ?? m.r, sign = SIGNS[o.sign] || 0, col = o.c || BLUE, g = o.k ?? 1, seed = o.seed ?? 1, burn = o.burn ?? SPANS.burn, fade = o.fade ?? SPANS.fade, full = this.level === 'full', cap = this.cap, { p, d } = m, skin = o.skin || NONE, ns = skin.length || 0; if (a <= 0 || t > burn + fade + 6) return q;
    U.set(0, 1, 0).addScaledVector(d, -d.y); if (U.lengthSq() < .01) U.set(0, 0, 1).addScaledVector(d, -d.z); U.normalize(); W.crossVectors(d, U); const v = fx.vfx, L = p.distanceTo(hit); N.copy(hit).sub(p).multiplyScalar(1 / Math.max(L, 1e-6)); F.copy(hit).addScaledVector(N, o.soft ? 0 : o.through ?? THROUGH); // N: the straight way of the light, F: where it ends
    // arcs on the hull. In the strain more and more; after the shot fewer and fewer, until one is left and that one dies too
    if (ns > 1) { const k = t < 0 ? q.load : .9 * exp(-max(0, t - burn) * .55) * (q.t > 0 ? 1 : 0), many = q.held ? 0 : floor(cap.arcs * k + (t > burn && t < burn + fade ? 1 : 0)); for (let i = 0; i < many; i++) { const life = .1 + .22 * rnd(i * 5 + seed), s = a / life + rnd(i * 3 + 9), b = floor(s), f = s - b, h = i * 37 + b * 11 + seed; if (rnd(h) > .72) continue; const x = floor(rnd(h + 1) * ns), y = near(skin, x, h), S0 = skin[x], S1 = skin[y]; this.arc(S0.p, S0.n, S1.p, S1.n, r * (.10 + .12 * rnd(h + 2)), col, g * (1 - f) * (2 + 4 * k) * (.4 + rnd(h + 3)), h); } }
    if (t < 0 && !q.held) this.strain(fx, m, a, q, r, col, g, seed, cap, full, o);
    else if (q.held) { fx.puff(p.x, p.y, p.z, r * .3, 9, 9, 9.4, 0, 3); fx.puff(p.x, p.y, p.z, r * 1.1, col[0] * .5, col[1] * .5, col[2] * .5); }
    else if (t < burn) { if (o.flash > 0 && q.fire < .02) this.flash(fx, p, t, r, col, seed, o); else if (o.dark > 0 && q.fire < .02) this.beam(p, F, r, col, L + t * 9e4, 0, o.dark * min(1, t * 6), 0, 0, seed); this.release(fx, m, hit, t, q, r, col, g, seed, cap, full, o, L); }
    else {
      if (t < burn + fade) this.beam(p, F, r, col, 1e9, 0, 0, t - burn, q.after * min(1, g), seed, 1, 0, sign);
      if (o.sign === 'heat') this.sign(3, fx, p, d, r, col, t, exp(-(t - burn) * .16), seed, full, false, o.lip); // the metal of the mouth goes on dripping
      // the barrel is white hot and drips
      const h = exp(-(t - burn) * .55), n = full ? 26 : 6; fx.puff(p.x, p.y, p.z, r * 1.5, 2.6 * h * h, 1.1 * h * h * h, .5 * h * h * h * h); for (let i = 0; i < n; i++) { const s = (t - burn) * .7 + rnd(i + seed), b = floor(s), f = s - b, j = i * 19 + b * 7 + seed, w = rnd(j) * 6.283; if (b < 1 && f < rnd(i + seed)) continue; const l = r * (.4 + 7 * f * f * (.4 + rnd(j + 1))), c = h * (1 - f) ** 1.5; E.copy(p).addScaledVector(U, cos(w) * r * .9 - l * .5).addScaledVector(W, sin(w) * r * (.9 + f * .6)).addScaledVector(d, l * rnd(j + 2)); fx.puff(E.x, E.y, E.z, r * (.05 + .08 * rnd(j + 3) ** 2), 4 * c, 1.8 * c, .55 * c * c, 0, 3); }
      v?.lamp?.(H.copy(p).addScaledVector(d, r), r * r * 90 * h * h, 1, .45, .16); }
    if (t >= 0) this.arrive(fx, hit, N, t, q, r, col, g, seed, cap, full, o);
    return q;
  }
  // the first thin line: it is there and it is gone, and nothing seems to have happened. A black thread stays where it was
  flash(fx, p, t, r, col, seed, o) { const k = t < o.flash ? 1 - .35 * t / o.flash : 0; if (k) { this.beam(p, F, r * .085, [.9, .85, 1.2], 1e9, .8 * k, 0, 0, 0, seed, 0, 0, SIGNS.edge); fx.puff(p.x, p.y, p.z, r * 1.2, 2 * k, 1.9 * k, 2.3 * k, 0, 3); } else this.beam(p, F, r * .16, col, 1e9, 0, .4 * exp(-(t - o.flash) * 3), 0, 0, seed); }
  // a ring of light round the way of the shot: four bent threads
  hoop(p, d, x, R, w, col, k, seed) { for (let i = 0; i < 4; i++) { const u = i * PI / 2, v = u + PI / 2, h = .5523; ring(p, d, x, R, u, C); ring(p, d, x, R, v, D); A.copy(C).addScaledVector(D, h).addScaledVector(p, -h).addScaledVector(d, -x * h); B.copy(D).addScaledVector(C, h).addScaledVector(p, -h).addScaledVector(d, -x * h); this.thread(C, A, B, D, w, w, col, k, 0, seed + i, .8); } }
  // the sign of this beam at its mouth. s: seconds, k: 0 to 1, on: it fires
  sign(kind, fx, p, d, r, col, s, k, seed, full, on, lip = 1.12) {
    if (!(k > .02)) return;
    if (kind === 1) { // pressed rings: in the strain they are drawn into the mouth. In the shot they walk along the line (LINE_F)
      if (!on) for (let i = 0; i < 2; i++) { const e = (s * .8 + i / 2) % 1, u = 1 - e; this.hoop(p, d, r * (.3 + 5 * u ** 1.4), r * (1.1 + .9 * u), r * (.1 + .12 * (1 - u)), col, k * 1.7 * sin(e * PI), i * 4 + seed); } }
    else if (kind === 2) { // short and sharp, from one rail of the mouth to another, never out of it
      const n = full ? 10 : 4; for (let i = 0; i < n; i++) { const life = .07 + .12 * rnd(i * 5 + seed), q = s / life + rnd(i * 3), b = floor(q), e = q - b, h = i * 37 + b * 11 + seed; if (rnd(h) > .25 + (on ? .6 : .45) * k) continue; const w = floor(rnd(h + 1) * 6) * PI / 3, v = w + (1 + floor(rnd(h + 2) * 3)) * PI / 3, x = on ? r * (.1 - 1.1 * rnd(h + 3)) : r * (.5 - 2.2 * rnd(h + 3)), R = r * (on ? 2.04 : 1.22) /* in the shot they jump on the outside of the wall */; ring(p, d, x, R, w, C); ring(p, d, x + r * .5 * (rnd(h + 4) - .5), R, v, D); ring(p, d, x, R * 1.12, w + (v - w) / 3, A); ring(p, d, x, R * 1.12, w + (v - w) / 1.5, B); this.thread(C, A, B, D, r * .1, r * .1, col, k * 9 * (1 - e), r * .16, h, 0); } }
    else if (kind === 3) { // melted metal hangs from the lip in a string, lets go and falls as a long drop. lip: how far the lip is from the middle, in r
      const n = full ? 26 : 8; for (let i = 0; i < n; i++) { const life = 1.3 + 1.5 * rnd(i * 5 + seed), q = s / life + rnd(i * 7), b = floor(q), e = q - b, h = i * 23 + b * 13 + seed; if (rnd(h) > k * 1.3) continue; const w = PI + (rnd(h + 1) - .5) * 2.2, z = r * (.10 + .16 * rnd(h + 2) ** 2), fall = max(0, e - .3), l = r * (1.1 * min(1, e / .3) ** 2 + 12 * fall * fall), c = (1 - e) ** .7 * min(1, k * 2), hang = e < .42; ring(p, d, r * (.05 + .3 * rnd(h + 3)), r * lip * (.96 - .1 * rnd(h + 4)), w, C); E.copy(C).addScaledVector(U, -l).addScaledVector(d, l * .10); HOTD[0] = 2.6 * c; HOTD[1] = 1.15 * c ** 1.5; HOTD[2] = .32 * c * c;
        if (hang) { A.copy(C).lerp(E, .3); B.copy(C).lerp(E, .7); this.thread(C, A, B, E, z * 1.5, z * .5, HOTD, 1.5, 0, h, .3); } C.copy(E).addScaledVector(U, z * (3 + 9 * fall)); A.copy(C).lerp(E, .33); B.copy(C).lerp(E, .66); this.thread(C, A, B, E, z * .15, z * 1.7, HOTD, 2, 0, h, .2); fx.puff(E.x, E.y, E.z, z * 1.1, HOTD[0] * 1.5, HOTD[1] * 1.5, HOTD[2] * 1.5, 0, 3); } }
    else if (kind === 4) { // threads that hang together, and slow drops that turn round and fall back into the throat. lip 0: no threads
      const n = !lip ? 0 : full ? 11 : 4; for (let i = 0; i < n; i++) { const w = i * 2.4 + .2 * sin(s * .8 + i), l = r * (1.2 + 1.9 * rnd(i * 3 + seed)) * (.8 + .2 * sin(s * (.7 + .5 * rnd(i)) + i * 2)) * (.4 + .6 * k), sag = r * .5 * (.6 + .4 * sin(s * 1.3 + i)); ring(p, d, -r * .1, r * 1.12, w, C); ring(p, d, l, r * .8, w + .5, D); ring(p, d, l * .3, r * 1.5, w + .12, A).addScaledVector(U, -sag); ring(p, d, l * .7, r * 1.25, w + .35, B).addScaledVector(U, -sag); this.thread(C, A, B, D, r * .34, r * .10, col, k * .9, 0, i + seed, .9); }
      const m = full ? 16 : 5; for (let i = 0; i < m; i++) { const life = 1.5 + 1.4 * rnd(i * 5 + seed), q = s / life + rnd(i * 7), b = floor(q), e = q - b, h = i * 29 + b * 17 + seed; if (rnd(h) > .25 + k) continue; const y = sin(e * PI), w = rnd(h + 1) * 6.283 + e * 1.1, z = r * (.07 + .15 * rnd(h + 2) ** 2) * min(1, y * 3), e0 = max(0, e - .035), y0 = sin(e0 * PI), l = 1.6 + 6 * rnd(h + 3), o1 = .8 + 1.7 * rnd(h + 4); ring(p, d, r * (.2 + y * l), r * (.95 + y * o1), w, E); /* a drop with its tail, no ball of light */ ring(p, d, r * (.2 + y0 * l), r * (.95 + y0 * o1), w - (e - e0) * 1.1, C); A.copy(C).lerp(E, .4); B.copy(C).lerp(E, .75); this.thread(C, A, B, E, z * .3, z * 2.2, col, k * 1.6, 0, h, .4); fx.puff(E.x, E.y, E.z, z, (col[0] * .7 + .3) * k, (col[1] * .7 + .3) * k, (col[2] * .7 + .3) * k, 0, 3); } }
    else if (kind === 5) { const n = full ? 8 : 4; for (let i = 0; i < n; i++) { const w = i / n * 2 * PI, on1 = .35 + .65 * (floor(s * 5 + i * 3) % 3 === 0); ring(p, d, 0, r * 1.5, w, C); D.copy(p).addScaledVector(d, r * 9); A.copy(C).lerp(D, .33); B.copy(C).lerp(D, .66); this.thread(C, A, B, D, r * .045, r * .02, col, k * 2.4 * on1, 0, i); ring(p, d, 0, r * 1.5, w + 2 * PI / n, D); A.copy(C).lerp(D, .33); B.copy(C).lerp(D, .66); this.thread(C, A, B, D, r * .045, r * .045, col, k * 1.6 * on1, 0, i + 9); } }
  }
  strain(fx, m, a, q, r, col, g, seed, cap, full, o) {
    const kind = SIGNS[o.sign] || 0, wild = kind === 0 || kind === 6; const { p, d } = m, k = q.load, R = o.reach ?? r * 16, T = o.strain ?? SPANS.strain, u = a / T, nl = wild ? floor(cap.lines * .7) : 0, f0 = g * k;
    // dust and thin light fall into the mouth, on paths that turn round the axis
    for (let i = 0; i < nl; i++) { const life = 1.1 - .6 * u, s = a / life + rnd(i * 7 + seed), b = floor(s), e = s - b, h = i * 31 + b * 17 + seed; if (rnd(h + 5) > .15 + k) continue; const w = rnd(h) * 6.283, y = rnd(h + 1), r0 = R * (.35 + .65 * rnd(h + 2)); this.fall(p, d, r0, y, w, e, E); this.fall(p, d, r0, y, w, min(1, e + .05 + .05 * e), P); const f = f0 * (.12 + 1.6 * e * e * e) * min(1, e * 6); fx.line(E.x, E.y, E.z, P.x, P.y, P.z, r * .012, r * .03, col[0] * f + f * .2, col[1] * f + f * .2, col[2] * f + f * .2, 0, 1); }
    if (kind !== 2 && kind !== 5) for (let i = 0; i < cap.bits; i++) { const life = 2.4 - u, s = a / life + rnd(i * 3 + 50 + seed), b = floor(s), e = s - b, h = i * 23 + b * 13 + seed + 900; if (rnd(h + 5) > u * 1.4 || e > .93) continue; this.fall(p, d, R * (.4 + .5 * rnd(h + 2)), .15 + .8 * rnd(h + 1), rnd(h) * 6.283, e, E); fx.bit(E.x, E.y, E.z, r * (.04 + .16 * rnd(h + 3) ** 3) * (1 - e * .4), h, a * (1 + 5 * rnd(h + 4)) + e * 9, .5); }
    // the light in the throat. It is not round and not quiet: three hot places that fight for one place
    for (let i = 0; i < 3; i++) { const w = a * (2.1 + i * .9) + i * 2.1 + seed, s = r * .55 * (1 - .6 * k); P.copy(p).addScaledVector(U, cos(w) * s).addScaledVector(W, sin(w * 1.3) * s); const f = f0 * (.5 + .5 * sin(a * (5 + i * 2.3) + i)); fx.puff(P.x, P.y, P.z, r * (.5 + .9 * k), col[0] * f * 1.1, col[1] * f * 1.1, col[2] * f * 1.1, 0, 0); }
    fx.puff(p.x, p.y, p.z, r * (.25 + .3 * k), 6 * f0, 6 * f0, 6.4 * f0, 0, 3); fx.puff(p.x, p.y, p.z, r * (3 + 3 * k), col[0] * f0 * .16, col[1] * f0 * .16, col[2] * f0 * .16);
    // short threads burst out of the mouth and are pulled back in
    this.sign(kind, fx, p, d, r, col, a, f0, seed, full, false, o.lip); const n = wild ? floor((full ? 26 : 7) * k) : 0; for (let i = 0; i < n; i++) { const life = .3 + .3 * rnd(i + seed), s = a / life + rnd(i * 9), b = floor(s), e = s - b, h = i * 41 + b * 7 + seed, w = rnd(h) * 6.283, w2 = w + .8 + 1.4 * rnd(h + 1), l = r * (.5 + 3.4 * rnd(h + 2) ** 2 * k) * sin(e * PI) ** .6; ring(p, d, 0, r * .9, w, C); ring(p, d, l * .9, r * .9 + l, w, A); ring(p, d, l * .7, r * .9 + l, w2, B); ring(p, d, 0, r * .9, w2, D); this.thread(C, A, B, D, r * .13, r * .05, col, f0 * 2.6 * sin(e * PI), r * .16, h, 1); }
    fx.vfx?.lamp?.(H.copy(p).addScaledVector(d, r * 1.6), r * r * 260 * f0 * (o.lamp ?? 1), col[0], col[1], col[2]);
  }
  // a way into the mouth: far and slow, then fast. y: 0 in front, 1 beside
  fall(p, d, R, y, w, e, out) { const z = 1 - e ** 2.6, s = R * z, b = w + 2.1 * e * e; return out.copy(p).addScaledVector(d, s * (1 - y) * .9).addScaledVector(U, cos(b) * s * (.25 + .75 * y)).addScaledVector(W, sin(b) * s * (.25 + .75 * y)); }
  release(fx, m, hit, t, q, r0, col, g, seed, cap, full, o, L) {
    const kind = SIGNS[o.sign] || 0, r = r0 * (o.full || 1), { p, d } = m, run = q.run, f = q.fire * g, burn = o.burn ?? SPANS.burn, over = t - (o.late ?? .06); if (f <= 0) return; t = max(0, t - (o.late > .2 ? o.late * .85 : 0)); const open = exp(-t * 8); this.beam(p, F, r * (1 + .35 * open), col, run < 1 ? L * run : L + max(0, over) * 9e4, f * (1 + 1.4 * open), 0, 0, o.calm || 0, seed, o.coat ?? 1, o.ring || 0, kind);
    // it burns the ship at its own mouth: fire is thrown back along the hull
    fx.puff(p.x, p.y, p.z, r * (5 + 4 * open), col[0] * f * (.12 + .9 * open), col[1] * f * (.12 + .9 * open), col[2] * f * (.12 + .9 * open)); fx.puff(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r, r * (1.5 + open), 2.4 * f * (1 + open), 2.4 * f * (1 + open), 2.4 * f * (1 + open), 0, 3);
    this.sign(kind, fx, p, d, r, col, t, f, seed, full, true, o.lip);
    // hot air: the stars behind the line are pulled to the side and shake. Black light pulls them in. Only the part of the line that the cameras see
    const S = min(L * 1.6, 9000); if (!full) { /* a weak computer bends no stars */ } else if (kind === 3) fx.vfx?.folds?.line(p, AT.copy(p).addScaledVector(N, S), r * (2.2 + .3 * sin(t * 3.1)), f * (.32 + .10 * sin(t * 7.3))); else if (kind === 6) fx.vfx?.folds?.line(p, AT.copy(p).addScaledVector(N, S), r * 3.2, f * .8);
    const v = fx.vfx; if (v) { v.lamp?.(H.copy(p).addScaledVector(d, r * 5), r * r * 1500 * f, col[0] * .7 + .3, col[1] * .7 + .3, col[2] * .7 + .3); if (full && v.gas?.now && o.gas !== 0) { GASO.r = r * .8; GASO.v = r * 22; GASO.dur = burn; GASO.reach = r * 9; GASO.reachMax = r * 26; GASO.color[0] = col[0]; GASO.color[1] = col[1]; GASO.color[2] = col[2]; v.gas.now(p, AT.copy(d).negate(), t, GASO); } }
  }
  // where the light goes in: small, white, and a little of the plate comes back. Where it comes out: all that was in its way
  arrive(fx, hit, d, t, q, r, col, g, seed, cap, full, o) {
    const late = o.late ?? .06, a = t - late; if (a < 0) return; const v = fx.vfx, burn = o.burn ?? SPANS.burn, f = q.fire * g * (1 - .75 * (o.calm || 0)), path = o.soft ? NONE : o.path || NONE, many = path.n ?? path.length ?? 0;
    if (f > 0) { const at = many ? path[0].a : hit; AT.copy(at).addScaledVector(d, -r * .8); fx.puff(AT.x, AT.y, AT.z, r * 3.4, col[0] * f * .35, col[1] * f * .35, col[2] * f * .35); fx.puff(AT.x, AT.y, AT.z, r * 1.5, 2.6 * f, 2.6 * f, 2.6 * f, 0, 3);
      const n = full ? 9 : 3; for (let i = 0; i < n; i++) { const life = .5 + .6 * rnd(i * 3 + 7), s = a / life + rnd(i * 5), b = floor(s), e = s - b, h = i * 83 + b * 19 + seed, w = rnd(h) * 6.283, l = r * (2 + 9 * rnd(h + 2) ** 2); ring(at, d, -l * e, r * .7 + l * e * (.5 + 1.6 * rnd(h + 1)), w, E); fx.bit(E.x, E.y, E.z, r * (.1 + .3 * rnd(h + 3) ** 2) * (1 - e * .5), h, a * 5, .8); }
      v?.lamp?.(H.copy(at).addScaledVector(d, -r * 6), r * r * 900 * f, col[0] * .7 + .3, col[1] * .7 + .3, col[2] * .7 + .3); }
    for (let i = 0; i < many; i++) this.burst(fx, path[i], d, a - i * .02, t - burn, f, r, col, seed + i * 31, cap, full, i);
  }
  // the hole on the far side. It opens with one hard blow: two of three pieces leave in the first moment. Light, melted metal and gas leave it along the line, fast, as long as the gun fires; then what is still hot runs out. old: seconds since the gun stopped
  burst(fx, h, d, a, old, f, r, col, seed, cap, full, k) {
    if (a < 0 || old > 3.2) return; const { b } = h, R = h.r ?? r * 2.4, on = old < 0 ? min(1, a * 9) : exp(-old * 1.7), kick = 1 + 1.6 * exp(-a * 3.2), v = fx.vfx, spread = h.wide ?? 1;
    if (f > 0) { fx.puff(b.x, b.y, b.z, R * 2.6, 1.5 * f * kick, .72 * f * kick, .30 * f * kick); fx.puff(b.x + d.x * r, b.y + d.y * r, b.z + d.z * r, R * .8, 2.4 * f, 2 * f, 1.5 * f, 0, 3); v?.lamp?.(H.copy(b).addScaledVector(d, R * 2.2), R * R * 420 * f * kick, 1, .62, .34); }
    // melted metal as round drops and no lines: the lines looked the same behind each beam
    for (let i = 0; i < cap.jet; i++) { const life = .28 + .9 * rnd(i * 3 + 1), s = a / life + rnd(i * 7 + seed), n = floor(s), z = i * 61 + n * 17 + seed; let e = s - n; if (a < e * life) { if (i % 3) e = a / life; else continue; } if ( rnd(z + 9) > (old < e * life ? 1 : exp((e * life - old) * 1.7))) continue; const w = rnd(z) * 6.283, q = R * .75 * Math.sqrt(rnd(z + 1)), go = r * (12 + 80 * rnd(z + 2) ** 2) * kick ** .5, out = go * (.05 + .34 * rnd(z + 3) ** 1.7) * spread, u = e * life, hot = (1 - e) ** 1.3, c = (2 + 5 * rnd(z + 5) ** 3) * (.35 + .65 * on);
      ring(b, d, go * u, q + out * u, w, E); fx.puff(E.x, E.y, E.z, r * (.10 + .34 * rnd(z + 6) ** 3), 1.5 * c * hot, .72 * c * hot * (.4 + .6 * hot), .32 * c * hot * hot, 0, 3); }
    for (let i = 0; i < cap.smoke; i++) { const life = .7 + 1.1 * rnd(i * 5 + 2), s = a / life + rnd(i * 11 + seed), n = floor(s), z = i * 47 + n * 23 + seed; let e = s - n; if (a < e * life) { if (i % 3) e = a / life; else continue; } if ( rnd(z + 9) > (old < e * life ? 1 : exp((e * life - old) * 1.7))) continue; const w = rnd(z) * 6.283, go = r * (9 + 26 * rnd(z + 2)), u = e * life, x = go * u * (1 - .28 * u), c = (1 - e) ** 1.6 * min(1, e * 9), hot = c * exp(-u * 3.2); ring(b, d, x, R * .5 * rnd(z + 1) + x * .24 * rnd(z + 3), w, E); fx.puff(E.x, E.y, E.z, R * (.6 + 2.4 * e), 3.2 * hot + .13 * c, 1.0 * hot + .12 * c, .36 * hot + .12 * c, .42 * c, 1, rnd(z + 4)); }
    for (let i = 0; i < cap.slag; i++) { const life = 1.6 + 1.8 * rnd(i * 5 + 3), s = a / life + rnd(i * 13 + seed), n = floor(s), z = i * 53 + n * 29 + seed; let e = s - n; if (a < e * life) { if (i % 3) e = a / life; else continue; } if ( rnd(z + 9) > (old < e * life ? 1 : exp((e * life - old) * 1.7))) continue; const w = rnd(z) * 6.283, u = e * life, go = r * (7 + 34 * rnd(z + 2) ** 1.6), y = R * .8 * rnd(z + 1) + go * (.08 + .34 * rnd(z + 3)) * u * spread; ring(b, d, go * u, y, w, E); const big = r * (.16 + 1.15 * rnd(z + 4) ** 4) * min(1, (1 - e) * 6); fx.bit(E.x, E.y, E.z, big, z % 997, u * (2 + 9 * rnd(z + 5)), .5 + rnd(z + 6)); if (i % 3 === 0) { const c = exp(-u * 1.5) * 1.8; fx.puff(E.x, E.y, E.z, big * 1.5, 1.5 * c, .55 * c, .14 * c); } }
    if (v && full && v.gas?.now && a > 0 && k < 2) { const G = OUT[k]; G.r = R * .8; G.v = r * 38; G.dur = max(.1, old > 0 ? a - old : 60); G.reach = r * 24; G.reachMax = r * 60; G.seed = seed; v.gas.now(b, d, a, G); }
  }
}
const OUT = [0, 1].map(() => ({ r: 6, v: 200, angle: .40, amount: 2.2, dur: 1, life: 1.9, color: [.62, .56, .52], heat: 1.7, glow: .1, reach: 100, reachMax: 300, seed: 1 }));
const ring = (p, d, x, r, w, out) => out.copy(p).addScaledVector(d, x).addScaledVector(U, cos(w) * r).addScaledVector(W, sin(w) * r);
// a place near place x of the skin, but not the same. Six tries, the nearest wins
const near = (skin, x, h) => { let b = 1e18, k = (x + 1) % skin.length; for (let i = 0; i < 6; i++) { const y = floor(rnd(h + 20 + i) * skin.length); if (y === x) continue; const l = skin[x].p.distanceToSquared(skin[y].p); if (l < b) { b = l; k = y; } } return k; };
