// Worlds that the Demiurges changed: the same opening as in their works, through a planet. For planet() of show-sky-kit.js.
//   through({ sides, r, core, turn })   -> { surf, live, define }: an opening with flat walls through a whole world. sides 2: a gap between two halves. core: radius of the axle that is left in the middle
//   RULED(k)      a map: a living world whose coasts follow a rule      SAME: a map for a world that is there two times
import { THREE } from './show-sky-kit.js';
// All in radii of the planet and in the axes of the planet: p = place on the map, uM = from the world to the map. The way through is y
export const through = ({ sides = 6, r = .22, core = 0 } = {}) => ({ live: { uWay: { value: new THREE.Vector4(sides, r, core, 0) }, uLit: { value: 0 } }, head: 'uniform vec4 uWay;uniform float uLit;',
  // the ray came to the skin at p. In the opening it goes on to a wall, to the axle, or out on the other side, and there is the sky
  surf: `{vec3 o=uM*(-uC),v=uM*d,q=p,S=uM*uSun;int n=int(uWay.x+.5);bool in0=true;float te=1e9;vec3 wn=vec3(0.);
 for(int i=0;i<n;i++){float a=6.2831853*float(i)/float(n);vec3 w=vec3(cos(a),0.,sin(a));float h=dot(w,q)-uWay.y;if(h>0.)in0=false;float s=dot(w,v);if(s>1e-6){float t1=-h/s;if(t1<te){te=t1;wn=-w;}}}
 float edge=1e9;for(int i=0;i<n;i++){float a=6.2831853*float(i)/float(n);edge=min(edge,uWay.y-dot(vec3(cos(a),0.,sin(a)),q));}
 if(!in0){float fw=fwidth(edge)+1e-5;g+=vec3(.55,.68,.95)*uLit*exp(edge*60.)*.12;alb*=mix(.35,1.,smoothstep(0.,fw*1.5+.0015,-edge));}
 else{bool ax=false;if(uWay.z>0.){float A=dot(v.xz,v.xz),B=dot(q.xz,v.xz),C=dot(q.xz,q.xz)-uWay.z*uWay.z,D=B*B-A*C;if(n==2){A=dot(v,v);B=dot(q,v);C=dot(q,q)-uWay.z*uWay.z;D=B*B-A*C;}if(D>0.){float t2=(-B-sqrt(D))/A;if(t2>0.&&t2<te){te=t2;ax=true;}}}
  vec3 h=q+v*te;float R=length(h);if(R>1.){cov=0.;}else{vec3 m=ax?normalize(n==2?h:vec3(h.x,0.,h.z)):wn;N=m*uM;
   // the wall: a mirror cut through all layers of the world. Near the middle it is still hot, and it does not flow out
   float f=T(h*3.1).r*.6+T(h*11.).g*.4,lay=R+(f-.5)*.03;vec3 rock=mix(vec3(.085,.080,.080),vec3(.20,.17,.145),T(vec3(lay*6.,.3,.2)).r);rock=mix(rock,rock*1.5,smoothstep(.47,.5,abs(fract(lay*17.)-.5)));rock=mix(rock,vec3(.10,.115,.135),.45);
   float hot=smoothstep(.62,.12,lay);alb=rock*(1.-hot);g=mix(vec3(.30,.020,.002),vec3(2.6,.85,.16),smoothstep(.35,1.,hot+(f-.5)*.4))*hot*.55;vec2 gd=abs(fract(vec2(h.y*9.,(abs(m.x)>.7?h.z:h.x)*9.))-.5);alb*=1.-.35*smoothstep(.485,.5,max(gd.x,gd.y));
   vec3 rd=reflect(v,m);float k=pow(max(dot(rd,S),0.),60.);g+=vec3(1.,.93,.84)*k*.5*step(.3,R);
   // is this place in the light of the sun, or in the shadow of the world?
   float ts=1e9;for(int i=0;i<n;i++){float a=6.2831853*float(i)/float(n);vec3 w=vec3(cos(a),0.,sin(a));float s=dot(w,S);if(s>1e-5)ts=min(ts,(uWay.y-dot(w,h))/s);}vec3 e=h+S*(ts-1e-3);if(length(e)<1.)alb*=.05;g+=vec3(.50,.64,.95)*uLit*(.05+.5*exp(-sq((R-.55)*5.)));n=vec3(0.)==vec3(1.)?1:n;}}}`.replace('n=vec3(0.)==vec3(1.)?1:n;', '').replace(/\n /g, '\n') });
const WARP = 'vec3 w=d+.10*(vec3(fbm(d*3.1),fbm(d*3.1+4.),fbm(d*3.1+8.))-.5);';
// a living world. The seas are caps of one size on the corners of a cube and of an octahedron, and the ice has straight edges. Nature gives the small detail only
export const RULED = `vec4 at(vec3 d){${WARP}vec3 a=abs(d);float c1=dot(a,vec3(.57735)),c2=max(a.x,max(a.y,a.z)),s=max(c1-.955,(c2-.968)*1.15)+(fbm(d*24.)-.5)*.006,h=fbm(w*2.6)*.6+fbm(w*9.)*.28+fbm(w*33.)*.12,m=fbm(w*4.+3.),sea=smoothstep(-.0015,.0015,s);
 float ring=smoothstep(.012,.0,abs(s+.016))*.5;vec3 l=mix(vec3(.20,.165,.105),vec3(.050,.072,.032),smoothstep(.40,.56,m));l=mix(l,vec3(.23,.20,.17),smoothstep(.56,.68,h));l=mix(l,vec3(.30,.27,.20),ring);float ice=smoothstep(.93,.935,abs(d.y)+.012*(fbm(d*20.)-.5));l=mix(l,vec3(.42,.45,.49),ice*(1.-smoothstep(-.02,0.,s)));vec3 b=mix(vec3(.010,.040,.052),vec3(.003,.012,.030),smoothstep(0.,.03,s));vec3 q=d+.12*(vec3(fbm(d*3.6+20.),fbm(d*3.6+24.),fbm(d*3.6+28.))-.5);float cl=smoothstep(.555,.70,fbm(q*vec3(2.4,5.2,2.4)+30.)*.58+fbm(q*13.)*.29+fbm(q*45.)*.13)*.9;return vec4(mix(mix(l,b,sea),vec3(.74,.77,.80),cl),mix(mix(h,.42,sea),.56,cl));}`;
export const SAME = `float cr1(vec3 d,vec3 c,float r){float q=distance(d,normalize(c))/r;return q>1.6?0.:q<1.?(q*q*1.2-1.)*.8+.2:.2*exp(-(q-1.)*5.);}vec4 at(vec3 d){${WARP}float h=fbm(w*3.)*.6+fbm(w*12.)*.25+fbm(w*40.)*.15,k=0.;for(int i=0;i<34;i++){float f=float(i);vec3 c=vec3(sin(f*2.4+1.),sin(f*3.7+.3),cos(f*5.1));k+=cr1(d+.012*(fbm(d*9.)-.5),c,.05+.30*pow(h1(vec3(f,3.,7.)),5.));}float m=smoothstep(.42,.60,fbm(d*2.1+5.));vec3 c=mix(vec3(.36,.355,.35),vec3(.17,.17,.18),m);c*=.75+.5*fbm(d*17.);c*=1.+.25*k;return vec4(c,.5+h*.35+k*.30);}`;
export const BARREN = (a, b) => `vec4 at(vec3 d){${WARP}float h=fbm(w*2.8)*.6+fbm(w*10.)*.27+fbm(w*36.)*.13,c=rg(w*5.);vec3 k=mix(${b},${a},smoothstep(.36,.64,h));k=mix(k,k*.55,smoothstep(.58,.78,c));return vec4(k*(.72+.55*fbm(d*21.)),h+c*.12);}`;
