// The surface of everything that a port makes itself: containers, masts, arms, cranes, hoses, hangars. Worked metal and paint: plates with seams and bolts, chips down to the metal, rub marks, pressed sides on containers.
// It is one part of the shader and no new mesh, so it adds no draw call: three looks into the noise volume for each pixel. Sizes are in metres also when an instance is stretched. Seams and bolts fade out when they get smaller than a pixel
// mat.w (see M in kit.js): 0 paint, 1 and 2 plates, 5 warning stripes, 6 pressed sheet (a container), 8 a laboratory behind glass (LAB)
// LAB is one flat face. The shader follows the line of sight into a corridor 2.6 m deep: racks with cases, screens and pipes at the back, benches with instruments in the middle, pipes and lamps above, a grating below. No texture and no mesh. Color of the face: [phase of the floors, light, seed]; a floor is 3.1 m high
import { THREE } from './stage.js';
import { volume, NOISE } from './show-sky-kit.js';
export const SHEET = [.52, .3, 0, 6], LAB = [.16, 0, 0, 8];
const VERT = `attribute vec4 mat;varying vec4 vM;varying vec3 vQ,vN0,vE;varying float vS;`, VBODY = `vM=mat;vN0=normal;vS=0.;vec3 wsc=vec3(1.);
#ifdef USE_INSTANCING
wsc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
#endif
#ifdef USE_INSTANCING_COLOR
vS=fract(dot(instanceColor,vec3(17.1,43.7,91.3)))*5.;
#endif
vQ=position*wsc;{vec4 q=vec4(position,1.);mat3 R=mat3(modelViewMatrix);
#ifdef USE_INSTANCING
q=instanceMatrix*q;R=R*mat3(instanceMatrix[0].xyz/wsc.x,instanceMatrix[1].xyz/wsc.y,instanceMatrix[2].xyz/wsc.z);
#endif
vE=(modelViewMatrix*q).xyz*R;}`; // vE: from the eye to the point, in the axes of the shape
const HEAD = `uniform vec3 uLamp;uniform float uWear,uGlow;varying vec4 vM;varying vec3 vQ,vN0,vE;varying float vS;${NOISE}
float wR,wM,wH;
float hq(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float rod(float x){x=fract(x)*2.-1.;return sqrt(max(0.,1.-x*x*1.15));}
vec3 lab(vec3 n,vec3 tone,float px){
 vec3 U=cross(n,vec3(1.,0.,0.));if(n.z<-.7)U=-U;U=normalize(U);vec3 d=normalize(vE);float H=3.1,b=dot(vQ,U)/H+tone.r,id=floor(b)+floor(tone.b*97.),x=vQ.x,y=fract(b)*H,dx=d.x,du=dot(d,U),dn=max(.02,-dot(d,n)),tb=2.6/dn,tf=du>0.?(H-y)/du:-y/min(du,-1e-4),fine=1.-smoothstep(.03,.16,px);
 vec3 c;float t=min(tb,tf),X=x+dx*t,Y=y+du*t,Z=dn*t,lamp=.30+.70*smoothstep(.2,H,Y);
 if(tf<tb){if(du>0.){float l=step(.25,fract(X/1.55))*step(.55,Z)*step(Z,1.05);c=mix(vec3(.13,.14,.15),vec3(1.9,1.75,1.45),l);lamp=1.;}else{vec2 g=fract(vec2(X/.12,Z/.045));c=mix(vec3(.10),vec3(.05)+.17*step(.25,g.x)*step(.4,g.y),fine);c+=.12*(1.-smoothstep(0.,.5,abs(Z-.8)));lamp=1.;}}
 else{float s=floor(X/1.2),u=fract(X/1.2)*1.2,k=hq(vec2(s,id));
  if(k<.2){float w=u/.2,q=hq(vec2(floor(w),s));c=mix(vec3(.30),mix(vec3(.45,.46,.47),q<.25?vec3(.07,.10,.26):q<.38?vec3(.30,.18,.08):vec3(.32,.33,.34),1.)*(.25+.9*rod(w)),fine);c*=1.-.5*step(.93,fract(Y/.7));}
  else if(k<.42){vec2 q=abs(vec2(u-.6,Y-1.55))-vec2(.46,.38);float in_=step(max(q.x,q.y),0.),g=.35+.65*step(.45,hq(floor(vec2(X*9.,Y*22.))));c=mix(vec3(.17,.18,.20),mix(vec3(.05,.16,.24),vec3(.25,.75,.95)*g,fine*.8)*(k<.31?vec3(1.):vec3(1.1,.9,.5)),in_);c*=in_>0.?1.:.6+.4*step(.1,fract(Y/.52));lamp=max(lamp,in_);}
  else if(k<.60){float w=fract(u/.6),l=step(.03,w)*step(w,.97)*step(.03,fract(Y/1.3));c=mix(vec3(.05),k<.52?vec3(.33,.35,.37):vec3(.10,.14,.27),l)*(.8+.3*w);c*=1.-.6*step(.55,fract(Y/.05))*step(.2,w)*step(w,.8)*step(.2,fract(Y/1.3))*step(fract(Y/1.3),.42)*fine;c+=vec3(.2,.9,.5)*step(length(vec2((w-.85)*.6,fract(Y/1.3)*1.3-1.1)),.018)*fine;}
  else{float cw=k<.72?.24:k<.86?.4:.6,r=floor(Y/.43),v=fract(Y/.43)*.43,m=floor(u/cw),q=hq(vec2(m+s*7.,r+id*13.)),h=.16+.2*q,w=fract(u/cw);vec3 a=q<.3?vec3(.36,.37,.37):q<.46?vec3(.06,.09,.22):q<.68?vec3(.13,.14,.155):q<.76?vec3(.30,.19,.07):vec3(.20,.235,.24);
   float box=step(.06,w)*step(w,.94)*step(v,h)*step(.14,q);c=mix(vec3(.035),a*(.75+.35*w),box);c=mix(c,a*1.5,box*step(.35,w)*step(w,.65)*step(h*.45,v)*step(v,h*.7)*.5);c=mix(c,vec3(.30,.31,.32),max(step(.405,v),step(1.14,u)));c=mix(vec3(.16,.17,.19),c,fine);}}
 float tm=1.25/dn;if(tm<t){float X1=x+dx*tm,Y1=y+du*tm,s=floor(X1/2.3),u=fract(X1/2.3)*2.3;if(hq(vec2(s,id+5.))<.62&&u<2.05){if(Y1<.92){float e=step(.86,Y1),g=step(.03,fract(u/.51)*.51)*step(.03,fract(Y1/.28)*.28);c=mix(vec3(.17,.19,.25)*(.55+.45*g),vec3(.62,.63,.62),e);lamp=.35+.5*Y1;}else{float m=floor(u/.3),q=hq(vec2(m+s*11.,id+3.)),h=.92+.12+.42*q,w=fract(u/.3);if(q>.35&&Y1<h&&w>.08&&w<.92){float g=step(.2,w)*step(w,.8)*step(h-.2,Y1)*step(Y1,h-.05);c=mix(vec3(.34,.35,.36)*(.6+.5*w),q>.75?vec3(.2,.8,.65):vec3(.09,.10,.12),g*fine);lamp=.8;}}}}
 float tp=.45/dn;if(tp<t){float Y2=y+du*tp;if(Y2>2.62&&Y2<2.98){float w=(Y2-2.62)/.12,q=floor(w);c=(q<1.?vec3(.40,.41,.42):q<2.?vec3(.08,.12,.30):vec3(.28,.19,.10))*(.2+.8*rod(w))*(1.-.45*step(.95,fract((x+dx*tp)/1.4)));lamp=.8;}}
 float wall=min(y,H-y);c*=lamp*mix(vec3(1.),vec3(1.12,1.,.82),.6);return mix(vec3(.02),c,smoothstep(.0,.05+px,wall))*(.7+.6*tone.g);}`;
const PAINT = `{vec3 a=abs(vN0);bool end=a.x>a.y&&a.x>a.z;vec2 u=a.y>a.x&&a.y>a.z?vQ.xz:(a.z>a.x?vQ.xy:vQ.zy);float px=max(length(fwidth(u)),1e-4),near=clamp(.09/px,0.,1.);vec3 q=vQ+vS;
vec4 n1=T(q*.09+.3),n2=T(q*.83);float big=n1.r*.6+n2.g*.4,rub=T(vec3(q.x*.05,q.y*1.3,q.z*1.3)).g,seam=0.,bolt=0.,tone=.5,press=0.;wH=0.;
if(vM.w>.5&&vM.w<2.5){// two sizes of plates, rows of different length, and calm areas without a seam: else it looks like a brick wall
float z=fract(sin(dot(floor(u/7.3+vS),vec2(41.3,17.9)))*719.3),s=z<.45?3.7:1.7;vec2 g=u/s;float row=floor(g.y),as=.24+.75*fract(sin(row*37.1+s)*91.7);g.x=g.x*as+fract(sin(row*71.3+3.)*43.7)*5.;vec2 f=fract(g),e=min(f,1.-f)*s*vec2(1./as,1.);tone=fract(sin(dot(floor(g),vec2(12.9,78.2)))*437.5);if(z>.8){tone=.5;e=vec2(9.);}float w=.011,d=min(e.x,e.y),l=(e.x<e.y?u.y:u.x);seam=smoothstep(w+px,w*.5,d)*min(1.,w*4./px+.12);bolt=smoothstep(.026+px,.016,length(vec2(d-.085,(fract(l/.31)-.5)*.31)))*clamp(.03/px,0.,1.);wH=-seam*.014+bolt*.012;}
if(vM.w>5.5){float w=clamp(.12/px,0.,1.);if(!end){float t=abs(fract(vQ.x/.42)-.5)*2.;press=smoothstep(.28,.62,t);wH=press*.045;tone=mix(.5,press*.7+.1,w);}else{float t=min(abs(abs(vQ.z)-.22),abs(abs(vQ.z)-.62)),b=smoothstep(.035+px,.02,t),m=smoothstep(.03+px,.01,abs(vQ.z));wH=b*.05-m*.03;seam=m*.8;tone=.5+b*.5;}}
float worn=big*.72+n2.r*.28+seam*.03,lim=.80-.20*uWear,chip=smoothstep(lim,lim+.03+px*.2,worn),grime=(smoothstep(.46,.74,rub)*.30+smoothstep(.5,.75,n1.b)*.14)*(.25+uWear*.9);
if(vM.w>4.5&&vM.w<5.5)diffuseColor.rgb*=mix(.2,1.,step(.5,fract((u.x+u.y)*.85)));
if(vM.z<.5){diffuseColor.rgb*=(.78+.44*n1.r)*(1.+(tone-.5)*.34);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.38,.34),grime);diffuseColor.rgb*=1.-seam*.62;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.185,.17)*(.6+.8*n2.r),chip*.85);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+.01,bolt*.5);}
if(vM.w>7.5)diffuseColor.rgb=vec3(.012);
wR=(n2.g-.5)*.46+grime*.5+seam*.3-chip*.12;wM=chip*.75-grime*.4;wH-=chip*.002;wH*=near;}`;
const BUMP = `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 g=sign(dt)*(clamp(dFdx(wH),-.03,.03)*r1+clamp(dFdy(wH),-.03,.03)*r2);normal=normalize(abs(dt)*normal-g);}`;
// m: a MeshStandardMaterial. lamp: the colour of the lit parts. wear: 0 as new, 1 decades of work. deep: how much of the roughness and the metal comes from the shape
export function worked(m, lamp = [1.4, 1.2, .9], wear = .4, deep = .6) {
  const u = { uLamp: { value: new THREE.Color(...lamp) }, uN: { value: volume() }, uWear: { value: wear }, uGlow: { value: 1.15 } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VBODY}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(mix(roughness,vM.x,${deep.toFixed(2)})+wR,.12,1.);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=clamp(mix(metalness,vM.y,${deep.toFixed(2)})+wM,0.,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vM.z>.5?uLamp*(.2+.4*vColor.rgb):vec3(0.);if(vM.z>.2&&vM.z<.6)totalEmissiveRadiance+=diffuseColor.rgb*vM.z*2.2;if(vM.w>7.5)totalEmissiveRadiance+=lab(normalize(vN0),vColor.rgb,length(fwidth(vQ)))*uGlow;'); };
  m.customProgramCacheKey = () => `port-${deep}`; return m;
}
// glass that people have cleaned many times: clear in the middle, dust in the corners and streaks from a cloth. One face, 1 x 1, no texture
export function glass() {
  const m = new THREE.MeshStandardMaterial({ color: '#9fb4c4', roughness: .08, metalness: 0, envMapIntensity: 2.2, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;varying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xy;vR=fract(instanceMatrix[3].x*3.17+instanceMatrix[3].y*1.31);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;varying float vR;float gh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec2 gp=vG*vec2(1.,1.3)+vR*17.;float ge=max(abs(vG.x),abs(vG.y))*2.,gs=gn(vec2(gp.x*3.+sin(gp.y*5.)*.6,gp.y*26.)),gd=smoothstep(.55,1.05,ge+gn(gp*6.)*.35-.1)*.5+smoothstep(.62,.9,gs)*.16+smoothstep(.72,.9,gn(gp*9.))*.10;diffuseColor.rgb=mix(diffuseColor.rgb*.2,vec3(.42,.39,.34),gd);diffuseColor.a=.10+gd*.55;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.7,gd);'); }; return m; }
