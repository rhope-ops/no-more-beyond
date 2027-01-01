// Gas giants and cloud worlds. The weather is worked out one time, in a cube map: belts, jets, eddies of three sizes and storms that wind the cloud up. The frame adds the small detail near the camera, relief from the low sun, and thin air at the edge.
//   giant(scene, at, r, dark, light, { bands, tilt, air, storm, lum, size, turn })   the same call as planet() in show-weapons-kit.js: one draw call, it makes its map when it is drawn first
//   JOVE({ bands, steps, swirl, storm, tight })   in place of GAS() in show-sky-kit.js: the same options and colours (uA, uB, uD, uE)
//   horizon(R, scene, { at, r, sun, eye, ... })   a world so near that its edge goes through the picture: thin bright air, clouds with height and long shadows, glint of the star on water
//   CLOUDS   for the option surf of planet() in show-sky-kit.js: the detail near the camera
import { THREE } from './fx-core.js';
import { SUN } from './stage.js';
import { bake, volume, NOISE } from './show-sky-kit.js';

const n = (x, k = 3) => Number(x).toFixed(k);
export const JOVE = (o = {}) => { const B = o.bands ?? 13, S = o.swirl ?? .012; return `uniform vec3 uA,uB,uD,uE;
float belt(float y){return T(vec3(.3,y*${n(B * .055)}+.13,.8)).r*.6+T(vec3(.7,y*${n(B * .13)},.3)).g*.4;}
float jet(float y){return (T(vec3(.21,y*${n(B * .05)},.4)).r-.5)*3.2+(T(vec3(.6,y*${n(B * .13)},.1)).g-.5)*1.3;}
vec3 curl(vec3 p,vec3 q,vec3 k){const float e=.012;vec2 s=vec2(e,0.);float a=T(q).r;return cross(p,vec3(T(q+s.xyy).r-a,T(q+s.yxy).r-a,T(q+s.yyx).r-a)*k);}
vec3 eye(float i){float a=i*2.399+1.3,y=(fract(i*.618+.21)-.5)*1.25;return vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y));}
vec4 at(vec3 d){vec3 p=d,big=normalize(vec3(${o.storm || '.6,-.35,.7'})),sq3=vec3(1.,1.8,1.);float calm=1.-smoothstep(.62,.9,abs(d.y));
 for(int i=0;i<${o.steps || 24};i++){float s=${n(S, 4)};vec3 v=curl(p,p*vec3(.9,1.5,.9),vec3(1.,1.5,1.))*3.2+curl(p,p*vec3(2.7,4.2,2.7)+.4,vec3(1.,1.5,1.))*2.6+curl(p,p*vec3(7.6,11.,7.6)+.7,vec3(1.))*1.5;v*=s*2.2*mix(1.5,1.,calm);v.y*=mix(1.,.55,calm);
  v+=cross(vec3(0.,1.,0.),p)*jet(p.y)*s*2.*calm;float r=distance(p*sq3,big*sq3);v+=cross(big,p)*exp(-r*r*${o.tight || '34.'})*s*11.;
  for(int j=0;j<6;j++){vec3 e=eye(float(j));float q=distance(p*sq3,e*sq3);v+=cross(e,p)*exp(-q*q*420.)*s*16.;}p=normalize(p-v);}
 float f1=T(p*vec3(2.1,9.,2.1)).r,f2=T(p*vec3(6.,27.,6.)+.3).g,f3=T(p*vec3(15.,60.,15.)+.6).r,f=f1*.45+f2*.33+f3*.22,y=p.y+(f1-.5)*.05+(f2-.5)*.022;
 float k=belt(y),z=smoothstep(.475,.55,k+(f-.5)*.10)*(.15+.85*calm),deep=smoothstep(.45,.36,k+(f-.5)*.12),thin=smoothstep(.50,.62,T(vec3(p.x*1.2,y*${n(B * .3)},p.z*1.2)+.2).g+(f-.5)*.3);
 vec3 c=mix(uA,uB,deep*.85);c=mix(c,mix(uA,uD,.35),thin*.6*(1.-z));c=mix(c,uD,z*(.72+.28*f));c=mix(c,uE,smoothstep(.56,.70,f2*.6+f1*.4)*.30*(1.-z));c*=.70+.60*f;
 float r=distance(d*sq3,big*sq3),core=exp(-r*r*${o.tight || '34.'}*1.7),rim=exp(-sq((r*sqrt(${o.tight || '34.'})-1.35)*3.2));c=mix(c,uE*(.62+.76*f),core*.85);c=mix(c,uD,rim*.45*smoothstep(.35,.6,f));float h=.35+z*.16-deep*.12+(f1*.6+f2*.4-.5)*.42+core*.12;
 for(int j=0;j<6;j++){float q=distance(d*sq3,eye(float(j))*sq3);float e=exp(-q*q*900.);c=mix(c,mix(uD,uE,step(3.5,float(j))*.7)*(.7+.6*f),e*.9);h+=e*.12;}
 c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.86,.94,1.02),(1.-calm)*.45);c*=mix(.62,1.,calm)*.66;return vec4(max(c,0.),mix(.45,h,.35+.65*calm));}`; };

// names it needs: p (place on the map), n (up), N (the light uses it), alb, d (from the eye), m (the map: colour, height), uSun, uM. The height leads the small detail, so that it follows the flow. Cost: 4 reads of the volume
export const CLOUDS = `{float px=length(fwidth(p));vec3 q=p*vec3(6.,20.,6.)+m.a*vec3(1.3,2.,1.);float k0=smoothstep(.010,.002,px),k1=smoothstep(.0035,.0008,px),k2=smoothstep(.0010,.0002,px);
 float c0=T(q).r-.5,c1=T(q*3.3+.2).g-.5,c2=T(q*vec3(12.,9.,12.)+c1*.4).r-.5,lit=T(q+uM*uSun*vec3(.05,.12,.05)).r-.5;float w=c0*.8*k0+c1*.85*k1+c2*.8*k2;alb*=max(1.+w*.7,.1);
 alb*=.40+.60*pow(max(dot(n,-d),0.),.5);float s=dot(n,uSun),low=smoothstep(.75,.05,abs(s));alb*=clamp(1.+(c0-lit)*.55*k0*(.15+low),.35,1.8);}`;

const BALL = `uniform samplerCube uMap;uniform vec3 uSun,uEye,uAir,uLum;uniform mat3 uM;uniform float uBump,uE;varying vec3 vR;${NOISE}
void main(){vec3 d=normalize(vR);float b=-dot(uEye,d),cc=dot(uEye,uEye)-1.,q=b*b-cc,im=length(uEye+b*d),px=fwidth(im)+1e-6,cov=clamp((1.-im)/px+.5,0.,1.);if(b<0.)discard;vec3 c=vec3(0.);float a=0.;
 if(cov>0.){vec3 n=normalize(uEye+d*(b-sqrt(max(q,0.)))),p=uM*n,N,g=vec3(0.);vec4 m=texture(uMap,p);vec3 alb=m.rgb,u=normalize(cross(p,vec3(.31,.9,.2))),v=cross(p,u);N=normalize(n-((u*(texture(uMap,p+u*uE).a-m.a)+v*(texture(uMap,p+v*uE).a-m.a))/uE*uBump)*uM);
  ${CLOUDS}
  float s=dot(n,uSun),mu=max(dot(n,-d),0.),L=max((dot(N,uSun)+.05)/1.05,0.)*smoothstep(-.10,.16,s);vec3 low=mix(vec3(1.,.46,.22),vec3(1.),smoothstep(-.02,.34,s));
  vec3 col=alb*L*low*uLum;float od=1.-exp(-.055/max(mu,.05));col=mix(col,mix(vec3(.85,.38,.16)*.5,uAir,smoothstep(-.02,.22,s))*smoothstep(-.12,.30,s)*uLum*.42,clamp(od,0.,.85));c=col*cov;a=cov;}
 if(cov<1.){vec3 n=normalize(uEye+b*d);float s=dot(n,uSun),alt=max(im-1.,0.),D=(exp(-alt*150.)*.55+exp(-alt*560.)*.6)*smoothstep(1.03,1.015,im);vec3 air=mix(vec3(1.,.40,.14),uAir,smoothstep(-.05,.25,s))*smoothstep(-.20,.25,s)*uLum*.42*D;c+=air*(1.-cov);a=max(a,D*.8*smoothstep(-.2,.1,s)*(1.-cov));}
 if(a<.01)discard;gl_FragColor=vec4(c,a);}`;
const col = (c) => new THREE.Color(c);
export function giant(scene, at, r, dark, light, o = {}) {
  const A = col(dark), B = col(light), Z = B.clone().lerp(col('#fff4e0'), .06).multiplyScalar(1.12), E = A.clone().lerp(B, .6).lerp(col(o.spot || '#a5522f'), .35), size = o.size || 768, sun = (o.sun || SUN).clone().normalize();
  const cu = { uA: { value: A.clone().lerp(B, .55) }, uB: { value: A }, uD: { value: Z }, uE: { value: E } }, u = { uN: { value: volume() }, uMap: { value: null }, uSun: { value: sun }, uEye: { value: new THREE.Vector3() }, uAir: { value: col(o.air || '#6f8fb8') }, uLum: { value: col(o.light || '#fff4e6').multiplyScalar(o.lum ?? 2.5) }, uM: { value: new THREE.Matrix3() }, uBump: { value: .0055 }, uE: { value: .006 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vR=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: BALL });
  const q = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 24, 16), m), M4 = new THREE.Matrix4(), e = new THREE.Vector3(); q.position.set(...at); q.renderOrder = o.order ?? -5; q.userData.mine = true; q.castShadow = q.receiveShadow = false; let rt = null;
  const turn = q.turn = (x, y, z) => { u.uM.value.setFromMatrix4(M4.makeRotationFromEuler(new THREE.Euler(x, y, z)).transpose()); }; turn(...(o.turn || [-.35, 0, -(o.tilt ?? .35)]));
  q.onBeforeRender = (R, s, cam) => { if (!rt) { rt = bake(R, size, JOVE({ bands: 6 + 8 * (o.bands ?? 1), steps: o.steps || 20, swirl: .012, storm: o.storm, tight: o.tight }), cu); u.uMap.value = rt.texture; } u.uEye.value.copy(e.setFromMatrixPosition(cam.matrixWorld)).sub(q.position).divideScalar(r); m.uniformsNeedUpdate = true; };
  m.addEventListener('dispose', () => { rt?.dispose(); rt = null; }); scene.add(q); return q; }


// ---------- a near world. The part of it that the eye can see lies in ONE flat picture (the point under the eye is its middle), made one time in two steps: height of the clouds, then their light: relief, long shadows of 40 steps, colour of the low sun, blue sky light in the shadow. A frame reads that picture two times and works out only the air and the glint, so it costs less than planet() in show-sky-kit.js
//   at: middle of the world, r: its radius, both in metres. sun: way to the star. eye: where the camera is, about (the world is drawn right within some hundred km of it)
//   sea, land: colours of the ground; dry: 0 only water, 1 only land. cloud: 0 to 1, how much of it is covered. air: [r, g, b] how fast the air scatters each colour. lum: strength of the star. seed
//   whole: the world is so far that all of it is seen, as a ball: no small heaps of cloud (there they are finer than a point of the picture, and look like sand), soft weather in place of them. scale: how small its weather is (46 for a near one). soft, coast: how soft the edges of the clouds and of the land are. glint: strength of the star on the water
const FLAT = `uniform vec3 uU,uX,uY;uniform float uW;varying vec2 vU;vec3 dir(vec2 u){vec2 p=(u*2.-1.)*uW;float q=dot(p,p);return normalize(uX*p.x*2.+uY*p.y*2.+uU*(1.-q));}
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}
float fb(vec2 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*vn(p);w+=a;p=mat2(1.62,1.18,-1.18,1.62)*p+3.7;a*=.52;}return s/w;}
float puff(vec2 p){vec2 i=floor(p);float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=i+vec2(x,y),r=g+.15+.7*h2(g)-p;d=min(d,dot(r,r));}return max(0.,1.-d*1.25);}
`;
const TALL = `uniform float uCov,uDry,uSeed,uScale,uFine,uSoft;void main(){vec2 p=(vU*2.-1.)*uW*uScale+uSeed*17.3;vec2 w=vec2(fb(p*.35+3.,5),fb(p*.35+31.,5))-.5;vec2 q=p+w*2.2,b=mat2(.86,.5,-.5,.86)*q;
 float big=fb(b*vec2(.20,.42)+w*.8,5),mid=fb(q*.95+40.,5);vec2 e=q+(vec2(fb(q*2.6,4),fb(q*2.6+9.,4))-.5)*.55;
 float cu=uFine>.5?puff(e*1.7)*.30+puff(e*3.7+4.)*.28+puff(e*8.1+8.)*.22+puff(e*17.+2.)*.12+fb(e*22.,4)*.16:fb(e*1.3,6)*.62+fb(e*4.1+8.,4)*.42;
 float M=big*.95+mid*.55-.76+(uCov-.5)*.55,D=M*1.75+(cu-.46)*.62;float k=smoothstep(-.07,uSoft,D+(fb(e*7.+60.,5)-.5)*.24);k*=k*(1.6-.6*k);float h=k*(.03+.97*pow(clamp(D*1.35,0.,1.),.75))*(.45+.75*cu);
 float veil=smoothstep(.50,.78,fb(b*vec2(.45,2.2)+w*2.+50.,6))*.45*smoothstep(-.25,.15,M);float ground=fb(p*.42+w*2.+77.,7);gl_FragColor=vec4(clamp(h,0.,1.),k,veil,mix(ground,fb(p*2.4+5.,6),.3));}`;
const LIT = `uniform sampler2D uH;uniform vec3 uSun,uSea,uLand,uTau;uniform float uDry,uHi,uFine,uCoast;uniform float uPx;
vec3 low(float s){return exp(-vec3(.022,.070,.088)*min(1.,dot(uTau,vec3(2.18)))/(max(s,0.)*2.6+.032));}
void main(){vec3 n=dir(vU);float s=dot(n,uSun);vec4 m=texture2D(uH,vU);vec3 t=uSun-n*s;vec2 g=vec2(dot(t,uX),dot(t,uY));g/=max(length(g),1e-4);float k=1./(4.*uW);float e=uPx*1.;
 float hx=texture2D(uH,vU+vec2(e,0.)).r-texture2D(uH,vU-vec2(e,0.)).r,hy=texture2D(uH,vU+vec2(0.,e)).r-texture2D(uH,vU-vec2(0.,e)).r;vec3 N=normalize(n-(uX*hx+uY*hy)*uHi*1.1/(2.*e)*k);
 float up=max(s,.012)/sqrt(max(1.-s*s,.01)),h0=m.r*uHi,sh=1.,far=min(uHi/up*1.05,.16);float j=mix(.5,hh(vU*4096.),uFine);for(int i=0;i<40;i++){float x=(float(i)+.3+j*.7)/40.;x=x*x*far;float y=h0+uHi*.012+x*up+x*x*.5,q=texture2D(uH,vU+g*x*k).r*uHi;sh=min(sh,1.-clamp((q-y)/(uHi*.05+x*.012),0.,1.));}
 float day=smoothstep(-.035,.03,s);vec3 L=low(s+m.r*.02)*day;vec3 sky=(.09+uTau)*smoothstep(-.10,.30,s)+vec3(.018,.020,.040)*smoothstep(-.16,.02,s);
 float dif=clamp(dot(N,uSun)*.86+.05+.10*smoothstep(.0,.5,m.r),0.,1.);vec3 cl=.92*(L*dif*mix(.03,1.,sh)*(.95+.45*m.r)+sky*(.24+.60*m.r));
 float land=uDry>=1.?1.:smoothstep(-uCoast,uCoast,m.a-(1.-uDry)*.62);vec3 gr=mix(uSea,uLand*(.45+1.1*fb(vU*90.,6))*(.6+.8*m.a),land);vec3 bot=gr*(L*max(s,0.)*mix(.06,1.,sh)*1.25+sky*mix(.35,.8,sh));
 float cov=1.-exp(-3.2*m.g*m.g);vec3 c=mix(mix(bot,.85*(L*max(s,.03)+sky*.6),m.b*.5),cl,cov);
 gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),max(cov*(.5+.5*m.r),land*.45));}`; // a: under .3 water, from .5 on the height of the cloud
const NEAR = `${NOISE}uniform sampler2D uMap;uniform vec3 uC,uSun,uSunC,uU,uX,uY,uTau;uniform float uCC,uW,uHi,uFine,uGlint;varying vec3 vR;
void main(){vec3 d=normalize(vR);float b=dot(uC,d);if(b<0.)discard;float im=sqrt(max(dot(uC,uC)-b*b,0.)),alt=im-1.;if(alt>.05)discard;float px=fwidth(im)+1e-7,cov=clamp((1.-im)/px+.5,0.,1.);
 vec3 n=normalize(b*d-uC),c=vec3(0.);float path=39.*exp(-max(alt,0.)/.0025)*.55;
 if(cov>0.){float t=b-sqrt(max(b*b-uCC,0.));n=normalize(t*d-uC);float mu=max(dot(n,-d),.0);vec3 v=d+n*mu;vec2 f=vec2(dot(n,uX),dot(n,uY))/(1.+dot(n,uU)),q=vec2(dot(v,uX),dot(v,uY))*.5*uHi/max(mu,.09);vec4 z=(T(n*61.)-.5)*uFine;f+=(z.rg+z.ba*.4)*.0011;
  float h=texture2D(uMap,.5+.5*f/uW,2.5).a;vec4 m=texture2D(uMap,.5+.5*(f-q*max(0.,h*2.-1.))/uW);c=m.rgb*m.rgb;c*=1.+z.b*.7*smoothstep(.4,.7,m.a);float s=dot(n,uSun),w=smoothstep(.34,.04,m.a);
  if(w>0.){vec3 H=normalize(uSun-d);float g=max(dot(n,H),0.);c+=w*(vec3(1.,.80,.58)*(.55*pow(g,900.)+.16*pow(g,120.))+vec3(.5,.42,.36)*.05*pow(g,22.))*smoothstep(-.02,.10,s)*(.25+.75*pow(1.-mu,2.))*3.*uGlint;}
  path=mix(path,1./(mu+.045),cov);}
 float s=dot(n,uSun);vec3 low=exp(-vec3(.020,.062,.070)*min(1.,dot(uTau,vec3(2.18)))/(max(s,0.)+.035)),in_=1.-exp(-uTau*path);float mie=pow(max(dot(d,uSun),0.),8.);
 vec3 air=in_*(low*(.30+uTau*1.1)+uTau*.62*smoothstep(-.02,.3,s))*smoothstep(-.17,.16,s)*(1.+1.6*mie);c=c*exp(-uTau*path*.62)*cov+air;
 float a=mix(clamp(dot(in_,vec3(.33))*smoothstep(-.25,0.,s),0.,1.),1.,cov);if(a<.002)discard;gl_FragColor=vec4(c*uSunC,a);}`;
export function horizon(R, scene, o) {
  const N = o.size || 2048, V3 = (v) => new THREE.Vector3().copy(v), at = V3(o.at), U = V3(o.eye || new THREE.Vector3()).sub(at), high = U.length() / o.r; U.normalize(); const sun = V3(o.sun).normalize(), X = V3(sun).addScaledVector(U, -sun.dot(U)).normalize(), Y = new THREE.Vector3().crossVectors(U, X), wide = Math.tan(Math.min(1.57, Math.acos(1 / high) * 1.12 + .02) / 2), v = (x) => ({ value: x }), C = (c) => new THREE.Color(c);
  const u = { uU: v(U), uX: v(X), uY: v(Y), uW: v(wide), uSun: v(sun), uTau: v(new THREE.Vector3(...(o.air || [.050, .118, .290]))), uHi: v(o.high || .0045), uCov: v(o.cloud ?? .5), uDry: v(o.dry ?? 0), uSeed: v(o.seed || 1), uSea: v(C(o.sea || '#0a1c33')), uLand: v(C(o.land || '#6d6048')), uPx: v(1 / N), uH: v(null), uScale: v(o.scale ?? 46), uFine: v(o.whole ? 0 : 1), uSoft: v(o.soft ?? .30), uCoast: v(o.coast ?? .012) };
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new THREE.PlaneGeometry(2, 2), step = (code, type) => { const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FLAT + code }), s = new THREE.Scene(), q = new THREE.Mesh(g, m), last = code === LIT; q.frustumCulled = false; s.add(q);
    const t = new THREE.WebGLRenderTarget(N, N, { type, depthBuffer: false, generateMipmaps: last, minFilter: last ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter }); if (last) t.texture.anisotropy = o.sharp ?? 4; const was = R.getRenderTarget(); R.setRenderTarget(t); R.render(s, cam); R.setRenderTarget(was); m.dispose(); return t; };
  const tall = step(TALL, THREE.HalfFloatType); u.uH.value = tall.texture; const map = step(LIT, THREE.UnsignedByteType); tall.dispose(); g.dispose();
  const w = { uMap: v(map.texture), uN: v(volume()), uC: v(new THREE.Vector3()), uCC: v(1), uSunC: v(C(o.star || '#fff3e2').multiplyScalar(o.lum ?? 1.15)), uI: v(new THREE.Matrix4()), uFine: u.uFine, uGlint: v(o.glint ?? 1) }; for (const k of ['uU', 'uX', 'uY', 'uW', 'uSun', 'uTau', 'uHi']) w[k] = u[k];
  const m = new THREE.ShaderMaterial({ uniforms: w, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'uniform mat4 uI;varying vec3 vR;void main(){vec4 a=uI*vec4(position.xy,-1.,1.),b=uI*vec4(position.xy,1.,1.);vR=b.xyz/b.w-a.xyz/a.w;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: NEAR }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), e = new THREE.Vector3(), im = new THREE.Matrix4();
  q.frustumCulled = false; q.renderOrder = o.order ?? -.9; q.raycast = () => {}; q.onBeforeRender = (r, s, c) => { e.setFromMatrixPosition(c.matrixWorld); w.uC.value.copy(at).sub(e).divideScalar(o.r); const l = w.uC.value.length(); w.uCC.value = (l - 1) * (l + 1); im.extractRotation(c.matrixWorld); w.uI.value.multiplyMatrices(im, c.projectionMatrixInverse); m.uniformsNeedUpdate = true; }; scene.add(q);
  return { mesh: q, free: () => { q.removeFromParent(); map.dispose(); q.geometry.dispose(); m.dispose(); } };
}
