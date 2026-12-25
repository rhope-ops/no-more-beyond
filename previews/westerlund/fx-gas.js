// Gas in a vacuum. It does not make clouds as in air: it leaves the hole as a cone or as a shell, goes straight on, gets thin and freezes. One shader draws a jet, a puff and burning gas.
// Each one is a real volume: the eye ray takes 16 steps through it. The sun, the look through the thin side and the heat of the source light it. It is drawn in the pane (fx-pane.js) at half size and stops softly at the hull.
import { THREE, V, HEAT, NOISE, OVER, SAFE, volume } from './fx-core.js';
import { DEPTH } from './fx-pane.js';

// a quad that covers a ball (centre c, radius b) for any eye, also from inside
export const COVER = `vec4 cover(vec3 c,float b,vec2 k,out vec3 far){vec4 q=viewMatrix*vec4(c,1.);float d=length(q.xyz);if(d<b*1.15){far=(inverse(viewMatrix)*vec4(k.x/projectionMatrix[0][0],k.y/projectionMatrix[1][1],-1.,0.)).xyz;return vec4(k,0.,1.);}vec3 f=q.xyz/d,x=normalize(cross(vec3(0.,1.,.001),f)),y=cross(f,x);float s=b*d/sqrt(d*d-b*b);vec3 p=q.xyz+(x*k.x+y*k.y)*s;far=(inverse(viewMatrix)*vec4(p,0.)).xyz;vec4 o=projectionMatrix*vec4(p,1.);if(o.w<=0.)return vec4(0.,0.,9.,1.);return vec4(o.xy,0.,o.w);}
`;
const VERT = `attribute vec4 iO,iD,iR,iG,iH;attribute vec3 iW;uniform vec3 uEye;varying vec3 vR;flat varying vec4 gO,gD,gR,gG,gH;flat varying vec3 gW;${COVER}
void main(){gO=iO;gD=iD;gR=iR;gG=iG;gH=iH;gW=iW;vR=vec3(0.);if(iG.x<=.0005||iR.y<=0.){gl_Position=vec4(0.,0.,9.,1.);return;}bool all_=iD.w>1.6||dot(iW,iW)>0.;vec3 c=all_?iO.xyz:iO.xyz+iD.xyz*iR.y*.5;float b=all_?iR.y:iR.y*max(.56,min(1.,sin(min(iD.w*2.6,1.57))));gl_Position=cover(c,b,position.xy,vR);}`;
// iO: hole, its radius. iD: way out, half angle. iR: inner and outer front of the gas, seed, drift. iG: amount, heat, how far the heat goes, glow of the source. iH: colour, blue base
// iW: how far the hole has turned for each metre that the gas has gone (axis times angle): so a jet from a ship that turns becomes a spiral
const FRAG = `varying vec3 vR;flat varying vec4 gO,gD,gR,gG,gH;flat varying vec3 gW;vec3 bent(vec3 p){float a=length(gW);if(a<1e-6)return p;vec3 k=gW/a;a*=length(p);float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}uniform vec3 uEye,uSun,uSunC;${DEPTH}${NOISE}${HEAT}
void main(){vec3 d=normalize(vR),o=uEye-gO.xyz;bool puff=gD.w>1.6,bend=dot(gW,gW)>0.,all_=puff||bend;vec3 c=all_?vec3(0.):gD.xyz*gR.y*.5;float B=all_?gR.y:gR.y*max(.56,min(1.,sin(min(gD.w*2.6,1.57)))),b=dot(o-c,d),q=b*b-dot(o-c,o-c)+B*B;if(q<0.)discard;q=sqrt(q);float t0=max(0.,-b-q),t1=min(-b+q,wall(d));if(t1<=t0)discard;
 float K=puff?0.:1./(1.-cos(gD.w)),rs=gO.w,ij=(mod(gl_FragCoord.x,2.)<1.?(mod(gl_FragCoord.y,2.)<1.?.125:.625):(mod(gl_FragCoord.y,2.)<1.?.875:.375));
 // the steps lie close together where the ray passes the axis, because the gas is there
 float tm=all_?-dot(o,d):0.;if(!all_){vec3 a=gD.xyz;float ad=dot(a,d),den=1.-ad*ad;tm=den<1e-3?.5*(t0+t1):(ad*dot(a,o)-dot(d,o))/den;}tm=clamp(tm,t0,t1);
 float mu=dot(d,uSun),ph=.34+1.5*pow(max(0.,.5+.5*mu),6.)+.12*max(0.,-mu);vec3 s=vec3(0.);float al=0.,fs=.3/clamp(gD.w,.12,1.1);float N=max(8.,floor(18.*uQ));
 for(float i=0.;i<N;i++){float x=(i+ij)/N*2.-1.,x1=bend?x:x*abs(x),t=x<0.?tm+x1*(tm-t0):tm+x1*(t1-tm),dt=(bend?1.:2.*abs(x))*(x<0.?tm-t0:t1-tm)*2./N;dt=max(dt,(t1-t0)*.004);vec3 p=o+d*t;float r=length(p)+1e-4;vec3 n=bent(p)/r;float cs=dot(n,gD.xyz),A=K>0.?exp(-(1.-cs)*K):1.;float R1=gR.y;if(puff)R1*=.3+.7*smoothstep(.36,.66,T(n*.24+gR.z).r*.7+T(n*.5+gR.z).a*.3);if(A<.01||r>R1)continue;
  float w=pow(smoothstep(R1,R1*.12,r),1.4)*1.5*smoothstep(gR.x*.75,gR.x*1.15+1e-3,r);if(w<.003)continue;
  vec3 u=n*fs+gR.z+gD.xyz*(r/(rs*60.+gR.y*.8)-gR.w)*.55;float f1=T(u).a,f2=T(u*3.1+.3).r,f=smoothstep(.42,.86,f1*.62+f2*.42);if(gG.y>0.)f=mix(f,.62,.7);if(t0<=0.)w*=smoothstep(0.,min(gR.y*.7,rs*60.),t)*.3;float g=A*w*(.10+1.9*f*f)/(1.+r*r/(rs*rs)*.018);
  float rel=f2-T(u*3.1+.3+uSun*.035).r;float k=g*gG.x*dt/rs*.12;
  float hot=gG.y*exp(-r/(gG.z+1e-3))*(.72+.55*f2);vec3 e=gH.rgb*uSunC*ph*(1.+3.*rel)*(.55+.45*A);e+=heat(gG.w)*exp(-r/(rs*9.))*gH.rgb*.8;if(gG.y>0.)e=mix(e,heat(hot)*3.2+vec3(.12,.28,1.)*gH.a*exp(-r/(gG.z*.35))*5.,smoothstep(.6,1.1,hot));
  k=1.-exp(-k);s+=(1.-al)*k*e;al+=(1.-al)*k;if(al>.97)break;}
 gl_FragColor=vec4(s,al*.55);${SAFE}}`;

const LIVE = 26, PALE = [.8, .88, 1];
export class Gas {
  constructor(pane, sun) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = {}; for (const k of ['iO', 'iD', 'iR', 'iG', 'iH']) g.setAttribute(k, this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(LIVE * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    this.u = { ...pane.share, uSun: { value: V(0, 1, 0) }, uSunC: { value: V(1, 1, 1) }, uN: { value: volume() } }; this.sun = sun;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, depthTest: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG })); this.m.frustumCulled = false; this.m.renderOrder = 7; pane.gas.add(this.m);
    this.l = Array.from({ length: LIVE }, () => ({ on: false, p: V(), d: V(), c: V(), was: V(), spin: V() })); g.setAttribute('iW', this.A.iW = new THREE.InstancedBufferAttribute(new Float32Array(LIVE * 3), 3).setUsage(THREE.DynamicDrawUsage)); this.im = []; this.ni = 0; this.clock = { value: 0 };
  }
  get w() { return this.clock.value; }
  // a jet from a hole (angle: half of the cone) or a puff to all sides (angle: 3.2). Returns a handle: move p and d while the ship moves, call shut() when no more gas comes
  spawn(p, d, { r = 1, v = 40, angle = .3, amount = 1, dur = 1e9, life = 5, color = [.8, .88, 1], heat = 0, reach = 8, glow = 0, blue = 0, reachMax = 1e9 } = {}) {
    let o = this.l.find((q) => !q.on), old = Infinity; if (!o) for (const q of this.l) if (q.at < old) { old = q.at; o = q; } o.on = true; o.at = this.w; o.p.copy(p); o.d.copy(d || UP).normalize(); o.was.copy(o.d); o.spin.set(0, 0, 0); o.seen = this.w; o.c.set(...color); Object.assign(o, { r, v, angle, amount, dur, life, heat, reach, glow, blue, far: reachMax, seed: (this.k = (this.k || 0) + .37) % 1, gain: 1 }); return o; }
  // for films that are a pure function of time: draws one jet or puff of age a in this picture only. Call fresh() before each picture
  fresh() { this.ni = 0; }
  now(p, d, a, o) { const dur = o.dur ?? .1, life = o.life ?? 3; if (a < 0 || a > dur + life || this.ni >= LIVE) return; const q = this.im[this.ni] ??= { p: V(), d: V(), c: V(), spin: V(), seen: Infinity }; this.ni++; q.a = a; q.p.copy(p); q.d.copy(d || UP).normalize(); q.c.set(...(o.color || PALE)); q.r = o.r ?? 1; q.v = o.v ?? 40; q.angle = o.angle ?? .3; q.amount = o.amount ?? 1; q.dur = dur; q.life = life; q.heat = o.heat || 0; q.reach = o.reach ?? 8; q.glow = o.glow || 0; q.blue = o.blue || 0; q.far = o.reachMax ?? 1e9; q.seed = ((o.seed || 1) * .37) % 1; q.gain = 1; }
  shut(o) { o.dur = Math.min(o.dur, this.w - o.at); }
  step(w) { let n = 0; const A = this.A; if (this.sun) { this.u.uSun.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); const c = this.sun.color, k = this.sun.intensity * .32; this.u.uSunC.value.set(c.r * k, c.g * k, c.b * k); }
    for (let i = 0; i < LIVE + this.ni && n < LIVE; i++) { const o = i < LIVE ? this.l[i] : this.im[i - LIVE]; if (i < LIVE && !o.on) continue; const a = i < LIVE ? w - o.at : o.a; if (a > o.dur + o.life || a < 0) { o.on = false; continue; } const f = Math.max(0, a - o.dur), puff = o.angle > 1.6, r1 = Math.min(o.far, o.v * Math.min(a, o.life) + o.r), r0 = puff ? r1 * .12 : o.v * f * .8, thin = f > 0 ? (1 - f / o.life) ** 1.5 : 1, k = o.amount * o.gain * Math.min(1, a * 12) * thin * (puff ? 1 / (1 + (r1 / (o.r * 7)) ** 1.6) : 1);
      if (w > o.seen) { X.crossVectors(o.was, o.d).divideScalar(w - o.seen); o.spin.lerp(X, Math.min(1, (w - o.seen) * 4)); o.was.copy(o.d); o.seen = w; } const turn = o.spin.length() * r1 / o.v, q = puff || turn < .12 ? 0 : 1 / o.v; A.iW.setXYZ(n, o.spin.x * q, o.spin.y * q, o.spin.z * q);
      A.iO.setXYZW(n, o.p.x, o.p.y, o.p.z, o.r); A.iD.setXYZW(n, o.d.x, o.d.y, o.d.z, o.angle); A.iR.setXYZW(n, r0, r1, o.seed, puff ? 0 : (a * o.v / (o.r * 60 + r1 * .8)) % 20); A.iG.setXYZW(n, k, o.heat, o.reach, o.glow); A.iH.setXYZW(n, o.c.x, o.c.y, o.c.z, o.blue); n++; }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const x of Object.values(A)) x.needsUpdate = true; }
  clear() { for (const o of this.l) o.on = false; this.k = 0; }
  free() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
const UP = V(0, 1, 0), X = V();

// ---------- the paths of a fight: the thin gas that a missile or a slug leaves. It freezes, spreads and fades, and it shows where each shot came from. One draw call and no volume: a strip that turns to the eye, lit as a round thing, with the grain of gas
//   const p = new Paths(scene, 900, sun); p.way(points, times, { w, grow, life, c }); p.step(t)
//   points: the way in metres, times: when the head is at each point (seconds). A slug: two points, a straight line. w: half width at birth, grow: metres for the square root of a second, life: seconds until it is gone, c: colour
const STRIP = `attribute vec4 iA,iB,iU,iV,iC;uniform float uT,uPx;uniform vec3 uSun;varying vec4 vC;varying vec3 vQ,vS;varying float vK;
void main(){float x=position.x,born=mix(iA.w,iB.w,x),head=clamp((uT-iA.w)/max(iB.w-iA.w,1e-4),0.,1.);vC=vec4(0.);vQ=vS=vec3(0.);vK=0.;gl_Position=vec4(0.,0.,9.,1.);float life=iC.w;if(uT<iA.w||uT-iB.w>life)return;x*=head;born=mix(iA.w,iB.w,x);float age=max(0.,uT-born);
 vec3 p=mix(iA.xyz,iB.xyz,x),d=normalize(mix(iU.xyz,iV.xyz,x));vec4 q=viewMatrix*vec4(p,1.);if(q.z>-1.)return;vec3 e=normalize((viewMatrix*vec4(d,0.)).xyz),s=normalize(cross(e,normalize(q.xyz))),f=normalize(cross(s,e));
 float w=iU.w+iV.w*sqrt(age),m=-q.z*uPx*.75,k=max(w,m);q.xyz+=s*position.y*k;gl_Position=projectionMatrix*q;vec3 L=(viewMatrix*vec4(uSun,0.)).xyz;vS=vec3(dot(L,s),abs(dot(L,f)),0.);
 vQ=vec3(distance(iA.xyz,p)/max(iU.w+iV.w,.01),position.y,born*3.7);float t=1.-age/life;vK=(iU.w+iV.w*.6)/(w+iV.w*.6)*t*min(1.,w/k)*smoothstep(0.,.15,age+.12);vC=vec4(iC.rgb,m/k);}`;
const STRIP_F = `varying vec4 vC;varying vec3 vQ,vS;varying float vK;uniform vec3 uAir;${NOISE}
void main(){if(vK<.004)discard;float n=T(vec3(vQ.x*.055,vQ.y*.10+.4,vQ.z*.13)).r-.5,n2=T(vec3(vQ.x*.21,vQ.y*.26,vQ.z*.31)).g-.5,far=smoothstep(.75,.25,vC.w),y=vQ.y+n*.7*far,r=abs(y)+(n2*1.0+n*.5)*far;float a=smoothstep(1.,.25,r)*vK;if(a<.004)discard;
 float l=clamp(y*vS.x+sqrt(max(0.,1.-y*y))*vS.y,0.,1.);gl_FragColor=vec4((vC.rgb*(.16+.95*l+.55*n2*far)+uAir*.5)*a,a*.9);}`;
export class Paths {
  constructor(scene, max, sun, air = '#0d1620') { const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.max = max; this.n = 0; this.a = Object.fromEntries(['iA', 'iB', 'iU', 'iV', 'iC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute(k, a); return [k, a]; })); g.instanceCount = 0;
    this.u = { uT: { value: 0 }, uPx: { value: .001 }, uSun: { value: sun.clone().normalize() }, uAir: { value: new THREE.Color(air) }, uN: { value: volume() } }; const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: this.u, vertexShader: STRIP, fragmentShader: STRIP_F })), z = new THREE.Vector2(); m.frustumCulled = false; m.renderOrder = 4; m.onBeforeRender = (R, s, c) => { const t = R.getRenderTarget(); this.u.uPx.value = 2 / (c.projectionMatrix.elements[5] * (t ? t.height : R.getDrawingBufferSize(z).y)); }; scene.add(m); }
  // the oldest piece makes room when the list is full
  way(P, t, { w = 1, grow = 3, life = 20, c = [.8, .85, .92] } = {}) { const n = P.length, D = P.map((p, i) => V().copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize()), A = this.a; for (let i = 0; i + 1 < n; i++) { const j = this.n++ % this.max; A.iA.setXYZW(j, P[i].x, P[i].y, P[i].z, t[i]); A.iB.setXYZW(j, P[i + 1].x, P[i + 1].y, P[i + 1].z, t[i + 1]); A.iU.setXYZW(j, D[i].x, D[i].y, D[i].z, w); A.iV.setXYZW(j, D[i + 1].x, D[i + 1].y, D[i + 1].z, grow); A.iC.setXYZW(j, ...c, life); } for (const k in A) A[k].needsUpdate = true; this.g.instanceCount = Math.min(this.n, this.max); }
  step(t) { this.u.uT.value = t; }
  clear() { this.n = this.g.instanceCount = 0; }
  free() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
