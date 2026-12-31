// How smoothly a battle ran: the time of the load, and the time between two pictures on the way, in a fight and on the map. Numbers only, nothing about the computer or the player.
//   const r = new Run({ battle, load })   r.picture(now, { kind: 'way' | 'fight' | 'map', second, step })   r.rest(): the page was out of sight   r.data({ … }) → what is kept   keeps(data): into the store of the page, one after the other
const WIDE = .5, MOST = 800, KINDS = ['way', 'fight', 'map'], round = (x) => Math.round(x * 10) / 10; // ms for one box; boxes, the last one holds all that is slower
export class Run {
  constructor({ battle = '', load = null } = {}) { this.battle = battle; this.load = load; this.id = `run-${Date.now()}`; this.when = new Date().toISOString(); this.was = null; this.box = Object.fromEntries(KINDS.map((k) => [k, new Uint32Array(MOST + 1)])); this.worst = []; this.steps = []; this.step = null; this.changes = 0; }
  rest() { this.was = null; }
  picture(now, { kind, second = 0, step = 0 }) {
    if (this.step != null && step !== this.step) this.changes++; this.step = step; this.steps[step] = (this.steps[step] || 0) + 1; const ms = this.was == null ? 0 : now - this.was; this.was = now; if (!(ms > 0)) return; this.box[kind][Math.min(MOST, Math.floor(ms / WIDE))]++;
    if (this.worst.length < 8 || ms > this.worst.at(-1)[1]) { this.worst.push([round(second), round(ms), kind, step]); this.worst.sort((a, b) => b[1] - a[1]); this.worst.length = Math.min(8, this.worst.length); }
  }
  // the time under which this share of the pictures came
  share(l, k) { const n = l.reduce((a, b) => a + b, 0); if (!n) return null; let c = 0; for (let i = 0; i <= MOST; i++) { c += l[i]; if (c >= n * k) return round((i + 1) * WIDE); } return MOST * WIDE; }
  sums(l) { const n = l.reduce((a, b) => a + b, 0); return n ? { pictures: n, middle: this.share(l, .5), p95: this.share(l, .95), p99: this.share(l, .99), over33: l.slice(Math.ceil(33 / WIDE)).reduce((a, b) => a + b, 0) } : null; }
  data(more = {}) { const all = new Uint32Array(MOST + 1); for (const k of KINDS) this.box[k].forEach((x, i) => { all[i] += x; }); return { v: 1, when: this.when, battle: this.battle, load: this.load, all: this.sums(all), ...Object.fromEntries(KINDS.map((k) => [k, this.sums(this.box[k])])), worst: this.worst, steps: Array.from(this.steps, (x) => x || 0), changes: this.changes, ...more }; }
}
let store = null, busy = false, next = null;
export async function keeps(id, data) { next = [id, data]; if (busy) return; busy = true; try { store ??= Promise.resolve(globalThis.claude?.use?.('db')).catch(() => null); const s = await store; while (s && next) { const [k, d] = next; next = null; await s.doc(`runs/${k}`).set(JSON.parse(JSON.stringify(d))); } } catch { /* not kept */ } finally { busy = false; } }
