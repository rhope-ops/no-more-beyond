// node --test previews/westerlund/ears/ears.test.mjs   (the keys, the files and the whole page with a small stand-in for the browser; no sound is judged here)
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { ARMS, MAKERS, MOMENTS, MUSIC, VERSIONS, KEYS, IDS, armsOf, asks, cap, fileOf, shape, step } from './board.js';

test('one key for each sound, no key twice', () => {
  assert.equal(MOMENTS.length, 8); assert.equal(KEYS.size, 8 * 3 + 2); assert.equal(new Set(IDS).size, IDS.length);
  for (const [m, , v] of MOMENTS) for (const k of VERSIONS) { assert.ok(IDS.includes(`${m}.${k}`)); assert.ok(cap(`${m}.${k}`)); assert.equal(v[k].length, 2); }
});
test('keys: not in a note, not held down, not with Ctrl', () => {
  const e = (code, o = {}) => ({ code, target: { tagName: 'BODY' }, ...o });
  assert.equal(asks(e('KeyQ')), 'gun.A'); assert.equal(asks(e('Digit8')), null); assert.equal(asks(e('Digit9')), 'music-battle'); assert.equal(asks(e('Comma')), 'fight.C'); assert.equal(asks(e('Space')), 'stop'); assert.equal(asks(e('KeyP')), null);
  for (const o of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { target: { tagName: 'TEXTAREA' } }]) assert.equal(asks(e('KeyQ', o)), null);
  assert.equal(asks(e('KeyQ', { target: { tagName: 'INPUT', type: 'radio' } })), 'gun.A'); assert.equal(asks(e('Space', { target: { tagName: 'INPUT', type: 'radio' } })), null); assert.equal(asks(e('Space', { target: { tagName: 'BUTTON', id: 'tab-rail', dataset: {} } })), null); assert.equal(asks(e('Space', { target: { tagName: 'BUTTON', dataset: { id: 'gun.A' } } })), 'stop');
});
test('the full set: 4 kinds, 3 sizes, 11 makers; the arrow keys stay in the grid', () => {
  assert.equal(ARMS.length * MAKERS.length * 3, 132); assert.equal(IDS.length, 26 + 132 + 10); assert.equal(MUSIC.filter((m) => m[3] === 'battle').length, 6); assert.equal(MUSIC.filter((m) => m[3] === 'flight').length, 6);
  assert.deepEqual([step(0, 'ArrowLeft'), step(0, 'ArrowUp'), step(2, 'ArrowRight'), step(32, 'ArrowDown'), step(4, 'KeyQ')], [null, null, null, null, null]); assert.deepEqual([step(4, 'ArrowLeft'), step(4, 'ArrowRight'), step(4, 'ArrowUp'), step(4, 'ArrowDown')], [3, 5, 1, 7]);
});
const tool = new URL('../../../tools/music/storm_arms.py', import.meta.url);
test('the makers here are those of the tool, with the same words', { skip: !existsSync(tool) && 'not in the repository' }, () => { const py = readFileSync(tool, 'utf8'); for (const [m, name, words] of MAKERS) { assert.ok(py.includes(`'${m}': dict(name=${name.includes("'") ? `"${name}"` : `'${name}'`}`), name); assert.ok(py.includes(words), words); } });
test('shape: sixty bars from 0 to 1', () => { const s = shape(Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i / 9) * (i / 48000))); assert.equal(s.length, 60); assert.equal(Math.max(...s), 1); assert.ok(s[0] < .1); });
test('each file is there', { skip: !existsSync(new URL('sounds/', import.meta.url)) && 'the sounds are not in the repository; the tools make them' }, () => { const d = new Set(readdirSync(new URL('sounds/', import.meta.url))); for (const i of IDS) assert.ok(d.has(fileOf(i).slice(7)), i); });
test('the page: play, change, stop, pick, note, saved', async () => {
  const { page } = await import('./stand-in.mjs'), p = page(); await import('./ears.js'); p.press('pick-rail-C'); await p.rest(200);
  assert.equal(p.all('.pad').length, IDS.length); assert.equal(p.id('rack-gun').hidden, false); assert.equal(p.id('rack-beam').hidden, true); assert.equal(p.started.length, 0);
  p.key('KeyQ'); await p.rest(); assert.equal(p.started.length, 1); assert.ok(p.pad('gun.A').classList.contains('on'));
  p.key('KeyS'); await p.rest(); assert.equal(p.started.length, 2); assert.equal(p.stopped.length, 1); assert.ok(!p.pad('gun.A').classList.contains('on')); assert.ok(p.pad('rail.B').classList.contains('on'));
  p.key('Space'); await p.rest(); assert.equal(p.stopped.length, 2); assert.equal(p.all('.pad').filter((n) => n.classList.contains('on')).length, 0);
  p.press('pick-gun-A'); await p.rest(); assert.equal(p.saved.get('picks/storm-1-gun').pick, 'A'); assert.equal(p.id('count').textContent, 'Nothing to redo');
  p.write('note-gun', 'more scream'); await p.rest(1100); assert.deepEqual([p.saved.get('picks/storm-1-gun').pick, p.saved.get('picks/storm-1-gun').note], ['A', 'more scream']); assert.ok(!('late' in p.saved.get('picks/storm-1-gun')));
  assert.deepEqual([p.saved.get('picks/storm-1-rail').pick, p.saved.get('picks/storm-1-rail').note], ['C', 'an old note'], 'a pick before the store answers keeps the old note');
  // the grid: only the open kind is loaded by itself, a row plays on by itself, a new press ends the row, and a mark is saved
  const near = armsOf('gun').map(fileOf); assert.ok(near.every((f) => p.loaded.has(f))); assert.ok(!p.loaded.has(fileOf('beam-std-S'))); p.id('tab-beam').fire('click'); await p.rest(200); assert.equal(p.id('rack-gun').hidden, true); assert.ok(p.loaded.has(fileOf('beam-xft-L')));
  p.started.length = 0; p.id('all-beam-L').fire('click'); await p.rest(); p.end(); await p.rest(); assert.deepEqual(p.started, ['beam-std-L', 'beam-exu-L'].map(fileOf)); p.key('KeyQ'); await p.rest(); p.end(); await p.rest(); assert.equal(p.started.length, 3); assert.equal(p.started[2], fileOf('gun.A'));
  p.id('pick-beam-asi-redo').checked = true; p.press('pick-beam-asi-redo'); await p.rest(); assert.equal(p.saved.get('picks/storm-1-beam-asi').pick, 'redo'); assert.equal(p.id('count').textContent, '1 to redo'); p.id('pick-beam-asi-redo').checked = false; p.press('pick-beam-asi-redo'); await p.rest(); assert.equal(p.saved.get('picks/storm-1-beam-asi').pick, '');
  p.id('pick-music-teeth-none').checked = true; p.press('pick-music-teeth-none'); await p.rest(); assert.equal(p.id('count').textContent, '1 to redo');
  p.id('rack-beam').fire('keydown', { code: 'ArrowDown', target: p.pad('beam-std-S'), preventDefault() {} }); await p.rest(); assert.equal(p.started.at(-1), fileOf('beam-exu-S'));
});
