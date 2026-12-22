// Gas giants and cloud worlds. The weather is worked out one time, in a cube map: belts, jets, eddies of three sizes and storms that wind the cloud up. The frame adds the small detail near the camera, relief from the low sun, and thin air at the edge.
//   giant(scene, at, r, dark, light, { bands, tilt, air, storm, lum, size, turn })   the same call as planet() in show-weapons-kit.js: one draw call, it makes its map when it is drawn first
//   JOVE({ bands, steps, swirl, storm, tight })   in place of GAS() in show-sky-kit.js: the same options and colours (uA, uB, uD, uE)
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
