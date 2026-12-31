// Three ships of the Demiurges, one picture each (order of the Administrator, 2026-12-23): the body plans of the Xenoforms (fleet-xft.js), but calm, old and whole.
// knot: Twin Rail has 256 plates that are turned one by one; here it is one unbroken band. bud: Lance and Missiles is a skin that something left; here it is closed. iris: Heavy Missile Pits closes; here it rests.
// No text says which came first. Not on the page until the Administrator has chosen. Unit in the shaders: about half of the length of the ship.
import { THREE, V, orbit } from './show-sky-kit.js';
import { DARK, film, set } from './show-sky-gate-kit.js';
import { field } from './demi-field.js';
import { globe } from './home-demis.js';

// what all three share: how a ray meets the ship, its skin and its light. A ship gives: float shape(vec3 p, float px) and vec4 skin(vec3 p, float px): x tone 0..1, y how deep in an opening, z how worn
const BODY = (world, shape, o = {}) => `uniform vec3 uC;uniform float uR;uniform mat3 uF;${globe(world.off, world.cloud, world.pole)}
const vec3 PC=vec3(${world.at});const float PR=${world.r};
float lens2(vec2 q,float a,float b){float R=(a*a+b*b)/(2.*b);return length(vec2(q.x,abs(q.y)+R-b))-R;}float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// rows of openings like lenses, the mark of the makers. u: place on the skin, P: height of a row, Q: width
float slots(vec2 u,float P,float Q,float den,float px,out float id){float i=floor(u.y/P),x=u.x/Q+fract(i*.5),c=floor(x);id=h1(vec3(c,i,P*91.));vec2 z=vec2((fract(u.y/P)-.5)*P,(fract(x)-.5)*Q);return smoothstep(.55,.15,px/Q)*step(1.-den,id)*smoothstep(px*.7,-px*.7-Q*.03,lens2(z,P*.36,Q*.26));}
${shape}
vec3 nor(vec3 p,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*shape(p+k.xyy*e,e)+k.yyx*shape(p+k.yyx*e,e)+k.yxy*shape(p+k.yxy*e,e)+k.xxx*shape(p+k.xxx*e,e));}
float sha(vec3 p,vec3 L){float s=1.,t=.007;for(int i=0;i<90;i++){float h=shape(p+L*t,.003);s=min(s,22.*(h+.0006)/t);if(s<.01)break;t+=clamp(h*${o.step || '.6'},.0022,.08);if(t>${o.far || '2.4'})break;}return clamp(s,0.,1.);}
vec3 world(vec3 ro,vec3 rd,vec3 L,float PX,out float a){vec3 o=(ro-PC)/PR;float b=-dot(o,rd),cc=dot(o,o)-1.,h=b*b-cc,im=sqrt(max(cc+1.-b*b,0.));a=0.;if(h>0.&&b>0.){float t=b-sqrt(h),sea;vec3 p=o+rd*t;a=1.;return .62*globe(p,p,normalize(p),rd,L,t*PX,1.,vec3(.002,.003,.005),0.,sea);}if(b>0.){float k;vec3 l=limb(im-1.,normalize(o+rd*b),L,1.,k);a=min(k,1.)*.6;return l;}return vec3(0.);}
// what the skin mirrors, soft: the sun, the world and the dark
vec3 mirror(vec3 d,vec3 L,float rough){vec3 w=normalize(PC);float c=dot(d,w),e=sqrt(max(1.-sq(PR/length(PC)),0.));float g=smoothstep(e-.10-rough*.4,e+.10+rough*.3,c);return vec3(.006,.007,.010)+g*mix(vec3(.10,.16,.27),vec3(.34,.38,.42),smoothstep(.40,.60,T(d*1.3).r))*smoothstep(-.3,.5,dot(L,-w)+.35+.6*dot(d,L))+SUN*pow(max(dot(d,L),0.),mix(900.,26.,rough))*mix(3.,.24,rough);}
vec4 hero(vec3 o,vec3 d,inout float D){vec3 ro=uF*(o-uC)/uR,rd=uF*d,L=uF*uSun,c;float a,PX=length(fwidth(d)),t=max(length(ro)-${o.bound || '1.7'},0.),h;bool hit=false;for(int i=0;i<420;i++){vec3 p=ro+rd*t;h=shape(p,t*PX);if(h<t*PX*.4){hit=true;break;}t+=max(h*${o.step || '.6'},t*PX*.4);if(t>length(ro)+${o.bound || '1.7'})break;}
 if(!hit){c=world(ro,rd,L,PX,a);return vec4(c,a);}D=t*uR;vec3 p=ro+rd*t;float px=t*PX;vec3 n=nor(p,max(px*1.15,.0003));vec4 s=skin(p,px);float nv=max(dot(n,-rd),0.),S=max(dot(n,L),0.);if(S>0.)S*=sha(p+n*.0042,L);float ao=clamp(shape(p+n*.02,.01)/.016,0.,1.)*.5+clamp(shape(p+n*.10,.01)/.08,0.,1.)*.5;
 // a dark pearl, as the plates of the Xenoforms, with a pale bloom of age: on the edges, on what stands out, and a little more on each second part
 float st=T(p*1.1+.3).r*.6+T(p*4.7).g*.4,g1=T(p*31.).r-.5,ed=clamp(s.z,0.,1.),old=clamp(.20+.24*s.x+.46*ed*ed+(st-.5)*.22+g1*.12,0.,1.);old=smoothstep(.18,.92,old);vec3 film=.5+.5*cos(6.2832*(nv*1.25+st*.35+vec3(.64,.36,.12)));vec3 pearl=mix(vec3(.078,.060,.100),vec3(.040,.085,.090),${(o.teal ?? 1).toFixed(2)}*smoothstep(.30,.70,.62*fract(s.x*7.31)+.38*smoothstep(.30,.70,T(p*.55+.3).r)))+film*.026;pearl=mix(vec3(dot(pearl,vec3(.34))),pearl,1.-.25*S);vec3 al=mix(pearl,vec3(.190,.168,.186),old*.86);al*=${(o.tone ?? 1).toFixed(2)};al*=1.-.85*s.y;al*=.95+.10*T(p*113.).r;float sh=1.-old;
 float ro2=mix(.66,.24,sh)+.18*g1,F=.045+.6*pow(1.-nv,5.);vec3 w=normalize(PC-p);vec3 fill=vec3(.10,.17,.29)*sq(max(dot(n,w)*.6+.55,0.))*2.1*${(o.fill ?? 1).toFixed(2)}*(.25+.75*smoothstep(-.4,.5,dot(L,-w)+.4))+vec3(.055,.070,.105)*max(dot(n,uF*vec3(.62,-.75,.25)),0.)*${(1 - (o.fill ?? 1)).toFixed(2)};
 c=al*(SUN*S+fill*ao+vec3(.013,.014,.019)*ao)+mirror(reflect(rd,n),L,clamp(ro2,.08,1.))*${(o.fill ?? 1) < 1 ? '.55' : '1.'}*(F+.085*sh)*mix(vec3(1.),film*1.8,.62*sh+.10)*(.25+.75*ao)*(1.-s.y)*mix(1.,.22,smoothstep(.04,.0,S));
 return vec4(c,1.);}`;
// a (2,3) knot round the x axis, as in Twin Rail, with a needle through it that it never touches
const KNOT = `const float NP=104.,TU=6.2831853,KR=.60,KA=.205,KX=.56;
vec3 C0(float s){float a=3.*s,r=KR+KA*cos(a);return vec3(KX*sin(a),r*cos(2.*s),r*sin(2.*s));}
vec3 C1(float s){float a=3.*s,r=KR+KA*cos(a),e=-3.*KA*sin(a),c=cos(2.*s),n=sin(2.*s);return vec3(3.*KX*cos(a),e*c-2.*r*n,e*n+2.*r*c);}
// the band is a row of solid plates on one closed curve. Each plate has one angle, the next one a little more: 3 half turns in all. Under them runs one dark band without a break.
// id: which plate (-1: the band), q: place on the plate (across, thick, along)
float plates(vec3 p,out float id,out vec3 q){float f=atan(p.z,p.y),d=1e9;id=-1.;q=vec3(0.);for(int k=0;k<2;k++){float s=(f+TU*float(k))*.5;for(int i=0;i<4;i++){vec3 e=C0(s)-p,c=C1(s);s-=clamp(dot(e,c)/dot(c,c),-.25,.25);}vec3 o=C0(s),c=C1(s);float sp=length(c);vec3 T1=c/sp,e=p-o;if(dot(e,e)>.09){d=min(d,length(e)-.21);continue;}
 vec3 R=vec3(0.,cos(2.*s),sin(2.*s))*KR;vec3 N0=o-R;N0=normalize(N0-T1*dot(N0,T1));vec3 B0=cross(T1,N0);float y=s*NP/TU,pit=sp*TU/NP;
 {float w=s*1.5,cw=cos(w),nw=sin(w);vec2 z=vec2(dot(e,B0),dot(e,N0));z=mat2(cw,nw,-nw,cw)*z;float l=lens2(z,.128,.016)-.002;if(l<d){d=l;id=-1.;q=vec3(z,0.);}}
 for(int m=-1;m<=1;m++){float i=floor(y)+float(m),h=h1(vec3(mod(i,NP),2.,5.)),w=(i+.5)/NP*TU*1.5+.030*(h-.5),cw=cos(w),nw=sin(w),al=(y-i-.5)*pit;vec2 z=vec2(dot(e,B0),dot(e,N0));z=mat2(cw,nw,-nw,cw)*z;
  // it is thicker at its front edge and lies with its back under the next one
  float g=al/pit+.5,th=.030+.0085*clamp(g,-.2,1.2),l=lens2(z,.166+.010*h,th)-.003,b=max(l,abs(al)-pit*.545);b=length(max(vec2(l,abs(al)-pit*.545)+.0022,0.))-.0022+min(max(l,abs(al)-pit*.545)+.0022,0.);if(b<d){d=b;id=mod(i,NP);q=vec3(z,al/pit);}}}return d;}
float needle(vec3 p){float x=p.x,r=.074*pow(max(1.-sq(x/1.52),0.),.8)+.012*exp(-sq((x+.1)/.35));return max(length(p.yz)-r,abs(x)-1.515);}
// two fine lines along the edges of all plates. No openings: they look like windows of a crew
float shape(vec3 p,float px){float id;vec3 q;float d=plates(p,id,q);if(d<.02&&id>=0.){float v=smoothstep(.0030,.0008,px);d+=v*.0013*smoothstep(.0028,.0010,abs(abs(q.x)-.136));d-=v*.0011*smoothstep(.020,.012,abs(q.z-.30));}
 float e=needle(p);if(e<.03){float a=atan(p.z,p.y),i2,sx=p.x*17.+.9*sin(p.x*7.)+.5*sin(p.x*17.),f=fract(sx);e-=.0050*(1.-f)*smoothstep(.0,.12,f)*smoothstep(1.51,1.2,abs(p.x))+.0022*abs(sin(a*4.+floor(sx)*.19));}return min(d*.62,e*.7);}
vec4 skin(vec3 p,float px){float id;vec3 q;float d=plates(p,id,q);if(d<needle(p)){if(id<0.)return vec4(.0,.45,0.,0.);return vec4(h1(vec3(id,4.,1.)),0.,smoothstep(.10,.165,abs(q.x))*.75+.35*smoothstep(.36,.50,q.z),0.);}float sx=p.x*17.+.9*sin(p.x*7.)+.5*sin(p.x*17.);return vec4(h1(vec3(floor(sx),1.,1.)),0.,.2+.5*smoothstep(.2,.0,fract(sx)),0.);}`;
// a closed bud of long leaves in rows, as in Lance and Missiles, but each one lies on the next and none is missing
const BUD = `float RB(float x){float u=clamp((x+1.42)/2.84,0.,1.);return .43*pow(sin(3.14159*pow(u,.80)),.86)*(1.-.18*u)+.004;}
const float RW=.158,NL=13.;
float leaves(vec3 p,float px,out vec4 S){float r=length(p.yz),a=atan(p.z,p.y),d=r-RB(p.x)+.004,R0=RB(p.x);S=vec4(.3,0.,1.,0.);if(d>.09)return d-.05;float j0=floor(p.x/RW);for(int m=-3;m<=0;m++){float j=j0+float(m),x0=j*RW;float w=6.2831853/NL,o=(fract(j*.5)+j*.090)*w,k=floor((a-o)/w+.5);for(int e=-1;e<=1;e++){float b=(k+float(e))*w+o,da=a-b;da-=6.2831853*floor(da/6.2831853+.5);float id=h1(vec3(mod(k+float(e),NL),j,3.)),l=RW*3.7;float xc=p.x-x0-l*.46,yy=da*max(R0,.05),u=xc/l+.5;float L2=lens2(vec2(xc,yy),l*.5,w*RB(x0+l*.4)*.80+.012),z=r-(R0*(1.-.0)+.004+(.040+.018*(id-.5))*u*smoothstep(.0,.12,R0)-.9*yy*yy/max(R0,.08)*.12);
 float th=.0028+.005*smoothstep(0.,-.05,L2);if(L2<.004&&abs(z)<.03){float hw=max(w*R0*.8,.02),v=yy/hw,s=v*3.5;th+=.0016*smoothstep(.0040,.0010,px)*smoothstep(.07,.02,abs(fract(s+.5)-.5))*step(.38,h1(vec3(floor(s+.5),floor(xc*9.+id*7.),id)))*smoothstep(-.004,-.014,L2);th+=(.0002+.0013*sq(fract(id*5.)))*smoothstep(-.0055,-.0035,L2);}
 float q=max(L2,abs(z)-th);if(q<d){d=q;float mm=0.;S=vec4(id,mm,smoothstep(-.045,0.,L2)*(.15+.85*smoothstep(.40,.58,T(vec3(p.x*2.2,a*1.3,id)).r))*(.10+.55*fract(id*9.)),0.);}}}
 return d;}
float shape(vec3 p,float px){vec4 S;float d=leaves(p,px,S);float r=length(p.yz),a=atan(p.z,p.y),c=1e9;d=max(d+.0035*S.y,max(-1.335-p.x,p.x-1.435));d=max(d,min(.088-r,1.)*step(p.x,-.9)-1.*step(-.9,p.x));
 // the throat: lapped segments round the mouth, and rings that go down into the dark
 if(p.x<-.8){for(int l=0;l<2;l++){float y=a*(13.+float(l)*3.)/3.14159265,f=fract(y),g=1.-f*smoothstep(1.,.90,f);c=min(c,lens2(vec2(p.x+1.335-.030*float(l)-.008*h1(vec3(floor(y),float(l),1.)),r-.112-.014*float(l)-.25*(p.x+1.335)),.050,.012+.007*g)-.002);}for(int i=0;i<7;i++){float x=-1.31+.055*float(i);c=min(c,max(length(vec2(p.x-x,r-.094))-.0085-.0025*abs(sin(a*(22.+float(i)))),-1.));}c=min(c,max(length(vec2(r-.094,0.))-.003,abs(p.x+1.11)-.22));}return min(d,c);}
vec4 skin(vec3 p,float px){vec4 S;float d=leaves(p,px,S),r=length(p.yz);if(p.x<-1.0&&(r<.099||p.x<-1.30&&d>.002))return vec4(.5,clamp((p.x+1.33)*5.,0.,.95)*step(r,.105),.45,0.);return S;}`;
// an iris of 34 blades round an eye, as in Heavy Missile Pits, but at rest. In the eye hangs a drop of the other sky
const IRIS = `const float NB=24.,EY=.56;
float dome(float r){return .34*sq(max(1.-r,0.))-.10*r*r;}
float k7a(float i,float l){return h1(vec3(i,1.+l,7.));}float ring1(vec3 p,float px,float lay,out vec4 S){float r=length(p.yz),a=atan(p.z,p.y),w=6.2831853/NB,sp=1.35*log(max(r,.05)),d=1e9;S=vec4(.4,0.,0.,0.);if(r>1.12)return length(vec2(r-1.06,p.x))-.05;float k=floor((a-sp)/w+.5);for(int s=-1;s<=1;s++){float i=k+float(s),da=a-sp-i*w;da-=6.2831853*floor(da/6.2831853+.5);i=mod(i,NB);float v=da/w,yy=da*r*.62,hw=w*r*.62*.86;float tip=EY+.055*h1(vec3(i,2.+lay,2.)),rm=1.42;float L2=lens2(vec2(r-(tip+rm)*.5,yy),(rm-tip)*.5+.02,hw*(.5+.6*smoothstep(tip,.8,r))+.012);L2=max(L2,r-1.020);float z=p.x-dome(r)-.082*v*(.35+.65*r)+.022*v*v*r;float th=.0055+.007*smoothstep(0.,-.05,L2);if(L2<.004&&abs(z)<.03){float q=yy/max(hw,.01)*3.,b=r*17.+h1(vec3(i,lay,8.))*2.,fb=fract(b);th+=.0014*fb*smoothstep(1.,.80,fb)*smoothstep(.012,.003,px)*step(.55,fract(k7a(i,lay)*7.+floor(b)*.41))-.0011*smoothstep(.0030,.0008,px)*smoothstep(.05,.02,abs(fract(yy/max(hw,.01)*9.)-.5))*step(.5,h1(vec3(floor(b),i,lay+4.)));th+=.0018*smoothstep(.0040,.0010,px)*smoothstep(.07,.02,abs(fract(q+.5)-.5))*smoothstep(-.004,-.014,L2)+.0025*smoothstep(-.0060,-.0040,L2);}
 float e=max(L2,abs(z)-th);if(e<d){d=e;float k7=h1(vec3(i,1.+lay,7.)),g7=fract(r*13.+k7*3.),m=smoothstep(.004,.001,px)*step(.62,fract(k7*5.+floor(r*13.+k7*3.)*.37))*smoothstep(.0012,-.0012,lens2(vec2((g7-.5)/13.,abs(yy)-hw*.34),.024,.0040))*smoothstep(-.012,-.02,L2)*smoothstep(.94,.86,r);m=0.;S=vec4(k7*.7,m,smoothstep(-.030,0.,L2)*(.25+.55*fract(k7*9.)),0.);}}
 // the rim that holds them, and the one round the eye
 for(int l=0;l<3;l++){float fl=float(l),y=a*(17.+4.*fl)/3.14159265,f=fract(y),g=1.-f*smoothstep(1.,.90,f);vec2 e2=vec2(r-1.055+.016*fl,p.x+.135-.055*fl);float q=lens2(vec2(e2.y,e2.x),.080,.027+.006*g)-.003;if(q<d){d=q;S=vec4(h1(vec3(floor(y),fl,lay)),smoothstep(.004,.001,px)*step(.45,h1(vec3(floor(y),fl,3.)))*smoothstep(.0010,-.0010,lens2(vec2(e2.y,(fract(f*5.)-.5)*.034),.017,.0045)),.25*smoothstep(.10,.0,f)+.5*smoothstep(.03,.055,abs(e2.y)),0.);}}return d;}
float blades(vec3 p,float px,out vec4 S){float d=1e9,s=1.,x=0.;for(int i=0;i<6;i++){vec4 q;float w=float(i)*1.7,c=cos(w),n=sin(w);vec3 z=p-vec3(x,0.,0.);z.yz=mat2(c,n,-n,c)*z.yz;float b=max(length(z.yz)-s*1.12,max(-s*.2-z.x,z.x-s*.4));if(b<d){float e=b>.12?b:ring1(z/s,px/s,float(i),q)*s;if(e<d){d=e;S=q;S.y*=s;}}x+=s*.27;s*=.64;}return d;}
float shape(vec3 p,float px){vec4 S=vec4(0.);float d=blades(p,px,S)+.0030*S.y;return d;}
vec4 skin(vec3 p,float px){vec4 S=vec4(0.);blades(p,px,S);return S;}`;
const W = { off: '.55,.30,.92', cloud: '-.02', pole: '.6,.0,.8' };
const scene = async (ctx, code, o) => { const F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.turn)), C = V(...o.at), sun = V(...o.sun).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: o.fov || 34, near: 2, sun, lum: 5, sunC: '#fff1dc' }), c = orbit(S);
  // the place of the world is given in the frame of the picture, so a turn of the ship does not move it
  const inv = new THREE.Matrix3().setFromMatrix4(F.clone().transpose()), w = V(...o.world).sub(C).divideScalar(o.R).applyMatrix3(inv); field(S, code({ ...W, at: w.toArray().map((x) => x.toFixed(4)).join(','), r: (o.big / o.R).toFixed(4) }), { uC: { value: C }, uR: { value: o.R }, uF: { value: inv } });
  const s = await S.ship('exu', 'P', 'role5', V(...o.ship), V(...o.way), o.small || 1); return film(S, c, 60, 10, (t) => { s.burn(.5, t); s.step?.(t); c.set(V(0, 0, 0), 0, 0, 10); }); };
const pair = async (ctx, code, turn, set1, key, fit, back = 0) => { const sun = V(-.62, .55, .56).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 34, near: 2, sun, lum: 5, sunC: '#fff1dc' }), c = orbit(S), F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)), C = V(0, 0, -3300), R = 800; S.sun(V(.5, -.6, .2), '#5d77a4', .9);
  if (code) { const inv = new THREE.Matrix3().setFromMatrix4(F.clone().transpose()), w = V(5e4, -6e4, 2e4).divideScalar(R).applyMatrix3(inv); field(S, BODY({ ...W, at: w.toArray().map((x) => x.toFixed(4)).join(','), r: '60.0' }, code, { step: '.4', bound: '1.9', fill: 0, tone: code === IRIS ? .62 : 1, teal: code === KNOT ? .12 : 1 }), { uC: { value: C }, uR: { value: R }, uF: { value: inv } }); }
  else { const q = await S.ship('xft', set1, key, C); q.g.scale.setScalar(R * 2 * fit * 1.9 / q.len); q.g.quaternion.setFromRotationMatrix(F); if (back) q.g.rotateY(back); }
  return film(S, c, 60, 10, () => c.set(V(0, 0, 0), 0, 0, 10)); };
export const HEROES = {
  knot: (ctx) => scene(ctx, (w) => BODY(w, KNOT, { step: '.6', teal: .12 }), { R: 700, at: [120, 60, -2700], turn: [.35, .75, .12], sun: [.86, .40, .14], world: [-3.4e4, -5.6e4, -5.4e4], big: 5.6e4, ship: [640, -470, -2250], way: [.8, .16, -.4], small: .4 }),
  bud: (ctx) => scene(ctx, (w) => BODY(w, BUD, { step: '.5' }), { R: 900, at: [-60, 60, -3500], turn: [.2, .55, -.10], sun: [-.66, .52, .46], world: [5.2e4, -4.6e4, -6.0e4], big: 5.6e4, ship: [-900, -520, -2700], way: [.8, .12, -.3], small: .4 }),
  iris: (ctx) => scene(ctx, (w) => BODY(w, IRIS, { step: '.36', bound: '1.9', tone: .62 }), { R: 1500, at: [330, 40, -5600], turn: [.1, 1.05, .15], sun: [-.55, .45, .62], world: [-4.6e4, -4.9e4, -6.2e4], big: 5.6e4, ship: [-1150, -640, -4300], way: [.8, .12, -.3], small: .6 }),
  ...Object.fromEntries(Object.entries({ knot: [KNOT, 'A', 'ship1', .62, [.35, .75, .12]], bud: [BUD, 'B', 'ship3', .78, [.2, .55, -.10]], iris: [IRIS, 'B', 'ship4', .50, [.1, 1.05, .15], Math.PI] }).flatMap(([k, [code, set1, key, fit, turn, back]]) => [[`${k}1`, (ctx) => pair(ctx, code, turn)], [`${k}2`, (ctx) => pair(ctx, null, turn, set1, key, fit, back)]])),
};
