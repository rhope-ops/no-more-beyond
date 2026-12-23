// Shields. You see nothing until something hits. Then the field gives way there: a hot spot, waves that bend the view behind them, and light that creeps over the curve as a discharge does and dies.
// How full the shield is shows as heat: its own colour turns to orange where it is hit. No lines, no cells, no egg.
// skin(S, vfx) changes a Shield of show-weapons-kit.js. The film goes on to call S.begin(t), S.hit(e, age, r) and S.u as before. S.load: 0 to 1
import { THREE, V, HEAT, NOISE, SAFE, volume } from './fx-core.js';
import { DEPTH } from './fx-pane.js';

const HITS = 12, VERT = 'varying vec3 vE,vN,vW;uniform vec3 uR;void main(){vE=position;vN=mat3(modelMatrix)*(position/uR);vec4 w=modelMatrix*vec4(position*uR,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const HEAD = `varying vec3 vE,vN,vW;uniform vec4 uHit[12];uniform vec2 uInf[12];uniform vec3 uC,uD,uR;uniform vec4 uP;uniform float uT,uA,uOpen,uLoad;${NOISE}`;
// uP: size of the threads, how far the light runs back along the hull, how long it stays, how strong the waves are
const LIGHT = `${HEAD}${HEAT}void main(){vec3 q=vE*uR,V=normalize(cameraPosition-vW),N=normalize(vN);float f=pow(1.-abs(dot(N,V)),2.),k=0.;vec3 c=vec3(0.);float gone=1.;
 if(uOpen>.5&&uHit[0].w>=0.){float n=T(q/uInf[0].x*.16+uT*.02).r*.62+T(q/uInf[0].x*.52-uT*.03).a*.38,e=distance(q,uHit[0].xyz*uR)/uInf[0].x+(n-.55)*.95;gone=smoothstep(.96,1.06,e);float hot=exp(-max(0.,e-1.)*(9.-5.*n))*gone,a=uHit[0].w;float th=T(q/uInf[0].x*.55+vec3(0.,uT*.05,0.)).a;c+=min(heat((2.9*exp(-a*.22)+.2)*(.55+.5*hot+.35*(th-.6))),vec3(9.,6.,4.))*pow(hot,1.6)*smoothstep(.45,.85,th+hot*.25)*exp(-a*.35)*1.5;c+=uC*exp(-max(0.,e-1.)*2.2)*gone*uA*(.05+.5*smoothstep(.68,.95,th));}
 for(int i=0;i<12;i++){if(uHit[i].w<0.||(uOpen>.5&&i==0))continue;float a=uHit[i].w,R=uInf[i].x;vec3 h=uHit[i].xyz*uR,r=q-h;float l=length(r),d=l/R;vec3 n=r/max(l,1e-3);float back=1.+uP.y*(-n.x*.9-.25);float d0=d*(1.+1.6*uP.y);d/=max(.3,back);if(d>1.25)continue;
  float g=1.-exp(-a*2.7),in_=smoothstep(g+.02,g*.2,d)*smoothstep(1.,.3,d),st=exp(-a*uP.z),sd=float(i)*.37+uInf[i].y*.13;
  // threads: long along the way out, bent by a slow field, never the same twice
  vec3 qs=q*mix(vec3(1.),vec3(.10,1.3,1.3),min(1.,uP.y))+vec3(a*R*.22*uP.y,0.,0.),w=(T(q/R*.33+sd).rgb-.5)*.5;float t1=T(n*.36+w*.9+vec3(d*.20-a*.05)+sd).a,t2=T(qs/(R*uP.x)+w*(1.-.8*uP.y)+sd*2.).a,t3=T(qs/(R*uP.x)*2.7+w*2.*(1.-.8*uP.y)-a*.04).a;float th=smoothstep(.73,.97,t1*(.42-.3*uP.y)+t2*(.40+.2*uP.y)+t3*(.22+.1*uP.y)),film=smoothstep(.3,.8,t2*.6+t1*.4);
  float Tq=3.3*exp(-d*1.7-a*1.25)*(.72+.5*th),lum=th*th*(3.4*exp(-d*3.)+.10*exp(-d*1.2))*in_*st+film*.10*exp(-d*3.2)*in_*st;
  float fr=exp(-sq((d-g)*(17.+10.*a)))*exp(-a*2.3)*(.04+.96*th)*smoothstep(1.,.35,d),spot=exp(-sq(d0*15.))*exp(-a*10.)*14.+exp(-d0*d0*42.)*exp(-a*3.4)*1.1;
  vec3 own=mix(uC,uD,clamp(d*1.2+a*.3,0.,1.)*uP.y);own=mix(own,vec3(2.2,.62,.13),uLoad*exp(-d*1.6));c+=own*(lum*1.5+fr*.9)*(1.+.5*f)*smoothstep(1.05,.5,d)+min(heat(Tq),vec3(8.))*(th*exp(-max(d,d0*.6)*5.)*st*.7*in_)+vec3(1.,.93,.84)*spot;k+=(film*.10*exp(-d*3.)+.10*fr)*st*in_;}
 c*=gone;gl_FragColor=vec4(c,clamp(k*gone*.5,0.,.08));${SAFE}}`;
// how far the view behind moves: the slope of the waves, on the screen
const WARP = `${HEAD}${DEPTH}uniform vec3 uEye;void main(){vec3 q=vE*uR,see=vW-uEye;float dist=length(see);if(wall(see/dist)<dist)discard;vec2 b=vec2(0.);mat3 M=mat3(viewMatrix)*mat3(uM);
 if(uOpen>.5&&uHit[0].w>=0.){vec3 r=q-uHit[0].xyz*uR;float e=length(r)/uInf[0].x;b+=(M*normalize(r+1e-4)).xy*exp(-sq((e-1.1)*3.))*exp(-uHit[0].w*.5)*uInf[0].x*.20;}
 for(int i=0;i<12;i++){if(uHit[i].w<0.||(uOpen>.5&&i==0))continue;float a=uHit[i].w,R=uInf[i].x;vec3 r=q-uHit[i].xyz*uR;float l=length(r),d=l/R;if(d>1.5)continue;float n=T(q/R*.4+float(i)*.3).r-.5,g=(1.-exp(-a*2.1))*1.15,x=d-g+n*.12;
  float s=sin(x*26.)*exp(-sq(x*(5.-2.*min(a,1.))))*exp(-a*1.25)*smoothstep(0.,.1,a)*smoothstep(1.1,.4,d)-d*9.*exp(-d*d*26.)*exp(-a*3.2);b+=(M*(r/max(l,1e-3))).xy*s*R*.085*uP.w;}
 b*=vec2(uPr.x,uPr.y)*.5/dist;float m=length(b);if(m>.07)b*=.07/m;gl_FragColor=vec4(b,0.,1.);if(!(dot(abs(b),vec2(1.))<1.))gl_FragColor=vec4(0.);}`.replace('uniform vec3 uEye;', 'uniform vec3 uEye;uniform mat4 uM;uniform vec2 uPr;');

// each people has its own field. panes: slow, broad sheets. flow: runs back as water does. frost: many fine cracks. wall: the plain type, and it can break open
const KIND = { panes: [.62, 0, 1.9, 1.1], flow: [.30, .9, 2.6, .35], frost: [.22, 0, 1.6, .9], wall: [.45, 0, 2, 1] };
const kindOf = (s) => (s.includes('pull') ? 'fold' : s.includes('hx=') ? 'wall' : s.includes('back=') ? 'flow' : s.includes('fine=') ? 'frost' : s.includes('vec3 pc=') ? 'panes' : null);
const P = V();
export function skin(S, vfx, { kind = kindOf(S.mat.fragmentShader), wide } = {}) {
  // the fold of the Xenoforms keeps its own shape; its edge becomes torn threads of light
  if (kind === 'fold' && !S.skin) { S.skin = kind; const f = S.mat.fragmentShader, a = 'uC*rim*.4'; if (!f.includes(a)) return S; S.mat.uniforms.uN = { value: volume() }; S.mat.fragmentShader = NOISE + f.replace(a, 'uC*rim*rim*(.10+1.0*smoothstep(.50,.92,T(q*.0045+uT*.02).a*.7+T(q*.014-uT*.03).a*.33))'); S.mat.needsUpdate = true; return S; }
  if (S.skin || !KIND[kind]) return S; S.skin = kind; S.load = 0; wide ??= kind === 'wall' ? 2.6 : kind === 'flow' ? .5 : 1.15; const u = S.u, own = kind === 'flow' ? u.uD : { value: u.uC.value.clone().multiplyScalar(.6) }, N = { uHit: u.uHit, uInf: u.uInf, uC: u.uC, uD: own, uR: u.uR, uT: u.uT, uA: u.uA, uP: { value: new THREE.Vector4(...KIND[kind]) }, uOpen: { value: kind === 'wall' ? 1 : 0 }, uLoad: { value: 0 }, uN: { value: volume() } };
  const old = S.mat, side = old.side; S.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side, uniforms: N, vertexShader: VERT, fragmentShader: LIGHT }); S.m.material = S.mat; old.dispose();
  const uM = { value: S.m.matrixWorld }, uPr = { value: new THREE.Vector2(1, 1) }, mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...N, ...vfx.pane.share, uM, uPr }, vertexShader: VERT, fragmentShader: WARP }), w = new THREE.Mesh(S.geo, mat); w.frustumCulled = false; w.matrixAutoUpdate = w.matrixWorldAutoUpdate = false; vfx.pane.warp.add(w);
  // nothing is drawn while nothing touches the field. The scene is drawn before the bent light, so both have the same place in one picture
  const begin = S.begin, hit = S.hit, free = S.dispose; let mine = false; const live = () => S.m.visible && (mine || (kind === 'wall' && u.uHit.value[0].w >= 0)); Object.defineProperty(w, 'visible', { get: live, set() {} });
  w.onBeforeRender = (r, s, c) => { uPr.value.set(c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]); }; S.m.onBeforeRender = () => { w.matrixWorld.copy(S.m.matrixWorld); };
  S.begin = function (t) { mine = false; begin.call(this, t); N.uLoad.value = this.load; };
  S.hit = function (e, age, r, x = 1, i = this.n) { if (age < 0 || i > HITS - 1) return; hit.call(this, e, age, r * wide, x, i); mine = true; if (age < .6) { P.copy(e).multiply(u.uR.value).applyMatrix4(S.m.matrixWorld); const c = u.uC.value; vfx.lamp(P, r * r * 26 * Math.exp(-age * 9), c.x, c.y, c.z); } };
  S.dispose = function () { w.removeFromParent(); mat.dispose(); free.call(this); }; return S; }
