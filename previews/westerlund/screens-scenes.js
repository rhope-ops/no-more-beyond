// The pictures under the screens of screens.html, one scene each, made of our own models. Only screens-bake.mjs opens this file: the page itself shows stored jpg files and loads no three.js
//   SCENES[id](ctx, w)   { scene, cam, step(t, dt), at: { name: [x, y, z] }, seconds }   at: points that the marks of the screen need, in the space of the scene. The camera is stored with the picture, so the marks lie in the same perspective (screens-kit.js, eye())
import { THREE, SUN } from './stage.js';
import { planet, glare, V, space, FAC } from './show-charts-kit.js';
import { NOISE, volume, rnd } from './show-sky-kit.js';
import { LOOK } from './game-look.js';
void FAC;
export const AU = 1e10; // metres for one unit of the star map
const v3 = (a) => V(...a), quad = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,1.,1.);}';

// ---- the air of a place: two tones, clouds that a light in the picture catches at their edges. o: { a, b (dark, light), warm, at: [u, v] of the light, reach, dust 0..1, scale, seed, flat }
export function air(o) {
  const c = (x) => new THREE.Color(x), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uN: { value: volume() }, uA: { value: c(o.a) }, uB: { value: c(o.b) }, uW: { value: c(o.warm || '#000000') }, uAt: { value: new THREE.Vector2(...(o.at || [.5, .5])) }, uR: { value: o.reach ?? .3 }, uD: { value: o.dust ?? .5 }, uK: { value: o.scale ?? 1 }, uS: { value: o.seed ?? 1 }, uF: { value: o.flat ?? 1 }, uG: { value: o.gain ?? 1 } }, vertexShader: quad, fragmentShader: `varying vec2 vU;uniform vec3 uA,uB,uW;uniform vec2 uAt;uniform float uR,uD,uK,uS,uF,uG;${NOISE}
float den(vec2 p){vec3 q=vec3(p*uK,uS);vec2 w=vec2(fbm(q*1.5+3.),fbm(q*1.5+11.))-.5;float big=fbm(vec3(p*uK*.55+w*.5,uS+7.));float n=fbm(q*1.25+vec3(w,w.x)*2.2)*.62+fbm(q*4.1+vec3(w,w.y)*4.)*.27+fbm(q*13.+vec3(w,0.)*6.)*.11;return smoothstep(.0,.20,n-.665+big*.44);}
void main(){vec2 p=vU*vec2(1.92,1.),L=uAt*vec2(1.92,1.),d=(p-L)*vec2(1.,uF);float r=length(d),g=exp(-r*r/(uR*uR)),h=exp(-r/(uR*.33));vec2 l=normalize(L-p+1e-4);
 float n=den(p),e=clamp(n-den(p+l*.014),-1.,1.),f=clamp(n-den(p+l*.06),-1.,1.);vec3 c=mix(uA,uB,smoothstep(.25,.75,fbm(vec3(p*.9,uS+4.))));c*=.7+.5*vU.y;c+=uW*(g*.17+h*.40);
 float far=exp(-r*2.1);c=mix(c,uA*.5+uW*g*.12,n*uD);c+=(uB*1.9+uW*(.10+1.1*far))*max(e*1.1+f*.55,0.)*n*uD*(.28+far*.95);
 c+=(h1(vec3(gl_FragCoord.xy,1.))-.5)*.004;gl_FragColor=vec4(c*uG,1.);}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -10; return q;
}
// small stars, few and quiet
export function stars(n = 900, seed = 5, gain = 1) { const r = rnd(seed), P = [], C = []; for (let i = 0; i < n; i++) { const v = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(9e4), k = (.05 + .8 * r() ** 9) * gain; P.push(v.x, v.y, v.z); C.push(k * .85, k * .95, k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = -9; return m; }

// ---- a near world: a ball that fills a part of the picture, with a thin bright band of air, sunset at the line of night, and height lines when asked. o: { r, at, sun, deep, high, air, dusk, lines: colour or null, seed, cloud }
export function globe(o) {
  const c = (x) => new THREE.Color(x), m = new THREE.ShaderMaterial({ transparent: true, uniforms: { uN: { value: volume() }, uO: { value: v3(o.at) }, uR: { value: o.r }, uSun: { value: v3(o.sun).normalize() }, uA: { value: c(o.deep) }, uB: { value: c(o.high) }, uAir: { value: c(o.air) }, uDusk: { value: c(o.dusk || '#ff9a5a') }, uL: { value: c(o.lines || '#000000') }, uH: { value: o.lines ? 1 : 0 }, uC: { value: o.cloud ?? .6 }, uS: { value: o.seed ?? 1 }, uZ: { value: o.zoom ?? 6 }, uT: { value: o.thick ?? .02 }, uG: { value: o.gain ?? 1 } }, vertexShader: 'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vP;uniform vec3 uO,uSun,uA,uB,uAir,uDusk,uL;uniform float uR,uH,uC,uS,uZ,uT,uG;${NOISE}
float v3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float hgt(vec3 p){if(uH>.5){vec3 q=p*uZ+uS*17.;vec3 w=vec3(v3n(q*.8),v3n(q*.8+40.),v3n(q*.8+80.))-.5;return v3n(q+w*1.3)*.58+v3n(q*2.3+w+20.)*.28+v3n(q*5.2+9.)*.14;}vec3 q=p*uZ+uS;float w=fbm(q*1.7)-.5;return fbm(q*2.+w*3.)*.75+fbm(q*7.+w)*.25;}
float cld(vec3 p){vec3 q=p*uZ*1.6+uS*3.;float w=fbm(q*2.2)-.5;return smoothstep(.50,.68,fbm(q*vec3(2.,3.4,2.)+w*3.4)*.72+fbm(q*15.+w*5.)*.28);}
void main(){vec3 o=cameraPosition-uO,d=normalize(vP-cameraPosition);float b=dot(o,d),cc=dot(o,o)-uR*uR,h=b*b-cc,near=sqrt(max(dot(o,o)-b*b,0.))/uR;vec3 c=vec3(0.);float a=0.;
 vec3 pc=(o-d*b)/uR;float day0=dot(normalize(pc),uSun);
 if(h>0.){float t=-b-sqrt(h);vec3 n=normalize(o+d*t),p=n;float l=dot(n,uSun),e=max(dot(n,-d),0.);float H=hgt(p),k=.004;vec3 s=normalize(uSun-n*l);float slope=(H-hgt(p+s*k))/k;
  float land=smoothstep(.49,uH>.5?.495:.52,H);c=mix(uA,mix(uB*.7,uB*1.25,smoothstep(.5,.72,H)),land);float lit=smoothstep(-.10,.5,l+slope*.035*land);
  float cl=cld(p)*uC,sh=cld(p+s*.012)*uC;c=mix(c*(1.-.6*sh),vec3(.92,.95,1.)*(.62+.5*clamp((cl-cld(p+s*.006)*uC)*3.+.5,0.,1.)),cl);
  vec3 sunc=mix(uDusk,vec3(1.),smoothstep(.0,.34,l));c*=lit*sunc*1.25;c+=uA*.05;
  if(uH>.5){float q=H*26.,w=fwidth(q),x=abs(fract(q)-.5),li=smoothstep(w*1.25,w*.35,abs(x-.5)*1.);float q5=H*26./4.,w5=fwidth(q5),li5=smoothstep(w5*1.6,w5*.5,abs(abs(fract(q5)-.5)-.5));c+=uL*(li*.13+li5*.34)*smoothstep(.02,.22,e)*(.35+.65*smoothstep(-.3,.4,l));}
  float rim=pow(1.-e,3.4);c=mix(c,uAir*(.10+1.1*smoothstep(-.18,.45,l))+uDusk*.5*smoothstep(.16,.0,abs(l+.02))*rim,clamp(rim*.95+.08,0.,1.));a=1.;}
 else{float x=(near-1.)/uT;float g=exp(-x*3.2)+.22*exp(-x*.9);c=mix(uAir*1.25,uDusk,smoothstep(.12,-.06,day0)*.8)*g*smoothstep(-.22,.35,day0);a=0.;c*=smoothstep(4.,2.4,x);}
 gl_FragColor=vec4(c*uG,a);}`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
  const q = new THREE.Mesh(new THREE.SphereGeometry(o.r * 1.12, 160, 100), m); q.position.set(...o.at); q.renderOrder = -5; return q;
}

const table = {
  // 5: the star system of the game (seed 7), its worlds where they are. The worlds are drawn larger than they are
  async system(ctx, w) {
    const map = w.view.map, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1.92, 10, 2e5), at = {}; const C = V(-10, 0, 4), pit = .66, yaw = -.06, d = 1150; cam.position.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).multiplyScalar(d).add(C); cam.lookAt(C); cam.updateMatrixWorld();
    const sun = V().project(cam); scene.add(air({ a: '#0b1a20', b: '#1d3a40', warm: '#e89a58', at: [(sun.x + 1) / 2, (sun.y + 1) / 2], reach: .27, dust: .85, scale: 1.0, seed: 2.35, flat: 1.45, gain: .95 }), stars(700, 5, .9));
    // the dust of the plane: two thin belts of points
    const r = rnd(3), P = [], K = []; for (let i = 0; i < 15000; i++) { const b = i % 3, R = b === 0 ? 212 + (r() + r() + r() - 1.5) * 26 : 452 + (r() + r() + r() - 1.5) * 60, a = r() * 6.2832, k = (.05 + .5 * r() ** 6) * (b ? .75 : 1); P.push(Math.cos(a) * R, (r() - .5) * 7, Math.sin(a) * R); K.push(k, k * .86, k * .68); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    const s = glare('#ffd9a8', 150); scene.add(s); scene.add(new THREE.Mesh(new THREE.SphereGeometry(5.2, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9cf').multiplyScalar(2.2) }))); at.star = [0, 0, 0, 6];
    for (const [id, B] of Object.entries(map.bodies)) { const p = V(...B.pos).divideScalar(AU), R = (3.8 + B.class * 1.55) * 1.5, L = LOOK[B.kind][id.charCodeAt(id.length - 1) % LOOK[B.kind].length], m = planet({ ...L, r: R, seed: id.charCodeAt(id.length - 1), ring: B.ring ? [1.4, 2.3] : undefined, ringCol: '#a99a80', sun: p.clone().negate().normalize().multiplyScalar(1).add(cam.position.clone().sub(p).normalize().multiplyScalar(.22)).normalize(), gain: B.kind === 'ice' ? .62 : 1.1 }); m.position.copy(p); if (B.ring) m.rotation.set(.38, 0, -.2); scene.add(m); at[id] = [p.x, p.y, p.z, R]; }
    return { scene, cam, at, step() {} };
  },
  // 11: the port of the player's own power. The system of its capital, as in the film, and the player's own ship in front of it
  async trade(ctx) {
    (await import('./fleet-nmb.js')).models.K ??= (await import('./colony-nmb.js')).colonies; // the colony has a file of its own
    const { capital } = await import('./show-sky-capital.js'), v = await capital.versions.c1[2](ctx), m = await ctx.ship('nmb', 'P', 'role1'), { scene, cam } = v, box = new THREE.Box3().setFromObject(m.g), mid = box.getCenter(V()), len = box.getSize(V());
    const eye = V(3950, 640, 4470), look = V(-330, -120, 900), fwd = look.clone().sub(eye).normalize(), right = V().crossVectors(fwd, V(0, 1, 0)).normalize(), up = V().crossVectors(right, fwd), node = new THREE.Group(), pos = eye.clone().addScaledVector(fwd, 62).addScaledVector(right, 11.5).addScaledVector(up, -11); m.g.position.sub(mid); node.add(m.g); node.scale.setScalar(.15); node.position.copy(pos); node.rotation.set(0, 1.3, 0); scene.add(node); node.traverse((x) => { if (x.isMesh) { x.receiveShadow = false; x.frustumCulled = false; } });
    // the air of the place, and the rocky world of the port under it, in place of the sky and the world of the film
    for (const x of [...scene.children]) if (x.userData.free || x.material?.uniforms?.uGlow || x.isPoints && x.renderOrder < 0) x.visible = false; scene.background = null; const lamp = new THREE.PointLight('#fff1df', 15000, 400, 1.6); lamp.position.copy(pos).addScaledVector(up, 26).addScaledVector(right, -30).addScaledVector(fwd, -34); scene.add(lamp); const rim = new THREE.PointLight('#a9d4ff', 26000, 400, 1.6); rim.position.copy(pos).addScaledVector(up, 24).addScaledVector(right, 16).addScaledVector(fwd, 30); scene.add(rim);
    scene.add(air({ a: '#0a1420', b: '#1b3044', warm: '#5f86a8', at: [.30, .92], reach: .5, dust: .8, scale: .75, seed: 9.4, gain: 1 }), stars(700, 4, .8), globe({ r: 14000, at: [-2600, -16600, -5200], sun: [-.62, .50, .20], deep: '#3a2217', high: '#a06a40', air: '#7fa6c4', dusk: '#ff9a5a', seed: 2.2, zoom: 7, cloud: .35, thick: .012, gain: .8 }));
    const at = { ship: [...pos.toArray(), len.x * .075], port: [0, 0, 0, 1024], dock: [2360 + 60 + 180 + 645, -100, 0, 60], town: [4300, 800, -1900, 200] };
    return { scene, cam, at, seconds: 0, dispose: () => v.dispose(), step(t, dt) { v.step(26 + t, dt); cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); cam.near = 6; cam.fov = 34; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } };
  },
  // 29: the fight of one-fight.js, two ships over a world with height lines
  async plan(ctx) {
    const S = space(ctx, null, { fov: 27, near: 8, key: 7.5, fill: 2, sun: V(-.42, .55, .62) }), { scene, cam } = S, [foe, me] = [await S.ship('gfd', 'A', 'ship2'), await S.ship('nmb', 'P', 'role5')]; S.L.back.intensity = .8; S.L.fill.color.set('#7f9fc0'); S.L.fill.groundColor.set('#2f5f86');
    scene.add(air({ a: '#0b151f', b: '#182a38', warm: '#8a7a66', at: [.10, 1.02], reach: .42, dust: .8, scale: .8, seed: 6.2, gain: .95 }), stars(800, 9, .8), globe({ r: 9000, at: [-900, -9650, -3400], sun: [-.62, .42, .30], deep: '#03090f', high: '#091722', air: '#46788f', dusk: '#d9a06a', lines: '#5a93b0', seed: 3.1, zoom: 9, cloud: 0, thick: .008, gain: .5 }));
    foe.node.rotation.set(0, .42, 0); foe.node.position.set(330, 135, -330); me.node.rotation.set(0, .3, 0); me.node.position.set(-400, -95, -360); for (const s of [foe, me]) { s.node.updateMatrixWorld(true); s.burn(.5, 0); } cam.position.set(-120, 330, 1560); cam.lookAt(-40, -70, 0); cam.updateMatrixWorld();
    const { duel } = await import('./one-fight.js'), F = duel(), P = F.view().parts, at = {}, put = (k, s, p) => { at[k] = s.node.localToWorld(V(...p)).toArray(); }; for (const g of P) put(`foe-${g.id}`, foe, g.p); for (const [k, s] of [['foe', foe], ['me', me]]) { const b = s.box; at[k] = [...s.node.localToWorld(b.getCenter(V())).toArray(), b.getSize(V()).x / 2]; put(`${k}-nose`, s, [b.max.x, 0, 0]); put(`${k}-tail`, s, [b.min.x, 0, 0]); put(`${k}-top`, s, [(b.max.x + b.min.x) / 2, b.max.y, 0]); }
    for (const [k, p] of [['me-nose', [75, 45, 0]], ['me-tail', [-240, 15, 0]], ['me-top', [-60, 78, 0]], ['me', [-70, 42, 0]]]) at[k] = me.node.position.clone().add(V(...p).applyEuler(me.node.rotation)).toArray(); /* measured on the picture: the box of this model counts a hidden part */
    return { scene, cam, at, dispose: () => S.free(), step(t) { foe.burn(.5, t); me.burn(.5, t); } };
  },
};
export const SCENES = table;
