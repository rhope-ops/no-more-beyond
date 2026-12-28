// node --test previews/westerlund/ears/ears.test.mjs   (the keys, the files and the whole page with a small stand-in for the browser; no sound is judged here)
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readdirSync } from 'node:fs';
import { MOMENTS, MUSIC, VERSIONS, KEYS, IDS, asks, cap, fileOf, shape } from './board.js';

test('one key for each sound, no key twice', () => {
  assert.equal(MOMENTS.length, 8); assert.equal(KEYS.size, 8 * 4 + 2); assert.equal(new Set(IDS).size, IDS.length);
  for (const [m, , v] of MOMENTS) for (const k of VERSIONS) { assert.ok(IDS.includes(`${m}.${k}`)); assert.ok(cap(`${m}.${k}`)); if (k !== 'today') assert.equal(v[k].length, 2); }
});
test('keys: not in a note, not held down, not with Ctrl', () => {
  const e = (code, o = {}) => ({ code, target: { tagName: 'BODY' }, ...o });
  assert.equal(asks(e('KeyQ')), 'gun.A'); assert.equal(asks(e('Digit8')), 'fight.today'); assert.equal(asks(e('Comma')), 'fight.C'); assert.equal(asks(e('Space')), 'stop'); assert.equal(asks(e('KeyP')), null);
  for (const o of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { target: { tagName: 'TEXTAREA' } }]) assert.equal(asks(e('KeyQ', o)), null);
  assert.equal(asks(e('KeyQ', { target: { tagName: 'INPUT', type: 'radio' } })), 'gun.A'); assert.equal(asks(e('Space', { target: { tagName: 'INPUT', type: 'radio' } })), null);
});
test('shape: sixty bars from 0 to 1', () => { const s = shape(Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i / 9) * (i / 48000))); assert.equal(s.length, 60); assert.equal(Math.max(...s), 1); assert.ok(s[0] < .1); });
test('each file is there', { skip: !existsSync(new URL('sounds/', import.meta.url)) && 'the sounds are not in the repository; the tools make them' }, () => { const d = new Set(readdirSync(new URL('sounds/', import.meta.url))); for (const i of IDS) assert.ok(d.has(fileOf(i).slice(7)), i); });
test('the page: play, change, stop, pick, note, saved', async () => {
  const { page } = await import('./stand-in.mjs'), p = page(); await import('./ears.js'); p.press('pick-rail-C'); await p.rest(200);
  assert.equal(p.all('.pad').length, 34); assert.equal(p.started.length, 0);
  p.key('KeyQ'); await p.rest(); assert.equal(p.started.length, 1); assert.ok(p.pad('gun.A').classList.contains('on'));
  p.key('KeyS'); await p.rest(); assert.equal(p.started.length, 2); assert.equal(p.stopped.length, 1); assert.ok(!p.pad('gun.A').classList.contains('on')); assert.ok(p.pad('rail.B').classList.contains('on'));
  p.key('Space'); await p.rest(); assert.equal(p.stopped.length, 2); assert.equal(p.all('.pad').filter((n) => n.classList.contains('on')).length, 0);
  p.press('pick-gun-A'); await p.rest(); assert.equal(p.saved.get('picks/storm-1-gun').pick, 'A'); assert.equal(p.id('count').textContent, '2 of 8 picked');
  p.write('note-gun', 'more scream'); await p.rest(1100); assert.deepEqual([p.saved.get('picks/storm-1-gun').pick, p.saved.get('picks/storm-1-gun').note], ['A', 'more scream']); assert.ok(!('late' in p.saved.get('picks/storm-1-gun')));
  assert.deepEqual([p.saved.get('picks/storm-1-rail').pick, p.saved.get('picks/storm-1-rail').note], ['C', 'an old note'], 'a pick before the store answers keeps the old note');
  assert.equal(p.loaded.size, IDS.length); assert.equal(MUSIC.length, 2);
});
