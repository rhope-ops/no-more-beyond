// What you see when the camera is near a hull: fine plates with an edge that catches the light, bolts, paint that is chipped to the metal, streaks, shine that changes, small hatches and vents.
// It adds to the shader of stage.js and changes nothing there. Each detail fades before it gets smaller than a pixel, so a ship far away looks and costs as before. Rock and Xenoform skin stay as they are.
//   worn(group, { cell, chip, streak, parts })   cell: size of a fine plate in metres. chip, streak, parts: 0 to 2, 1 is normal. Without cell and chip they come from the look of the fleet (panel, wear), so each people keeps its own
import { THREE, NOISE, HEAT, volume, plateGeo, frameGeo, pipeGeo } from './fx-core.js';

const NEAR = `uniform vec4 uNear;float gHi;
void near(){gHi=0.;float det=vMat.w,px=length(fwidth(vO));bool plate=det>.5&&det<2.5||det>4.5&&det<5.5;if(px>.5||det>2.5&&det<4.5||vMat.z>0.||(det<.5&&vMat.x<.2))return;
 vec3 n=normalize(vON),an=abs(n);vec2 uv=an.y>an.x&&an.y>an.z?vO.xz:(an.z>an.x?vO.xy:vO.zy);float S=uNear.x>0.?uNear.x:clamp(uP*.42,1.6,5.5),chipK=uNear.y>=0.?uNear.y:.35+1.5*uWear,lum=dot(gA,vec3(.33)),old=smoothstep(.10,.75,uNear.y>=0.?uNear.y*.4:uWear),clean=smoothstep(.035,.10,lum);
 vec4 a=texture(uN,vO*.031+uSeed*.17),b=texture(uN,vO*.137+.3),c=texture(uN,vO*.61);float fine=clamp(1.3-px*9.,0.,1.),mid=clamp(1.3-px*3.,0.,1.),edge=1e3,ln=0.,bolt=0.,hole=0.;
 if(plate){vec2 g=uv/vec2(S*2.4,S);float row=floor(g.y);g.x+=h12(vec2(row,uSeed+4.))*5.;vec2 id=vec2(floor(g.x),row),f=fract(g);float r=h12(id+uSeed),r2=h12(id*1.7+uSeed+9.),zone=smoothstep(.60,.64,h12(floor(uv/(S*vec2(9.6,4.)))+uSeed*2.3)*.7+h12(id*.7+3.)*.3);
  // some plates are two in one
  if(r2>.62){f.x=fract(f.x*2.);g.x*=2.;}vec2 sz=vec2(S*(r2>.62?1.2:2.4),S),m=min(f,1.-f)*sz,ce=(f-.5)*sz;edge=min(m.x,m.y);
  float w=.018+px*.6;ln=(1.-smoothstep(.008,.008+w,edge))*mid*(.3+.5*h12(id+3.7))*zone;gHi+=smoothstep(0.,.05+px,edge)*.010*mid*zone;gA*=1.+(r-.5)*.12*mid*zone;gR=clamp(gR+(r2-.5)*.2*mid*zone,.08,1.);
  vec2 bp=vec2(abs(fract(uv/(S*.17)+.5)-.5)*S*.17);float bd=m.x<m.y?length(vec2(m.x-.09,bp.y)):length(vec2(m.y-.09,bp.x));bolt=(1.-smoothstep(.022,.034+px*.5,bd))*fine*zone;gHi+=bolt*.012;
  // small parts: a round hatch, a vent, a raised cover, a painted number plate
  float k=h12(id*3.3+uSeed*1.9),P=uNear.w;if(k<.022*P){float d=length(ce),R=S*.33;float rim=abs(d-R);hole=(1.-smoothstep(.02,.02+w,rim))*mid;gHi+=smoothstep(R+.03,R-.03,d)*.05*mid;float t=atan(ce.y,ce.x)*1.2732;bolt=max(bolt,(1.-smoothstep(.03,.045+px*.5,length(vec2(d-R*.82,(fract(t)-.5)*R*.64))))*fine);gA*=mix(1.,.82,step(d,R)*mid);}
  else if(k<.07*P){vec2 q=abs(ce)-sz*vec2(.30,.28);if(max(q.x,q.y)<0.){float s=fract(ce.y/.16);hole=smoothstep(.35,.45,s)*smoothstep(1.,.9,s)*fine*.9+.35*mid*(1.-fine);gHi-=s*.05*fine;}}
  else if(k<.16*P){vec2 q=abs(ce)-sz*vec2(.27,.22);float d=max(q.x,q.y);gHi+=smoothstep(.02+px,-.02-px,d)*.07*mid;hole=(1.-smoothstep(.01,.01+w,abs(d-.01)))*.6*mid;gA*=1.+.10*step(d,0.)*mid;}
  else if(k>1.-.05*P){vec2 q=ce-sz*vec2(-.3,.3);q.y=-q.y;vec2 z=floor(q/vec2(.07,.11));if(z.x>=0.&&z.x<9.&&z.y>=0.&&z.y<2.)gA=mix(gA,vec3(lum>.16?.03:.6),step(.35,h12(z+id))*fine*.75);}}
 // paint goes first at edges and where the noise says
 float e2=exp(-edge*7.)*.05,cn=b.r*.34+c.a*.33+a.g*.37+e2+(min(chipK,1.1)-.8)*.08,chip=smoothstep(.632,.645+px*.08,cn)*mid*smoothstep(.0,.25,old)*clean*(plate?1.:.6),lip=smoothstep(.595,.632,cn)*(1.-chip)*mid*old*clean;
 gHi-=chip*.006;gA=mix(gA,gA*.52+vec3(.02,.014,.008),lip*.6);gA=mix(gA,mix(vec3(.40,.39,.37),vec3(.23,.15,.10),smoothstep(.45,.7,c.g)),chip*.92);gM=mix(gM,.85,chip);gR=mix(gR,.34+.35*c.g,chip);
 // streaks: thin, long, along the ship; and the wide change of shine from hands, heat and dust
 float s1=texture(uN,vO*vec3(.012,.55,.55)+.7).a,s2=texture(uN,vO*vec3(.045,1.9,1.9)).a,str=smoothstep(.62,.95,s1)*uNear.z,scr=smoothstep(.86,.95,s2)*fine*uNear.z*clean;
 gA*=1.-str*.26*mid;gA=mix(gA,vec3(.42),scr*.22);gR=clamp(gR+(a.b-.5)*(.05+.90*old*old)*mid+(b.g-.5)*(.03+.31*old*old)*mid-scr*.2+str*.12,.10,1.);gA*=mix(1.,.62+.76*b.b,mid*(.08+.72*old*old));
 float dirt=(.35+.65*exp(-edge*3.2))*smoothstep(.35,.7,b.g)*mid*(.2+.8*old);gA*=1.-dirt*.35;gR=mix(gR,.85,dirt*.4);float dk=max(ln*.75,hole);gA*=1.-dk*.7;gR=mix(gR,.9,dk);gM*=1.-dk*.7;gA=mix(gA,gA*1.25+.01,bolt*.5);gHi+=(c.r-.5)*.006*fine;}
vec3 rough3(vec3 p,vec3 n,float h){vec3 x=dFdx(p),y=dFdy(p),r1=cross(y,n),r2=cross(n,x);float d=dot(x,r1),hx=clamp(dFdx(h),-.06,.06),hy=clamp(dFdy(h),-.06,.06);vec3 g=sign(d)*(hx*r1+hy*r2);return normalize(abs(d)*n-g);}
`;
const A = 'diffuseColor.rgb=gA;', B = '#include <normal_fragment_maps>', C = 'void main() {';
// call it after hotHull (fx-fire.js), which does so itself. A material is changed one time only
export function worn(group, { cell = 0, chip = -1, streak = 1, parts = 1 } = {}) { let n = 0; group.traverse((x) => { const m = x.material; if (!m?.isMeshStandardMaterial || m.userData.fxWorn || !m.userData.u?.uAO || m.userData.u.uPs?.value.w > 0) return; /* plating.js draws the plates of such a hull */ const key = m.customProgramCacheKey?.() || ''; if (!/^(hull|burn)/.test(key)) return; m.userData.fxWorn = 1; const old = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { old.call(m, s, r); const f = s.fragmentShader; for (const q of [A, B, C]) if (!f.includes(q)) return; s.uniforms.uNear = { value: [cell, chip, streak, parts] }; const i = f.lastIndexOf(C); s.fragmentShader = (f.slice(0, i) + NEAR + f.slice(i)).replace(A, `near();${A}`).replace(B, `${B}\nif(gHi!=0.)normal=rough3(-vViewPosition,normal,gHi);`); };
    m.customProgramCacheKey = () => `${key}-worn`; m.needsUpdate = true; n++; }); return n; }

// torn metal for an InstancedMesh: plate, frame or cable in place of one flat shape or a box. One draw call: the shader keeps one of the three shapes for each piece. k: attribute with two numbers for each piece, its form (0 to 1) and the heat of its edge
let tornBase = null; function tornGeo() { if (tornBase) return tornBase.clone(); const P = [], N = [], K = []; [plateGeo, frameGeo, pipeGeo].forEach((f, i) => { let g = f(true); if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; } const { position: p, normal: n, edge: e } = g.attributes; for (let j = 0; j < p.count; j++) { P.push(p.getX(j), p.getY(j), p.getZ(j)); N.push(n.getX(j), n.getY(j), n.getZ(j)); K.push(i, e ? e.getX(j) : 0); } g.dispose(); });
  const g = tornBase = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.scale(.62, .62, .62); return g.clone(); }
export function torn(mesh) {
  const g = tornGeo(), own = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 2), 2).setUsage(THREE.DynamicDrawUsage), bm = mesh.material; g.setAttribute('iK', own); mesh.geometry = g;
  const vert = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK,iK;varying vec3 vB;varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat kd=iK.x<.6?0.:iK.x<.86?1.:2.;vB=position+iK.x*23.;vF=vec2(aK.y,iK.y);if(abs(aK.x-kd)>.5)transformed=vec3(0.);'); };
  bm.onBeforeCompile = (s) => { vert(s); s.uniforms.uN = { value: volume() }; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB;varying vec2 vF;${NOISE}${HEAT}`).replace('#include <color_fragment>', 'float nq=fbm(vB*2.6),nr=T(vB*.9).a,soot=smoothstep(.60,.34,nq)*.9;if(vF.x+(T(vB*1.5).a-.6)*2.4>1.02)discard;diffuseColor.rgb*=mix(1.,.2,soot)*(.65+.7*nr);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+.4*soot-.4*(nr-.6),.18,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-.6*soot);').replace('#include <emissivemap_fragment>', 'float Tq=vF.y*(.42+.62*smoothstep(0.,1.,vF.x+(nq-.5)*.9));totalEmissiveRadiance+=heat(Tq)*1.3*smoothstep(.72,1.,Tq);'); }; bm.customProgramCacheKey = () => 'fx-debris'; bm.needsUpdate = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); mesh.customDepthMaterial.onBeforeCompile = vert;
  return { k: own, free() { g.dispose(); mesh.customDepthMaterial.dispose(); } }; }

// the pieces of show-weapons-kit.js (Fx.bit, Fx.plates) as torn metal
export function debris(fx) {
  const old = fx.bg, max = fx.b.instanceMatrix.count, T = torn(fx.b), own = T.k; fx.bg = fx.b.geometry; old.dispose();
  const bit = fx.bit.bind(fx); fx.heatNow = 0; fx.bit = (x, y, z, s, seed, ang, sy) => { if (fx.nb < max) { const q = Math.sin(seed * 41.3 + 7.1) * 9137.31; own.setXY(fx.nb, q - Math.floor(q), fx.heatNow); own.needsUpdate = true; } bit(x, y, z, s, seed, ang, sy); };
  return T; }
