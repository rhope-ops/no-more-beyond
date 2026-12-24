// The interface "In the place" on the screen: where the eye flies, where the words stand, the lines between them. The numbers come from one-place.js; the words themselves from one-look.js
//   goal(e, user)     where the eye wants to stand: { at, yaw, pit, d }. All points of P.must(sel) are in the picture, and the text of the chosen thing has room
//   settle(e, user)   finds a place for each word at the end of the flight. Call it when the choice, the size, the fonts or the hand of the player changed something
//   hold(e)           puts the words on their places, once for each picture. draw(e) draws the lines
//   balls(node, n)    a hull as a chain of balls in the world, so that words can keep off it. balls.far: its farthest points, for the camera. balls.skin: points on its metal. down(node, x, z): the point of a hull under a point
import { THREE, W, H, V, clamp } from './show-charts-kit.js';
import { onSheet, lay, perPx, aim, full } from './one-look.js';
import { TUNE, frame, spread, rows, tie } from './one-place.js';
const A = V(), B = V(), C = V(), R = V(), U = V(), F = V(), eye = new THREE.PerspectiveCamera(), rad = Math.PI / 180, ray = new THREE.Raycaster();
// the sizes of TUNE for the style sheet
export const dress = (el) => { for (const k in TUNE.px) el.style.setProperty(`--${k}`, `${TUNE.px[k]}px`); el.style.setProperty('--leaf', `${TUNE.leaf}px`); el.style.setProperty('--shade', TUNE.shade); };
export const window3 = () => [(W - full[0]) / 2, (H - full[1]) / 2, (W + full[0]) / 2, (H + full[1]) / 2];
// px of the sheet for a box of the page, also when the sheet is scaled
const boxOf = (el, x) => { const a = el.getBoundingClientRect(), z = a.width / W || 1, b = x.getBoundingClientRect(); return [(b.left - a.left) / z, (b.top - a.top) / z, (b.right - a.left) / z, (b.bottom - a.top) / z]; };
const place = (cam, c) => { cam.position.set(Math.sin(c.yaw) * Math.cos(c.pit), Math.sin(c.pit), Math.cos(c.yaw) * Math.cos(c.pit)).multiplyScalar(c.d).add(c.at); cam.lookAt(c.at); cam.near = Math.max(2, c.d * .01); };
export function goal(e, user) {
  const { P, m, el } = e, n = P.near(m.sel), yaw = n.yaw + user.yaw, pit = clamp(n.pit + user.pit, -.2, 1.5), [x0, y0, x1, y1] = window3(), q = [...P.must(m.sel), ...(e.extra || []).map((id) => [P.at(id), P.size(id) + 10])], w = m.time ? e.walls?.time : null;
  F.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)); R.set(Math.cos(yaw), 0, -Math.sin(yaw)); U.crossVectors(F, R);
  const pts = q.map(([p, r]) => ({ x: p.dot(R), y: p.dot(U), z: p.dot(F), r: r || 0 })), z0 = pts.reduce((s, p) => s + p.z, 0) / pts.length; for (const p of pts) p.z -= z0;
  const room = m.wide ? 0 : TUNE.leaf + 200, f = H / 2 / Math.tan((P.fov || 30) * rad / 2), free = [x0 + 90, y0 + (m.blocks ? 246 : 190), Math.max(x0 + 700, x1 - 210 - room), Math.min(w ? w[1] - (m.wide ? 330 : 40) : y1 - 150, y1 - 150)], s = frame(pts, { f, free, near: n.d || 0 });
  return { at: V().addScaledVector(R, s.x).addScaledVector(U, s.y).addScaledVector(F, z0), yaw, pit, d: s.d * user.z, side: free[2] + 50 };
}

const slant = (cam, kind) => { cam.matrixWorld.extractBasis(R, U, F); const [a, b] = TUNE.tilt[kind]; return { right: R.clone(), down: U.clone().negate(), a, b }; }, dirs = (s, P) => { B.copy(P.u).multiplyScalar(s.a).add(s.right).normalize(); C.copy(P.v).multiplyScalar(s.b).add(s.down).normalize(); };
// the canvas for the lines covers the whole window and not only the sheet
function paper(e) { const [x0, y0, x1, y1] = window3(), c = e.g.canvasEl, k = e.k0 ??= c.width / W, w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.style.cssText = `position:absolute;left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;pointer-events:none`; e.g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); }
export const clean = (e) => { const [x0, y0, x1, y1] = window3(); e.g.clearRect(x0, y0, x1 - x0, y1 - y0); };
export function settle(e, user) {
  paper(e);
  const { el, P, m } = e, cam = P.S.cam, [x0, y0, x1, y1] = window3(), E = TUNE.edge, walls = [];
  el.style.setProperty('--x', `${-x0}px`); el.style.setProperty('--y', `${-y0}px`);
  e.walls = {}; for (const x of el.querySelectorAll('.fix>*,.body>header,.body>.time')) { const b = boxOf(el, x); if (b[2] > b[0]) { walls.push(b); if (x.classList.contains('time')) e.walls.time = b; } }
  const aimed = () => { const g = e.goal = goal(e, user); eye.copy(cam); place(eye, g); aim(eye, P.fov || 30, el.parentNode); eye.updateMatrixWorld(); return g; }; let g;
  // no other world or station lies behind the text of the chosen thing or behind the menu: such a thing gets its place in the free part too, and the eye goes back a little
  const still = !user.yaw && !user.pit && user.z === 1; if (still || e.extraFor !== m.sel) { e.extra = []; e.extraFor = m.sel; } g = aimed();
  if (P.route && still) { const big = e.pins.find((x) => x.classList.contains('leaf')), zone = [[g.side - 70, y0 + 40, g.side + TUNE.leaf + 90, y0 + 130 + (big?.offsetHeight || 0)], ...walls]; for (let i = 0; i < m.items.length; i++) { const hid = m.items.filter((q) => q.id !== m.sel && !e.extra.includes(q.id)).filter((q) => { const p = P.at(q.id), [x, y, ok] = onSheet(eye, p), r = P.size(q.id) / perPx(eye, p); return ok && zone.some((b) => x + r > b[0] && x - r < b[2] && y + r > b[1] && y - r < b[3]); }); if (!hid.length) break; e.extra.push(...hid.map((q) => q.id)); g = aimed(); } }
  const balls = (P.balls?.() || []).map(([p, r, w]) => { const [x, y, ok] = onSheet(eye, p); return ok ? [x, y, r / perPx(eye, p), w ?? 1] : null; }).filter(Boolean), lines = [], words = [], way = m.sel !== 'me' && P.route?.(m.sel); if (way) lines.push({ l: way.filter((_, i) => i % 6 === 0).map((p) => onSheet(eye, p)).filter((q) => q[2]), w: 5 }); for (const l of P.soft?.() || []) lines.push({ l: l.map((p) => onSheet(eye, p)).filter((q) => q[2]), w: .06 });
  for (const x of e.pins) {
    const id = x.dataset.pin, big = x.classList.contains('leaf'), p = P.at(id), [sx, sy] = onSheet(eye, p), k = perPx(eye, p), s = slant(eye, big ? 'leaf' : 'label'), w = x.offsetWidth, h = x.offsetHeight, r = P.size(id) / k; dirs(s, P); const c = [[0, 0], [w, 0], [0, h], [w, h]].map(([i, j]) => onSheet(eye, A.copy(p).addScaledVector(B, i * k).addScaledVector(C, j * k)));
    words.push({ id: `${big ? '*' : ''}${id}`, x: sx, y: sy, r, box: [Math.min(...c.map((q) => q[0])) - sx, Math.min(...c.map((q) => q[1])) - sy, Math.max(...c.map((q) => q[0])) - sx, Math.max(...c.map((q) => q[1])) - sy], big, must: big || x.classList.contains('must'), first: x.classList.contains('tell'), home: big ? [Math.min(g.side, (walls.find((b) => b[0] > g.side)?.[0] ?? x1) - TUNE.air - 6 - (Math.max(...c.map((q) => q[0])) - Math.min(...c.map((q) => q[0])))), y0 + 74] : null, fast: big, /* the facts stand at one place on each screen, so two things can be compared */ rank: +x.dataset.rank || 0 });
  }
  // the parts of the other hull stand in two rows, between the blocks of the ships and the text
  const row = m.blocks ? words.filter((q) => !q.big && !q.first) : [], block = m.blocks ? words.filter((q) => m.blocks[q.id]) : []; /* the blocks of the ships have one place each */ const hull = row.length ? P.hull().map(([p, r]) => { const [, y] = onSheet(eye, p), k = r / perPx(eye, p); return [y - k, y + k]; }) : [];
  e.spots = spread(words.filter((q) => !row.includes(q) && !block.includes(q)), { free: [x0 + E, y0 + E, x1 - E, y1 - E], walls, balls, lines, rim: E - 6 }); for (const q of block) { const X = x0 + 60, Y = y0 + m.blocks[q.id]; e.spots.set(q.id, { x: X - q.box[0], y: Y - q.box[1], rect: [X, Y, X + q.box[2] - q.box[0], Y + q.box[3] - q.box[1]], hide: false, edge: false }); } if (row.length) { const big = e.spots.get(words.find((q) => q.big)?.id), side = big?.rect?.[0] ?? g.side; for (const [k, q] of rows(row, { left: Math.max(...block.map((q) => e.spots.get(q.id).rect[2])) + 30, right: side - 24, top: Math.min(...hull.map((h) => h[0])), bottom: Math.max(...hull.map((h) => h[1])) })) e.spots.set(k, q); }
  for (const x of e.pins) { const big = x.classList.contains('leaf'), id = x.dataset.pin, q = e.spots.get(`${big ? '*' : ''}${id}`), p = P.at(id), [sx, sy] = onSheet(eye, p); q.dx = q.x - sx; q.dy = q.y - sy; x.classList.toggle('mark', q.hide); x.classList.toggle('far', !!q.edge && !big); }
}
export function hold(e) {
  const { P } = e, cam = P.S.cam; if (!e.spots) return; for (const x of e.pins) {
    const big = x.classList.contains('leaf'), id = x.dataset.pin, q = e.spots.get(`${big ? '*' : ''}${id}`); if (!q) continue; const p = P.at(id), [sx, sy, ok] = onSheet(cam, p);
    if (q.hide || (q.edge && !big)) { const t = q.hide ? `translate(${((q.edge ? q.edge[0] : sx) - 20).toFixed(1)}px,${((q.edge ? q.edge[1] : sy) - 20).toFixed(1)}px)` : `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; x.style.visibility = ok || q.edge ? '' : 'hidden'; if (x._t !== t) x.style.transform = x._t = t; continue; }
    const s = slant(cam, big ? 'leaf' : 'label'), k = perPx(cam, p); dirs(s, P); lay(x, cam, p, B, C, k, q.dx, q.dy);
  }
}

const ring = (g, x, y, r, w, col) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }, disc = (g, x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); }, line = (g, a, b, w, col) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
// the way of the ship, with an arrow at its end. It goes behind the worlds
function way(e, g) {
  const { P, m } = e, cam = P.S.cam, L = P.route(m.sel), a = e.spot('me'), b = e.spot(m.sel), stop = P.size(m.sel) / perPx(cam, P.at(m.sel)) + 14, hid = P.balls().map(([p, r]) => { const s = onSheet(cam, p); return [s[0], s[1], r / perPx(cam, p), cam.position.distanceTo(p), r]; }); let on = false, last = null, was = null; g.beginPath(); for (const p of L) { const q = onSheet(cam, p), d = cam.position.distanceTo(p); if (!q[2] || Math.hypot(q[0] - a[0], q[1] - a[1]) < 20 || Math.hypot(q[0] - b[0], q[1] - b[1]) < stop || hid.some((h) => { const o = Math.hypot(q[0] - h[0], q[1] - h[1]) / h[2]; return o < 1.02 && d > h[3] - h[4] * Math.sqrt(Math.max(0, 1 - o * o)); })) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); if (on) { was = last; } last = q; on = true; }
  g.lineWidth = 2.5; g.strokeStyle = '#ffffffd8'; g.setLineDash([12, 9]); g.stroke(); g.setLineDash([]); if (was && last) { const t = Math.atan2(last[1] - was[1], last[0] - was[0]); g.beginPath(); for (const s of [2.6, 0, -2.6]) g.lineTo(last[0] + (s ? Math.cos(t + s) * 17 : 0), last[1] + (s ? Math.sin(t + s) * 17 : 0)); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); }
}
export function draw(e) {
  const { g, P, m } = e, cam = P.S.cam; if (!e.spots) return; if (P.route && m.items.find((q) => q.id === m.sel && !q.me)) way(e, g); const ink = `rgba(255,255,255,${.75 * e.calm})`;
  for (const x of e.pins) { const big = x.classList.contains('leaf'), id = x.dataset.pin, q = e.spots.get(`${big ? '*' : ''}${id}`), [sx, sy, ok] = e.spot(id), r = P.size(id) / perPx(cam, P.at(id)), bad = x.classList.contains('bad'), col = bad ? '#ff8d7d' : '#fff'; if (!q || x.classList.contains('tell')) continue;
    if (q.edge) { const t = q.edge[2], R2 = q.rect, [ax, ay] = R2 ? [Math.cos(t) < 0 ? R2[0] + 14 : R2[2] - 14, (R2[1] + R2[3]) / 2] : q.edge; /* the arrow stands at its word */ g.beginPath(); for (const s of [2.5, 0, -2.5]) g.lineTo(ax + (s ? Math.cos(t + s) * 18 : Math.cos(t) * 6), ay + (s ? Math.sin(t + s) * 18 : Math.sin(t) * 6)); g.closePath(); g.fillStyle = col; g.fill(); continue; } if (!ok) continue;
    if (big) { const R0 = Math.max(9, r + 8), D = [sx + q.dx - q.x, sy + q.dy - q.y]; ring(g, sx, sy, R0, 2.5, '#fff'); if (R0 < 14) disc(g, sx, sy, 3.5, '#fff'); if (e.calm > .02) { let end = tie(q.rect.map((v, i) => v + D[i % 2]), sx, sy, true); if (q.rect[0] + D[0] > sx) end = [sx + q.dx - 10, sy + q.dy + TUNE.px.name * .55]; /* the name begins there, the corner of a slanted text does not */ if (m.blocks) { /* along the hull, and then up to the name, so that it crosses no word */ const X = end[0] - 8; g.beginPath(); g.moveTo(sx + R0, sy); g.lineTo(X, sy); g.lineTo(X, end[1]); g.lineTo(X + 14, end[1]); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,255,255,${e.calm})`; g.stroke(); continue; } const t = Math.atan2(end[1] - sy, end[0] - sx), d = Math.hypot(end[0] - sx, end[1] - sy); if (d > R0 + 12) line(g, [sx + Math.cos(t) * R0, sy + Math.sin(t) * R0], [end[0] - Math.cos(t) * 8, end[1] - Math.sin(t) * 8], 2.5, `rgba(255,255,255,${e.calm})`); } continue; }
    if (q.hide) { disc(g, sx, sy, 5, col); ring(g, sx, sy, 11, 1.5, ink); continue; } if (m.dots) disc(g, sx, sy, 4.5, col);
    const R1 = q.rect, w = R1[2] - R1[0], h = R1[3] - R1[1], X = sx + q.dx, Y = sy + q.dy, nx = clamp(sx, X, X + w), ny = clamp(sy, Y, Y + h), d = Math.hypot(nx - sx, ny - sy), r1 = m.dots ? 6 : r + 5; if (d > r1 + 18) { const t = Math.atan2(ny - sy, nx - sx); line(g, [sx + Math.cos(t) * r1, sy + Math.sin(t) * r1], [nx - Math.cos(t) * 6, ny - Math.sin(t) * 6], 1.5, `rgba(255,255,255,${.5 * e.calm})`); } }
}

export function balls(node, n = 9) {
  node.updateMatrixWorld(true); const box = new THREE.Box3(), at = [], p = V(), inv = node.matrixWorld.clone().invert(), M = new THREE.Matrix4(), mesh = []; node.traverse((x) => { if (x.isMesh && x.visible && x.geometry.attributes.mat) mesh.push(x); }); for (const x of mesh) { M.multiplyMatrices(inv, x.matrixWorld); const a = x.geometry.attributes.position, s = Math.max(1, Math.floor(a.count / 4000)); for (let i = 0; i < a.count; i += s) { p.fromBufferAttribute(a, i).applyMatrix4(M); at.push(p.clone()); box.expandByPoint(p); } }
  const far = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) { if (!x && !y && !z) continue; let top = -Infinity, best = null; for (const q of at) { const d = q.x * x + q.y * y + q.z * z; if (d > top) { top = d; best = q; } } far.push([best.clone().applyMatrix4(node.matrixWorld), 0]); }
  const L = (box.max.x - box.min.x) / n, k = node.matrixWorld.getMaxScaleOnAxis(), out = []; for (let i = 0; i < n; i++) { const l = at.filter((q) => q.x >= box.min.x + i * L && q.x <= box.min.x + (i + 1) * L); if (!l.length) continue; const y = l.map((q) => q.y).sort((a, b) => a - b), a = y[Math.floor(y.length * .04)], b = y[Math.floor(y.length * .96)]; out.push([V(box.min.x + (i + .5) * L, (a + b) / 2, 0).applyMatrix4(node.matrixWorld), Math.max(L / 2, (b - a) / 2) * k]); } out.far = far; out.skin = at.map((q) => q.clone().applyMatrix4(node.matrixWorld)); return out;
}
// the first metal under a point of the hull, seen from above; the point itself when there is none. All in the space of the ship
export function down(node, x, z, top) { node.updateMatrixWorld(true); const a = V(x, top, z).applyMatrix4(node.matrixWorld), b = V(x, -top, z).applyMatrix4(node.matrixWorld); ray.set(a, b.clone().sub(a).normalize()); const h = ray.intersectObject(node, true).find((q) => q.object.isMesh && q.object.geometry.attributes.mat); return h ? h.point.clone() : null; }
