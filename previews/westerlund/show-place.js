// A world as a picture. place('c2') opens a film of the World tab, takes its ships away and draws the rest (sky, worlds, rings, rocks) one time into a picture.
// The picture is drawn again only when the size changes or the view leaves it. The surface of a world is made only where the eye can see it.
// In front of the picture stand the light of the film and what the caller adds. All worlds are far away, so a small move of the camera does not show.
import { THREE } from './stage.js';
import { NOISE, volume } from './show-sky-kit.js';
import { planets } from './show-sky-planets.js';
import { FIRST } from './show-sky-first.js';

const N = 12, EDGE = 1.12, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LAZY = new WeakMap();
// like bake() of show-sky-kit.js, but each face has N x N parts, and see() makes only the parts that it needs
function lazy(R, size, code, uniforms = {}) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { uN: { value: volume() }, ...uniforms }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;${NOISE}${code}\nvoid main(){gl_FragColor=at(normalize(vD));}` });
  const g = new THREE.BoxGeometry(10, 10, 10), s = new THREE.Scene(), rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), C = new THREE.CubeCamera(.1, 30, rt), done = new Set(), M = []; s.add(new THREE.Mesh(g, m)); rt.texture.anisotropy = 4; rt.scissorTest = true;
  C.coordinateSystem = R.coordinateSystem; C.updateCoordinateSystem(); C.updateMatrixWorld(true); for (const c of C.children) M.push(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements);
  const parts = (x, y, z, out) => { for (let f = 0; f < 6; f++) { const e = M[f], w = e[3] * x + e[7] * y + e[11] * z; if (w <= 0) continue; const a = (e[0] * x + e[4] * y + e[8] * z) / w, b = (e[1] * x + e[5] * y + e[9] * z) / w; if (Math.abs(a) > 1 || Math.abs(b) > 1) continue; out.add(f * N * N + Math.min(N - 1, Math.floor((b + 1) / 2 * N)) * N + Math.min(N - 1, Math.floor((a + 1) / 2 * N))); } };
  const free = rt.dispose.bind(rt); rt.dispose = () => { free(); g.dispose(); m.dispose(); };
  LAZY.set(rt.texture, { parts, make(want) { const l = [...want].filter((k) => !done.has(k)); l.forEach((k, i) => { done.add(k); const f = Math.floor(k / N / N), y = Math.floor(k / N) % N, x = k % N, a = Math.floor(x * size / N), b = Math.floor(y * size / N); rt.scissor.set(a, b, Math.ceil((x + 1) * size / N) - a, Math.ceil((y + 1) * size / N) - b); rt.texture.generateMipmaps = i === l.length - 1; R.setRenderTarget(rt, f); R.render(s, C.children[f]); }); } });
  return rt;
}
// the parts of a world that this camera sees
const d = V(), n = V(), p = V(), o0 = V(), NEAR = [[0, 0, 0], ...[.03, .09].flatMap((k) => [[k, 0, 0], [-k, 0, 0], [0, k, 0], [0, -k, 0], [0, 0, k], [0, 0, -k]])];
function see(R, mesh, cam) {
  const u = mesh.material.uniforms, maps = [LAZY.get(u.uMap.value), LAZY.get(u.uGlow.value)].filter(Boolean); if (!maps.length) return; mesh.onBeforeRender(R, null, cam); const C = u.uC.value, want = new Set(); o0.setFromMatrixPosition(cam.matrixWorld);
  for (let y = 0; y <= 72; y++) for (let x = 0; x <= 128; x++) { d.set(x / 64 - 1, y / 36 - 1, .5).unproject(cam).sub(o0).normalize(); const b = C.dot(d), q = b * b - u.uCC.value; if (b < 0 || q < 0) continue; n.copy(d).multiplyScalar(b - Math.sqrt(q)).sub(C); for (const m of [u.uM.value, u.uM2.value]) { p.copy(n).applyMatrix3(m); for (const e of NEAR) maps[0].parts(p.x + e[0], p.y + e[1], p.z + e[2], want); } }
  // the same from the other side: points on the ball. A small world falls between the rays
  for (let i = 0; i < 2600; i++) { const y = 1 - (i + .5) / 1300, r = Math.sqrt(1 - y * y), a = i * 2.39996; n.set(Math.cos(a) * r, y, Math.sin(a) * r); if (n.dot(C) > -.9) continue; d.copy(n).add(C).add(o0).applyMatrix4(cam.matrixWorldInverse); const w = -d.z; if (w <= 0) continue; const P = cam.projectionMatrix.elements; if (Math.abs(P[0] * d.x + P[8] * d.z) > w * 1.1 || Math.abs(P[5] * d.y + P[9] * d.z) > w * 1.1) continue; for (const m of [u.uM.value, u.uM2.value]) { p.copy(n).applyMatrix3(m); for (const e of NEAR) maps[0].parts(p.x + e[0], p.y + e[1], p.z + e[2], want); } }
  for (const m of maps) m.make(want);
}

const NOBODY = () => ({ g: new THREE.Group(), box: new THREE.Box3(), marks: {}, u: {}, len: 1, burn() {}, step() {}, free() {} });
// the same place, but it opens without its ships. For a film that must stay alive
export const quiet = (ctx) => Object.create(ctx, { ship: { value: async () => NOBODY() } });
let idle = null; const drop = () => { idle?.end(); idle = null; };
async function open(ctx, id, o, key) {
  const undo = [], film = await (FIRST[id] || planets.versions[id])[2](Object.create(ctx, { bake: { value: lazy }, ship: { value: async () => NOBODY() }, undo: { value: (f) => undo.push(f) } })), back = new THREE.Scene(), R = ctx.R, fine = !o.bare && film.scene.children.some((x) => x.isInstancedMesh); film.step(o.at ?? 20, 0);
  back.background = film.scene.background; back.environment = film.scene.environment; back.environmentIntensity = film.scene.environmentIntensity; film.scene.background = null; for (const x of [...film.scene.children]) if (!x.isCamera && !x.isGroup) back.add(x); back.updateMatrixWorld(true);
  if (o.lamp) { const l = new THREE.DirectionalLight(o.lamp[0], o.lamp[1]); l.position.set(...o.lamp.slice(2)); film.bulb = l; }
  if (o.bare) for (const x of back.children) if (x.isInstancedMesh || (x.isPoints && x.geometry.attributes.born)) x.visible = false;
  const lights = back.children.filter((x) => x.isLight), worlds = back.children.filter((x) => x.material?.uniforms?.uSunC && x.material.uniforms.uMap); if (o.ground) for (const w of worlds) w.material.uniforms.uSunC.value.multiplyScalar(o.ground);
  const front = lights.map((l) => { const c = l.clone(); c.target.updateMatrixWorld(); return c; }); for (const l of lights) l.castShadow = false; if (film.bulb) back.add(film.bulb);
  let rt = null, eye = V(), shot = new THREE.PerspectiveCamera(), W = 0, H = 0, z = 0; const u = { t: { value: null }, uA: { value: new THREE.Matrix4() }, uB: { value: new THREE.Matrix4() } }, rot = new THREE.Matrix4(), size = new THREE.Vector2(), q = new THREE.Vector4(), E = V(); shot.matrixAutoUpdate = false;
  // uA: from the screen to a direction, uB: from a direction to the picture
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, depthTest: false, toneMapped: false, vertexShader: 'uniform mat4 uA,uB;varying vec3 vP;void main(){vec4 a=uA*vec4(position.xy,-1.,1.),b=uA*vec4(position.xy,1.,1.);vec4 c=uB*vec4(b.xyz/b.w-a.xyz/a.w,0.);vP=c.xyw;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'uniform sampler2D t;varying vec3 vP;void main(){gl_FragColor=vec4(texture2D(t,vP.xy/vP.z*.5+.5).rgb,1.);}' })); quad.frustumCulled = false; quad.renderOrder = -9;
  const draw = (cam, w, h) => { const was = R.getRenderTarget(), face = R.getActiveCubeFace(), sh = R.shadowMap.autoUpdate, ac = R.autoClear, tw = Math.round(w * EDGE), th = Math.round(h * EDGE); if (!rt || rt.width !== tw || rt.height !== th) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(tw, th, { type: THREE.HalfFloatType, samples: fine ? 4 : 0, depthBuffer: fine }); u.t.value = rt.texture; }
    W = w; H = h; z = cam.projectionMatrix.elements[5]; eye.setFromMatrixPosition(cam.matrixWorld); shot.matrixWorld.copy(cam.matrixWorld); shot.matrixWorldInverse.copy(cam.matrixWorldInverse); shot.matrixWorldAutoUpdate = false; const P = shot.projectionMatrix.copy(cam.projectionMatrix), e = P.elements, F = 3e5, a = 2; for (const i of [0, 4, 8, 12]) { e[i] /= EDGE; e[i + 1] /= EDGE; } /* its own depth, for things that are far */ e[10] = -(F + a) / (F - a); e[14] = -2 * F * a / (F - a); shot.projectionMatrixInverse.copy(P).invert();
    u.uB.value.multiplyMatrices(P, rot.copy(shot.matrixWorldInverse).setPosition(0, 0, 0)); R.shadowMap.autoUpdate = false; R.autoClear = true; for (const m of worlds) see(R, m, shot); R.setRenderTarget(rt); R.render(back, shot); R.setRenderTarget(was, face); R.shadowMap.autoUpdate = sh; R.autoClear = ac; };
  // is all of the screen inside the picture?
  const good = (cam, w, h) => { if (!rt || w > W || h > H || Math.abs(w * H - h * W) > W + H || cam.projectionMatrix.elements[5] > z * 1.25 || E.setFromMatrixPosition(cam.matrixWorld).distanceTo(eye) > (o.slack ?? Math.max(20, eye.length() * .15))) return false; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { q.set(x, y, 1, 1).applyMatrix4(u.uA.value); q.set(q.x / q.w, q.y / q.w, q.z / q.w, 0).applyMatrix4(u.uB.value); if (q.w <= 0 || Math.abs(q.x) > q.w || Math.abs(q.y) > q.w) return false; } return true; };
  quad.onBeforeRender = (r, s, cam) => { const t = R.getRenderTarget(); if (t) size.set(t.width, t.height); else R.getDrawingBufferSize(size); u.uA.value.copy(rot.extractRotation(cam.matrixWorld)).multiply(cam.projectionMatrixInverse); if (!good(cam, size.x, size.y)) draw(cam, size.x, size.y); quad.material.uniformsNeedUpdate = true; };
  return { key, R, quad, worlds, points: back.children.filter((x) => x.isPoints), redraw() { W = 0; }, front, env: back.environment, power: back.environmentIntensity, end() { rt?.dispose(); quad.geometry.dispose(); quad.material.dispose(); for (const x of [...back.children]) film.scene.add(x); film.dispose(); for (const f of undo) f(); } };
}
// o: { ground: light on the ground, 1 is that of the film; lamp: [colour, power, x, y, z], one more light, only for the rocks in the picture; at: second of the film; bare: no rocks and no dust; slack: how far the camera can go before the picture is drawn again; tag: a picture of its own }. A caller that changes worlds or points calls redraw(). The last world stays ready, so that the next screen with it opens at once
export const place = (id, o = {}) => async (ctx) => {
  const key = `${id}${JSON.stringify(o)}${!!ctx.small}`; let w; if (idle && idle.key === key && idle.R === ctx.R) { w = idle; idle = null; } else { drop(); w = await open(ctx, id, o, key); }
  let gone = false; const scene = new THREE.Scene(), lights = w.front.map((l) => l.clone()), dispose = () => { if (gone) return; gone = true; w.quad.removeFromParent(); scene.environment = null; for (const l of lights) l.shadow?.map?.dispose(); drop(); idle = w; };
  ctx.purge?.(drop); scene.environment = w.env; scene.environmentIntensity = w.power; scene.add(w.quad, ...lights, ...lights.map((l) => l.target)); ctx.undo?.(dispose); return { scene, cam: new THREE.PerspectiveCamera(36, 16 / 9, 1, 2e5), worlds: w.worlds, points: w.points, redraw: w.redraw, step() {}, dispose };
};
