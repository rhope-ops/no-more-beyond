// Hot broken metal on the hull. It replaces the orange paint of stage.js (BURN): the metal is hottest at the tear, each band outward is cooler, then come burnt colours, then soot.
// The heat follows the plates and the frames, falls with time, and thin parts cool first. Near the middle of a hit the plate itself is torn away, so an edge is ragged and not a row of triangles.
import { THREE, V, HEAT } from './fx-core.js';
import { worn } from './fx-hull.js';

// needs: vO, uP, uHit, uAge, fbm, vn. t: how far this point is from the tear (0 is the edge), age: seconds. Cost: 2 reads of the noise volume, only on a ship that is hit
const TORN = 'float torn(vec3 v,float n){float m=9.;for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;m=min(m,length(v-uHit[i].xyz)/R);}return m+(n-.5)*.95;}\n';
export const FIRE = `gH=vec3(0.);if(!gl_FrontFacing){gA=mix(gA,vec3(.05),.75)*(.5+.5*w);gR=.9;gM*=.4;gE*=.15;}
if(uHit[0].w>0.){float n1=fbm(vO/uP*2.1+3.),n2=fbm(vO/uP*8.3),hot=0.,soot=0.,tint=0.;float back=gl_FrontFacing?0.:.35;
for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;vec3 d=vO-uHit[i].xyz;float l=length(d)/R;if(l>3.)continue;float e=l+(n1-.5)*.95+(n2-.5)*.35,a=uAge[i];
soot=max(soot,(1.-smoothstep(.75,2.1,e))*(.8+.2*n2));tint=max(tint,smoothstep(1.35,1.6,e)*smoothstep(2.15,1.8,e));
float x=max(0.,l+(n1-.5)*.95-uTear);hot=max(hot,(1.08+1.5*exp(-a*.9)+.72*exp(-a*.1))*(.42*exp(-x*(7.+a*.4))+.58*exp(-x*(.9+a*.1)))*(1.-back*.25)*(.92+.16*n2)-.012*a);
gH+=gA*vec3(1.,.82,.6)*9.*exp(-a*7.)/(1.+l*l*2.)*(.25+.75*max(0.,dot(n,-normalize(d+vec3(1e-4)))));}
gA=mix(gA,gA*mix(vec3(1.5,1.05,.55),vec3(.55,.6,1.25),smoothstep(.4,.6,n1)),tint*.6*gM);gA=mix(gA,vec3(.035,.032,.03)*(.6+n2),soot*.93);gR=mix(gR,.62+.34*n2,soot);gM*=1.-soot*.75;gE*=1.-soot;
gH+=heat(hot)*smoothstep(.7,.98,hot)*1.35;}`;
const anchor = (t, a) => { if (!t.includes(a)) throw Error(`fx-fire: stage.js has changed, "${a.slice(0, 40)}" is not there`); return a; };
const TEAR = .62; // how much of the middle of a hit is torn away, in radii
const FROM = 'gH=vec3(0.);if(!gl_FrontFacing)', TO = '*(.35+.65*max(0.,dot(n,-normalize(d+vec3(1e-4)))));}';

// makes every surface of a ship that can break use the new heat. group: G of the ship (assemble). Safe to call again; a new skin is found by itself
export function hotHull(group, o = {}) {
  let n = 0; const tear = o.tear ?? TEAR; group.traverse((x) => { const m = x.material; if (!m || m.userData.fxFire) return; const key = m.customProgramCacheKey?.();
    if (m.isMeshStandardMaterial && /^burn/.test(key || '')) { m.userData.fxFire = 1; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); let f = s.fragmentShader; anchor(f, FROM); anchor(f, TO); const a = f.indexOf(FROM), b = f.indexOf(TO, a) + TO.length; f = f.slice(0, a) + FIRE.replaceAll('uTear', tear.toFixed(2)) + f.slice(b); f = f.replace('vec3 gA;float gR', `${HEAT}${TORN}vec3 gA;float gR`).replace('hull();diffuseColor', `if(uHit[0].w>0.&&torn(vO,fbm(vO/uP*2.1+3.))<${tear.toFixed(2)})discard;hull();diffuseColor`); s.fragmentShader = f; }; m.customProgramCacheKey = () => `${key}-fxfire`; m.needsUpdate = true; n++;
      const first = m.userData.first; if (first && !first.userData.fxFire && first.vertexShader.includes('skinP(transformed)')) { first.userData.fxFire = 1; const u = m.userData.u; Object.assign(first.uniforms, { uHit: u.uHit, uP: u.uP, uN: u.uN }); first.vertexShader = first.vertexShader.replace('void main(){', 'varying vec3 vO;void main(){vO=position;'); first.fragmentShader = `precision highp sampler3D;varying vec3 vO;uniform vec4 uHit[16];uniform float uP;uniform sampler3D uN;float fbm(vec3 p){return texture(uN,p/12.).r+texture(uN,p*.6167+.37).r*.125;}${TORN}void main(){if(uHit[0].w>0.&&torn(vO,fbm(vO/uP*2.1+3.))<${tear.toFixed(2)})discard;gl_FragColor=vec4(0.);}`; first.needsUpdate = true; } }
    else if (m.isMeshStandardMaterial && key === 'skin') { const u = o.u || find(group); if (!u) return; m.userData.fxFire = 1; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, { uHit: u.uHit, uAge: u.uAge, uN: u.uN, uP: u.uP }); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vO;\nvoid main() {\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `precision highp sampler3D;varying vec3 vO;uniform vec4 uHit[16];uniform float uAge[16],uP;uniform sampler3D uN;${HEAT}\nvoid main() {`).replace('#include <emissivemap_fragment>', 'float hq=0.;for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;float l=length(vO-uHit[i].xyz)/R,a=uAge[i];hq=max(hq,(.78+1.25*exp(-a*.8)+.72*exp(-a*.14))*exp(-abs(l-.7)*1.25)*(.66+.7*texture(uN,vO/uP*.17).r));}totalEmissiveRadiance+=heat(hq)*smoothstep(.72,1.,hq)*1.2;diffuseColor.rgb*=.3+.9*texture(uN,vO/uP*.31).g;'); }; m.customProgramCacheKey = () => 'skin-fxfire'; m.needsUpdate = true; n++; } });
  return n + worn(group);
}
function find(g) { let u = null; g.traverse((x) => { const q = x.material?.userData?.u; if (q?.uHit && q.uHit.value) u ??= q; }); return u; }
export { THREE, V };
