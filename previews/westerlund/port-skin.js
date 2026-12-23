// The surface of everything that a port makes itself: containers, masts, arms, cranes, hoses, hangars. Worked metal and paint: plates with seams and bolts, chips down to the metal, rub marks, pressed sides on containers.
// It is one part of the shader and no new mesh, so it adds no draw call: three looks into the noise volume for each pixel. Sizes are in metres also when an instance is stretched. Seams and bolts fade out when they get smaller than a pixel
// mat.w (see M in kit.js): 0 paint, 1 and 2 plates, 5 warning stripes, 6 pressed sheet (a container)
import { THREE } from './stage.js';
import { volume, NOISE } from './show-sky-kit.js';
export const SHEET = [.52, .3, 0, 6];
const VERT = `attribute vec4 mat;varying vec4 vM;varying vec3 vQ,vN0;varying float vS;`, VBODY = `vM=mat;vN0=normal;vS=0.;vec3 wsc=vec3(1.);
#ifdef USE_INSTANCING
wsc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
#endif
#ifdef USE_INSTANCING_COLOR
vS=fract(dot(instanceColor,vec3(17.1,43.7,91.3)))*5.;
#endif
vQ=position*wsc;`;
const HEAD = `uniform vec3 uLamp;uniform float uWear;varying vec4 vM;varying vec3 vQ,vN0;varying float vS;${NOISE}
float wR,wM,wH;`;
const PAINT = `{vec3 a=abs(vN0);bool end=a.x>a.y&&a.x>a.z;vec2 u=a.y>a.x&&a.y>a.z?vQ.xz:(a.z>a.x?vQ.xy:vQ.zy);float px=max(length(fwidth(u)),1e-4),near=clamp(.09/px,0.,1.);vec3 q=vQ+vS;
vec4 n1=T(q*.09+.3),n2=T(q*.83);float big=n1.r*.6+n2.g*.4,rub=T(vec3(q.x*.05,q.y*1.3,q.z*1.3)).g,seam=0.,bolt=0.,tone=.5,press=0.;wH=0.;
if(vM.w>.5&&vM.w<2.5){// two sizes of plates, rows of different length, and calm areas without a seam: else it looks like a brick wall
float z=fract(sin(dot(floor(u/7.3+vS),vec2(41.3,17.9)))*719.3),s=z<.45?3.7:1.7;vec2 g=u/s;float row=floor(g.y),as=.24+.75*fract(sin(row*37.1+s)*91.7);g.x=g.x*as+fract(sin(row*71.3+3.)*43.7)*5.;vec2 f=fract(g),e=min(f,1.-f)*s*vec2(1./as,1.);tone=fract(sin(dot(floor(g),vec2(12.9,78.2)))*437.5);if(z>.8){tone=.5;e=vec2(9.);}float w=.011,d=min(e.x,e.y),l=(e.x<e.y?u.y:u.x);seam=smoothstep(w+px,w*.5,d)*min(1.,w*4./px+.12);bolt=smoothstep(.026+px,.016,length(vec2(d-.085,(fract(l/.31)-.5)*.31)))*clamp(.03/px,0.,1.);wH=-seam*.014+bolt*.012;}
if(vM.w>5.5){float w=clamp(.12/px,0.,1.);if(!end){float t=abs(fract(vQ.x/.42)-.5)*2.;press=smoothstep(.28,.62,t);wH=press*.045;tone=mix(.5,press*.7+.1,w);}else{float t=min(abs(abs(vQ.z)-.22),abs(abs(vQ.z)-.62)),b=smoothstep(.035+px,.02,t),m=smoothstep(.03+px,.01,abs(vQ.z));wH=b*.05-m*.03;seam=m*.8;tone=.5+b*.5;}}
float worn=big*.72+n2.r*.28+seam*.03,lim=.80-.20*uWear,chip=smoothstep(lim,lim+.03+px*.2,worn),grime=(smoothstep(.46,.74,rub)*.30+smoothstep(.5,.75,n1.b)*.14)*(.25+uWear*.9);
if(vM.w>4.5&&vM.w<5.5)diffuseColor.rgb*=mix(.2,1.,step(.5,fract((u.x+u.y)*.85)));
if(vM.z<.5){diffuseColor.rgb*=(.78+.44*n1.r)*(1.+(tone-.5)*.34);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.38,.34),grime);diffuseColor.rgb*=1.-seam*.62;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.185,.17)*(.6+.8*n2.r),chip*.85);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+.01,bolt*.5);}
wR=(n2.g-.5)*.46+grime*.5+seam*.3-chip*.12;wM=chip*.75-grime*.4;wH-=chip*.002;wH*=near;}`;
const BUMP = `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 g=sign(dt)*(clamp(dFdx(wH),-.03,.03)*r1+clamp(dFdy(wH),-.03,.03)*r2);normal=normalize(abs(dt)*normal-g);}`;
// m: a MeshStandardMaterial. lamp: the colour of the lit parts. wear: 0 as new, 1 decades of work. deep: how much of the roughness and the metal comes from the shape
export function worked(m, lamp = [1.4, 1.2, .9], wear = .4, deep = .6) {
  const u = { uLamp: { value: new THREE.Color(...lamp) }, uN: { value: volume() }, uWear: { value: wear } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VBODY}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(mix(roughness,vM.x,${deep.toFixed(2)})+wR,.12,1.);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=clamp(mix(metalness,vM.y,${deep.toFixed(2)})+wM,0.,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vM.z>.5?uLamp*(.2+.4*vColor.rgb):vec3(0.);'); };
  m.customProgramCacheKey = () => `port-${deep}`; return m;
}
