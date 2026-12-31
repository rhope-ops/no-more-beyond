// The end of a ship, one body of gas for each maker, computed for each picture. First a true fire, then what only this maker has: crystal, slivers, a whirl, lightning.
// There is no air here. Each part of the gas flies straight on at its own speed, so the pattern stays, stretches, gets thin and cools. No ball of smoke, no mushroom, nothing boils.
// It is drawn point for point into the full picture (the old blasts: at half size, at a third in a large fight), and grain is added until one grain is about two points wide, at any distance.
//   Blasts.now(p, r, age, { form: 'cng', d, seed, hit, slim }) hands a blast to this file. A picture follows from the time alone. hit: from the middle of the ship to the place where the last shot came in. slim: 0 for a hull as wide as long, .5 for a needle
import { THREE, V, NOISE, SAFE, OVER, volume, quality } from './fx-core.js';
import { COVER } from './fx-gas.js';
import { TILE_V, TILE_F, LIT, Tiles, cell, SMALL, SHARP } from './fx-tiles.js';

// hot, mid, cool: the colors from the first light to the last. They are floors: only the light goes out, no gas ends in a warning red or in the blue of the own marks
// shine: how bright it stands beside the others. dust: dark matter in front of the light. glow: how much light the gas gives. last: how slowly it cools
export const FORMS = {
  mma: { id: 0, size: 1, hot: [1, .9, .75], mid: [1, .5, .16], cool: [.8, .2, .05], dust: 1, glow: 1, last: 1 }, // the Reach: the old body as it was, only sharp
  exu: { size: 1.50, id: 1, hot: [1, .86, .62], mid: [1, .42, .10], cool: [.62, .20, .05], dust: 1.5, glow: 1.9, last: 1.8, shine: 1.15, soot: [.26, .23, .21] },
  cng: { id: 2, size: 1.78, hot: [1, .98, .95], mid: [.90, .92, 1], cool: [.50, .50, .62], dust: 1.4, glow: .66, last: 1.6, soot: [.46, .48, .54] },
  gfd: { size: 1.66, id: 3, hot: [1, .93, .70], mid: [1, .64, .16], cool: [.80, .36, .06], dust: .35, glow: .86, last: 1.6, shine: 1.1 },
  jsn: { size: 1.70, id: 4, hot: [.90, .95, 1], mid: [.55, .66, 1], cool: [.30, .32, .62], dust: 1.0, glow: 1.05, last: 1.9, shine: 2.2, soot: [.22, .24, .30] },
  nmb: { size: 2.0, id: 5, hot: [1, .88, 1], mid: [.62, .28, 1], cool: [.34, .13, .72], dust: .7, glow: .8, last: 1.6, shine: 2.6 },
  spc: { id: 6, hot: [1, .84, .50], mid: [1, .40, .10], cool: [.46, .15, .05], dust: 1.7, glow: .20, last: 1.7, shine: 2.3, size: 1.95, soot: [.20, .17, .15] },
  uic: { id: 7, size: 1.60, hot: [.97, 1, .95], mid: [.70, 1, .78], cool: [.34, .60, .44], dust: .08, glow: .72, last: 1.5 },
  asi: { id: 8, size: 1.48, hot: [.84, .99, 1], mid: [.44, .86, .96], cool: [.14, .34, .42], dust: 1.1, glow: 1.0, last: 1.6, shine: 1.55, soot: [.16, .19, .20] },
};
for (const f of Object.values(FORMS)) f.soot ??= [.42, .37, .33];
const LIST = Object.values(FORMS), arr = (k) => `const vec3 ${k.toUpperCase()}[9]=vec3[9](${LIST.map((f) => `vec3(${f[k].map((x) => x.toFixed(3)).join()})`).join()});`;

export const NOVA_V = `uniform mat4 uV,uP;
#define viewMatrix uV
#define projectionMatrix uP
uniform vec3 uEye;attribute vec4 iO,iN,iT,iG;varying vec3 vR;flat varying vec4 gO,gN,gT,gG;${COVER}${TILE_V}void main(){gA=iA;vS=vec4(0.);vK=position.xy;gO=iO;gN=iN;gT=iT;gG=iG;vR=vec3(0.);gl_Position=iO.w<=0.?vec4(0.,0.,9.,1.):iA.z>0.?tile(iO,position.xy,vR):cover(iO.xyz,iO.w,position.xy,vR);}`;
// iO: middle, outer radius now. iN: plane of the break (its length: 1 and how slim the hull is), seed. iT: age s, age 0 to 1, heat, light. iG: where the shot came in (z), dust, steps, where it came in (angle; 9: not known, then chance leans it)
export const CALL = [null, 'lumps(p)', 'glare(p,r,n)', 'threads(p,r,n)', 'storm(p,r,n)', 'lobes(p,r,n)', 'fits(p)', /[?&]plates/.test(globalThis.location?.search || '') ? 'plates(p,r,n)' : 'films(p,r,n)' /* the choice goes when the Maintainer has chosen */, 'glare(p,r,n)'];
// where a ray begins: other for each point of a square of two by two. All squares are the same, so any four neighbors see four depths, evenly apart, and their mean shows no pattern. (Squares that differ left a net of dots in a fire round the eye)
export const DITHER = `(.12+dot(mod(PT,2.),vec2(.5,.25)))`;
// what two neighbors see is shared before it is shown, as bright as the eye takes it, so one hot point does not win. A true edge is wider than the pattern and stays
export const SHARE = `${LIT}void main(){vec4 c=look();if(TILED){gl_FragColor=keep(c);${SAFE}return;}c.rgb/=1.+max(c.r,max(c.g,c.b));if(uK<1.01){/* a smaller picture is shared when it is made larger */vec2 s=1.-2.*mod(floor(gl_FragCoord.xy),2.);vec4 h=c+.5*s.x*dFdx(c);h=h+.5*s.y*dFdy(h);c=mix(c,h,.85);}c.rgb/=max(.016,1.-max(c.r,max(c.g,c.b)));gl_FragColor=lit(c,gO.w/max(1e-3,length(uEye-gO.xyz)));${SAFE}}`;
export const NOVA_F = (id) => `#define FORM ${id}
#define BODY ${CALL[id]}
varying vec3 vR;flat varying vec4 gO,gN,gT,gG;uniform vec3 uEye,uSun,uSunC;uniform float uPx,uK;uniform highp sampler2D uZ;uniform vec2 uNF;uniform vec3 uFwd;
${TILE_F}// how far the ray may go before it meets the scene, one point to the side
float wall(vec3 d,vec2 at){float z=texelFetch(uZ,clamp(ivec2(SCR(uK)+at*(TILED?1.:uK)),ivec2(0),textureSize(uZ,0)-1),0).r;return z>=1.?1e9:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x))/max(.05,dot(d,uFwd));}
${NOISE.replace('texture(uN,p)', 'textureLod(uN,p,0.)') /* no look at the neighbors inside a loop: some drivers would unroll it */}
${arr('hot')}${arr('mid')}${arr('cool')}${arr('soot')}
const float SHINE[9]=float[9](${LIST.map((f) => (f.shine ?? 1).toFixed(2)).join()});
float h11(float x){return fract(sin(x*127.1+3.7)*43758.5453);}
vec3 rdir(float s){float z=h11(s)*2.-1.,a=h11(s+.37)*6.2832;return vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z);}
float Px;vec3 LEAN,N0,U0,W0,S0;float A,Q,sd,SLIM;
// grain that follows the size on the screen: octaves come in as long as a cell is wider than two points. q: place in the noise, k: how much q moves for one unit of space. About .5 in the middle
float grain(vec3 q,float k){float v=0.,a=.5,n=0.,f=1.;for(int i=0;i<5;i++){float w=smoothstep(1.6,3.2,1./(48.*k*f*Px));if(i>0&&w<=0.)break;w=i<1?1.:w;v+=(T(q*f+float(i)*.37).r-.5)*a*w;a*=.62;f*=2.7;}return .5+v;}
float veins(vec3 q,float k){float v=0.,a=.6,f=1.;for(int i=0;i<4;i++){float w=smoothstep(1.6,3.2,1./(20.*k*f*Px));if(i>0&&w<=0.)break;w=i<1?1.:w;v+=(T(q*f+float(i)*.41).a-.55)*a*w;a*=.55;f*=2.3;}return .55+v;}
// g: gas that gives light, d: dust, h: heat against the mean, m: 0 to 1 toward the hot color
struct B{float g,d,h;};vec3 hue=vec3(1.);
vec3 M[34];float R1[34];
// the gas never leaves in perfect lines: large and small eddies of the first moment, frozen in and stretched since
vec3 bent(vec3 p,float r,float a,float b){a*=.8+.5*A;return p+((T(p*.30+sd*3.+A*.05).rga-.5)*a+(T(p*1.05+sd).agr-.5)*b)*(.35+r);}
// the hot middle: torn threads of the first gas, no round glow
float heart(vec3 p,float r,float k,float s){if(r*r*k>4.6)return 0.;float e=veins(p*1.5+sd*4.,1.5),q=veins(p*4.1+sd,4.1);float a=smoothstep(.02,.40,A);return exp(-r*r*k*(1.-.35*a))*s*mix(1.,.16,a)*(mix(.30,0.,a)+3.4*sq(smoothstep(.52,.82,e*.65+q*.35)));}
// a skin much thinner than a step: its light between the last place on the ray and this one, exact as long as the field changes evenly. So thin things stay thin and whole, with few steps. l: the field at the last place, a: now, c: where the skin lies, w: how thick
float slice(float l,float a,float c,float w){float k=a-l;return abs(k)<w*.35?exp(-sq((a-c)/w)):w*.886*abs(tanh(clamp(1.2*(a-c)/w,-9.,9.))-tanh(clamp(1.2*(l-c)/w,-9.,9.)))/abs(k);/* some cards make tanh from exp, and that is no number any more far from the skin */}
float F1,F2,F3,R0[6];int I1,I2;bool on0;
void ready(int f){on0=false;int n=f==1?9:f==2?30:f==8?34:f==4?9:f==6?9:f==7?6:0;for(int i=0;i<n;i++){float s=sd*31.+float(i)*1.71;M[i]=rdir(s);R1[i]=h11(s+.5);}}
#if FORM==2||FORM==8
float GROW;vec3 FIRE;
// a long solid with flat faces and a point at each end: C faces around, L half its length, W half its width, flat: how much thinner it is in one direction. k: from the eye to its middle, z: its long axis. → the place where the ray meets it, or -1. Nn, Nb: the face in front and the one behind, both in the world. ed: how far it is to the next edge
vec3 Nn,Nb;float ed,deep;
float shard(vec3 k,vec3 d,vec3 z,float L,float W,float flat_,float a,int C){vec3 x=normalize(cross(z,abs(z.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),y=cross(z,x),lo=vec3(dot(-k,x),dot(-k,y)/flat_,dot(-k,z)),ld=vec3(dot(d,x),dot(d,y)/flat_,dot(d,z)),N=vec3(0.),M1=vec3(0.);float t0=-1e6,t1=1e6,turn=6.2832/float(C);int hit=-1;
  for(int j=0;j<2*C;j++){bool up=j<C;float f=(float(j)+(up?0.:.5))*turn+a*6.,cut=W*(.80+.35*fract(a*(9.+float(j))));vec3 q=normalize(vec3(cos(f),sin(f),(up?.8:-1.9)*W/L));float dn=dot(ld,q),v=(cut-dot(lo,q))/dn;if(dn<0.){if(v>t0){t0=v;N=q;hit=j;}}else if(v<t1){t1=v;M1=q;}}
  if(t0>=t1||t0<0.)return -1.;vec3 q=lo+ld*t0;ed=9.;for(int j=0;j<2*C;j++){if(j==hit)continue;bool up=j<C;float f=(float(j)+(up?0.:.5))*turn+a*6.;ed=min(ed,W*(.80+.35*fract(a*(9.+float(j))))-dot(q,normalize(vec3(cos(f),sin(f),(up?.8:-1.9)*W/L))));}
  Nn=normalize(x*N.x+y*N.y/flat_+z*N.z);Nb=normalize(x*M1.x+y*M1.y/flat_+z*M1.z);deep=t1-t0;return t0;}
// a true fire: plumes of unequal length with torn ends, light in the cracks, a dark skin before it. far: how far the longest plume goes
B burst(vec3 p,float r,float far,float k,float spike){vec3 pp=p;p=bent(p,r,.34,.20);vec3 n=normalize(p);float b=T(n*.40+sd*2.).r,b2=T(n*1.05+sd).r,fin=veins(n*1.55+p*.10+sd*5.,1.55/max(r,.2)),jet=smoothstep(.50,.86,fin),x=r/min(1.02,far*(.20+.62*smoothstep(.36,.64,b*.68+b2*.32)+spike*jet));if(x>1.)return B(0.,0.,0.);
  float e=veins(n*.80+p*.85+sd,1.3),f=grain(p*1.05+n*.25+sd*3.,1.1),V1=sq(smoothstep(.56,.84,e*.72+f*.28)),sk=smoothstep(1.,.84,x),lump=smoothstep(.60,.38,f*.55+e*.45);
  return B((V1*(1.30-x)*k+jet*jet*(1.2-x)*k*.75*smoothstep(.08,.4,x)*(.35+V1*2.)+.04)*sk+heart(pp,r,24.,2.6),(lump*7.*(1.-.8*jet)+.10)*sk*smoothstep(.10,.50,x),1.20-.52*x+.30*V1+.14*jet+.25*exp(-r*5.));}
#endif
#if FORM==1
B lumps(vec3 p){ // Union. Many tanks: each lump pushes the next one away, and the fire shows in the cracks between them
  p*=1.20;float R=length(p);p=bent(p,R,.34,.16);float b1=9.,b2=9.;vec3 c1=vec3(0.);for(int i=0;i<9;i++){vec3 c=M[i]*(.24+.36*fract(R1[i]*7.));c=c*.8+N0*dot(c,N0)*.5;float x=length(p-c)/(.38+.30*R1[i]);if(x<b1){b2=b1;b1=x;c1=c;}else b2=min(b2,x);}
  vec3 q=p-c1;float r=length(q)+1e-4;vec3 n=q/r;float f=grain(n*.30+q*.55+sd*3.,.8),e=veins(n*.55+q*1.0+sd,1.3);float x=b1*(1.50-1.0*f);if(x>1.)return B(0.,0.,0.);
  float crack=exp(-sq((b2-b1)*(7.+6.*f))),s=sq(smoothstep(.52,.82,e*.65+f*.35)),k=smoothstep(1.,.80,x),soot=smoothstep(.62,.46,f*.45+e*.55);
  return B((s*3.0*(1.15-x)+crack*2.6*(.08+s*2.2)*(1.15-R))*k+heart(p,R,16.,2.2),(soot*6.0+.05)*k*smoothstep(.05,.5,x),1.16-.55*x+.30*crack+.25*exp(-R*4.));}
#endif
#if FORM==2
// Congress. A true fire first: torn plumes, bright in the cracks, dark dust before them. Then the crystal: it splits into long shards that fly out with the points ahead, and the fire shines on them and through them
B glare(vec3 p,float r,vec3 n){return burst(p,r,.72,2.7,.66);}
// and between the shards hundreds of splinters: a net of cells, in each cell at most one, a thin needle that points outward. The ray visits only the cells on its way. x: the light before the middle, y: behind it, z: where in the colors
vec3 spray(vec3 o,vec3 d,float far){const float G=.135;vec3 lo=o/G+sd*7.,ld=d/G+1e-5;float b=dot(o,d),q=sqrt(max(0.,b*b-dot(o,o)+1.)),t=max(0.,-b-q);vec3 c=floor(lo+ld*(t+1e-4)),st=sign(ld),iv=1./ld,nx=(c+max(st,0.)-lo)*iv,dl=abs(iv),v=vec3(0.);
  for(int i=0;i<30;i++){vec3 h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453),a=(c+.3+.4*h-sd*7.)*G;float rr=length(a);if(rr>.40&&rr<.80-.26*h.z+.18*dot(a,LEAN)/rr&&h.x<.50){vec3 m=normalize(a/rr+(h-.5)*.7),k=a-o;float L=G*(.22+.5*h.y*h.y),dm=dot(d,m),dk=dot(d,k),mk=dot(m,k),de=max(1e-3,1.-dm*dm),tt=(dk-dm*mk)/de,u=clamp(dm*tt-mk,-L,L);/* the place on the needle that is nearest to the ray */vec3 p=a+m*u;tt=dot(p-o,d);if(tt>0.&&tt<far){float x=length(o+d*tt-p),w=L*.075*(1.-abs(u)/L)+1e-4,W=max(w,Px*.7),g=exp(-sq(x/W))*min(1.,w/W+.15)*(.35+1.5*pow(.5+.5*cos(gT.x*(3.+6.*h.y)+h.z*40.),6.))/(.25+1.6*rr*rr);if(tt<-b)v.x+=g;else v.y+=g;v.z+=g*h.z;}}
    if(nx.x<nx.y&&nx.x<nx.z){nx.x+=dl.x;c.x+=st.x;}else if(nx.y<nx.z){nx.y+=dl.y;c.y+=st.y;}else{nx.z+=dl.z;c.z+=st.z;}if(min(nx.x,min(nx.y,nx.z))>min(far,q-b))break;}
  v.z/=v.x+v.y+1e-5;return v;}
vec4 solid(vec3 o,vec3 d,float far,out float th){th=far;vec4 c=vec4(0.);float sz=1.7/(.9+.36*GROW);for(int i=0;i<30;i++){float a=R1[i],h=fract(a*7.3);bool big=i<11;float L=(big?.13+.07*h:.05+.11*h*h)*sz;vec3 m=M[i],at=m*((big?.66:.43)+(big?.13:.31)*fract(a*17.))*(1.+.22*dot(m,LEAN));at*=min(1.,(.99-L)/length(at));/* whole inside the ball: what reaches out of it is cut off */vec3 k=at-o;float b=dot(k,d);if(b<0.||dot(k,k)-b*b>L*L)continue;
  float w=gT.x*(fract(a*31.)-.5)*2.2+(fract(a*43.)-.5)*.9;vec3 s=normalize(cross(m,abs(m.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.)));/* the point is ahead, and it turns slowly */float W=L*(big?.28+.12*fract(a*13.):.12+.10*fract(a*13.)),t=shard(k,d,m*cos(w)+cross(s,m)*sin(w),L,W,1.,a,5);if(t<0.||t>th)continue;
  th=t;vec3 p=o+d*t,in_=-normalize(p);float rr=dot(p,p),lam=max(0.,.10+.90*dot(Nn,in_)),back=max(0.,dot(Nb,-in_))/* the fire shines in from behind */,thru=pow(max(0.,.3+.7*dot(d,in_)),3.),sp=pow(max(0.,dot(reflect(d,Nn),uSun)),30.),flash=pow(.5+.5*cos(gT.x*(2.+3.*h)+a*40.+dot(Nn,vec3(3.,5.,7.))),9.)/* and each face flashes once as it turns */,line=exp(-ed/max(Px*1.1,W*.045)),vein=exp(-abs(T(p*3.+a).r-.5)/.02);
  vec3 tint=1.+.24*cos(6.2832*(dot(Nn,vec3(.7,1.1,.5))+a*3.+vec3(0.,.33,.67)));/* each face takes another part of the light */
  c=vec4(FIRE*tint*(.02+3.0*lam*lam*lam+1.5*back*back*smoothstep(0.,W*1.5,deep)+.6*thru*smoothstep(0.,W,deep)+2.6*flash*(.15+lam+back)+3.6*line*(.20+lam+thru)+.10*vein)/(.20+2.0*rr)+uSunC*(.02+.22*sq(max(0.,dot(Nn,uSun)))+8.*sp+.35*line),.88)*smoothstep(0.,Px*3.,deep);}
  return c;}
#endif
#if FORM==3
B threads(vec3 p,float r,vec3 n){ // Federation. Metal as thin as water: ropes that stretch, bend a little, and tear into drops at the end
  vec3 pp=p;p=bent(p,r,.42,.12);n=normalize(p);float a=veins(n*.50+sd*2.+r*.03,.50/max(r,.12)),b=T(n*.27+sd*5.).r+.14*(T(n*1.35+sd).g-.5),L=.50+1.1*smoothstep(.40,.66,b),x=r/min(L,1.);if(x>1.)return B(0.,0.,0.);
  float a2=veins(n*1.25+sd+r*.09,1.25/max(r,.12)),rope=smoothstep(.72,.90,a),thin=smoothstep(.74,.92,a2)*smoothstep(.45,.75,a),bead=smoothstep(.50,.66,T(n*1.1+r*1.7+sd).r),tear=mix(1.,bead*2.6,smoothstep(.30+.35*(1.-A),.80,x));
  return B((rope*rope*3.4*tear*(1.1-.7*x)+thin*1.5*tear+smoothstep(.50,.80,a)*(1.-x)*1.1)*smoothstep(1.,.93,x)+heart(pp,r,20.,1.6),smoothstep(.62,.42,a)*(1.-x)*1.5*smoothstep(.05,.3,r),1.16-.42*x+.22*rope+.2*exp(-r*5.));}
#endif
#if FORM==4
B storm(vec3 p,float r,vec3 n){ // Navy. The black slab splits like slate: torn sheets one behind the other. The current that the ship lived on runs over them as lightning and lights the dark gas between them
  vec3 pp=p;p=bent(p,r,.12,.06);float z=dot(p,N0),bt=gT.x*10.,beat=floor(bt),t=fract(bt);vec3 q=p-N0*z,jit=vec3(h11(beat+sd),h11(beat+.4),h11(beat+.8));float rr=length(q)+1e-3,g=0.,d=0.,li=0.;vec3 u=q/rr;
  for(int i=0;i<3;i++){float s=beat+float(i)*5.3+sd*3.;vec3 v=p-M[int(h11(s)*8.99)]*(.12+.40*h11(s+1.));li+=(1.25-t)*step(.20,h11(s+2.))*.016/(.005+dot(v,v));}
  float hot=0.;for(int i=0;i<5;i++){float s=float(i),c=(s-2.)*.21+.09*(R1[i]-.5),a=z-c-dot(u,M[i])*.12*rr;if(abs(a)>.16){R0[i]=a;continue;}vec3 k=M[i]*.7+sd;vec4 w4=T(u*.38+q*.22+k);float f=w4.r,L=(1.-.72*abs(c))*(.26+1.25*smoothstep(.38,.64,f*.8+w4.a*.16)),x=rr/L;a-=.10*(w4.g-.5);float l=on0?R0[i]:a;R0[i]=a;if(x>1.)continue;
    vec4 h4=T(u*1.7/max(.35,rr*1.6)*rr+q*.55+k*1.7);float e=h4.a*.7+T(q*2.9+k).a*.3,tear=smoothstep(.40,.56,h4.r+.22*(1.-x)),V1=sq(smoothstep(.58,.84,e)),w=.0055,sk=slice(l,a,0.,w),k1=smoothstep(1.,.90,x)*tear;
    vec4 b4=T(q*.62+k+jit);float b1=b4.r+.16*(T(q*2.3+jit.zxy).r-.5),bolt=exp(-abs(b1-.5)/.0075)*smoothstep(.38,.56,b4.g+.10*h11(beat+s))*(1.-x*.7);/* a thin crooked line in the sheet, new at each beat */
    g+=sk*k1*(.12+3.6*V1*(1.1-.7*x)+li*.16);hot+=sk*bolt*(1.3-t);d+=exp(-sq(a/.035))*smoothstep(1.,.6,x)*smoothstep(.58,.42,f)*1.8;}
  on0=true;return B(g*2.0+hot*15.*(1.-.55*A)+li*.010*smoothstep(1.,.3,r)+heart(pp,r,44.,1.5),d,1.06-.32*r+.55*min(hot,1.)+.06*min(li,2.)+.3*exp(-r*6.));}
#endif
#if FORM==5
B lobes(vec3 p,float r,vec3 n){ // NMB. What it pulled in was wound up. It leaves as two torn arms of a whirl, and as a thin jet at each pole
  vec3 pp=p;p=bent(p,r,.26,.14);n=normalize(p);float h=dot(p,N0),c=h/(r+1e-4),sn=sqrt(max(0.,1.-c*c)),rr=r*sn;float a=atan(dot(p,W0),dot(p,U0)),wind=log(rr+.06)*(2.3+1.5*sq(1.-A))/* wound up at first, and it unwinds */;
  float b=a-wind+sd*6.28;vec3 u=normalize(p-N0*h+1e-4),v=cross(N0,u),q=u*cos(wind)+v*sin(wind);/* the threads lie along the arms */
  float e=veins(q*.75+N0*c*.5+sd+rr*.35,1.0/max(r,.14)),f=grain(q*.45+p*.45+sd*3.,.8),V1=sq(smoothstep(.54,.84,e)),two=.5+.5*cos(b*2.+.9*(f-.5)),odd=.78+.22*cos(b),arm=smoothstep(.34,.95,two*odd+.42*(f-.5)),end=(.62+.46*odd)*(.55+.95*smoothstep(.34,.64,f)),x=rr/end;
  float thick=.020+.085*rr,disc=x<1.?exp(-sq((h+.10*(f-.5)*rr)/thick))*arm*(1.-x*x)*smoothstep(.02,.12,rr):0.;
  float jl=.92,jet=exp(-sq(rr/(.018+.075*abs(h)*(.5+f))))*smoothstep(jl,.25,abs(h)*(1.35-.7*f))*smoothstep(.03,.12,abs(h));
  return B(disc*(.10+3.4*V1)*2.3+jet*(.25+2.4*V1)*1.3+heart(pp,r,52.,2.2),1.0*smoothstep(.52,.36,f)*exp(-sq(h/(thick*1.8)))*smoothstep(1.,.5,rr)*(1.-arm*.6),1.10-.34*r+.22*V1+.3*exp(-r*6.));}
#endif
#if FORM==6
B fits(vec3 p){ // Guild. Tanks of all sorts, none like the next: each bursts to its own side, in its own time, with whatever fuel was in it. Crooked jets, soot, and dark gaps between them
  float R=length(p),g=0.,d=0.,h=0.,w=1e-3;vec3 p0=p,c=vec3(0.);p=bent(p,R,.50,.26);for(int i=0;i<9;i++){float s=sd*23.+float(i)*3.1,a=R1[i];vec3 k=normalize(M[i]+N0*(fract(a*5.)-.5)*.6);float len=.42+.56*fract(a*9.),al=dot(p,k)/len;if(al<-.35||al>1.)continue;al=max(al,0.);vec3 q=p-k*al*len;float Rr=.035+(.07+.17*fract(a*13.))*pow(al,.7),x=length(q)/Rr;if(x>1.8)continue;
    float f=grain(p*1.1+k*.4-k*al*.35+s,1.2);x*=max(.57,2.3-2.5*f);x=max(x,sq(al*(1.40-.75*f)));if(x>1.)continue;float e=veins(p*1.35-k*al*.5+s,1.4);
    float t=gT.x-1.1*fract(a*23.)*step(2.,float(i)),o=t<0.?.12:(.35+fract(a*17.))*(.30+1.3*exp(-t*2.6)+.35*sq(sin(t*7.+a*30.)))/* it starts, coughs, burns on */,in_=min(1.,1.8*(1.-x));
    g+=in_*(.02+4.2*sq(smoothstep(.52,.80,e*.85+f*.15)))*o*(1.3-al*.6);d+=in_*(.10+2.2*smoothstep(.55,.38,f))*smoothstep(.1,.6,al);h+=in_*(1.22-.26*al-.2*x)*(.86+.22*o);w+=in_;int u=i-4*(i/4);c+=in_*(u==0?vec3(1.):u==1?vec3(1.,1.10,1.40):u==2?vec3(1.,.72,.8):vec3(.92,1.,1.55));}
  hue=mix(vec3(1.),c/w,smoothstep(.05,.3,R));return B(g*3.6+heart(p0,R,30.,3.2),d,h/w+.25*exp(-R*6.));}
#endif
#if FORM==7
B films(vec3 p,float r,vec3 n){ // UIC. The field tears like foam: open cells with thin skins, bright where the eye looks along them. The tear begins at one side and runs through
  vec3 pp=p;p=bent(p,r,.30,.0);n=normalize(p);float tn=dot(n,LEAN),r1=pow(max(r,1e-3),.8);vec3 q=n*r1*.205+sd*2.;q+=(T(p*.85+sd).agr-.5)*.022;/* else the grid of the noise shows as straight lines in the skins */float a=T(q).b*.80+.20*T(q*2.1+.3).b,f=grain(p*.6+sd,.7),e=veins(p*.9+sd,1.),x=r/(.74+.24*tn+.55*(T(n*.9+p*.3+sd).r-.5));if(x>1.){on0=false;return B(0.,0.,0.);}
  float w=.0085,l=on0?F1:a,s1=slice(l,a,.40,w),s2=slice(l,a,.50,w*.8),s3=slice(l,a,.61,w),gone=A*1.5-.35-.55*tn,hole=smoothstep(gone,gone+.12,f),sh=smoothstep(.05,.30,x)*smoothstep(1.,.72,x);F1=a;on0=true;
  return B((s1+s2*.7+s3)*3.0*hole*sh*(.35+1.8*sq(smoothstep(.45,.8,e)))+.5*sq(smoothstep(.60,.86,e))*sq(1.-x)+heart(pp,r,60.,1.4),0.,1.12-.32*x+.3*exp(-r*6.));}
B plates(vec3 p,float r,vec3 n){ // UIC, another try (?plates). The field that held the ship together breaks like a shell: a hard small sun in the middle, and round it bent plates of light, each torn along its rim, that fly apart
  float g=0.,d=0.,rim=0.,cr=.13*(1.-smoothstep(.12,.55,A)),c=length(p+(T(p*2.6+sd).rga-.5)*.16)-cr,cl=on0?F1:c;F1=c;float seam=veins(normalize(p)*.9+sd*4.,.9/max(r,.1));
  g+=smoothstep(.012,-.012,c)*9.*step(.004,cr)*(.12+1.6*sq(smoothstep(.45,.8,seam)))+slice(cl,c,.0,.010)*4.*step(.004,cr)+exp(-max(c,0.)*20.)*.5*step(.004,cr);/* the core has an edge, and seams of light in it */
  vec3 pb=bent(p,r,.10,.05);
  for(int i=0;i<6;i++){vec3 m=M[i];float h=R1[i],a0=.36+.56*fract(h*7.+float(i)*.17),cu=.26+.50*fract(h*13.);/* where the plate stands, and how strongly it is bent */vec3 o=m*(a0-cu);vec3 v=pb-o;float q=length(v),a=q-cu,l=on0?R0[i]:a;R0[i]=a;if(min(abs(a),abs(l))>.09&&a*l>0.)continue;vec3 u=v/q;float t=dot(u,m);vec3 k=u*(.55+.5*cu)+m*float(i)*.37+sd*3.;
    float f=T(k*.62).r,f2=T(k*2.1).r,wide=.56+.26*fract(h*23.),e=t-wide+(f-.5)*1.15+(f2-.5)*.34-.22*A;/* more than 0: inside its torn rim */if(e<=-.04)continue;
    float ed=exp(-abs(e)/.030),ve=sq(smoothstep(.60,.86,T(k*1.15+.3).a*.62+T(k*3.3).a*.38)),hole=smoothstep(.33,.40,T(k*1.7+.6).g+.10*(1.-A)),sk=slice(l,a,0.,.0065);
    g+=sk*smoothstep(-.02,.01,e)*hole*(1.0+8.0*ve+13.*ed)*(1.25-.5*a0);rim+=sk*ed;d+=exp(-sq(a/.03))*smoothstep(0.,.06,e)*hole*.9;}
  float w=sq(smoothstep(.62,.88,veins(n*1.2+p*.3+sd,1.2/max(r,.2))))*smoothstep(.9,.3,r)*smoothstep(.10,.22,r)*.5;on0=true;/* a few thin rays, no fog */
  return B(g*2.3+w,d,1.10-.30*r+.35*min(rim,1.)+.5*smoothstep(.02,-.02,c));}
#endif
#if FORM==8
// ASI. A true fire first, white and cold. Then the hull: close to where it stood it comes apart in rows, all along its three axes, each sliver as far from the next. Farther out the long needles of its frame turn over, large ones and small ones. All of it is black: it stands dark before the fire, and only its edges and its inner sides take the light
B glare(vec3 p,float r,vec3 n){return burst(p,r,.88,4.4,.44);}
vec3 black(vec3 p,vec3 N,float edge,float w,float k){vec3 in_=-normalize(p);float lam=max(0.,dot(N,in_));return FIRE*k*(.42*sq(lam)+.9*exp(-edge/w)*(.12+lam))/(.20+3.4*dot(p,p))+uSunC*(.006+.04*max(0.,dot(N,uSun))+.12*exp(-edge/w));}
vec4 solid(vec3 o,vec3 d,float far,out float th){th=far;vec4 c1=vec4(0.);float sz=1.6/(.8+.34*GROW);
  for(int i=0;i<34;i++){float a=R1[i],h=fract(a*7.3),r0=.46+.44*fract(a*17.),L=(i<12?.17+.25*h:.08+.18*h*h)*sz;L=min(L,.45);vec3 m=M[i],at=m*r0*(1.+.20*dot(m,LEAN));at*=min(1.,(.99-L)/length(at));vec3 k=at-o;float b=dot(k,d);if(b<0.||dot(k,k)-b*b>L*L)continue;
    vec3 A3=vec3(dot(m,N0),dot(m,U0),dot(m,W0)),B3=abs(A3),ax=B3.x>B3.y&&B3.x>B3.z?N0*sign(A3.x):B3.y>B3.z?U0*sign(A3.y):W0*sign(A3.z),s=normalize(cross(ax,rdir(a*91.)));float w=smoothstep(.38,.80,r0)*(gT.x*(.4+1.6*fract(a*31.))+1.2*(fract(a*43.)-.5));float W=L*(.105+.08*fract(a*13.))+.008*sz,t=shard(k,d,ax*cos(w)+cross(s,ax)*sin(w),L,W,.45,a,4);if(t<0.||t>th)continue;
    th=t;c1=vec4(black(o+d*t,Nn,ed,max(Px*1.0,W*.09),2.6),1.);}
  const float G=.185;vec3 lo=vec3(dot(o,N0),dot(o,U0),dot(o,W0))/G+.5,ld=vec3(dot(d,N0),dot(d,U0),dot(d,W0))/G;ld+=vec3(1e-5);float b=dot(o,d),q=b*b-dot(o,o)+.85;if(q<0.)return c1;q=sqrt(q);float t=max(0.,-b-q);vec3 c=floor(lo+ld*(t+1e-4)),st=sign(ld),iv=1./ld,nx=(c+max(st,0.)-lo)*iv,dl=abs(iv);
  for(int i=0;i<24;i++){float rr=length(c)*G,h=h11(dot(c,vec3(1.,7.3,13.7))+sd);vec3 A3=abs(c);if(rr<.52+.30*h&&rr>.12&&mod(c.x+c.y+c.z,2.)<.5){vec3 lng=A3.x>=A3.y&&A3.x>=A3.z?vec3(1.,.15,.30):A3.y>=A3.z?vec3(.30,1.,.15):vec3(.15,.30,1.),hf=lng*(.16+.33*fract(h*7.))*min(1.,sz*1.3)*vec3(1.),l=lo-.5-c,m=-l*iv,k=abs(iv)*hf,n1=m-k,n2=m+k;float a=max(n1.x,max(n1.y,n1.z)),e=min(n2.x,min(n2.y,n2.z));
      if(a<e&&a>0.){if(a>th)return c1;th=a;vec3 s=-st*step(n1.yzx,n1.xyz)*step(n1.zxy,n1.xyz),g=(hf-abs(l+ld*a))*G+abs(s)*9.;return vec4(black(o+d*a,N0*s.x+U0*s.y+W0*s.z,min(g.x,min(g.y,g.z)),max(Px*.8,.0022),1.),1.);}}
    if(nx.x<nx.y&&nx.x<nx.z){nx.x+=dl.x;c.x+=st.x;}else if(nx.y<nx.z){nx.y+=dl.y;c.y+=st.y;}else{nx.z+=dl.z;c.z+=st.z;}if(min(nx.x,min(nx.y,nx.z))>min(th,q-b))break;}
  return c1;}
#endif
vec3 warm(float T0,int f){float k=clamp((T0-1.1)/2.6,0.,1.);vec3 c=k>.5?mix(MID[f],HOT[f],k*2.-1.):mix(COOL[f],MID[f],k*2.);return c*exp(3.1*(T0-2.2))/(1.+.030*exp(3.1*(T0-2.2)));}
vec4 look(){vec3 d=normalize(vR),o=(uEye-gO.xyz)/gO.w;float b=dot(o,d),q=b*b-dot(o,o)+1.;if(q<0.)return vec4(0.);q=sqrt(q);float t0=max(0.,-b-q),wl=0.,cov=0.;for(int i=0;i<4;i++){float x=front(wall(d,vec2(i&1,i>>1)*1.2-.6)/gO.w,t0,-b+q);if(x>t0){cov+=.25;wl=max(wl,x);}}float t1=min(-b+q,wl);if(t1<=t0)return vec4(0.);
 A=gT.y;sd=gN.w;Q=1.;N0=normalize(gN.xyz+1e-5);U0=normalize(cross(N0,abs(N0.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.)));W0=cross(N0,U0);{float a=sd*6.2832;U0=U0*cos(a)+W0*sin(a);W0=cross(N0,U0);}S0=uSun;const int f=FORM;ready(f);SLIM=max(0.,length(gN.xyz)-1.);LEAN=gG.w>8.?rdir(sd*53.+.7):vec3(sqrt(max(0.,1.-gG.x*gG.x))*vec2(cos(gG.w),sin(gG.w)),gG.x);Px=max((TILED?1./(gA.z*sqrt(max(1e-6,dot(o,o)-1.))):uPx)*max(length(o)-.6,.05),1e-4);
 float N=max(8.,gG.z*.5*(t1-t0))/* a short way through the ball needs fewer steps. No whole number: where it jumped from one to the next, a seam ran through the gas */,dt=(t1-t0)/N,ij=${DITHER};vec3 s=vec3(0.);
#if FORM==2||FORM==8
 GROW=.45+3.75*(.72*(1.-exp(-gT.x*2.4))+.28*gT.y);FIRE=warm(gT.z*1.12,f)*gT.w*.16;float th;vec4 so=solid(o,d,t1,th);if(so.a>.99){t1=max(th,t0+1e-3);N=max(4.,gG.z*.5*(t1-t0));dt=(t1-t0)/N;}
#endif
 float al=0.,none=0.;bool leapt=false;float ph=.35+1.4*pow(max(0.,.5+.5*dot(d,uSun)),5.),in_=smoothstep(.5,1.6,length(o)),near=mix(.05,1.,in_);
 for(float i=0.;i<N;i++){float t=t0+(i+ij)*dt;if(t>t1)break;
#if FORM==2
 if(so.a>0.&&t>th){s+=(1.-al)*so.rgb;al+=(1.-al)*so.a;so.a=0.;}
#endif
 vec3 p=o+d*t;float r=length(p)+1e-4;if(r>1.){on0=false;continue;}vec3 n=p/r;
p*=1.27/(1.+.24*dot(n,LEAN)+.11*dot(n,rdir(sd*17.+.3))*.7);p+=N0*dot(p,N0)*SLIM;/* a long hull bursts to its sides first, and the fire comes out farthest at the hole that the shot made: LEAN. It is never past the ball that holds it: state() makes that larger */r=length(p)+1e-4;if(r>1.){on0=false;continue;}
 B g;
  g=BODY;
  if(g.g+g.d<1e-3){/* two empty places: the next one is left out. When it was wrong to do so, the ray goes back */if(none>0.&&length(o)>1.2&&!(FORM==6&&dt>12.*Px)){i+=1.;leapt=true;}none=1.;/* never round the eye, and never in the thin plumes of the Guild when they stand large: an edge that one depth misses showed as a block */continue;}if(leapt){leapt=false;none=0.;if(FORM!=4&&FORM!=7){i-=2.;continue;}g.g*=2.;/* thin skins: their light over both steps is known already */}none=0.;float e=near*smoothstep(1.,.92,r)*(t0<=0.?smoothstep(.02,.5,t):1.);float gg=g.g*gT.w*e*(1.+.45*dot(n,LEAN)*smoothstep(.05,.5,r)),du=g.d*gG.y*e,k=(gg*.55+du*2.2)*dt;if(k<1e-4)continue;
  float Tq=gT.z*g.h;vec3 L=warm(Tq,f)*hue*gg*1.5*dt;/* the dust: lit by the sun, and from inside by the fire */float rel=du>.02?T(p*.9+sd).r-T(p*.9+sd+uSun*.05).r:0.;vec3 D=uSunC*ph*SOOT[f]*(1.+2.6*rel)+warm(gT.z*1.05,f)*.05/(1.+r*r*18.);k=1.-exp(-k);s+=(1.-al)*(L+D*(1.-exp(-du*2.2*dt)));al+=(1.-al)*k;if(al>.965)break;}
#if FORM==2
 {vec3 v=spray(o,d,min(wl,2.*length(o)+2.));s+=FIRE*(1.+.13*cos(6.2832*(v.z*2.+vec3(0.,.33,.67))))*(v.x+v.y*(1.-al))*2.0*near;}
#endif
float open=SHINE[f]*(1.+3.6*smoothstep(.12,1.1,gT.x));s*=open;/* the gas cools to a tenth of its light in a second, and the eye opens as it does: the fire stays a fire until it goes out */
#if FORM==2||FORM==8
 if(so.a>0.){s+=(1.-al)*so.rgb*(FORM==2?open:1.);al+=(1.-al)*so.a;}
#endif
return vec4(s,al*.9)*cov;/* a shot in front of the fire is drawn before it. It must shine through */}
${SHARE}`;

// so much smaller or larger than the others is the ball that holds a form: size. The Guild's plumes leave much of it empty
// all numbers of one blast of age a: { R, t, T, light, dust }. r: radius of the damage, o: grow, life, pace as in fx-blast.js. The size over time is that of the old blasts, so none is smaller than before
export function state(F, r, a, { grow = 4.2, life = 2.8, pace = 3, gas = 3 } = {}) { const t = a / life; if (a < 0 || t > 1) return null; const b = a * Math.min(1.3, (20 / r) ** .35), R = r * (F.size ?? 1.24) * (.45 + (grow - .45) * (.72 * (1 - Math.exp(-b * pace)) + .28 * t)), k = b / F.last, thin = Math.min(1, (1 - t) * 2.2) / (1 + .10 * (R / r / (F.size ?? 1.24)) ** 2); return { R, t, T: 1.5 + 2.6 * (.72 * Math.exp(-k * 3.4) + .32 * Math.exp(-k * .6)) /* the white goes fast, so the eye sees the body and not a lamp, and the last light stays long */, light: 3 * gas * F.glow * thin, dust: 4 * F.dust * thin * Math.min(1, a * 3) * (life < 2 ? .4 : 1) /* a small blast is over before it makes soot */ }; }
// ---- page
export const NEAR = 32 /* the least for a fire round the eye, a quarter less on a slow card: with fewer steps its thin edges fall apart, so its picture gets smaller first */, LIVE = 96 /* blasts in one picture. A ship that breaks has up to 18, and many may break in the same second */, MOST = 72, LEAST = 22, WORK = 6e6, STORED = 2e6 /* the same for the store (fx-tiles.js). Half as much more when a fire is close: hulls move faster there */, SIZES = [1, .72, .52, .38, .28]; // steps through the middle of a ball, and points x steps in one picture, over all blasts together. SIZES: how much smaller the picture is drawn when the fire fills the screen
// steps for a ball so many points wide: with more, nobody sees a difference (looked at from 180 to 900 points). The Navy's bolts are thinner than a step
export const stepsOf = (wide, form) => Math.max(LEAST, Math.min(MOST, (22 + .048 * wide) * (form === 'jsn' ? 1.5 : 1)));
// balls: [points of the screen, steps]. What a picture may cost is fixed: first there are fewer steps, down to LEAST, then the picture of the fire gets smaller. A ship seen from the seat never is. → { less: factor on all steps, size: place in SIZES }
export function plan(balls, q = 1, was = 0) { const most = WORK * Math.max(.35, q); let all = 0, low = 0; for (const [a, n, least = LEAST] of balls) { all += a * n * .66; low += a * Math.min(n, least) * .66; } let size = q < .75 ? 1 : 0; /* a slow card: a little smaller at once */ while (size < SIZES.length - 1 && low * SIZES[size] ** 2 > most * (size < was ? .85 : 1) /* it does not jump to and fro */) size++; return { less: all ? Math.min(1, Math.max(low / all, most / (all * SIZES[size] ** 2))) : 1, size }; }
const WANT = new Map() /* maker → when it was asked for */, OLDER = 6e4; export const wants = (form) => { if (form) WANT.set(form, performance.now()); }; // the makers of this fight: their programs are made in the first pictures, never at the first death
const UPV = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`, UPF = `varying vec2 vU;uniform sampler2D uG;void main(){/* three by three points. At any place each of the four depths counts the same, so their pattern goes out. The mean is taken as the eye sees light, not as it adds up (SHARE does the same): else an edge against the dark shows its points as steps */ivec2 z=textureSize(uG,0);vec2 p=vU*vec2(z)-.5,i=floor(p+.5);vec4 c=vec4(0.);for(int k=0;k<9;k++){vec2 q=i+vec2(k%3,k/3)-1.,w=clamp(1.5-abs(p-q),0.,1.)*.5;vec4 s=max(texelFetch(uG,clamp(ivec2(q),ivec2(0),z-1),0),vec4(0.));c+=vec4(s.rgb/(1.+max(s.r,max(s.g,s.b))),s.a)*w.x*w.y;}gl_FragColor=vec4(c.rgb/max(.016,1.-max(c.r,max(c.g,c.b))),min(c.a,1.));${SAFE}}`;
const KEYS = ['iO', 'iN', 'iT', 'iG'];
export class Nova {
  // old: { vert, frag } of the blast before this one, for the Reach. frag asks for STEPS and START
  constructor(pane, sun, old) {
    this.pane = pane; this.sun = sun; this.old = old; this.since = performance.now() - OLDER; /* ms. Makers that nobody asked for since then are not made */ this.k = { value: 1 }; const S = pane.share; this.u = { uZ: S.uZ, uNF: S.uNF, uFwd: S.uFwd, uEye: S.uEye, uQ: S.uQ, uK: this.k, uN: { value: volume() }, uSun: { value: V(0, 1, 0) }, uSunC: { value: V(1, 1, 1) }, uPx: { value: .001 }, uV: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() } };
    this.l = Array.from({ length: LIVE }, () => ({ p: V(), d: V() })); this.n = 0; this.forms = {}; this.low = new THREE.Scene(); this.small = null; this.up = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...OVER, depthTest: false, uniforms: { uG: { value: null } }, vertexShader: UPV, fragmentShader: UPF })); this.up.frustumCulled = this.up.visible = false; this.up.renderOrder = 6; pane.scene.add(this.up); this.up.onBeforeRender = (r) => this.lower(r); this.tiles = new Tiles(pane, this.u, LIVE); this.tiles.m.onBeforeRender = (r) => { this.aim(r); this.tiles.draw(r); }; this.half = false; this.size = 0;
  }
  // one maker: m draws straight into the picture, R too, but before all others, T into the store. All three are the same program
  form(id) { return this.forms[id] ??= (() => {
    const reach = id === 'mma', keys = reach ? ['iO', 'iD', 'iR', 'iG'] : KEYS, uniforms = { ...this.u }, vertexShader = reach ? `uniform mat4 uV,uP;\n#define viewMatrix uV\n#define projectionMatrix uP\n${this.old.vert}` : NOVA_V, fragmentShader = reach ? this.old.frag : NOVA_F(FORMS[id].id);
    const part = (max, store) => { const g = new THREE.InstancedBufferGeometry(), A = {}; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k of [...keys, 'iA', 'iX']) g.setAttribute(k, A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, ...(store ? { blending: THREE.NoBlending } : {}), depthTest: false, side: THREE.DoubleSide, uniforms, vertexShader, fragmentShader })); m.frustumCulled = m.visible = false; m.renderOrder = 7; if (store) this.tiles.scene.add(m); else { m.onBeforeRender = (r) => this.aim(r); this.pane.scene.add(m); } return { m, g, A, n: 0 }; };
    const F = { ...part(LIVE), R: part(LIVE), T: part(LIVE * 4, true), keys, made: 0 }; F.m.renderOrder = 6.5; F.R.m.renderOrder = 7.5; /* far and small ones go behind those of the store, a fire round the eye before them */ return F; })(); }
  // one draw of the blast q. to: a part of its maker. A: its place in the store, or none
  put(q, F, to, steps, at, up) { const n = to.n++, { A } = to, s = q.s; if (at) A.iA.setXYZW(n, ...at); else A.iA.setXYZW(n, 0, 0, 0, 0); if (up) A.iX.setXYZW(n, up.x, up.y, up.z, steps); else A.iX.setXYZW(n, 0, 1, 0, steps); if (q.old) { for (const k of F.keys) A[k].setXYZW(n, ...q.old[k]); return; }
    A.iO.setXYZW(n, q.p.x, q.p.y, q.p.z, s.R); A.iN.setXYZW(n, q.d.x, q.d.y, q.d.z, q.seed); A.iT.setXYZW(n, q.a, s.t, s.T, s.light); A.iG.setXYZW(n, q.hz, s.dust, steps, q.ha); }
  // the pane draws with a flat eye, so the real one comes as numbers
  aim(r) { const { eye } = this.pane, u = this.u, t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(Z2).y; u.uV.value.copy(eye.matrixWorldInverse); u.uP.value.copy(eye.projectionMatrix); u.uPx.value = 2 / (eye.projectionMatrix.elements[5] * h); }
  lower(r) { const { rt } = this.pane, k0 = SIZES[Math.max(1, this.size)], w = Math.ceil(rt.width * k0), h = Math.ceil(rt.height * k0), S = this.small ??= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); if (S.width !== w || S.height !== h) S.setSize(w, h); this.up.material.uniforms.uG.value = S.texture; const cur = r.getRenderTarget(), a = r.getClearAlpha(); r.getClearColor(C0); r.setClearColor(0, 0); this.k.value = rt.width / w; r.setRenderTarget(S); r.clear(); r.render(this.low, this.pane.cam); r.setClearColor(C0, a); r.setRenderTarget(cur); this.k.value = 1; }
  // a place for a blast of radius R. When all are taken, the smallest one makes room: no ship dies without its fire
  place(R) { if (this.n < LIVE) return this.l[this.n++]; let m = this.l[0]; for (const q of this.l) if (q.s.R < m.s.R) m = q; return m.s.R < R ? m : null; }
  // one blast in this picture only
  now(p, r, a, o) { const F = FORMS[o.form], s = F && state(F, r, a, o); if (!s) return null; const q = this.place(s.R); if (!q) return null; q.p.copy(p); q.d.copy(o.d); if (q.d.lengthSq() < 1e-6) q.d.set(0, 1, 0); q.d.normalize().multiplyScalar(1 + Math.max(0, Math.min(.5, o.slim ?? .15))); const h = o.hit, hl = h ? Math.hypot(h.x, h.y, h.z) : 0; q.hz = hl ? h.z / hl : 0; q.ha = hl ? Math.atan2(h.y, h.x) : 9; q.f = o.form; q.F = F; q.a = a; q.seed = ((o.seed || 1) * .283) % 1; q.r = r; q.most = r * (F.size ?? 1.24) * (o.grow ?? 4.2); q.s = s; q.old = null; return q; }
  // a blast that is packed already (the Reach)
  give(x, y, z, R, a, most, old) { const q = this.place(R); if (!q) return; q.p.set(x, y, z); q.a = a; q.seed = old.iD[3]; q.most = most; q.r = most; q.f = 'mma'; q.s = { R }; q.old = old; }
  step() {
    for (const [f, at] of WANT) if (at > this.since) this.form(f); if (this.sun) { this.u.uSun.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); const c = this.sun.color, k = this.sun.intensity * .13; this.u.uSunC.value.set(c.r * k, c.g * k, c.b * k); }
    const { eye, rt } = this.pane, { tiles } = this, W = rt.width, H = rt.height, e = eye.matrixWorld.elements, f = H * eye.projectionMatrix.elements[5] / 2, q0 = quality.value, l = this.balls ??= [], some = this.some ??= []; E0.set(e[12], e[13], e[14]);
    for (const F of Object.values(this.forms)) F.n = F.T.n = F.R.n = 0; for (let i = 1; i < this.n; i++) for (let j = i; j > 0 && this.l[j].s.R < this.l[j - 1].s.R; j--) { const q = this.l[j]; this.l[j] = this.l[j - 1]; this.l[j - 1] = q; } /* small ones first: the large fire goes round them, and their soot is no black ball in front of it */
    l.length = some.length = 0; if (tiles.due && !tiles.off) tiles.turns.lose(); tiles.turns.begin(E0); tiles.turns.sharp = q0 < .75 ? 512 : SHARP; SEES.setFromProjectionMatrix(VP.multiplyMatrices(eye.projectionMatrix, VP.copy(eye.matrixWorld).invert())); const t1 = performance.now(), pace = Math.max(.4, Math.min(2, (t1 - (this.t0 ?? t1)) * .06)) /* of a sixtieth of a second */; this.t0 = t1; let round = false, top = 0;
    const far = this.far ??= []; far.length = 0; for (let i = 0; i < this.n; i++) { const q = this.l[i], R = q.s.R, d = q.p.distanceTo(E0), x = d > R * 1.05 ? f * R / Math.sqrt(d * d - R * R) : W; q.R = R; q.wide = 2 * x; q.at = null; q.full = q.wide * Math.max(1, q.most / R); q.key = `${q.f}${q.seed.toFixed(4)}${q.r.toFixed(1)}`; q.out = !SEES.intersectsSphere(BALL.set(q.p, R * 1.2)); q.near = d <= R * 1.2; if (!q.out) top = Math.max(top, q.wide); if (q.wide > SMALL && !q.near && !tiles.off) far.push(q); }
    tiles.turns.share(far); for (let i = far.length - 1; i >= 0; i--) { const q = far[i]; if (q.out) { q.at = tiles.turns.hold(q); continue; } q.steps = Math.max(LEAST - 6, Math.round(stepsOf(Math.min(SHARP, q.wide), q.f) * (q.f === 'nmb' || q.f === 'mma' ? 1 : .7))) /* four neighbors see four depths. The whirl is a thin sheet that a step can miss, and so are the last flames of the Reach */; q.at = tiles.turns.add(q, E0); }
    for (let i = 0; i < this.n; i++) { const q = this.l[i]; if (q.at || q.out) continue; /* nobody sees it */ if (q.near) round = true; q.steps = stepsOf(q.wide, q.f); l.push([Math.min(W * H, .7854 * q.wide * q.wide), q.steps, q.near ? NEAR * Math.min(1, .5 + .5 * q0) : LEAST]); some.push(q); }
    const due = tiles.turns.end(STORED * (1 + .5 * Math.max(0, Math.min(1, (top - 400) / 300))) * Math.max(.35, q0) * pace); for (const j of due) { const { q } = j.e, F = this.form(q.f); this.put(q, F, F.T, q.steps, cell(j), j.e.up); }
    for (let i = 0; i < this.n; i++) if (this.l[i].at) tiles.show(this.l[i].at); tiles.send(due.length > 0 || Object.values(this.forms).some((F) => F.made < 2));
    const P = this.plan = plan(l, q0, this.size); this.size = P.size; this.half = P.size > 0; for (const q of some) { const F = this.form(q.f); this.put(q, F, q.near || q.wide > 400 ? F.R : F, Math.max(LEAST, Math.round(q.steps * P.less))); }
    for (const F of Object.values(this.forms)) { const first = F.made < 2; /* nothing to see, but the card makes its program now */ if (first) { F.made++; for (const X of [F, F.T]) if (!X.n) X.A.iO.setXYZW(0, 0, 0, 0, 0); } const to = this.half && F.n + F.R.n ? this.low : this.pane.scene; for (const X of [F, F.R]) if (X.m.parent !== to) to.add(X.m); for (const [X, n] of [[F, F.n || +first], [F.R, F.R.n], [F.T, F.T.n || +first]]) { X.g.instanceCount = n; X.m.visible = n > 0; if (n) for (const x of Object.values(X.A)) x.needsUpdate = true; } } this.up.visible = this.half && some.length > 0; this.up.renderOrder = round ? 7.5 : 6.5; this.n = 0;
  }
  free() { for (const F of Object.values(this.forms)) for (const X of [F, F.R, F.T]) { X.m.removeFromParent(); X.g.dispose(); X.m.material.dispose(); } this.tiles.free(); this.up.removeFromParent(); this.up.geometry.dispose(); this.up.material.dispose(); this.small?.dispose(); }
}
const E0 = new THREE.Vector3(), VP = new THREE.Matrix4(), SEES = new THREE.Frustum(), BALL = new THREE.Sphere(), Z2 = new THREE.Vector2(), C0 = new THREE.Color();
