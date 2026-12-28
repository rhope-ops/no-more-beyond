// Draws the stored pictures of the Guild station in a browser: only the tool tests/aa_guild_visual_e2e.py opens this file, on a page with the import map of duel.html
//   const B = await begin(); await B.shot('berth', { n: 0, W: 2560, H: 1440 })  -> { src, m, at, cuts }   pictures as data URLs. hurt: places of the ship in the yard, each broken alone. cuts: each ship alone, cut out of the picture by the difference that it makes
import { Show } from './show.js'; import { ship } from './game-models.js'; import { make } from './guild-scenes.js'; import { makeHold } from './hold-scene.js'; import { makeDeck } from './deck-scene.js'; import { FULL } from './hold-plan.js'; import { seen, steps } from './guild-ways.js'; import { webm } from './webm.js'; import { BAYS, PADS } from './guild-data.js';
const el = (tag, o = {}, ...kids) => { const { attr, ...q } = o, e = Object.assign(document.createElement(tag), q); e.append(...kids.filter((k) => k != null)); return e; };
const face = document.body.appendChild(el('main', { id: 'face' }));
class Bake extends Show { constructor() { super({ root: face, el, rate: () => null, note: () => null, ship, calm: true, state: {}, keep: () => 0 }); Object.assign(this, { on: true, play: true, group: 'one', wide: true, e: { id: 'one' }, face }); } build() {} fail(k, x) { throw x; } }
const url = (c, type, q) => c.toDataURL(type, q);

// const H = await beginLayers('hold' or 'deck');  H.layers({ light, W, H, bare }) -> { src, m, at, layers: [{ src, box }] }   the hold of hold-scene.js, the deck of deck-scene.js. bare: one picture with all goods in it, to choose the light
const tools = (S) => {
  const R = S.gl(), draw = (v, W, H) => { R.shadowMap.autoUpdate = true; S.draw(v, W, H, 1); S.draw(v, W, H, 1); const c = el('canvas', { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(R.domElement, 0, 0, W, H); return [c, x]; };
  // what one thing adds to the empty picture. a: how much of a point belongs to it. Its soft edge and its light on the pier come along. mask: [x, y, r] px, nothing outside of it, with a soft edge
  const piece = (base, withIt, W, H, mask) => {
    const A = base.getImageData(0, 0, W, H).data, D = withIt.getImageData(0, 0, W, H), B = D.data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0, p = 0; i < B.length; i += 4, p++) { const x = p % W, y = (p - x) / W, far = mask ? Math.max(0, Math.min(1, (1 - Math.hypot(x - mask[0], y - mask[1]) / mask[2]) * 2.5)) : 1, d = Math.max(Math.abs(B[i] - A[i]), Math.abs(B[i + 1] - A[i + 1]), Math.abs(B[i + 2] - A[i + 2])), a = d < 4 || !far ? 0 : Math.min(1, (d - 3) / 22); if (!a) { B[i + 3] = 0; continue; } for (let j = 0; j < 3; j++) B[i + j] = Math.max(0, Math.min(255, (B[i + j] - A[i + j] * (1 - a)) / a)); B[i + 3] = a * far * 255; if (d > 10) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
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
      if (hurt.length) { if (own) M.show(['own']); const [, w] = own ? draw(v, W, H) : [0, x]; for (const id of hurt) { const n = M.hurt([id]), [, y] = draw(v, W, H), [a, b, c, r] = M.hole(id), z = seen(m.elements, [a, b, c]), o = cut(w, y, W, H, [z[0] * W, z[1] * H, r * Math.hypot(m.elements[1], m.elements[5], m.elements[9]) * H / 2 / z[2]]); if (o) { o.far = own ? 0 : 1; o.n = n; o.still = true; out[own ? `own.${id}` : id] = o; } } M.hurt(); }
      for (const id of cuts) { M.show([...ids, id]); const [, y] = draw(v, W, H), o = cut(x, y, W, H); if (o) { const p = at[`${id}.mid`]; o.far = Math.round(Math.hypot(...cam.position.toArray().map((a, i) => a - p[i]))); out[id] = o; } }
      return { src: url(c, 'image/jpeg', q), m: m.elements.map((e) => +e.toPrecision(8)), at: Object.fromEntries(Object.entries(at).map(([k, p]) => [k, p.map((e) => +e.toFixed(2))])), cuts: out };
    },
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
    async film(id, { W, H, least, most, secs, rate, end }) {
      const v = M.view(`film.${id}`), F = await M.film(id), still = []; F.at(.5, 6); const [first] = draw(v, W, H), test = await tape(W, H, least, rate); for (let i = 0; i < 3; i++) test.add(first); await plays(await test.end()); // the way to the file works, before minutes of drawing
      let t0 = performance.now(), each = 0; for (let i = 0; i < 6; i++) { F.at(i / 5, i); once(v, W, H); } each = (performance.now() - t0) / 6000; const fps = Math.max(least, Math.min(most, Math.floor(end / each / secs))), n = Math.round(fps * secs), T = await tape(W, H, fps, rate); t0 = performance.now(); // as many steps a second as the time allows
      for (let i = 0; i < n; i++) { const x = i / (n - 1); F.at(x, x * secs); const [c] = once(v, W, H); if (i % Math.round(n / 10) === 0 || i === n - 1) still.push(url(c, 'image/jpeg', .8)); T.add(c); await new Promise((r) => setTimeout(r)); each = (performance.now() - t0) / (i + 1) / 1000; if (i > 10 && each * n > end * 1.2) throw Error(`too slow: ${each.toFixed(1)} s for a picture, ${n} pictures`); }
      const file = await T.end(); F.free(); M.hurt(); const src = await data(file), long = await plays(file).then((q) => q.long, (e) => `${e}`); return { src, W, H, fps, n, long, each: +each.toFixed(2), still };
    },
  };
}
// a film out of canvases. add(canvas), end() -> bytes of a WebM file
async function tape(W, H, fps, rate) {
  const o = { codec: 'vp09.00.40.08', width: W, height: H, bitrate: rate, framerate: fps, latencyMode: 'quality' }, frames = []; if (!(await VideoEncoder.isConfigSupported(o)).supported) throw Error('no VP9 encoder'); let bad = null, n = 0;
  const E = new VideoEncoder({ output: (c) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); frames.push({ t: Math.round(c.timestamp / 1000), key: c.type === 'key', data }); }, error: (e) => { bad = e; } }); E.configure(o);
  return { add(c) { if (bad) throw bad; const f = new VideoFrame(c, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) }); E.encode(f, { keyFrame: n++ % (fps * 4) === 0 }); f.close(); }, async end() { await E.flush(); if (bad) throw bad; E.close(); return webm({ w: W, h: H, ms: Math.round(n * 1000 / fps), frames }); } };
}
const data = (file) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(new Blob([file], { type: 'video/webm' })); });
async function plays(file) {
  const src = await data(file), film = el('video', { muted: true, src });
  await new Promise((ok, no) => { setTimeout(() => no(Error('the film does not start in 20 s')), 2e4); film.onerror = () => no(Error(`the film does not play: ${film.error?.message}`)); film.onended = ok; film.ontimeupdate = () => { if (film.currentTime > .1) ok(); }; film.play().catch(no); }); const long = film.duration; film.pause(); return { src, long };
}
