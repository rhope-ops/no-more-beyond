// The tools of the system maps that you can travel on (a1, a3, c2, c3, l2 of the element map): one sample system, one ship, one tank of nevenite.
// The places have the same names and orbits as in the sample war (show-charts-war.js). All numbers are samples.
//   SYS          the places: ten worlds and three Precursor Gates
//   trip()       a course between two places: Folder hops, and a gate when that is shorter
//   bodies()     star, worlds, belt and gates as real things in space
//   roads()      the short road and the safe road round closed space
//   chart(ctx,o) a map: camera, course, tank, the card with the text, mouse. It paints the thin lines only when something moved
import { THREE, W, H, TAU, clamp, mix, ease, span, V, rng, FAC, sheet, $, tap, pen, wipe, say, Labels, space, planet, glare, NOISE } from './show-charts-kit.js';
import { BODY, at } from './show-charts-war.js';
import { weld } from './show-sky-kit.js';
import { ear, HOP_SOUND } from './sound-world.js';
export { THREE, TAU, clamp, mix, ease, V, rng, FAC, $, say, planet, glare };

export const R = 1000, HOP = 8, TANK = 40, RED = '#ff6b57', VIO = '#b79cff', INK = '#e9eef0';
const own = ['gfd', 'gfd', 'exu', 'spc', 'nmb', 'gfd', 'jsn', 'gfd', 'jsn', 'mma'];
// what the player finds there; safe: the tank is filled there; bad: danger now
const FACTS = [['Hot metal works.', 0], ['Capital colony, 4 million people.', 0], ['Repair yard and shops.', 1], ['Mining field with rich ore.', 1], ['Mining field of your employer.', 1], ['Gas works and a large shipyard.', 0], ['Navy station. Repairs.', 1], ['Ice mine.', 0], ['Old wrecks to salvage.', 1, 'Xenoforms were seen here 2 days ago'], ['A dark base.', 0, 'Perdition’s Reach attacks every ship']];
export const SYS = BODY.map((b, i) => { let [x, z] = at(i, 0); if (b[5] != null) { const p = at(b[5], 0); x = p[0] + (x - p[0]) * 2.2; z = p[1] + (z - p[1]) * 2.2; } return { i, name: b[0], kind: b[1], x: x * R, z: z * R, own: own[i], what: FACTS[i][0], safe: !!FACTS[i][1], bad: FACTS[i][2] || '', moon: b[5] ?? null }; });
for (const [name, x, z] of [['West Gate', -.70, -.22], ['East Gate', .53, .02], ['South Gate', -.32, .90]]) SYS.push({ i: SYS.length, name, kind: 'Precursor Gate', x: x * R, z: z * R, own: null, what: 'Takes you to any other gate. It is free.', safe: false, bad: '', gate: true, moon: null });
// the whole system is turned, so that it fills a wide screen
for (const s of SYS) { const c = Math.cos(.7), n = Math.sin(.7), x = s.x, z = s.z; s.x = x * c - z * n; s.z = x * n + z * c; }
export const HOME = 4, LOOK = [{ kind: 'rock', a: '#5a3a28', b: '#a8744c' }, { kind: 'sea', a: '#0e3850', b: '#5f6f48', c: '#e8eef0', air: '#6db8e6', lights: 1 }, { kind: 'rock', a: '#51504e', b: '#8d857a' }, null, null, { kind: 'gas', a: '#8a6446', b: '#dcc09a', c: '#b2573a', air: '#c79a70', ring: [1.3, 1.75] }, { kind: 'ice', a: '#6e7c84', b: '#bcc8cc' }, { kind: 'rock', a: '#6b5a36', b: '#b39a58' }, { kind: 'ice', a: '#4d7890', b: '#a7cddb', air: '#7fc4e0' }, { kind: 'ice', a: '#6d5f5a', b: '#b8a79c' }];
export const SIZE = [19, 34, 24, 26, 26, 62, 15, 17, 48, 18];
export const holder = (s) => (s.gate ? 'Nobody knows who built it' : FAC[s.own][0]), tint = (s) => (s.own ? FAC[s.own][1] : INK);

// ---------- a course. legs: [x0, z0, x1, z1, hops (0: a gate, free)]
export const hops = (a, b, range) => Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / range - 1e-6));
export const course = (to, legs, more = {}) => { const n = legs.reduce((q, l) => q + l[4], 0), gate = legs.some((l) => !l[4]); return { to, legs, hops: n, cost: n * HOP, days: n * 2, gate, U: legs.reduce((q, l) => q + (l[4] || 1), 0), ...more }; };
export function trip(me, to, range, use = true) {
  const a = SYS[me], b = SYS[to], leg = (p, q) => [p.x, p.z, q.x, q.z, hops(p, q, range)], direct = course(to, [leg(a, b)]); if (!use) return direct; let best = direct;
  for (let i = 10; i < 13; i++) for (let j = 10; j < 13; j++) if (i !== j) { const p = SYS[i], q = SYS[j], l = []; if (i !== me) l.push(leg(a, p)); l.push([p.x, p.z, q.x, q.z, 0]); if (j !== to) l.push(leg(q, b)); const c = course(to, l); if (c.hops < best.hops || (use === 'only' && !best.gate)) best = c; } return best;
}
// the place on a course after u steps. out: x, z, up (0..1: the height of the hop), k (how long this hop is)
export function along(c, u, out) { let q = Math.min(u, c.U); for (const l of c.legs) { const n = l[4] || 1; if (q > n && l !== c.legs[c.legs.length - 1]) { q -= n; continue; } const f = clamp(q / n), s = q - Math.floor(Math.min(q, n - 1e-4)); out.x = mix(l[0], l[2], f); out.z = mix(l[1], l[3], f); out.up = l[4] ? 4 * s * (1 - s) * (l[5] ?? 1) : 0; out.k = Math.hypot(l[2] - l[0], l[3] - l[1]) / n; out.gate = !l[4]; return out; } return out; }

// the areas of control: [x, z, radius]. A place belongs to the nearest area, measured from its edge
export const AREA = [185, 265, 215, 200, 215, 300, 0, 175, 330, 270], CLOSED = { gfd: 1, mma: 1 };
export const areaOf = (x, z) => { let b = -1, m = 0; for (let i = 0; i < 10; i++) { if (!AREA[i]) continue; const d = (x - SYS[i].x) ** 2 + (z - SYS[i].z) ** 2 - AREA[i] ** 2; if (d < m) { m = d; b = i; } } return b; };
export const closed = (x, z) => { const i = areaOf(x, z); return i >= 0 && !!CLOSED[SYS[i].own]; };
const G = 61, STEP = 36, cx = (i) => (i % G - 30) * STEP, cz = (i) => (Math.floor(i / G) - 30) * STEP, cellOf = (s) => (Math.round(s.z / STEP) + 30) * G + Math.round(s.x / STEP) + 30;
// the shortest line on a net of points that keeps away from the star and, when safe, from closed space. Null: there is none
export function road(me, to, range, safe) {
  const a = SYS[me], b = SYS[to], shut = (x, z) => Math.hypot(x, z) < 95 || (safe && (closed(x, z) || closed(x + 26, z) || closed(x - 26, z) || closed(x, z + 26) || closed(x, z - 26))), clear = (p, q) => { const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 12); for (let i = 1; i < n; i++) if (shut(mix(p[0], q[0], i / n), mix(p[1], q[1], i / n))) return false; return true; };
  if (safe && closed(b.x, b.z)) return null; const s = cellOf(a), g = cellOf(b), D = new Float32Array(G * G).fill(1e9), F = new Int32Array(G * G).fill(-1), done = new Uint8Array(G * G), open = [s]; D[s] = 0;
  while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (D[open[i]] < D[open[k]]) k = i; const c = open.splice(k, 1)[0]; if (c === g) break; if (done[c]) continue; done[c] = 1; const X = c % G, Y = Math.floor(c / G); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = X + dx, y = Y + dy, n = y * G + x; if ((!dx && !dy) || x < 0 || y < 0 || x >= G || y >= G || done[n]) continue; if (n !== g && c !== s && shut(cx(n), cz(n))) continue; const d = D[c] + Math.hypot(dx, dy); if (d < D[n]) { if (D[n] > 1e8) open.push(n); D[n] = d; F[n] = c; } } }
  if (D[g] > 1e8) return null; const P = [[b.x, b.z]]; for (let c = F[g]; c >= 0 && c !== s; c = F[c]) P.unshift([cx(c), cz(c)]); P.unshift([a.x, a.z]); const Q = [P[0]]; for (let i = 0; i < P.length - 1;) { let j = P.length - 1; while (j > i + 1 && !clear(P[i], P[j])) j--; Q.push(P[j]); i = j; }
  // equal hops along the bent line
  const len = Q.slice(1).map((q, i) => Math.hypot(q[0] - Q[i][0], q[1] - Q[i][1])), L = len.reduce((x, y) => x + y, 0), n = Math.max(1, Math.ceil(L / range - 1e-6)), pt = (d) => { let i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const f = clamp(d / len[i]); return [mix(Q[i][0], Q[i + 1][0], f), mix(Q[i][1], Q[i + 1][1], f)]; }, legs = []; for (let i = 0; i < n; i++) legs.push([...pt(L * i / n), ...pt(L * (i + 1) / n), 1]);
  let bad = 0; for (const l of legs) { let q = 0; for (let k = 0; k <= 6; k++) if (closed(mix(l[0], l[2], k / 6), mix(l[1], l[3], k / 6))) q = 1; bad += q; } return course(to, legs, { bad, line: Q });
}

// ---------- things in space
export function star(r) {
  const g = new THREE.SphereGeometry(r, 48, 32), m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uG: { value: 1.35 } }, vertexShader: 'varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vO,vN,vP;uniform float uT,uG;${NOISE}void main(){float a=fb(vO*7.+uT*.02),b=n3(vO*46.+uT*.05),s=smoothstep(.30,.24,fb(vO*3.1+4.)),mu=max(dot(normalize(vN),normalize(cameraPosition-vP)),0.);vec3 c=mix(vec3(.42,.60,1.),vec3(.92,.97,1.),smoothstep(.25,.75,a*.8+b*.25))*(.55+.75*mu);c*=1.-.6*s;gl_FragColor=vec4(c*uG,1.);}` });
  const x = new THREE.Mesh(g, m); x.dispose = () => { g.dispose(); m.dispose(); }; x.u = m.uniforms; return x;
}
// a Precursor Gate, radius 1: a ring of old black blocks that nobody made for people
export function gateMesh() {
  const r = rng(29), l = [], M = new THREE.Matrix4(), N = 9; for (let i = 0; i < N; i++) { const a = i / N * TAU, w = TAU / N * (.86 + r() * .1), t = .10 + r() * .07, g = new THREE.TorusGeometry(1 + t * .5, t, 5, 9, w); l.push([g, M.clone().makeRotationZ(a).multiply(new THREE.Matrix4().makeScale(1, 1, 1.5 + r()))]); if (i % 3 === 1) l.push([new THREE.BoxGeometry(.34 + r() * .3, .09, .2), M.clone().makeRotationZ(a + w / 2).multiply(new THREE.Matrix4().makeTranslation(1.25, 0, 0))]); }
  const g = weld(l); for (const q of l) q[0].dispose(); const m = new THREE.MeshStandardMaterial({ color: '#6a6c74', roughness: .5, metalness: .3, flatShading: true }), x = new THREE.Mesh(g, m), e = new THREE.TorusGeometry(.985, .012, 6, 90), n = new THREE.MeshBasicMaterial({ color: '#cfd8e6' }); x.add(new THREE.Mesh(e, n)); x.dispose = () => { g.dispose(); m.dispose(); e.dispose(); n.dispose(); }; return x;
}
// rocks of the belt and of the two mining fields in one draw
export function belt(n, o = {}) {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, r = rng(5), v = V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + .28 * Math.sin(v.x * 5 + v.y * 3) + .2 * Math.cos(v.z * 7 + 1); P.setXYZ(i, v.x * k, v.y * k * .8, v.z * k); } g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: '#93887a', roughness: 1, flatShading: true }), I = new THREE.InstancedMesh(g, m, n), x = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V(), p = V();
  for (let i = 0; i < n; i++) { const f = i < n * .16 ? SYS[3 + (i % 2)] : null; if (o.put) o.put(p, r, i, n); else if (f) { const d = Math.sqrt(r()) * 58, a = r() * TAU; p.set(f.x + Math.cos(a) * d, (r() - .5) * 34, f.z + Math.sin(a) * d); } else { const a = r() * TAU, d = 475 + (r() + r() - 1) * 34; p.set(Math.cos(a) * d, (r() - .5) * 14, Math.sin(a) * d); } const k = f ? 3 + 8 * r() ** 3 : .9 + 2.6 * r() ** 4; s.setScalar(k * (o.scale || 1)); I.setMatrixAt(i, x.compose(p, q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), s)); }
  I.frustumCulled = false; I.dispose_ = I.dispose; I.dispose = () => { I.dispose_(); g.dispose(); m.dispose(); }; return I;
}
export function bodies(S, o = {}) {
  const small = o.small, w = { b: [], gates: [] }, add = (m) => { S.scene.add(m); S.keep(m); return m; }; w.star = add(star(o.star ?? 46)); w.glare = add(glare('#bcd4ff', o.glare ?? 620)); w.glare.material.uniforms.uG.value = o.shine ?? .8;
  SYS.forEach((s) => { if (s.gate) { if (o.gate === 0) return; const m = add(gateMesh()); m.scale.setScalar(o.gate || 30); m.position.set(s.x, o.gateUp || 0, s.z); w.gates.push(m); return; } const l = LOOK[s.i]; if (!l) { w.b.push(null); return; } const m = add(planet({ ...l, r: SIZE[s.i] * (o.size || 1), seed: s.i + 2, gain: .95 })); m.position.set(s.x, 0, s.z); m.rotation.set(.18, s.i, .12); w.b.push(m); });
  if (!o.nobelt) w.belt = add(belt(small ? 700 : 1900)); const l = new THREE.PointLight('#e8f0ff', o.lamp ?? 5, 0, 0); S.scene.add(l); S.L.sun.intensity = o.key ?? .7; S.L.fill.intensity = S.L.back.intensity = .3;
  // every world shows its lit side: the light comes from the star, and a little from the eye
  const v = V(), c = V(); w.light = (cam) => { for (let i = 0; i < 10; i++) { const m = w.b[i]; if (!m) continue; v.copy(m.position).negate().normalize(); c.copy(cam.position).sub(m.position).normalize(); m.userData.u.uSun.value.copy(v).addScaledVector(c, .75).normalize(); } }; return w;
}

// ---------- the map
const CSS = `.smap{background:none}.smap .card{position:absolute;display:grid;gap:4px;justify-items:start;text-shadow:0 0 8px #000,0 0 3px #000}.smap .card::before{content:'';position:absolute;inset:-60px -90px;background:radial-gradient(closest-side,#030508d9,#03050890 55%,#03050800);z-index:-1}.smap .card{isolation:isolate}.smap .card h3{font:500 54px/1.05 "Barlow Semi Condensed",Barlow,sans-serif;color:#fff}.smap .o{font-size:27px}.smap .w{font-size:27px;color:#d3dade}.smap .d{font-size:27px;color:${RED};font-weight:500}.smap .d:empty,.smap .w:empty,.smap .s:empty{display:none}
.smap .c{font:500 46px/1.1 "Barlow Semi Condensed",Barlow,sans-serif;color:#fff;margin-top:14px}.smap .s{font-size:26px;color:#d3dade}.smap .row{display:flex;gap:16px;margin-top:14px}.smap .row button,.smap .tabs button{font:500 30px/1 "Barlow Semi Condensed",Barlow,sans-serif;border:2px solid #e9eef0;padding:15px 30px 17px;color:#fff;background:#05080bcc;text-shadow:none}.smap .row button:hover,.smap .tabs button:hover{background:#e9eef0;color:#0a0d10}.smap button[hidden]{display:none}
.smap .tabs{position:absolute;display:flex;gap:12px}.smap .tabs button{border-color:#ffffff5c;color:#cfd7dc;padding:12px 22px 14px;font-size:27px}.smap .tabs button[aria-pressed=true]{border-color:#fff;background:#e9eef0;color:#0a0d10}
.smap .tank{position:absolute;display:flex;align-items:center;gap:7px;font-size:26px;text-shadow:0 0 8px #000}.smap .tank i{width:30px;height:20px;border:2px solid ${VIO};box-sizing:border-box}.smap .tank i.on{background:${VIO}}.smap .tank i.use{background:repeating-linear-gradient(115deg,${VIO} 0 4px,#0000 4px 9px)}.smap .tank b{font-weight:500;margin:0 10px 0 0}.smap .tank span{margin-left:10px;color:#d3dade}
.smap .hint{position:absolute;font-size:25px;color:#c5cdd2;text-shadow:0 0 8px #000}.smap .labels .nm{font:500 29px/1.05 "Barlow Semi Condensed",Barlow,sans-serif;color:#fff}.smap .labels .ow{font-size:23px}.smap .labels .hp{font:500 27px/1.05 "Barlow Semi Condensed",Barlow,sans-serif}.smap .labels .land{font:500 44px/1 "Barlow Semi Condensed",Barlow,sans-serif}.smap .labels .you{font:600 32px/1 "Barlow Semi Condensed",Barlow,sans-serif;color:#fff}.smap .labels .dg{font:500 25px/1.05 Barlow,sans-serif;color:${RED}}
.smap .labels .ctr{width:360px;margin-left:-180px;text-align:center}.smap .labels .rgt{width:420px;margin-left:-420px;text-align:right}`;
const style = (css, id) => { if (document.getElementById(id)) return; const s = document.createElement('style'); s.id = id; s.textContent = css; document.head.append(s); };
export const CARD = '<div class="card"><h3></h3><p class="o"></p><p class="w"></p><p class="d"></p><p class="c"></p><p class="s"></p><p class="row"><button data-a="go">Go</button></p></div><div class="tank"><b>Nevenite</b><i></i><i></i><i></i><i></i><i></i><span></span></div>';
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export { many };

// o: { cls, css, html, look, space, cam: { yaw, pit, d, at, min, max }, me, demo (the target of the film), tank, build(e), course(e, to), paint(e), pick(e, x, y) -> place or -1, move(e, t, dt) -> true when something moved, more: other buttons, tune(e) }
export async function chart(ctx, o) {
  style(CSS, 'wch-smap'); if (o.css) style(o.css, `wch-smap-${o.cls}`); const el = sheet(`smap s-${o.cls}`, (o.html || CARD).replace('<i></i>'.repeat(5), '<i></i>'.repeat((o.tank ?? TANK) / HOP))), S = space(ctx, o.look, o.space || { fov: 30, near: 5, env: .35 }), g = pen(el, ctx.small), lab = new Labels(el), FILM = o.film || 18; ctx.undo?.(() => S.free());
  const e = { ctx, el, S, g, lab, cam: S.cam, me: o.me ?? HOME, to: o.demo, hover: -1, tank: o.tank ?? TANK, trip: null, p: 0, g_: 0, auto: true, view: { yaw: o.cam.yaw, pit: o.cam.pit, d: o.cam.d, at: V(...(o.cam.at || [0, 0, 0])) }, x: 0, y: 0, ok: false, ship: { x: 0, z: 0, up: 0, k: 0, gate: false }, dirty: true, now: 0, st: {} };
  const PM = new THREE.Matrix4(), M = PM.elements, tmp = { x: 0, z: 0, up: 0, k: 0, gate: false };
  e.P = (x, y, z) => { const w = M[3] * x + M[7] * y + M[11] * z + M[15]; e.ok = w > 0; e.x = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w + 1) * W / 2; e.y = (1 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w) * H / 2; return e; };
  // size in screen parts of a length at a point
  e.px = (len, x, y, z) => len * H / (2 * Math.tan(S.cam.fov * Math.PI / 360) * Math.max(1, M[3] * x + M[7] * y + M[11] * z + M[15]));
  e.lift = o.lift ?? .22; e.path = (c, u0, u1, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; const n = Math.max(2, Math.ceil((u1 - u0) * 16)); g.setLineDash(dash || NONE); g.beginPath(); let pen_ = false; for (let i = 0; i <= n; i++) { along(c, mix(u0, u1, i / n), tmp); e.P(tmp.x, tmp.up * tmp.k * e.lift, tmp.z); if (e.ok) { pen_ ? g.lineTo(e.x, e.y) : g.moveTo(e.x, e.y); pen_ = true; } } g.stroke(); g.setLineDash(NONE); };
  e.stops = (c, u0, u1, col, r = 6) => { let u = 0; for (const l of c.legs) { const n = l[4] || 1; for (let i = 1; i <= n; i++) if (u + i > u0 + .01 && u + i <= u1 + .01) { e.P(mix(l[0], l[2], i / n), 0, mix(l[1], l[3], i / n)); if (e.ok) e.dot(e.x, e.y, r, col); } u += n; } };
  e.dot = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill(); }; e.ring = (x, y, r, col, w = 2) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }; e.seg = (a, b, c, d, col, w = 2) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  e.warn = (x, y, s = 13) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y + s * .8); g.lineTo(x - s, y + s * .8); g.closePath(); g.fillStyle = '#0a0506d0'; g.fill(); g.strokeStyle = RED; g.lineWidth = 3; g.stroke(); e.seg(x, y - s * .35, x, y + s * .2, RED, 3); e.dot(x, y + s * .5, 1.8, RED); };
  // a circle on the plane
  e.round = (x, z, r, col, w = 1.4, n = 96) => { g.beginPath(); let d = false; for (let i = 0; i <= n; i++) { e.P(x + Math.cos(i / n * TAU) * r, 0, z + Math.sin(i / n * TAU) * r); if (!e.ok) { d = false; continue; } d ? g.lineTo(e.x, e.y) : g.moveTo(e.x, e.y); d = true; } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  e.plan = () => { e.trip = e.to == null || e.to === e.me ? null : o.course ? o.course(e, e.to) : trip(e.me, e.to, o.range || 220); e.dirty = true; };
  e.can = () => e.trip && e.trip.cost <= e.tank;
  // the first touch ends the film and gives the ship to the visitor
  e.take = () => { if (!e.auto) return; if (e.g_ >= 1) { e.me = e.to; e.tank -= e.trip.cost; if (SYS[e.me].safe) e.tank = o.tank ?? TANK; e.to = null; e.plan(); } e.auto = false; e.go = -1; e.set = e.now; e.g_ = 0; };
  e.aim = (i) => { if (!e.auto && e.go >= 0) return; e.take(); if (i === e.me) return; e.to = i; e.set = e.now; e.p = .001; e.plan(); o.aim?.(e); refresh(); };
  const reset = () => { e.auto = true; e.me = o.me ?? HOME; e.to = o.demo; e.tank = o.tank ?? TANK; e.go = -1; e.g_ = e.p = 0; o.reset?.(e); e.plan(); }, go = () => { if (!e.auto && e.go >= 0) return; e.take(); if (!e.trip && e.tank < HOP) { reset(); refresh(); return; } if (!e.can()) return; e.go = e.now; refresh(); };
  const text = () => { const i = e.hover >= 0 ? e.hover : e.p > 0 && e.to != null ? e.to : e.me, s = SYS[i], c = i === e.to ? e.trip : i === e.me ? null : o.course ? o.course(e, i) : trip(e.me, i, o.range || 220), f = (q, t) => say($(el, q), t), go_ = $(el, '[data-a=go]'), run = e.g_ > 0 && e.g_ < 1; f('h3', s.name); f('.o', s.gate ? 'Precursor Gate. Nobody owns it.' : `${FAC[s.own][0]}${s.own === 'nmb' ? ': your employer' : ''}`); $(el, '.o').style.color = tint(s); f('.w', o.words?.(e, s, c) ?? s.what); f('.d', o.danger?.(e, s, c) ?? (s.bad ? `▲ ${s.bad}` : ''));
    if (i === e.me || (e.auto && i === e.to && e.g_ >= 1)) { f('.c', 'You are here'); f('.s', e.tank < HOP ? 'The tank is empty. Nobody helps you here.' : e.tank === (o.tank ?? TANK) ? (i !== (o.me ?? HOME) && SYS[i].safe ? 'They filled your tank.' : '') : `${e.tank} nevenite left`); } else { f('.c', `${many(c.hops, 'hop')}, ${c.cost ? `${c.cost} nevenite` : 'free'}`); f('.s', run ? 'On the way' : c.cost > e.tank ? `Too far. You have ${e.tank}.` : o.note?.(e, c) ?? (c.gate ? 'The gate part is free.' : '')); }
    say(go_, !e.trip && e.tank < HOP && !e.auto ? 'Start again' : 'Go'); go_.style.visibility = (i === e.to && c && !run && c.cost <= e.tank && !(e.auto && e.g_ >= 1)) || (!e.trip && e.tank < HOP) ? '' : 'hidden';
    const left = Math.floor((e.tank - (e.trip ? e.trip.cost * (e.auto || e.go >= 0 ? e.g_ : 0) : 0)) / HOP + .01), use = i >= 0 && c && c.cost <= e.tank && !(e.auto && e.g_ >= 1) ? Math.ceil(c.hops * (1 - (i === e.to ? e.g_ : 0)) - .01) : 0, b = el.querySelectorAll('.tank i'); b.forEach((q, k) => { const cl = k >= left ? '' : k >= left - use ? 'use' : 'on'; if (q._c !== cl) q.className = q._c = cl; }); f('.tank span', `${left * HOP} of ${o.tank ?? TANK}. One hop costs ${HOP}.`); o.text?.(e, s, c); };
  const cam = () => { const v = e.view, p = S.cam.position; if (o.place) o.place(e); else { p.set(Math.sin(v.yaw) * Math.cos(v.pit), Math.sin(v.pit), Math.cos(v.yaw) * Math.cos(v.pit)).multiplyScalar(v.d).add(v.at); S.cam.up.set(0, 1, 0); S.cam.lookAt(v.at); } S.cam.updateMatrixWorld(); PM.multiplyMatrices(S.cam.projectionMatrix, S.cam.matrixWorldInverse); };
  const paint = () => { wipe(g); lab.begin(); o.paint(e); lab.end(); text(); e.dirty = false; }, refresh = () => { e.dirty = true; if (e.began) paint(); };
  e.refresh = refresh; await o.build?.(e); e.plan();
  const find = (x, y) => { if (o.pick) return o.pick(e, x, y); let b = -1, d = 60; for (const s of SYS) { if (s.gate && o.nogate) continue; e.P(s.x, s.gate ? o.gateUp || 0 : 0, s.z); const q = Math.hypot(e.x - x, e.y - y) - (s.gate ? 14 : Math.min(60, e.px(SIZE[s.i], s.x, 0, s.z)) * .7); if (e.ok && q < d) { d = q; b = s.i; } } return b; };
  if (!ctx.small) { tap(el, (x, y) => { const i = find(x, y); if (i >= 0) e.aim(i); else o.miss?.(e, x, y); }); el.addEventListener('pointermove', (q) => { if (q.buttons) return; const b = el.getBoundingClientRect(), i = q.target.closest('button') ? -1 : find((q.clientX - b.left) / b.width * W, (q.clientY - b.top) / b.height * H); if (i !== e.hover) { e.hover = i; el.style.cursor = i >= 0 ? 'pointer' : ''; refresh(); } }); el.addEventListener('pointerleave', () => { if (e.hover >= 0) { e.hover = -1; refresh(); } });
    el.addEventListener('click', (q) => { const b = q.target.closest('[data-a]'); if (!b) return; const [k, a] = b.dataset.a.split(':'); if (k === 'go') go(); else { o.more[k](e, a); refresh(); } }); }
  let last = 0, leg = 0; const heard = [], hear = ear(o.cls === 'back' ? 'map-c3' : ''); reset();
  return { heard, scene: S.scene, cam: S.cam, el, loop: 0, still: o.still ?? 6, dispose() { S.free(); }, drag(x, y) { if (o.drag) o.drag(e, x, y); else { e.view.yaw -= x * 2.2; e.view.pit = clamp(e.view.pit + y * 1.5, o.cam.low ?? .15, 1.5); } e.dirty = true; }, zoom(k) { if (o.zoom) o.zoom(e, k); else e.view.d = clamp(e.view.d * k, o.cam.min ?? o.cam.d * .4, o.cam.max ?? o.cam.d * 1.4); e.dirty = true; },
    step(t, dt) { if (t < last - .001 && !(dt === 0 && t === 0 && last === 0)) reset(); last = e.now = t; e.dt = dt; const still = ctx.calm || dt === 0, p = e.p, q = e.g_;
      if (e.auto) { const x = t % FILM; e.p = ease(span(x, ...(o.plan || [1.2, 2.8]))); e.g_ = ease(span(x, ...(o.run || [7.5, FILM - 4]))); }
      else { e.p = still ? 1 : ease(span(t, e.set, e.set + .6)); if (e.go >= 0) { e.g_ = still ? 1 : ease((t - e.go) / Math.max(2.4, e.trip.U * 1.1)); if (e.g_ >= 1) { e.tank -= e.trip.cost; e.me = e.to; if (SYS[e.me].safe) e.tank = o.tank ?? TANK; e.to = null; e.go = -1; e.g_ = 0; e.plan(); } } }
      if (e.auto) hear(t, heard); const n = Math.floor(e.g_ * (e.trip?.U || 0) + .001); if (!p && e.p > 0) heard.push(['select', .4]); if (n > leg || (q > .9 && !e.g_ && !e.auto)) heard.push([HOP_SOUND[o.cls], clamp(2.8 / (e.trip?.U || 3), .4, .8)]); leg = n;
      if (p !== e.p || q !== e.g_) e.dirty = true; if (e.trip) along(e.trip, e.g_ * e.trip.U, e.ship); else { e.ship.x = SYS[e.me].x; e.ship.z = SYS[e.me].z; e.ship.up = 0; }
      if (o.move?.(e, t, dt)) e.dirty = true; if (e.dirty) cam(); e.began = true; if (e.dirty) paint(); } };
}
const NONE = [];
