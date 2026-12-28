// Draws the stored pictures of the Guild station in a browser: only the tool tests/aa_guild_visual_e2e.py opens this file, on a page with the import map of duel.html
//   const B = await begin(); await B.shot('berth', { n: 0, W: 2560, H: 1440 })  -> { src, m, at, cuts }   pictures as data URLs. hurt: places of the ship in the yard, each broken alone. cuts: each ship alone, cut out of the picture by the difference that it makes
import { Show } from './show.js'; import { ship } from './game-models.js'; import { make } from './guild-scenes.js'; import { makeHold } from './hold-scene.js'; import { makeDeck } from './deck-scene.js'; import { FULL } from './hold-plan.js'; import { seen, steps } from './guild-ways.js'; import { webm } from './webm.js'; import { BAYS, PADS } from './guild-data.js'; import { STOCK, looks } from './guild-dock.js';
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
export async function begin() {
  const S = new Bake(), M = await make(S.ctx(false, [])), { R, draw, cut } = tools(S);
  return {
    parts: M.parts, ids: M.ids, info: () => ({ calls: R.info.render.calls, triangles: R.info.render.triangles }),
    // ids: the ships that are part of the picture itself. cuts: those that come and go on it
    async shot(name, { n = 0, W, H, ids = [], cuts = [], hurt = [], own = false, q = .84 }) {
      const v = M.view(name, n); M.show(ids); const [c, x] = draw(v, W, H), cam = v.cam, m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), at = M.at(name), out = {};
      // the holes of your ship, each alone, over your ship. own: it is not part of the picture itself, so its holes lie on its cut
      if (hurt.length) { if (own) M.show(['own']); const [, w] = own ? draw(v, W, H) : [0, x]; for (const id of hurt) { const n = M.hurt([id]), [, y] = draw(v, W, H), [a, b, c, r] = M.hole(id), z = seen(m.elements, [a, b, c]), o = cut(w, y, W, H, [[z[0] * W, z[1] * H, r * Math.hypot(m.elements[1], m.elements[5], m.elements[9]) * H / 2 / z[2]]]); if (o) { o.far = own ? 0 : 1; o.n = n; o.still = true; out[own ? `own.${id}` : id] = o; } } M.hurt(); }
      for (const id of cuts) { M.show([...ids, id]); const [, y] = draw(v, W, H), o = cut(x, y, W, H); if (o) { const p = at[`${id}.mid`]; o.far = Math.round(Math.hypot(...cam.position.toArray().map((a, i) => a - p[i]))); out[id] = o; } }
      return { src: url(c, 'image/jpeg', q), m: m.elements.map((e) => +e.toPrecision(8)), at: Object.fromEntries(Object.entries(at).map(([k, p]) => [k, p.map((e) => +e.toFixed(2))])), cuts: out };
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

// const B = await beginMoves();  B.way(id, { N, hurt }) -> { src, steps }   the way of a ship from its berth, as one sheet of N cut-outs: ff-ways.js plays it. Everything in px of a picture of 1920 x 1080
// B.film(id, { W, H, least, most, secs, rate, end }) -> { src, W, H, fps, n, still: [...] }   the work at one broken place as a WebM film. least, most: steps a second. end: when all pictures would take longer than so many s, it stops and says so
const WIDE = 1920, HIGH = 1080, SIZES = [256, 384, 512, 640, 768, 896, 1024, 1216], SHEET = 2048;
export async function beginMoves() {
  const S = new Bake(), M = await make(S.ctx(false, [])), { R, draw, piece } = tools(S), once = (v, W, H) => { S.draw(v, W, H, 1); const c = el('canvas', { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(R.domElement, 0, 0, W, H); return [c, x]; };
  return {
    async way(id, { N = 44, hurt = [], q = .84 }) {
      M.show([id]); if (hurt.length) M.hurt(hurt, 0); const v = M.view('berth'), cam = v.cam; cam.aspect = 16 / 9; cam.updateProjectionMatrix(); const m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements, { n, len } = M.ship(id), up = Math.hypot(m[1], m[5], m[9]) * HIGH / 2, list = [];
      for (const s of steps(n, m, N)) {
        M.show([id]); const w = M.sail(id, s), [a, b, far] = seen(m, w.p), cx = a * WIDE, cy = b * HIGH, k = up / far, need = 2 * k * (len * (.56 + .5 * w.burn) + (s < 1.5 ? 60 : 0)) + 24, W = SIZES.find((x) => x >= need) || SIZES.at(-1), H = W * 9 / 16, x0 = Math.round(cx - W / 2), y0 = Math.round(cy - H / 2);
        cam.setViewOffset(WIDE, HIGH, x0, y0, W, H); const [, y] = (list.length ? once : draw)(v, W, H); M.show([]); const [, x] = once(v, W, H), o = piece(x, y, W, H); if (o) list.push({ s, c: o.c, at: [cx, cy, 1 / far], off: [o.box[0] + x0 - cx, o.box[1] + y0 - cy] });
      }
      cam.clearViewOffset(); if (hurt.length) M.hurt(); let X = 0, Y = 0, row = 0; const spots = list.map(({ c }) => { if (X + c.width > SHEET) { X = 0; Y += row + 2; row = 0; } const p = [X, Y]; X += c.width + 2; row = Math.max(row, c.height); return p; }), sheet = el('canvas', { width: SHEET, height: Y + row }), g = sheet.getContext('2d'); list.forEach(({ c }, i) => g.drawImage(c, ...spots[i]));
      return { src: url(sheet, 'image/webp', q), steps: list.map(({ s, c, at, off }, i) => [s, +at[0].toFixed(1), +at[1].toFixed(1), +(at[2] * 1e4).toFixed(4), ...spots[i], c.width, c.height, +off[0].toFixed(1), +off[1].toFixed(1)]) };
    },
    // the encoder shares the processor with the drawing, so the speed is measured with both. Too slow for `least` steps a second: a smaller picture
    async film(id, { W, H, least, most, secs, rate, end }) {
      const v = M.view(`film.${id}`), F = await M.film(id), still = []; let fps = 0, each = 0; for (const k of [1, .8, .8]) { W = Math.round(W * k / 16) * 16; H = W * 9 / 16; const T = await tape(W, H, least, rate); F.at(0, 0); draw(v, W, H); const t0 = performance.now(); for (let i = 0; i < 8; i++) { F.at(i / 7, i); T.add(once(v, W, H)[0]); await T.calm(); } await plays(await T.end()); each = (performance.now() - t0) / 8000; fps = Math.min(most, Math.floor(end / each / secs)); if (fps >= least) break; }
      fps = Math.max(least, fps); const n = Math.round(fps * secs), T = await tape(W, H, fps, rate), t0 = performance.now(); console.info(`film ${id}: ${W} x ${H}, ${each.toFixed(2)} s for a picture, ${fps} a second`);
      for (let i = 0; i < n; i++) { const x = i / (n - 1); F.at(x, x * secs); const [c] = once(v, W, H); if (i % Math.round(n / 10) === 0 || i === n - 1) still.push(url(c, 'image/jpeg', .8)); T.add(c); await T.calm(); each = (performance.now() - t0) / (i + 1) / 1000; if (i > 10 && each * n > end * 1.5) throw Error(`too slow: ${each.toFixed(1)} s for a picture, ${n} pictures`); }
      const file = await T.end(); F.free(); M.hurt(); const src = await data(file), long = await plays(file).then((q) => q.long, (e) => `${e}`); return { src, W, H, fps, n, long, each: +each.toFixed(2), still };
    },
  };
}
// a film out of canvases. add(canvas), end() -> bytes of a WebM file
async function tape(W, H, fps, rate) {
  const o = { codec: 'vp09.00.40.08', width: W, height: H, bitrate: rate, framerate: fps, latencyMode: 'realtime' /* the other mode takes seconds for each picture on the computer that draws */ }, frames = []; if (!(await VideoEncoder.isConfigSupported(o)).supported) throw Error('no VP9 encoder'); let bad = null, n = 0;
  const E = new VideoEncoder({ output: (c) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); frames.push({ t: Math.round(c.timestamp / 1000), key: c.type === 'key', data }); }, error: (e) => { bad = e; } }); E.configure(o);
  return { async calm() { while (E.encodeQueueSize > 1) await new Promise((r) => setTimeout(r, 5)); await new Promise((r) => setTimeout(r)); }, add(c) { if (bad) throw bad; const f = new VideoFrame(c, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) }); E.encode(f, { keyFrame: n++ % (fps * 4) === 0 }); f.close(); }, async end() { await E.flush(); if (bad) throw bad; E.close(); return webm({ w: W, h: H, ms: Math.round(n * 1000 / fps), frames }); } };
}
const data = (file) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(new Blob([file], { type: 'video/webm' })); });
async function plays(file) {
  const src = await data(file), film = el('video', { muted: true, src });
  await new Promise((ok, no) => { setTimeout(() => no(Error('the film does not start in 20 s')), 2e4); film.onerror = () => no(Error(`the film does not play: ${film.error?.message}`)); film.onended = ok; film.ontimeupdate = () => { if (film.currentTime > .1) ok(); }; film.play().catch(no); }); const long = film.duration; film.pause(); return { src, long };
}
