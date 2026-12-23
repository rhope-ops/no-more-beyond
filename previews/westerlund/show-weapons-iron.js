// The liquid iron shield of the Union. The film is drawn on the hull itself, so it has exactly the shape of the ship and no thickness that you can see from the side.
// A magnet pulls it from ports to the place where the round will arrive. There it stands up in fine spikes along the lines of the magnet, glows, freezes, melts and runs back.
import { THREE, V, film, cued, rnd, sat, ramp, HOT, WHITE, SUN } from './show-weapons-kit.js';
import { places } from './show-weapons-needles.js';
import { NOISE, volume } from './fx-core.js';

const N = 7;
// all lengths in metres, in the space of the ship. uHit: place and age (it starts before the hit). uInf: radius, strength, hole. uPa, uPb: the two ports
const FIELD = `uniform vec4 uHit[${N}];uniform vec3 uInf[${N}],uPa[${N}],uPb[${N}];uniform float uT;${NOISE}
float run(vec3 q,vec3 p,vec3 h,float R,float front,float thin){vec3 L=h-p;float l=length(L),s=dot(q-p,L)/(l*l),o=length(q-p-L*clamp(s,0.,1.)),w=mix(1.5,R*.62,smoothstep(.3,1.,s))*thin;return min(1.-o/max(w,.05),(front-s)*l*.3);}
vec4 H(vec3 q){float f=-9.,wave=0.,hot=0.,crust=0.,hole=1.,n=T(q*vec3(.020,.10,.10)+vec3(-uT*.012,0.,uT*.006)).r-.5,m=T(q*vec3(.07,.27,.27)+vec3(uT*.03,uT*.02,0.)).r-.5;
 for(int i=0;i<${N};i++){float a=uHit[i].w;if(a<-1.5)continue;vec3 h=uHit[i].xyz;float R=uInf[i].x,S=uInf[i].y,d=distance(q,h)/R;if(d>6.)continue;
  float back=smoothstep(3.2,4.9,a),front=1.25*smoothstep(-1.,-.1,a)*(1.-back),thin=mix(1.,.45,smoothstep(.2,1.2,a)*(1.-smoothstep(3.,3.5,a)));
  float g=max(max(run(q,uPa[i],h,R,front,thin),run(q,uPb[i],h,R,front,thin*.8)),(1.05*smoothstep(-.4,.02,a)*(1.-smoothstep(3.2,4.3,a))-d)*1.5);float k=max(0.,.5-abs(f-g))/.5;f=max(f,g)+k*k*.12;
  if(uInf[i].z>.1){float z=uInf[i].z,r=distance(q,h)+(n+m)*z*.9;hole=min(hole,(r-z)*.8);hot+=.9*exp(-sq((r-z*1.05)/(z*.3+.3)));}
  if(a>0.&&d<1.7){float x=d-a*1.3;wave+=S*.30*exp(-a*1.7)*exp(-sq(x*3.2))*sin(x*22.);hot+=S*exp(-d*d*(5.+a*2.6))*exp(-a*.95);crust=max(crust,smoothstep(1.2,2.3,a+d*.7+m*1.4)*(1.-smoothstep(2.8,3.6,a+m))*smoothstep(1.3,1.,d));}}
 f=min(f+n*1.5+m*.5,hole);return vec4(.34*smoothstep(0.,1.3,f)+(wave+m*.34+n*.5)*smoothstep(0.,.7,f),f,hot,crust);}`;
// a mirror of molten metal: the real sky, a hard sun, and the weak light from below that shows the shape
const METAL = `uniform vec3 uS;uniform samplerCube uSky;vec3 metal(vec3 N,vec3 V,float heat_,float dull,float rough){vec3 R=reflect(-V,N),L=normalize(uS);float r=max(0.,dot(R,L)),l=max(0.,dot(N,L)),f=.7+.3*pow(1.-max(0.,dot(N,V)),4.);
 vec3 c=f*(min(textureLod(uSky,vec3(-R.x,R.yz),.5).rgb*3.2,vec3(1.4))+vec3(1.,.96,.9)*(min(3.,pow(r,140.)*5.)+pow(r,14.)*.30)+vec3(.13,.17,.23)*smoothstep(-.2,.9,R.y)+vec3(.05,.045,.04));
 c=mix(c,vec3(.035,.034,.036)*(.5+rough)*(l*2.+.25)+vec3(.03)*pow(r,10.),dull*.92);float q=clamp(heat_,0.,2.);return c+(vec3(2.4,.55,.08)*q*q*.55+vec3(3.2,1.8,.8)*pow(max(0.,q-.6),2.))*mix(1.,.25+1.7*smoothstep(.45,.75,rough),dull);}`;
class Iron {
  constructor(api, A) {
    const { scene } = api, vs = (n) => ({ value: Array.from({ length: N }, n) }), P = this.P = places(A, 24000); this.A = A; this.skins = []; this.stand = [];
    const u = this.uni = { uHit: vs(() => new THREE.Vector4(0, 0, 0, -9)), uInf: vs(() => V(1, 1, 0)), uPa: vs(() => V()), uPb: vs(() => V()), uT: { value: 0 }, uS: { value: SUN }, uSky: { value: scene.background }, uN: { value: volume() }, uInv: { value: new THREE.Matrix4() } };
    this.mat = new THREE.ShaderMaterial({ uniforms: u, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6, vertexShader: 'uniform mat4 uInv;varying vec3 vQ,vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vQ=(uInv*w).xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `${FIELD}${METAL}uniform mat4 uInv;varying vec3 vQ,vW,vN;void main(){vec4 h=H(vQ);float e=max(fwidth(h.y),.015),al=smoothstep(-e,e,h.y);if(al<.02)discard;vec3 n=normalize(vN),V=normalize(cameraPosition-vW),t=normalize(cross(n,abs(n.x)<.8?vec3(1.,0.,0.):vec3(0.,1.,0.))),b=cross(n,t);mat3 M=mat3(uInv);float s=.14,x=H(vQ+M*t*s).x-h.x,y=H(vQ+M*b*s).x-h.x;
        float rough=T(vQ*.21).a;vec3 N=normalize(n-(t*x+b*y)/s*.85+(vec3(T(vQ*.5).g,T(vQ*.5+.3).g,T(vQ*.5+.6).g)-.5)*.5*h.w);gl_FragColor=vec4(metal(N,V,h.z,h.w,rough),al);}` });
    const list = []; A.g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material.isMeshStandardMaterial) list.push(o); }); for (const o of list) { const m = new THREE.Mesh(o.geometry, this.mat); m.frustumCulled = false; o.add(m); this.skins.push(m); }
    this.ports = [-52, -34, -12, 12, 30, 52, 74].flatMap((x) => [[1, .4], [.3, 1], [-.6, .8]].map(([y, z]) => { let best = null, d = 1e9; for (const o of P) { const q = Math.abs(o[0].x - x) + 9 * (2 - o[1].y * y - o[1].z * z); if (q < d) { d = q; best = o; } } return best; })); api.keep(this); this.n = 0;
  }
  // a hit, worked out one time: its place on the ship and the two nearest ports
  at(p, n) { const q = this.A.g.worldToLocal(p.clone()), m = n.clone().transformDirection(this.uni.uInv.value.copy(this.A.g.matrixWorld).invert()), l = this.ports.map((o) => [o[0], o[0].distanceTo(q) + 14 * (1 - o[1].dot(m))]).filter((o) => o[0].distanceTo(q) > 9).sort((a, b) => a[1] - b[1]); return { q, n: m, a: l[0][0], b: (l.find((o) => o[0].distanceTo(l[0][0]) > 10) || l[1])[0] }; }
  // the spikes of hit i. They stand on the real hull, at places with no pattern, and never two at one place
  spikes(hits) { const C = [], K = [], D = [], g = new THREE.InstancedBufferGeometry(), src = new THREE.CylinderGeometry(0, 1, 1, 7, 7, true); src.translate(0, .5, 0); g.index = src.index; g.setAttribute('position', src.attributes.position);
    hits.forEach((h, i) => { const mine = [], reach = h.r * .62; for (const [p, n] of this.P) { const d = p.distanceTo(h.o.q); if (d > reach || n.dot(h.o.n) < .3 || mine.length > 380) continue; if (mine.some((o) => o.distanceToSquared(p) < .16)) continue; mine.push(p); C.push(p.x, p.y, p.z); D.push(n.x, n.y, n.z); K.push(i, d / reach, rnd(C.length)); } });
    for (const [k, v] of [['iP', C], ['iD', D], ['iK', K]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 3)); g.instanceCount = C.length / 3; this.geo = g; this.count = C.length / 3;
    this.mat2 = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: `uniform vec4 uHit[${N}];uniform vec3 uInf[${N}];uniform float uT;attribute vec3 iP,iD,iK;varying vec3 vW,vN,vK;void main(){int i=int(iK.x+.5);float a=uHit[i].w,S=uInf[i].y,d=iK.y,up=smoothstep(-.1,.12,a-d*.22)*(1.-smoothstep(2.6,3.5,a+d*.3)),h=uInf[i].x*.42*sqrt(S)*pow(1.-d,.8)*(.55+.75*iK.z)*up*(1.+.10*sin(uT*21.+iK.z*40.)*exp(-max(a,0.)*1.6));vec3 out_=iP-uHit[i].xyz;out_-=iD*dot(out_,iD);out_/=max(length(out_),.01);
       float y=position.y,r=(.08+.34*pow(1.-y,3.))*smoothstep(1.,.9,y)*(.8+.5*iK.z)*smoothstep(0.,.25,up);vec3 ax=normalize(iD+out_*d*1.5*y),t=normalize(cross(ax,abs(ax.x)<.8?vec3(1.,0.,0.):vec3(0.,1.,0.))),b=cross(ax,t);vec2 c=normalize(position.xz+1e-5);vec3 p=iP+iD*y*h+out_*y*y*h*d*.75+(t*c.x+b*c.y)*r;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=mat3(modelMatrix)*normalize(t*c.x+b*c.y+ax*(.12+.8*pow(1.-y,2.)));
       vK=vec3(S*exp(-d*d*2.5)*exp(-a*.95)*(.55+.6*y),smoothstep(1.3,2.4,a+d*.6)*(1.-smoothstep(2.8,3.4,a)),iK.z);gl_Position=h<.03?vec4(0.,0.,9.,1.):projectionMatrix*viewMatrix*w;}`, fragmentShader: `${METAL}varying vec3 vW,vN,vK;void main(){gl_FragColor=vec4(metal(normalize(vN),normalize(cameraPosition-vW),vK.x,vK.y,vK.z),1.);}` });
    this.m = new THREE.Mesh(g, this.mat2); this.m.frustumCulled = false; this.A.g.add(this.m); }
  begin(t) { this.uni.uT.value = t; this.uni.uInv.value.copy(this.A.g.matrixWorld).invert(); for (const h of this.uni.uHit.value) h.w = -9; }
  // age can be negative: the iron comes up to one second before the hit. s: strength (1 = one heavy round), hole: radius in metres of a place with no iron
  hit(i, o, age, r, s = 1, hole = 0) { if (age < -1 || age > 5.3) return; const u = this.uni; u.uHit.value[i].set(o.q.x, o.q.y, o.q.z, age); u.uInf.value[i].set(r, s, hole); u.uPa.value[i].copy(o.a); u.uPb.value[i].copy(o.b); }
  dispose() { for (const m of this.skins) m.removeFromParent(); this.m?.removeFromParent(); this.geo?.dispose(); this.mat.dispose(); this.mat2?.dispose(); }
}

const RIM = { n: 40, wide: 1, life: .9, tail: .05, c: HOT, gain: 1.4, w: .08 }, DROPS = { n: 20, wide: .9, life: 1.3, tail: .03, c: [1.7, .7, .22], gain: 1, w: .12 };
export const iron = ['Liquid iron', 'Iron shield, Union. A skin of molten iron runs to the place of each hit. Strong: slugs and missiles. Weak: a beam boils the iron away.', cued(film({ loop: 13.5, still: 5.95, sky: { a: '#05070b', b: '#3a2c26', c: '#1b3448', dust: .55 }, sun: 150, sunFrom: [.35, .62, .7], light: [1.1, .8, .7], fx: { streaks: 2200 }, ships: [['A', 'exuPship1', 0, 0, 0, .12, 0, 0]], near: .5,
  shots: [[0, { p: [138, 51, 122], q: [113, 40, 113], l: [10, 2, 0], f: 40 }], [7.4, { p: [96, 30, 70], q: [84, 24, 66], l: [20, 3, 0], f: 42 }]] }, (api) => {
  const { A, fx } = api, S = new Iron(api, A), hits = [], X = V(), lift = .5;
  // [place on the ship, second, radius of the skin, strength, where the round comes from]
  for (const [x, y, z, T, r, s, from] of [[50, 5, 8, 2, 8, .5, 1], [-46, 4, 8, 3.1, 12, 1.05, -.4], [44, 8, 6, 4.7, 9, .65, 1], [31, 1, 8, 5.0, 10, .8, 0], [57, 1, 8, 5.25, 8, .6, 1], [37, 7, 6, 5.5, 13, 1.15, 0]]) { const a = V(500 * from + 200, 260 + 120 * rnd(T * 9 | 0), 900), h = A.find(a, V(x, y, z)), d = h.p.clone().sub(a), far = d.length() - lift; d.normalize(); const p = a.clone().addScaledVector(d, far); hits.push({ a, d, far, p, n: h.n, o: S.at(h.p, h.n), T, r, s }); } S.spikes(hits);
  const near = [[1.3, 0], [2.6, 1], [4.1, 5]], eye = V(); const a = V(700, 190, 620), h0 = A.find(a, V(46, 5, 6)), h1 = A.find(a, V(38, 5, 6)), TB = 8.1, TH = 9.9, TE = 11.6, o0 = S.at(h0.p, h0.n), o1 = S.at(h1.p, h1.n), o = { ...o0, q: o0.q.clone() }; A.burn(h1.p, 5, TH + .15); const p = V();
  return (t, from, look) => {
    A.step(t, .5); S.begin(t);
    // each of the first blows is seen from beside it: the skin runs there, stands up and takes it
    for (const [t0, k] of near) if (api.shot === 0 && t >= t0 && t < t0 + (k === 5 ? 2.4 : 1.35)) { const h = hits[k], u = (t - t0) / 2.4; eye.set(20 - 8 * u, 13 - 2 * u, 27 - 5 * u).multiplyScalar(.5 + .5 * h.s); from.copy(h.p).add(eye); look.copy(h.p); look.y += 1.5; }
    for (let i = 0; i < hits.length; i++) { const h = hits[i], b = t - h.T; S.hit(i, h.o, b, h.r, h.s); const go = b + h.far / 2600; if (go > 0 && b < 0) fx.slug(h.a, h.d, go, 2600, h.far, .3 + .3 * h.s, 1.2); if (b > 0 && b < 2) { const f = Math.exp(-b * 15); fx.glow(h.p, 6 + 7 * h.s, HOT, 3 * f * h.s); fx.glow(h.p, 1.6 + 1.6 * h.s, WHITE, 9 * f, 3); RIM.v = 60 * h.s; RIM.seed = i + 2; RIM.n = 20 + 34 * h.s | 0; fx.sparks(h.p, h.n, b, RIM); DROPS.v = 22 * h.s; DROPS.seed = i + 40; fx.sparks(h.p, h.n, b, DROPS); } }
    // the beam: the iron comes, gets hot, and then there is no more of it at this place
    const on = sat((t - TB) * 5) * sat((TE - t) * 5), k = sat((t - TB) / (TE - TB)), age = t - TB; o.q.lerpVectors(o0.q, o1.q, k); const open = 3.6 * ramp(t, TH - .9, TH + .5) * (1 - ramp(t, TE + .1, TE + .9));
    if (age > -1 && age < 8) S.hit(6, o, age < 0 ? age : t < TE ? .16 + .05 * Math.sin(t * 17) : .2 + (t - TE) * 2.6, 13, .75 + .45 * sat(age / 1.6), open);
    if (on > 0) { p.lerpVectors(h0.p, h1.p, k); const deep = t > TH; if (!deep) p.addScaledVector(X.copy(a).sub(p).normalize(), lift); fx.line(a.x, a.y, a.z, p.x, p.y, p.z, .22, .22, .5 * on, .75 * on, 1.1 * on); fx.boil(p, h0.n, t, t - (deep ? TH : TB), deep ? 1.8 : 2, on);
      if (age > .5) for (let i = 0; i < 12; i++) { const li = 1.5, u = (t + i / 12 * li) % li, f = (1 - u / li) ** 1.5 * .16 * on * sat(age - u), w = fx.way(h0.n, i * 31 + Math.floor((t - u) * 3), .6); fx.puff(p.x + w.x * u * 18, p.y + w.y * u * 18, p.z + w.z * u * 18, 1.2 + u * 5, f * 1.2, f * .85, f * .65, f * .5, 1, rnd(i)); } }
  };
}), '1.1 collide .25 .3; 2 shield .5 .3; 2.3 collide .25 -.4; 3.1 shield2 .9 -.4; 4.7 shield .5 .1; 5 shield2 .7 0; 5.5 shield2 .9 .1; 8.1-11.6 laser .7 .1; 9.9 vent .8 .1; 12 collide .25 .1')];
