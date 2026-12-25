// The scenes of the maps (4, 6, 7) for screens-bake.mjs. The contract: screens-scenes.js
import { THREE } from './stage.js';
import { planet, glare, V, space } from './show-charts-kit.js';
import { rnd, rockAt, rockGeo, stone, rocks } from './show-sky-kit.js';
import { air, stars, globe } from './screens-scenes.js';
import { LOOK } from './game-look.js';
import { flat as raw } from './game-hex.js';
import { regions } from './game-regions.js';
// one hex of a field is HEX units wide in the picture of a world. screens-globe.js has the same number
// The field is turned, so that the port of the player lies in front
export const TURN = -1.9, flat = (k) => { const [x, z] = raw(k), c = Math.cos(TURN), s = Math.sin(TURN); return [x * c - z * s, x * s + z * c]; };
export const HEX = 26, STAR = { y1: { at: [-330, 0, 70], r: 235 }, y2: { at: [430, 0, -190], r: 165 } };
const soft = (P, C, S, k = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(S, 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uG: { value: k } }, vertexShader: 'attribute vec3 color;attribute float sz;varying vec3 vC;void main(){vC=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=sz*1700./-p.z;}', fragmentShader: 'varying vec3 vC;uniform float uG;void main(){vec2 q=gl_PointCoord-.5;float a=exp(-dot(q,q)*18.)*uG;gl_FragColor=vec4(vC,a);}' })); m.frustumCulled = false; return m; };
export const SCENES = {
  // 4: both stars that have a gate between them, each with its worlds at their true angle
  async systems(ctx, w) {
    const G = w.game.w, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1.92, 10, 2e5), at = {}; cam.position.set(20, 660, 1080); cam.lookAt(40, -30, 0); cam.updateMatrixWorld();
    scene.add(air({ a: '#0a141c', b: '#1d3240', warm: '#d98a55', at: [.27, .47], reach: .26, dust: .95, scale: .95, seed: 6.15, flat: 1.5, gain: .95 }), stars(1100, 8, 1)); const r = rnd(7);
    for (const [y, S] of Object.entries(STAR)) { const B = G.systems[y].bodies, most = Math.max(...Object.values(B).map((b) => b.orbit)), C = V(...S.at), g = glare('#ffc890', y === 'y1' ? 120 : 82); g.position.copy(C); scene.add(g); const s = new THREE.Mesh(new THREE.SphereGeometry(y === 'y1' ? 7 : 5.5, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2c0').multiplyScalar(2.2) })); s.position.copy(C); scene.add(s); at[y] = [...S.at, 8];
      const P = [], K = [], Z = []; for (let i = 0; i < 2600; i++) { const a = r() * 6.2832, d = S.r * (.62 + (r() + r() - 1) * .12), k = .10 + .5 * r() ** 5; P.push(C.x + Math.cos(a) * d, (r() - .5) * 4, C.z + Math.sin(a) * d); K.push(k, k * .8, k * .6); Z.push(1.1 + r() * 1.4); } scene.add(soft(P, K, Z));
      for (const [b, q] of Object.entries(B)) { const d = q.orbit / most * S.r, p = C.clone().add(V(Math.cos(q.angle) * d, 0, Math.sin(q.angle) * d)), R = 4.2 + q.class * 1.7, L = LOOK[q.kind][+b.slice(1) % LOOK[q.kind].length], m = planet({ ...L, r: R, seed: +b.slice(1) + (y === 'y2' ? 20 : 0), ring: q.ring ? [1.4, 2.3] : undefined, ringCol: '#a99a80', sun: C.clone().sub(p).normalize().add(cam.position.clone().sub(p).normalize().multiplyScalar(.95)).normalize(), gain: 1.35 }); m.position.copy(p); if (q.ring) m.rotation.set(.38, 0, -.2); scene.add(m); at[`${y}.${b}`] = [p.x, p.y, p.z, R, d]; } }
    return { scene, cam, at, step() {} };
  },
  // 6: the space round one world: rocks and dust lie in the regions where the rules have them
  async world(ctx, w) {
    const G = w.game.w, R = regions(G, 'y1.b3'), S = space(ctx, null, { fov: 25, near: 8, key: 6, fill: 1.2, sun: V(-.62, .42, .5) }), { scene, cam } = S, r = rnd(11), at = {}; cam.position.set(-70, 370, 690); cam.lookAt(-55, -10, 62); cam.updateMatrixWorld(); S.L.sun.castShadow = false;
    scene.add(air({ a: '#0b131b', b: '#22303a', warm: '#c98a5a', at: [.18, .92], reach: .5, dust: .9, scale: .8, seed: 13.6, gain: .95 }), stars(900, 9, .9));
    const L = LOOK.rock[3 % LOOK.rock.length], m = planet({ ...L, r: 74, seed: 3, sun: V(-.62, .42, .5).normalize(), gain: 1.15 }); scene.add(m); at.world = [0, 0, 0, 74];
    const by = R.list.map(() => []); for (const [k, i] of R.of) by[i].push(k); const geo = [1, 2, 3].map((s) => rockGeo(rockAt(s, { lump: 1.3 }), 1, 3)), mat = stone({ color: '#7c6c5a', color2: '#3f362f', scale: 6, bump: .4, inst: true });
    R.list.forEach((q, i) => { const l = by[i], put = () => { const [x, z] = flat(l[Math.floor(r() * l.length)]); return [(x + r() - .5) * HEX, (z + r() - .5) * HEX]; }; if (q.kind === 'rocks') geo.forEach((g, j) => scene.add(rocks(j ? 900 : 1500, g, mat, (_, p, s) => { const [x, z] = put(), k = .3 + 2.3 * r() ** 7; p.set(x, (r() - .5) * 12, z); s.setScalar(k); }, 5 + j))); if (q.kind === 'dust') { const P = [], C = [], Z = []; for (let n = 0; n < 1500; n++) { const [x, z] = put(), k = .5 + r() * .5; P.push(x, (r() - .5) * 16, z); C.push(.40 * k, .33 * k, .25 * k); Z.push(26 + r() * 34); } scene.add(soft(P, C, Z, .022)); } });
    return { scene, cam, at, dispose: () => S.free(), step() {} };
  },
  // 7: among the rocks, the own ship small in front of the rock that it can mine
  async field(ctx) {
    const S = space(ctx, null, { fov: 34, near: 2, key: 3.6, fill: .9, sun: V(-.58, .38, .42) }), { scene, cam } = S, at = {}, r = rnd(4); S.L.fill.color.set('#8fa6c8'); S.L.fill.groundColor.set('#4a3a30'); S.L.sun.castShadow = false; cam.position.set(0, 34, 620); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    scene.add(air({ a: '#0d1319', b: '#2a343c', warm: '#d39a66', at: [.14, .84], reach: .55, dust: .95, scale: .7, seed: 19.4, gain: 1 }), stars(700, 12, .8), globe({ r: 900, at: [1850, 520, -4600], sun: [-.72, .4, .35], deep: '#3a2a20', high: '#a87a52', air: '#c9a88a', dusk: '#ff9a5a', seed: 3.1, zoom: 3, cloud: .1, thick: .02, gain: .8 }));
    const mat = stone({ color: '#867767', color2: '#3b332d', scale: 46, bump: .42, vein: .35, veinC: '#5a3cff' }), big = new THREE.Mesh(rockGeo(rockAt(3, { lump: 1.35, pits: [[-.6, .5, .6, .42, .16], [.2, -.3, .9, .3, .12], [-.2, .75, .6, .2, .08]] }), 150, 70, [1.25, .85, 1]), mat); big.position.set(270, -30, -60); big.rotation.set(.2, .5, .1); scene.add(big); at.rock = [270, -30, -60, 150]; at.seam = [215, 20, 85];
    const near = new THREE.Mesh(rockGeo(rockAt(8, { lump: 1.4 }), 95, 50, [1.5, .7, 1]), mat); near.position.set(-420, -190, 160); near.rotation.set(1, 2, .4); scene.add(near); const geo = [11, 12, 13].map((s) => rockGeo(rockAt(s, { lump: 1.4 }), 1, 10)), m2 = stone({ color: '#7c6e60', color2: '#3a322c', scale: 26, bump: .5, inst: true });
    geo.forEach((g, i) => scene.add(rocks(130, g, m2, (_, p, s) => { const z = -300 - r() ** 1.5 * 3800, w = (620 - z) * .62; p.set((r() * 2 - 1) * w, (r() * 2 - 1) * w * .20 + (r() - .5) * 60 - w * .03, z); s.setScalar(4 + 60 * r() ** 5); }, 21 + i))); { const P = [], C = [], Z = []; for (let n = 0; n < 700; n++) { const k = .3 + r() * .5; P.push((r() * 2 - 1) * 900, (r() - .5) * 260 - 60, -500 - r() * 900); C.push(.42 * k, .34 * k, .27 * k); Z.push(90 + r() * 160); } scene.add(soft(P, C, Z, .035)); }
    const s = await S.ship('nmb', 'P', 'role1'); s.node.position.set(-85, 28, 190); s.node.rotation.set(.05, -.35, .04); s.node.scale.setScalar(.8); s.burn(.25, 0); s.node.updateMatrixWorld(true); at.ship = [-85, 28, 190, (s.box.max.x - s.box.min.x) * .4]; at.nose = s.node.localToWorld(V(s.box.max.x, 0, 0)).toArray(); const lamp = new THREE.PointLight('#fff0dc', 26000, 600, 1.7); lamp.position.set(-150, 130, 330); scene.add(lamp);
    return { scene, cam, at, dispose: () => S.free(), step(t) { s.burn(.25, t); } };
  },
};
