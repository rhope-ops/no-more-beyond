// The last coat of the works and stations of No More Beyond, over the surface of works-form.js: the pearl of the fleet, and for a station the skin of its films (nmb-skin.js).
// A station gives each triangle of its skin a fourth number, tex = [x, y, distance to the bright edge or height, 2 + kind + 32 * number] (Yard.lay). Without it a face keeps its own color and mat
import { THREE, noiseVolume } from './stage.js';
import { finish as done } from './works-form.js';
import { volume, NOISE } from './cloud-volume.js';
import { SKIN_HEAD, SKIN_TOP, SKIN_CITY, SKIN_TREE } from './nmb-skin.js';
import { chartNow } from './nmb-ring-map.js';
import { R, WIDE, HEART } from './works-nmb-ring.js';

// ---- the pearl of the fleet (sheen.js) for a surface of kilometres: same colors and same rule for the plates that get it. Two reads of the noise volume. It stands before the lamps, so that a lamp lights the dark film and not a white plate
const PEARL = `uniform float uCloud;
void pearl(){float l=dot(vColor.rgb,vec3(.333)),s=vMat.z<=0.&&vMat.w<2.5?smoothstep(.2,.4,l)*smoothstep(.45,.7,vColor.b/max(vColor.r,.01)):0.;if(s<=0.)return;
 vec3 p=(vQ+917.)/uCloud;vec4 a=texture(uN,p*.11),b=texture(uN,p*.34+a.rba*.16);float k=dot(gA,vec3(.333))/l,cloud=smoothstep(.40,.66,b.r*.62+a.b*.42),nv=clamp(abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),gz=1.-nv,ph=a.r*15.+b.a*7.+l*5.-nv*7.5,e=.5+.5*cos(ph*.61+1.7);
 vec3 c=mix(vec3(.24,.075,.60),vec3(.015,.36,.44),.5+.5*cos(ph));c=mix(c,vec3(.04,.50,.33),.55*pow(.5+.5*cos(ph*.5+.8),3.));e*=e;e*=e;c=mix(c,mix(vec3(.66,.20,.36),vec3(.72,.50,.20),smoothstep(-.4,.4,sin(ph*.37))),e*.5);
 gA=mix(gA,(mix(vec3(.012,.012,.020),vec3(.045,.040,.080),cloud*cloud)+c*(.085+.13*cloud+.6*gz*gz))*l*1.7*k,s);gR=mix(gR,clamp(gR-.06,.24,1.),s);gM=mix(gM,.55,s);}
`;
export const pearled = (m, cloud) => { if (!m || m.userData.pearl) return; m.userData.pearl = 1; const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + '-pearl';
  m.onBeforeCompile = (s, r) => { was(s, r); s.uniforms.uCloud = { value: cloud }; s.uniforms.uN ??= { value: noiseVolume() }; const f = s.fragmentShader, own = /uniform highp sampler3D uN;/.test(f) ? '' : 'uniform highp sampler3D uN;\n'; if (!f.includes('void fine(){') || !f.includes(' vec3 nw=normalize(vNW)')) throw new Error('nmb-finish.js: the surface of works-form.js changed. The pearl does not find its place.'); s.fragmentShader = f.replace('void fine(){', own + PEARL + 'void fine(){').replace(' vec3 nw=normalize(vNW)', ' pearl();vec3 nw=normalize(vNW)'); }; };
// ---- the skin of a station. The heart is a sun: it lights what sees it, and three blades make the night on the ring of the largest one
const RING = `
uniform sampler2D uMap,uCl;uniform float uSpinT;uniform vec3 uHeartC;
float gaN(float a){return a-6.2831853*floor(a/6.2831853+.5);}
void ringLand(vec3 vU,inout vec3 al,inout vec3 em,inout float ro,inout vec3 bump,float vis,vec3 up,float pm){vec2 uv=vU.xy;vec4 m=texture(uMap,uv);vec2 e=vec2(1./2048.,1./128.);float hx=max(texture(uMap,uv+vec2(e.x,0.)).r,0.)-max(texture(uMap,uv-vec2(e.x,0.)).r,0.),hy=max(texture(uMap,uv+vec2(0.,e.y)).r,0.)-max(texture(uMap,uv-vec2(0.,e.y)).r,0.),h=m.r,n1=texture(uNs,vQ/900.).r-.5,n2=texture(uNs,vQ/210.).g-.5;
 float a=uv.x*6.2831853;vec3 ax=vec3(-sin(a),0.,cos(a));bump=(-ax*hx*1000./86.-vec3(0.,1.,0.)*hy*1000./78.)*1.6;float slope=length(bump),wet=m.b+n1*.10+n2*.06;
 vec3 g=mix(vec3(.190,.150,.080),vec3(.055,.092,.030),smoothstep(.36,.52,wet));g=mix(g,vec3(.018,.046,.016),smoothstep(.48,.62,wet+n1*.2));g=mix(g,vec3(.150,.130,.108),max(smoothstep(.20,.42,h+n1*.1),smoothstep(.35,.8,slope)));g=mix(g,vec3(.72,.76,.80),smoothstep(.42,.56,h+n1*.16));g=mix(vec3(.33,.28,.19),g,smoothstep(.001,.007,h));
 float sea=smoothstep(.0008,-.0008,h);g=mix(g,mix(vec3(.030,.120,.130),vec3(.004,.020,.050),1.-exp(h*24.)),sea);ro=mix(.9,.16,sea);
 float c=m.g;vec2 b=fract(vec2(uv.x*87964.,uv.y*5000.)/vec2(96.,74.));float street=smoothstep(.08,.0,min(b.x,b.y))*smoothstep(40.,12.,pm);g=mix(g,mix(vec3(.17,.17,.175),vec3(.05),street),c*.8*(1.-sea));
 vec2 cu=vec2(uv.x,uv.y);float cl=texture(uCl,cu).r*(.75+.9*(texture(uNs,vQ/620.).g-.25)),sh=texture(uCl,cu+vec2(.0012,.006)).r;al=g*(1.-.45*sh);al=mix(al,vec3(.86,.89,.93),clamp(cl*1.05,0.,.94));ro=mix(ro,1.,clamp(cl*1.3,0.,1.));bump*=1.-clamp(cl*1.2,0.,1.);
 float li=smoothstep(.62,.80,texture(uNs,vQ/61.).r*.5+texture(uNs,vQ/23.).g*.5);em=vec3(1.,.70,.38)*c*(.10+1.2*li*smoothstep(60.,16.,pm))*(1.-vis)*(1.-.85*clamp(cl,0.,1.))*(1.-sea);}
`;
const HEAD = (ring) => `uniform highp sampler3D uNs;uniform vec3 uSunP,uStarD;uniform vec4 uMid;uniform float uPxA,uBig,uCity,uGr,uT;varying highp vec4 vTex;
float sqN(float x){return x*x;}
#define sq sqN
#define T(q) texture(uNs,q)
#define h1 h1N
float h1N(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
${SKIN_HEAD.replace(/\bwin\(/g, 'winN(')}
${ring ? RING : ''}
void station(){if(vTex.w<1.5)return;float code=floor(vTex.w-2.+.5);vec3 vU=vTex.xyz,vO=vQ,normal=normalize(vNormal)*(gl_FrontFacing?1.:-1.);vec2 vK=vec2(mod(code,32.),floor(code/32.));
#ifdef RING_WORLD
 if(vK.x>6.5&&vK.x<7.5)vK.x=1.;bool land0=vK.x>19.5;if(land0)vK.x=0.;
#endif
 ${SKIN_TOP}${SKIN_CITY.replace(/\bwin\(/g, 'winN(')}${SKIN_TREE.replace(/\bwin\(/g, 'winN(')}
#ifdef RING_WORLD
 float rr=length(vQ.xz),vis=1.,a0=atan(vQ.z,vQ.x)-uSpinT;if(rr>5000.)for(int i=0;i<3;i++)vis=min(vis,smoothstep(HALF-.09,HALF+.16,abs(gaN(a0-TURN0-float(i)*2.0943951))));if(rr>RR0+20.)vis=0.;
 vec3 Nm=normalize(vNW)*(gl_FrontFacing?1.:-1.),toS=-vQ;float ds=length(toS);toS/=ds;
 if(land0)ringLand(vTex.xyz,al,em,ro,bump,vis,vec3(-vQ.x,0.,-vQ.z)/rr,pw);
 else{if(k==2)al*=.36;if(k==1||k==4){float gl=abs(fract(p.y/62.)-.5)*62.;if(k==1)al*=1.-.55*smoothstep(9.+px.y,9.-px.y*.5,gl)*min(1.,18./px.y);al*=.62;em*=1.1;float sx=rr<4200.?atan(vQ.z,vQ.x)*9.+40.:-1.,m1=rr/9.;if(sx>=0.){float si=floor(sx),w=mix(.022,.085,h1(vec3(si,5.,2.)))*m1,q=abs(fract(sx)-mix(.2,.8,h1(vec3(si,3.,1.))))*m1,sl=step(.42,h1(vec3(si,7.,7.)))*smoothstep(w+px.x,w-px.x*.5,q)*min(1.,2.*w/px.x);al*=(1.-.72*sl)*(.72+.5*h1(vec3(si,9.,4.)));em*=1.-.85*sl;}}}
 float face=max(dot(normalize(Nm+(land0?bump:vec3(0.))),toS),0.),fall=min(sqN(RR0/ds),k==1?2.4:k==0||k==5?4.:1.5);em*=1.-.86*smoothstep(.05,.55,face*fall*vis);em+=al*(1.-me*.5)*uHeartC*face*fall*vis;if(land0)em+=vec3(.17,.40,1.)*(.030+.16*pow(1.-abs(dot(normal,V0)),3.))*vis;
#endif
 gA=al;gR=clamp(ro,.06,1.);gM=me;gE=min(em,vec3(12.));gN=dot(bump,bump)>0.?(viewMatrix*vec4(bump,0.)).xyz:vec3(0.);}
#undef T
#undef sq
#undef h1
`;
let blank; const none = () => (blank ??= (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; })());
const maps = new WeakMap(); // one map for each renderer
const SUN = new THREE.Vector3(-.5, .7, .8).normalize();
// o: big = how much larger the plates are than on an outpost, city = 1 for blocks on the walls, mid = the middle of a round land, ring = a ring world that turns with w
const skinned = (m, o) => { if (!m || m.userData.skinned) return; m.userData.skinned = 1; const was = m.onBeforeCompile, key = m.customProgramCacheKey(), u = { uNs: { value: volume() }, uSunP: { value: new THREE.Vector3() }, uStarD: { value: SUN }, uMid: { value: new THREE.Vector4(...(o.mid || [0, 0, 0, 0])) }, uPxA: { value: .001 }, uBig: { value: o.big || 1 }, uCity: { value: o.city || 0 }, uGr: { value: 0 }, uT: { value: 0 }, uMap: { value: none() }, uCl: { value: none() }, uSpinT: { value: 0 }, uHeartC: { value: new THREE.Color(1.55, 1.36, 1.14) } };
  m.customProgramCacheKey = () => key + (o.ring ? '-ringworld' : '-station');
  m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, u); const f = s.fragmentShader, at = 'vec3 nw=normalize(vNW)', det = 'det=vMat.w;gA'; if (!s.vertexShader.includes('vON=normal;') || !f.includes('void fine(){') || !f.includes(at) || !f.includes(det)) throw new Error('nmb-finish.js: the surface of works-form.js changed. The skin of a station does not find its place.');
    s.vertexShader = s.vertexShader.replace('varying vec4 vMat;', 'varying vec4 vMat;attribute vec4 tex;varying highp vec4 vTex;').replace('vON=normal;', 'vON=normal;vTex=tex;');
    s.fragmentShader = f.replace('void fine(){', `${o.ring ? `#define RING_WORLD\n#define RR0 ${R}.\n#define HALF ${HEART.half}\n#define TURN0 ${HEART.turn}\n` : ''}${HEAD(o.ring)}void fine(){`).replace(det, 'det=vTex.w>1.5?0.:vMat.w;gA').replace(at, `station();${at}`); };
  const size = new THREE.Vector2(); m.onBeforeRender = (r, sc, cam) => { /* on the material and not on the mesh: many parts and each copy (instance() of yard.js) share it */ const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(size).y; u.uPxA.value = cam.isPerspectiveCamera ? 2 / (cam.projectionMatrix.elements[5] * Math.max(h, 1)) : .001; const now = m.userData.u?.uTime.value || 0; u.uT.value = now;
    if (o.ring) { u.uSpinT.value = o.ring * now; if (!maps.has(r)) maps.set(r, chartNow(r, 'a')); const M = maps.get(r); u.uMap.value = M.land.texture; u.uCl.value = M.cloud.texture; } }; };
export const finish = (T, G, still) => { const O = done(T, G, still); G.traverse((o) => { const m = o.isMesh && o.material, u = m?.userData; if (u?.fit) pearled(m, 900); else if (u?.u?.uVA) pearled(m, 190); }); const s = G.userData.info.station; if (s) G.traverse((o) => { if (o.isMesh && o.material?.userData?.fit) skinned(o.material, s); }); return O; };
