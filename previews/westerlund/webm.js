// Puts encoded pictures (VideoEncoder of the browser, VP9) into a WebM file that a <video> plays. Pure: bytes in, bytes out
//   webm({ w, h, ms, codec: 'V_VP9', frames: [{ t, key, data }] }) -> Uint8Array   t: ms from the start, whole numbers, ms: length of the film. The first picture is a key picture
const size = (n) => { let k = 1; while (n >= 2 ** (7 * k) - 1) k++; const b = []; for (let i = k - 1; i >= 0; i--) b.push(Math.floor(n / 256 ** i) % 256); b[0] |= 1 << (8 - k); return b; }, uint = (n) => { const b = []; do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n); return b; }, text = (s) => [...s].map((c) => c.charCodeAt(0)), float = (x) => [...new Uint8Array(new Float64Array([x]).buffer)].reverse();
const join = (l) => { const n = l.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n); let i = 0; for (const b of l) { o.set(b, i); i += b.length; } return o; }, box = (id, ...parts) => { const b = join(parts); return join([id, size(b.length), b]); };
const ID = { head: [0x1a, 0x45, 0xdf, 0xa3], segment: [0x18, 0x53, 0x80, 0x67], info: [0x15, 0x49, 0xa9, 0x66], tracks: [0x16, 0x54, 0xae, 0x6b], cluster: [0x1f, 0x43, 0xb6, 0x75], cues: [0x1c, 0x53, 0xbb, 0x6b] };
export function webm({ w, h, ms, codec = 'V_VP9', frames }) {
  const head = box(ID.head, box([0x42, 0x86], [1]), box([0x42, 0xf7], [1]), box([0x42, 0xf2], [4]), box([0x42, 0xf3], [8]), box([0x42, 0x82], text('webm')), box([0x42, 0x87], [4]), box([0x42, 0x85], [2]));
  const info = box(ID.info, box([0x2a, 0xd7, 0xb1], uint(1e6)), box([0x44, 0x89], float(ms)), box([0x4d, 0x80], text('nmb')), box([0x57, 0x41], text('nmb')));
  const tracks = box(ID.tracks, box([0xae], box([0xd7], [1]), box([0x73, 0xc5], [1]), box([0x83], [1]), box([0x9c], [0]), box([0x86], text(codec)), box([0xe0], box([0xb0], uint(w)), box([0xba], uint(h)))));
  const groups = []; for (const f of frames) { if (f.key || !groups.length) groups.push([]); groups.at(-1).push(f); }
  const clusters = groups.map((g) => box(ID.cluster, box([0xe7], uint(g[0].t)), ...g.map((f) => { const d = f.t - g[0].t; return box([0xa3], [0x81, (d >> 8) & 255, d & 255, f.key ? 0x80 : 0], f.data); })));
  let at = info.length + tracks.length; const cue = groups.map((g, i) => { const p = at; at += clusters[i].length; return box([0xbb], box([0xb3], uint(g[0].t)), box([0xb7], box([0xf7], [1]), box([0xf1], uint(p)))); });
  return join([head, box(ID.segment, info, tracks, ...clusters, box(ID.cues, ...cue))]);
}
