// The place of both hex maps: one star system in the sky, a ringed giant, a moon of ice, a moon that broke, and the dust of the ring. 1 unit = 1,000 km.
// The point that the eye turns round is the origin of the scene; at(focus) moves everything else.
import { THREE, SUN } from './stage.js';
import { V, volume, NOISE, stage, stars, suns, planet, points, stone, rockAt, rockGeo, rnd } from './show-sky-kit.js';
import { JOVE, CLOUDS } from './fx-planet.js';
import { BODY } from './hex-maps-law.js';
export const STAR = V(.30, .36, .88).normalize();
export const ROCK = { p: [137, 0, 12], r: 6.3 }, ICE = { p: [212, 0, -128], r: 3.9 }, BARE = { p: [-176, 0, 96], r: 2.6 }, OLD = [ROCK, ICE, BARE]; // the broken moon, the moon of ice, a small bare moon
// the other worlds of this star system, as an eye sees them from here: [direction, colour, brightness, size]
// some stand a little under the plane, where an eye that looks down at the hexes sees them
const SISTERS = [[V(-.41, -.13, -.90), '#9fc4ff', 2.2, 210], [V(-.985, -.14, -.10), '#ffc48a', 1.8, 170], [V(-.63, -.20, -.75), '#d8e4ff', 1.1, 110], [V(.35, .06, -.93), '#ff9d7a', 1.3, 120], [V(.95, -.10, .28), '#ffe2b8', 1.2, 120], [V(.30, -.12, .95), '#9fd0ff', 1.2, 120]];
// a young, dense cluster behind clouds of dust, warm on one side and cold on the other
const SKY = `vec4 at(vec3 d){vec3 w=d+.45*(vec3(fbm(d*2.3),fbm(d*2.3+4.),fbm(d*2.3+9.))-.5);vec3 ax=normalize(vec3(.34,.80,-.49));float s=dot(d,ax),band=exp(-s*s*7.5),x=fbm(w*3.1),y=fbm(w*9.+2.),z=fbm(w*23.+5.);
 float gas=smoothstep(.40,.74,x*.72+y*.28)*(.12+1.05*band),dark=smoothstep(.47,.62,fbm(w*4.3+11.)*.75+z*.25)*band,side=smoothstep(-.35,.65,dot(d,normalize(vec3(-.55,.1,-.8)))+(fbm(d*1.9+7.)-.5)*1.1);
 vec3 c=vec3(.0030,.0040,.0072)+mix(vec3(.018,.050,.105),vec3(.108,.048,.024),side)*gas*(.45+1.1*y*y*1.6);c+=mix(vec3(.03,.06,.12),vec3(.30,.13,.06),side)*pow(smoothstep(.55,.86,x*.6+z*.4),2.)*band*.9;c*=1.-.86*dark;
 float cl=max(dot(d,normalize(vec3(-.55,-.09,-.83))),0.);c+=vec3(.34,.40,.60)*(pow(cl,260.)*.75+pow(cl,40.)*.16)*(1.-.5*dark);return vec4(c,1.);}`;

// like bake() of show-sky-kit.js, but in small parts, some in each picture: one large draw can stop a slow graphics card. jobs gets one entry for each part
function parts(R, jobs, tile, size, code, uniforms = {}) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { uN: { value: volume() }, ...uniforms }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;${NOISE}${code}\nvoid main(){gl_FragColor=at(normalize(vD));}` });
  const g = new THREE.BoxGeometry(10, 10, 10), s = new THREE.Scene(), rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), C = new THREE.CubeCamera(.1, 30, rt), n = Math.ceil(size / tile); s.add(new THREE.Mesh(g, m)); rt.texture.anisotropy = 4; rt.scissorTest = true; C.coordinateSystem = R.coordinateSystem; C.updateCoordinateSystem(); C.updateMatrixWorld(true);
  for (let f = 0; f < 6; f++) for (let i = 0; i < n * n; i++) jobs.push(() => { const last = f === 5 && i === n * n - 1; rt.scissor.set(i % n * tile, Math.floor(i / n) * tile, tile, tile); rt.texture.generateMipmaps = last; R.setRenderTarget(rt, f); R.render(s, C.children[f]); R.setRenderTarget(null); if (last) { g.dispose(); m.dispose(); } }); return rt;
}

export class World {
  // moons: the broken one, the one of ice, the small bare one. far: where the loose motes end
  constructor(R, small, { moons: [ROCK, ICE, BARE] = OLD, far = 305 } = {}) {
    this.broken = ROCK;     this.jobs = []; this.n = 0; this.each = 1; const ctx = { R, small, undo() {}, bake: (r, size, code, u) => parts(r, this.jobs, size > 500 ? 128 : 192, size, code, u) }, S = this.S = stage(ctx, { fov: 40, near: .01 }); this.scene = S.scene; this.cam = S.cam;
    { const sky = parts(R, this.jobs, 256, small ? 512 : 1024, SKY); this.jobs.push(() => { const pm = new THREE.PMREMGenerator(R); S.scene.background = sky.texture; S.scene.environment = this.light = pm.fromCubemap(sky.texture).texture; S.scene.environmentIntensity = .5; pm.dispose(); R.setRenderTarget(null); }); }
    S.pts(stars({ n: small ? 3200 : 5200, seed: 31, cluster: [V(-.55, -.09, -.83).normalize(), .30, .34], gain: 1.35 })); S.pts(suns([[STAR, '#fff1dc', 26, 760], ...SISTERS]));
    const cc = (...l) => Object.fromEntries(['uA', 'uB', 'uD', 'uE'].map((k, i) => [k, { value: new THREE.Color(l[i]) }]));
    this.body = planet(S, { at: V(), R: BODY.r, sun: STAR, lum: 2.7, size: small ? 768 : 1024, surf: CLOUDS, map: JOVE({ bands: 15, steps: small ? 10 : 14, swirl: .0095, storm: '.62,-.26,.70', tight: '54.' }), uniforms: cc('#c9ab7c', '#8f6a45', '#efe0bd', '#c07a4c'), define: ['RINGLOD'], rings: [BODY.ring[0] / BODY.r, BODY.ring[1] / BODY.r, '#d9c8a8', '#7b7266'], wrap: .08, atm: .5, air: '#e0c090', bump: .0035, dark: .55, turn: [0, .6, 0] });
    const ice = (o, seed, a, b) => planet(S, { at: V(...o.p), R: o.r, sun: STAR, lum: 1.9, size: small ? 256 : 384, map: `float cr(vec3 d,float k){vec3 p=d*k,c=floor(p),f=fract(p)-.5;float r=h1(c),q=length(f-(vec3(h1(c+7.),h1(c+13.),h1(c+19.))-.5)*.4)/(.12+.2*r);return r<.45?0.:smoothstep(1.35,1.,q)*(smoothstep(.45,1.,q)*1.35-.85);}vec4 at(vec3 d){float n=fbm(d*3.1+${seed}.),c=cr(d,5.)*.6+cr(d+3.,11.)*.4,k=smoothstep(.76,.9,rg(d*3.+${seed}.));vec3 a=mix(vec3(${a}),vec3(${b}),smoothstep(.4,.62,n+.2*k));a*=.8+.5*fbm(d*21.)+c*.35;return vec4(a,.5+n*.12+c*.05-k*.03);}`, bump: .09, wrap: .01, amb: .012, order: -.8 });
    this.moons = [[ice(ICE, 3, '.50,.56,.62', '.30,.24,.21'), ICE], [ice(BARE, 8, '.22,.20,.185', '.10,.092,.088'), BARE]];
    // balls that nobody sees: they hide the grid and the lines behind a world
    const hide = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }) /* in the list of the worlds, so that it comes after them */, ball = new THREE.SphereGeometry(1, 96, 64); this.balls = [[BODY.r, [0, 0, 0]], [ICE.r, ICE.p], [BARE.r, BARE.p]].map(([r, p]) => { const b = new THREE.Mesh(ball, hide); b.scale.setScalar(r * .998); b.renderOrder = -.7; S.scene.add(b); return [b, p]; });
    // the broken moon: one large half, some large pieces, and a cloud of small ones
    const sun = new THREE.DirectionalLight('#fff3e2', 4.4); sun.position.copy(STAR).multiplyScalar(50); const back = new THREE.HemisphereLight('#2a3140', '#8a6f4e', .55); S.scene.add(sun, back); this.rocks = new THREE.Group(); this.rocks.scale.setScalar(ROCK.r / 8.5); S.scene.add(this.rocks); const r = rnd(12), mat = stone({ color: '#a89c8a', color2: '#4b443c', scale: .42, rough: .95, env: .5 }), q = new THREE.Quaternion(), e = new THREE.Euler(), x = new THREE.Matrix4();
    const big = [[0, 0, 0, 3.9], [4.2, .7, -2.6, 2.3], [-4.4, -.6, 1.2, 1.8], [1.4, 1.5, 4.1, 1.5], [-2.2, .9, -4.2, 1.35], [6.6, -.4, 1.6, 1.0], [-6.8, .5, -1.8, .85]], put = (n, geo, f) => { const m = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { const [a, b, c, k] = f(i); q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)); m.setMatrixAt(i, x.compose(V(a, b, c), q, V(k, k * (.75 + r() * .3), k * (.8 + r() * .3)))); } m.frustumCulled = false; this.rocks.add(m); };
    const geo = [5, 9].map((s) => rockGeo(rockAt(s, { lump: 1.25, pits: [[.6, .3, .8, .62, .34], [-.5, .6, .6, .42, .24], [.2, -.8, .5, .5, .26]] }), 1, small ? 14 : 26)); put(4, geo[0], (i) => big[i]); put(3, geo[1], (i) => big[i + 4]); const bit = rockGeo(rockAt(6), 1, 2); put(small ? 160 : 340, bit, () => { const a = r() * 6.283, d = 3 + 9 * Math.sqrt(r()); return [Math.cos(a) * d, (r() - .5) * 2.6 * (1 - d / 16), Math.sin(a) * d * .8, .05 + .42 * r() ** 4]; });
    // the dust of the ring and loose motes over it: they give the plane a depth when the eye moves
    { const P = [], C = [], Z = [], n = Math.round((small ? 2600 : 6000) * (far > 305 ? 1.35 : 1)), part = far > 305 ? .6 : .8; for (let i = 0; i < n; i++) { const ring = i < n * part, a = r() * 6.283, d = ring ? BODY.ring[0] + (BODY.ring[1] - BODY.ring[0]) * r() : 155 + (far - 155) * r(), k = .05 + .9 * r() ** 7; P.push(Math.cos(a) * d, (r() - .5) * (ring ? 1.4 : 26), Math.sin(a) * d); const w = r(); C.push(k * 1.0, k * (.80 + .12 * w), k * (.52 + .4 * w)); Z.push(1.4 + 3.2 * k); } this.motes = points(P, C, Z, { near: true, uniforms: { uO: { value: V() } }, head: 'uniform vec3 uO;', move: 'q-=uO;k=clamp(90./length((viewMatrix*vec4(q,1.)).xyz),.55,1.8);', order: 1 }); S.pts(this.motes); }
  }
  // makes some parts of the sky and the worlds. ms: how long the last picture took. Gives how much is made, 0 to 1
  make(ms) { this.each = ms < 24 ? Math.min(32, this.each * 2) : ms > 50 ? Math.max(1, this.each >> 1) : this.each; for (let i = 0; i < this.each && this.n < this.jobs.length; i++) this.jobs[this.n++](); if (this.n < this.jobs.length) return this.n / this.jobs.length; return 1; }
  at(focus, t) {
    const f = V(...focus), [x, y, z] = focus; this.body.C.set(-x, -y, -z); this.body.turn(0, .6 + t * .0022, 0); for (const [m, o] of this.moons) { m.C.set(o.p[0] - x, o.p[1] - y, o.p[2] - z); /* a moon behind the giant is drawn before it */ const far = this.cam.position.distanceTo(m.C) > this.cam.position.distanceTo(this.body.C); m.mesh.renderOrder = far ? -.95 : -.8; }
    for (const [b, p] of this.balls) b.position.set(p[0] - x, p[1] - y, p[2] - z); { const p = this.broken.p; this.rocks.position.set(p[0] - x, p[1] - y, p[2] - z); } this.rocks.rotation.y = t * .006; this.motes.u.uO.value.copy(f);
    this.rocks.visible = !this.behind(this.broken.p, focus);
  }
  // true when the giant stands between the eye and a place
  behind(p, focus) { const c = this.cam.position, d = [p[0] - focus[0] - c.x, p[1] - focus[1] - c.y, p[2] - focus[2] - c.z], o = [-focus[0] - c.x, -focus[1] - c.y, -focus[2] - c.z], L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], k = (d[0] * o[0] + d[1] * o[1] + d[2] * o[2]) / L; return k > 0 && k < 1 && Math.hypot(...d.map((x, i) => x * k - o[i])) < BODY.r; }
}
export { SUN };
