// Westerlund stage: hull shader, sky, star light, engine plumes. All procedural.
import * as THREE from 'three';
import { SKIN, skinOff } from './skin.js';
import { PAINT, paintOf } from './livery.js';
import { SHEEN } from './sheen.js';
import { PLATE, plateUniforms, volumeOf } from './plating.js';
import { LITE, KNEE } from './lite.js';

const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float vor(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),r=g+h33(i+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
`;

// The hull reads its noise from one tiling volume (r, b, a: three soft fractal noises, g: plain noise). Computed noise cost most of each frame.
const HULL_NOISE = `
uniform highp sampler3D uN;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){return texture(uN,p/12.).g;}
float fbm(vec3 p){return texture(uN,p/12.).r+.055;}
#ifdef FAR
float vor(vec3 p){return .3;}
#else
float vor(vec3 p){vec3 i=floor(p-.5);float a=9.,b=9.;for(int k=0;k<8;k++){vec3 g=i+vec3(k&1,(k>>1)&1,k>>2),r=g+.12+.76*h33(g)-p;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
#endif
`;
let volume; export function noiseVolume() { if (volume) return volume; const N = 96, P = 12, d = new Uint8Array(N * N * N * 4), rnd = (() => { let q = 9176; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })();
  const add = (ch, per, amp) => { const L = Float32Array.from({ length: per ** 3 }, rnd), ix = new Int32Array(N * 2), w = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i * per / N, f = x - Math.floor(x); ix[i * 2] = Math.floor(x); ix[i * 2 + 1] = (Math.floor(x) + 1) % per; w[i] = f * f * (3 - 2 * f); }
    for (let z = 0, o = 0; z < N; z++) { const z0 = ix[z * 2] * per * per, z1 = ix[z * 2 + 1] * per * per, wz = w[z]; for (let y = 0; y < N; y++) { const y0 = ix[y * 2] * per, y1 = ix[y * 2 + 1] * per, wy = w[y]; for (let x = 0; x < N; x++, o++) { const a = ix[x * 2], b = ix[x * 2 + 1], wx = w[x], m = (r) => L[r + a] + (L[r + b] - L[r + a]) * wx, p = m(z0 + y0), q = m(z0 + y1), r = m(z1 + y0), t = m(z1 + y1), e = p + (q - p) * wy, f = r + (t - r) * wy; d[o * 4 + ch] += (e + (f - e) * wz) * amp * 255; } } } };
  add(1, P, .998); for (const ch of [0, 2, 3]) { add(ch, P, .5); add(ch, P * 2, .25); add(ch, P * 4, .125); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return (volume = t); }

const DRIFT = 'if(mat.w>3.5&&mat.w<4.5&&uDrift>0.)transformed+=uDrift*vec3(sin(position.z*uK+uTime*.31),sin(position.x*uK*.8+uTime*.23)+.6*sin(position.z*uK*1.3-uTime*.17),sin(position.x*uK*.7-uTime*.27));';
const BURN = `gH=vec3(0.);if(!gl_FrontFacing){gA=mix(gA,vec3(.05),.75)*(.5+.5*w);gR=.9;gM*=.4;gE*=.15;}
float ember=uHit[0].w>0.?smoothstep(.5,.78,vn(vO/uP*1.9)*.55+vn(vO/uP*7.+3.)*.45+.05):0.;
for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;vec3 d=vO-uHit[i].xyz;float l=length(d)/R+(w-.5)*1.1;float c=1.-smoothstep(.5,1.7,l);gA*=mix(vec3(1.),vec3(.1,.085,.08),c);gR=mix(gR,.95,c);gM*=1.-c*.6;gE*=1.-.9*c;
if(l>1.7)continue;float a=uAge[i];float g=a>30.?0.:exp(-a*.3)*smoothstep(1.05,.5,l)*ember;gH+=vec3(1.,.1+.36*g,.02+.12*g*g)*g*3.4;gH+=gA*vec3(1.,.8,.55)*46.*exp(-a*3.2)/(1.+l*l*2.)*(.35+.65*max(0.,dot(n,-normalize(d+vec3(1e-4)))));}`;
// skin: this material draws a hull that can come apart (skin.js)
// shared: the uniforms of another part of the same ship. The new material then differs only in uLive (1 = powered, 0 = dark)
export function hullMaterial(geo, o = {}, shared, skin) {
  const ao = !shared && volumeOf(geo, geo.userData.own), L = shared ? 1 : geo.boundingBox.getSize(new THREE.Vector3()).x;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 2.6, ...(o.burn ? { side: THREE.DoubleSide, shadowSide: THREE.BackSide } : {}) });
  const u = shared ? { ...shared } : { uN: { value: noiseVolume() }, uAO: { value: ao.t }, uLo: { value: ao.lo }, uSz: { value: ao.sz }, uP: { value: o.panel ? Math.min(o.panel, L * .2) : THREE.MathUtils.clamp(Math.pow(L, .62) * .19, o.fine ? 1 : 2.6, 16) }, uWear: { value: o.wear ?? .35 }, uIri: { value: new THREE.Color(o.iri || '#5b6cff') }, uHaz: { value: new THREE.Color(o.haz || '#c98a1b') }, uTime: { value: 0 }, uSeed: { value: o.seed || 1 }, uDrift: { value: (o.drift || 0) * L }, uK: { value: 9 / L }, uTint: { value: new THREE.Color(o.tint || '#ffffff') }, uGold: { value: o.gold || 0 }, ...plateUniforms(L, o) };
  u.uLive = { value: 1 }; u.uRim ??= { value: new THREE.Color(o.rim || '#000000') };
  // burn: this hull can break. Marks of the last hits, in rest space; the inside of an open hull is dark
  if (o.burn) { u.uHit ??= { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)) }; u.uAge ??= { value: new Float32Array(16) }; Object.assign(u, skin ? skin.u : skinOff()); }
  if (o.sheen) m.defines.SHEEN = 1; m.customProgramCacheKey = () => (o.burn ? 'burn' : 'hull'); m.userData.u = u; paintOf(m, u);
  // Depth first: hidden parts then cost no surface work. Same position math as the hull, so the depths are equal. A skin moves its cells with rounding, so there the first pass lies a little deeper.
  m.userData.first = new THREE.ShaderMaterial({ uniforms: { uTime: u.uTime, uDrift: u.uDrift, uK: u.uK, ...(o.burn ? { uSkin: u.uSkin, uCell: u.uCell, uPiece: u.uPiece } : {}) }, colorWrite: false, ...(skin ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 } : {}), side: o.burn ? THREE.DoubleSide : THREE.FrontSide, vertexShader: `invariant gl_Position;attribute vec4 mat;uniform float uTime,uDrift,uK;${o.burn ? SKIN : ''}void main(){vec3 transformed=vec3(position);${DRIFT}${o.burn ? 'skin();transformed=skinP(transformed);' : ''}vec4 mvPosition=vec4(transformed,1.0);mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;}`, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}' });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', 'invariant gl_Position;\n#include <common>\nattribute vec4 mat;varying vec4 vMat;varying vec3 vO,vON;uniform float uTime,uDrift,uK;' + PLATE.vertHead + LITE.vertHead + (o.burn ? 'varying float vLive;' + SKIN : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=mat;vO=position;vON=normal;' + DRIFT + (o.burn ? 'transformed=skinP(transformed);vLive=kL;' : '') + PLATE.vert(o.burn) + LITE.vert);
    if (o.burn) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nskin();objectNormal=skinN(objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `
#ifndef LITE
precision highp sampler3D;uniform sampler3D uAO;uniform vec3 uLo,uSz,uIri,uHaz,uTint;uniform float uP,uWear,uTime,uSeed,uLive;uniform vec3 uRim;uniform float uGold;${o.burn ? 'uniform vec4 uHit[16];uniform float uAge[16];varying float vLive;vec3 gH;' : ''}varying vec4 vMat;varying vec3 vO,vON;${HULL_NOISE}
${KNEE}vec3 gA;float gR,gM,gOcc;vec3 gE,gB;
float line(float d,float w,float a){return 1.-smoothstep(w,w+a,abs(d));}${PLATE.head}${SHEEN.head}${PAINT.head}void hull(){
 vec3 n=normalize(vON),an=abs(n);vec2 uv=an.y>an.x&&an.y>an.z?vO.xz:(an.z>an.x?vO.xy:vO.zy);float det=vMat.w;gA=vColor.rgb*uTint;gR=vMat.x;gM=vMat.y;if(vMat.w<9.)gM*=mix(.25,1.,smoothstep(.55,.82,gM)); // paint is not metal
 gE=vec3(0.);gB=vec3(0.);
 vec3 dx=dFdx(vO),dy=dFdy(vO);bool ay=an.y>an.x&&an.y>an.z,az=an.z>an.x;gU0=ay?dx.xz:az?dx.xy:dx.zy;gU1=ay?dy.xz:az?dy.xy:dy.zy;float px=length(abs(gU0)+abs(gU1));gV0=-dFdx(vViewPosition);gV1=-dFdy(vViewPosition);vec3 q=(vO-uLo)/uSz;
 vec4 v1=texture(uAO,q+n*uP*.9/uSz);float o1=v1.r,o3=texture(uAO,q+n*uP*5./uSz).r,o2=(o1+o3)*.5;gOcc=clamp(1.-(o1*.9+o2*.75+o3*.55),.06,1.);
 float w=fbm(vO/uP*.7+uSeed),wear=uWear*smoothstep(.42,.75,w+.25*(1.-gOcc));${SHEEN.call}${PAINT.call} if(det>.5&&det<2.5||det>4.5&&det<5.5){
  vec4 wide=texture(uN,vO/uP*.045+.4);plates(an,uv,px,uPs.w,wide);
  gA=mix(gA,mix(gA*.45,vec3(.13,.10,.085),.45),wear*.85);gR=mix(gR,.85,wear*.6);
  float st=texture(uN,vec3(vO.x*.03,vO.y*.3,vO.z*.3)/uP).r;float lw=wide.a;gA*=(.62+.72*st)*(.70+.62*lw);gR=clamp(gR+(st-.45)*.35+(lw-.45)*.5,.08,1.);
 }
 
#ifndef FAR
if(px<uPs.z*8.)rim(w,px,uWear);
#endif
 if(det>1.5&&det<2.5&&an.x<.8){vec2 W=vec2(2.6,3.9),g=uv/W;vec2 c=floor(g),f=fract(g);float deck=step(.5,h12(vec2(c.y,uSeed))),run=step(.52,vn(vec3(c.x*.13,c.y*1.7,uSeed))),on=step(.42,h12(c+uSeed))*deck*run,fade=clamp(1.4-px/1.5,0.,1.);
  float b=step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.68);vec3 lc=mix(vec3(1.,.72,.4),vec3(.75,.88,1.),step(.72,h12(c*1.7)));gE+=on*mix(lc*.075*deck*run,b*(px<.12?room(uv,W,px,lc)*2.6:lc),fade)*1.5;gA=mix(gA,vec3(.02),b*deck*run*fade);gR=mix(gR,.1,b*deck*run*fade);}
 if(det>2.5&&det<3.5){float a=vor(vO/uP*3.2),b=fbm(vO/uP*5.);gB=(h33(floor(vO/uP*5.+b*2.))-.5)*.5;gA*=.8+.35*b;gR=clamp(gR+.25*(b-.5)+.2*(1.-smoothstep(0.,.1,a)),.08,1.);}
 if(det>3.5&&det<4.5){vec3 p=vO/uP*vec3(.55,1.,1.)*.8;p+=1.3*(fbm(p*.7+uSeed)-.5);float a=vor(p),f=fbm(p*2.2),v=1.-smoothstep(.0,.07,a);gA*=.62+.75*f;v*=smoothstep(.34,.6,fbm(p*.9+3.))*step(vMat.x,.9);gA=mix(gA,gA*.34,v*.8);gR=clamp(gR+.35*(f-.5)-.12*v,.06,1.);gB=(texture(uN,p*.5).rba*1.14-.5)*.55;
  if(vMat.x>.9){gR=.26+.40*f;gM=.16;gB*=.5;gA*=2.1+2.2*smoothstep(.35,.7,fbm(vO/uP*.23+uSeed));} // the stone of the Xenoforms: dark glass, dull in places
  float fr=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normalize(vNormal)))),2.);gA+=uIri*fr*.5*(.4+f)+uIri.brg*fr*.25*sin(f*14.);gE+=uIri*v*.035*(.5+.5*sin(uTime*.35+f*20.));}
 if(det>4.5&&det<5.5){float s=step(.5,fract((uv.x+uv.y)/uP*1.1));gA=mix(vec3(.02),uHaz,s)*(.75+.4*w);gA=mix(gA,vec3(.1,.085,.07),wear);}
${PLATE.own}
 // a container: pressed steel sides, as in port-skin.js
 if(det>5.5&&det<6.5){float t=(fract(vO.x/.42)-.5)*2.,f=an.x<.5?smoothstep(.28,.62,abs(t)):.5,v=clamp(.12/px,0.,1.);gA*=1.+(f*.7-.4)*.34*v;gA=mix(gA,vec3(.13,.10,.085),wear*.5);gR=clamp(gR+wear*.2,.05,1.);if(an.x<.5&&v>.2){vec3 N=normalize(vNormal),a=cross(gV1,N),b=cross(N,gV0),g=sign(dot(gV0,a))*(dx.x*a+dy.x*b);gB-=normalize(g+1e-6)*sign(t)*smoothstep(.28,.4,abs(t))*(1.-smoothstep(.5,.62,abs(t)))*v*1.2;}}
 if(det>6.5&&det<7.5){gE+=room(uv+vec2(.4,.2),vec2(2.6,2.3),px,vColor.rgb)*1.9-vColor.rgb*vMat.z;gA=vec3(.01);gR=.08;gM=0.;} // the next line adds the plain light again
 if(vMat.z>0.){gE+=vColor.rgb*vMat.z*(det<.5?(vMat.x>.95?1.5:mix(.35,1.5,pow(max(0.,1.-abs(dot(normalize(vViewPosition),normalize(vNormal)))),1.5))):1.);if(vMat.x>.95)gA=vec3(0.);}
${o.burn ? BURN : ''}}
void main() {`)
      .replace('#include <color_fragment>', 'hull();diffuseColor.rgb=gA;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+gB*.55);' + PLATE.normal)
      .replace('#include <emissivemap_fragment>', '// gold (look.gold): warm metal also mirrors a bright sun and a warm sky, so that it flashes and does not go black in a dark place\nif(uGold>0.){float gd=uGold*smoothstep(.72,.9,vMat.y)*smoothstep(.35,.6,(vColor.r-vColor.b)/max(vColor.r,.01));if(gd>0.){vec3 rW=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);float gs=max(dot(rW,normalize(vec3(-.50,.74,.45))),0.),gk=1.-smoothstep(.15,.6,mix(vMat.x,gR,.3));vec3 gl=vec3(1.,.9,.74)*(.02+.5*smoothstep(-.1,.95,rW.y)+.05*smoothstep(.2,.9,-rW.y)+.26*smoothstep(-.05,1.,rW.x)*smoothstep(-.7,.1,rW.y))+vec3(1.,.93,.8)*(.3*pow(gs,5.)+gk*(.5*pow(gs,28.)+.3*exp(-pow((rW.y-.12)*6.,2.))));gE+=gA*mix(gA/max(gA.r,.01),vec3(1.),smoothstep(.1,.9,gl.r))*gd*gOcc*gl*.36/(1.+gl.r*.9);}}' + SHEEN.rim + '\ntotalEmissiveRadiance=gE*uLive' + (o.burn ? '*vLive+gH' : '') + '+uRim*pow(1.-clamp(abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),1.6)*gOcc;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n// one invalid pixel would turn the whole frame black in the bloom pass\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e4))gl_FragColor=vec4(0.,0.,0.,1.);gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,60.);')
      .replace('#include <aomap_fragment>', 'if(vMat.w>9.)reflectedLight.indirectDiffuse*=vec3(.9,1.35,1.5);\n#ifdef SHEEN\nif(gC.a>0.){vec3 film=mix(vec3(1.),gC.rgb*.95,gC.a);reflectedLight.directSpecular*=film;reflectedLight.indirectSpecular*=film;} // a pearl throws back its own color, not white\n#endif\nreflectedLight.indirectDiffuse*=.32+.68*gOcc;reflectedLight.indirectSpecular*=gOcc*gOcc;reflectedLight.directDiffuse*=mix(.5,1.,gOcc);reflectedLight.directSpecular*=mix(.4,1.,gOcc);{vec3 sp=reflectedLight.directSpecular*mix(.5,1.,gM);reflectedLight.directSpecular=sp/(1.+max(sp.r,max(sp.g,sp.b))*mix(.45,2.4,gM));sp=reflectedLight.indirectSpecular;reflectedLight.indirectSpecular=sp/(1.+max(sp.r,max(sp.g,sp.b))*1.8);}{vec3 q=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;float k=knee(max(q.r,max(q.g,q.b)));reflectedLight.directDiffuse*=k;reflectedLight.indirectDiffuse*=k;} // a glare keeps the form under it') + '\n#else\n' + LITE.frag(o.burn) + '\n#endif\n';
  };
  return m;
}

// ---- sky: dust, a young star cluster, one near blue-white star
export const SUN = new THREE.Vector3(-.50, .74, .45).normalize();
const SKY = `varying vec3 vD;uniform vec3 uSun,uA,uB,uC;uniform float uDust;${NOISE}
void main(){vec3 d=normalize(vD);vec3 p=d*2.1;float w=fbm(p+2.*fbm(p*1.3+3.));float band=exp(-pow(dot(d,normalize(vec3(.25,.93,-.27)))*2.1,2.));
 float dust=smoothstep(.34,.72,w)*(.45+1.3*band),dk=smoothstep(.3,.62,fbm(p*1.7+11.+w));vec3 c=uA*.5+mix(uB,uC,smoothstep(.3,.7,fbm(p*.8+5.)))*dust*uDust;c*=.18+.82*dk;c+=uB.brg*.5*pow(max(dot(d,normalize(vec3(-.72,.22,-.66))),0.),26.);
 float s=max(dot(d,uSun),0.);c+=vec3(.75,.86,1.)*(pow(s,2400.)*90.+pow(s,220.)*.55+pow(s,14.)*.035);gl_FragColor=vec4(c,1.+smoothstep(.2,.75,fbm(d*2.5+3.6)+.6*fbm(d*6.6)-.3));}`;
export function makeSky(renderer, scene, o = {}) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { uSun: { value: SUN }, uA: { value: new THREE.Color(o.a || '#070a10') }, uB: { value: new THREE.Color(o.b || '#5a3524') }, uC: { value: new THREE.Color(o.c || '#1d3654') }, uDust: { value: o.dust ?? .55 } }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY });
  const tmp = new THREE.Scene(); tmp.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
  const rt = new THREE.WebGLCubeRenderTarget(o.size || 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); new THREE.CubeCamera(.1, 20, rt).update(renderer, tmp);
  const pm = new THREE.PMREMGenerator(renderer); /* the light of the sky on the hulls comes from a small copy: from the 1024 one it took two thirds of the start on a computer with no graphics card, and the picture is the same */ const small = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); new THREE.CubeCamera(.1, 20, small).update(renderer, tmp); const env = pm.fromCubemap(small.texture); small.dispose(); scene.background = rt.texture; // The sky is a dome of small triangles round the camera. The box of scene.background has twelve large ones that cross the camera plane: at some angles one whole side of it became a single flat colour. The box stays below the dome, because the films copy it
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uSky: { value: rt.texture }, uGlow: { value: new THREE.Color(0) }, uDim: { value: 1 } }, vertexShader: 'varying vec3 vD;varying vec2 vS;void main(){vD=position;vS=(viewMatrix*vec4(position,0.)).xy;vec4 p=projectionMatrix*vec4((viewMatrix*vec4(position*1000.,0.)).xyz,1.);gl_Position=p.xyww;}', fragmentShader: 'varying vec3 vD;varying vec2 vS;uniform vec3 uGlow;uniform float uDim;uniform samplerCube uSky;void main(){vec4 s=texture(uSky,normalize(vD));s.rgb*=uDim;float g=max(0.,1.-dot(vS,vS)*3.2);gl_FragColor=vec4(s.rgb+uGlow*(g*g*g*(s.a-.88)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  dome.frustumCulled = false; dome.renderOrder = -1000; dome.raycast = () => {}; dome.onBeforeRender = (R, s) => { dome.material.uniforms.uDim.value = s.userData?.dim ?? 1; dome.material.uniformsNeedUpdate = true; }; /* only newLight() sets dim; what a film does with backgroundIntensity stays as it was */ scene.add(dome); scene.environment = env.texture; pm.dispose(); mat.dispose();
  const r = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })(), P = [], C = [], S = [], cl = new THREE.Vector3(-.72, .22, -.66).normalize();
  for (let i = 0; i < (o.stars ?? 6500); i++) { const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), inC = i < 900 && o.cluster !== false; if (inC) v.multiplyScalar(.16 * r() * r() + .004).add(cl).normalize(); v.multiplyScalar(9e4); P.push(v.x, v.y, v.z);
    const t = r(), k = Math.pow(r(), inC ? 5 : 9) * 1.5 + .1, c = t < .62 ? [.72, .84, 1] : t < .88 ? [1, .95, .88] : [1, .68, .42]; C.push(c[0] * k, c[1] * k, c[2] * k); S.push(1.1 + k * 1.7); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(S, 1));
  const st = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: 1 } }, vertexShader: 'attribute vec3 color;attribute float sz;uniform float uS;varying vec3 vC;void main(){vC=color;gl_Position=projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz,1.);gl_PointSize=sz*uS;}', fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*smoothstep(1.,.0,d)*1.5,1.);}' }));
  st.frustumCulled = false; st.renderOrder = -1; scene.add(st); return { stars: st, dome, free() { scene.remove(dome); dome.geometry.dispose(); dome.material.dispose(); rt.dispose(); env.dispose(); g.dispose(); st.material.dispose(); } };
}
export function addLights(scene, size = 2048) {
  const s = new THREE.DirectionalLight('#f1f4ff', 4.1); s.castShadow = true; s.shadow.mapSize.set(size, size); s.shadow.bias = -.0004; s.shadow.normalBias = .02; scene.add(s, s.target);
  const f = new THREE.HemisphereLight('#8fa3cb', '#a8958a', 4.6); scene.add(f); /* the light of the sky and of the worlds below: each surface in shadow keeps its form, at about a quarter of the lit side */ const k = new THREE.DirectionalLight('#b98a6a', .42); k.position.set(.78, -.42, .46); scene.add(k); return (scene.userData.lamps = { sun: s, fill: f, back: k });
}
// backlight(scene, lights, sky, on): cold light from behind and a brighter sky behind the ship, in each tile and from each side. For hulls that are almost black. off: all is as before
export function backlight(scene, { fill, back }, sky, on) {
  const L = [[fill, '#c4d8f4', 16, [.35, .62, -.7]], [back, '#8fb0dc', 4, [-.6, -.3, -.74]]], g = sky.dome.material.uniforms.uGlow.value; g.set(on ? '#435568' : '#000000'); if (on) g.multiplyScalar(.85);
  for (const [l, c, k] of L) { l.userData.was ??= { c: l.color.clone(), i: l.intensity, p: l.position.clone() }; const w = l.userData.was; l.color.set(on ? c : w.c); l.intensity = on ? k : w.i; l.position.copy(w.p); }
  scene.onBeforeRender = on ? (R, S, cam) => { for (const [l, , , p] of L) { l.position.set(...p).transformDirection(cam.matrixWorld); l.updateMatrixWorld(); } } : () => {};
}
// ---------- the look of a place: one hard star, black shadow, one lens. Nothing changes until a page calls it. No new lamp, no new pass, no new texture read: the three lamps of addLights() get new work
//   const back = starlight(scene, lights, place)    back() puts all as before
//   place: { star: colour, power, from: way to the star, fill: { to: way to the world or cloud that throws light back, colour, power }, glow: { from, colour, power } (what burns near: a wreck, an engine), air: colour of the place, deep: metres after which about two thirds of a thing is air (0: no haze), mirror: how much the sky shows in metal }
//   lens(R, bloom, { exposure, glow, from })         R: renderer, bloom: UnrealBloomPass or null. It also gives back()
export function starlight(scene, { sun, fill, back }, p) {
  const was = [[sun, sun.color.clone(), sun.intensity, sun.position.clone()], [fill, fill.color.clone(), fill.intensity, fill.position.clone(), fill.groundColor.clone()], [back, back.color.clone(), back.intensity, back.position.clone()]], fog = scene.fog, env = scene.environmentIntensity, air = new THREE.Color(p.air || '#0d1620');
  sun.color.set(p.star || '#fff3e2'); sun.intensity = p.power ?? 6.4; if (p.from) sun.position.copy(p.from).normalize().multiplyScalar(was[0][3].distanceTo(sun.target.position) || 1).add(sun.target.position);
  // the hemisphere light is the world below: its colour comes from there only, and it dies on the faces that look away
  fill.color.copy(air); fill.groundColor.set(p.fill?.colour || p.air || '#0d1620').multiplyScalar(p.fill?.power ?? .4); fill.intensity = 1; fill.position.copy(p.fill?.to || new THREE.Vector3(0, -1, 0)).normalize().negate();
  if (p.glow) { back.color.set(p.glow.colour); back.position.copy(p.glow.from); } back.intensity = p.glow?.power ?? 0;
  scene.fog = p.deep ? new THREE.FogExp2(air, 1 / p.deep) : null; scene.environmentIntensity = p.mirror ?? .22;
  return () => { for (const [l, c, i, q, g] of was) { l.color.copy(c); l.intensity = i; l.position.copy(q); if (g) l.groundColor.copy(g); } scene.fog = fog; scene.environmentIntensity = env; };
}
// the curve: a soft toe, so that a black shadow is black but not a hole; bright plate goes slowly to white and keeps its colour. It takes the place of an empty function of three.js, which only a renderer with CustomToneMapping calls
{ const C = THREE.ShaderChunk, k = 'tonemapping_pars_fragment', none = 'vec3 CustomToneMapping( vec3 color ) { return color; }'; if (!C[k].includes(none)) console.warn('The curve of the lens did not apply.'); C[k] = C[k].replace(none, 'vec3 CustomToneMapping(vec3 c){c=max(c*toneMappingExposure,0.);float m=max(c.r,max(c.g,c.b))+1e-6;vec3 a=1.-exp(-1.32*pow(c,vec3(1.16)));vec3 b=c/m*(1.-exp(-1.32*pow(m,1.16)));return mix(b,a,.45+.55*smoothstep(1.,7.,m));}'); }
export function lens(R, bloom, o = {}) {
  const was = [R.toneMapping, R.toneMappingExposure, bloom?.strength, bloom?.radius, bloom?.threshold]; R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = o.exposure ?? 1.35;
  if (bloom) { bloom.strength = o.glow ?? .3; bloom.radius = .62; bloom.threshold = o.from ?? 1.25; } // sunlit plate ends at about 1.1 (the knee in lite.js), so only a thing that shines by itself glows
  return () => { [R.toneMapping, R.toneMappingExposure] = was; if (bloom) [, , bloom.strength, bloom.radius, bloom.threshold] = was; };
}
// the switch "Light: now / new" of a page. const light = newLight(R, bloom); light.set(true or false): costs nothing when nothing changes.
// It works at the moment of the draw: the lamps of addLights() get their new strength, the picture is drawn, and they get back what the film gave them. So a film can move its lamps as before, no hull needs a new shader program, and nothing is loaded.
// A scene without these lamps (its own star and its own worlds) gets the lens only. A flat instrument picture stays as it is (flat). A glass pane (fx-pane.js) also has an orthographic camera, but of depth 1, and a scene behind it: that one gets the light. No haze here: fog would make each program of each film again
const NEW = { sun: 1.95, tint: new THREE.Color(1.03, 1, .93), fill: .085, back: .42, env: .24, sky: .24 };
export const flat = (cam) => !!cam.isOrthographicCamera && cam.far > 1;
export function newLight(R, bloom) {
  const render = R.render, tint = new THREE.Color(), busy = new Set(); let back = null;
  R.render = (scene, cam) => {
    const L = back && !cam.isOrthographicCamera && !busy.has(scene) && scene.userData?.lamps; if (!L) return render.call(R, scene, cam);
    const { sun, fill, back: rear } = L, a = sun.intensity, b = fill.intensity, c = rear.intensity, e = scene.environmentIntensity, s = scene.backgroundIntensity; tint.copy(sun.color); busy.add(scene);
    sun.intensity = a * NEW.sun; sun.color.multiply(NEW.tint); fill.intensity = b * NEW.fill; rear.intensity = Math.max(0, c - NEW.back); scene.environmentIntensity = e * NEW.env; scene.backgroundIntensity = s * NEW.sky; scene.userData.dim = NEW.sky;
    try { return render.call(R, scene, cam); } finally { sun.intensity = a; sun.color.copy(tint); fill.intensity = b; rear.intensity = c; scene.environmentIntensity = e; scene.backgroundIntensity = s; scene.userData.dim = 1; busy.delete(scene); } };
  return { get on() { return !!back; }, set(v) { if (!!v === !!back) return; if (v) back = lens(R, bloom); else { back(); back = null; } } };
}
export function fitSun(sun, R) { sun.position.copy(SUN).multiplyScalar(R * 3); const c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = R; c.far = R * 5; c.updateProjectionMatrix(); sun.shadow.normalBias = R * .0016; }

// ---- fusion torch: long, thin, faint. A plume is a cone with a soft shader.
export function plumes(geo, color = '#9fc4ff', gain = 1) {
  const g = new THREE.Group(), u = { uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uG: { value: gain } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU;varying float vF;void main(){vU=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vF=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vU;varying float vF;uniform vec3 uC;uniform float uT,uG;void main(){float t=clamp(1.-vU.y,0.,1.);float a=pow(clamp(vF,0.,1.),2.2)*(exp(-t*5.)*1.5+exp(-t*28.)*4.)*(.94+.06*sin(uT*31.+t*40.));gl_FragColor=vec4(mix(uC,vec3(1.),exp(-t*22.))*a*uG,1.);}' });
  for (const e of geo.userData.engines) { const l = e.h * 13, c = new THREE.ConeGeometry(1, 1, 28, 1, true); c.translate(0, -.5, 0); c.scale(1, -1, 1); c.rotateX(0);
    const k = new THREE.CylinderGeometry(e.h * .86, e.h * .3, l, 28, 1, true); k.translate(0, -l / 2, 0); const m = new THREE.Mesh(k, mat); m.scale.x = e.r / e.h; m.position.copy(e.p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), e.d); g.add(m); }
  g.userData.u = u; return g;
}
export { THREE };
