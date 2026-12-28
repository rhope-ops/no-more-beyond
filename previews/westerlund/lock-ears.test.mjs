// node --test previews/westerlund/lock-ears.test.mjs   (the shipped sound module with a stand-in for the browser's sound; no sound is judged here)
import test from 'node:test'; import assert from 'node:assert/strict';
let now = 0; const live = [], box = new Map(), asked = [], P = (v = 1) => ({ value: v, set: [], setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(x, t) { this.set.push([x, t]); }, cancelScheduledValues() {} }), node = (x = {}) => ({ connect: (q) => q, disconnect() {}, ...x }); let gone = new Set();
globalThis.innerWidth = 1440; globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
globalThis.AudioContext = class { state = 'running'; destination = node(); get currentTime() { return now; } createGain() { return node({ gain: P() }); } createBiquadFilter() { return node({ frequency: P(), Q: P() }); } createStereoPanner() { return node({ pan: P(0) }); } createBufferSource() { const s = node({ playbackRate: P(), start(t) { s.t = t; s.until = s.loop ? 1e9 : t + 2; live.push(s); }, stop(t) { s.until = t; } }); return s; } async decodeAudioData(b) { return b; } };
globalThis.fetch = async (u) => { asked.push(u); return gone.has(u) ? { ok: false, status: 404 } : { ok: true, json: async () => ({}), arrayBuffer: async () => ({ duration: 2, file: u }) }; };
const { CAST, SOUNDS, TUNES, Ears, from, needs, slowed } = await import('./lock-ears.js'); const rest = () => new Promise((r) => { setTimeout(r, 15); });
const fight = (o = {}) => ({ big: 1, t: 0, rate: 1, me: { len: 602 }, how: { chain: true, paint: 'aim' }, s: [{}, { k: 1, kind: 'escort' }, { k: 2, kind: 'cruiser' }], foes: [{ kind: 'escort' }, { kind: 'cruiser' }], frozen: false, at: (k) => [0, 0, k * 1300], ...o });
const run = (e, S, secs) => { for (let i = 0; i < secs * 60; i++) { now += 1 / 60; S.f.t += S.f.rate / 60; for (const s of [...live]) if (s.until <= now) { live.splice(live.indexOf(s), 1); s.onended?.(); } e.step(S); } };
async function ready(o) { live.length = 0; asked.length = 0; const e = new Ears(), S = { f: fight(o), lesson: null, over: false, paused: false }, l = []; e.heard = (v) => l.push(v); e.wake(); e.step(S); await rest(); await rest(); return { e, S, l }; }

test('every name in the table is a sound', () => { for (const g of Object.values(CAST)) for (const n of Object.values(g)) assert.ok(SOUNDS[n], n); assert.ok(TUNES.battle.length > 1); });
test('a fight loads its own sounds and no others; a capital ship brings the siege gun', async () => {
  const own = needs(fight()), big = needs(fight({ big: 1.75 })); assert.ok(own.includes('lance') && !own.includes('siege-exu') && !own.includes('great-exu')); assert.ok(big.includes('siege-exu') && !big.includes('lance')); assert.ok(!needs(fight({ foes: [{ kind: 'escort' }] })).includes('heavy-cng'));
  const { e } = await ready(); assert.ok(e.bufs.has('slug-exu-4')); assert.ok(!asked.some((u) => /siege|great/.test(u)));
});
test('before the first press, and without a file, nothing breaks', async () => {
  const e = new Ears(); e.hear({ kind: 'shot', k: 0, what: 'slug' }); e.step({ f: fight() }); e.tick(true); e.burn(true); e.burn(false); gone = new Set(['sounds/lance-1.mp3', 'sounds/lance-2.mp3', 'sounds/lance-3.mp3', 'sounds/sounds.json']); const { e: b, l } = await ready(); b.hear({ kind: 'shot', k: 0, gun: 'lance', what: 'slug', go: 0, t: 0 }); b.hear({ kind: 'shot', k: 0, gun: 'port', what: 'slug', go: 0, t: 0 }); assert.deepEqual(l.map((v) => v.name), ['slug-exu']); gone = new Set();
});
test('a burst lasts as long as the picture, also in slow time, and leaves its echo', async () => {
  const { e, S, l } = await ready(); S.f.rate = .5; e.hear({ kind: 'shot', k: 0, gun: 'light', what: 'light', go: 0, t: 0 }); const t0 = now; let end = 0; e.gone = (v, t) => { end = t; }; run(e, S, 2.4); assert.ok(end - t0 > 1.3 && end - t0 < 1.9, `${end - t0}`); assert.deepEqual(l.map((v) => v.name), ['gun-exu', 'roll-exu']);
});
test('far is quieter, duller and later; slow is lower and quieter', async () => {
  const [a, b] = [from(1300), from(5200)]; assert.ok(b.db < a.db && b.cut < a.cut && b.wait > a.wait); assert.deepEqual(slowed(1), { pitch: 1, db: -0, cut: 20000 }); const [h, s] = [slowed(.42), slowed(.1)]; assert.ok(s.pitch < h.pitch && h.pitch > .85 && s.db < h.db);
  const { e, S, l } = await ready(); e.hear({ kind: 'hit', k: 1, what: 'slug', bite: 9, held: 0 }); e.hear({ kind: 'hit', k: 2, what: 'slug', bite: 9, held: 0 }); assert.ok(l[1].cut < l[0].cut && l[1].wait > l[0].wait); S.f.rate = .1; run(e, S, .3); S.f.rate = 1; run(e, S, .3); assert.ok(l.some((v) => v.name === 'snap'));
});
test('each lock of a chain is higher and shorter than the last', async () => { const { e, S, l } = await ready(); S.f.frozen = true; for (let n = 1; n < 9; n++) { e.hear({ kind: 'strike', k: 1, hits: n }); now += .4; } const k = l.filter((v) => v.name === 'lock'); assert.equal(k.length, 8); for (let i = 1; i < 8; i++) { assert.ok(k[i].rate > k[i - 1].rate); assert.ok(k[i].only < k[i - 1].only); } });
test('never the same take twice, never too many voices, and a death is not cut off', async () => {
  const { e, l } = await ready(); e.hear({ kind: 'beaten', k: 1 }); for (let i = 0; i < 200; i++) { e.hear({ kind: 'shot', k: 0, gun: 'port', what: 'slug', go: 0, t: 0 }); e.hear({ kind: 'hit', k: 1 + i % 2, what: i % 3 ? 'slug' : 'light', bite: 9, held: i % 4 ? 0 : 9 }); e.hear({ kind: 'struck', by: 1, bite: 9, held: 0 }); assert.ok(e.voices.length <= 26); }
  assert.ok(e.voices.some((v) => v.name === 'death')); const s = l.filter((v) => v.name === 'slug-exu').map((v) => v.file); for (let i = 1; i < s.length; i++) assert.notEqual(s[i], s[i - 1]);
});
test('a new piece for each fight; the lesson and the end have the calm one', async () => {
  const { e, S } = await ready(), l = []; e.sung = (x) => l.push(x); for (let i = 0; i < 5; i++) { S.lesson = {}; S.f = fight(); e.step(S); await rest(); S.lesson = null; S.f = fight(); e.step(S); await rest(); S.over = true; e.step(S); await rest(); S.over = false; } const b = l.filter((x) => x.mood === 'battle').map((x) => x.id); assert.equal(b.length, 5); assert.equal(new Set(b).size, 5); assert.ok(l.filter((x) => x.mood === 'flight').every((x) => x.id === 'through-the-dust'));
});
test('nothing hangs: a pause ends the burst and the held beam, the charge goes on from its place, the music comes back', async () => {
  const { e, S, l } = await ready(); let song = []; e.made = (t, to, until, low) => song.push([to, low]); S.brush = {}; e.burn(true); e.hear({ kind: 'shot', k: 0, gun: 'light', what: 'light', go: 0, t: 0 }); S.f.foes[0].k = 1; S.f.s[1] = S.f.foes[0]; S.f.foes[0].flare = { from: 0, hit: .85 }; run(e, S, .3); assert.equal(l.filter((v) => v.name === 'flare').length, 1); S.paused = true; S.f.rate = .01; run(e, S, .5); assert.ok(!e.b && !e.held && !e.voices.some((v) => v.name === 'flare')); assert.equal(song.at(-1)[1], -8);
  S.paused = false; S.f.rate = 1; run(e, S, .1); const k = l.filter((v) => v.name === 'flare'); assert.equal(k.length, 2); assert.ok(k[1].skip > .25 && k[1].skip < .45, `${k[1].skip}`); assert.equal(song.at(-1)[1], 0);
  e.hear({ kind: 'shot', k: 0, gun: 'lance', what: 'slug' }); S.f.painting = { chain: {} }; S.f.frozen = true; run(e, S, 2); assert.equal(song.at(-1)[1], -9); S.paused = true; S.f.painting = null; run(e, S, .1); S.f = null; e.step(S); assert.equal(song.at(-1)[1], 0);
});
test('off stays off, and the volume is kept', () => { const e = new Ears(); assert.equal(e.flip(), false); assert.equal(new Ears().on, false); assert.equal(e.flip(), true); e.loud(.3); assert.equal(new Ears().level, .3); });
test('the wall: nothing over .89, and a quiet sound passes unchanged', async () => {
  let W; globalThis.sampleRate = 48000; globalThis.AudioWorkletProcessor = class {}; globalThis.registerProcessor = (n, c) => { W = c; }; await import('./lock-ears-wall.js'); const go = (v) => { const w = new W(), out = []; for (let i = 0; i < 200; i++) { const x = Float32Array.from({ length: 128 }, (_, k) => v * (i === 90 && k > 60 ? 3 : 1) * Math.sin((i * 128 + k) / 9)), o = [new Float32Array(128), new Float32Array(128)]; w.process([[x, x]], [o]); out.push(...o[0]); } return out; }; assert.ok(Math.max(...go(1.4).map(Math.abs)) <= .8901); const q = go(.2); assert.ok(Math.abs(q[5000] - .2 * Math.sin((5000 - 191) / 9)) < 1e-4);
});
