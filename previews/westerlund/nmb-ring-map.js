// The ground of a ring world as a map: LIFE makes land, sea and cloud from a direction (ring-demis.js uses it too), chart() draws the map of a ring of No More Beyond one time.
import { THREE } from './stage.js';
import { volume, NOISE } from './cloud-volume.js';
import { R, WIDE, CITIES, TAU } from './works-nmb-ring.js';

const f = (x) => (Number.isInteger(x) ? `${x}.` : `${x}`);
export const LIFE = `float oc(vec3 x,float f,float px){float v=smoothstep(.55,.14,px*f*6.);return v<=0.?0.:(T(x*f).r-.5)*v;}float od(vec3 x,float f,float px){float v=smoothstep(.55,.14,px*f*6.);return v<=0.?0.:(T(x*f+.37).g-.5)*v;}
float land(vec3 x,float px){vec3 w=x+.16*(vec3(T(x*.55).r,T(x*.55+.3).r,T(x*.55+.6).r)-.5)+.030*(vec3(T(x*2.7).r,T(x*2.7+.3).r,T(x*2.7+.6).r)-.5);float h=oc(w,.42,px)*2.3+od(w,.95,px)*1.5+oc(w,2.1,px)*.95;float m=smoothstep(-.05,.35,h);h+=od(w,4.7,px)*.50+oc(w,10.3,px)*.30+od(w,23.,px)*.17+oc(w,51.,px)*.10+od(w,117.,px)*.055+oc(w,260.,px)*.032+od(w,610.,px)*.018;
 float r=(1.-abs(oc(w,5.1,px)*5.))*(.6+.4*(1.-abs(od(w,14.,px)*4.)));h+=m*.30*max(r-.25,0.)*(1.+1.4*oc(w,33.,px)+oc(w,90.,px));return h;}
vec3 cover(vec3 x,float h,float lat,float px,float up){float wet=T(x*.8+.21).r*.6+T(x*2.9+.5).g*.4+od(x,12.,px)*.25,v=od(x,40.,px)*.5+oc(x,150.,px)*.4+od(x,520.,px)*.3;vec3 g=mix(vec3(.235,.185,.105),vec3(.050,.082,.030),smoothstep(.32,.54,wet+v*.12));g=mix(g,vec3(.022,.048,.020),smoothstep(.46,.68,wet+v*.25));g=mix(g,vec3(.150,.128,.104),smoothstep(.46,.80,h+v*.25)*up);g=mix(g,vec3(.74,.77,.80),smoothstep(.62,.78,h+v*.25+lat*.35)*up);g=mix(vec3(.36,.31,.22),g,smoothstep(.004,.030,h));return g*(.95+v*.6);}
vec3 deep(float h){return mix(vec3(.045,.150,.165),vec3(.0045,.018,.045),1.-exp(h*7.5))+vec3(.10,.14,.11)*exp(h*46.)*.55;}
// clouds: fronts, cells, and wind that turns them
float sky0(vec3 x,float px){vec3 w=x*vec3(1.,1.35,1.);w+=.33*(vec3(T(w*.62).g,T(w*.62+.3).g,T(w*.62+.7).g)-.5);w+=.10*(vec3(T(w*1.9).r,T(w*1.9+.3).r,T(w*1.9+.7).r)-.5);float c=oc(w,.75,px)*1.5+od(w,2.2,px)*.95+oc(w,5.6,px)*.55+od(w,14.,px)*.33+oc(w,36.,px)*.21+od(w,92.,px)*.13+oc(w,240.,px)*.08+od(w,640.,px)*.045;return c;}
float cl(float c){return smoothstep(.10,.52,c);}`;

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
// in parts: the page can draw between two of them
function* charting(r, v, small) {
  const VER = 'abc'.indexOf(v), W = Math.min(small ? 2048 : 8192, r.capabilities.maxTextureSize), H = W / 16, D = { VER, WD0: f(WIDE), RR0: f(R), COV: ['.53', '.53', '.55'][VER] }, geo = new THREE.PlaneGeometry(2, 2), S = new THREE.Scene(), C = new THREE.Camera(), one = new Uint16Array(4);
  const city = CITIES[v].map(([a, y, s, h]) => new THREE.Vector4(a / TAU - Math.floor(a / TAU), y, s, h)), draw = function* (code, w, h) { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 8; t.scissorTest = true;
    const m = new THREE.ShaderMaterial({ defines: D, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, uniforms: { uN: { value: volume() }, uCity: { value: city }, uSize: { value: 2.35 * TAU / w } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${NOISE}${code}` }), q = new THREE.Mesh(geo, m); q.frustumCulled = false; S.add(q); let from = performance.now();
    const T = 256, all = Math.ceil(w / T) * Math.ceil(h / T); for (let i = 0; i < all; i++) { const x = i % Math.ceil(w / T) * T, y = Math.floor(i / Math.ceil(w / T)) * T, was = r.getRenderTarget(), au = r.autoClear; t.scissor.set(x, y, T, T); t.texture.generateMipmaps = i === all - 1; r.autoClear = false; r.setRenderTarget(t); r.render(S, C); if (!small) r.readRenderTargetPixels(t, x, y, 1, 1, one); r.setRenderTarget(was); r.autoClear = au; if (performance.now() - from > 12) { yield; from = performance.now(); } }
    S.remove(q); m.dispose(); return t; };
  const M = { land: yield* draw(CHART, W, H), cloud: yield* draw(SKYC, W / 2, H / 2) }; geo.dispose(); return M; }
export async function chart(ctx, v, small) { const k = `${v}${small ? 1 : 0}`; if (maps.has(k)) return maps.get(k); const g = charting(ctx.R, v, small); for (;;) { const q = g.next(); if (q.done) { ctx.R.setRenderTarget(null); maps.set(k, q.value); return q.value; } if (!small) await new Promise((k) => setTimeout(k)); } }
// the small map at once, for a live model (nmb-finish.js). It belongs to the caller
export const chartNow = (r, v) => { const g = charting(r, v, true); let q; do q = g.next(); while (!q.done); return q.value; };
export const freeCharts = () => { for (const m of maps.values()) { m.land.dispose(); m.cloud.dispose(); } maps.clear(); };
