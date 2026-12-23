// The other ship and what the player knows of it. In sight: the ship. Sight lost: the ship dissolves at its last place into a sensor picture
// (points of its hull) that stays there, gets weaker and tells its age. Sight again: the ship comes back the same way. Nothing here shows a
// place that the player cannot see: while the ship is not in sight, the model and the camera stay at the last known place (at).
import * as THREE from 'three';

const IN = 1.1, OUT = .8, N = 7000, P = new THREE.Vector3(), M = new THREE.Matrix4();
export class Ghost {
  constructor(scene, ship, host) {
    this.G = ship.G; this.len = ship.len; this.at = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.f = 0; this.has = this.hide = this.held = false; this.now = null; this.truth = new THREE.Vector3(); this.turn = new THREE.Quaternion();
    // points of the hull, in the space of the ship
    const hulls = []; let all = 0; this.G.updateMatrixWorld(true); M.copy(this.G.matrixWorld).invert();
    this.G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material?.colorWrite !== false && !o.material?.transparent && o.geometry.attributes.position) { hulls.push(o); all += o.geometry.attributes.position.count; } });
    const every = Math.max(1, Math.floor(all / N)), pos = []; let k = 0;
    for (const o of hulls) { const a = o.geometry.attributes.position, m = M.clone().multiply(o.matrixWorld); for (; k < a.count; k += every) { P.fromBufferAttribute(a, k).applyMatrix4(m); pos.push(P.x, P.y, P.z); } k -= a.count; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#7fc4e8', size: 1.3, sizeAttenuation: false, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 4; this.pts.visible = false; scene.add(this.pts);
    this.tag = document.createElement('p'); Object.assign(this.tag.style, { position: 'absolute', left: '0', top: '0', margin: '0', font: '500 22px "Barlow Semi Condensed",sans-serif', color: '#a9dcf2', textShadow: '0 0 6px #000,0 0 12px #000', whiteSpace: 'nowrap', pointerEvents: 'none', display: 'none' }); host.append(this.tag);
  }
  // the parts of the model that can dissolve. The depth-first meshes go off while it does: they would leave black where the hull is gone
  fade(f) {
    this.G.traverse((o) => { const m = o.material; if (!m) return; if (m.colorWrite === false) { o.userData.was ??= o.visible; o.visible = f >= 1 && o.userData.was; return; } for (const x of [m].flat()) { if (!x.userData.sight) { x.userData.sight = { a: x.alphaHash, o: x.opacity }; if (!x.transparent) { x.alphaHash = true; x.needsUpdate = true; } } x.opacity = x.userData.sight.o * f; } });
  }
  // the fight moves the model to its true place before each picture, and this takes it back
  real() { if (!this.held) return; this.held = false; this.G.position.copy(this.truth); this.G.quaternion.copy(this.turn); this.G.updateMatrixWorld(true); }
  hold() { if (this.held || !this.hide) return; this.held = true; this.truth.copy(this.G.position); this.turn.copy(this.G.quaternion); this.G.position.copy(this.at); this.G.quaternion.copy(this.q); this.G.updateMatrixWorld(true); }
  reset() { this.real(); this.has = this.hide = false; this.f = 0; this.now = null; this.pts.visible = false; this.tag.style.display = 'none'; }
  // vis: the player sees it now. now: the clock of the picture, seen: the clock of the fight. film: for the place of the words
  set(vis, now, seen, film, blind) {
    this.real(); const dt = this.now == null ? Infinity : Math.min(.1, Math.abs(now - this.now)); this.now = now;
    const f = this.f = vis ? Math.min(1, this.f + dt / IN) : Math.max(0, this.f - dt / OUT), G = this.G;
    if (vis) { this.at.copy(G.position); this.q.copy(G.quaternion); this.has = true; this.seen = seen; } else if (!this.has && blind) { this.at.set(...blind); this.q.copy(G.quaternion); } // never seen: the camera looks where the player supposes it
    this.hide = !vis && (this.has || !!blind); this.hold();
    G.visible = vis || this.has && f > 0; if (G.visible) this.fade(f);
    const p = this.pts, on = p.visible = this.has && f < 1, age = Math.max(0, seen - this.seen) || 0;
    if (on) { if (!vis) { p.position.copy(this.at); p.quaternion.copy(this.q); } p.material.opacity = (1 - f) ** 3 * (.1 + .32 * Math.exp(-age / 30)); p.updateMatrixWorld(); }
    const words = !vis && this.has; this.tag.style.display = words ? '' : 'none';
    if (words) { P.copy(this.at); P.y += this.len * .16; const s = film.screen(P, [0, 0, 0]), t = age < 1 ? 'Last seen just now' : `Last seen ${Math.round(age)} s ago`; if (this.tag.textContent !== t) this.tag.textContent = t; this.tag.style.transform = `translate(${Math.round(s[0])}px,${Math.round(s[1])}px) translate(-50%,-100%)`; }
  }
  free() { this.real(); this.fade(1); this.G.traverse((o) => { if (o.userData.was != null) { o.visible = o.userData.was; delete o.userData.was; } for (const x of [o.material || []].flat()) { const w = x.userData.sight; if (!w) continue; if (x.alphaHash !== w.a) { x.alphaHash = w.a; x.needsUpdate = true; } delete x.userData.sight; } }); this.G.visible = true; this.pts.removeFromParent(); this.pts.geometry.dispose(); this.pts.material.dispose(); this.tag.remove(); }
}
