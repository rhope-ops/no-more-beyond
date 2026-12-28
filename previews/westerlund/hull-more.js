// One more section in a ship, out of the same model: the prototype and the production version of a hull (hull-data.js, special). Only the shipyard draws them; no fight knows them
// more(k, { at, by }): k is a ship right after its builder ran, before assemble(). The hull is cut at x = at (units of the model); all that stands in front of the cut goes "by" forward, and what goes through the cut gets that much longer. So no plate is bent and nothing is drawn by hand. The cut must lie where no gun, tank or door stands: the caller chooses it
export function more(k, { at, by }) {
  const go = (x) => (x > at ? x + by : x), num = (a, step = 3) => { if (a) for (let i = 0; i < a.length; i += step) a[i] = go(a[i]); }, vec = (v) => { if (v?.isVector3) v.x = go(v.x); else if (Array.isArray(v) || ArrayBuffer.isView(v)) v[0] = go(v[0]); }, box = (m) => { if (m?.isMatrix4) m.elements[12] = go(m.elements[12]); else if (m) m[12] = go(m[12]); };
  const once = new Set(), each = (v) => { if (v && !once.has(v)) { once.add(v); vec(v); } }; // a point that two things share moves once
  for (const p of k.all) { num(p.pos); each(p.at); for (const e of p.engines) each(e.p); }
  for (const q of k.lids || []) { num(q.pos); each(q.at); }
  for (const q of k.mods) each(q.p); for (const q of k.mouths || []) each(q.p); for (const n in k.marks) each(k.marks[n]);
  for (const b of k.bays || []) box(b.m); for (const b of k.info.berths || []) box(b.m);
  for (const h of k.info.holds || []) each(h.p); for (const u of k.info.units || []) each(u.p);
  return k;
}
