// Hearth, the home world of the Demiurges: a ring round a living world, as wide as a continent. Nobody is there. This is the view from space; near-demis.js has the views from its ground.
// Unit in the shaders: the radius of the world.
import { THREE, V, head } from './show-sky-kit.js';
import { DARK, film, set } from './show-sky-gate-kit.js';
import { field } from './demi-field.js';

// the eye stands still and turns only a little: the place is worked out again for each turn
export const gaze = (S, wide, tall) => head(S, { wide, tall });
// a ship goes straight on. At second 10 it is where the picture wants it
export const sail = (s, speed) => { const p = s.g.position.clone(), d = V(1, 0, 0).applyQuaternion(s.g.quaternion).multiplyScalar(speed); return (t) => s.g.position.copy(p).addScaledVector(d, t - 10); };
// what the show room needs to know of a slow picture: no rehearsal of the whole film, only the programs
// While the film is on pause the room takes a step only when something has changed, so an unfinished picture asks for the next one
export const still = async (q, view) => { const step = view.step; await q.compiled; return Object.assign(view, { field: q, warm: (draw) => draw(), step: (t, dt) => { step(t, dt); if (!q.done && view.changed) setTimeout(view.changed); } }); };

// living ground at a point x of space, so that a ball and a band have the same land. px: width of a pixel there. Height above the sea in about -1 to 1
export const LIFE = `float oc(vec3 x,float f,float px){float v=smoothstep(.55,.14,px*f*6.);return v<=0.?0.:(T(x*f).r-.5)*v;}float od(vec3 x,float f,float px){float v=smoothstep(.55,.14,px*f*6.);return v<=0.?0.:(T(x*f+.37).g-.5)*v;}
float land(vec3 x,float px){vec3 w=x+.16*(vec3(T(x*.55).r,T(x*.55+.3).r,T(x*.55+.6).r)-.5)+.030*(vec3(T(x*2.7).r,T(x*2.7+.3).r,T(x*2.7+.6).r)-.5);float h=oc(w,.42,px)*2.3+od(w,.95,px)*1.5+oc(w,2.1,px)*.95;float m=smoothstep(-.05,.35,h);h+=od(w,4.7,px)*.50+oc(w,10.3,px)*.30+od(w,23.,px)*.17+oc(w,51.,px)*.10+od(w,117.,px)*.055+oc(w,260.,px)*.032+od(w,610.,px)*.018;
 float r=(1.-abs(oc(w,5.1,px)*5.))*(.6+.4*(1.-abs(od(w,14.,px)*4.)));h+=m*.30*max(r-.25,0.)*(1.+1.4*oc(w,33.,px)+oc(w,90.,px));return h;}
vec3 cover(vec3 x,float h,float lat,float px,float up){float wet=T(x*.8+.21).r*.6+T(x*2.9+.5).g*.4+od(x,12.,px)*.25,v=od(x,40.,px)*.5+oc(x,150.,px)*.4+od(x,520.,px)*.3;vec3 g=mix(vec3(.235,.185,.105),vec3(.050,.082,.030),smoothstep(.32,.54,wet+v*.12));g=mix(g,vec3(.022,.048,.020),smoothstep(.46,.68,wet+v*.25));g=mix(g,vec3(.150,.128,.104),smoothstep(.46,.80,h+v*.25)*up);g=mix(g,vec3(.74,.77,.80),smoothstep(.62,.78,h+v*.25+lat*.35)*up);g=mix(vec3(.36,.31,.22),g,smoothstep(.004,.030,h));return g*(.95+v*.6);}
vec3 deep(float h){return mix(vec3(.045,.150,.165),vec3(.0045,.018,.045),1.-exp(h*7.5))+vec3(.10,.14,.11)*exp(h*46.)*.55;}
// clouds: fronts, cells, and wind that turns them
float sky0(vec3 x,float px){vec3 w=x*vec3(1.,1.35,1.);w+=.33*(vec3(T(w*.62).g,T(w*.62+.3).g,T(w*.62+.7).g)-.5);w+=.10*(vec3(T(w*1.9).r,T(w*1.9+.3).r,T(w*1.9+.7).r)-.5);float c=oc(w,.75,px)*1.5+od(w,2.2,px)*.95+oc(w,5.6,px)*.55+od(w,14.,px)*.33+oc(w,36.,px)*.21+od(w,92.,px)*.13+oc(w,240.,px)*.08+od(w,640.,px)*.045;return c;}
float cl(float c){return smoothstep(.10,.52,c);}`;
export const BAND = `uniform vec3 uC;uniform float uR;uniform mat3 uF;const float RR=1.40,WD=.135,AH=.0052,CH=.0034,WL=.021;${LIFE}
const vec3 SUN=vec3(1.,.955,.88)*2.3,AIR=vec3(.20,.42,1.);
// how much sun comes to a point: the world stands in the way for a part of the ring
float shade(vec3 p,vec3 L){float b=dot(p,L);return b>0.?1.:smoothstep(.985,1.03,length(p-L*b));}
vec3 up0(vec3 p){return normalize(vec3(-p.x,0.,-p.z));}vec3 bandN(vec3 p){return normalize(vec3(-p.x,0.,-p.z));}
// the wall at the edge, as heights: leaning buttresses, terraces, and rows of openings of the size of a city. m: how deep in an opening
float wall(vec2 u,float px,out float m){float y=u.y,h=0.;m=0.;float a=u.x/.0125+y*22.,b=abs(sin(a*3.14159));h+=.0016*pow(b,.55)*(.35+.65*smoothstep(.0,.020,y))+.0045*pow(abs(sin((u.x/.094+y*3.)*3.14159)),.35);float v1=smoothstep(.0030,.0008,px),v2=smoothstep(.0009,.00025,px),ty=y/.0041;h-=.0011*v1*fract(ty)*step(.0,y);h-=.0005*v1*smoothstep(.12,.0,fract(ty));
 for(int k=0;k<2;k++){float P=k==0?.0041:.00102,Q=P*.40,v=k==0?v1:v2;if(v<=0.)break;float i=floor(y/P),x=u.x/Q+fract(i*.5),c=floor(x),id=h1(vec3(c,i,float(k)+3.)),f=clamp((fract(y/P)-.22)/.66,0.,1.),w=.34*(.5+.5*fract(id*5.))*pow(sin(f*3.14159),.6),e=max(px/Q,.05),o=smoothstep(w+e*.4,w-e,abs(fract(x)-.5))*step((k==0?.70:.62)-.5*smoothstep(.45,.62,T(vec3(u.x*2.3,i*.17,float(k)*.3)).r),id)*v;m=max(m,o);h-=(k==0?.0012:.0003)*o;}h+=.0005*(T(vec3(u*37.,.3)).r-.5);return h;}
vec4 hero(vec3 o,vec3 d,inout float D){vec3 ro=uF*(o-uC)/uR,rd=uF*d,L=uF*uSun,c=vec3(0.);float a=0.,PX=length(fwidth(d)),tb=1e9,tw=1e9,tp=1e9;
 float A=dot(rd.xz,rd.xz),B=dot(ro.xz,rd.xz),C=dot(ro.xz,ro.xz)-RR*RR,q=B*B-A*C;if(q>0.){float t=(-B+sqrt(q))/A;if(t>0.&&abs(ro.y+rd.y*t)<WD)tb=t;}
 for(int s=0;s<2;s++){float y=s==0?WD:-WD,t=(y-ro.y)/rd.y;if(t>0.){vec3 p=ro+rd*t;float r=length(p.xz);if(r>RR-WL-.007*(T(vec3(atan(p.z,p.x)*3.,.6,.1)).r-.5)-.0060*(T(vec3(atan(p.z,p.x)*6.5,.3,.7)).g-.35)-.0022*(T(vec3(atan(p.z,p.x)*27.,.8,.2)).r-.5)-.0009*(T(vec3(atan(p.z,p.x)*110.,.4,.6)).g-.5)+.0085*smoothstep(.60,.70,T(vec3(atan(p.z,p.x)*4.3,.9,.5)).r)&&r<RR+.016)tw=min(tw,t);}}
 float b=-dot(ro,rd),cc=dot(ro,ro)-1.,im=sqrt(max(cc+1.-b*b,0.)),h=b*b-cc;if(h>0.&&b>0.)tp=b-sqrt(h);float T0=min(min(tb,tw),tp);
 if(T0<1e8){vec3 p=ro+rd*T0;float px=T0*PX,mu,s0;vec3 n,al;a=1.;
  if(T0==tw&&tw<tb+1e-6){n=vec3(0.,-sign(p.y),0.);float r=length(p.xz),u=atan(p.z,p.x)*RR;vec2 uv=vec2(u,RR-r);float m,m2,e=max(px*1.3,.00006),w=wall(uv,px,m),wx=(wall(uv+vec2(e,0.),px,m2)-w)/e,wy=(wall(uv+vec2(0.,e),px,m2)-w)/e;vec3 tu=normalize(vec3(-p.z,0.,p.x)),in1=bandN(p),L2=vec3(dot(L,tu),dot(L,in1),dot(L,n));n=normalize(n-clamp(wx,-2.5,2.5)*tu-clamp(wy,-2.5,2.5)*in1);float sh=1.;for(int i=1;i<9;i++){float q=float(i)*.0006;sh*=smoothstep(.0009,-.0002,wall(uv+L2.xy*q,px,m2)-w-L2.z*q);}
   float rib=T(vec3(u*7.,uv.y*30.,.2)).r;al=mix(vec3(.15,.13,.11),vec3(.29,.26,.22),smoothstep(.35,.65,rib))*(1.-.75*m)*(.8+.4*T(p*140.).g);al=mix(al,vec3(.035,.055,.024),smoothstep(.014,.002,uv.y)*smoothstep(.40,.56,T(p*11.).r)*.85);
   // rivers of the high ground fall down the wall
   {float fx=u/.031,fi=floor(fx),fw=abs(fract(fx)-.5-.03*sin(uv.y*400.))*.031;float fl=step(.55,h1(vec3(fi,7.,sign(p.y))))*smoothstep(.0007+px+(.020-uv.y)*.07,.0001,fw*(1.+.9*(T(vec3(u*260.,uv.y*22.,.5)).r-.5)))*(.45+.55*smoothstep(.0,.014,uv.y))*smoothstep(.019,.016,uv.y);al=mix(al,vec3(.62,.66,.70),fl*(.55+.45*T(vec3(u*900.,uv.y*60.,.1)).r));}
   n=normalize(n);s0=max(dot(n,L),0.)*shade(p,L)*sh*(p.y<0.?.62:1.);c=al*(SUN*s0+vec3(.05,.07,.11));}
  else{bool g=T0==tb;vec3 up=g?bandN(p):normalize(p),x=g?p*1.55+vec3(3.1,.7,1.9):p+vec3(.35,.10,.62);float k=g?1.55:1.;float pk=px*k/max(sqrt(abs(dot(up,rd))),.18),hh=land(x,pk);vec3 u=normalize(cross(up,vec3(.31,.9,.2))),v=cross(up,u);float e=max(pk*.8,.0004);
   // a round sea on the ring: the gate. It is exact, and the sky in it is another one
   vec3 gc=vec3(cos(-.66)*RR,.024,sin(-.66)*RR);float gd=g?length(p-gc):9.;hh=g?mix(hh,.24,smoothstep(.066,.047,gd)*.9):hh;
   // the rim of the band is high ground
   if(g){float ed=smoothstep(WD-.028,WD-.002,abs(p.y)+(T(p*9.).r-.5)*.02);hh+=ed*.55;}
   mu=max(dot(up,-rd),0.);s0=dot(up,L);float dx=land(x+u*e,pk)-land(x,pk),dy=land(x+v*e,pk)-land(x,pk),sea=smoothstep(.0,-.004-pk*.6,hh);vec3 N=normalize(up-(u*dx+v*dy)/e*.046*k*(1.-sea));float lat=g?0.:abs(p.y);al=mix(cover(x,hh,sq(lat)*1.6-.12,pk,1.),deep(min(hh,0.)),sea);if(!g)al=mix(al,vec3(.70,.74,.78),smoothstep(.80,.90,lat+(T(p*4.).r-.5)*.25));
   float cx=sky0(p*(g?1.7:1.)+(g?vec3(1.3,0.,2.2):vec3(0.)),pk),ck=cl(cx-(g?.04:-.02));vec3 ps=p*(g?1.7:1.)+(g?vec3(1.3,0.,2.2):vec3(0.))+(L-up*s0)*.0075/max(s0,.15);float sh=cl(sky0(ps,pk*1.5)-(g?.04:-.02));
   float S=g?shade(p+up*.001,L):1.,day=smoothstep(-.03,.10,s0)*S,l=max(dot(N,L),0.)*smoothstep(-.01,.05,s0)*S*(1.-.72*sh);vec3 warm=mix(vec3(1.,.50,.24),vec3(1.),smoothstep(.0,.30,s0));vec3 am=AIR*.10*day+vec3(.0022,.003,.005)+(g?vec3(0.):vec3(.020,.030,.044)*exp(-sq(p.y*1.7)));
   c=al*(SUN*warm*l+am*2.2);if(sea>0.){vec3 H=normalize(L-rd);float sp=max(dot(up,H),0.);c+=sea*SUN*warm*S*(1.-ck)*(pow(sp,420.)*1.5+pow(sp,46.)*.11)*smoothstep(0.,.06,s0);c+=sea*AIR*.05*day*pow(1.-mu,3.);}
   if(g&&gd<.044){float in1=smoothstep(.0402,.0398,gd);vec3 m=reflect(rd,up);vec3 K=floor(m*70.),J=vec3(h1(K+.7),h1(K+3.3),h1(K+8.1))*.6+.2;float st=step(.80,h1(K))*exp(-dot(m-normalize((K+J)/70.),m-normalize((K+J)/70.))*2.4e5);vec3 G=vec3(.0015,.002,.004)+vec3(.30,.36,.46)*sq(smoothstep(.46,.70,T(m*.8+.3).r))*.10+vec3(1.,.92,.85)*st*1.2;c=mix(c,G,in1);c=mix(c,vec3(.62,.58,.52)*(SUN*l*.9+.02),smoothstep(.0396,.0402,gd)*smoothstep(.0418,.0412,gd));}
   float c1=sky0(ps-(L-up*s0)*.0030,pk),rel=clamp(1.+(cx-c1)*3.2,.55,1.35);vec3 cc2=vec3(.74)*(SUN*warm*day*(max(s0,0.)*.8+.13)*rel+am*1.6);c=mix(c,cc2,ck*.96);
   if(!g){float od1=1.-exp(-.10/max(mu,.05));vec3 air=mix(vec3(1.,.45,.22),AIR*1.25,smoothstep(-.05,.22,s0))*smoothstep(-.12,.22,s0)*.95;c=mix(c,air,clamp(od1,0.,.9));}}
  c=mix(c,AIR*.085*smoothstep(-.1,.2,dot(up0(p),L)),1.-exp(-max(T0-.25,0.)*.42));D=T0*uR;}
 // the air of the world at its edge
 if(tp>1e8&&b>0.){float al=im-1.;vec3 n=normalize(ro+rd*b);float s=dot(n,L),t=b;if(t<T0){vec3 air=mix(vec3(1.,.42,.2),AIR*1.3,smoothstep(-.05,.25,s))*smoothstep(-.22,.2,s);float k=exp(-al/.0085)*.95+exp(-al/.0028)*.5;c+=air*k*1.1;a=max(a,min(k,1.)*.6);}}
 // the air of the ring: it lies between the walls
 {float R1=RR-.040,C1=dot(ro.xz,ro.xz)-R1*R1,q1=B*B-A*C1,t0=0.;if(C1<0.)t0=(-B+sqrt(max(q1,0.)))/A;float t1=min(T0,(-B+sqrt(max(q,0.)))/A);if(t1>t0){float st=1./26.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),tau=0.;vec3 s=vec3(0.);for(int i=0;i<26;i++){float u0=1.-sq(1.-float(i)*st),u1=1.-sq(1.-float(i+1)*st);vec3 p=ro+rd*mix(t0,t1,mix(u0,u1,.3+.4*j));float dl=(t1-t0)*(u1-u0);float y=RR-length(p.xz),e=smoothstep(WD+.001,WD-.004,abs(p.y));float dn=exp(-y/AH)*e*dl;float s1=dot(bandN(p),L),S=smoothstep(-.06,.16,s1)*shade(p,L);tau+=dn*7.;s+=dn*exp(-tau*vec3(.35,.6,1.1))*mix(vec3(1.,.45,.22),AIR*1.2+vec3(.05),smoothstep(-.02,.24,s1))*S;}c=c*exp(-tau*vec3(.20,.36,.70))+s*7.;a=max(a,1.-exp(-tau));}}
 return vec4(c,clamp(a,0.,1.));}`;
export const HEROES = {
  ring: async (ctx) => {
    // the frame of the ring: y is its axis. The eye is over the inside of the band; up is toward the world
    const R = 6e4, X = V(0, -1, 0), Y = V(-1, 0, 0), Z = V(0, 0, 1), B = new THREE.Matrix4().makeBasis(X, Y, Z), F = B, P = V(1.40 - .034, .038, 0), C = P.clone().multiplyScalar(-R).applyMatrix4(F), sun = V(-.27, .80, .13).normalize().applyMatrix4(F), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 70, near: 2, sun, lum: 5, sunC: '#fff1dc' }), c = gaze(S, .5, .22);
    const q = field(S, BAND, { uC: { value: C }, uR: { value: R }, uF: { value: new THREE.Matrix3().setFromMatrix4(F.clone().transpose()) } }, { slow: true });
    const s = await S.ship('exu', 'P', 'role5', V(-1150, 420, -6400), V(.42, .10, -.90), .62), go = sail(s, 26);
    return still(q, film(S, c, 60, 10, (t) => { go(t); s.burn(.6, t); s.step?.(t); c.set(V(0, 0, 0), .10, .50, .10); q.work(); })); },
};
