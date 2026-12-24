// Directions 1, 2 and 3 of the new alien faction: films. Models: fleet-mi1.js, fleet-mi2.js, fleet-mi3.js. Work order: docs/tasks/westerlund-mines-and-minds.md
// Each film has three parts: both ships beside a ship of the Extrasolar Union, the place of the minds, the weapon on that ship.
import { THREE, Film, V, ease, mix, plate, ball } from './show-damage-kit.js';
import { Fx } from './show-weapons-kit.js';
const { sin, cos, exp, abs, min, max, PI, floor, hypot } = Math, TAU = PI * 2, sat = (x) => min(1, max(0, x)), h1 = (i) => { const x = sin(i * 127.1 + 3.7) * 43758.5453; return x - floor(x); };
const A = V(), B = V(), C = V(), D = V(), E = V(), N = V(), Z = V(0, 0, 1), UP = V(0, 1, 0), X1 = V(1, 0, 0), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S1 = V();
const quiet = (s) => { s.scuttles = false; s.nerve = 9; for (const u of s.units) u.fuel.fill(0); };
const off = (S) => { S.reactor = { state: 'off', until: 0 }; S.wire(); };

// ---------- the plate. cols: [colour, name]. rows: [word, text]. The line of the part that runs is bright
const card = (name, sub, cols, rows) => plate(`<div style="position:absolute;left:48px;right:48px;bottom:34px;padding:16px 26px;background:rgba(9,11,14,.74);border-top:2px solid ${cols[0][0]};display:flex;gap:44px;align-items:center">
<div style="flex:0 0 330px"><div style="font-size:42px;line-height:1.1;font-weight:600">${name}</div><div style="opacity:.75;margin-top:6px;line-height:1.2">${sub}</div></div>
<div style="flex:0 0 720px;display:flex;gap:10px">${cols.map(([c, n]) => `<div style="flex:1"><div style="height:46px;background:${c};box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)"></div><div style="font-size:22px;line-height:1.15;margin-top:7px;opacity:.88;white-space:nowrap">${n}</div></div>`).join('')}</div>
<div style="flex:1">${rows.map(([w, t]) => `<div data-row style="display:flex;gap:14px"><span style="flex:0 0 112px;opacity:.62">${w}</span><span>${t}</span></div>`).join('')}</div></div>`, 'position:absolute;inset:0');

// ---------- the light of each mind: one draw call for a ship. Before the wave each light goes its own way. The wave passes, and behind it all of them go together
class Minds {
  constructor(f, c, color, { band = .05, size = 2.2, fold = 0 } = {}) {
    const L = c.info.minds, n = L.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((m) => m.slice(0, 4))), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((m, i) => [fold ? 1 - abs(m[4] * 2 - 1) : m[4], h1(i)])), 2)); g.instanceCount = n;
    const u = this.u = { uW: { value: 0 }, uHead: { value: -1 }, uBand: { value: band }, uOn: { value: 1 }, uSize: { value: size }, uC: { value: new THREE.Color(color) } };
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 iP;attribute vec2 iQ;uniform float uW,uHead,uBand,uOn,uSize;varying vec2 vU;varying float vK,vH;void main(){vU=position.xy;float own=pow(.5+.5*sin(uW*(1.1+3.4*iQ.y)+iQ.y*61.),4.),all=.35+.65*pow(.5+.5*cos((uW-uHead*2.)*2.4),2.),d=(iQ.x-uHead)/uBand,past=smoothstep(.5,-.5,d),wave=d>0.?exp(-d*d*3.):exp(-d*d*.35);
vK=uOn*(mix(.10+.42*own,.9*all,past)+3.4*wave);vH=wave;vec4 p=modelViewMatrix*vec4(iP.xyz,1.);float s=iP.w*uSize*(1.+.5*wave);p.xyz+=normalize(-p.xyz)*iP.w*.6;p.xy+=vU*s;gl_Position=projectionMatrix*p;}`, fragmentShader: 'varying vec2 vU;varying float vK,vH;uniform vec3 uC;void main(){float r=length(vU);if(r>1.)discard;float a=pow(1.-r,2.6)+.8*smoothstep(.34,.2,r);gl_FragColor=vec4(mix(uC,vec3(1.),.35*vH)*a*vK,1.);}' });
    const o = this.o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; c.g.add(o); f.trash.push(g, m); f.loose.push(o);
  }
}
// first metal on the way from o along d, on the ship at rest: { p, n, c }. c: the hull cell there, which can be followed
const E1 = V(), E2 = V(), PV = V(), TV = V(), QV = V();
function probe(a, o, d) { let best = Infinity; const n = V(); for (const p of a.u.parts) { if (p.unit == null || !p.geo || !p.lat?.start) continue; const q = p.geo.attributes.position.array; for (let t = 0; t < q.length; t += 9) { E1.set(q[t + 3] - q[t], q[t + 4] - q[t + 1], q[t + 5] - q[t + 2]); E2.set(q[t + 6] - q[t], q[t + 7] - q[t + 1], q[t + 8] - q[t + 2]); PV.crossVectors(d, E2); const e = E1.dot(PV); if (abs(e) < 1e-9) continue; TV.set(o.x - q[t], o.y - q[t + 1], o.z - q[t + 2]); const u = TV.dot(PV) / e; if (u < 0 || u > 1) continue; QV.crossVectors(TV, E1); const v = d.dot(QV) / e; if (v < 0 || u + v > 1) continue; const l = E2.dot(QV) / e; if (l > 0 && l < best) { best = l; n.crossVectors(E1, E2).normalize(); } } } if (best === Infinity) return null; if (n.dot(d) > 0) n.negate(); const p = o.clone().addScaledVector(d, best); return { p, n, c: a.cell(p.x, p.y, p.z) }; }
// where such a point is now. false: that piece is gone
const T3 = [0, 0, 0]; const ride = (a, h, p, n) => { const S = a.sim, o = h.c ? S.units[h.c.u.id].own[h.c.i] : -1; if (!(o >= 0)) return false; const k = S.chunks[o]; T3[0] = h.p.x; T3[1] = h.p.y; T3[2] = h.p.z; const q = S.place(k, T3); a.G.localToWorld(p.set(q[0], q[1], q[2])); if (n) { const b = k.body.q; n.copy(h.n).applyQuaternion(Q.set(b[0], b[1], b[2], b[3])).applyQuaternion(a.G.quaternion); } return true; };

// ---------- what the three films have in common
async function open(ctx, id, o) {
  const f = new Film(ctx, { loop: 25, still: 4, fov: 34, sun: 1.3, fill: 1.6, ...o.film }), fx = f.fx = new Fx(f.scene, { streaks: 1200, puffs: 200, bits: 40 }); f.trash.push(fx); f.spilled = () => {};
  const T = f.T = await f.ship('exu', 'P', 'role5', { set: quiet }), K = f.C = await f.extra(id, 'A', 'ship3', { burn: .7 }), S = f.S = await f.extra(id, 'A', 'ship1', { burn: .7 }); f.minds = new Minds(f, K, o.lamp, o.minds); f.small = new Minds(f, S, o.lamp, o.minds); f.el = card(...o.card); const rows = [...f.el.querySelectorAll('[data-row]')]; let was = -1;
  // the depth pass of a hull starts only when the ship is large in the picture (show-lean.js). One triangle draws it in the first picture, so its program is ready
  const first = []; for (const c of [K, S]) c.g.traverse((m) => { if (!m.isMesh || m.renderOrder !== -.5) return; const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, 3 * a.itemSize), a.itemSize, a.normalized)); first.push([m, g]); }); for (const [m, g] of first) { const o = new THREE.Mesh(g, m.material); o.frustumCulled = false; m.parent.add(o); f.trash.push(g); f.loose.push(o); m.userData.ready = o; }
  const put = (c, p, yaw = 0) => { c.g.position.set(...p); c.g.rotation.set(0, yaw, 0); c.g.updateMatrixWorld(true); };
  f.inside = (a, b, k, fov, roll) => { K.g.localToWorld(A.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k))); K.g.localToWorld(B.set(mix(a[3], b[3], k), mix(a[4], b[4], k), mix(a[5], b[5], k))); f.look(A.x, A.y, A.z, B.x, B.y, B.z, fov, roll); };
  // parts: 0 the ships, 1 the place of the minds, 2 the weapon
  f.shot = (t, w, dt) => { const part = t < o.at[0] ? 0 : t < o.at[1] ? 1 : 2; fx.begin(); for (const [m] of first) m.userData.ready.visible = w < .1; if (w < .1) { fx.line(0, 0, 0, 1, 0, 0, .1, .1, .001, .001, .001); fx.puff(0, 0, 0, 1, .001, .001, .001); fx.bit(0, 0, 0, .01, 1, 0); }
    S.g.visible = part === 0; T.G.visible = part !== 1; if (part < 2) { put(K, o.place[0], o.place[2]); put(S, o.place[1], o.place[3]); } else put(K, o.fight[0], o.fight[1]); for (const m of [f.minds, f.small]) { m.u.uW.value = w; m.u.uHead.value = -1; }
    if (part !== was) { was = part; rows.forEach((r, i) => { r.style.opacity = part === 0 || i === part - 1 || (part === 2 && i === 2) ? 1 : .5; }); }
    o.draw(t, w, part); fx.end(); };
  return f;
}

// ================================================================ 1. CHOIR
// The horn at the bow looks for the note of the hull. When it has found it, each push comes at the right moment, and the plates come loose
async function choir(ctx) {
  let f, T, beam, loose, holes, P = [], H = V(); const W = 15, FREE = W + 4.6, END = W + 6.7, n0 = 34;
  f = await open(ctx, 'mi1', { film: { sky: { a: '#06080a', b: '#33402f', c: '#2a3140', dust: .6 } }, lamp: '#ffdba0', minds: { band: .09, size: 2.0, fold: 1 }, at: [6.6, W], place: [[-20, 285, -560], [-250, -150, 520], -.42, -.42], fight: [[-60, 40, 2050], PI / 2],
    card: ['Choir', 'One shell, one hall', [['#8a8b6c', 'Celadon'], ['#565c40', 'Deep glaze'], ['#9c8d70', 'Bisque'], ['#5c4527', 'Bronze'], ['#ffdca0', 'Hall light']], [['Mind', 'All sit in rings and face the middle'], ['Weapon', 'Resonance: it shakes plates loose'], ['Weak point', 'A hole into the hall stops the ship']]], draw });
  T = f.T; beam = f.rod('#e9f0cf', 2.2);
  // the rows of plates that come loose: they lie on the hull, a hole is under each one
  for (let i = 0; i < n0; i++) for (let j = 0; j < 6; j++) { const x = mix(-215, 215, (i + .5 * (j % 2)) / (n0 - 1)), q = mix(-78, 60, j / 5) + 5 * h1(i * 7 + j), h = probe(T, V(x, 320 + .6 * q, 240 - .8 * q), V(0, -.8, -.6)); if (h && h.n.y * .8 + h.n.z * .6 > .6) { h.x = x; h.s = V(11 + 2 * h1(i + j * 31), .5, 6.4 + h1(i * 3 + j)); h.ax = ball(V()); h.v = 5 + 13 * h1(i * 5 + j * 3); h.free = FREE + abs(x - 40) / 215 * 1.7 + .5 * h1(i * 11 + j); h.ph = h1(i * 17 + j) * TAU; h.q = new THREE.Quaternion().setFromUnitVectors(UP, h.n); P.push(h); } }
  // a hull plate with cut corners and a notch for a frame, size 1 x 1 x 1
  const cut = new THREE.Shape([[-.5, -.36], [-.42, -.5], [.18, -.5], [.18, -.40], [.32, -.40], [.32, -.5], [.5, -.5], [.5, .38], [.40, .5], [-.5, .5]].map((q) => new THREE.Vector2(...q))), box = new THREE.ExtrudeGeometry(cut, { depth: 1, bevelEnabled: false }).rotateX(-PI / 2).translate(0, -.5, 0), metal = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: .3, roughness: .62, envMapIntensity: .9 }), black = new THREE.MeshStandardMaterial({ color: '#0b0a09', metalness: .2, roughness: .95 }); f.trash.push(box, metal, black);
  const many = (m) => { const o = new THREE.InstancedMesh(box, m, P.length); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; f.scene.add(o); f.loose.push(o); f.trash.push(o); return o; }; loose = many(metal); holes = many(black); const tint = new THREE.Color(); P.forEach((h, i) => loose.setColorAt(i, tint.set('#5b6165').multiplyScalar(.72 + .5 * h1(i * 7.3))));
  const mouth = () => f.C.g.localToWorld(H.set(684, 0, 0));
  f.start = () => { T.dark(1); T.G.position.set(0, 0, 0); };
  // dust and paint leave the places that move most
  f.tick = (dw) => { const s = f.w - W - 1.4; if (s < 0 || f.w > END + .4 || !dw) return; const k = sat(s / 2.6); for (let i = 0; i < 3; i++) if (Math.random() < k * .9) { const h = P[floor(Math.random() * P.length)]; if (!h || abs(sin((h.x - 40) / 86 * PI / 2 + PI / 2)) < .5 || !ride(T, h, A, N)) continue; f.vfx.ice(A, N, { n: 3 + 4 * k, v: 9 + 16 * k, wide: .8, size: .22, life: 4, gain: .8 }); } };
  const at = (dx, r, e) => () => { const p = T.hit(40 + dx, 0, 30, { r, e }, [0, 0, -1]); T.world(p, A); f.boom(A, r * .7, { embers: 50, gas: 6 }); };
  f.on(END, at(0, 26, 2.2)).on(END + .25, at(-22, 24, 2)).on(END + .45, () => { T.part(36, { e: .8, r: 40 }); for (const b of T.sim.bodies) if (b.chunks.size && b.m > T.sim.whole * .06) { const s = b.p[0] > 30 ? 1 : -1; b.v[0] = 6 * s; b.v[1] = 1.2 * s; b.o[1] = -.03 * s; b.o[2] = .035 * s; } off(T.sim); T.dark(0); }).on(END + 1.1, at(60, 16, 1.5));
  function draw(t, w, part) {
    const s = w - W, amp = sat((s - 1.4) / 3.2) ** 1.6, m = f.minds.u;
    if (!part) { const k = t / 6.6; f.light(A.set(0, 120, -150), 900); f.look(mix(420, 180, k), mix(330, 260, k), mix(2050, 1900, k), 10, -10, -120, 28.5); m.uOn.value = .7; }
    else if (part === 1) { const u = t - 6.6; m.uOn.value = ease(6.6, 7.4, t); f.light(A.set(300, 300, -560), 420); m.uHead.value = mix(-.2, 1.25, sat((t - 10.7) / 2.1)); f.lamp.color.set('#ffd9a0');
      const head = m.uHead.value, on = sat((head + .15) * 6) * (head < 1.02 ? 1 : exp(-(t - 12.5) * 1.2)); f.C.g.localToWorld(f.lamp.position.set(290, 0, 0)); f.lamp.intensity = 2.2e4 + 1.5e5 * on;
      if (u < 2.5) f.inside([455, 270, 380, 300, 30, 30], [425, 205, 285, 290, 5, 10], u / 2.5, 40); else f.inside([500, 10, -10, 260, -12, 10], [455, 4, -4, 250, -6, 6], (u - 2.5) / 5.9, 68); }
    else { m.uOn.value = 1; m.uHead.value = 2; mouth(); f.light(A.set(0, 0, 0), 420);
      // the horn: slow pushes first, then faster, until they fit the hull
      const ph = s < 1 ? 0 : 5 * (s - 1) + 4.5 * (s - 1) ** 2, push = pow01(ph), on = sat((s - 1) * 3) * sat((END + .3 - w) * 4), lock = sat((s - 2.8) / .8); B.set(40, 0, 60); beam.show(H, B, 2.6, on * max(.05, mix(push, .55 + .45 * push, lock) * .65)); if (on > 0) fx(push * on);
      if (s < 3) { const k = s / 3; f.look(mix(400, 350, k), mix(210, 180, k), mix(1880, 1800, k), mix(-40, -10, k), 0, mix(760, 640, k), 48); }
      else if (w < END - .35) { const k = (s - 3) / (END - .35 - W - 3); f.look(mix(-150, -95, k), mix(105, 84, k), mix(235, 205, k), mix(20, 42, k), mix(-4, 0, k), 30, 46); f.shake(.0012 * amp); }
      else { const k = ease(0, 3.2, w - END + .35); f.look(mix(-330, -430, k), mix(180, 210, k), mix(640, 760, k), 20, -18, 0, 35); f.shake(.006 * exp(-max(0, w - END) * 2)); } }
    // the hull shakes, and stands in the same wave as its plates
    const j = amp * sat((END + .1 - w) * 6); T.G.position.set(0, j * .42 * sin(w * 41), j * .3 * sin(w * 37 + 1)); T.G.rotation.x = j * .004 * sin(w * 43); T.G.updateMatrixWorld(true);
    let i = 0; for (const h of P) { const a = w - h.free, wave = abs(sin((h.x - 40) / 86 * PI / 2 + PI / 2)), here = part === 2 && s > 1.3 && ride(T, h, A, N); if (part === 2 && (here || a > 0)) {
        if (a > 0) { if (!here) { A.copy(h.p); N.copy(h.n); } B.copy(A).addScaledVector(N, .7 + h.v * a); B.y += 2.5 * a * sin(h.ph); Q1.setFromAxisAngle(h.ax, a * (.6 + h.v * .09)).multiply(h.q); } else { const l = -.16 + .3 * sat((s - 1.4) / .8) + amp * wave * (1 + sin(w * 44 + h.ph)) * .85; B.copy(A).addScaledVector(N, l); Q1.setFromAxisAngle(h.ax, amp * wave * .07 * sin(w * 39 + h.ph)).multiply(h.q); }
        loose.setMatrixAt(i, M4.compose(B, Q1, h.s)); if (here) holes.setMatrixAt(i, M4.compose(B.copy(A).addScaledVector(N, -.12), h.q, S1.set(h.s.x * .94, .3, h.s.z * .92))); else holes.setMatrixAt(i, ZERO); } else { loose.setMatrixAt(i, ZERO); holes.setMatrixAt(i, ZERO); } i++; } loose.instanceMatrix.needsUpdate = holes.instanceMatrix.needsUpdate = true;
  }
  function fx(k) { f.fx.glow(H, 26, [1, 1.05, .8], .5 * k); }
  return f.view();
}
const pow01 = (x) => (.5 - .5 * cos(x)) ** 2, ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// ================================================================ 2. TWO BODIES
// Two beams that go through armor and hurt nothing. Only where they meet do they give up what they carry
async function twoBodies(ctx) {
  let f, T, b1, b2; const W = 15, MEET = W + 2.9, LAST = W + 6.6, M1 = V(), M2 = V(), X1 = V(), X2 = V();
  f = await open(ctx, 'mi2', { film: { sky: { a: '#07070b', b: '#41303a', c: '#1f3a46', dust: .6 } }, lamp: '#ffd2c2', minds: { band: .06, size: 2.7 }, at: [6.6, W], place: [[-20, 285, -520], [-250, -150, 520], -.42, -.42], fight: [[-30, 60, 1420], PI / 2],
    card: ['Two bodies', 'Two halves that never touch', [['#8d4a3b', 'Coral rose'], ['#5c3127', 'Burnt rose'], ['#8e857a', 'Chalk'], ['#173c40', 'Deep teal'], ['#47575a', 'Steel'], ['#ffd9cc', 'Couch light']], [['Mind', 'Half of each pair is in each half'], ['Weapon', 'Crossfire: two beams hurt where they meet'], ['Weak point', 'Push the halves apart: both go dull']]], draw });
  T = f.T; b1 = f.rod('#fff0e6', 2.6); b2 = f.rod('#e2f6f8', 2.6);
  const G = f.C.u.mouths || f.C.info.mouths || [], L1 = G[0]?.p.clone() || V(527, 92, 0), L2 = G[1]?.p.clone() || V(616, -92, 0);
  // where the two lines meet: from the stern to the bow, inside the hull
  const cross = (w, o) => o.set(mix(-190, 190, sat((w - MEET) / (LAST - MEET))), 0, 0);
  for (let i = 0; i < 9; i++) f.on(mix(MEET + .12, LAST, i / 8), () => { cross(f.w, A); const p = T.now(T.cell(A.x, A.y, A.z)) || [A.x, 0, 0]; T.strike(p, { r: 21 + 5 * (i % 2), e: 2 }, [0, .3, 1]); T.world(p, B); f.boom(B, 26 + 8 * h1(i), { embers: 70, gas: 8 }); f.flash(B.setZ(B.z + 40), 1.6e5, .35, '#ffe2cc'); });
  f.on(LAST + .35, () => { T.part(10, { e: 1, r: 44 }); for (const b of T.sim.bodies) if (b.chunks.size && b.m > T.sim.whole * .06) { const s = b.p[0] > 5 ? 1 : -1; b.v[0] = 6 * s; b.v[1] = -1.5 * s; b.o[1] = .03 * s; b.o[2] = -.04 * s; } off(T.sim); T.dark(0); });
  f.start = () => T.dark(1);
  function draw(t, w, part) {
    const s = w - W, m = f.minds.u;
    if (!part) { const k = t / 6.6; f.light(A.set(0, 120, -150), 900); f.look(mix(420, 180, k), mix(330, 260, k), mix(2050, 1900, k), 10, -10, -120, 28.5); m.uOn.value = .7; }
    else if (part === 1) { const u = t - 6.6; m.uOn.value = .62; f.light(A.set(100, 300, -520), 520); m.uHead.value = mix(-.1, 1.2, sat((t - 10.4) / 2.6)); f.lamp.color.set('#ffd8c8'); const x = m.uHead.value * 1280 - 640, on = m.uHead.value > -.05 && m.uHead.value < 1.1; f.C.g.localToWorld(f.lamp.position.set(on ? x : 260, -62 * sin(PI * (on ? x : 260) / 640 * .98), 0)); f.lamp.intensity = on ? mix(1e5, 2.6e4, exp(-(((x + 40) / 230) ** 2))) : 2.4e4; /* weaker where it goes past the camera */
      if (u < 2.5) f.inside([190, 30, 430, 130, -20, 0], [150, -10, 330, 120, -22, 0], u / 2.5, 38); else f.inside([-60, 2, 70, 300, -56, -10], [-10, -2, 40, 330, -58, -8], (u - 2.5) / 5.9, 68); }
    else { m.uOn.value = 1; m.uHead.value = 2; f.light(A.set(0, 0, 0), 420); f.C.g.localToWorld(M1.copy(L1)); f.C.g.localToWorld(M2.copy(L2));
      // first each beam goes its own way: through the ship, out at the other side, no harm. Then they turn to one point
      const k = ease(W + 1.9, MEET, w), on = sat((s - .7) * 5) * sat((LAST + .2 - w) * 6); cross(w, X1); X2.copy(X1); X1.x += 95 * (1 - k); X1.y += 22 * (1 - k); X2.x += 300 * (1 - k); X2.y -= 20 * (1 - k); for (const [M, P, b, c] of [[M1, X1, b1, [1.5, 1.2, 1]], [M2, X2, b2, [1, 1.4, 1.5]]]) { D.subVectors(P, M); const l = D.length(); D.multiplyScalar(1 / l); E.copy(P).addScaledVector(D, 12000); b.show(M, E, 1.5, on * (.62 + .3 * k)); if (on > 0) { f.fx.glow(M, 17, c, .8 * on); /* a soft light where it goes in */ const z = P.z + 34; C.copy(P).addScaledVector(D, -(z - P.z) / max(.1, -D.z)); f.fx.glow(C, 9 + 10 * k, c, (.35 + .5 * k) * on); } }
      if (k > .9 && w < LAST + .1) { cross(w, C); f.fx.glow(C.setZ(38), 46, [2, 1.5, 1.2], .5 + .3 * sin(w * 50)); }
      if (s < 2.6) { const q = s / 2.6; f.light(A.set(0, 0, 500), 900); f.look(mix(-760, -690, q), mix(250, 210, q), mix(1500, 1400, q), mix(-20, 0, q), 0, mix(520, 440, q), 48); }
      else if (w < LAST - .3) { const q = (s - 2.6) / (LAST - .3 - W - 2.6); f.look(mix(-300, -60, q), mix(150, 140, q), mix(430, 470, q), mix(-110, 60, q), -8, 0, 44); f.shake(.004 * exp(-((w - MEET) % .46) * 6) * (w > MEET ? 1 : 0)); }
      else { const q = ease(0, 3, w - LAST + .3); f.look(mix(-330, -430, q), mix(180, 210, q), mix(640, 760, q), 10, -18, 0, 35); f.shake(.005 * exp(-max(0, w - LAST) * 2)); } }
    if (part < 2 && w < .1) { b1.show(A.set(0, 0, 0), B.set(1, 0, 0), .01, .004); b2.show(A, B, .01, .004); } else if (part < 2) b1.visible = b2.visible = false;
  }
  return f.view();
}

// ================================================================ 3. LOOM
// Eight casters in the loops of the bow give sixteen wires. Cross wires make them a net. It slides over the ship, closes, and then the current comes
async function loom(ctx) {
  let f, T; const W = 15, NA = 16, NX = 17, CLOSE = W + 4.4, LIVE = W + 6.1, node = [], px = new Float32Array(NA * NX * 3), okay = new Uint8Array(NA * NX), CAST = [];
  f = await open(ctx, 'mi3', { film: { sky: { a: '#06090a', b: '#4a3424', c: '#1d3a38', dust: .6 }, loop: 26 }, lamp: '#dcffe0', minds: { band: .035, size: 2.6 }, at: [6.6, W], place: [[-20, 285, -520], [-250, -150, 520], -.42, -.42], fight: [[-1330, 0, 0], 0],
    card: ['Loom', 'No strand ends', [['#54695c', 'Green copper'], ['#293a33', 'Old patina'], ['#8a5034', 'Raw copper'], ['#42271a', 'Burnt copper'], ['#77726a', 'Linen grey'], ['#e2ffd9', 'Street light']], [['Mind', 'Each strand is a street of minds'], ['Weapon', 'Thread: a net of wire that conducts'], ['Weak point', 'Each cut strand costs skill, not only mass']]], draw });
  T = f.T; const G = (f.C.u.mouths || []).filter((m) => m.kind === 'tether'); for (const m of G) CAST.push({ p: m.p.clone(), a: Math.atan2(m.p.z, m.p.y) }); if (!CAST.length) for (let i = 0; i < 8; i++) CAST.push({ p: V(620, cos(i / 8 * TAU) * 130, sin(i / 8 * TAU) * 130), a: i / 8 * TAU });
  for (let j = 0; j < NX; j++) for (let i = 0; i < NA; i++) { const a = CAST[(i >> 1) % CAST.length].a + (i % 2 - .5) * TAU / NA, x = mix(-258, 250, j / (NX - 1)) + (i % 2 ? 9 : -9) + 5 * (h1(i * 13 + j * 7) - .5), y = cos(a), z = sin(a), h = probe(T, V(x, y * 240, z * 240), V(0, -y, -z)); node.push({ x, y, z, i, j, c: CAST[(i >> 1) % CAST.length], h, r: h ? hypot(h.p.y, h.p.z) + 1.4 : 0 }); }
  for (let j = 0; j < NX; j++) { const row = node.slice(j * NA, j * NA + NA), m = max(12, ...row.map((n) => n.r)); row.forEach((n, i) => { if (n.r) return; let a = 0; for (const q of [1, 2, 3]) a = max(a, row[(i + q) % NA].r, row[(i + NA - q) % NA].r); n.r = max(10, (a || m) * .72); }); }
  const HIT = [[-150, 0, 18], [40, 1, 17], [170, 2, 20], [-60, 3, 19], [110, 1, 16], [-215, 2, 18]]; HIT.forEach(([x, q, r], i) => f.on(LIVE + .9 + i * .42, () => { const n = node[floor((x + 268) / 530 * (NX - 1)) * NA + (q * 3 + 14) % NA], p = T.hit(x, n.y * n.r * .8, abs(n.z) * n.r * .8, { r, e: 1.9 }, [0, -n.y, -n.z]); T.world(p, A); f.boom(A, r * .85, { embers: 60, gas: 6 }); f.flash(B.copy(A).setZ(A.z + 40), 1e5, .3, '#e8ffe6'); }));
  f.on(LIVE + .75, () => { off(T.sim); T.dark(0); }).start = () => T.dark(1);
  // the wire itself: copper with light and shadow, one draw call. The current is light on top of it
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateZ(-PI / 2), cu = new THREE.MeshStandardMaterial({ color: '#8a5238', metalness: .75, roughness: .45, envMapIntensity: 1.9 }), W3 = new THREE.InstancedMesh(cyl, cu, NA * NX * 2 + NA); W3.frustumCulled = false; W3.count = 0; f.scene.add(W3); f.loose.push(W3); f.trash.push(cyl, cu, W3); let nw = 0;
  const wire = (ax, ay, az, bx, by, bz, th, e) => { A.set(ax, ay, az); D.set(bx, by, bz).sub(A); const l = D.length(); if (l < .01) return; W3.setMatrixAt(nw++, M4.compose(B.copy(A).addScaledVector(D, .5), Q.setFromUnitVectors(X1, D.multiplyScalar(1 / l)), S1.set(l * 1.01, th, th))); if (e > .06) f.fx.line(ax, ay, az, bx, by, bz, th + .5 + e * .3, th + .5 + e * .3, .9 * e, 1.05 * e, .85 * e, 0); };
  function net(w) {
    const s = w - W - .9; nw = 0; if (s <= 0) return; const mx = f.C.g.position.x + CAST[0].p.x, v = 285, gap = 36, head = w > LIVE ? (w - LIVE) * 1500 + mx : -1e9;
    for (const n of node) { const o = (n.j * NA + n.i) * 3, far = NX - 1 - n.j, x = min(n.x, mx + v * s - gap * far + (n.i % 2 ? 9 : -9)), out = x > mx + 2; okay[o / 3] = out ? 1 : 0; const go = sat((x - mx) / 420), r0 = hypot(n.c.p.y, n.c.p.z), wide = mix(r0, 148, ease(0, 1, go)), k = ease(CLOSE + n.j * .035, CLOSE + 1.1 + n.j * .035, w), slack = (6 * sin(x * .021 + n.i * 2.4 + w * 1.3) + 4 * sin(x * .05 - n.i * 1.7)) * (1 - k) * go;
      if (k >= 1 && n.h && ride(T, n.h, A, N)) { px[o] = A.x + N.x * 1.3; px[o + 1] = A.y + N.y * 1.3; px[o + 2] = A.z + N.z * 1.3; } else if (k >= 1 && n.h && w > LIVE + .9) okay[o / 3] = 0; else { const a0 = n.c.a, a = Math.atan2(n.z, n.y); let d = a - a0; d -= TAU * Math.round(d / TAU); const q = a0 + d * go, r = mix(wide, n.r, k) + slack; px[o] = x; px[o + 1] = cos(q) * r; px[o + 2] = sin(q) * r; } }
    const lit = (x, i) => { if (w < LIVE) return 0; const d = (head - x) / 120, first = d > 0 ? exp(-d * d * .5) * 4 : 0, later = head > x ? max(0, sin(w * 21 - x * .025 + i * 1.7)) ** 6 * 3.4 * exp(-max(0, w - LIVE - 3.2) * 1.6) : 0; return first + later; };
    const line = (a, b, x, i, th) => wire(px[a * 3], px[a * 3 + 1], px[a * 3 + 2], px[b * 3], px[b * 3 + 1], px[b * 3 + 2], th, lit(x, i));
    for (const n of node) { const a = n.j * NA + n.i; if (!okay[a]) continue; if (n.j < NX - 1 && okay[a + NA]) line(a, a + NA, px[a * 3], n.i, .6); const b = n.j * NA + (n.i + 1) % NA; if (okay[b]) line(a, b, px[a * 3], n.i + n.j, .42);
      // the last knot that is out: from here the wire goes to its caster
      if (n.j === 0 || !okay[a - NA]) { f.C.g.localToWorld(A.copy(n.c.p)); wire(A.x, A.y, A.z, px[a * 3], px[a * 3 + 1], px[a * 3 + 2], .6, lit(mx, n.i)); }
      if (n.j === NX - 1 && w < CLOSE + 1) f.fx.bit(px[a * 3], px[a * 3 + 1], px[a * 3 + 2], 5, n.i + 3, 0, 2);
      const e = lit(px[a * 3], n.i * 3 + n.j); if (e > .8 && h1(n.i * 7 + n.j * 13 + floor(w * 15)) > .55) f.fx.puff(px[a * 3], px[a * 3 + 1], px[a * 3 + 2], 6, .5 * e, .62 * e, .48 * e); }
    W3.count = nw; W3.instanceMatrix.needsUpdate = true;
  }
  function draw(t, w, part) {
    const s = w - W, m = f.minds.u; if (part < 2) { W3.visible = w < .1; W3.count = W3.visible ? 1 : 0; if (W3.visible) W3.setMatrixAt(0, ZERO); }
    if (!part) { const k = t / 6.6; f.light(A.set(0, 120, -150), 900); f.look(mix(420, 180, k), mix(330, 260, k), mix(2050, 1900, k), 10, -10, -120, 28.5); m.uOn.value = .7; }
    else if (part === 1) { const u = t - 6.6; m.uOn.value = 1; f.light(A.set(180, 300, -520), 420); m.uHead.value = mix(-.05, 1.12, sat((t - 10) / 3.6)); f.lamp.color.set('#dcffe0'); f.C.g.localToWorld(f.lamp.position.set(270, 0, 0)); f.lamp.intensity = 3e4;
      if (u < 2.5) f.inside([520, 170, 400, 400, 40, 20], [470, 130, 320, 360, 20, 10], u / 2.5, 40); else f.inside([40, 0, 0, 340, 10, 10], [120, 6, -4, 420, 4, 4], (u - 2.5) / 5.9, 74, .05 * (u - 2.5)); }
    else { m.uOn.value = 1; m.uHead.value = 2; f.light(A.set(-60, 0, 0), 520); net(w); W3.visible = nw > 0;
      if (s < 2.7) { const q = s / 2.7; f.look(mix(-960, -900, q), mix(170, 190, q), mix(390, 470, q), mix(-600, -420, q), mix(30, 10, q), 0, 50); }
      else if (w < LIVE - .1) { const q = (s - 2.7) / (LIVE - .1 - W - 2.7); f.look(mix(-260, -130, q), mix(230, 190, q), mix(640, 500, q), mix(-70, -10, q), -10, 0, 44); }
      else { const q = ease(0, 4, w - LIVE); f.look(mix(-560, -420, q), mix(260, 230, q), mix(780, 720, q), mix(-170, 0, q), -22, 0, mix(44, 33, q)); f.shake(.003 * exp(-abs(w - LIVE - 1) * 1.5)); } }
  }
  return f.view();
}

export { SET as A };
const SET = {
  c1: ['Choir', 'One thick glazed shell round one hall. All minds sit in rings and face the middle, and the loud engines stand far behind on masts. Its weapon, Resonance, finds the note of a hull and shakes the plates loose. It needs some seconds on the same target. A hole into the hall stops the whole ship. All sizes and times are samples.', choir],
  l1: ['Two bodies', 'Each ship is two halves that never touch. Half of each pair of minds lives in each half. Its weapon, Crossfire, sends two beams that go through armor and hurt only where they meet. One beam alone does no harm, so both halves must see the target. If you push the halves too far apart, both become dull. All sizes and distances are samples.', twoBodies],
  a1: ['Loom', 'Long strands woven to a hollow hull. Each strand is a street of minds, and no strand ends. Its weapon, Thread, throws a net of wire round a ship and sends a current through it. The net is slow, and it must reach the ship. Each cut strand costs the ship skill, not only mass. All sizes and speeds are samples.', loom],
};
