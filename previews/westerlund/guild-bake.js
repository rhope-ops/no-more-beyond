// Draws the stored pictures of the Guild station in a browser: only the tool tests/aa_guild_visual_e2e.py opens this file, on a page with the import map of duel.html
//   const B = await begin(); await B.shot('berth', { n: 0, W: 2560, H: 1440 })  -> { src, m, at, cuts }   pictures as data URLs. hurt: places of the ship in the yard, each broken alone. cuts: each ship alone, cut out of the picture by the difference that it makes
import { THREE } from './stage.js'; import { Show } from './show.js'; import { ship } from './game-models.js'; import { make } from './guild-scenes.js'; import { makeHold } from './hold-scene.js'; import { makeDeck } from './deck-scene.js'; import { FULL } from './hold-plan.js'; import { seen } from './guild-ways.js'; import { BAYS, PADS } from './guild-data.js'; import { STOCK, looks } from './guild-dock.js';
const el = (tag, o = {}, ...kids) => { const { attr, ...q } = o, e = Object.assign(document.createElement(tag), q); e.append(...kids.filter((k) => k != null)); return e; };
const face = document.body.appendChild(el('main', { id: 'face' }));
class Bake extends Show { constructor() { super({ root: face, el, rate: () => null, note: () => null, ship, calm: true, state: {}, keep: () => 0 }); Object.assign(this, { on: true, play: true, group: 'one', wide: true, e: { id: 'one' }, face }); } build() {} fail(k, x) { throw x; } }
const url = (c, type, q) => c.toDataURL(type, q);

// const H = await beginLayers('hold' or 'deck');  H.layers({ light, W, H, bare }) -> { src, m, at, layers: [{ src, box }] }   the hold of hold-scene.js, the deck of deck-scene.js. bare: one picture with all goods in it, to choose the light
const tools = (S) => {
  const R = S.gl(), draw = (v, W, H, once) => { R.shadowMap.autoUpdate = true; if (!once) S.draw(v, W, H, 1); S.draw(v, W, H, 1); const c = el('canvas', { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(R.domElement, 0, 0, W, H); return [c, x]; };
  // what one thing adds to the empty picture. a: how much of a point belongs to it. Its soft edge and its light on the pier come along. mask: circles [x, y, r] px, nothing outside of them, with a soft edge
  const piece = (base, withIt, W, H, mask) => {
    const A = base.getImageData(0, 0, W, H).data, D = withIt.getImageData(0, 0, W, H), B = D.data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0, p = 0; i < B.length; i += 4, p++) { const x = p % W, y = (p - x) / W, far = !mask ? 1 : Math.min(1, mask.reduce((n, [u, v, r]) => Math.max(n, (1 - Math.hypot(x - u, y - v) / r) * 2.5), 0)), d = Math.max(Math.abs(B[i] - A[i]), Math.abs(B[i + 1] - A[i + 1]), Math.abs(B[i + 2] - A[i + 2])), a = d < 4 || !far ? 0 : Math.min(1, (d - 3) / 22); if (!a) { B[i + 3] = 0; continue; } for (let j = 0; j < 3; j++) B[i + j] = Math.max(0, Math.min(255, (B[i + j] - A[i + j] * (1 - a)) / a)); B[i + 3] = a * far * 255; if (d > 10) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    if (x1 <= x0) return null; x0 = Math.max(0, x0 - 8); y0 = Math.max(0, y0 - 8); x1 = Math.min(W, x1 + 9); y1 = Math.min(H, y1 + 9); const c = el('canvas', { width: x1 - x0, height: y1 - y0 }); c.getContext('2d').putImageData(D, -x0, -y0); return { c, box: [x0, y0, x1 - x0, y1 - y0] };
  }, cut = (base, withIt, W, H, mask) => { const o = piece(base, withIt, W, H, mask); return o && { src: url(o.c, 'image/webp', .88), box: o.box.map((n, i) => +(n / (i % 2 ? H : W)).toFixed(5)) }; };
  return { R, draw, piece, cut };
};
// how far each point of the picture is, for the ships that are drawn live over it: 16 bits in the red and the green of a PNG, by the logarithm between the near and the far plane of the camera (guild-live.js). -> { depth: data URL, deep: [the nearest, the share of sky] }
function deep(R, scene, cam, W, H) {
  const near = cam.near, far = cam.far, T = new THREE.WebGLRenderTarget(W, H, { samples: 0 }), out = new THREE.WebGLRenderTarget(W, H, { samples: 0, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); T.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType); const was = R.getRenderTarget(), auto = R.autoClear; R.autoClear = true; cam.aspect = W / H; cam.updateProjectionMatrix(); R.setRenderTarget(T); R.render(scene, cam);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: T.depthTexture }, n: { value: near }, f: { value: far } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;varying vec2 v;uniform highp sampler2D t;uniform float n,f;void main(){float z=texture2D(t,v).r,d=n*f/(f-z*(f-n)),e=floor(clamp(log(d/n)/log(f/n),0.,1.)*65535.+.5);if(d>9000.)e=65535.;float a=floor(e/256.);gl_FragColor=vec4(a/255.,(e-a*256.)/255.,0.,1.);}' })), S2 = new THREE.Scene(); q.frustumCulled = false; S2.add(q); R.setRenderTarget(out); R.render(S2, cam);
  const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(out, 0, 0, W, H, px); R.setRenderTarget(was); R.autoClear = auto; const c = el('canvas', { width: W, height: H }), I = new ImageData(W, H); let low = 65535, sky = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4, e = px[a] * 256 + px[a + 1]; low = Math.min(low, e); if (e === 65535) sky++; I.data.set([px[a], px[a + 1], 0, 255], b); }
  c.getContext('2d').putImageData(I, 0, 0); T.depthTexture.dispose(); T.dispose(); out.dispose(); return { depth: url(c, 'image/png'), deep: [Math.round(near * (far / near) ** (low / 65535)), +(sky / W / H).toFixed(3)] };
}
export async function begin() {
  const S = new Bake(), M = await make(S.ctx(false, [])), { R, draw, cut } = tools(S);
  return {
    parts: M.parts, ids: [...M.ids, ...M.empty], info: () => ({ calls: R.info.render.calls, triangles: R.info.render.triangles }),
    // ids: the ships that are part of the picture itself. cuts: those that come and go on it
    async shot(name, { n = 0, W, H, ids = [], cuts = [], hurt = [], own = false, depth = false, q = .84 }) {
      const v = M.view(name, n); M.show(ids); const [c, x] = draw(v, W, H), far = depth ? deep(R, v.scene, v.cam, 1920, 1080) : null, cam = v.cam, m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), at = M.at(name), out = {};
      // the holes of your ship, each alone, over your ship. own: it is not part of the picture itself, so its holes lie on its cut
      if (hurt.length) { if (own) M.show(['own']); const [, w] = own ? draw(v, W, H) : [0, x]; for (const id of hurt) { const n = M.hurt([id]), [, y] = draw(v, W, H), [a, b, c, r] = M.hole(id), z = seen(m.elements, [a, b, c]), o = cut(w, y, W, H, [[z[0] * W, z[1] * H, r * Math.hypot(m.elements[1], m.elements[5], m.elements[9]) * H / 2 / z[2]]]); if (o) { o.far = own ? 0 : 1; o.n = n; o.still = true; out[own ? `own.${id}` : id] = o; } } M.hurt(); }
      for (const id of cuts) { M.show([...ids, id]); const [, y] = draw(v, W, H), o = cut(x, y, W, H); if (o) { const p = at[`${id}.mid`]; o.far = Math.round(Math.hypot(...cam.position.toArray().map((a, i) => a - p[i]))); out[id] = o; } }
      return { src: url(c, 'image/jpeg', q), m: m.elements.map((e) => +e.toPrecision(8)), at: Object.fromEntries(Object.entries(at).map(([k, p]) => [k, p.map((e) => +e.toFixed(2))])), cuts: out, ...(far || {}), ...M.eye(name) };
    },
  };
}

// const B = await beginDock();  B.near(id, { W, H, hurt }) -> { src, m, at, cuts: { fit: … }, wide: { fit: … } }   one place of the drydock: the picture near it, and each fit cut out over it and, small, over the picture of the yard. Only the part round the mount is drawn
// B.shelf({ W, H }) -> [{ src, w, h }]   each module of the stock alone
export async function beginDock() {
  const S = new Bake(), M = await make(S.ctx(false, [])), { R, draw, cut, piece } = tools(S);
  // a part of the picture of W x H px: x, y, w, h. off: how far the middle of the picture moves, so that the thing it looks at stands where the page wants it
  const part = (v, W, H, off, [x, y, w, h]) => { v.cam.aspect = W / H; v.cam.setViewOffset(W, H, off[0] + x, off[1] + y, w, h); return draw(v, w, h, true); };
  return {
    info: () => ({ calls: R.info.render.calls, triangles: R.info.render.triangles }),
    async near(id, { W, H, hurt = false, q = .84, fine = .75 }) { // fine: the fits are drawn at this share of the size of the picture: as sharp as a screen of 1920 x 1080 shows them
      M.show(['own']); const D = await M.near(id), off = [(.5 - M.put[0]) * W, (.5 - M.put[1]) * H], out = { cuts: {}, wide: {} };
      // where the mounts are in the picture: a box round them, and a circle with a soft edge for each. grow: sizes of the thing round its mount
      const frame = (name, off) => { const v = M.view(name === 'near' ? `near.${id}` : 'yard'), c = v.cam; c.aspect = W / H; c.setViewOffset(W, H, off[0], off[1], W, H); c.updateProjectionMatrix(); const m = c.projectionMatrix.clone().multiply(c.matrixWorldInverse), e = m.elements, rings = D.all.map(([x, y, z, s]) => { const p = seen(e, [x, y + s * .3, z]); return [p[0] * W, p[1] * H, Math.max(9, s * 5.4) * Math.hypot(e[1], e[5], e[9]) * H / 2 / p[2]]; }).filter(([x, y, r]) => x > -r * .4 && y > -r * .4 && x < W + r * .4 && y < H + r * .4), a = (i, f) => f(...rings.map((r) => r[i] + (f === Math.min ? -r[2] : r[2]))), x1 = a(0, Math.min), y1 = a(1, Math.min), n = Math.min(Math.floor(W / 16), Math.ceil(Math.max((a(0, Math.max) - x1) / 16, (a(1, Math.max) - y1) / 9))), into = (x, top) => Math.max(0, Math.min(top, Math.floor(x))), x0 = into(x1, W - 16 * n), y0 = into(y1, H - 9 * n), box = [x0, y0, n * 16, n * 9] /* always 16:9, because the drawing tool sets the camera to the shape of the picture */; return { m, box, rings: rings.map(([x, y, r]) => [x - x0, y - y0, r]) }; };
      const { m } = frame('near', off); D.plain(); const [c] = part(M.view(`near.${id}`), W, H, off, [0, 0, W, H]); out.src = url(c, 'image/jpeg', q); out.m = m.elements.map((x) => +x.toPrecision(8)); out.at = { [id]: D.p.map((x) => +x.toFixed(2)) };
      W = Math.round(W * fine); H = Math.round(H * fine); off[0] *= fine; off[1] *= fine; const one = (o, f) => o && { src: o.src, box: [(o.box[0] * f.box[2] + f.box[0]) / W, (o.box[1] * f.box[3] + f.box[1]) / H, o.box[2] * f.box[2] / W, o.box[3] * f.box[3] / H].map((x) => +x.toFixed(5)), far: 1, still: true };
      for (const [name, o, to] of [['near', off, out.cuts], ['yard', [0, 0], out.wide]]) {
        const f = frame(name, o), get = () => part(M.view(name === 'near' ? `near.${id}` : 'yard'), W, H, o, f.box)[1]; D.plain(); const base = get();
        for (const { key, q: fit } of looks(id)) { await D.fit(fit); const z = one(cut(base, get(), f.box[2], f.box[3], f.rings), f); if (z) to[key] = z; }
        if (hurt && name === 'near') { D.free(); const whole = get(); M.hurt([id]); const z = one(cut(whole, get(), f.box[2], f.box[3]), f); if (z) to.hurt = z; M.hurt(); }
      }
      D.free(); return out;
    },
    async shelf({ W, H }) { M.show([]); const put = await M.shelf(), v = M.view('shelf'), l = []; await put(null); const [, x] = draw(v, W, H); for (const s of STOCK) { await put(s); const [, y] = draw(v, W, H), o = piece(x, y, W, H); l.push(o && { src: url(o.c, 'image/webp', .9), w: o.box[2], h: o.box[3] }); } await put(null); return l; },
  };
}

export async function beginLayers(name) {
  const S = new Bake(), M = await (name === 'hold' ? makeHold(S.ctx(false, []), BAYS) : makeDeck(S.ctx(false, []), PADS)), { R, draw, cut } = tools(S);
  return {
    info: () => ({ calls: R.info.render.calls, triangles: R.info.render.triangles }),
    async layers({ light = 0, W, H, bare = false, q = .84 }) {
      const v = M.view(light); M.fill(bare ? FULL : 0); let [c, x] = draw(v, W, H); const cam = v.cam, m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), src = url(c, 'image/jpeg', q), layers = [];
      for (let j = 1; j <= FULL && !bare; j++) { M.fill(j); const [, y] = draw(v, W, H), o = cut(x, y, W, H); layers.push(o); x = y; } // each layer over the one before it
      return { src, m: m.elements.map((e) => +e.toPrecision(8)), at: M.at, layers };
    },
  };
}
