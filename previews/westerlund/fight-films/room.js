// The room that draws the throwaway fight films: a renderer as in the show room, plain words on the picture, and a video encoder.
// films.<name>.make(ctx) gives a view of show-weapons-kit.js. Nothing here is part of the game.
import { THREE, makeSky, newLight } from '../stage.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ship } from '../game-models.js';
import { films } from './films.js';

const W = +new URLSearchParams(location.search).get('w') || 1280, H = Math.round(W * 9 / 16), out = document.getElementById('out'); out.width = W; out.height = H; const g = out.getContext('2d', { willReadFrequently: false }), Z = W / 1280;
const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setPixelRatio(1); R.setSize(W, H, false);
const C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); C.addPass(pass); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82), hp = bloom.materialHighPassFilter, tx = 'vec4 texel = texture2D( tDiffuse, vUv );';
hp.fragmentShader = hp.fragmentShader.replace(tx, `${tx} if (!(dot(abs(texel.rgb), vec3(1.)) < 1e3)) texel = vec4(0., 0., 0., 1.);`); C.addPass(bloom); C.addPass(new OutputPass()); C.setPixelRatio(1); C.setSize(W, H); newLight(R, bloom).set(true);
const skies = new Map(), sky = (scene, look = {}) => { const k = JSON.stringify(look); let q = skies.get(k); if (!q) { const tmp = new THREE.Scene(), { stars } = makeSky(R, tmp, { size: 768, ...look }); skies.set(k, q = { bg: tmp.background, env: tmp.environment, stars }); } scene.background = q.bg; scene.environment = q.env; const st = new THREE.Points(q.stars.geometry, q.stars.material); st.frustumCulled = false; st.renderOrder = -1; scene.add(st); return { stars: st }; };
const draw3 = (v) => { pass.scene = v.scene; pass.camera = v.cam; C.render(); };
const font = (px, w = 600) => { g.font = `${w} ${px * Z}px "Barlow Semi Condensed", "Barlow", sans-serif`; };
// words with a soft dark edge, so they read on a bright picture
const say = (text, x, y, px = 34, a = 1, align = 'center') => { if (a <= 0) return; g.save(); g.globalAlpha = a; font(px); g.textAlign = align; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 14 * Z; g.fillStyle = '#f3f1ec'; for (let i = 0; i < 2; i++) g.fillText(text, x, y); g.restore(); };
const P = new THREE.Vector3();
let view = null, film = null, ctx = null;
const pen = { g, W, H, Z, say, sat: (x) => Math.max(0, Math.min(1, x)),
  // a point of space on the picture. null: behind the camera
  at: (p) => { P.copy(p).applyMatrix4(ctx.cam.matrixWorldInverse); if (P.z > -1) return null; P.applyMatrix4(ctx.cam.projectionMatrix); return [(P.x * .5 + .5) * W, (.5 - P.y * .5) * H]; },
  ring: (x, y, r, a, w = 2.5, c = '#9fd6ff') => { g.save(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w * Z; g.shadowColor = '#000'; g.shadowBlur = 6 * Z; g.beginPath(); g.arc(x, y, r * Z, 0, 6.2832); g.stroke(); g.restore(); },
  dot: (x, y, r, a, c = '#9fd6ff') => { g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r * Z, 0, 6.2832); g.fill(); g.restore(); },
  line: (a, b, w, k, c = '#9fd6ff', dash) => { g.save(); g.globalAlpha = k; g.strokeStyle = c; g.lineWidth = w * Z; if (dash) g.setLineDash(dash.map((x) => x * Z)); g.lineCap = 'round'; g.shadowColor = '#000'; g.shadowBlur = 5 * Z; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.restore(); } };
const words = (t) => { const l = film.words || []; const now = l.filter(([a, b]) => t >= a && t < b); if (!now.length) return; const s = g.createLinearGradient(0, H * .76, 0, H); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = s; g.fillRect(0, H * .76, W, H * .24); for (const [a, b, text] of now) say(text, W / 2, H * .905, 46, Math.min(1, (t - a) * 5, b >= film.length ? 1 : (b - t) * 5)); };
const paint = (t) => { view.step(t); draw3(view); g.drawImage(R.domElement, 0, 0, W, H); if (film.inset) { const v = ctx.inset; if (v) { v.step(t); draw3(v); const w = W * .36, h = w * 9 / 16, x = W - w - 28 * Z, y = 28 * Z; g.drawImage(R.domElement, x, y, w, h); g.strokeStyle = 'rgba(243,241,236,.75)'; g.lineWidth = 2 * Z; g.strokeRect(x, y, w, h); } } film.over?.(pen, t, ctx); words(t); };
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
window.films = { names: Object.keys(films),
  async open(name) { await document.fonts.load('600 40px "Barlow Semi Condensed"').catch(() => 0); film = films[name]; ctx = { THREE, R, small: false, calm: false, sky, undo() {}, purge() {}, ship: (f, l, k) => ship(f, l, k) }; view = await film.make(ctx); return { length: film.length, note: ctx.note || '' }; },
  still(t, q = .9) { paint(t); return out.toDataURL('image/jpeg', q).split(',')[1]; },
  // pictures number a to b - 1 at fps, as VP9: [[time in pictures, key, data], ...]
  async video(a, b, fps, rate) { const list = []; let bad = null; const E = new VideoEncoder({ output: (c) => { const u = new Uint8Array(c.byteLength); c.copyTo(u); list.push(b64(u)); }, error: (e) => { bad = e; } }); E.configure({ codec: 'vp09.00.40.08', width: W, height: H, bitrate: rate, framerate: fps, latencyMode: 'quality' });
    for (let i = a; i < b; i++) { paint(i / fps); const f = new VideoFrame(out, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); E.encode(f, { keyFrame: i === a }); f.close(); if (i % 4 === 0) await new Promise((r) => setTimeout(r)); if (bad) throw bad; } await E.flush(); E.close(); return list; } };
