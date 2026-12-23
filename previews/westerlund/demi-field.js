// A place that the graphics card works out for each pixel, with true depth, so ships and people of the game can stand in it. Used by the ring of the Demiurges and by the drafts.
// body: GLSL with vec4 hero(vec3 ro, vec3 rd, inout float D): colour times cover, cover. D: distance along the ray.
//
// field(S, body, uniforms, { order, slow })
// slow: such a place costs too much for each picture of a film. It is worked out one time for each place of the eye, in tiles, first small, then with all pixels. The ships in front of it move at full speed.
// Call q.work() in each step of the film, after the camera has its place. q.done: the picture is ready. q.info: what it did, and how long it took.
import { THREE, V, volume, NOISE } from './show-sky-kit.js';
import { LEVEL } from './fx-core.js';

const VERT = 'uniform mat4 uI;uniform vec2 uJ;varying vec3 vR;void main(){vec2 q=position.xy+uJ;vec4 a=uI*vec4(q,-1.,1.),b=uI*vec4(q,1.,1.);vR=b.xyz/b.w-a.xyz/a.w;gl_Position=vec4(position.xy,0.,1.);}';
// the three settings of the page: size of the picture, and samples for each pixel. A drawing that would need longer than WAIT ms on the clock takes the next one
export const TIERS = [{ name: 'full', w: 1920, n: 4 }, { name: 'middle', w: 1600, n: 2 }, { name: 'light', w: 1280, n: 1 }], FIRST = 240, WAIT = 6000;
const JIT = [[-.125, -.375], [.375, -.125], [-.375, .125], [.125, .375]], TILE = 64, BUDGET = 7;

export function field(S, body, uniforms = {}, o = {}) {
  const u = { uN: { value: volume() }, uE: { value: S.w.cube }, uI: { value: new THREE.Matrix4() }, uJ: { value: new THREE.Vector2() }, uVP: { value: new THREE.Matrix4() }, uO: { value: V() }, uSun: { value: S.w.sun }, uT: { value: 10 }, ...uniforms };
  const HEAD = `uniform samplerCube uE;uniform vec3 uO,uSun;uniform mat4 uVP;uniform float uT;varying vec3 vR;${NOISE}`;
  const make = (head, end, more) => new THREE.ShaderMaterial({ uniforms: u, depthTest: true, depthWrite: true, transparent: true, vertexShader: VERT, fragmentShader: `${head}${HEAD}${slow ? `uniform float uS;${body.replaceAll('fwidth(', 'uS*fwidth(')}` : body}\nvoid main(){float D=1e9;vec4 c=hero(uO,normalize(vR),D);if(!(dot(c,vec4(1.))<1e5))c=vec4(0.);${end}}`, ...more });
  const MIX = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, PUT = 'if(D<1e8){vec4 q=uVP*vec4(uO+normalize(vR)*D,1.);gl_FragDepth=clamp(q.z/q.w*.5+.5,0.,1.);}else gl_FragDepth=.9999999;';
  const slow = o.slow && !S.ctx.small, im = new THREE.Matrix4(), look = (cam) => { u.uO.value.setFromMatrixPosition(cam.matrixWorld); im.extractRotation(cam.matrixWorld); u.uI.value.multiplyMatrices(im, cam.projectionMatrixInverse); u.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); };
  const show = { tC: { value: null }, tD: { value: null } }, m = slow
    ? new THREE.ShaderMaterial({ uniforms: { uI: u.uI, uJ: { value: new THREE.Vector2() }, uVP: u.uVP, uO: u.uO, ...show }, transparent: true, ...MIX, vertexShader: VERT.replace('varying vec3 vR;', 'varying vec3 vR;varying vec2 vU;').replace('void main(){', 'void main(){vU=position.xy*.5+.5;'), fragmentShader: `uniform sampler2D tC,tD;uniform vec3 uO;uniform mat4 uVP;varying vec3 vR;varying vec2 vU;void main(){vec4 c=texture2D(tC,vU);float i=texture2D(tD,vU).r,D=i>1e-7?1./i:1e9;if(c.a<.002&&dot(c.rgb,vec3(1.))<.0005)discard;gl_FragColor=c;${PUT}}` })
    : make('', `if(c.a<.002&&dot(c.rgb,vec3(1.))<.0005)discard;gl_FragColor=c;${PUT}`, MIX);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.own = true; q.frustumCulled = false; q.renderOrder = o.order ?? -.5; S.scene.add(q); q.u = u; q.done = !slow; q.work = () => {}; q.info = {};
  if (!slow) { q.onBeforeRender = (r, s, cam) => { look(cam); m.uniformsNeedUpdate = true; }; return q; }

  // ---------- the slow picture
  // its time stands still, or two tiles would not fit together
  u.uT = { value: 10 }; u.uS = { value: 1 }; // uS: more samples in a pixel show smaller things
  // the second output is 1 / distance: it is 0 far away, and the middle value of two samples is still sensible
  const R = S.ctx.R, W = make('layout(location=1) out highp vec4 oDist;', 'gl_FragColor=c;oDist=vec4(D<1e8?1./D:0.,0.,0.,1.);', { depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor });
  const page = new THREE.Scene(), sheet = new THREE.Mesh(q.geometry, W), eye = new THREE.Camera(), old = new THREE.Matrix4(), pj = new THREE.Matrix4(), dot = new Uint16Array(4); sheet.frustumCulled = false; page.add(sheet);
  let sizes = [], targets = [], at = 0, n = 0, tile = 0, tier = -1, floor = 0, perPixel = 0, from = 0, best = false, cold = true, first = 0, ask = false, steps = 0, least = Infinity, ended = performance.now();
  const target = (w) => { const t = new THREE.WebGLRenderTarget(w, Math.round(w * 9 / 16), { count: 2, type: THREE.HalfFloatType, depthBuffer: false }); t.scissorTest = true; return t; }, free = () => { for (const t of targets) t.dispose(); targets = []; };
  S.bin.push({ dispose: () => { free(); W.dispose(); } });
  const wish = () => Math.max(floor, LEVEL.lite || LEVEL.value <= .5 ? 2 : LEVEL.value < 1 ? 1 : 0);
  // one tile. The card does its work later than the page asks for it, so one pixel is read back: only then is the time true
  const draw = () => {
    const t0 = performance.now();
    const t = targets[at], cols = Math.ceil(t.width / TILE), rows = Math.ceil(t.height / TILE), all = cols * rows, k = tile, J = at === sizes.length - 1 && TIERS[tier].n > 1 ? JIT[n % 4] : [0, 0], was = R.getRenderTarget(), clear = R.autoClear;
    t.scissor.set((k % cols) * TILE, (rows - 1 - Math.floor(k / cols)) * TILE, TILE, TILE);
    u.uJ.value.set(J[0] * 2 / t.width, J[1] * 2 / t.height); u.uS.value = at === sizes.length - 1 ? 1 / Math.sqrt(TIERS[tier].n) : 1; W.blendAlpha = 1 / (n + 1); R.autoClear = false; R.setRenderTarget(t); R.render(page, eye); R.readRenderTargetPixels(t, Math.min(t.scissor.x, t.width - 1), Math.max(0, t.scissor.y), 1, 1, dot); R.setRenderTarget(was); R.autoClear = clear;
    const ms = performance.now() - t0; q.info.cost += ms; q.info.longest = Math.max(q.info.longest, ms); if (!at) { first = k ? first + ms : ms; if (k === all - 1) { perPixel = first / (t.width * t.height); ask = true; } }
    if (++tile < all) return ms; tile = 0; const last = at === sizes.length - 1; if (!last || ++n >= TIERS[tier].n || n === 1) { show.tC.value = t.textures[0]; show.tD.value = t.textures[1]; }
    if (last && n >= TIERS[tier].n) { q.done = true; q.info.time = performance.now() - from; } else if (!last) { at++; n = 0; }
    return ms; };
  // the first drawing of all makes the shader program: that time says nothing about the picture, so one pixel goes first
  const warm = () => { const t = targets[0], was = R.getRenderTarget(), clear = R.autoClear; cold = false; t.scissor.set(0, 0, 1, 1); R.autoClear = false; R.setRenderTarget(t); R.render(page, eye); R.readRenderTargetPixels(t, 0, 0, 1, 1, dot); R.setRenderTarget(was); R.autoClear = clear; };
  // the program is made beside the page (await q.compiled before the first step), so the page does not stop
  const target0 = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthBuffer: false }), was0 = R.getRenderTarget(); R.setRenderTarget(target0); q.compiled = R.compileAsync(page, eye).finally(() => target0.dispose()); R.setRenderTarget(was0);
  const restart = () => { at = n = tile = 0; q.done = false; q.info = { tier: TIERS[tier].name, w: TIERS[tier].w, samples: TIERS[tier].n, cost: 0, longest: 0 }; from = performance.now(); };
  const setTier = (k) => { tier = k; free(); sizes = k === 2 ? [FIRST, TIERS[2].w] : [FIRST, 640, TIERS[k].w]; targets = sizes.map(target); restart(); };
  q.work = () => {
    const cam = S.cam; cam.updateMatrixWorld(); const moved = !old.equals(cam.matrixWorld) || cam.projectionMatrix.elements.some((x, i) => Math.abs(x - pj.elements[i]) > .003 * Math.abs(x)); /* a window of another size changes the shape by a part of a pixel */ /* a finished picture costs nothing, so the setting changes only with the next one, and only down */ if (tier < 0) setTier(wish()); else if (moved && wish() > tier) setTier(wish()); if (moved) { old.copy(cam.matrixWorld); pj.copy(cam.projectionMatrix); look(cam); restart(); }
    // the page needs time for the rest of each picture too, so the tiles get only a share. The first steps of a film are slow for other reasons: the shortest rest of all is the true one, and nothing is decided before step 6
    const rest = performance.now() - ended, share = (r) => Math.max(BUDGET, Math.min(80, r * .5)); steps++; if (steps > 1) least = Math.min(least, rest); if (cold) warm();
    if (steps > 5 && ask && !best && !q.done) { ask = false; const T = TIERS[tier], m = share(least), need = perPixel * T.w * T.w * 9 / 16 * T.n * (m + least) / m; if (need > WAIT && tier < 2) setTier(floor = tier + 1); }
    if (!q.done) R.readRenderTargetPixels(targets[0], 0, 0, 1, 1, dot); // what the card still has to do for the last picture is not the work of a tile
    let spent = 0; const most = share(rest); while (!q.done && spent < most) spent += draw();
    ended = performance.now(); };
  q.all = (full) => { best = !!full; if (best) { floor = 0; if (tier !== wish()) setTier(wish()); } do q.work(); while (!q.done); }; return q; }
