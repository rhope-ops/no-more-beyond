// Beams. In a vacuum you do not see a beam: you see dust and gas in it, and what it does at both ends. So a beam is a thin core that comes and goes with the dust, bright near the gun and near the target.
// A wide beam (plasma, particles, heat) is matter: threads run along it. streaks(fx) gives this to every line of show-weapons-kit.js, rod(m) to the rods of show-damage-kit.js
import { THREE, NOISE, OVER, SAFE, volume } from './fx-core.js';

// y: -1 to 1 across. x: metres from the gun. L: length, w: half width in metres, px: half width in pixels. p: place in the world
const BEAM = `uniform float uW;vec3 hold(vec3 c,float m){return c*m/(m+max(c.r,max(c.g,c.b)));}
vec3 beam(vec3 c,float y,float x,float L,float w,float px,vec3 p){float y2=y*y,edge=sq(1.-min(1.,abs(y)));
 float d1=T(p*.0031+vec3(uW*.004)).r,d2=T(p*.023-vec3(0.,uW*.01,0.)).g,gr=T(p*.21).b,dust=.24+1.5*pow(max(0.,d1*1.25-.12),3.)*(.35+1.3*d2)+smoothstep(.80,.97,gr)*.9*exp(-px*.02);
 float e=min(L*.05+w*12.,90.),ends=.9*exp(-x/e)+1.3*exp(-(L-x)/(e*.6));
 float fat=smoothstep(.8,3.,w)*smoothstep(5.,14.,px),core=exp(-y2*mix(16.,30.,smoothstep(3.,12.,px)))*1.5+edge*.10/(1.+y2*18.);
 vec3 thin=c*core*min(1.5,dust+ends);if(fat<.01)return hold(thin,9.);
 vec3 q=vec3(x/(w*26.)-uW*2.6,y*.23,x/(w*90.)-uW*.7);float t1=T(q).a,t2=T(q*vec3(2.6,2.9,1.)+.37).a,wob=(t1-.6)*.5,th=smoothstep(.60,.92,t1*.5+t2*.55),yy=y+wob*.55;
 float body=exp(-yy*yy*7.)*(.16+1.5*th*th)+exp(-yy*yy*90.)*1.2;vec3 hot=mix(c,vec3(dot(c,vec3(.5))),.30*exp(-yy*yy*90.));return mix(hold(thin,9.),hold(hot*(body*edge*.8+.03*edge)*(.5+.35*min(2.,ends)),1.7),fat);}`;
const VERT = `attribute vec3 iA,iB,iW;attribute vec4 iC;uniform float uH;varying vec2 vU;varying vec4 vC;varying float vT;varying vec3 vP;varying vec4 vL;void main(){vec4 a=viewMatrix*vec4(iA,1.),b=viewMatrix*vec4(iB,1.);float n=-.6,k0=0.,k1=1.;if(a.z>n&&b.z>n){gl_Position=vec4(2.,2.,2.,1.);return;}if(a.z>n){float k=(n-b.z)/(a.z-b.z);k0=1.-k;a=mix(b,a,k);}if(b.z>n){float k=(n-a.z)/(b.z-a.z);k1=k0+(1.-k0)*k;b=mix(a,b,k);}
 vec4 p=mix(a,b,position.x);vec3 d=b.xyz-a.xyz;float l=length(d),L=length(iB-iA);d=l>1e-5?d/l:vec3(1.,0.,0.);vec3 s=cross(d,normalize(p.xyz));float sl=length(s);s=sl>1e-4?s/sl:vec3(0.,1.,0.);float w=mix(iW.x,iW.y,position.x),m=1.1*-p.z*2./(uH*projectionMatrix[1][1]);
 // a beam gets a wider quad: its core is thin and its light is soft
 float beam=step(iW.z,.5)*step(max(iW.x,iW.y)*24.,L),wide=mix(1.,2.4,beam),q=max(w*wide,m*mix(1.,2.2,beam));p.xyz+=s*position.y*q+d*(position.x*2.-1.)*min(q,w+m)*(1.-iW.z*.5)*(1.-beam);vU=vec2(position.x,position.y);vC=iC*min(1.,w/m*.85+.15);vT=iW.z;float x=mix(k0,k1,position.x);vP=mix(iA,iB,x);vL=vec4(x*L,L,w*beam,q/m);gl_Position=projectionMatrix*p;}`;
const FRAG = `varying vec2 vU;varying vec4 vC;varying float vT;varying vec3 vP;varying vec4 vL;${NOISE}${BEAM}void main(){float y2=vU.y*vU.y;if(vL.z>0.&&vC.a>.01){/* a line that takes light away: a black core with a torn rim */float x=vL.x,w=vL.z,t1=T(vec3(x/(w*22.)-uW*1.7,vU.y*.3,uW*.05)).a,t2=T(vec3(x/(w*7.)-uW*2.9,vU.y*.7,.4)).a,y=abs(vU.y+(t1-.6)*.30)*2.4+(t2-.6)*.5,k=smoothstep(1.12,.80,y),rim=exp(-sq((y-1.05)*5.))*(.25+2.2*smoothstep(.6,.9,t2));float on=min(1.,vC.a);vec3 c=vec3(.42,.20,.95)*rim*on*.55+vC.rgb*k;gl_FragColor=vec4(c,on*k);}
 else if(vL.z>0.){vec3 c=beam(vC.rgb,vU.y,vL.x,vL.y,vL.z,vL.w,vP);gl_FragColor=vec4(c,0.);}
 else{float a=exp(-y2*3.6)-.027;if(vT>.5)a=exp(-y2*7.)*(vU.x*vU.x*.55+.45*pow(max(0.,vU.x),9.))+exp(-y2*2.4)*.12*vU.x*vU.x*(1.-min(1.,abs(vU.y)));a=max(0.,a);gl_FragColor=vec4(vC.rgb*a,min(1.,vC.a*a));}${SAFE}}`;
export function streaks(fx, clock) { const m = new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: { uH: fx.sm.uniforms.uH, uN: { value: volume() }, uW: clock }, vertexShader: VERT, fragmentShader: FRAG }); fx.s.material = m; return m; }

// a rod: a cylinder between two points. m.show(a, b, r, k) stays
export function rod(m, clock) {
  if (m.beam) return; const c = m.material.color, z = new THREE.Vector2(), u = { uN: { value: volume() }, uW: clock, uC: { value: new THREE.Vector3(c.r, c.g, c.b) }, uK: { value: 1 }, uH: { value: 900 } };
  m.material = m.beam = new THREE.ShaderMaterial({ ...OVER, uniforms: u, vertexShader: 'varying vec3 vN,vV,vP;varying vec4 vL;uniform float uH;void main(){float r=length(modelMatrix[0].xyz),L=length(modelMatrix[1].xyz);vec4 c=modelMatrix*vec4(0.,position.y,0.,1.);float px=max(.1,-(viewMatrix*c).z)*2./(uH*projectionMatrix[1][1]),q=max(r*2.4,px*2.2);vec4 w=modelMatrix*vec4(position.x*q/r,position.y,position.z*q/r,1.);vP=c.xyz;vN=mat3(modelMatrix)*vec3(normal.x,0.,normal.z)/r;vec3 ax=modelMatrix[1].xyz/L;vV=cameraPosition-w.xyz;vV-=ax*dot(vV,ax);vL=vec4((position.y+.5)*L,L,r,q/px);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vN,vV,vP;varying vec4 vL;uniform vec3 uC;uniform float uK;${NOISE}${BEAM}void main(){float f=abs(dot(normalize(vN),normalize(vV))),y=sqrt(max(0.,1.-f*f));gl_FragColor=vec4(beam(uC,y,vL.x,vL.y,vL.z,vL.w,vP)*uK,0.);${SAFE}}` });
  const show = m.show; m.show = (a, b, r, k = 1) => { show(a, b, r, k); u.uK.value = k; }; m.onBeforeRender = (r) => { const t = r.getRenderTarget(); u.uH.value = t ? t.height : r.getDrawingBufferSize(z).y; }; }
