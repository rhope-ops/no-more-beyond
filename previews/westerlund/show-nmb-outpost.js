// The outpost and the middle station of No More Beyond on the page (World tab). Each film has three places of the eye: the whole station with a ship of known size, near from a small ship at the dock, and the place with its world behind it. The colony, Market Depth: finished pictures (show-stored.js), the same for each computer.
// The shapes: works-nmb-outpost.js, works-nmb-middle.js. The live stations: station-nmb.js.
import { THREE, V, stage, clamp, volume, NOISE } from './show-sky-kit.js';
import { DARK, world, open } from './show-sky-gate-kit.js';
import { outpostSlow, NAMES, SUN } from './works-nmb-outpost.js';
import { SKIN_HEAD, SKIN_TOP, SKIN_CITY, SKIN_TREE } from './nmb-skin.js'; import * as M from './works-nmb-middle.js'; import { free, reel } from './show-stored.js';

const SHOT = 14, rest = () => new Promise((r) => setTimeout(r));
// ---------- the worlds behind: sea and land with cloud, a moon with craters
const WORLDS = `
void rimair(inout vec3 c,vec3 d,vec3 o,float R,vec3 sun,vec3 air,float cov,float im,vec3 g){c+=air*(1.-cov)*exp(-max(im-R,0.)/(R*.012))*smoothstep(-.1,.6,dot(g,sun));}
bool hit(vec3 d,vec3 o,float R,out vec3 n,out vec3 g,out float im,out float cov){float e=dot(o,d);if(e<=0.)return false;im=sqrt(max(1.-e*e,0.));cov=clamp((R-im)/(fwidth(im)+1e-7)+.5,0.,1.);g=normalize(d*e-o);n=cov>0.?(d*(e-sqrt(max(e*e-1.+R*R,0.)))-o)/R:g;return true;}
void sea(inout vec3 c,vec3 d,vec3 o,float R,vec3 sun,float dry0){o=normalize(o);sun=normalize(sun);vec3 n,g;float im,cov;if(!hit(d,o,R,n,g,im,cov))return;vec3 air=vec3(.10,.26,.62);if(cov>0.){vec3 q=n+vec3(3.1,1.7,.4);float f=T(q*.55).r*.55+T(q*1.7).g*.27+T(q*5.1).r*.12+T(q*15.).g*.06+dry0,l=dot(n,sun),mu=max(dot(n,-d),0.),land=smoothstep(.535,.550,f);
 vec3 dry=mix(vec3(.040,.075,.026),vec3(.20,.155,.095),smoothstep(.35,.65,T(q*1.3+.4).r*.7+T(q*9.).g*.3));dry=mix(dry,vec3(.55),smoothstep(.75,.88,abs(n.y)+.12*(f-.5)));vec3 al=mix(mix(vec3(.006,.024,.058),vec3(.012,.075,.095),smoothstep(.50,.54,f)),dry,land);
 vec3 w=q*1.15+.22*(vec3(T(q*1.4).r,T(q*1.4+.3).r,T(q*1.4+.6).r)-.5);float cl=T(w).r*.42+T(w*3.3).g*.26+T(w*9.7).r*.18+T(w*27.).g*.14;cl=smoothstep(.505,.66,cl);float day=smoothstep(-.06,.28,l);vec3 s=al*max(l,0.)*1.25+(1.-land)*vec3(1.,.9,.75)*pow(max(dot(n,normalize(sun-d)),0.),160.)*.35*day;s=mix(s,vec3(.92,.95,1.)*(max(l,0.)*.62+.004),cl*.93);s+=land*(1.-cl)*(1.-day)*vec3(1.,.62,.28)*smoothstep(.60,.72,T(q*7.).r*.5+T(q*31.).g*.5)*.35;s=s*exp(-vec3(.10,.22,.50)/max(mu,.14)*.55)+air*day*(.035+.55*pow(1.-mu,3.2));c=mix(c,s,cov);gA=max(gA,cov);}rimair(c,d,o,R,sun,air*.8,cov,im,g);}
void moon(inout vec3 c,vec3 d,vec3 o,float R,vec3 sun){o=normalize(o);sun=normalize(sun);vec3 n,g;float im,cov;if(!hit(d,o,R,n,g,im,cov)||cov<=0.)return;vec3 q=n+4.3,b=n;float al=.13+.10*smoothstep(.42,.60,T(q*.7).r*.7+T(q*2.6).g*.3),k=3.6;for(int i=0;i<5;i++){vec3 p=q*k+float(i)*3.7,j=floor(p);for(int a=0;a<8;a++){vec3 z=j+vec3(a&1,(a>>1)&1,(a>>2)&1)-step(fract(p),vec3(.5));float h=h1(z+1.3);if(h<.86-.035*float(i))continue;vec3 m=z+.5+(vec3(h1(z+7.),h1(z+17.),h1(z+27.))-.5)*.5,v=p-m;v-=n*dot(v,n);float r=.14+.30*fract(h*37.),x=length(v)/r;if(x>1.7)continue;vec3 u=v/(length(v)+1e-4);b+=u*(x<1.?-.62*x*x*smoothstep(1.05,.85,x):.5*smoothstep(1.7,1.,x))*(.62-.05*float(i));al*=1.+.35*smoothstep(1.7,1.,x)*step(.85,h);}k*=2.6;}
 b+=(vec3(T(q*19.).r,T(q*19.+.3).r,T(q*19.+.6).r)-.5)*.35;b=normalize(b);float l=dot(b,sun)*smoothstep(-.02,.10,dot(n,sun));vec3 s=vec3(1.,.97,.92)*al*(.75+.5*T(q*41.).g)*max(l,0.)*1.7;c=mix(c,s,cov);gA=max(gA,cov);}
`;
// ---------- the skin: nmb-skin.js
const HEAD_V = 'attribute vec3 aU;attribute vec2 aK;varying vec3 vU,vO;flat varying vec2 vK;';
const HEAD = `varying vec3 vU,vO;flat varying vec2 vK;uniform vec3 uSunP,uStarD;uniform float uPxA,uBig,uAir,uCity,uGr;uniform vec4 uHz;uniform vec4 uMid;${NOISE}
${SKIN_HEAD}`;
const BODY = `{${SKIN_TOP}${SKIN_CITY}${SKIN_TREE} if(uAir>0.){float ha=(1.-exp(-D/uHz.w))*uAir;al*=1.-ha;em=em*(1.-ha*.6)+uHz.rgb*ha;ro=mix(ro,1.,ha*.6);}diffuseColor.rgb=al;roughnessFactor=clamp(ro,.06,1.);metalnessFactor=me;totalEmissiveRadiance=min(em,vec3(12.));if(dot(bump,bump)>0.)normal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz);}`;
const skin = (S, sun, star, big) => { const u = { uBig: { value: big }, uAir: { value: 0 }, uGr: { value: 0 }, uHz: { value: new THREE.Vector4(.11, .204, .357, 5200) }, uCity: { value: big > 1.5 ? 1 : 0 }, uMid: { value: new THREE.Vector4(0, 0, 0, 0) }, uN: { value: volume() }, uSunP: { value: sun }, uStarD: { value: star.clone().normalize() }, uPxA: { value: .001 }, uT: { value: 0 } }, m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD_V}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;vK=aK;vO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT;${HEAD}`).replace('#include <emissivemap_fragment>', BODY); }; m.customProgramCacheKey = () => 'nmb-outpost'; m.u = u; return S.own(m); };
const HALO = 'varying vec2 vU;uniform vec3 uHot;void main(){float r=length(vU*2.-1.);if(r>1.)discard;gl_FragColor=vec4(uHot*(.012*exp(-r*5.)+.10*exp(-r*22.))*(1.-r),1.);}';

// the places of the eye: whole, near, place. p: from, to. at. fov. ships: [catalog name, place, way]
const ST = V(-.72, .46, .52);
const LOOK = {
  a: { star: ST, body: 'sea(c,d,vec3(.52,-.62,-.70),.62,vec3(-.72,.46,.52),0.);', light: 5.2, shots: [
    { p: [V(900, 900, 2550), V(820, 900, 2580)], at: V(170, 130, 0), fov: 47, near: 20, roll: -.05, ship: [V(420, 330, 1500), V(-.95, -.02, -.3)] },
    { p: [V(-330, -78, 300), V(-318, -76, 292)], at: V(60, 40, -40), fov: 62, near: 1, ship: [V(-215, -72, 150), V(.92, .03, -.38)] },
    { p: [V(-2100, 900, 2500), V(-2050, 900, 2530)], at: V(420, -60, 0), fov: 46, near: 20, ship: [V(-900, 420, 1500), V(.8, -.2, -.5)] }] },
};
// ---------- the middle station: 6 to 7 km. big: how much larger its plates are
const MID = {
  c: { star: V(-.60, .55, .58), big: 3, round: true, body: 'moon(c,d,vec3(.42,-.52,-.74),.50,vec3(-.60,.55,.58));', light: 4.2, shots: [
    { p: [V(-3300, 2500, 8600), V(-3500, 2500, 8520)], at: V(330, 420, 0), fov: 46, near: 60, roll: .05, ship: [V(-3200, 350, 4050), V(.9, -.02, -.4), 'ship4'] },
    { p: [V(-1330, -2030, -130), V(-1310, -2042, -122)], at: V(1300, -1560, 330), fov: 74, near: 3, air: .62, ship: [V(-960, -2130, 40), V(.97, -.12, .2)] },
    { p: [V(-6900, 1300, 5600), V(-6800, 1300, 5700)], at: V(500, 420, 0), fov: 50, near: 60, ship: [V(-2700, 0, 4200), V(-.6, .05, -.8), 'ship4'] }] },
};
// the blue of the air, for an eye that is in it: thick at the horizon, thin overhead
const air = (S, sun, star) => { const m = S.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uUp: { value: V(0, 1, 0) }, uLo: { value: V(.1725, .3105, .5175) }, uHi: { value: V(.0345, .08625, .1955) }, uB: { value: new THREE.Vector3(.10, .74, 2.3) }, uA: { value: 0 }, uS: { value: sun } }, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position*9000.+cameraPosition,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}', fragmentShader: 'varying vec3 vD;uniform vec3 uUp,uS,uLo,uHi,uB;uniform float uA;void main(){vec3 d=normalize(vD);float k=exp(-max(dot(d,uUp),0.)*uB.z),g=pow(max(dot(d,normalize(uS-cameraPosition)),0.),7.);gl_FragColor=vec4(mix(uHi,uLo,k)+vec3(.30,.20,.11)*g,uA*(uB.x+uB.y*k));}' })), o = new THREE.Mesh(S.own(new THREE.SphereGeometry(1, 48, 32)), m); o.frustumCulled = false; o.renderOrder = 1; S.scene.add(o); return { o, m }; };
const SETS = { out: [LOOK, SUN, outpostSlow, 1500, 1], mid: [MID, M.SUN, M.middleSlow, 4300, 1.35] };
const make = (v, set = 'out') => async (ctx) => {
  const [looks, SUNS, build, reach, bright] = SETS[set], mid = set !== 'out', L = looks[v], big = L.big ?? 1, S = stage(ctx, { fov: 40, near: 5 }), T = await build(v, !!ctx.small, rest); if (ctx.closed) throw Error('closed');
  const w = world(S, DARK('vec3(.050,.026,.040)', '.0022,.0028,.0050'), { sun: L.star, boost: 3, body: L.body, tools: WORLDS }); S.scene.environment = w.env; open(S, w, null); S.bin.push(T.body);
  const star = S.sun(L.star, '#e6eeff', L.light, reach), [sp, sr] = SUNS[v], sun = V(...sp), m = skin(S, sun, L.star, big), sky = mid && air(S, sun, L.star), body = new THREE.Mesh(T.body, m); body.castShadow = body.receiveShadow = true; S.scene.add(body); if (L.round) m.u.uMid.value.w = 1; if (L.city) m.u.uCity.value = L.city; star.shadow.bias = -.0003;
  const lamp = new THREE.PointLight('#ffd9a8', 7.5 * (200 * big * bright) ** 2, 0, 2); lamp.position.copy(sun); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.near = sr + 4; lamp.shadow.camera.far = 2200 * big; lamp.shadow.bias = -.002; lamp.shadow.normalBias = .6 * big; S.scene.add(lamp);
  const hot = new THREE.Color('#ffdcae').multiplyScalar(14), ball = new THREE.Mesh(S.own(new THREE.SphereGeometry(sr, 32, 20)), S.own(new THREE.MeshBasicMaterial({ color: hot, toneMapped: false }))), halo = new THREE.Mesh(S.own(new THREE.PlaneGeometry(1, 1)), S.own(new THREE.ShaderMaterial({ uniforms: { uHot: { value: hot } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU;void main(){vU=uv;vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}', fragmentShader: HALO }))); ball.position.copy(sun); halo.position.copy(sun); halo.renderOrder = 4; halo.frustumCulled = false; S.scene.add(ball, halo);
  const small = await S.ship('nmb', 'P', 'ship1', V(), V(1, 0, 0)), large = mid && await S.ship('nmb', 'P', 'ship4', V(), V(1, 0, 0)), drag = { yaw: 0, pit: 0, z: 1 }, dir = V(), q = new THREE.Quaternion(), side = V(); // 105 m and 748 m long: the measure of the picture
  const step = (t) => { const i = Math.min(L.shots.length - 1, Math.floor(t / SHOT)), s = L.shots[i], air0 = s.air ?? 0, u = clamp((t - i * SHOT) / SHOT), c = S.cam; m.u.uT.value = t; m.u.uAir.value = air0; if (sky) { sky.o.visible = !!air0; sky.m.uniforms.uA.value = air0; if (L.round) sky.m.uniforms.uUp.value.set(-s.p[0].x, -s.p[0].y, 0).normalize(); } c.position.lerpVectors(s.p[0], s.p[1], u); c.up.set(0, 1, 0); c.lookAt(s.at); if (s.roll) c.rotateZ(s.roll); side.set(1, 0, 0).applyQuaternion(c.quaternion); c.quaternion.premultiply(q.setFromAxisAngle(side, drag.pit)).premultiply(q.setFromAxisAngle(c.up, drag.yaw)); c.fov = s.fov * drag.z; c.near = s.near; c.updateProjectionMatrix(); c.updateMatrixWorld(); m.u.uPxA.value = 2 * Math.tan(c.fov * Math.PI / 360) / Math.max(400, S.view || 900); halo.scale.setScalar(clamp(c.position.distanceTo(sun) * .9, 200 * big, 2600 * big));
    const [p, d, key] = s.ship, lead = key ? large : small; small.g.visible = !key; if (large) large.g.visible = !!key; dir.copy(d).normalize(); lead.g.position.copy(p).addScaledVector(dir, i === 1 ? 0 : u * 60 - 30); lead.g.quaternion.setFromUnitVectors(V(1, 0, 0), dir); lead.burn(i === 1 ? .05 : .5, t); lead.step?.(t); };
  return { scene: S.scene, cam: S.cam, loop: SHOT * L.shots.length, still: SHOT * .5, warm: (draw) => draw(), step, drag: (x, y) => { drag.yaw += x * 1.2; drag.pit = clamp(drag.pit + y * .8, -1, 1); }, zoom: (k) => { drag.z = clamp(drag.z * k, .3, 1.4); }, dispose: S.free };
};
export const nmbOutpost = {
  id: 'nmb-outpost', group: 'world', name: 'Outpost', brief: 'No More Beyond: its smallest station, 2 km high. The ship is 105 m long. Drag to look round.', dirs: { a: 'The ribbon' },
  versions: {
    a1: [NAMES.a, 'A needle, and a ribbon of garden with a river winds round it. Nothing holds the ribbon.', make('a')],
  },
};
export const nmbMiddle = {
  id: 'nmb-middle', group: 'world', name: 'Middle station', brief: 'No More Beyond: its middle station, 6 to 7 km. The large ship is 748 m long, the small one 105 m. Drag to look round.', dirs: { l: 'The bow of land' },
  versions: {
    l1: [M.NAMES.c, 'A bow of land and sea hangs round a small sun, and the tower is its arrow. The land goes up in front of you.', make('c', 'mid')],
  },
};
export const nmbColony = {
  id: 'nmb-colony', group: 'world', name: 'Colony', brief: 'No More Beyond: a mine in a small moon that became a town, and the harbour that the company cut beside it 100 years later. The large ship is 2 km long, the small one 105 m. Drag to look round.', free, dirs: { a: 'The span' },
  versions: { a2: ['Market Depth', 'One cut in the raw rock, 2.4 km long, with no pillar. The largest ship of the company lies in it, and the old town of the miners goes up to its edge.', reel(['nmb/market-whole', 'nmb/market-street', 'nmb/market-ship'])] },
};
