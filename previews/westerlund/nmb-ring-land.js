// The light of the three ring stations (works-nmb-ring.js): the ground with sea, forest, fields, rivers and cities, the clouds, the air, the dark hull and the sun at the heart. Every surface takes the same light, shadow and air from COMMON.
// The map of the ground is made one time, in small parts (chart), and is then only read. World space: the axis of the ring is y, its middle is 0. The ring turns in this space, the lights stand still.
import { THREE, V, volume, NOISE } from './show-sky-kit.js';
import { LIFE } from './ring-demis.js';
import { R, WIDE, HEART, CITIES, CLOUD, LEAF, TAU } from './works-nmb-ring.js';

const f = (x) => (Number.isInteger(x) ? `${x}.` : `${x}`);
// ---------- the light that all share. VER: 0 the Keep on the axis, 1 the crown, 2 the shore
const COMMON = `const float RR=${f(R)},WD=${f(WIDE)},LEN=${(TAU * R).toFixed(1)};uniform vec3 uStar,uStarC,uCore,uCoreC;uniform float uSpin,uAirK,uExp,uPx;uniform highp sampler2D uSh;uniform mat4 uShM;uniform vec2 uYs;
float ga(float a){return a-6.2831853*floor(a/6.2831853+.5);}
// the night: how much of the inner sun a place sees
float coreVis(vec3 p){float a=atan(p.z,p.x);
#if VER==0
 float v=1.;for(int i=0;i<3;i++){float d=abs(ga(a-${f(HEART.turn)}-float(i)*2.0943951));v=min(v,smoothstep(${f(HEART.half - .09)},${f(HEART.half + .16)},d));}return length(p.xz)<3200.?1.:v;
#else
 return smoothstep(.55,1.05,abs(ga(a-${LEAF})));
#endif
}
float shMap(vec3 p){vec4 q=uShM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 1.;vec2 t=s.xy*2048.-.5,b=floor(t),w=t-b;float v=0.;for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1);float d=texelFetch(uSh,ivec2(b+o),0).r;v+=step(s.z,d+.0012)*(o.x>.5?w.x:1.-w.x)*(o.y>.5?w.y:1.-w.y);}return v;}
// the star outside: the ring stands in its own light
float starRing(vec3 p){float A=dot(uStar.xz,uStar.xz),B=dot(p.xz,uStar.xz),C=dot(p.xz,p.xz)-sq(RR+60.);if(C>0.)return 1.;float t=(-B+sqrt(max(B*B-A*C,0.)))/A,y=p.y+t*uStar.y;
#if VER==2
 float v=smoothstep(-30.,90.,max(-y-WD-60.,y-WD-800.));float tw=(WD+500.-p.y)/uStar.y;if(tw>0.){float r=length(p.xz+tw*uStar.xz);v*=1.-smoothstep(RR-3000.,RR-2700.,r)*smoothstep(RR+500.,RR,r)*step(10.,tw);}return v;
#else
 return smoothstep(-30.,120.,abs(y)-WD-500.);
#endif
}
float starVis(vec3 p){return starRing(p)*shMap(p);}
const vec3 AIRC=vec3(.17,.40,1.);
float dens(vec3 p){float h=RR-length(p.xz);return exp(-max(h,0.)/820.)*(1.-smoothstep(uYs.y-260.,uYs.y+60.,abs(p.y)));}
void airseg(vec3 o,vec3 d,float a,float b,inout float tau,inout vec3 s){if(b<=a)return;const int N=9;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));for(int i=0;i<N;i++){float u0=float(i)/float(N),u1=float(i+1)/float(N);u0=u0*u0*(3.-2.*u0);u1=u1*u1*(3.-2.*u1);vec3 p=o+d*mix(a,b,mix(u0,u1,.3+.4*j));float q=dens(p);if(q<.0008)continue;q*=(b-a)*(u1-u0)*uAirK;tau+=q;vec3 lc=uCore-p;float cv=coreVis(p)*(.35+.65*pow(max(dot(normalize(lc),d),0.),6.)+.35),sv=starRing(p);s+=q*exp(-tau*vec3(.4,.7,1.2))*(AIRC*(uCoreC*cv*.40+uStarC*sv*.24)+vec3(.004,.006,.012));}}
// air between the eye and a point at t: rgb light, a optical depth
vec4 airTo(vec3 o,vec3 d,float t){float A=max(dot(d.xz,d.xz),1e-7),B=dot(o.xz,d.xz),r2=dot(o.xz,o.xz),q=B*B-A*(r2-RR*RR);if(q<=0.)return vec4(0.);q=sqrt(q);float a=max((-B-q)/A,0.),b=min((-B+q)/A,t);float ya=(-WD-uYs.y+WD-100.-o.y)/d.y,yb=(uYs.y+100.-o.y)/d.y;a=max(a,min(ya,yb));b=min(b,max(ya,yb));if(b<=a)return vec4(0.);float tau=0.;vec3 s=vec3(0.);float h=B*B-A*(r2-sq(RR-6200.));if(h>0.){h=sqrt(h);float c=(-B-h)/A,e=(-B+h)/A;airseg(o,d,a,min(b,c),tau,s);airseg(o,d,max(a,e),b,tau,s);}else airseg(o,d,a,b,tau,s);return vec4(s,tau);}
vec3 through(vec3 c,vec3 o,vec3 d,float t){vec4 a=airTo(o,d,t);return c*exp(-a.w*vec3(.30,.50,.86))+a.rgb;}
`;
const OUT = 'if(!(dot(c,vec3(1.))<1e5))c=vec3(0.);gl_FragColor=vec4(min(c*uExp,vec3(24.)),1.);';

// ---------- the map: r height in km, g city, b how wet, a a free number
const NC = 13;
const CHART = `const float TAU=6.2831853;uniform vec4 uCity[${NC}];uniform float uSize;varying vec2 vU;${LIFE}
void main(){float th=vU.x*TAU,y=(vU.y-.5)*2.*WD0;vec3 dir=vec3(cos(th),y/RR0,sin(th)),x=dir*2.35+vec3(3.7,1.9,.6)+float(VER)*1.31;float px=uSize;float h=land(x,px),v=y/WD0;
#if VER==2
 // the sea: a shore under the cliff, islands, and open water to the lip
 float n=(T(vec3(cos(th),.3,sin(th))*1.7).r-.5)*.9+(T(vec3(cos(th),.7,sin(th))*7.).g-.5)*.34;h=h*.55+mix(-.34,.34,smoothstep(-.25,.95,v+n))+.05;h=mix(h,-.12,smoothstep(-.80,-.97,v));
#else
 h=h*.95-.045;h+=.30*smoothstep(.72,1.,abs(v)+(T(x*3.).g-.5)*.3);
#endif
 float n1=T(x*.62+.4).r-.5+(T(x*3.1).g-.5)*.10,rv=smoothstep(.020,.007,abs(n1))*smoothstep(.42,.16,h);h=mix(h,-.022,rv*step(0.,h));
 float c=0.;for(int i=0;i<${NC};i++){vec2 d=vec2(abs(fract(vU.x-uCity[i].x+.5)-.5)*TAU*RR0,y-uCity[i].y);float r=length(d)/uCity[i].z,w=r+(T(x*6.3).r-.5)*1.1+(T(x*19.).g-.5)*.5;float in1=smoothstep(1.25,.2,w);h=mix(h,max(h*.12,.012),smoothstep(.95,.45,r)*step(-.2,h)+0.);c=max(c,in1);}
 // small towns at the water and along the rivers
 float vil=smoothstep(.70,.77,T(x*2.9+.17).r*.55+T(x*9.7).g*.45+.10*smoothstep(.12,.01,h));c=max(c,vil*.55);c*=smoothstep(.0,.010,h)*smoothstep(.40,.2,h);
 float wet=T(x*.8+.21).r*.6+T(x*2.9+.5).g*.4+(T(x*13.).r-.5)*.3;float m=h<0.?max(h*.30,-.16):h*.11+.80*pow(max(h-.20,0.),1.4);gl_FragColor=vec4(m,c,wet,T(x*31.).r);}`;
// clouds: r how high each heap stands, g thin high cloud
const SKYC = `const float TAU=6.2831853;varying vec2 vU;${LIFE}
void main(){float th=vU.x*TAU,y=(vU.y-.5)*2.*WD0;vec3 x=vec3(cos(th),y/RR0,sin(th))*3.1+7.7;vec3 w=x+.10*(vec3(T(x*1.3).r,T(x*1.3+.3).r,T(x*1.3+.6).r)-.5);float big=T(w*.55).r*.62+T(w*1.45+.3).g*.38,cell=T(w*4.6).a*.0+T(w*4.1+.2).r*.6+T(w*9.7).g*.4,fine=T(w*24.).r;float c=smoothstep(COV,COV+.36,big*.66+cell*.42+(fine-.5)*.16);float ci=smoothstep(.52,.75,T(w*vec3(.9,3.,.9)+2.).r*.7+T(w*vec3(5.,16.,5.)).g*.3);gl_FragColor=vec4(c,ci,0.,1.);}`;
const maps = new Map(); // one map for each version, for the time of the visit
// rest(): lets the page draw between two parts
export async function chart(ctx, v, small) {
  const k = `${v}${small ? 1 : 0}`; if (maps.has(k)) return maps.get(k); const r = ctx.R, VER = 'abc'.indexOf(v), W = Math.min(small ? 2048 : 8192, r.capabilities.maxTextureSize), H = W / 16, D = { VER, WD0: f(WIDE), RR0: f(R), COV: ['.53', '.53', '.55'][VER] }, geo = new THREE.PlaneGeometry(2, 2), S = new THREE.Scene(), C = new THREE.Camera(), one = new Uint16Array(4);
  const city = CITIES[v].map(([a, y, s, h]) => new THREE.Vector4(a / TAU - Math.floor(a / TAU), y, s, h)), draw = async (code, w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 8; t.scissorTest = true;
    const m = new THREE.ShaderMaterial({ defines: D, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, uniforms: { uN: { value: volume() }, uCity: { value: city }, uSize: { value: 2.35 * TAU / w } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${NOISE}${code}` }), q = new THREE.Mesh(geo, m); q.frustumCulled = false; S.add(q); let from = performance.now();
    const T = 256, all = Math.ceil(w / T) * Math.ceil(h / T); for (let i = 0; i < all; i++) { const x = i % Math.ceil(w / T) * T, y = Math.floor(i / Math.ceil(w / T)) * T, was = r.getRenderTarget(), au = r.autoClear; t.scissor.set(x, y, T, T); t.texture.generateMipmaps = i === all - 1; r.autoClear = false; r.setRenderTarget(t); r.render(S, C); r.readRenderTargetPixels(t, x, y, 1, 1, one); r.setRenderTarget(was); r.autoClear = au; if (performance.now() - from > 12 && !small) { await new Promise((k) => setTimeout(k)); from = performance.now(); } }
    r.setRenderTarget(null); S.remove(q); m.dispose(); return t; };
  const M = { land: await draw(CHART, W, H), cloud: await draw(SKYC, W / 2, H / 2) }; geo.dispose(); maps.set(k, M); return M; }
export const freeCharts = () => { for (const m of maps.values()) { m.land.dispose(); m.cloud.dispose(); } maps.clear(); };

// ---------- the ground
const LAND_V = `uniform sampler2D uH;varying vec2 vU;varying vec3 vW,vL;void main(){vU=uv;float h=max(texture2D(uH,uv).r,0.)*1000.;vec3 p=position;p.xz*=1.-h/RR0;vL=p;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const LAND_F = `uniform sampler2D uH,uCl;uniform float uDrift;varying vec2 vU;varying vec3 vW,vL;
float grid(float x,float w,float px){float d=abs(fract(x)-.5);return smoothstep(w+px,w,.5-d)*min(1.,w*2.5/max(px,w));}
void main(){vec3 rd=vW-cameraPosition;float D=length(rd);rd/=D;vec4 a=texture2D(uH,vU);vec2 m=vec2(vU.x*LEN,(vU.y-.5)*2.*WD);float px=max(length(dFdx(m)),length(dFdy(m)))+.01,pn=min(length(dFdx(m)),length(dFdy(m)));
 vec3 up=normalize(vec3(-vW.x,0.,-vW.z)),tx=vec3(up.z,0.,-up.x),ty=vec3(0.,1.,0.);vec2 e=vec2(1./float(textureSize(uH,0).x),1./float(textureSize(uH,0).y))*max(1.,px/14.);float st=2.*LEN*e.x*.001;
 float hx=(max(texture2D(uH,vU+vec2(e.x,0.)).r,0.)-max(texture2D(uH,vU-vec2(e.x,0.)).r,0.))/st,hy=(max(texture2D(uH,vU+vec2(0.,e.y)).r,0.)-max(texture2D(uH,vU-vec2(0.,e.y)).r,0.))/(4.*WD*e.y*.001);
 float h=a.r*1000.,c=a.g,near=smoothstep(16.,3.,pn),fine=smoothstep(6.,1.2,pn);vec4 n1=T(vL/520.),n2=T(vL/130.),n3=T(vL/33.);
 float sea=smoothstep(.6,-.6-pn*.05,h),e3=1./128.,slope=length(vec2(textureLod(uH,vU+vec2(e3/16.,0.),3.).r-textureLod(uH,vU-vec2(e3/16.,0.),3.).r,textureLod(uH,vU+vec2(0.,e3*.7),3.).r-textureLod(uH,vU-vec2(0.,e3*.7),3.).r))*vec2(1.,1.).x*14.,wood=smoothstep(.40,.54,a.b+(n1.r-.5)*.5+(n2.g-.5)*.25*near);
 // the ground: fields in the plain, forest, rock on steep ground, snow on the highest
 vec2 fg=m/vec2(260.,170.)+vec2(floor(m.y/170.)*.37,0.);vec2 fi=floor(fg);float fr=h1(vec3(fi,2.));vec3 field=mix(vec3(.085,.130,.035),mix(vec3(.150,.150,.052),vec3(.045,.105,.024),step(.45,fr)),.5+.5*sin(fr*40.));field*=.86+.28*fract(fr*9.);{vec2 g=abs(fract(fg)-.5);field*=1.-.45*smoothstep(.45,.49,max(g.x,g.y))*near;}
 vec3 grass=mix(vec3(.058,.100,.026),vec3(.105,.120,.044),n1.g),tree=vec3(.014,.044,.014)*(.7+.8*mix(.5,n3.r,fine));
 float plain=smoothstep(95.,45.,h)*smoothstep(.16,.07,slope);vec3 al=mix(grass,field,plain*.85);al=mix(al,tree,wood*(1.-.75*plain*step(.4,fr)));
 float rock=max(smoothstep(.55,1.,slope*1.0+(n2.r-.5)*.3),smoothstep(330.,480.,h+(n1.r-.5)*160.));al=mix(al,mix(vec3(.15,.135,.12),vec3(.235,.215,.19),n2.g)*(.75+.5*mix(.5,n3.g,near)),rock);
 al=mix(al,vec3(.72,.76,.80),smoothstep(430.,540.,h+(n1.g-.5)*170.-slope*120.));al=mix(al,vec3(.19,.17,.115),smoothstep(2.6,.6,h)*(1.-sea)*(1.-c));
 // the city: blocks and streets of two sizes
 float ci=smoothstep(.10,.34,c),core=smoothstep(.55,.95,c);vec2 w=m+vec2(n1.r-.5,n1.g-.5)*vec2(150.,150.)*(1.-core);float bk=h1(vec3(floor(w/vec2(74.,52.)),5.)),av=max(grid(w.x/430.,.018,px/430.),grid(w.y/330.,.022,px/330.)),st2=max(grid(w.x/74.,.07,px/74.),grid(w.y/52.,.09,px/52.));
 al=mix(al,mix(mix(vec3(.060,.064,.066),vec3(.135,.132,.125),mix(.45,bk,near)),vec3(.05,.052,.055),max(av,st2*near)*.8)*mix(1.,.85,core),ci*(.62+.30*core));al=mix(al,tree*1.6,ci*step(.82,bk)*near*.8);
 vec3 N=normalize(up-tx*hx*1.05-ty*hy*1.05+(1.-ci)*(tx*(n2.r-.5)+ty*(n2.g-.5))*(.16*wood+.35*rock)*near+(tx*(n3.r-.5)+ty*(n3.g-.5))*.45*fine*wood);N=normalize(mix(N,up,ci*.6));
 vec3 lc=uCore-vW;float dc=length(lc);lc/=dc;float cv=coreVis(vW),sv=starVis(vW+up*30.);
 vec2 du=vec2(1./LEN,.5/WD);float cu=uDrift;vec2 s1=vec2(dot(lc,tx),lc.y)/max(dot(lc,up),.2)*1450.*du,s2=vec2(dot(uStar,tx),uStar.y)/max(dot(uStar,up),.12)*1450.*du;float k1=texture2D(uCl,vU+s1+vec2(cu,0.)).r,k2=texture2D(uCl,vU+s2+vec2(cu,0.)).r;float q1=1.-.80*smoothstep(.12,.55,k1),q2=1.-.85*smoothstep(.12,.55,k2);
 vec3 Lc=uCoreC*cv*q1,Ls=uStarC*sv*q2;float day=cv*.9+sv*.5;vec3 amb=AIRC*(.10*(uCoreC*cv+uStarC*sv*.6))*vec3(1.25,1.,.85)+vec3(.0035,.0050,.0085);
 vec3 lamp=vec3(0.);float dark=1.-smoothstep(.02,.45,dot(Lc,vec3(.33))*.8+dot(Ls,vec3(.33))*max(dot(N,uStar),0.));
 {float hot=.35+1.3*core,big=av*(1.6+2.2*core),dl=0.;vec2 gd=w/26.;vec2 gi=floor(gd);float gr=h1(vec3(gi,9.));float dt=smoothstep(.30,.05,length(fract(gd)-.5))*step(.42,gr)*(.4+1.6*fract(gr*17.));dl=mix(dt,.17,smoothstep(7.,22.,px));lamp=(mix(vec3(1.,.55,.22),vec3(1.,.82,.58),core)*big*hot+mix(vec3(1.,.62,.30),vec3(.85,.90,1.),step(.86,fract(gr*7.))*(1.-smoothstep(7.,22.,px)))*dl*2.1*hot+vec3(1.,.55,.24)*.045*hot)*ci;}
 vec3 c0=al*(Lc*max(dot(N,lc),0.)+Ls*max(dot(N,uStar),0.)+amb*2.2)+lamp*(dark*.96+.02);
 if(sea>0.){float dp=1.-exp(min(h,0.)*.16);vec3 wc=mix(vec3(.030,.095,.100),vec3(.006,.028,.052),dp);float mu=max(dot(up,-rd),0.),fr2=.02+.98*pow(1.-mu,5.);float am=mix(.030,.012,smoothstep(3.,60.,px));vec3 wn=normalize(up+tx*(T(vL/90.+uDrift*40.).r-.5)*am*2.4+ty*(T(vL/61.-uDrift*30.).g-.5)*am*2.4+(tx*(T(vL/17.).r-.5)+ty*(T(vL/14.).g-.5))*.05*fine);
  vec3 H1=normalize(lc-rd),H2=normalize(uStar-rd);float g1=pow(max(dot(wn,H1),0.),900.)*9.+pow(max(dot(wn,H1),0.),70.)*.10,g2=pow(max(dot(wn,H2),0.),700.)*8.+pow(max(dot(wn,H2),0.),60.)*.06;
  vec3 sky=AIRC*(uCoreC*cv+uStarC*sv*.6)*.20+vec3(.004,.006,.010);vec3 s=wc*(Lc*max(dot(up,lc),0.)+Ls*max(dot(up,uStar),0.)+amb*2.)+sky*fr2+Lc*g1+Ls*g2;float foam=smoothstep(-5.,-.5,h)*smoothstep(.40,.75,n3.r*.6+n2.g*.4)*near;s+=vec3(.5)*foam*(Lc+Ls)*.35;c0=mix(c0,s,sea);}
 vec3 c1=through(c0,cameraPosition,rd,D);{vec3 c=c1;${OUT}}}`;

// ---------- clouds: a layer 800 m thick with true height, seen from both sides
const CLOUD_V = 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const CLOUD_F = `uniform sampler2D uCl;uniform float uDrift,uDown;varying vec3 vW;const float C0=${f(CLOUD[0])},C1=${f(CLOUD[1])};
float cd(vec3 p,float k,out float cov,out float hh){float r=length(p.xz);hh=clamp((RR-r-C0)/(C1-C0),0.,1.);float a=atan(p.z,p.x)+uSpin;vec2 u=vec2(a/6.2831853+uDrift,p.y/(2.*WD)+.5);cov=textureLod(uCl,u,k).r;float ed=smoothstep(uYs.y+40.,uYs.y-280.,abs(p.y));cov*=ed;if(cov<.02)return 0.;vec3 q=vec3(cos(a),p.y/RR,sin(a))*RR;float n=k<4.5?T(q/1100.).r*.42+T(q/420.).g*.34+T(q/150.).r*.24:.5;float d=cov*1.25-hh*.85-(n-.30)*1.25;return smoothstep(.0,.13,d)*smoothstep(0.,.09,hh);}
void main(){vec3 o=cameraPosition,d=vW-o;float D=length(d);d/=D;float A=max(dot(d.xz,d.xz),1e-6),B=dot(o.xz,d.xz),r2=dot(o.xz,o.xz);bool out1=dot(vW.xz,d.xz)>0.;if(out1!=(uDown>.5))discard;
 float q=B*B-A*(r2-sq(RR-C0)),q1=B*B-A*(r2-sq(RR-C1)),t0=D,t1=(-B+sqrt(max(q,0.)))/A;if(!out1&&q1>0.)t1=(-B-sqrt(q1))/A;
 float yb=((d.y>0.?uYs.y:-uYs.y)-o.y)/d.y;t1=min(t1,yb);t1=min(t1,t0+3600.);if(t1<=t0)discard;float px=D*uPx,lod=clamp(log2(px/20.),0.,5.);
 float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),T1=1.;vec3 s=vec3(0.);const int N=36;float dt=(t1-t0)/float(N),tm=0.,tw=0.;vec3 pm=o+d*mix(t0,t1,.5);float cv=coreVis(o+d*t0),sv=starVis(o+d*(t0+dt));vec3 amb=AIRC*(uCoreC*cv+uStarC*sv*.6)*.30+vec3(.003,.0045,.008);
 if(uDown<.5){vec3 p=o+d*t0;float r=length(p.xz),a=atan(p.z,p.x)+uSpin,cov=textureLod(uCl,vec2(a/6.2831853+uDrift,p.y/(2.*WD)+.5),lod).r*smoothstep(uYs.y+40.,uYs.y-280.,abs(p.y));vec3 q=vec3(cos(a),p.y/RR,sin(a))*RR;float n=T(q/900.).r*.45+T(q/330.).g*.35+T(q/110.).r*.2,x=smoothstep(.04,.62,cov*1.3-(n-.34)*1.2),mu=abs(dot(d.xz,p.xz))/r;x=1.-exp(-x*2.6/max(mu,.35));x*=smoothstep(.02,.16,mu);s=x*(uCoreC*cv*(.40-.22*cov+.35*(n-.4))+uStarC*sv*(.36-.2*cov)+amb*.9);T1=1.-x;tm=x*t0;tw=x+1e-5;}
 else for(int i=0;i<N;i++){float t=t0+dt*(float(i)+.34+.32*j);vec3 p=o+d*t;float cov,hh,x=cd(p,lod,cov,hh);if(x<=0.)continue;float c2,h2,x2=cd(p+uStar*190.,lod+1.,c2,h2);float a=1.-exp(-x*dt*.012);float l1=exp(-max(cov*1.1-hh,0.)*2.6),l2=exp(-x2*1.7-max(c2-h2,0.)*.9);vec3 L=uCoreC*cv*(.22+.78*l1)*.70+uStarC*sv*(.10+.90*l2)*.66+amb*(.5+.7*hh);s+=T1*a*L*.62;tm+=T1*a*t;tw+=T1*a;T1*=1.-a;if(T1<.02)break;}
 float al=1.-T1;if(al<.004)discard;tm/=tw;vec4 ar=airTo(o,d,tm);vec3 c=s*exp(-ar.w*vec3(.30,.50,.86))+ar.rgb*al;if(!(dot(c,vec3(1.))<1e5))discard;gl_FragColor=vec4(c*uExp,al);}`;

// ---------- the hull: dark pearl plates, decks with windows, terraces with trees and lamps, work walls
const HULL_V = 'attribute vec3 aU;attribute vec2 aK;varying vec3 vW,vN,vU,vL;flat varying vec2 vK;void main(){vU=aU;vK=aK;vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}';
const HULL_F = `uniform samplerCube uE;varying vec3 vW,vN,vU,vL;flat varying vec2 vK;
float ggx(vec3 N,vec3 V,vec3 L,float r){vec3 H=normalize(V+L);float a=r*r,n=max(dot(N,H),0.),d=n*n*(a*a-1.)+1.;return a*a/(3.1416*d*d)*max(dot(N,L),0.)/(4.*mix(max(dot(N,L),.05)*max(dot(N,V),.05),1.,.25));}
// rows of windows. c = size of a cell in metres. share = how many are lit
vec2 win(vec2 p,vec2 c,float id,float share,vec2 px){vec2 g=p/c,i=floor(g),q=abs(fract(g)-.5);float block=T(vec3(i.x*.031,i.y*.23,id*.37)).r,on=step(1.-share*smoothstep(.36,.62,block)*1.7,h1(vec3(i,id)));vec2 e=px/c;float s=smoothstep(.36+e.x*.5,.36-e.x*.5,q.x)*smoothstep(.27+e.y*.5,.27-e.y*.5,q.y),v=smoothstep(1.1,.45,max(e.x,e.y)),mean=share*smoothstep(.36,.62,block)*.62;return vec2(mix(mean,s*on,v),fract(h1(vec3(i.yx,id+3.))*7.));}
void main(){vec3 o=cameraPosition,d=vW-o;float D=length(d);d/=D;vec3 N=normalize(vN),V0=-d;if(dot(N,V0)<0.)N=-N;int k=int(vK.x+.5);float id=vK.y;vec2 p=vU.xy;vec2 px=max(abs(dFdx(p)),abs(dFdy(p)))+.01;float pm=max(px.x,px.y),pw=D*uPx;vec3 em=vec3(0.);float ao=1.,ro=.34,F0=.10,pearl=0.;vec3 al;
 vec3 c1=vec3(1.,.80,.54),c2=vec3(.80,.90,1.);vec4 na=T(vL/2600.),nb=T(vL/610.+na.rgr*.2);
 // plates of three sizes; each size goes away before it is smaller than a point of the picture
 float r1=0.,jn=0.,tone=0.;{vec2 cs=vec2(2300.,520.);for(int i=0;i<3;i++){float v=smoothstep(.45,.12,max(pm/cs.y,pw/cs.y));if(v>0.){vec2 g=p/cs;g.x+=h1(vec3(floor(g.y),id,float(i)));vec2 gi=floor(g),gf=(.5-abs(fract(g)-.5))*cs;float h=h1(vec3(gi,id+float(i)));tone+=(h-.5)*v*(i==0?.13:i==1?.22:.26);r1+=h*v*.33;float w=i==0?5.:i==1?2.:.7;jn=max(jn,v*max(smoothstep(w+px.x,w,gf.x)*min(1.,w*2./px.x),smoothstep(w+px.y,w,gf.y)*min(1.,w*2./px.y)));}cs*=vec2(.21,.24);}}
 if(k==0||k==5){al=(k==5?vec3(.060,.062,.074):vec3(.034,.034,.043))*(1.+tone)*(.7+.6*na.g);ro=.27+tone*.16+.12*nb.g;pearl=k==5?1.:.55+.45*smoothstep(.42,.62,na.r);al*=1.-.6*jn;F0=.15;
  float w=k==5?3.:7.;float ln=smoothstep(w+pw*.8,w-pw*.3,vU.z)*min(1.,w*1.6/max(pw,1.))+.025*exp(-vU.z/90.);em+=vec3(.46,.24,1.)*ln*(k==5?.35:1.1);}
 else if(k==1||k==4||k==7){al=(k==7?vec3(.115,.118,.125):vec3(.185,.195,.218))*(1.+tone);ro=.38;F0=.09;if(k==1){float gl=abs(fract(p.y/62.)-.5)*62.;al*=1.-.55*smoothstep(9.+px.y,9.-px.y*.5,gl)*min(1.,18./px.y);}float hw=k==1?1.:.8;vec2 a=win(p,vec2(7.5,4.8),id,.36*hw,px),b=win(p+3.,vec2(74.,8.),id+9.,.10,px);float band=smoothstep(.5,.2,abs(fract(p.y/38.)-.5)),area=.12+1.7*smoothstep(.40,.62,T(vL/3300.+id*.013).r*.7+T(vL/800.).g*.3);a.x*=area;b.x*=area;em+=mix(c1,c2,step(.80,a.y))*a.x*(.5+1.1*a.y)*mix(.075,band*1.3,smoothstep(9.,2.5,pm))*1.15;em+=mix(c1,vec3(1.,.90,.74),b.y)*b.x*mix(.05,.55,smoothstep(12.,4.,pm));al*=mix(.9,.75+.35*band,smoothstep(20.,8.,pm));ao=mix(.42,1.,smoothstep(0.,60.,p.y));al*=1.-.4*a.x;}
 else if(k==2){float tr=smoothstep(.45,.58,T(vL/170.).r*.6+T(vL/47.).g*.4)*step(30.,p.y);al=mix(vec3(.050,.051,.056),vec3(.016,.034,.014),tr*.9);ro=.6;F0=.04;vec2 lg=p/vec2(38.,30.),li=floor(lg);float ld=smoothstep(.22,.03,length(fract(lg)-.5))*step(.55,h1(vec3(li,id)));em+=c1*mix(ld*1.6,.030,smoothstep(8.,26.,pm))*step(30.,p.y);if(p.y<45.&&vU.z<60.){float w=5.;em+=vec3(.55,.30,1.)*smoothstep(w+pw*.8,w-pw*.3,vU.z)*min(1.,w*1.5/max(pw,1.))*.35;}ao=.75;}
 else if(k==6){al=vec3(.008,.026,.040);ro=.16;F0=.03;N=normalize(N+(vec3(T(vL/160.).r,.5,T(vL/140.+.4).g)-.5)*.05);}
 else{al=vec3(.055,.056,.062);ro=.42;F0=.08;vec2 a=win(p,vec2(29.,16.),id,.55,px),b=win(p,vec2(210.,120.),id+4.,.35,px);em+=mix(c1,c2,step(.45,a.y))*a.x*mix(.22,.9,smoothstep(20.,6.,pm))+mix(c2,c1,b.y)*b.x*.2;al*=.8+.4*r1;}
#if VER!=1
 // tall dark slots go through many decks and part the wall into towers
 if(k==1||k==2){float sx,m1;
#if VER==2
 sx=vL.y>WD-1800.&&length(vL.xz)<RR+60.?p.x/460.:-1.;m1=460.;
#else
 float rl=length(vL.xz);sx=rl<4200.?atan(vL.z,vL.x)*9.+40.:-1.;m1=rl/9.;
#endif
 if(sx>=0.){float si=floor(sx),w=mix(.022,.085,h1(vec3(si,5.,2.)))*m1,q=abs(fract(sx)-mix(.2,.8,h1(vec3(si,3.,1.))))*m1,pu=px.x,sl=step(.42,h1(vec3(si,7.,7.)))*smoothstep(w+pu,w-pu*.5,q)*min(1.,2.*w/pu);al*=(1.-.72*sl)*(.72+.5*h1(vec3(si,9.,4.)));em*=1.-.85*sl;}}
#endif
 float nv=max(dot(N,V0),0.);vec3 up=normalize(vec3(-vW.x,0.,-vW.z)),lc=uCore-vW;float dc=length(lc);lc/=dc;float r=length(vW.xz);
 // the inner sun: strong near it. The ground at 14 km has 1
 float cv=coreVis(vW),fall=min(sq(${f(R)}/dc),k==1?2.4:k==2||k==3||k==4?1.7:4.);if(r>RR+20.)cv=0.;
#if VER>0
 if(dc<2500.)cv=1.;
#endif
 float sv=starVis(vW+N*28.);float ns=max(dot(N,uStar),0.),nc=max(dot(N,lc),0.);vec3 Lc=uCoreC*cv*fall,Ls=uStarC*sv*1.25;
 em*=1.-.86*smoothstep(.05,.55,dot(Lc*nc+Ls*ns,vec3(.33)));
 // light that comes back from the lit land
 float inside=smoothstep(RR+30.,RR-300.,r);vec3 back=vec3(.055,.085,.105)*inside*(1.-.5*abs(N.y))*exp(-sq(vW.y/7000.))*(k==5?.0:1.)*dot(uCoreC,vec3(.33));
 vec3 film=mix(vec3(.24,.08,.60),vec3(.02,.38,.46),.5+.5*cos(na.r*13.+nb.b*3.-nv*6.));film=mix(film,vec3(.05,.52,.34),.45*pow(.5+.5*cos(na.b*9.+nv*4.),3.));vec3 F=vec3(F0)+(1.-F0)*pow(1.-nv,5.)*.6;F=mix(F,F*(.35+film*2.6),pearl*.85);
 vec3 rf=reflect(d,N),en=textureLod(uE,rf,5.).rgb*2.2+vec3(.010,.012,.018)*(.5+.5*rf.y);en+=back*1.6*smoothstep(.9,.2,abs(rf.y));al+=film*.020*pearl;
 vec3 c=al*(Ls*ns+Lc*nc+back*2.2+vec3(.010,.012,.018))*ao+F*(Ls*min(ggx(N,V0,uStar,ro+.10)*1.5,vec3(5.).x)+Lc*ggx(N,V0,lc,ro)*.8+en*ao)+em;
 c=through(c,o,d,D);${OUT}}`;

// ---------- the sun: a small bright ball, and its light in the lens
const BALL_F = 'varying vec3 vN,vW;uniform vec3 uHot;uniform float uExp;void main(){float n=max(dot(normalize(vN),normalize(cameraPosition-vW)),0.);gl_FragColor=vec4(uHot*(.55+.45*n)*uExp,1.);}';
const HALO_F = 'varying vec2 vU;uniform vec3 uHot;uniform float uExp;void main(){vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;float a=.010*exp(-r*5.)*(1.-r)+.06*exp(-r*20.);gl_FragColor=vec4(uHot*a*(1.-r)*uExp,1.);}';

// all materials of one station. o: { v, map, cube, star, starC, core, coreC, exp }
export function paint(o) { const VER = 'abc'.indexOf(o.v), D = { VER }, sh = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: true, depthTexture: new THREE.DepthTexture(2048, 2048, THREE.FloatType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const u = { uN: { value: volume() }, uStar: { value: o.star.clone().normalize() }, uStarC: { value: o.starC }, uCore: { value: o.core }, uCoreC: { value: o.coreC }, uSpin: { value: 0 }, uPx: { value: .001 }, uAirK: { value: o.air ?? 2.3e-4 }, uExp: { value: o.exp ?? 1 }, uSh: { value: sh.depthTexture }, uShM: { value: new THREE.Matrix4() }, uYs: { value: new THREE.Vector2(o.night ?? 0, o.v === 'c' ? WIDE + 60 : WIDE - 60) }, uH: { value: o.map.land.texture }, uCl: { value: o.map.cloud.texture }, uDrift: { value: 0 }, uE: { value: o.cube }, uHot: { value: o.hot } };
  const mat = (vs, fs, more = {}, own = {}) => new THREE.ShaderMaterial({ defines: { ...D }, uniforms: { ...u, ...own }, vertexShader: `#define RR0 ${f(R)}\n${vs}`, fragmentShader: `${NOISE}${COMMON}${fs}`, side: THREE.DoubleSide, ...more }), BL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const M = { land: mat(LAND_V, LAND_F), hull: mat(HULL_V, HULL_F), down: mat(CLOUD_V, CLOUD_F, BL, { uDown: { value: 1 } }), up: mat(CLOUD_V, CLOUD_F, BL, { uDown: { value: 0 } }), ball: new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vN,vW;void main(){vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: BALL_F }), halo: new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU;void main(){vU=uv;vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);c.z+=600.;gl_Position=projectionMatrix*c;}', fragmentShader: HALO_F }) };
  // the shadow of the great parts in the light of the star
  const cam = new THREE.OrthographicCamera(-16500, 16500, 16500, -16500, 1000, 81000), flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); let last = null;
  const shade = (r, group, spin) => { if (last !== null && Math.abs(spin - last) < .012) return; last = spin; cam.position.copy(u.uStar.value).multiplyScalar(41000); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const S = shade.scene ??= new THREE.Scene(); S.overrideMaterial = flat; const back = group.map((g) => [g, g.parent]); for (const g of group) S.add(g); const was = r.getRenderTarget(), au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(sh); r.clear(); r.render(S, cam); r.setRenderTarget(was); r.shadowMap.autoUpdate = au; for (const [g, p] of back) p.add(g); u.uShM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); };
  // the sky behind: what the air of the ring does to it (hooks of open() in show-sky-gate-kit.js)
  const sky = { head: `\n#define VER ${VER}\n${COMMON}`, end: 'c=through(c,cameraPosition,d,2e5)*uExp;', u };
  return { M, u, shade, sky, free: () => { for (const m of Object.values(M)) m.dispose(); flat.dispose(); sh.depthTexture.dispose(); sh.dispose(); } }; }
