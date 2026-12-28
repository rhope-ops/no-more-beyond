// Draws the stored pictures of the Guild station in a browser: only the tool tests/aa_guild_visual_e2e.py opens this file, on a page with the import map of duel.html
//   const B = await begin(); await B.shot('berth', { n: 0, W: 2560, H: 1440 })  -> { src, m, at, cuts }   pictures as data URLs. hurt: places of the ship in the yard, each broken alone. cuts: each ship alone, cut out of the picture by the difference that it makes
import { Show } from './show.js'; import { ship } from './game-models.js'; import { make } from './guild-scenes.js'; import { makeHold } from './hold-scene.js'; import { makeDeck } from './deck-scene.js'; import { FULL } from './hold-plan.js'; import { BAYS, PADS } from './guild-data.js';
const el = (tag, o = {}, ...kids) => { const { attr, ...q } = o, e = Object.assign(document.createElement(tag), q); e.append(...kids.filter((k) => k != null)); return e; };
const face = document.body.appendChild(el('main', { id: 'face' }));
class Bake extends Show { constructor() { super({ root: face, el, rate: () => null, note: () => null, ship, calm: true, state: {}, keep: () => 0 }); Object.assign(this, { on: true, play: true, group: 'one', wide: true, e: { id: 'one' }, face }); } build() {} fail(k, x) { throw x; } }
const url = (c, type, q) => c.toDataURL(type, q);

// const H = await beginLayers('hold' or 'deck');  H.layers({ light, W, H, bare }) -> { src, m, at, layers: [{ src, box }] }   the hold of hold-scene.js, the deck of deck-scene.js. bare: one picture with all goods in it, to choose the light
const tools = (S) => {
  const R = S.gl(), draw = (v, W, H) => { R.shadowMap.autoUpdate = true; S.draw(v, W, H, 1); S.draw(v, W, H, 1); const c = el('canvas', { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(R.domElement, 0, 0, W, H); return [c, x]; };
  // what one ship adds to the empty picture. a: how much of a point belongs to it. Its soft edge and its light on the pier come along
  const cut = (base, withIt, W, H) => {
    const A = base.getImageData(0, 0, W, H).data, D = withIt.getImageData(0, 0, W, H), B = D.data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0, p = 0; i < B.length; i += 4, p++) { const d = Math.max(Math.abs(B[i] - A[i]), Math.abs(B[i + 1] - A[i + 1]), Math.abs(B[i + 2] - A[i + 2])), a = d < 4 ? 0 : Math.min(1, (d - 3) / 22); if (!a) { B[i + 3] = 0; continue; } for (let j = 0; j < 3; j++) B[i + j] = Math.max(0, Math.min(255, (B[i + j] - A[i + j] * (1 - a)) / a)); B[i + 3] = a * 255; const x = p % W, y = (p - x) / W; if (d > 10) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    if (x1 <= x0) return null; x0 = Math.max(0, x0 - 8); y0 = Math.max(0, y0 - 8); x1 = Math.min(W, x1 + 9); y1 = Math.min(H, y1 + 9); const c = el('canvas', { width: x1 - x0, height: y1 - y0 }); c.getContext('2d').putImageData(D, -x0, -y0); return { src: url(c, 'image/webp', .88), box: [x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H].map((n) => +n.toFixed(5)) };
  };
  return { R, draw, cut };
};
export async function begin() {
  const S = new Bake(), M = await make(S.ctx(false, [])), { R, draw, cut } = tools(S);
  return {
    parts: M.parts, ids: M.ids, info: () => ({ calls: R.info.render.calls, triangles: R.info.render.triangles }),
    // ids: the ships that are part of the picture itself. cuts: those that come and go on it
    async shot(name, { n = 0, W, H, ids = [], cuts = [], hurt = [], q = .84 }) {
      const v = M.view(name, n); M.show(ids); const [c, x] = draw(v, W, H), cam = v.cam, m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), at = M.at(name), out = {};
      for (const id of hurt) { const n = M.hurt(id), [, y] = draw(v, W, H), o = cut(x, y, W, H); if (o) { o.far = 1; o.n = n; o.still = true; out[id] = o; } } if (hurt.length) M.hurt(null);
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
