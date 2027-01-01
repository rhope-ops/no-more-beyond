// Drafts for the home world of the Demiurges, one picture each: a shell of leaves and a chain. Not on the page: the Administrator chose the ring (ring-demis.js).
// The world is alive and nobody is there. Unit in the shaders: the radius of the world.
import { THREE, V, orbit } from './show-sky-kit.js';
import { DARK, film, set } from './show-sky-gate-kit.js';
import { field } from './demi-field.js';
import { LIFE } from './ring-demis.js';

// the world itself. p: a point on it, up: which way is up there, S: how much sun comes to it, glow: light from the structure
const GLOBE = `${LIFE}
const vec3 SUN=vec3(1.,.955,.88)*2.1,AIR=vec3(.20,.42,1.);const vec3 OFF=vec3(OFFSET);
float cloudAt(vec3 p,float px){return cl(sky0(p,px)+COVER);}
vec3 globe(vec3 p,vec3 pc,vec3 up,vec3 rd,vec3 L,float px,float S,vec3 glow,float calm,out float sea){vec3 x=p+OFF;float mu=max(dot(up,-rd),0.),s0=dot(up,L),pk=px/max(sqrt(mu),.18),hh=mix(land(x,pk),-.5,calm);vec3 u=normalize(cross(up,vec3(.31,.9,.2))),v=cross(up,u);float e=max(pk*.8,.0003);
 float dx=land(x+u*e,pk)-land(x,pk),dy=land(x+v*e,pk)-land(x,pk);sea=smoothstep(.0,-.004-pk*.6,hh);vec3 N=normalize(up-(u*dx+v*dy)/e*.042*(1.-sea));float lat=abs(dot(p,POLE));vec3 al=mix(cover(x,hh,lat*lat*1.6-.12,pk,1.),deep(min(hh,0.)),sea);al=mix(al,vec3(.70,.74,.78),smoothstep(.86,.95,lat+(T(p*4.).r-.5)*.25));
 float cx=sky0(pc*1.55+1.7,pk*1.55),ck=cl(cx+COVER)*(1.-calm);vec3 to=(L-up*s0)/max(s0,.15);float sh=cl(sky0((pc+to*.0065)*1.55+1.7,pk*2.3)+COVER)*(1.-calm),day=smoothstep(-.03,.10,s0)*S,l=max(dot(N,L),0.)*smoothstep(-.01,.05,s0)*S*(1.-.72*sh);vec3 warm=mix(vec3(1.,.50,.24),vec3(1.),smoothstep(.0,.30,s0)),am=AIR*.10*day+glow;
 vec3 c=al*(SUN*warm*l+am*2.2);vec3 H=normalize(L-rd);float sp=max(dot(up,H),0.);c+=sea*SUN*warm*S*(1.-ck)*(pow(sp,420.)*1.5+pow(sp,46.)*.11)*smoothstep(0.,.06,s0);c+=sea*(AIR*.05*day+glow*.5)*pow(1.-mu,3.);
 float c1=sky0((pc+to*.0035)*1.55+1.7,pk*1.55),rel=clamp(1.+(cx-c1)*3.2,.55,1.35);c=mix(c,vec3(.74)*(SUN*warm*day*(max(s0,0.)*.8+.13)*rel+am*1.6),ck*.96);
 float od1=1.-exp(-.075/max(mu,.05));vec3 air=mix(vec3(1.,.45,.22),AIR*1.25,smoothstep(-.05,.22,s0))*smoothstep(-.12,.22,s0)*.42*(.15+.85*S)+glow*AIR*2.;return mix(c,air,clamp(od1,0.,.9));}
vec3 limb(float al,vec3 n,vec3 L,float S,out float k){float s=dot(n,L);k=exp(-al/.0085)*.95+exp(-al/.0028)*.5;return mix(vec3(1.,.42,.2),AIR*1.3,smoothstep(-.05,.25,s))*smoothstep(-.22,.2,s)*S*k*1.1;}`;
export const globe = (off, more, pole = '0.,1.,0.') => GLOBE.replace('OFFSET', off).replace('POLE', `vec3(${pole})`).replaceAll('COVER', more);
// ---------- 2. A shell of slow leaves: 2,600 of them, each as long as a country. They turn, and that is day and night
const LEAF = `uniform vec3 uC;uniform float uR;uniform mat3 uF;${globe('.55,.30,.92', '.05')}
const float RS=1.33,NN=2600.,CE=.0925,PI=3.14159265,PH=1.61803399;
vec3 fib(float i){float a=2.*PI*fract(i*(PH-1.)),z=1.-(2.*i+1.)/NN;return vec3(vec2(cos(a),sin(a))*sqrt(max(1.-z*z,0.)),z);}
// the leaf that is nearest in direction p (Keinert and others, 2015)
float gJ=0.,gK=0.;float near1(vec3 p){float phi=min(atan(p.y,p.x),PI),k=max(2.,floor(log(NN*PI*2.2360680*max(1.-p.z*p.z,1e-5))/log(PH+1.))),Fk=pow(PH,k)/2.2360680;vec2 F=vec2(floor(Fk+.5),floor(Fk*PH+.5)),ka=-2.*F/NN,kb=2.*PI*(fract((F+1.)*PH)-(PH-1.));mat2 iB=mat2(ka.y,-ka.x,-kb.y,kb.x)/(ka.y*kb.x-ka.x*kb.y);vec2 c=floor(iB*vec2(phi,p.z-(1.-1./NN)));float d=8.,d2=8.,j=0.;gJ=gK=0.;for(int s=0;s<4;s++){vec2 uv=vec2(s%2,s/2);float z=dot(ka,uv+c)+(1.-1./NN);z=clamp(z,-1.,1.)*2.-z;float i=floor(NN*.5-z*NN*.5);vec3 q=fib(i)-p;float e=dot(q,q);if(e<d){d2=d;gK=gJ;gJ=j;d=e;j=i;}else if(e<d2){d2=e;gK=gJ;gJ=i;}else gK=i;}return j;}
void leaf(float i,out vec3 c,out vec3 ax,out vec3 sd,out vec3 n){c=fib(i);vec3 e=normalize(cross(vec3(0.,0.,1.),c)),f=cross(c,e);ax=e*.42+f*.9075;sd=cross(ax,c);float w=smoothstep(.40,.60,T(c*.62+vec3(.1,uT*.0004,.3)).r*.8+T(c*2.1+.4).g*.2),th=mix(.10,1.38,w)+.10*(h1(vec3(i,2.,7.))-.5);n=c*cos(th)+sd*sin(th);sd=cross(ax,n);}
float lens(vec2 q){const float a=.72*CE,b=.375*CE,R=(a*a+b*b)/(2.*b);return length(vec2(q.x,abs(q.y)+R-b))-R;}
// relief of a leaf: spars that run from point to point, frames across, plates between them, and rows of openings. gives height, and opening in m
float ribs(vec2 q,float px,out float m){q/=CE;px/=CE;m=0.;const float a=.72,b=.375,R=(a*a+b*b)/(2.*b);float hw=max(sqrt(max(R*R-q.x*q.x,0.))-R+b,.004),v=q.y/hw,h=0.;float w1=px/hw,s=v*4.5,i1=floor(s+.5);h+=(abs(mod(i1,3.))<.5?.0050:.0022)*smoothstep(.040+w1*4.5,.012,abs(s-i1))*smoothstep(.12,.02,w1);
 // plates: long ones, cut in two again and again, so no two are the same. Many are smooth
 float c0=floor(s+.5),z=q.x*3.1+h1(vec3(c0,2.,1.))*2.,c1=floor(z),f1=fract(z),id=h1(vec3(c0,c1,3.)),wd=1.;for(int i=0;i<3;i++){float k=.3+.4*fract(id*7.1);if(f1<k){f1/=k;wd*=k;id=fract(id*13.7+.17);}else{f1=(f1-k)/(1.-k);wd*=1.-k;id=fract(id*17.3+.41);}if(id<.5)break;}
 float w2=px*3.1/wd,v2=smoothstep(.12,.02,w2);h+=.0018*(id-.5)*v2;h-=.0006*v2*smoothstep(.03+w2,.0,min(f1,1.-f1));vec2 g=vec2(fract(s+.5)-.5,(f1-.5)*wd/3.1/hw*4.5);float op=step(.80,id)*v2*smoothstep(.0,-.05,length(vec2(abs(g.x)+.30,g.y*.62))-.46);m=op;h-=.006*op;
 if(id>.45&&id<.72){float y=q.x*190.,w3=px*190.,v3=smoothstep(.35,.06,w3);h+=v3*.0007*smoothstep(.3,.1,abs(fract(y)-.5));vec2 kc=vec2(floor(y/2.),floor(s*26.)),kz=vec2(fract(y/2.),fract(s*26.))-.5;m=max(m,v3*step(.66,h1(vec3(kc,5.)))*smoothstep(.30,.18,length(kz)));}return h*CE;}
float sdLeaf(vec3 p,float px,out vec2 uv,out float m){float r=length(p);m=0.;uv=vec2(0.);if(abs(r-RS)>.060)return abs(r-RS)-.052;float d=1e9,j1=near1(p/r),j2=gJ,j3=gK;for(int k=0;k<3;k++){vec3 c,a,s,n;leaf(k==0?j1:k==1?j2:j3,c,a,s,n);vec3 x=p-c*RS;vec2 w=vec2(dot(x,a),dot(x,s));float z=dot(x,n)-dot(w,w)*1.7,e=lens(w),mm=0.,th=.0006+.0014*smoothstep(0.,-.026,e)+.0007*smoothstep(-.0030,-.0022,e);if(e<.004&&abs(z)<.012)th+=ribs(w,px,mm)*smoothstep(-.0030,-.0075,e);float q=max(e,abs(z)-th);if(q<d){d=q;uv=w;m=mm;}}return min(d,CE*.24);}
float open1(vec3 p,vec3 L){float b=dot(p,L),q=b*b-dot(p,p)+RS*RS;if(q<0.)return 1.;vec3 x=p+L*(-b+sqrt(q));float o=1.,j1=near1(normalize(x)),j2=gJ,j3=gK;for(int i=0;i<3;i++){vec3 c,a,s,n;leaf(i==0?j1:i==1?j2:j3,c,a,s,n);float k=dot(L,n);vec3 y=x-c*RS;y-=L*(dot(y,n)/(abs(k)<.02?.02*sign(k+1e-5):k));o*=smoothstep(-.0022,.0022,lens(vec2(dot(y,a),dot(y,s))));}return o;}
vec3 lnor(vec3 p,float e){vec2 k=vec2(1.,-1.),u;float m;return normalize(k.xyy*sdLeaf(p+k.xyy*e,e,u,m)+k.yyx*sdLeaf(p+k.yyx*e,e,u,m)+k.yxy*sdLeaf(p+k.yxy*e,e,u,m)+k.xxx*sdLeaf(p+k.xxx*e,e,u,m));}
vec4 hero(vec3 o,vec3 d,inout float D){vec3 ro=uF*(o-uC)/uR,rd=uF*d,L=uF*uSun,c=vec3(0.);float a=0.,PX=length(fwidth(d)),tp=1e9,b=-dot(ro,rd),cc=dot(ro,ro)-1.,h=b*b-cc,im=sqrt(max(cc+1.-b*b,0.));if(h>0.&&b>0.)tp=b-sqrt(h);
 float t=0.,tl=1e9,m,far=b+sqrt(max(b*b-dot(ro,ro)+sq(RS+.06),0.));vec2 uv;for(int i=0;i<400;i++){vec3 p=ro+rd*t;float e=sdLeaf(p,t*PX,uv,m);if(e<t*PX*.5){tl=t;break;}t+=max(e*.45,t*PX*.45);if(t>min(tp,far))break;}
 if(tl<tp){a=1.;vec3 p=ro+rd*tl;float px=tl*PX;sdLeaf(p,px,uv,m);vec3 n=lnor(p,max(px*.9,.00004)),up=normalize(p);vec3 q=p*31.;float st=T(q).r*.5+T(q*4.7).g*.3+T(q*19.).r*.2;vec3 al=mix(vec3(.27,.245,.22),vec3(.36,.335,.30),smoothstep(.2,.8,st))*(1.-.7*m);al*=.92+.16*T(vec3(uv*160.,.3)).r;al*=.80+.40*h1(vec3(near1(normalize(p)),4.,4.));
   float su=max(dot(n,L),0.);if(su>0.){vec3 z=p+n*.0009;float s1=1.,t2=.0015;for(int i=0;i<44;i++){vec2 u2;float m2,e=sdLeaf(z+L*t2,.0002,u2,m2);s1=min(s1,38.*e/t2);if(s1<.01){s1=0.;break;}t2+=clamp(e*.6,.0005,.012);if(t2>.16)break;}su*=clamp(s1,0.,1.);}
   float down=.5-.5*dot(n,up);vec3 gl=vec3(0.);{vec3 g=normalize(p)*1.0;float od=0.;for(int i=0;i<4;i++){vec3 w=normalize(g+.22*vec3(h1(vec3(i,1.,2.))-.5,h1(vec3(i,3.,2.))-.5,h1(vec3(i,5.,2.))-.5)*2.);od+=open1(w,L)*max(dot(w,L),0.);}gl=vec3(.30,.42,.60)*od*.25*1.1;}
   vec3 bk=vec3(1.,.62,.36)*max(-dot(n,L),0.)*.030*(1.-m);c=al*(SUN*su*1.15+gl*(down*down+.04)+vec3(.006,.008,.012)+bk);vec3 H=normalize(L-rd);c+=SUN*su*.10*pow(max(dot(n,H),0.),40.);c=mix(c,AIR*.040+vec3(.009),1.-exp(-max(tl-.12,0.)*.42));D=tl*uR;}
 else if(tp<1e8){a=1.;vec3 p=ro+rd*tp,up=normalize(p);float sea,S=0.;float jr=h1(vec3(gl_FragCoord.xy,5.))*6.28;for(int i=0;i<10;i++){float w=jr+float(i)*2.39996,rr=.0060*sqrt((float(i)+.5)/10.);vec3 e1=normalize(cross(up,vec3(.3,.2,.9))),e2=cross(up,e1);S+=open1(normalize(p+rr*(cos(w)*e1+sin(w)*e2)),L)*.1;}S=.07+.93*S;c=globe(p,p,up,rd,L,tp*PX,S,vec3(.004,.006,.010),0.,sea);D=tp*uR;}
 // thin gas under the shell shows the light that falls through
 {float te=min(min(tl,tp),2.4),j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),st=te/60.;vec3 s=vec3(0.);for(int i=0;i<60;i++){vec3 p=ro+rd*(float(i)+j)*st;float r=length(p);if(r>RS-.02)continue;float dn=.045+1.5*exp(-(r-1.)/.012);s+=st*dn*open1(p,L)*smoothstep(-.12,.10,dot(p/r,L));}float g=max(dot(rd,L),0.);c+=s*(AIR*.55+vec3(.9,.75,.55)*(.10+.9*pow(g,6.)))*.85;a=max(a,min(dot(s,vec3(.3)),1.));}
 return vec4(c,clamp(a,0.,1.));}`;
// ---------- 3. A chain of three strands that holds a moon. The sea climbs to it, and the weather turns round it
const CHAIN = `uniform vec3 uC;uniform float uR;uniform mat3 uF;${globe('2.10,.42,1.37', '-.05', '.98,.0,-.199')}
const float MR=.30,MH=1.92;
float mound(vec3 p){vec3 u=normalize(p);float r=length(u.xz);if(u.y<0.)return 0.;float m=.105*exp(-r/.030)+.030*exp(-r/.11);if(r<.16){float an=atan(u.z,u.x)+1.25*log(r+.012);m*=1.+smoothstep(.16,.05,r)*(.16*(T(vec3(cos(an)*.45,sin(an)*.45,m*2.)).r-.5)+.07*(T(vec3(cos(an)*1.7,sin(an)*1.7,m*7.)).g-.5));}return m;}
float colR(float y){float t=clamp((y-1.05)/.60,0.,1.),u=1.-t;t*=t*t;u*=u*u;return .0135+.092*t*t*t+.013*u*u;}
const float NT=18.;
// two families of threads run round the column in opposite ways; a ring holds each row of crossings. id: which family, q: along and round
float strand(vec3 p,out float id,out vec2 q){float y=p.y,R=colR(y),r=length(p.xz),a=atan(p.z,p.x),d=1e9;id=0.;q=vec2(0.);float w=.00078+.010*(R-.0135)*.9;for(int i=0;i<4;i++){float s=i%2==0?1.:-1.,N=i<2?NT:NT*2.,ww=i<2?w:w*.13,x=(a*s+y*(i<2?15.:9.))*N/6.2831853,f=fract(x)-.5,e=f*6.2831853/N*r*.90,z=r-R-s*w*.55*cos(a*NT*.5)*(i<2?1.:0.);float l=length(vec2(e,z))-ww;if(l<d){d=l;id=float(i)+floor(x)*2.;q=vec2(y,atan(z,e));}}return d;}
float cable(vec3 p,float px){float id;vec2 q;float d=strand(p,id,q);if(d<.004){float R=colR(p.y),w=.00078+.009*(R-.0135),v=smoothstep(.0009,.0002,px);float x=q.y*1.5915+p.y*260.;d+=v*w*.22*(1.-sqrt(max(1.-sq(abs(fract(x)-.5)*2.)*.96,0.)));float k=p.y*140.+id*.618,z=abs(fract(k)-.5)/140.;d-=w*.30*smoothstep(.0009,.0007,z)*step(.55,h1(vec3(floor(k),id,1.)));}
 float y=p.y*21.4859,h=abs(fract(y+.25)-.5)/21.4859,rr=length(p.xz)-colR(p.y);d=min(d,length(vec2(h,rr))-.00095);return min(d,max(length(p.xz)-.0032,-1.));}
float moonR(vec3 n,float px){float h=(T(n*.9).r-.5)*.030+(T(n*2.7).g-.5)*.012;for(int k=0;k<4;k++){float f=k==0?3.:k==1?7.:k==2?17.:43.;vec3 g=floor(n*f+float(k)),z=fract(n*f+float(k))-.5-(vec3(h1(g+1.),h1(g+2.),h1(g+3.))-.5)*.5;float a=h1(g+5.),R=.10+.18*a*a,l=length(z)/R;if(a>.3)h+=smoothstep(.5,.1,px*f/MR)*R/f*.42*(l<1.?(l*l-1.)*.9+.35:.35*exp(-(l-1.)*3.4));}h+=(T(n*17.).r-.5)*.0022+(T(n*61.).g-.5)*.0008*smoothstep(.004,.001,px);return h*MR*1.6;}
float map(vec3 p,float px){float m=length(p)-1.-mound(p);float c=p.y>.9&&p.y<MH?cable(p,px):1e9;if(p.y<=.9)c=.12+(.9-p.y)*.5;vec3 q=p-vec3(0.,MH,0.);float l=length(q)-MR;if(l<.03)l-=moonR(q/length(q),px)-.004;if(q.y<0.&&l<.06){float s=length(p.xz),a1=atan(p.z,p.x),f=abs(fract((a1+p.y*15.)*NT/6.2831853)-.5),g=abs(fract((-a1+p.y*15.)*NT/6.2831853)-.5);l-=.005*exp(-sq((s-.09)/.035))*smoothstep(.30,.05,min(f,g));}return min(m*.8,min(c*.5,l*.5));}
vec3 nor(vec3 p,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*map(p+k.xyy*e,e)+k.yyx*map(p+k.yyx*e,e)+k.yxy*map(p+k.yxy*e,e)+k.xxx*map(p+k.xxx*e,e));}
float sha(vec3 p,vec3 L){float s=1.,t=.004;for(int i=0;i<40;i++){float h=map(p+L*t,.004);s=min(s,11.*h/t);if(s<.01)break;t+=clamp(h,.0015,.10);if(t>1.6)break;}return clamp(s,0.,1.);}
vec4 hero(vec3 o,vec3 d,inout float D){vec3 ro=uF*(o-uC)/uR,rd=uF*d,L=uF*uSun,c=vec3(0.);float a=0.,PX=length(fwidth(d)),b=-dot(ro,rd),im=sqrt(max(dot(ro,ro)-b*b,0.)),t=0.,h;bool hit=false;for(int i=0;i<420;i++){h=map(ro+rd*t,t*PX);if(h<t*PX*.4){hit=true;break;}t+=max(h,t*PX*.4);if(t>4.5)break;}
 if(hit){a=1.;D=t*uR;vec3 p=ro+rd*t;float px=t*PX;vec3 q=p-vec3(0.,MH,0.);float mm=length(q)-MR,id;vec2 uv;float cb=length(p.xz)<.18&&p.y>.9&&p.y<MH?cable(p,px):1e9,wd=abs(length(p)-1.-mound(p))*.8;vec3 earth=vec3(.10,.17,.30)*max(dot(normalize(p),L)*.5+.5,0.);
  if(wd<cb*.5&&wd<mm*.5){vec3 up=normalize(p),n=nor(p,max(px,.0006));float md=mound(p),r=length(up.xz),sea;float S=sha(p+n*.003,L);vec3 g=up;float an=atan(up.z,up.x)+1.25*log(r+.012);vec3 tw=vec3(cos(an)*r,up.y,sin(an)*r);c=globe(up,normalize(mix(up,tw,smoothstep(.5,.0,r))),normalize(mix(up,n,smoothstep(.0,.01,md))),rd,L,px,.05+.95*S,vec3(.003,.006,.012),smoothstep(.020,.045,md),sea);
   // white water where the sea climbs
   float f=smoothstep(.45,.75,T(vec3(an*3.,length(p)*46.,.3)).r*.6+T(vec3(an*11.,length(p)*130.,.7)).g*.4)*smoothstep(.022,.080,md);f=clamp(f*.35+smoothstep(.008,.001,cb)+.5*smoothstep(.55,.72,T(vec3(an*7.,md*19.,.6)).r)*smoothstep(.02,.05,md),0.,1.);c=mix(c,vec3(.66,.72,.76)*(SUN*max(dot(n,L),0.)*S*.75+AIR*.07),f*.85);}
  else if(cb*.5<mm*.5){vec3 n=nor(p,max(px*.8,.00005));strand(p,id,uv);float st=T(p*90.+id).r;float kk=abs(fract(p.y*140.+id*.618)-.5)/140.;vec3 al=mix(vec3(.17,.155,.145),vec3(.31,.28,.24),smoothstep(.3,.7,st));al=mix(al,vec3(.44,.35,.24),smoothstep(.0010,.0007,kk)*step(.55,h1(vec3(floor(p.y*140.+id*.618),id,1.))));float S=sha(p+n*.0012,L);vec3 H=normalize(L-rd);c=al*(SUN*max(dot(n,L),0.)*S+vec3(.006,.008,.012)+earth*(.5-.5*n.y)*.7)+SUN*.55*S*pow(max(dot(n,H),0.),26.)*max(dot(n,L),0.);}
  else{vec3 n=nor(p,max(px*.8,.0002)),z=q/length(q);float S=sha(p+n*.002,L);vec3 al=mix(vec3(.115,.105,.098),vec3(.30,.285,.265),smoothstep(.40,.62,T(z*.9+.2).r*.6+T(z*4.).g*.4))*(.8+.4*T(z*23.).r);c=al*(SUN*max(dot(n,L),0.)*S*1.1+earth*(.5-.5*n.y)*.8+vec3(.002));}
  // the air near the ground, also in front of the foot of the chain
  float hgt=length(p)-1.;if(wd>.002&&hgt<.05){float k=exp(-hgt/.010)*.8;c=mix(c,AIR*.32*smoothstep(-.1,.2,dot(normalize(p),L)),k);}}
 if((!hit||t>b)&&b>0.&&im>1.){float k;vec3 l=limb(im-1.,normalize(ro+rd*b),L,1.,k);c+=l;a=max(a,min(k,1.)*.6);}
 // spray where the sea meets the threads: it stands in the air, also outside of them
 {vec3 F0=vec3(0.,1.12,0.);float tc=dot(F0-ro,rd),R0=.13;if(length(ro+rd*tc-F0)<R0&&tc-R0<(hit?t:1e9)){float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),st=2.*R0/44.,tr=1.;vec3 s=vec3(0.);for(int i=0;i<44;i++){float x=tc-R0+(float(i)+j)*st;if(hit&&x>t)break;vec3 p=ro+rd*x;float r=length(p.xz),y=p.y-1.,an=atan(p.z,p.x)+y*22.;vec3 w=vec3(cos(an)*r,y*.5,sin(an)*r);float n=T(w*7.).r*.5+T(w*19.).g*.3+T(w*53.).r*.2,dn=smoothstep(.44,.66,n+.30*exp(-sq((r-.022-.35*max(.105-y,0.))/.012))-.13)*smoothstep(.030,.095,y)*exp(-max(y-.09,0.)/.028)*smoothstep(.062,.022,r);float q=1.-exp(-dn*st*48.);s+=tr*q*(vec3(.80)*SUN*(.16+.30*smoothstep(-.03,.03,dot(p.xz,normalize(L.xz))))+AIR*.07);tr*=1.-q;}c=c*tr+s;a=max(a,1.-tr);}}
 return vec4(c,clamp(a,0.,1.));}`;
export const HEROES = {
  leaves: async (ctx) => {
    const R = 6e4, F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.9, .35, .2)), C = V(0, -1.20 * R, 0), sun = V(.45, .72, -.55).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 72, near: 2, sun, lum: 1.4, sunC: '#fff1dc' }), c = orbit(S);
    const q = field(S, LEAF, { uC: { value: C }, uR: { value: R }, uF: { value: new THREE.Matrix3().setFromMatrix4(F.clone().transpose()) } });
    const s = await S.ship('exu', 'P', 'role5', V(-1100, -500, -5200), V(.6, .05, -.8));
    return film(S, c, 60, 10, (t) => { q.u.uT.value = t; s.burn(.6, t); s.step?.(t); c.set(V(0, 0, 0), 0, .23, 10, .06); }); },
  chain: async (ctx) => {
    const R = 6e4, F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, .5, -.06)), P = V(.10, 1.012, .47), C = P.clone().multiplyScalar(-R).applyMatrix4(F), sun = V(-.80, .34, .22).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 70, near: 2, sun, lum: 5, sunC: '#fff1dc' }), c = orbit(S);
    field(S, CHAIN, { uC: { value: C }, uR: { value: R }, uF: { value: new THREE.Matrix3().setFromMatrix4(F.clone().transpose()) } });
    const s = await S.ship('exu', 'P', 'role5', V(-1500, 700, -5200), V(.6, .05, -.8));
    return film(S, c, 60, 10, (t) => { s.burn(.6, t); s.step?.(t); c.set(V(0, 0, 0), .56, -.42, 10, 0); }); },
};
