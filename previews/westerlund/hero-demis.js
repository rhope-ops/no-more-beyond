// Four directions for the look of the Demiurges, one hero picture each. Not on the page: the Maintainer chooses first. Run them with tools of the session or import HEROES in a film.
// Each one is matter and light that the graphics card works out for each pixel, with true depth, so ships and people of the game can stand in it.
import { THREE, V, col, orbit, planet, rnd, rocks, rockGeo, rockAt, stone, volume, NOISE } from './show-sky-kit.js';
import { DARK, film, set } from './show-sky-gate-kit.js';
import { JOVE, CLOUDS } from './fx-planet.js';

// a picture that is worked out for each pixel. body: GLSL with vec4 hero(vec3 ro, vec3 rd, inout float depth): colour times cover, cover. depth: distance along the ray, for the things of the scene
export function field(S, body, uniforms = {}, o = {}) {
  const u = { uN: { value: volume() }, uE: { value: S.w.cube }, uI: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uO: { value: V() }, uSun: { value: S.w.sun }, uT: { value: 0 }, ...uniforms };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'uniform mat4 uI;varying vec3 vR;void main(){vec4 a=uI*vec4(position.xy,-1.,1.),b=uI*vec4(position.xy,1.,1.);vR=b.xyz/b.w-a.xyz/a.w;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform samplerCube uE;uniform vec3 uO,uSun;uniform mat4 uVP;uniform float uT;varying vec3 vR;${NOISE}${body}
void main(){float D=1e9;vec4 c=hero(uO,normalize(vR),D);if(!(dot(c,vec4(1.))<1e5))c=vec4(0.);if(c.a<.002&&dot(c.rgb,vec3(1.))<.0005)discard;gl_FragColor=c;if(D<1e8){vec4 q=uVP*vec4(uO+normalize(vR)*D,1.);gl_FragDepth=clamp(q.z/q.w*.5+.5,0.,1.);}else gl_FragDepth=.9999999;}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), im = new THREE.Matrix4(); q.own = true; q.frustumCulled = false; q.renderOrder = o.order ?? -.5; S.scene.add(q);
  q.onBeforeRender = (r, s, cam) => { u.uO.value.setFromMatrixPosition(cam.matrixWorld); im.extractRotation(cam.matrixWorld); u.uI.value.multiplyMatrices(im, cam.projectionMatrixInverse); u.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); m.uniformsNeedUpdate = true; }; q.u = u; return q; }

// ---------- A. Worlds as the material: a ring of ice, plaited in three strands, exact all the way round a giant
const TWINE = `const float K=46.,R0=1.86,A=.037,B=.0017,W=.0220;
vec2 mid(float a,float i){float p=a*K+i*2.0943951;return vec2(R0+A*sin(p),B*sin(2.*p));}`;
const BRAID = `uniform vec3 uC;uniform float uR;uniform mat3 uF;${TWINE}
// one strand is a thin sheet of ice. q: place across it, -1 to 1. s: place along it. px: width of a pixel in radii of the world. gives: colour, depth of matter
float oct(vec2 u,float f,float l,float k,float px){float v=smoothstep(.85,.22,px*f*1.6);return v<=0.?0.:(T(vec3(u.x*f*.25+k,u.y*f*.25/l,k*.37)).r-.5)*v;}
vec4 ice(float q,float s,float id,float px){vec2 u=vec2(q*W,s);float k=id*.31+.1;
 float a=oct(u,90.,60.,k,px),b=oct(u,420.,130.,k+.2,px),c=oct(u,1700.,220.,k+.5,px),d=oct(u,6500.,260.,k+.7,px),e=oct(u,24000.,200.,k+.9,px);
 float n=a*1.0+b*1.05+c*.8+d*.65+e*.55;
 // waves that a small moon leaves: they get shorter outward
 float w=(q+.15)*3.,wv=q>-.15&&q<.55?sin(w*w*70.+w*24.)*exp(-w*1.3)*smoothstep(.5,.1,px*2400.):0.;
 float t=.55+n*3.9+wv*.5;
 // two empty lanes, and a sharp edge
 t*=1.-.97*smoothstep(.030+px/W,.022,abs(q-.62-.004*sin(s*9.)))/(1.+px/W*40.);t*=1.-.85*smoothstep(.013+px/W,.008,abs(q+.44))/(1.+px/W*70.);float ed=1.-abs(q)+oct(u,300.,30.,k+.3,px)*.05;t*=smoothstep(0.,.05+px/W,ed);t*=mix(1.,.38,smoothstep(.2,.9,-q));
 // clumps in lines, as near ice pulls near ice
 float cl=oct(vec2(u.x+u.y*.35,u.y-u.x*.4),2600.,7.,k+.4,px)*1.6+oct(vec2(u.x+u.y*.35,u.y-u.x*.4),9000.,5.,k+.6,px)*1.4+oct(u*1.,30000.,2.,k,px)*1.2;t*=max(1.+cl*3.4,.04);float gr=0.;for(int m=0;m<2;m++){float g=m==0?2600.:7200.,f=smoothstep(.28,.08,px*g);if(f<=0.)continue;vec2 v=vec2(u.x*g,u.y*g),ce=floor(v),z=fract(v)-.5-(vec2(h1(vec3(ce,k+1.)),h1(vec3(ce,k+2.)))-.5)*.6;float h=h1(vec3(ce,k+3.)),R=.06+.20*h*h*h;float l=length(z);gr+=f*step(.45,h)*(smoothstep(R,R*.6,l)*(.6+z.x/R*.9)*2.2-.7*smoothstep(R*1.5,R*.7,length(z+vec2(R*1.4,0.))));}t*=max(1.+gr,.1);
 vec3 col=mix(vec3(.90,.86,.79),vec3(.66,.52,.40),smoothstep(-.12,.16,a+b*.5));col=mix(col,vec3(.55,.53,.52),smoothstep(.05,.25,c+oct(u,60.,40.,k+.8,px)));t=max(t,0.)*1.25;float wing=max(abs(q)-.97,0.);t=mix(t,.055*exp(-wing*7.)*(1.+n*3.),smoothstep(.97,1.,abs(q)));return vec4(col,max(t,0.));}
float sheet(vec3 p,float i,out float q,out float a){a=atan(p.z,p.x);vec2 m=mid(a,i);q=(length(p.xz)-m.x)/W;return p.y-m.y-B*.35*q*cos(a*K+i*2.0943951);}
// how much light of the sun arrives at p, past the other strands and the world
float light(vec3 p,vec3 L,float me){float bl=dot(p,L);float s=bl<0.?smoothstep(.985,1.012,length(p-L*bl)):1.;if(s<=0.)return 0.;float tt=0.;for(int i=0;i<3;i++){if(abs(float(i)-me)<.5)continue;float q,a,h0,h1,q1,a1;float T1=(B*3.8)/max(abs(L.y),.05);h0=sheet(p,float(i),q,a);float t0=0.;for(int k=1;k<=8;k++){float t=T1*float(k)/8.;h1=sheet(p+L*t,float(i),q1,a1);if(h0*h1<0.){float f=t0+(t-t0)*h0/(h0-h1);sheet(p+L*f,float(i),q,a);if(abs(q)<1.)tt+=ice(q,a*R0,float(i),.0006).a*exp(-f/(B*7.))*.8;}h0=h1;t0=t;}}return s*(.12+.88*exp(-tt/.34));}
vec4 hero(vec3 o,vec3 d,inout float D){vec3 ro=uF*(o-uC)/uR,rd=uF*d,L=uF*uSun;vec3 c=vec3(0.);float tr=1.,b=-dot(ro,rd),cc=dot(ro,ro)-1.,h=b*b-cc,tp=h>0.&&b>0.?b-sqrt(h):1e9,PX=length(fwidth(d));
 float H=B*1.5,ry=abs(rd.y)<1e-5?1e-5:rd.y,t0=(-H-ro.y)/ry,t1=(H-ro.y)/ry;if(t0>t1){float x=t0;t0=t1;t1=x;}t0=max(t0,0.);float Ro=R0+A+W*1.6,qa=dot(rd.xz,rd.xz),qb=dot(ro.xz,rd.xz),qc=dot(ro.xz,ro.xz)-Ro*Ro,z=qb*qb-qa*qc;if(z<0.)return vec4(0.);t0=max(t0,(-qb-sqrt(z))/qa);t1=min(min(t1,(-qb+sqrt(z))/qa),tp);if(t0>=t1)return vec4(0.);
 float t=t0,Ri=R0-A-W*1.6;vec3 h0,q0;float a;bool on=false;float cs=dot(rd,L),ph=.60+.55*sq(max(-cs,0.))+.25*pow(max(cs,0.),5.);
 for(int i=0;i<520;i++){if(tr<.01)break;vec3 p=ro+rd*t;float r=length(p.xz);if(r<Ri){float w=dot(p.xz,rd.xz),k=w*w-qa*(r*r-Ri*Ri);float n=t+max((-w+sqrt(max(k,0.)))/qa,1e-4);if(n>=t1)break;t=n;on=false;continue;}
  vec3 h1,q1;for(int k=0;k<3;k++){float qq;h1[k]=sheet(p,float(k),qq,a);q1[k]=qq;}float st=clamp(min(.011,(t1-t0)*.10),.0006,.011);
  if(on){vec3 hit=vec3(1e9);for(int k=0;k<3;k++)if(h0[k]*h1[k]<0.){float x0=t-uStep,x1=t,y0=h0[k],qq;for(int m=0;m<5;m++){float x=mix(x0,x1,.5),y=sheet(ro+rd*x,float(k),qq,a);if(y*y0>0.){x0=x;y0=y;}else x1=x;}float ye=sheet(ro+rd*x1,float(k),qq,a);hit[k]=mix(x0,x1,clamp(y0/(y0-ye+1e-12),0.,1.));}
   for(int n=0;n<3;n++){int k=hit.x<=hit.y&&hit.x<=hit.z?0:hit.y<=hit.z?1:2;float x=hit[k];if(x>1e8||x>t1)break;hit[k]=1e9;vec3 P=ro+rd*x;float id=float(k),qq,aa;sheet(P,id,qq,aa);if(abs(qq)>1.55)continue;
    // which way the sheet leans here
    float pa=aa*K+id*2.0943951,rr=length(P.xz);vec3 er=vec3(P.x,0.,P.z)/rr,et=vec3(-er.z,0.,er.x);float ds=(B*2.*cos(2.*pa)-B*.35*(qq*sin(pa)+A/W*cos(pa)*cos(pa)))*K/rr,dr=B*.35*cos(pa)/W;vec3 N=normalize(vec3(0.,1.,0.)-er*dr-et*ds);
    float mu=max(abs(dot(N,rd)),.02),m0=dot(N,L),v0=max(abs(m0),.02),px=x*PX;vec4 M=ice(qq,aa*R0,id,px/sqrt(mu)*.8);float ta=M.a,O=1.-exp(-ta/mu),I;
    if(m0*dot(N,rd)<0.)I=v0/(v0+mu)*(1.-exp(-ta*(1./v0+1./mu)));else{float df=mu-v0;df=abs(df)<.004?.004:df;I=v0/df*(exp(-ta/mu)-exp(-ta/v0));}
    float s=light(P,L,id);vec3 pl=normalize(-P);vec3 C=M.rgb*(vec3(1.,.95,.88)*uK*abs(I)*ph*s+(vec3(.50,.38,.26)*.05*max(dot(-pl,L)+.25,0.)+vec3(.010,.013,.020))*O);c+=tr*C;tr*=1.-O;if(D>1e8&&tr<.5)D=x*uR;}}
  h0=h1;on=true;uStep=st;if(t>=t1)break;t=min(t+st,t1+1e-5);}
 return vec4(c,1.-tr);}`.replaceAll('uStep', 'gSt').replace('float oct(', 'uniform float uK;float gSt=0.;float oct(');
// the shadow of the braid on the world. In surf of planet(): n is the way up
const SHADE = (m) => { const e = m.elements, v = (i) => `vec3(${[e[i], e[i + 1], e[i + 2]].map((x) => x.toFixed(6))})`; return `{vec3 X=${v(0)},Y=${v(4)},Z=${v(8)};vec3 np=vec3(dot(n,X),dot(n,Y),dot(n,Z)),L=vec3(dot(uSun,X),dot(uSun,Y),dot(uSun,Z));float t=-np.y/L.y;if(t>0.&&dot(n,uSun)>0.){vec3 P=np+L*t;float r=length(P.xz),a=atan(P.z,P.x),o=1.,w=fwidth(r)+.0025;for(int i=0;i<3;i++){float q=abs(r-R0-A*sin(a*K+float(i)*2.0943951))-W;o*=1.-.78*smoothstep(w,-w,q);}alb*=o;}}`; };
// ---------- B. Deep age: a wall round a plain, 28 km across. Its folds, floors, bays and doors are one height over the wall, worn by wind; dust lies on what looks up
const WALL = `uniform vec3 uLP[3],uLD[3];uniform float uLK[3];uniform vec2 uCn;const float RW=14000.;
float box1(float f,float a,float b,float e){return smoothstep(a-e,a+e,f)*smoothstep(b+e,b-e,f);}
// how far the wall comes out at s (along) and y (up). wear: 0 whole, 1 gone. fine: 0 only the large form
float wear(vec2 u){return smoothstep(.47,.60,T(vec3(u/vec2(15000.,9000.),.3)).r*.6+T(vec3(u/vec2(3100.,2300.),.7)).g*.3+T(vec3(u/700.,.1)).r*.1);}
float out0(vec2 u){float a=u.x/2300.+.35*sin(u.y/2100.+u.x/5200.)+(T(vec3(u.x/21000.,u.y/30000.,.5)).r-.5)*3.;float f=abs(sin(a*3.14159));return 420.*pow(f,.55)+150.*sin(u.y/1500.+u.x/4000.)-.16*u.y;}
float gP=0.;
// a row of slots, each like a lens on its point. P: height of a row, Q: width of a slot. gives: how open, and which one in id
float slot(vec2 u,float P,float Q,float wide,float k,out float id){float y=u.y/P,i=floor(y),x=u.x/Q+fract(i*.5)+k*.31+.18*sin(i*2.3+k),c=floor(x);id=h1(vec3(c,i,k));float f=(fract(y)-.06)/.88,h=.55+.45*fract(id*7.3),g=clamp((f-(1.-h)*fract(id*3.7))/h,0.,1.),w=wide*(.55+.45*fract(id*5.1))*pow(sin(g*3.14159),.62);float e=max(.045,gP/Q);return smoothstep(w+e*.2,w-e,abs(fract(x)-.5))*step(.0005,w);}
float relief(vec2 u,float fine){float w=clamp(wear(u)+.75*smoothstep(2300.,4600.,u.y)*smoothstep(.40,.56,T(vec3(u/2600.,.9)).r),0.,1.),k=1.-w,o=0.;vec2 v=u+vec2(26.*sin(u.y/310.+u.x/900.),90.*(T(vec3(u.x/16000.,.2,.6)).r-.5)*2.);float a,b,c;
 float s1=slot(v,262.,64.,.40,1.,a);s1*=step(.16,a);o-=(26.+34.*fract(a*9.1))*s1*k;o+=9.*k*smoothstep(.0,.06,fract(v.y/262.))*smoothstep(.13,.07,fract(v.y/262.));
 float f2=smoothstep(29.*.30,29.*.10,gP);if(f2>0.){float s2=slot(v,31.,7.9,.36,2.,b)*step(.30+.4*w,b);o-=(2.6+5.*fract(b*11.))*s2*k*f2;o-=.9*k*f2*smoothstep(.05,.0,abs(fract(v.y/31.)-.03));if(fine>.5){float s3=slot(v,4.6,1.5,.34,3.,c)*step(.42,c)*(1.-s2);o-=.55*s3*k*smoothstep(1.4,.4,gP);}}
 float g=T(vec3(u/340.,.4)).r-.5,g2=T(vec3(u/61.,.8)).g-.5;o+=(g*60.+g2*15.)*(.14+w)-60.*w;if(fine>.5)o+=(T(vec3(u/11.,.2)).r-.5)*(.8+3.4*w)*smoothstep(4.,1.,gP)+(T(vec3(u/2.3,.6)).g-.5)*(.2+.7*w)*smoothstep(1.,.3,gP);return o;}
float rim(float s){return 4700.+(T(vec3(s/26000.,.1,.2)).r-.5)*5200.+(T(vec3(s/5200.,.5,.9)).g-.5)*1500.+(T(vec3(s/900.,.3,.4)).r-.5)*260.;}
float dune(vec2 x){return (T(vec3(x/9000.,.3)).r-.5)*220.+(T(vec3(x/1900.,.6)).g-.5)*46.+(T(vec3(x/310.,.1)).r-.5)*6.;}
vec2 onW(vec3 p,out float d){vec2 q=p.xz-uCn;float r=length(q);d=RW-r;return vec2(atan(q.y,-q.x)*RW,p.y);}
float rub(vec2 x,float P,float den){vec2 g=floor(x/P),f=fract(x/P)-.5;float a=h1(vec3(g,P));if(a>den)return 0.;vec2 q=f-(vec2(h1(vec3(g,3.)),h1(vec3(g,5.)))-.5)*.5;float R=.10+.22*fract(a*37.);float l=length(q*vec2(1.,1.+.8*fract(a*91.)))/R;return P*R*.8*sqrt(max(1.-l*l,0.));}
float ground(vec3 p,float d){float n=exp(-max(d-430.,0.)/400.),h=dune(p.xz)+520.*n*(.35+1.1*T(vec3(p.xz/6100.,.8)).r);if(gP<4.){float k=.015+.42*n*n*n;h+=rub(p.xz+9.,19.,k)*.9+(gP<1.2?rub(p.xz+3.,5.3,k*1.2)*.8:0.);vec2 z=p.xz+vec2(T(vec3(p.xz/210.,.3)).r,T(vec3(p.xz/210.,.8)).g)*90.;h+=smoothstep(4.,1.,gP)*(1.1*(1.-abs(sin(dot(z,vec2(.055,.026))))) +.22*(1.-abs(sin(dot(z,vec2(.31,.13))))));}return p.y-h;}
float map(vec3 p,float fine){float d;vec2 u=onW(p,d);float w=d-out0(u)-relief(u,fine)+max(0.,0.);float top=p.y-rim(u.x);w=max(w*.62,top*.6);return min(w,ground(p,d)*.8);}
vec3 nor(vec3 p,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*map(p+k.xyy*e,1.)+k.yyx*map(p+k.yyx*e,1.)+k.yxy*map(p+k.yxy*e,1.)+k.xxx*map(p+k.xxx*e,1.));}
vec3 SKY(vec3 d){float h=max(d.y,0.),s=max(dot(d,uSun),0.);vec3 c=mix(vec3(.150,.088,.056),vec3(.010,.013,.022),pow(min(h*1.9,1.),.55));c+=vec3(1.,.50,.22)*(pow(s,6.)*.12+pow(s,60.)*.35)*exp(-h*3.);return c;}
float marchS(vec3 p,vec3 l,float m,float k){float s=1.,t=m*.012;for(int i=0;i<22;i++){float h=map(p+l*t,0.);s=min(s,k*h/t);if(s<.01)break;t+=clamp(h,m*.012,m*.12);if(t>m)break;}return clamp(s,0.,1.);}
vec3 lamps(vec3 p,vec3 n,float sh){vec3 c=vec3(0.);for(int i=0;i<3;i++){vec3 l=uLP[i]-p;float r=length(l);l/=r;float a=dot(-l,uLD[i]),cone=smoothstep(.90,.985,a)+.06*smoothstep(.3,.9,a);if(cone<.002)continue;float w=max(dot(n,l),0.);if(w>0.&&sh>.5)w*=marchS(p+n*.6,l,r*.96,24.);c+=vec3(1.,.93,.82)*cone*w*uLK[i]/(r*r+2e3);}return c;}
vec4 hero(vec3 o,vec3 d,inout float D){float t=2.,px=length(fwidth(d)),h=0.;bool hit=false;for(int i=0;i<330;i++){vec3 p=o+d*t;gP=t*px;h=map(p,t<5200.?1.:0.);if(h<t*px*.35){hit=true;break;}t+=max(h*.72,t*px*.3);if(t>42000.||(p.y>8200.&&d.y>0.))break;}
 vec3 sky=SKY(d),c=sky;float al=1.;
 if(hit){D=t;vec3 p=o+d*t;float dd;vec2 u=onW(p,dd);float isG=step(ground(p,dd)*.8,h+.5+t*px);vec3 n=normalize(nor(p,max(t*px*1.,.15))+.7*nor(p,max(t*px*4.,1.)));float w=wear(u);
  float bed=T(vec3(u.x/9000.,(u.y+90.*T(vec3(u.x/16000.,.2,.6)).r)/520.,.3)).r,bd2=T(vec3(u.x/2600.,u.y/61.,.7)).g;vec3 st=mix(vec3(.085,.062,.055),vec3(.24,.155,.105),smoothstep(.36,.64,bed*.65+bd2*.35));st=mix(st,vec3(.055,.060,.066),smoothstep(.54,.68,bd2)*.7);st*=.62+.8*T(vec3(u/37.,.2)).r*(.6+.8*T(vec3(u/5.,.9)).g);st*=mix(1.,.7,smoothstep(.55,.75,T(vec3(u.x/120.,u.y/2600.,.4)).r)); // streaks of old water
  vec3 du=mix(vec3(.36,.25,.17),vec3(.58,.45,.33),smoothstep(.36,.62,T(vec3(p.xz/800.,.4)).r*.5+T(vec3(p.x/60.,p.z/420.,.2)).g*.5));float lie=max(isG,smoothstep(.52,.80,n.y+(T(vec3(u/19.,.7)).r-.5)*.4)*.92);if(isG>.5){float rp=sin(dot(p.xz,vec2(.9,.43))/2.1+T(vec3(p.xz/90.,.2)).r*22.);n=normalize(n+vec3(.9,0.,.43)*rp*.05*smoothstep(3.,.8,t*px*3.));}vec3 al2=mix(st,du,lie);
  // light: the sun over the far rim, the lamps, the sky. The deep places are dark
  float ao=clamp(map(p+n*3.,1.)/2.2,0.,1.)*.5+clamp(map(p+n*26.,0.)/18.,0.,1.)*.3+clamp(map(p+n*160.,0.)/110.,0.,1.)*.2;
  float k=uSun.y/length(uSun.xz);vec2 q=p.xz-uCn,l2=normalize(uSun.xz);float bb=dot(q,l2),tt=-bb+sqrt(max(bb*bb-dot(q,q)+RW*RW,0.));float at=(rim(atan((q+l2*tt).y,-(q+l2*tt).x)*RW)-tt*k);float su=smoothstep(-60.,90.,p.y-at);if(su>0.)su*=max(dot(n,uSun),0.);if(su>0.)su*=marchS(p+n*3.,uSun,2400.,14.);
  c=al2*(vec3(1.,.56,.29)*su*3.6+lamps(p,n,1.)+ao*(vec3(.105,.125,.175)*(.35+.65*n.y)+vec3(.13,.075,.045)*max(dot(n,normalize(vec3(uSun.x,.25,uSun.z))),0.)));}
 // air with dust: the far wall goes into it, and the lamps show in it
 float T1=hit?t:4.2e4,hz=exp(-max(o.y,0.)/2600.),k0=d.y/2600.,od=1.1e-4*hz*(abs(k0)>1e-7?(1.-exp(-min(k0*T1,40.)))/k0:T1);vec3 hc=SKY(normalize(vec3(d.x,max(d.y,0.)*.35+.02,d.z)))*1.05;c=mix(hit?hc:c,c,exp(-od));
 float j=h1(vec3(gl_FragCoord.xy,3.)),M=min(T1,2600.),sl=M/64.;vec3 vb=vec3(0.);for(int i=0;i<64;i++){vec3 p=o+d*((float(i)+j)*sl);float m=.4+1.3*T(vec3(p/420.)).r*T(vec3(p/97.)).g*2.;for(int n=0;n<3;n++){vec3 l=p-uLP[n];float r=length(l),a=dot(l/r,uLD[n]);vb+=vec3(1.,.90,.76)*smoothstep(.93,.99,a)*m*uLK[n]/(r*r+3e3);}}c+=vb*sl*2.6e-5;
 return vec4(c,1.);}`;
// ---------- C. Thread and weave: one surface with no edge inside, made only of threads. Its cells get smaller toward the middle without end. Light goes through; where two layers cross, the pattern moves as you move
const VEIL = `uniform vec3 uC;uniform float uR;uniform mat3 uF;const float N=4.;
vec3 warp(vec3 p){float r=length(p.xz)+1e-5,l=log(r);return vec3(l*N,(atan(p.z,p.x)+l*.55)*N,p.y/r*N*(1.-.25*p.y/r));}
float gy(vec3 q){return sin(q.x)*cos(q.y)+sin(q.y)*cos(q.z)+sin(q.z)*cos(q.x)-.18*sin(q.x*.37+1.);}
float F(vec3 p){return gy(warp(p));}
// threads: iso lines of v, each px wide in v
float lin(float v,float w,float px){float f=abs(fract(v)-.5);float a=clamp((w*.5-(.5-f))/max(px,1e-4)+.5,0.,1.);return mix(a,w,smoothstep(.35,1.1,px));}
float bound(vec3 p,vec3 q,float e){float r=length(p.xz);return smoothstep(1.,.99,r+e*.16)*smoothstep(3.3,3.24,abs(q.z)+e*.55)*smoothstep(.012,.03,r);}
// one family of threads. v: across, l: along. Each thread has its own weight and end; some places are thin, some are gathered in cords. gives how much they cover
float weave(float v,float l,float n,float k,float px,vec3 p,vec3 q){v+=(T(vec3(v*.11,l*.07,k)).r-.5)*1.2/n*8.;float x=v*n,i=floor(x),h=h1(vec3(i,k,1.)),h2=h1(vec3(i,k,2.)),b=bound(p,q,h*h*h*.55+.35*T(vec3(i*.013,l*.05,k)).r);float w=.16+.20*h2*h2,den=smoothstep(.34,.60,T(vec3(v*.23,l*.045,k+.3)).r*.7+T(vec3(v*.9,l*.11,k+.6)).g*.3);w*=.45+1.2*den;
 float a=lin(x+(T(vec3(i*.17,l*.5,k)).r-.5)*.25,w,px*n);float y=v*n/11.,c=floor(y),g=h1(vec3(c,k,5.)),cw=.10*g*g*(1.+.5*sin(l*3.+g*9.));a=1.-(1.-a)*(1.-lin(y+(T(vec3(c*.31,l*.21,k)).g-.5)*.8,cw,px*n/11.)*step(.35,g));return clamp(a*b,0.,1.);}
vec4 hero(vec3 o,vec3 d,inout float D){vec3 ro=uF*(o-uC)/uR,rd=uF*d,L=uF*uSun;float b=dot(ro,rd),c0=dot(ro,ro)-2.1,z=b*b-c0;if(z<0.)return vec4(0.);float t0=max(-b-sqrt(z),0.),t1=-b+sqrt(z),t=t0,PX=length(fwidth(d));vec3 c=vec3(0.);float tr=1.,f0=0.;bool on=false;float st=.01;
 float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));t+=j*.004;
 for(int i=0;i<340;i++){if(t>t1||tr<.02)break;vec3 p=ro+rd*t;float r=length(p.xz);if(abs(p.y)>r*.98+.02){t+=max((abs(p.y)-r*.98)*.5,.006);on=false;continue;}float f=F(p);
  if(on&&f*f0<0.){float x0=t-st,x1=t;for(int m=0;m<6;m++){float x=(x0+x1)*.5;if(F(ro+rd*x)*f0>0.)x0=x;else x1=x;}float x=(x0+x1)*.5;vec3 P=ro+rd*x,q=warp(P);float rr=length(P.xz),bd=bound(P,q,0.);
   if(bd>.001){float e=rr*.002;vec2 k=vec2(1.,-1.);vec3 n=normalize(k.xyy*F(P+k.xyy*e)+k.yyx*F(P+k.yyx*e)+k.yxy*F(P+k.yxy*e)+k.xxx*F(P+k.xxx*e));float mu=max(abs(dot(n,rd)),.05);
    // two families of threads, and cables that carry them
    float px=x*PX/rr*N/sqrt(mu)*.9;vec3 gx=vec3(P.x,0.,P.z)/rr,ga=vec3(-gx.z,0.,gx.x),A=normalize(gx+ga*.55+ga),Bv=normalize(ga-vec3(0.,1.,0.));vec3 tA=normalize(cross(n,A)),tB=normalize(cross(n,Bv));
    float u=q.x+q.y,v=q.y-q.z,ca=weave(u,v,88.,.2,px*1.5,P,q),cb=weave(v,u,76.,.7,px*1.5,P,q)*.8,thick=mix(1.,2.6,sq(1.-mu));ca=1.-pow(1.-min(ca,.999),thick);cb=1.-pow(1.-min(cb,.999),thick);
    // shade of the other layers
    float sh=1.,ls=rr*.10,lt=ls*.35,h0=F(P+L*lt*.5);for(int m=0;m<12;m++){vec3 Q=P+L*lt;float h=F(Q);if(h*h0<0.)sh*=1.-.40*bound(Q,warp(Q),.3);h0=h;lt+=ls;ls*=1.12;}
    vec3 I=vec3(0.);float co=0.;for(int m=0;m<2;m++){vec3 T0=m==0?tA:tB;float cv=m==0?ca:cb*(1.-ca),tl=dot(T0,L),te=dot(T0,rd),dv=te-tl,df=sqrt(max(1.-tl*tl,0.)),fw=.42+.6*pow(max(dot(rd,L),0.),6.);float sp=exp(-sq(dv/.05))*2.4+exp(-sq(dv/.22))*.45;vec3 hue=mix(vec3(1.),.5+.5*cos(6.283*(dv*2.2+vec3(.02,.20,.42))),.38);I+=cv*(vec3(1.,.95,.87)*(df*fw*.20+sp*hue)*sh+vec3(.014,.020,.032)+vec3(.055,.105,.150)*sq(max(dot(n*sign(-dot(n,rd)),normalize(uF*vec3(-.35,-.75,.1)))*.6+.4,0.)));co+=cv;}
    co=min(co,1.);c+=tr*I*uK*vec3(.80,.86,.90);tr*=1.-min(co*1.05,.96);if(D>1e8&&tr<.5)D=x*uR;}}
  f0=f;on=true;st=clamp(abs(f)*r*.085,r*.012,r*.05)+.0006;t+=st;}
 return vec4(c,1.-tr);}`.replace('uniform vec3 uC;', 'uniform float uK;uniform vec3 uC;');
// ---------- D. A material that no one knows: dark metal, smooth as a liquid, that stands where a force holds it. The sky in it is not the sky above it. Dust of a billion years lies round it and not on it
const STAND = `const vec2 TIP=vec2(170.,-900.);uniform vec3 uLP[2],uLD[2];float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float land(vec2 x,float fine){float h=(T(vec3(x/5200.,.3)).r-.5)*240.+(T(vec3(x/900.,.6)).g-.5)*34.+(T(vec3(x/170.,.1)).r-.5)*5.;for(int k=0;k<3;k++){float P=k==0?760.:k==1?190.:52.;vec2 g=floor(x/P+float(k)*.37),f=fract(x/P+float(k)*.37)-.5;float a=h1(vec3(g,float(k)+2.));vec2 q=f-(vec2(h1(vec3(g,7.)),h1(vec3(g,9.)))-.5)*.5;float R=.08+.17*a*a,l=length(q)/R;if(a>.35)h+=P*R*.20*(l<1.?(l*l-1.)*.9+.35*l*l:.35*exp(-(l-1.)*3.2));}
 float r=length(x);h=mix(h,-14.+9.*T(vec3(x/700.,.5)).r,smoothstep(1900.,350.,length(x-TIP))*.93);{float k=length(x-TIP);h+=(2.6*sin(k*.115)+1.6*sin(k*.115)*sin(atan(x.y-TIP.y,x.x-TIP.x)*18.))*exp(-k/330.)*smoothstep(8.,70.,k);}h+=smoothstep(6000.,16000.,r)*1500.*pow(T(vec3(x/21000.,.7)).a,3.);if(fine>.5)h+=(T(vec3(x/23.,.4)).r-.5)*.6+(T(vec3(x/5.,.7)).g-.5)*.10;return h;}
// the metal: a drop, 5 km long, that has been about to fall since before there were people. Its point stands some metres above the dust
float body(vec3 p){vec3 q=p-vec3(900.,1290.,-1350.),R=vec3(2500.,640.,1500.);float k0=length(q/R),k1=length(q/(R*R)),d=k0*(k0-1.)/k1,r=length(p.xz-TIP);if(q.y<0.){float s=sqrt(r*r+700.)-26.;d-=640.*exp(-s/125.)*.55+640.*exp(-s/330.)*.45;}d-=3.*sin(r*.012)*exp(-r/1500.);return d*mix(.75,.42,smoothstep(1000.,500.,r)*smoothstep(1100.,800.,p.y));}
float map(vec3 p,float fine){return min(body(p),(p.y-land(p.xz,fine))*.75);}
vec3 nb(vec3 p,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*body(p+k.xyy*e)+k.yyx*body(p+k.yyx*e)+k.yxy*body(p+k.yxy*e)+k.xxx*body(p+k.xxx*e));}
vec3 nl(vec3 p,float e){float h=land(p.xz,1.);return normalize(vec3(h-land(p.xz+vec2(e,0.),1.),e,h-land(p.xz+vec2(0.,e),1.)));}
vec3 SKY(vec3 d){float s=max(dot(d,uSun),0.);vec3 c=vec3(.004,.005,.008)+vec3(.9,.95,1.)*0.;for(int n=0;n<2;n++){float K=n==0?60.:130.;vec3 q=floor(d*K),j=vec3(h1(q+.7),h1(q+3.3),h1(q+8.1))*.6+.2,m=normalize((q+j)/K);float x=dot(d-m,d-m);c+=vec3(.9,.94,1.)*step(.965,h1(q))*exp(-x/5e-7)*(n==0?2.2:.7)*pow(h1(q+5.),5.)*smoothstep(.0,.25,d.y);}c+=vec3(.42,.27,.17)*exp(-max(d.y,0.)*13.)*(.16+.9*pow(s,5.))+vec3(1.,.72,.45)*(pow(s,900.)*7.+pow(s,60.)*.35);return c;}
// the other sky: a full arm of a galaxy, stars that nobody has mapped, and a sun in the wrong place
vec3 OTHER(vec3 d,float px){vec3 k=normalize(vec3(.35,.72,-.60)),e=normalize(vec3(-.62,.20,-.75));float l=dot(d,k),f=fbm(d*3.1+2.*fbm(d*1.7)),g=fbm(d*9.+f*2.);vec3 c=vec3(.004,.006,.010)+mix(vec3(.34,.40,.52),vec3(.95,.74,.50),exp(-sq(l*6.)))*exp(-sq(l*3.4))*smoothstep(.30,.64,f*.6+g*.4)*1.05;c*=1.-.85*smoothstep(.52,.64,fbm(d*5.+7.))*exp(-sq(l*7.));float s=max(dot(d,e),0.);c+=vec3(.80,.90,1.)*(pow(s,2600.)*14.+pow(s,120.)*.25+pow(s,10.)*.05);{vec3 w=normalize(vec3(.30,.46,.84)),nn=normalize(vec3(.35,.80,-.30));float b=dot(d,w),im=sqrt(max(1.-b*b,0.))/.25;if(b>0.){vec3 g=normalize(d-w*b),v=normalize(g*min(im,1.)-w*sqrt(max(1.-im*im,0.)));float li=max(dot(v,e),0.),y=dot(v,nn);float cv=smoothstep(1.+px*3.,1.-px*3.,im);c=mix(c,mix(vec3(.62,.66,.70),vec3(.30,.38,.46),smoothstep(.40,.60,T(vec3(y*1.7,.2,.5)).r))*(li*1.5+.004),cv);c+=vec3(.4,.55,.75)*exp(-max(im-1.,0.)*30.)*(1.-cv)*.25*max(dot(g,e),0.);float rk=dot(d,nn),tt=dot(w,nn)/rk;if(tt>0.){vec3 P=(tt*d-w)/.25;float r=length(P);if(r>1.35&&r<2.35&&(im>1.||tt<b-.24)){float o=smoothstep(.36,.60,T(vec3(r*1.9,.3,.1)).r)*.8+.12;c=mix(c,vec3(.75,.70,.62)*.7,o*smoothstep(1.35,1.4,r)*smoothstep(2.35,2.3,r));}}}}for(int n=0;n<2;n++){float K=n==0?38.:90.;vec3 q=floor(d*K),j=vec3(h1(q+.7),h1(q+3.3),h1(q+8.1))*.6+.2,m=normalize((q+j)/K);float x=dot(d-m,d-m),w=sq(max(px,.0008));c+=vec3(.9,.95,1.)*step(.90,h1(q))*exp(-x/w)*(n==0?1.3:.5)*h1(q+4.)*min(1.,sq(.0009/max(px,.0008)));}return c;}
float sha(vec3 p,vec3 l,float m){float s=1.,t=m*.004;for(int i=0;i<44;i++){float h=map(p+l*t,0.);s=min(s,16.*h/t);if(s<.01)break;t+=clamp(h,m*.004,m*.07);if(t>m)break;}return clamp(s,0.,1.);}
vec3 lamp(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<2;i++){vec3 l=uLP[i]-p;float r=length(l);l/=r;float a=dot(-l,uLD[i]);c+=vec3(1.,.94,.84)*(smoothstep(.93,.99,a)+.03*smoothstep(.2,.9,a))*max(dot(n,l),0.)*1.6e5/(r*r+400.);}return c;}
vec3 soil(vec3 p,vec3 n,float px){vec3 a=mix(vec3(.19,.145,.115),vec3(.35,.275,.215),T(vec3(p.xz/1700.,.4)).r*.6+T(vec3(p.xz/160.,.8)).g*.4);a*=.8+.4*T(vec3(p.xz/7.,.1)).r;float su=max(dot(n,uSun),0.);if(su>0.)su*=sha(p+n*2.,uSun,3600.);return a*(vec3(1.,.74,.50)*su*4.6+lamp(p,n)+vec3(.020,.024,.034)*(.5+.5*n.y));}
vec4 hero(vec3 o,vec3 d,inout float D){float t=1.,px=length(fwidth(d));bool hit=false;vec3 p;for(int i=0;i<460;i++){p=o+d*t;float h=map(p,1.);if(h<t*px*.3){hit=true;break;}t+=max(h*.85,t*px*.25);if(t>5e4||(p.y>3200.&&d.y>0.))break;}
 if(!hit)return vec4(SKY(d),1.);D=t;vec3 c;if(body(p)<(p.y-land(p.xz,1.))*.75){vec3 n=nb(p,max(t*px,.4));
   // standing waves, small and exact, that the force leaves in the skin
   float r=length(p.xz),q1=p.y*.115+atan(p.z,p.x)*9.,fd=smoothstep(.9,.2,t*px*.35);n=normalize(n+fd*.010*vec3(sin(p.x*.19+p.z*.11),sin(p.y*.23+p.x*.05),cos(p.z*.17-p.x*.09)));
   float mu=max(dot(n,-d),0.),fr=.50+.50*pow(1.-mu,5.);vec3 m=reflect(d,n);float curve=length(fwidth(m))+px;vec3 R;bool g=false;float s=3.;vec3 q=p+n*2.;for(int i=0;i<70;i++){vec3 w=q+m*s;float h=map(w,0.);if(h<s*.003){g=true;break;}s+=max(h,1.);if(s>9000.||(m.y>0.&&w.y>3200.))break;}
   if(g){vec3 w=q+m*s;if(body(w)<(w.y-land(w.xz,0.))*.75){vec3 n2=nb(w,3.),m2=reflect(m,n2);m2.y=abs(m2.y);R=OTHER(m2,.004+curve*2.)*.5;}else{m.y=abs(m.y)*.8+.12;R=OTHER(normalize(m),curve)*.8+vec3(.030,.019,.012);}}else R=OTHER(m,curve);
   c=R*fr*vec3(.80,.84,.90);}
 else{vec3 n=nl(p,max(t*px*1.2,.2));c=soil(p,n,px);float r=length(p.xz);}
 float od=1.-exp(-t/52000.);c=mix(c,vec3(.10,.064,.042)*(.3+1.6*pow(max(dot(d,uSun),0.),4.)),od);return vec4(c,1.);}`;
export const HEROES = {
  A: async (ctx) => {
    // the frame of the ring: x out, y up, z along. The eye is at P (in radii of the world) and looks along the ring
    const R = 6e4, F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.03, -.80, .10, 'ZXY')), P = V(2.03, .075, 0), C = P.clone().multiplyScalar(-R).applyMatrix4(F), sun = V(.60, .30, -.76).normalize();
    const S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 46, near: 2, sun, lum: 5, sunC: '#fff1dc' }), c = orbit(S);
    const cc = (a, b, x, y) => ({ uA: { value: col(a) }, uB: { value: col(b) }, uD: { value: col(x) }, uE: { value: col(y) } }); planet(S, { at: C, R, sun, lum: 2.1, size: 1536, map: JOVE({ bands: 15, steps: 26, swirl: .013, storm: '.7,-.3,.5' }), surf: CLOUDS + SHADE(F), head: TWINE, uniforms: cc('#b98d62', '#6f4128', '#ead6b0', '#a4583a'), wrap: .05, atm: .55, air: '#d8b48a', bump: 0, turn: [.10, 1.1, .22], dark: .3 });
    const q = field(S, BRAID, { uC: { value: C }, uR: { value: R }, uK: { value: 2.0 }, uF: { value: new THREE.Matrix3().setFromMatrix4(F.clone().transpose()) } });
    const s = await S.ship('exu', 'P', 'role5', V(330, -355, -2300), V(-.80, .03, -.42));
    return film(S, c, 60, 10, (t) => { q.u.uT.value = t; s.burn(.7, t); s.step?.(t); c.set(V(0, 0, 0), .10, .10, 10); }); },
  B: async (ctx) => {
    const sun = V(.80, .150, -.60).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 50, near: 2, sun, lum: .02, sunC: '#ffb277' }), c = orbit(S);
    const at = V(-20, 560, -1240), way = V(.30, .02, -.95).normalize(), s = await S.ship('exu', 'P', 'role5', at, way, .30), LP = [V(-30, -6, -40), V(10, -8, 0), V(20, -8, -40)].map((v) => v.add(at)), LD = [V(-1, .06, .10), V(-.80, .40, -.55), V(-.55, -.50, -1)].map((v) => v.normalize());
    const q = field(S, WALL, { uCn: { value: new THREE.Vector2(13150, 0) }, uLP: { value: LP }, uLD: { value: LD }, uLK: { value: [6.4e5, 4.6e5, 7e4] } }, { order: -.5 }); void q;
    return film(S, c, 60, 10, (t) => { s.burn(.25, t); s.step?.(t); c.set(V(60, 430, 0), .13, -.17, 10); }); },
  C: async (ctx) => {
    const sun = V(.62, .34, -1).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 40, near: 2, sun, lum: 5, sunC: '#fff1dc' }), c = orbit(S), R = 3.3e4, F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(globalThis.HV || [1.12, .55, -.34]), 'ZXY')), C = V(1.15e4, .35e4, -7.2e4);
    planet(S, { at: V(-9e4, -1.72e5, -1.75e5), R: 1.55e5, sun, lum: 3.4, size: 1536, map: JOVE({ bands: 9, steps: 20, swirl: .012, storm: '.2,.8,.5' }), surf: CLOUDS, uniforms: { uA: { value: col('#5f7f92') }, uB: { value: col('#33505f') }, uD: { value: col('#c3d3d8') }, uE: { value: col('#7d95a0') } }, wrap: .06, atm: .9, air: '#8fb7d8', bump: 0, turn: [.3, 1.1, .2] });
    const q = field(S, VEIL, { uC: { value: C }, uR: { value: R }, uK: { value: .74 }, uF: { value: new THREE.Matrix3().setFromMatrix4(F.clone().transpose()) } }); void q;
    const s = await S.ship('exu', 'P', 'role5', V(-1050, -560, -5200), V(.86, .20, -.35));
    return film(S, c, 60, 10, (t) => { s.burn(.6, t); s.step?.(t); c.set(V(0, 0, 0), 0, 0, 10); }); },
  D: async (ctx) => {
    const sun = V(-.86, .13, -.42).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 52, near: 2, sun, lum: 4, sunC: '#ffc894' }), c = orbit(S), at = V(-150, 205, -640), way = V(.90, .06, -.35).normalize(), s = await S.ship('exu', 'P', 'role5', at, way, .26);
    const q = field(S, STAND, { uLP: { value: [V(0, -8, 0).add(at), V(10, -8, 0).add(at)] }, uLD: { value: [V(.85, .02, -.45).normalize(), V(.62, -.62, -.45).normalize()] } }); void q;
    return film(S, c, 60, 10, (t) => { s.burn(.12, t); s.step?.(t); c.set(V(-260, 46, 700), -.12, -.27, 10); }); },
};
