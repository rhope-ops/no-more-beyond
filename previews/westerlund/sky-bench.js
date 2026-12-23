// The speed test of the sky (sky-bench.html): time of the sky in a picture, against the sky that the films use, and the longest pause while a place opens. The limits of the Maintainer: 2 ms for a picture, no pause over 50 ms
// Time of a picture: the sky is drawn many times one after the other, then the page waits until the card is ready. The time for one is the whole time divided by the number. A browser gives no better clock without a special setting
import { THREE } from './show-sky-kit.js';
import { makeSky } from './stage.js';
import { skyView } from './show-sky-of.js';
import { ahead, skyOf } from './sky-of.js';
import { starSystem } from './game-stars.js';
import { content, fields, grid } from './game-hex.js';
const $ = (s) => document.querySelector(s), canvas = $('#gl'), LEVELS = [['Full', 1], ['Light', .7], ['Half', .5]], frame = () => new Promise(requestAnimationFrame);
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }), gl = R.getContext(), px = new Uint8Array(4), cam = new THREE.PerspectiveCamera(38, 1, 1, 1e6); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const size = (k) => { R.setSize(Math.round(innerWidth * k), Math.round(innerHeight * k), false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
// four places that differ: in a ring, over a giant without one, near a world with ground, far away
const places = () => { const w = { seed: 'speed', systems: Object.fromEntries([3, 5].map((s, i) => [`y${i + 1}`, { ...starSystem(`sky${s}`), pos: [i * 3, i, 0] }])), places: {}, ships: {}, hexes: {}, n: 0 }, all = Object.keys(w.systems).flatMap((y) => fields(w, y)).flatMap((f) => grid(w, f)).filter((k) => content(w, k).kind !== 'body').map((k) => skyOf(w, k)), big = (l) => l.sort((a, b) => b.p.world.half - a.p.world.half)[0]; return [['In a ring', big(all.filter((s) => s.p.ring?.inside))], ['Near a giant', big(all.filter((s) => s.p.world.type === 'gas' && !s.p.ring?.inside))], ['Near ground', big(all.filter((s) => s.p.world.type !== 'gas'))], ['Far away', all.filter((s) => s.p.world.half < 3)[0]]].filter((q) => q[1]); };
const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
async function cost(scene, n = 30) { const T = []; R.autoClear = false; for (let i = 0; i < 9; i++) { wait(); const t = performance.now(); for (let j = 0; j < n; j++) R.render(scene, cam); wait(); T.push((performance.now() - t) / n); await frame(); } R.autoClear = true; return T.sort((a, b) => a - b)[4]; }
$('#start').onclick = async () => {
  $('#start').disabled = true; const say = (t) => { $('#say').textContent = t; }, rows = [], gaps = []; let run = true, last = performance.now(); const count = () => { const t = performance.now(); gaps.push(t - last); last = t; if (run) requestAnimationFrame(count); };
  try {
    size(1); say('The test runs. Do not click in this window.'); await frame(); const old = new THREE.Scene(), was = makeSky(R, old, { size: 768 }), list = places(); await frame(); last = performance.now(); count();
    for (const [name, sky] of list) { gaps.length = 0; const t0 = performance.now(), v = await skyView({ R }, sky, { axes: ahead(sky, [13]) }), s = new THREE.Scene(); size(1); v.hang(s); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(); R.render(s, cam); const first = performance.now() - t0; await v.wait; const open = performance.now() - t0, long = Math.max(...gaps), l = [];
      for (const [, k] of LEVELS) { size(k); R.render(s, cam); await v.wait; R.render(s, cam); await frame(); l.push([await cost(old), await cost(s)]); } rows.push([name, first, open, long, l]); size(1); R.render(s, cam); await frame(); v.free(); }
    run = false; was.free(); const f = (x) => x.toFixed(2), head = ['Place', 'First sky', 'Sharp sky', 'Longest pause', ...LEVELS.map(([n]) => `${n}: old, new`)], body = rows.map(([n, a, b, c, l]) => [n, `${Math.round(a)} ms`, `${Math.round(b)} ms`, `${Math.round(c)} ms`, ...l.map(([o, q]) => `${f(o)}, ${f(q)} ms`)]), x = gl.getExtension('WEBGL_debug_renderer_info'), text = [`Sky speed test, ${innerWidth} x ${innerHeight}, ${gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`, navigator.userAgent, head.join(' | '), ...body.map((r) => r.join(' | '))].join('\n');
    const t = $('#out'); t.replaceChildren(...[head, ...body].map((r, i) => { const tr = document.createElement('tr'); tr.append(...r.map((c) => Object.assign(document.createElement(i ? 'td' : 'th'), { textContent: c }))); return tr; })); t.hidden = false; const slow = Math.max(...rows.flatMap((r) => r[4].map((q) => q[1]))), stop = Math.max(...rows.map((r) => r[3]));
    say(`The test is done. A picture of the new sky takes at most ${f(slow)} ms (limit 2 ms). The longest pause is ${Math.round(stop)} ms (limit 50 ms). Click “Copy the result”, then paste it into the chat.`); $('#start').hidden = true; const c = $('#copy'); c.hidden = false; c.onclick = async () => { try { await navigator.clipboard.writeText(text); c.textContent = 'Copied'; } catch { const p = document.createElement('textarea'); p.value = text; $('#card').append(p); p.select(); } }; window.result = text;
  } catch (e) { run = false; console.error(e); say(`The test stopped: ${e.message}. Load this page again, then click “Start the test”.`); }
};
size(1);
