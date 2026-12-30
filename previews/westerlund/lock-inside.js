// What a hole or a cut shows: the inside of the ship. No triangles: the hull itself draws it. A part of the hull that is seen through a hole asks where the solid ship begins on the line from the eye to it (inHole), and there it paints what is cut open: decks, frames, bulkheads, the rooms behind them, and the real modules of this ship at their real places (inShip). Plan and reasons: docs/tasks/westerlund-inside-and-damage.md
//   INSIDE: the text for the hull shader (lock-wear.js). It uses torn() and cutAt(), the same sums that cut the hole, so that both end at the same edge   insideOf(A) → its numbers for one ship: uMod, uKind, uRoom
import { THREE } from './fx-core.js'; import { filled } from './lock-solid.js';
export const MODS = 8, KINDS = { reactor: 1, bridge: 2, missiles: 3, folder: 4, tank: 5, gun: 6 }, STEPS = 12 /* looks along the line, in each of at most three holes */, HALVES = 3;
export const INSIDE = `uniform vec4 uMod[${MODS}];uniform float uKind[${MODS}],uPix,uDead,uDeep;uniform vec3 uEye,uRoom,uBl,uBs;uniform float uBc;uniform sampler3D uBox;
bool buried(vec3 v,vec3 n){return textureLod(uBox,(v+n*uBc*2.5-uBl)/uBs,0.).r>.5;} // this side of the plate has never seen the open sky
float gLod;bool isOpen(vec3 v){bool o=uHit[0].w>0.&&torn(v,textureLod(uN,(v/uP*2.1+3.)/12.,gLod).r+.055)<TEAR||uCuts>0.&&cutAt(v,gLod)>0.;return o&&textureLod(uBox,(v-uBl)/uBs,0.).r>.35;} // only where the ship was solid: the empty space in front of a wound is no hole // the noise is read at the size of a point there: inside a branch the graphics chip cannot find that by itself
// where the solid ship begins behind the last hole before E. at: metres from the eye. false: no hole in between
bool inHole(vec3 E,out float at){vec3 D=E-uEye;float L=length(D),lim=L;D/=L;gLod=max(0.,log2(L*uPix/(uP*.06)));
 for(int k=0;k<3;k++){float b=-1.,a=0.;for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;vec3 o=uEye-uHit[i].xyz;float B=dot(o,D),h=B*B-dot(o,o)+R*R*1.21;if(h<0.)continue;h=sqrt(h);float t1=min(h-B,lim),t0=-B-h;if(t1>0.&&t0<lim&&t1>b){b=t1;a=max(t0,0.);}}
  if(uCuts>0.)for(int i=0;i<4;i++){if(uCut[i].w>1e8)continue;float s=dot(uCut[i].xyz,D);if(s>-1e-4)continue;float t=(uCut[i].w-dot(uCut[i].xyz,uEye))/s,J=-.6*uP*abs(uJag[i])/s-4.6*uTear/s,t1=min(t+J,lim);if(t1>0.&&t-J<lim&&t1>b){b=t1;a=max(t-J,0.);}}
  if(b<0.)return false;int n=int(clamp((b-a)/(L*uPix)*.4,3.,${STEPS}.)); /* a look for about each second point of the screen: from far away a hole is some points wide */ float st=(b-a)/float(n),hi=b,t=b;bool got=isOpen(uEye+D*(b-1e-3*L*.01));for(int i=0;i<${STEPS}&&!got;i++){if(i>=n)break;t-=st;if(isOpen(uEye+D*t)){got=true;break;}hi=t;}
  if(got){float lo=t;if(hi==t){at=t;return true;}for(int i=0;i<${HALVES};i++){if(hi-lo<L*uPix*.5)break;float m=(lo+hi)*.5;if(isOpen(uEye+D*m))lo=m;else hi=m;}at=hi;return true;}lim=a;if(lim<=0.)return false;}return false;}
float hIn(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// the light of one room: lamps while the ship lives, fire near a young hole
vec3 lampOf(float h){return h<.5?vec3(1.,.74,.44):h<.8?vec3(.70,.86,1.):vec3(1.,.22,.12);}
// P: where the ship is cut, D: the way of the eye, far: metres to the skin behind it, pw: metres in one point of the screen, hot: how young the hole is. alb: metal for the lamps of the scene, returns light of its own
vec3 inShip(vec3 P,vec3 D,float far,float pw,float hot,out vec3 alb){
 // a wreck: few decks, thick and thin, at uneven heights, most walls between them torn out, and large parts gone altogether
 vec3 C=uRoom*mix(vec3(1.),vec3(1.7,2.1,2.4),uRuin),g=P/C;g.y+=uRuin*(.30*sin(g.y*2.1)+.10*sin(g.x*.9+g.z*.7));vec3 f=fract(g),c=floor(g),e=min(f,1.-f)*C,th=vec3(.060,.085,.060)*C.y;float gone=0.;if(uRuin>.5){float h=hIn(vec3(c.y+floor(f.y+.5),3.,8.));th=vec3(.05,.045+.13*h*h,.05)*C.y;gone=smoothstep(.50,.56,fbm(P/uP*.42+5.)+.12*(h-.5));}float fine=clamp(1.6-pw/(C.y*.22),0.,1.),live=(1.-uDead)*uLive,cut=0.;vec3 o=vec3(0.);alb=vec3(.05);
 vec3 w=1.-smoothstep(th,th+max(vec3(pw),th*.3),e);float two=(1.-smoothstep(th.y*.35,th.y*.35+pw,abs(f.y-.46)*C.y))*step(.55,hIn(c+2.))*fine;cut=max(w.y,max(w.x*step(.3+.42*uRuin,hIn(c+floor(f.x+.5)*vec3(1.,0.,0.))),w.z*step(.35+.40*uRuin,hIn(c.zyx+floor(f.z+.5)*vec3(0.,0.,1.)))));cut=max(cut,two*(1.-uRuin))*(1.-gone);
 // the modules: a body that is cut open, or its shell deep in a room
 float body=1e9;int kind=0;vec3 bn=vec3(0.);for(int i=0;i<${MODS};i++){float r=uMod[i].w;if(r<=0.)break;vec3 q=P-uMod[i].xyz;float d=length(q)/r;int K=int(uKind[i]);
  if(d<1.){float a=atan(q.z,q.y),wide=pw/r,ring=max(smoothstep(.90,.91+wide,d),1.-smoothstep(.030,.040+wide,abs(d-.52))),rib=smoothstep(.75,.90,abs(sin(a*7.)))*step(.55,d)*step(d,.90),coil=.5+.5*sin(d*70.);alb=mix(vec3(.05,.055,.06)+.05*coil*step(.30,d)*fine,vec3(.34,.35,.37),max(ring,rib*.55));
   if(K==1){float p=.75+.25*sin(uTime*9.+d*20.);o=vec3(.55,.95,1.5)*(smoothstep(.40,.12,d)*3.8*p+1.0*exp(-d*2.6))*mix(.05*(1.-.9*uRuin),1.,live)+uFire*1.5*uDead*.6*smoothstep(.5,.0,d);}
   else if(K==2){vec3 z=fract(q/r*7.)-.5;float n=hIn(floor(q/r*7.));o=vec3(1.5,1.05,.5)*smoothstep(.34,.12,length(z))*(.25+.75*step(.45,n))*(.7+.3*sin(uTime*3.+n*40.))*.9*mix(.04,1.,live);}
   else if(K==3){vec2 z=fract(q.xz/r*4.)-.5;float t=length(z);alb=mix(vec3(.30,.31,.32),vec3(.04),smoothstep(.40,.34,t));o=vec3(1.4,.20,.08)*smoothstep(.20,.12,t)*.5*fine;}
   else if(K==4)o=vec3(.85,.45,1.5)*(smoothstep(.36,.05,d)*2.2+.25*exp(-d*3.))*mix(.05,1.,live);
   else if(K==5)o=vec3(.34,.62,.80)*(.20+.25*fbm(q/r*3.+uTime*.15))*step(d,.9)*mix(.3,1.,live);
   else o=vec3(.9,.55,.25)*smoothstep(.2,.05,d)*.5*live;
   o+=uFire*1.9*hot*(ring*.45+.05)*(.3+fbm(P/uP*3.));return o;}
  float B=dot(q,D),H=B*B-dot(q,q)+r*r;if(H>0.){float t=-B-sqrt(H);if(t>0.&&t<body){body=t;kind=K;bn=(q+D*t)/r;}}}
 float burn=hot*step(.74,hIn(c+7.));vec3 wall=vec3(.30,.31,.33);
 if(cut>.5){alb=mix(vec3(.04),mix(vec3(.105,.11,.12),vec3(.17,.175,.185)*(.22+.78*smoothstep(.30,.72,fbm(P/uP*.55+2.))),uRuin),.5+.5*fbm(P/uP*4.));o=uFire*2.1*hot*smoothstep(.50,.80,fbm(P/uP*2.3)+hot*.10)*1.2+vec3(.022,.024,.028);}
 else{ // into the room, through up to three walls that are not there
  float t=0.;vec3 q=P,n=vec3(0.);vec3 k=c;vec3 s=sign(D),inv=1./max(abs(D),vec3(1e-4));vec3 d=(mix(f,1.-f,step(0.,D)))*C*inv;for(int i=0;i<3;i++){n=step(d,d.yzx)*step(d,d.zxy);t=dot(n,d);d+=n*C*inv;vec3 kk=k+max(n*s,0.);bool there=n.y>.5||hIn(kk*vec3(1.3,1.7,1.1)+n*5.)>.42;if(there||t>far)break;k+=n*s;}
  bool skin=t>far;if(skin)t=far;q=P+D*t;float h=hIn(k+3.),deep=exp(-t/(C.x*2.6));vec2 u=n.x>.5?q.zy/C.zy:n.y>.5?q.xz/C.xz:q.xy/C.xy,uf=fract(u);
  float lit=step(h,.62)*live,lvl=.11*live+lit*.70+.03;vec3 lc=lampOf(hIn(k+11.));float seam=1.-smoothstep(.02,.03+pw/C.y,min(min(uf.x,1.-uf.x),min(uf.y,1.-uf.y))),pan=.6+.4*hIn(floor(vec3(u*vec2(3.,2.),h*9.)));
  float pipe=n.y>.5?0.:smoothstep(.055,.03,abs(uf.y-.80-.05*floor(h*3.)))+.7*smoothstep(.03,.015,abs(uf.y-.68));float lamp=n.y>.5?smoothstep(.05,.03,abs(uf.x-.5))*step(abs(uf.y-.5),.32):smoothstep(.022,.012,abs(uf.y-.92))*step(abs(uf.x-.5),.28);
  vec3 col=(skin?vec3(.05):wall*pan*(1.-.55*seam)+vec3(.10)*pipe);o=col*lc*lvl*(.45+.55*uf.y)*deep*.50+lc*lamp*lit*1.6*deep*(skin?0.:1.);
  float fl=burn*(.55+.45*sin(uTime*(17.+h*9.)+h*40.))*(.5+fbm(vec3(q/uP*1.6)+vec3(0.,-uTime*2.1,0.)));o+=(col+.10)*uFire*2.6*fl*1.5+mix(uFire,vec3(1.),.08)*2.2*pow(max(0.,fl-.45),2.)*3.;
  if(body<t){float side=pow(max(0.,1.-abs(dot(bn,D))),2.);o=(vec3(.06)+vec3(.12)*side)*(lvl+.1)+(kind==1?vec3(.5,.9,1.5):kind==2?vec3(1.4,.95,.45):kind==4?vec3(.8,.4,1.4):vec3(.5,.6,.7))*(.10+.9*side*step(.8,abs(sin(atan(bn.z,bn.y)*6.))))*mix(.05,.8,live);}
  if(uRuin>.5&&!skin)o+=wall*pan*(1.-.6*seam)*(n.y>.5?(D.y<0.?.24:.03):n.x>.5?.05:.10)*(.1+1.5*pow(fbm(q/uP*.8),1.6))*exp(-t/(C.x*.9)); /* what is left of the light of the sky falls on the decks */ alb=vec3(mix(.018,.003,uRuin));}
 // rooms smaller than two points of the screen: their mean, so that nothing flickers
 vec3 mean=mix(vec3(.055,.050,.046),vec3(.034,.037,.043),uRuin)*(.3+.7*live)*(.6+.8*fbm(P/uP*1.3))+uFire*1.1*hot*smoothstep(.45,.85,fbm(P/uP*.55+4.))*.30;alb=mix(mix(vec3(.09),vec3(.020,.021,.024),uRuin),alb,fine);return mix(mean,o,fine);}
`;
// what paints it, after hull(): on the inside of the skin, and on every plate that lies under the skin (a hull is built of shells, one in the other), and only on a ship that is open somewhere
export const PAINTED = `if(uHit[0].w>0.||uCuts>0.){bool in1=buried(vO,normalize(vON));float at;at=length(vO-uEye);if(uDeep>.5?(in1||!gl_FrontFacing)&&inHole(vO,at):!gl_FrontFacing||in1&&(uCuts>0.&&gCut>-uP*25.||torn(vO,.5)<1.4)){vec3 D=normalize(vO-uEye),P=uEye+D*at,al;float hot=uCuts>0.&&gCut>-uP*9.?exp(-gCold*mix(.30,.75,uRuin)):0.;for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;vec3 q=P-uHit[i].xyz,o=uOut[i].xyz;float d=length(q-o*dot(q,o))/R;hot=max(hot,exp(-uAge[i]*.30)*smoothstep(.40,.62,d)*smoothstep(1.3,1.,max(d,length(q)/R))); /* only the rim is hot, and what lies deep in the hole is dark */}gH=inShip(P,D,in1||uDeep<.5?1e4:max(0.,length(vO-uEye)-at),at*uPix,hot,al);gA=al;gE=vec3(0.);gR=.75+.2*uRuin;gM=.2*(1.-uRuin);gB=vec3(0.);}}gE*=1.-uDead;`;
const SOLID = new WeakMap();
// where this ship is solid, as a volume for the shader. The hull already has one for its shade (plating.js: how much plate is in each cell); the sky fills it from the border (lock-solid.js)
export function solidOf(mat) {
  const t = mat?.uAO?.value, im = t?.image; if (!im?.data) return null; if (SOLID.has(t)) return SOLID.get(t); const { width: X, height: Y, depth: Z } = im, lo = mat.uLo.value, sz = mat.uSz.value, T = new THREE.Data3DTexture(filled(im.data, X, Y, Z), X, Y, Z); T.format = THREE.RedFormat; T.minFilter = T.magFilter = THREE.LinearFilter; T.unpackAlignment = 1; T.needsUpdate = true; const q = { t: T, lo, sz, cell: Math.max(sz.x / X, sz.y / Y, sz.z / Z) }; SOLID.set(t, q); return q;
}
// the numbers of one ship: rooms that fit its size, thinner where the ship is thin. Its modules: reactor and mind first, none twice
export function insideOf(A) {
  const b = A.box, l = [], own = Object.values(A.u.mods || {}).filter((m) => m?.p && KINDS[m.kind]).sort((x, y) => KINDS[x.kind] - KINDS[y.kind] || y.r - x.r); for (const m of own) if (l.length < MODS && !l.some((q) => q.p.distanceTo(m.p) < Math.max(q.r, m.r) * .8)) l.push(m);
  const S = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), high = S / (52 * (S / 600) ** .35), slim = (d) => .55 + .45 * Math.min(1, d / (high * 9)); // a deck has a height that can be seen from where the eye stands: about 50 of them on the longest side
  const B = solidOf(A.mat), none = new THREE.Vector3(1, 1, 1); return { uBox: { value: B?.t || null }, uBl: { value: B?.lo || none }, uBs: { value: B?.sz || none }, uBc: { value: B?.cell || 1 }, uGlow: { value: Math.min(A.mat?.uP?.value || 9, S * .016) }, uMod: { value: Array.from({ length: MODS }, (_, i) => (l[i] ? new THREE.Vector4(l[i].p.x, l[i].p.y, l[i].p.z, l[i].r) : new THREE.Vector4(0, 0, 0, 0))) }, uKind: { value: Array.from({ length: MODS }, (_, i) => (l[i] ? KINDS[l[i].kind] : 0)) }, uRoom: { value: new THREE.Vector3(high * 2.3 * slim(b.max.x - b.min.x), high, high * 1.8 * slim(b.max.z - b.min.z)) }, uEye: { value: new THREE.Vector3(1e5, 0, 0) }, uPix: { value: .001 }, uDeep: { value: 1 }, uDead: { value: 0 } };
}
