// The Music and Sounds tabs of the shipyard: every new sound is there, the old marks keep their keys, and an old sound plays as its new one.
//   node --test sound-yard.test.mjs            with small lists made here
//   YARD=<folder with audio/, and MARKS=<file: one mark in each line, { "id": … }>> node --test sound-yard.test.mjs      with the real files too
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { CUES } from './data.js';
import { NOW, TAKES } from './sound-now.js';
import { NEW, musicShelves, newTable } from './sound-yard.js';
import { soundTable } from './sound-tab.js';

const fake = (sound, world, version, group = 'weapons', file = `${sound}.${world}.${version}.mp3`) => ({ sound, title: `${sound.slice(6)}, heavy`, world, version, file, idea: 'x', group });
const HEAVY = ['rail', 'spine', 'jump'].flatMap((n) => [fake(`heavy-${n}`, 'B', 1), fake(`heavy-${n}`, 'A', 1)]).concat(fake('railgun-fire', 'B', 1));
const FRESH = NEW.flatMap(([, , rows]) => rows.flatMap(([, , , ...b]) => b.map(([, s]) => s))).flatMap((s) => [1, 2].map((i) => ({ ...fake(`new-${s}`, 'B', i, 'new'), file: `new/${s}-${i}.mp3` })));

test('each row of the new sounds has a key of its own', () => { const k = newTable(FRESH).flatMap((q) => q.rows.map((r) => r.key)); assert.equal(new Set(k).size, k.length); assert.ok(k.every((x) => /^sfx-new-[a-z-]+$/.test(x))); assert.equal(k.length, NEW.reduce((a, q) => a + q[2].length, 0)); });
test('a button plays all versions of its sound; one without files does not show', () => { assert.deepEqual(newTable(FRESH)[0].rows[0].now[0], ['Small', ['new/rail-std-S-1.mp3', 'new/rail-std-S-2.mp3']]); assert.deepEqual(newTable([]), []); });
test('a replaced sound goes to the archive and keeps its key; the others stay', () => {
  const T = soundTable([...HEAVY, ...FRESH], false, NOW), arch = T.at(-1), before = soundTable(HEAVY, false, {}).flatMap((q) => q.rows.map((r) => r.key)).sort();
  assert.equal(arch.head, 'Archive: replaced sounds'); assert.deepEqual(arch.rows.map((r) => r.key), ['sfx-heavy-rail-B1', 'sfx-heavy-spine-B1']); assert.deepEqual(T.flatMap((q) => q.rows.map((r) => r.key)).filter((k) => !k.startsWith('sfx-new-')).sort(), before);
});
test('every track stands on one shelf', () => { const M = [{ cue: 'song-a', title: 'A', shelf: 'any', said: 'kept' }, { cue: 'song-b', title: 'B', shelf: 'archive', said: 'second' }], l = musicShelves(M, CUES).flatMap((q) => q.cues.map((c) => c[0])); assert.deepEqual([...l].sort(), [...CUES.map((c) => c[0]), 'song-a', 'song-b'].sort()); });
test('the player takes the new file, as loud and as late as the list says, and the old one when it is missing', async () => {
  globalThis.document = { hidden: false, addEventListener() {} }; globalThis.addEventListener = () => {}; const asked = [], R = 1000;
  const rows = [{ file: 'heavy-rail.B.1.mp3', pack: 'p', at: [0, 1] }, { file: 'heavy-spine.B.1.mp3', pack: 'p', at: [1, 1] }, { file: `${NOW['heavy-rail.B.1'][0]}.mp3`, pack: 'p', at: [2, 1] }];
  globalThis.fetch = async (u) => ({ ok: true, json: async () => rows, arrayBuffer: async () => new Uint8Array([10, 20, 30]).buffer });
  const { Sound, renew, fit } = await import('./show-sound.js'); renew(NOW, TAKES); const buf = (n, v) => { const d = Float32Array.from({ length: n }, () => v); return { length: n, numberOfChannels: 1, sampleRate: R, duration: n / R, getChannelData: () => d }; };
  const s = new Sound({}); s.ctx = { createBuffer: (c, n) => buf(n, 0), decodeAudioData: async (d) => { const v = new Uint8Array(d)[0]; asked.push(v); return buf(1000, v / 100); } };
  s.get('heavy-rail.B.1'); s.get('heavy-spine.B.1'); await new Promise((r) => { setTimeout(r, 30); }); assert.deepEqual(asked.sort(), [20, 30]); const [, loud, cutAt] = NOW['heavy-rail.B.1'], b = s.files.get('heavy-rail.B.1').b; assert.equal(b.length, 1000 - Math.round(cutAt * R)); assert.ok(Math.abs(b.getChannelData(0)[500] - .3 * loud) < 1e-6); assert.ok(Math.abs(s.files.get('heavy-spine.B.1').b.getChannelData(0)[500] - .2) < 1e-6);
  const w = fit(s.ctx, buf(1000, 1), ['', 1, -.5]); assert.equal(w.length, 1500); assert.equal(w.getChannelData(0)[499], 0); assert.equal(w.getChannelData(0)[500], 1);
});

const Y = process.env.YARD;
test('with the real files: every sound and song is there, whole, and each mark still has its row', { skip: !Y && 'YARD is not set' }, async () => {
  const X = JSON.parse(readFileSync(`${Y}/audio/pack.json`)), M = JSON.parse(readFileSync(`${Y}/audio/music.json`)), at = new Map(X.map((x) => [x.file, x])); assert.equal(at.size, X.length);
  for (const [f, [n]] of Object.entries(NOW)) { assert.ok(at.has(`${f}.mp3`), f); assert.ok(at.has(`${n}.mp3`), n); }
  const packs = new Map(); for (const x of X.filter((q) => q.group === 'new')) { if (!packs.has(x.pack)) packs.set(x.pack, readFileSync(`${Y}/audio/pack/${x.pack}.mp3`)); const b = packs.get(x.pack), [a, n] = x.at; assert.ok(a + n <= b.length && n > 500, x.file); assert.ok((b[a] === 0xff && (b[a + 1] & 0xe0) === 0xe0) || b.subarray(a, a + 3).toString() === 'ID3', x.file); }
  assert.equal(newTable(X).reduce((a, q) => a + q.rows.reduce((c, r) => c + r.now.length, 0), 0), NEW.reduce((a, q) => a + q[2].reduce((c, r) => c + r.length - 3, 0), 0), 'a button is missing');
  const shown = new Set(newTable(X).flatMap((q) => q.rows.flatMap((r) => r.now.flatMap((n) => n[1])))), left = X.filter((x) => x.group === 'new' && !x.made && !shown.has(x.file)).map((x) => x.sound); console.log('not in the list:', [...new Set(left)].join(' '));
  for (const m of M.filter((x) => x.cue.startsWith('song-'))) assert.ok(existsSync(`${Y}/audio/${m.file}`), m.file); assert.equal(M.filter((x) => x.cue.startsWith('song-')).length, 26);
  if (process.env.MARKS) {
    const old = new Set([false, true].flatMap((i) => soundTable(X.filter((x) => x.group !== 'new'), i, {}).flatMap((q) => q.rows.map((r) => r.key)))), now = new Set([false, true].flatMap((i) => soundTable(X, i, NOW).flatMap((q) => q.rows.map((r) => r.key)))), marks = readFileSync(process.env.MARKS, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l).id).filter(Boolean);
    const seen = marks.filter((k) => old.has(k)); assert.deepEqual(seen.filter((k) => !now.has(k)), []); assert.deepEqual([...old].filter((k) => !now.has(k)), []); console.log(`marks: ${marks.length}, on sounds that the tab shows: ${seen.length}, all still there`);
  }
});
