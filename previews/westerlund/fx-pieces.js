// Which pieces of torn metal are drawn, and how fine (Scrap in fx-core.js). A piece lives 40 s and its way has up to some legs, each one an instance that shows from its own time on. Before, all of them went through the card in every picture, also those that are over, and a piece of two points had 400 triangles.
// Here each piece that shows now stands in one of three lists: near, small, tiny. A list has no gaps, and only the places that changed go to the card.
//   const L = new Lists(max, 3)   L.put(i, k, fresh): piece i belongs into list k (-1: nowhere); fresh: its numbers are new   L.ids[k], L.n[k]   L.news[k]: places that must be written   L.take(k) → the same, and forgets them
// Pure, no three.js: it runs in a test (fleet.test.mjs)
export class Lists {
  constructor(max, kinds) { this.max = max; this.at = new Int8Array(max).fill(-1); this.slot = new Int32Array(max); this.ids = Array.from({ length: kinds }, () => new Int32Array(max)); this.n = new Array(kinds).fill(0); this.news = this.ids.map(() => new Set()); }
  put(i, k, fresh = false) {
    const was = this.at[i]; if (was === k) { if (fresh && k >= 0) this.news[k].add(this.slot[i]); return; }
    if (was >= 0) { const s = this.slot[i], ids = this.ids[was], last = --this.n[was]; this.news[was].delete(last); if (s !== last) { const j = ids[last]; ids[s] = j; this.slot[j] = s; this.news[was].add(s); } else this.news[was].delete(s); }
    this.at[i] = k; if (k >= 0) { const s = this.slot[i] = this.n[k]++; this.ids[k][s] = i; this.news[k].add(s); } }
  take(k) { const l = [...this.news[k]].sort((a, b) => a - b); this.news[k].clear(); return l; }
  clear() { this.at.fill(-1); this.n.fill(0); for (const s of this.news) s.clear(); }
}
// does leg i show at time w? EARLY seconds before is said too: the shader hides it to the exact time, and a battle looks at each piece only in every fourth picture
export const EARLY = .3; export const shows = (from, end, life, before, w) => { const age = w - from; return age > -EARLY && age <= end && age + before <= life; };
// px: how wide a piece is in the picture. was: its list of now, so that it does not go to and fro
export const SIZES = [26, 7]; export const fineness = (px, was) => (px > SIZES[0] * (was === 0 ? .85 : 1) ? 0 : px > SIZES[1] * (was === 1 ? .85 : 1) ? 1 : 2);
