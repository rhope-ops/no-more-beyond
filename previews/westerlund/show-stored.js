// A film that has a finished picture. For places and ships whose first moment is too heavy for a weak computer.
// The finished picture of a view (stills/<id>.jpg, for example ring/c1), made by the same shader with all its samples. It is a part wider than the view, so it can turn a little.
// Without a graphics card it is the view: a plain picture, and nothing stops the page. With one it stands in front until the live picture is ready with all its samples.
const W = 1920, H = 1080, K = 1.25, clamp = (x, m) => Math.max(-m, Math.min(m, x)), photos = new Map(), free = () => photos.clear();
export const photo = (id) => { let p = photos.get(id); if (p) return p; p = (async () => {
  const img = new Image(W * K, H * K); img.src = `stills/${id}.jpg`; img.alt = ''; img.draggable = false; try { await img.decode(); } catch { photos.delete(id); return null; }
  const el = document.createElement('div'), at = { x: 0, y: 0, z: 1 }; el.style.cssText = `width:${W}px;height:${H}px;overflow:hidden;pointer-events:none;transition:opacity .8s`; img.style.cssText = 'position:absolute;left:0;top:0;transform-origin:50% 50%;will-change:transform'; el.append(img);
  const put = () => { const k = at.z, mx = (W * K * k - W) / 2, my = (H * K * k - H) / 2; at.x = clamp(at.x, mx); at.y = clamp(at.y, my); img.style.transform = `translate(${W * (1 - K) / 2 + at.x}px,${H * (1 - K) / 2 + at.y}px) scale(${k})`; };
  put(); return { el, home: () => { Object.assign(at, { x: 0, y: 0, z: 1 }); el.style.opacity = 1; put(); }, drag: (x, y) => { at.x += x * W; at.y += y * H; put(); }, zoom: (k) => { at.z = Math.max(1 / K, Math.min(2, at.z / k)); put(); } }; })(); photos.set(id, p); return p; };

export const view = (id, make) => async (ctx) => {
  if (ctx.small) return make(ctx);
  const ph = await photo(id); ph?.home();
  if (ph && ctx.noCard) return { el: ph.el, loop: 0, still: 0, rest: true, step: () => {}, drag: ph.drag, zoom: ph.zoom };
  const v = await make(ctx); if (!ph) return v;
  // the live picture must be at least as good as the stored one. On a lower setting the stored one stays, and the 3D work ends
  const { step, drag, zoom } = v, gone = () => { ph.el.style.opacity = 0; }; let kept = false;
  return Object.assign(v, { el: ph.el, step: (t, dt) => { if (kept) { v.scene = null; return; } step(t, dt); if (!v.field) { if (ctx.R.domElement.isConnected) gone(); /* not while the show room still prepares the film */ } else if (v.field.info.tier !== 'full') { kept = v.rest = true; v.field = null; ph.el.style.opacity = 1; } else if (v.field.done) gone(); }, drag: (x, y) => { if (kept) return ph.drag(x, y); gone(); drag(x, y); }, zoom: (k) => { if (kept) return ph.zoom(k); gone(); zoom(k); } });
};

// free: an element gives it to the show room, which calls it when it closes
export { free };
export const first = async (id) => { const p = await photo(id); p?.home(); return p?.el; };
