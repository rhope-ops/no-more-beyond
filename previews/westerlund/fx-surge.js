// A heavy energy weapon that its ship can hardly hold. Four beats: strain, held breath, release, after. And what the shot does at the place where it arrives.
//   const s = new Surge(scene, { level: 'full' | 'cheap' });      once for a scene. s.dispose() at the end
//   s.begin(); const q = s.shot(fx, mouth, hit, a, o); s.end();    for each picture. a: seconds since the strain began, hit: Vector3 in the world
//   q.load 0 to 1.2 (uneven: it slips and catches), q.dark 0 to 1, q.held, q.fire 0 to 1, q.after 0 to 1, q.t: seconds since the light left (below 0: not yet)
// mouth: from mouths.js, or { p, d, r } in the world. fx: class Fx of show-weapons-kit.js, or anything with line, puff and bit
// o.strain, o.hold, o.burn, o.fade: seconds of the four beats. o.r: radius of the core (default: the mouth). o.c: colour of the coat, o.hot: colour of the core. o.seed. o.k: strength. o.bend: how far the line whips, in core radii
// o.dark: the film draws the ball. o.skin: places on the hull round the gun, [{ p, n }] in the world, for the arcs. o.ball: radius of the light that eats the target (0: none), o.eat: seconds that it stays, o.white: how bright it is. o.coat: width of the boiling coat, o.wild 0 to 1: loops and branches, o.near: light on the dust near the line, o.ring: metres from the gun to the ring that is out of step (0: no rings). o.late: seconds that the light needs to arrive. o.soft: it ends in a shield, so nothing flies off a plate. o.span: metres at each end of a long line where loops, branches and dust stand (default: the whole line)
// A pure function of a: it can run back or stand still. Fixed pools, no random call, nothing made in a picture. Three draw calls for all shots of a scene; no full-screen pass at any level (at 'full' the gas of fx-gas.js joins if the film has it)
import { THREE, NOISE, OVER, SAFE, volume } from './fx-core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { sin, cos, exp, floor, max, min, PI } = Math;
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ease = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (i) => { const x = sin(i * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
// two shots at a time. threads: for EACH shot, own: for the film itself (thread() and arc() called from outside), so nobody takes the threads of another
export const SHOTS = 2, CAP = { full: { threads: 104, own: 96, arcs: 40, lines: 150, puffs: 26, bits: 46 }, cheap: { threads: 48, own: 96, arcs: 18, lines: 44, puffs: 12, bits: 12 } };
const NONE = {}, WHITE = [1, .97, .94], BLUE = [.35, .62, 1.5];

// ---------- the four beats as numbers. Kept apart from the drawing: the fight, the sound and the tests read them too
export const SPANS = { strain: 2.6, hold: .24, burn: 1.5, fade: 3.4 };
const SLIP = [.34, .58, .8];
// the load grows, slips and catches again. u: 0 to 1
export const load = (u, seed = 1) => { if (u <= 0) return 0; u = min(1, u); let k = u ** 1.7 * 1.15; for (let i = 0; i < 3; i++) { const at = SLIP[i] + .07 * (rnd(seed * 7 + i) - .5), d = u - at; if (d > 0) k *= 1 - .72 * exp(-d * 15) * (1 - exp(-d * 160)); } return k; };
export const beats = (a, o = NONE, q = {}) => {
  const strain = o.strain ?? SPANS.strain, hold = o.hold ?? SPANS.hold, burn = o.burn ?? SPANS.burn, fade = o.fade ?? SPANS.fade, seed = o.seed ?? 1, t = a - strain - hold; q.t = t; q.a = a;
  q.load = a > 0 && a < strain ? load(a / strain, seed) : 0; q.held = a >= strain && t < 0 ? 1 : 0; q.dark = t < 0 ? sat(a / max(strain, 1e-6) * 1.15) : exp(-t * .45) * (t < burn + fade ? 1 : 0);
  // it does not burn evenly: two slow heaves, and once it nearly tears off. Slow, so that it is no flicker
  const wait = o.late > .2 ? o.late * .85 : 0, t1 = t - wait, u = t1 / (burn - wait); q.run = t1 < 0 ? 0 : min(1, t1 / max((o.late ?? .06) - wait, 1e-6)); q.fire = t1 >= 0 && u < 1 ? min(1, .55 + t1 * 9) * (1 - .3 * ease(.42, .5, u) * (1 - ease(.5, .62, u))) * (1 - ease(.86, 1, u)) * (.94 + .06 * sin(t * 13 + seed)) : 0;
  q.after = t < burn ? 0 : t < burn + fade ? 1 - (t - burn) / fade : 0; q.old = max(0, t - burn); return q; };

// ---------- the line itself: a ribbon that faces the camera, but each pixel looks through a round body of boiling gas. x: metres from the gun, y: in core radii
const SEG = 150, wide = (cheap) => (cheap ? 6.5 : 9); // half width of the ribbon in core radii: at 'cheap' the glow has fewer pixels
const LINE_V = (cheap) => `attribute vec3 iA,iB;attribute vec4 iC,iD,iE;uniform float uW,uPx;varying vec2 vQ;varying vec3 vP;varying vec4 vC,vD,vE;varying float vL,vM;
void main(){float L=length(iB-iA),r=iD.x,t=position.x;t=t+(t-3.*t*t+2.*t*t*t)*.75;t*=iD.y;float x=t*L;vec3 d=(iB-iA)/L,u=normalize(cross(d,abs(d.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),v=cross(d,u);
 // it whips between two fixed ends
 float pin=min(1.,x/(r*26.))*min(1.,(L-x)/(r*20.)),s=iD.w*6.3,b=iE.x*r*pin*pin*(3.-2.*pin);
 vec3 c=iA+d*x+u*b*(sin(x*.011+s-uW*5.1)*.62+sin(x*.027-uW*9.3+s*2.)*.3+sin(x*.071+uW*15.)*.1)+v*b*(cos(x*.009-uW*4.3+s)*.62+sin(x*.031+uW*8.1+s)*.3+sin(x*.063-uW*17.)*.1);
 vec4 p=viewMatrix*vec4(c,1.);vec3 q=mat3(viewMatrix)*d,e=cross(q,normalize(p.xyz));float l=length(e);e=l>1e-3?e/l:vec3(0.,1.,0.);float px=-p.z*uPx/r,wide=max(${wide(cheap).toFixed(1)},px*3.);
 p.xyz+=e*position.y*wide*r;vQ=vec2(x,position.y*wide);vP=c;vC=iC;vD=iD;vE=iE;vL=L;vM=px;gl_Position=projectionMatrix*p;if(p.z>-.5)gl_Position=vec4(2.,2.,2.,1.);}`;
const LINE_F = (cheap) => `varying vec2 vQ;varying vec3 vP;varying vec4 vC,vD,vE;varying float vL,vM;uniform float uW;${NOISE}
void main(){float r=vD.x,x=vQ.x/r,b=abs(vQ.y),L=vL/r,fire=vD.z,old=vE.y,seed=vD.w,left=vC.a,K=vE.z;vec3 col=vC.rgb,c=vec3(0.);float a=0.,far=smoothstep(.05,.6,vM);
 float dust=T(vP*.0037+uW*.003).r*.8+T(vP*.021).g*.6;
 if(fire>0.){
  // the root is thrown wide at the mouth, the head at the hit
  float root=exp(-x/5.)*1.5+exp(-(L-x)/7.)*1.3,n0=T(vec3(x*.013-uW*1.9,seed,uW*.23)).r,n1=T(vec3(x*.045-uW*3.4,vQ.y*.045,uW*.6+seed)).a;
  // rings of light run along the line in step (vE.w above 0). One is late: there the line swells, and behind it the line is thin
  float beat=0.,odd=0.;if(vE.w>0.){float y=(fract(x/26.-uW*1.5)-.5)*26.,z=x-vE.w/r;beat=exp(-y*y*.3);odd=exp(-z*z*.035);beat*=1.-odd;n0*=1.-.7*smoothstep(-34.,-4.,z)*step(z,0.)*(1.-odd);}
  float w=(.5+.9*mix(.3,n0,min(1.,K))+root*.4)*(1.+.2*beat+.35*odd),core=exp(-pow(b/(w*(.55+.75*n1)),2.2)*1.5);
  float R=(2.5+2.9*n0+root*1.7)*K*(1.+.5*beat+.8*odd),m=0.;
${cheap ? ' float n2=T(vec3(x*.03-uW*2.6,vQ.y*.11+seed,uW*.9)).a;m=smoothstep(R*1.25,R*.25,b+(n2-.6)*3.4)*(.25+2.6*pow(max(0.,n2*1.5-.55),2.));' : `
  float Z=sqrt(max(0.,R*R*2.-b*b));for(int i=0;i<6;i++){float z=((float(i)+.5)/3.-1.)*Z,rr=sqrt(b*b+z*z);vec3 q=vec3(x*.021-uW*2.3-rr*.05,vQ.y*.075+seed,z*.075+uW*.7);float e=T(q).a,f=T(q*2.9+.3).a;m+=smoothstep(R*1.2,R*.45,rr+(e-.6)*6.5+(f-.6)*3.)*(.03+6.5*pow(max(0.,e*.85+f*.8-.86),1.7));}m*=Z*.12;`}
  float side=smoothstep(${wide(cheap).toFixed(1)},${cheap ? '3.' : '3.5'},b)*smoothstep(b*.9-1.,b*.9+1.4,x)*smoothstep(b*.7-1.,b*.7+1.,L-x),h=.03*exp(-b*.5)*(.2+2.4*dust*dust)*side;
  if(vE.w>0.)m*=.45+.5*beat+.5*odd;c=(vC.rgb*m*.85+vC.rgb*vC.rgb*m*m*.25)*side*fire+vC.rgb*h*(1.+root)*fire+mix(vC.rgb,vec3(1.,.98,.96),.8)*core*smoothstep(b*.9-.8,b*.9+.6,x)*(1.25+.5*n1+.8*root*exp(-b))*fire;
  // far away the line is under a few pixels: it stays a hard bright thread
  c+=mix(vC.rgb,vec3(1.),.6)*far*exp(-b*b*.5/(vM*vM+.3))*1.4*fire;a=min(.85,m*.35+core);}
 else if(left>0.){
  // vE.w above 0 (o.span): the line of a fight is kilometres long and is seen from its end, so its gas is stretched, else it looks like blocks
  // what stays: a tube of glowing gas. It swells, gets a waist here and there, and the waists tear: knots
  if(vE.w>0.)x*=.32;float u=1.-left,n=T(vec3(x*.0105+seed,.31,old*.012)).r,n2=T(vec3(x*.04+seed,vQ.y*.03+.5,old*.03)).a,k=smoothstep(.36+.25*u,.44+.42*u,n*.72+n2*.27),R=(1.1+2.6*sqrt(u))*(.25+.95*k);
  float e=T(vec3(x*.05-old*.05,vQ.y*.09+seed,old*.09)).a,f=T(vec3(x*.17,vQ.y*.21+seed,old*.13)).a,d=smoothstep(R*1.2,R*.15,b+(e-.6)*2.6+(f-.6)*1.2)*mix(1.,k,smoothstep(.05,.4,u));
  float hot=exp(-old*2.2)*(.25+.6*e)+.13*left;c=mix(col*vec3(.8,.55,.5),col*1.1+.12,hot)*d*(hot*2.4*(.35+1.6*pow(max(0.,e*1.6-.6),2.))+.05)*smoothstep(0.,.25,left);c+=mix(col,vec3(1.),.7)*exp(-b*b*(3.+old*9.))*exp(-old*5.)*2.;a=d*.33*smoothstep(0.,.3,left);}
 // near the camera the line fills the picture: less light, so that its body is seen and the eye is not blind
 gl_FragColor=vec4(c*mix(.42,1.,smoothstep(.015,.16,vM)),a);${SAFE}}`;

// ---------- a thread: a bent line with soft light, for arcs, loops, branches. jag above 0: broken as a spark
const TSEG = 44;
const THREAD_V = `attribute vec3 iA,iB,iC,iD;attribute vec4 iE,iF;uniform float uPx;varying vec2 vU;varying vec4 vC;varying vec2 vS;float h(float x){return fract(sin(x*127.1+iF.w*31.7)*43758.5453)*2.-1.;}
void main(){float t=position.x,q=1.-t;vec3 c=iA*q*q*q+iB*3.*q*q*t+iC*3.*q*t*t+iD*t*t*t,d=normalize(3.*q*q*(iB-iA)+6.*q*t*(iC-iB)+3.*t*t*(iD-iC)+1e-5);
 vec3 u=normalize(cross(d,abs(d.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),v=cross(d,u);float j=t*${TSEG}.,f=fract(j/6.+.001),i=floor(j/6.+.001),z=iF.z*min(1.,sin(t*3.1416)*1.6);j=floor(j+.5);c+=(u*(mix(h(i),h(i+1.),f)+.42*h(j+40.))+v*(mix(h(i+70.),h(i+71.),f)+.42*h(j+140.)))*z;
 vec4 p=viewMatrix*vec4(c,1.);vec3 e=cross(mat3(viewMatrix)*d,normalize(p.xyz));float l=length(e);e=l>1e-3?e/l:vec3(0.,1.,0.);float w=mix(iF.x,iF.y,t)*(.45+1.1*abs(h(floor(t*9.)+7.)*(1.-fract(t*9.))+h(floor(t*9.)+8.)*fract(t*9.))),m=-p.z*uPx*1.2,k=max(w,m);p.xyz+=e*position.y*k;vU=vec2(t,position.y);vC=vec4(iE.rgb*min(1.,w/m*.8+.2),iE.a);vS=vec2(iF.w,length(iD-iA)/max(w,.01));gl_Position=projectionMatrix*p;if(p.z>-.5)gl_Position=vec4(2.,2.,2.,1.);}`;
const THREAD_F = `varying vec2 vU;varying vec4 vC;varying vec2 vS;uniform float uW;${NOISE}void main(){float y=vU.y,n=T(vec3(vU.x*.6+vS.x,y*.08,uW*.8+vS.x*3.)).a,b=mix(1.,smoothstep(.40,.72,n)*1.5,vC.a);float g=exp(-y*y*60.)*1.5+exp(-y*y*6.)*.13-.001;gl_FragColor=vec4(vC.rgb*max(0.,g)*b,0.);${SAFE}}`;

// ---------- the light that grows from the hit. Its edge is calm and sharp. Inside it boils
const BALL_V = 'attribute vec4 iP,iC,iK;varying vec3 vP;varying vec4 vB,vC,vK;void main(){vP=iP.xyz+position*iP.w;vB=iP;vC=iC;vK=iK;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}';
const BALL_F = (cheap) => `varying vec3 vP;varying vec4 vB,vC,vK;uniform float uW;${NOISE}void main(){vec3 d=normalize(vP-cameraPosition),q=(vP-vB.xyz)/vB.w;float b=dot(q,d),f=clamp(-b,0.,1.),l=2.*f,rim=pow(1.-f,5.);vec3 c=vec3(0.);float a=0.;
 for(int i=0;i<${cheap ? 3 : 9};i++){float s=(float(i)+.35)/${cheap ? '3.' : '9.'};vec3 p=q+d*l*s;float r=length(p);float t=uW*.45+1.5*(1.-r),u=cos(t),v=sin(t);p=vec3(p.x*u-p.z*v,p.y,p.x*v+p.z*u);vec3 z=p*.21*vK.y+vec3(vK.x,-uW*.07,uW*.05),w=vec3(T(z*.9+.3).r,T(z*.9+.6).g,T(z*.9).b)-.5;float e=T(z+w*.22).a,g=T(z*3.1+w*.5-uW*.08).a,h=T(z*1.7+w*.35+uW*.03).g,vein=smoothstep(.01,.13,abs(h-.5)),m=smoothstep(.70,1.06,e*.75+g*.5)*vein,s1=smoothstep(.8,.99,r)*smoothstep(.52,.72,h),k=(1.-a)*${cheap ? '.55' : '.3'}*(1.25-.55*m)*min(1.,l*3.);
  c+=k*(vC.rgb*vC.rgb*(.03+1.15*m+.4*s1*vein)+vC.rgb*m*m*.7+mix(vC.rgb,vec3(1.),.6)*(m*m*m*m*2.8+1.1*exp(-r*r*(13.+20.*vK.z))*vein));a+=k*.95;}
 c+=mix(vC.rgb,vec3(1.),.55)*(rim*.9+.015)*vC.a;a=max(min(a*1.25,1.),rim);gl_FragColor=vec4(c*vK.w,a*min(1.,vK.w*3.));${SAFE}}`;

const NAMES = { iA: 3, iB: 3, iC: 4, iD: 4, iE: 4 }, TNAMES = { iA: 3, iB: 3, iC: 3, iD: 3, iE: 4, iF: 4 }, BNAMES = { iP: 4, iC: 4, iK: 4 };
const strip = (n) => { const p = [], x = []; for (let i = 0; i <= n; i++) { p.push(i / n, -1, 0, i / n, 1, 0); if (i < n) x.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(x); return g; };
const pool = (g, names, n) => { const A = []; for (const k in names) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * names[k]), names[k]).setUsage(THREE.DynamicDrawUsage); a.addUpdateRange(0, 1); a.clearUpdateRanges = () => {}; g.setAttribute(k, a); A.push(a); } g.instanceCount = 0; return A; };
const P = V(), A = V(), B = V(), C = V(), D = V(), E = V(), U = V(), W = V(), H = V(), AT = V(), GASO = { r: 4, v: 60, angle: .9, amount: 2, dur: .5, life: 1.8, color: [1, 1, 1], heat: 0, glow: .5, reach: 40, reachMax: 200, seed: 3 };

export class Surge {
  constructor(scene, { level = 'full' } = NONE) {
    this.level = level; this.cap = CAP[level]; const cheap = level !== 'full'; this.u = { uN: { value: volume() }, uW: { value: 0 }, uPx: { value: .001 } }; this.qs = Array.from({ length: SHOTS }, () => ({})); this.made = []; this.n = this.nt = this.nb = this.shots = this.used = this.own = this.refused = 0; this.inside = false; // refused: threads that found no room in this picture
    const mesh = (g, vertexShader, fragmentShader, order, more = NONE) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: this.u, vertexShader, fragmentShader, ...more })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); this.made.push(m); return m; };
    const g = strip(SEG); this.L = pool(g, NAMES, SHOTS); this.line = mesh(g, LINE_V(cheap), LINE_F(cheap), 7); const t = strip(TSEG); this.T = pool(t, TNAMES, this.cap.threads * SHOTS + this.cap.own); this.threads = mesh(t, THREAD_V, THREAD_F, 8);
    const s = new THREE.SphereGeometry(1, 40, 26), b = new THREE.InstancedBufferGeometry(); b.index = s.index; b.setAttribute('position', s.attributes.position); this.B = pool(b, BNAMES, SHOTS); this.ball = mesh(b, BALL_V, BALL_F(cheap), 6, { side: THREE.FrontSide }); const z = new THREE.Vector2();
    this.line.onBeforeRender = this.threads.onBeforeRender = (r, _, c) => { const k = r.getRenderTarget(); this.u.uPx.value = 2 / (c.projectionMatrix.elements[5] * (k ? k.height : r.getDrawingBufferSize(z).y)); };
  }
  begin(w) { this.n = this.nt = this.nb = this.shots = this.own = this.refused = 0; if (w !== undefined) this.u.uW.value = w; }
  end() { this.send(this.line, this.L, this.n); this.send(this.threads, this.T, this.nt); this.send(this.ball, this.B, this.nb); }
  // the ranges are made once (pool) and stay after the upload: a picture makes no object
  send(m, l, n) { m.geometry.instanceCount = n; m.visible = n > 0; if (n) for (let i = 0; i < l.length; i++) { const a = l[i]; a.updateRanges[0].count = n * a.itemSize; a.needsUpdate = true; } }
  dispose() { for (const m of this.made) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.made.length = 0; }
  // jag: metres that the line breaks to the side. gaps 0 to 1
  thread(a, b, c, d, w0, w1, col, k, jag, seed, gaps = 0) { if (!(k > .004)) return; if (this.inside ? this.used >= this.cap.threads : this.own >= this.cap.own) { this.refused++; return; } if (this.inside) this.used++; else this.own++; const i = this.nt++, [x0, x1, x2, x3, e, f] = this.T; x0.setXYZ(i, a.x, a.y, a.z); x1.setXYZ(i, b.x, b.y, b.z); x2.setXYZ(i, c.x, c.y, c.z); x3.setXYZ(i, d.x, d.y, d.z); e.setXYZW(i, col[0] * k, col[1] * k, col[2] * k, gaps); f.setXYZW(i, w0, w1, jag, (seed * .618) % 97); }
  // a spark that jumps from one place of a hull to the next and stands off the plate between them
  arc(p, n, q, m, w, col, k, seed) { const l = p.distanceTo(q); A.copy(p).lerp(q, .3).addScaledVector(n, l * .16); B.copy(p).lerp(q, .7).addScaledVector(m, l * .16); this.thread(p, A, B, q, w, w * .5, col, k, l * .07, seed, .35); }
  // the ball at the hit. k: strength, calm: 0 bright heart, 1 empty heart
  orb(p, r, col, k = 1, seed = 1, fine = 1, calm = 0) { if (this.nb >= SHOTS || !(r > .01) || !(k > 0)) return; const i = this.nb++, [a, b, c] = this.B; a.setXYZW(i, p.x, p.y, p.z, r); b.setXYZW(i, col[0], col[1], col[2], 1); c.setXYZW(i, (seed * .37) % 1, fine, calm, k); }
  beam(a, b, r, col, run, fire, bend, old, left, seed, coat = 1, ring = 0) { if (this.n >= SHOTS) return; const i = this.n++, [x, y, c, d, e] = this.L; x.setXYZ(i, a.x, a.y, a.z); y.setXYZ(i, b.x, b.y, b.z); c.setXYZW(i, col[0], col[1], col[2], left); d.setXYZW(i, r, run, fire, (seed * .271) % 1); e.setXYZW(i, bend, old, coat, ring); }

  // more than SHOTS shots in one picture: the others get their beats and no light. The q of a shot is good until the next picture
  shot(fx, m, hit, a, o = NONE) {
    const i = this.shots++; if (i >= SHOTS) return beats(a, o, {}); this.inside = true; this.used = 0; const q = this.one(fx, m, hit, a, o, this.qs[i]); this.inside = false; return q;
  }
  one(fx, m, hit, a, o, out) {
    const q = beats(a, o, out), { t } = q, r = o.r ?? m.r, col = o.c || BLUE, g = o.k ?? 1, seed = o.seed ?? 1, burn = o.burn ?? SPANS.burn, fade = o.fade ?? SPANS.fade, full = this.level === 'full', cap = this.cap, { p, d } = m, skin = o.skin || NONE, ns = skin.length || 0; if (a <= 0 || t > burn + fade + 6) return q;
    U.set(0, 1, 0).addScaledVector(d, -d.y); if (U.lengthSq() < .01) U.set(0, 0, 1).addScaledVector(d, -d.z); U.normalize(); W.crossVectors(d, U); const v = fx.vfx, L = p.distanceTo(hit);
    // arcs on the hull. In the strain more and more; after the shot fewer and fewer, until one is left and that one dies too
    if (ns > 1) { const k = t < 0 ? q.load : .9 * exp(-max(0, t - burn) * .55) * (q.t > 0 ? 1 : 0), many = q.held ? 0 : floor(cap.arcs * k + (t > burn && t < burn + fade ? 1 : 0)); for (let i = 0; i < many; i++) { const life = .1 + .22 * rnd(i * 5 + seed), s = a / life + rnd(i * 3 + 9), b = floor(s), f = s - b, h = i * 37 + b * 11 + seed; if (rnd(h) > .72) continue; const x = floor(rnd(h + 1) * ns), y = near(skin, x, h), S0 = skin[x], S1 = skin[y]; this.arc(S0.p, S0.n, S1.p, S1.n, r * (.10 + .12 * rnd(h + 2)), col, g * (1 - f) * (2 + 4 * k) * (.4 + rnd(h + 3)), h); } }
    if (t < 0 && !q.held) this.strain(fx, m, a, q, r, col, g, seed, cap, full, o);
    else if (q.held) { fx.puff(p.x, p.y, p.z, r * .3, 9, 9, 9.4, 0, 3); fx.puff(p.x, p.y, p.z, r * 1.1, col[0] * .5, col[1] * .5, col[2] * .5); }
    else if (t < burn) this.release(fx, m, hit, t, q, r, col, g, seed, cap, full, o, L);
    else {
      if (t < burn + fade) { this.beam(p, hit, r, col, 1, 0, (o.bend ?? 1.2) * (1 + (t - burn) * 1.4), t - burn, q.after * min(1, g), seed, 1, o.span ? 1 : 0); }
      // the barrel is white hot and drips
      const h = exp(-(t - burn) * .55), n = full ? 26 : 6; fx.puff(p.x, p.y, p.z, r * 1.5, 2.6 * h * h, 1.1 * h * h * h, .5 * h * h * h * h); for (let i = 0; i < n; i++) { const s = (t - burn) * .7 + rnd(i + seed), b = floor(s), f = s - b, j = i * 19 + b * 7 + seed, w = rnd(j) * 6.283; if (b < 1 && f < rnd(i + seed)) continue; const l = r * (.4 + 7 * f * f * (.4 + rnd(j + 1))), c = h * (1 - f) ** 1.5; E.copy(p).addScaledVector(U, cos(w) * r * .9 - l * .5).addScaledVector(W, sin(w) * r * (.9 + f * .6)).addScaledVector(d, l * rnd(j + 2)); fx.line(E.x, E.y, E.z, E.x - U.x * r * .16, E.y - U.y * r * .16, E.z - U.z * r * .16, r * .02, r * .045, 8 * c, 3.6 * c, 1.1 * c * c, 0, 0); }
      v?.lamp?.(H.copy(p).addScaledVector(d, r), r * r * 90 * h * h, 1, .45, .16); }
    if (t >= 0) this.arrive(fx, hit, d, t, q, r, col, g, seed, cap, full, o);
    return q;
  }
  strain(fx, m, a, q, r, col, g, seed, cap, full, o) {
    const { p, d } = m, k = q.load, R = o.reach ?? r * 16, T = o.strain ?? SPANS.strain, u = a / T, nl = floor(cap.lines * .7), f0 = g * k;
    // dust and thin light fall into the mouth, on paths that turn round the axis
    for (let i = 0; i < nl; i++) { const life = 1.1 - .6 * u, s = a / life + rnd(i * 7 + seed), b = floor(s), e = s - b, h = i * 31 + b * 17 + seed; if (rnd(h + 5) > .15 + k) continue; const w = rnd(h) * 6.283, y = rnd(h + 1), r0 = R * (.35 + .65 * rnd(h + 2)); this.fall(p, d, r0, y, w, e, E); this.fall(p, d, r0, y, w, min(1, e + .05 + .05 * e), P); const f = f0 * (.12 + 1.6 * e * e * e) * min(1, e * 6); fx.line(E.x, E.y, E.z, P.x, P.y, P.z, r * .012, r * .03, col[0] * f + f * .2, col[1] * f + f * .2, col[2] * f + f * .2, 0, 1); }
    for (let i = 0; i < cap.bits; i++) { const life = 2.4 - u, s = a / life + rnd(i * 3 + 50 + seed), b = floor(s), e = s - b, h = i * 23 + b * 13 + seed + 900; if (rnd(h + 5) > u * 1.4 || e > .93) continue; this.fall(p, d, R * (.4 + .5 * rnd(h + 2)), .15 + .8 * rnd(h + 1), rnd(h) * 6.283, e, E); fx.bit(E.x, E.y, E.z, r * (.04 + .16 * rnd(h + 3) ** 3) * (1 - e * .4), h, a * (1 + 5 * rnd(h + 4)) + e * 9, .5); }
    // the light in the throat. It is not round and not quiet: three hot places that fight for one place
    for (let i = 0; i < 3; i++) { const w = a * (2.1 + i * .9) + i * 2.1 + seed, s = r * .55 * (1 - .6 * k); P.copy(p).addScaledVector(U, cos(w) * s).addScaledVector(W, sin(w * 1.3) * s); const f = f0 * (.5 + .5 * sin(a * (5 + i * 2.3) + i)); fx.puff(P.x, P.y, P.z, r * (.5 + .9 * k), col[0] * f * 1.1, col[1] * f * 1.1, col[2] * f * 1.1, 0, 0); }
    fx.puff(p.x, p.y, p.z, r * (.25 + .3 * k), 6 * f0, 6 * f0, 6.4 * f0, 0, 3); fx.puff(p.x, p.y, p.z, r * (3 + 3 * k), col[0] * f0 * .16, col[1] * f0 * .16, col[2] * f0 * .16);
    // short threads burst out of the mouth and are pulled back in
    const n = floor((full ? 26 : 7) * k); for (let i = 0; i < n; i++) { const life = .3 + .3 * rnd(i + seed), s = a / life + rnd(i * 9), b = floor(s), e = s - b, h = i * 41 + b * 7 + seed, w = rnd(h) * 6.283, w2 = w + .8 + 1.4 * rnd(h + 1), l = r * (.5 + 3.4 * rnd(h + 2) ** 2 * k) * sin(e * PI) ** .6; ring(p, d, 0, r * .9, w, C); ring(p, d, l * .9, r * .9 + l, w, A); ring(p, d, l * .7, r * .9 + l, w2, B); ring(p, d, 0, r * .9, w2, D); this.thread(C, A, B, D, r * .13, r * .05, col, f0 * 2.6 * sin(e * PI), r * .16, h, 1); }
    fx.vfx?.lamp?.(H.copy(p).addScaledVector(d, r * 1.6), r * r * 260 * f0, col[0], col[1], col[2]);
  }
  // a way into the mouth: far and slow, then fast. y: 0 in front, 1 beside
  fall(p, d, R, y, w, e, out) { const z = 1 - e ** 2.6, s = R * z, b = w + 2.1 * e * e; return out.copy(p).addScaledVector(d, s * (1 - y) * .9).addScaledVector(U, cos(b) * s * (.25 + .75 * y)).addScaledVector(W, sin(b) * s * (.25 + .75 * y)); }
  release(fx, m, hit, t, q, r, col, g, seed, cap, full, o, L) {
    const { p, d } = m, run = q.run, f = q.fire * g, burn = o.burn ?? SPANS.burn; if (f <= 0) return; t = max(0, t - (o.late > .2 ? o.late * .85 : 0)); const open = exp(-t * 8); this.beam(p, hit, r * (1 + .5 * open), col, run, f * (1 + 1.4 * open), (o.bend ?? 1.2) * (.5 + 1.1 * t / burn), 0, 0, seed, o.coat ?? 1, o.ring || 0);
    // it burns the ship at its own mouth: fire is thrown back along the hull
    fx.puff(p.x, p.y, p.z, r * (5 + 4 * open), col[0] * f * (.22 + 1.1 * open), col[1] * f * (.22 + 1.1 * open), col[2] * f * (.22 + 1.1 * open)); fx.puff(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r, r * (1.5 + open), 2.4 * f * (1 + open), 2.4 * f * (1 + open), 2.4 * f * (1 + open), 0, 3);
    const far = o.span > 0 && L > o.span * 2 ? L - o.span : 0, S = far ? o.span : L; // a long line: what leaves it stands near its two ends, where the cameras are
    const n = full ? 20 : 8; for (let i = 0; i < n; i++) { const life = .22 + .3 * rnd(i * 3 + seed), s = t / life + rnd(i * 9), b = floor(s), e = s - b, h = i * 43 + b * 13 + seed, w = rnd(h) * 6.283, l = r * (4 + 13 * rnd(h + 1)) * (.3 + .7 * e); ring(p, d, r * .3, r * .8, w, C); ring(p, d, r * 1.2, r * (1.6 + 1.6 * e), w + .2, A); ring(p, d, -l * .4, r * (2 + 1.4 * e), w + .5, B); ring(p, d, -l, r * (1.5 + 2.6 * e), w + .9 * rnd(h + 2), D); this.thread(C, A, B, D, r * .5, r * .12, col, f * 2.4 * (1 - e) * min(1, e * 8), r * .35, h, .8); }
    // loops lift off the line and fall back into it, branches leave it and find nothing
    const wild = o.wild ?? 1, loops = floor((full ? 15 : 6) * wild); if (run >= 1) for (let i = 0; i < loops; i++) { const life = .34 + .4 * rnd(i * 3 + 2), s = t / life + rnd(i * 11), b = floor(s), e = s - b, h = i * 59 + b * 23 + seed, x = (i % 2 ? far : 0) + S * (.04 + .8 * rnd(h) ** 1.4) + e * r * 26, w = rnd(h + 1) * 6.283, l = r * (5 + 26 * rnd(h + 2) ** 2), up = r * (3 + 11 * rnd(h + 3) ** 2) * sin(e * PI) ** .7; if (x + l > L) continue; ring(p, d, x, r * .6, w, C); ring(p, d, x + l * .5, up * 1.5, w - .3, A); ring(p, d, x + l * 1.1, up * 1.1, w + .35, B); ring(p, d, x + l * 1.2, r * .6, w + .1, D); this.thread(C, A, B, D, r * .7, r * .1, col, f * 1.7 * sin(e * PI), r * .45, h, 1); }
    const forks = floor((full ? 9 : 4) * wild); for (let i = 0; i < forks; i++) { const life = .13 + .16 * rnd(i * 7 + 1), s = t / life + rnd(i * 5), b = floor(s), e = s - b, h = i * 71 + b * 29 + seed; if (rnd(h + 6) > .7) continue; const x = (i % 2 ? far : 0) + S * rnd(h) * .85 * run, w = rnd(h + 1) * 6.283, l = r * (9 + 20 * rnd(h + 2)), z = r * (4 + 9 * rnd(h + 3)); ring(p, d, x, r * .4, w, C); ring(p, d, x + l * .4, z * .3, w, A); ring(p, d, x + l * .7, z * .9, w + .2, B); ring(p, d, x + l, z * 1.2, w + .3, D); this.thread(C, A, B, D, r * .26, r * .03, col, f * 3 * (1 - e) ** 1.5, r * 1.1, h, .5); }
    // dust near the line is lit and pushed out of the way
    const nl = floor(cap.lines * .55); for (let i = 0; i < nl; i++) { const life = .5 + .5 * rnd(i + 3), s = t / life + rnd(i * 13), e = s - floor(s), h = i * 17 + floor(s) * 31 + seed, x = (i % 2 ? far : 0) + S * rnd(h) ** 1.6 * run, w = rnd(h + 1) * 6.283, y = r * (2.5 + 26 * e ** .6 * rnd(h + 2)), c = f * 1.5 * (o.near ?? 1) * (1 - e) ** 2 * min(1, e * 9); ring(p, d, x, y, w, E); ring(p, d, x + r * (1 + 4 * (1 - e)), y + r * 1.6 * (1 - e), w, P); fx.line(E.x, E.y, E.z, P.x, P.y, P.z, r * .03, r * .06, col[0] * c + c * .3, col[1] * c + c * .3, col[2] * c + c * .3, 0, 1); }
    const v = fx.vfx; if (v) { v.lamp?.(H.copy(p).addScaledVector(d, r * 5), r * r * 1500 * f, col[0] * .7 + .3, col[1] * .7 + .3, col[2] * .7 + .3); if (full && v.gas?.now && o.gas !== 0) { GASO.r = r * .8; GASO.v = r * 22; GASO.dur = burn; GASO.reach = r * 9; GASO.reachMax = r * 26; GASO.color[0] = col[0]; GASO.color[1] = col[1]; GASO.color[2] = col[2]; v.gas.now(p, AT.copy(d).negate(), t, GASO); } }
  }
  arrive(fx, hit, d, t, q, r, col, g, seed, cap, full, o) {
    const late = o.late ?? .06, a = t - late; if (a < 0) return; const v = fx.vfx, burn = o.burn ?? SPANS.burn, f = q.fire * g;
    if (f > 0) { AT.copy(hit).addScaledVector(d, -r * 1.5); fx.puff(AT.x, AT.y, AT.z, r * 6, col[0] * f * .3, col[1] * f * .3, col[2] * f * .3); fx.puff(AT.x, AT.y, AT.z, r * 1.5, 2.4 * f, 2.4 * f, 2.4 * f, 0, 3);
      // matter that the light pushes off the plate, back and to the sides
      const n = o.soft ? 0 : full ? 18 : 6; for (let i = 0; i < n; i++) { const life = .18 + .3 * rnd(i * 3 + 7), s = a / life + rnd(i * 5), b = floor(s), e = s - b, h = i * 83 + b * 19 + seed, w = rnd(h) * 6.283, l = r * (5 + 20 * rnd(h + 1)) * (.25 + .75 * e); ring(hit, d, -r, r * .7, w, C); ring(hit, d, -r * 2, l * .4, w, A); ring(hit, d, -l * .45, l * .75, w + .2, B); ring(hit, d, -l * (.3 + .7 * rnd(h + 3)), l, w + .4, D); this.thread(C, A, B, D, r * .4, r * .05, col, f * 3 * (1 - e), r * .5, h, .6); }
      v?.lamp?.(H.copy(hit).addScaledVector(d, -r * 7), r * r * 1700 * f, col[0] * .7 + .3, col[1] * .7 + .3, col[2] * .7 + .3); }
    const R = ballAt(a, o); if (R > 0 && !o.dark) { this.orb(o.ballAt || hit, R, col, o.white ?? 1, seed, o.fine ?? 1, 0); v?.lamp?.(H.copy(o.ballAt || hit).addScaledVector(d, -R * 1.5), R * R * 130, col[0] * .8 + .2, col[1] * .8 + .2, col[2] * .8 + .2); }
  }
}
// the size of the ball at the hit, a: seconds since the light arrived. It waits, grows, stands, and falls in much faster than it grew
export const ballAt = (a, o = NONE) => { const R = o.ball || 0, wait = o.wait ?? .35, grow = o.grow ?? .8, stay = o.eat ?? .5, fall = .22, b = a - wait; if (!R || b <= 0 || b > grow + stay + fall) return 0; return R * (b < grow ? 1 - (1 - b / grow) ** 3 : b < grow + stay ? 1 + .035 * sin((b - grow) * 9) : (1 - ((b - grow - stay) / fall) ** 2)); };
const ring = (p, d, x, r, w, out) => out.copy(p).addScaledVector(d, x).addScaledVector(U, cos(w) * r).addScaledVector(W, sin(w) * r);
// a place near place x of the skin, but not the same. Six tries, the nearest wins
const near = (skin, x, h) => { let b = 1e18, k = (x + 1) % skin.length; for (let i = 0; i < 6; i++) { const y = floor(rnd(h + 20 + i) * skin.length); if (y === x) continue; const l = skin[x].p.distanceToSquared(skin[y].p); if (l < b) { b = l; k = y; } } return k; };
