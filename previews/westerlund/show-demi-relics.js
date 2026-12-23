// Artifacts of the Demiurges, seen from near: one in your own gloves, one on the deck of a store room, one that fills the room. The generator is the one of the ruins (demi-form.js).
import { THREE, V, orbit, head, mix, rnd, clamp } from './show-sky-kit.js';
import { DARK, film, pulse, world, set } from './show-sky-gate-kit.js';
import { work, describe, workTags, put, extent, radii } from './demi-form.js';
import { shape } from './demi-draw.js';
import { family } from './show-demi.js';
import { Yard, assemble } from './yard.js';
import { hold, wornAll } from './show-rooms.js';
import { people } from './show-people.js';
import { blend } from './body-move.js';
import { ownArms } from './body-hands.js';

const DECK = -4.34, FAR = 'vec4 at(vec3 d){float x=fbm(d*3.+1.5*fbm(d*2.2+4.));return vec4(vec3(.10,.13,.19)*smoothstep(.34,.68,x)+vec3(.010,.012,.020),1.);}';
// a store room with two lamps on stands. The light of the room is low, so the work is the thing that you see
async function room(ctx, o = {}) {
  const S = set(ctx, DARK('vec3(.02,.022,.026)'), { fov: o.fov ?? 40, near: .03, sun: V(.2, .9, .3), lum: 0, env: .32 }), m = await import('./fleet-uic.js'), y = new Yard({ ...m.pal, brass: '#7f868c', brass2: '#5a6066' }, 27); hold(y); const G = wornAll(assemble(y, m.look, 5, 'uic')), u = G.userData; u.arm(); u.step(0, false); wornAll(G); S.scene.add(G); G.updateMatrixWorld(true); G.traverse((x) => { if (!x.isMesh) return; x.castShadow = false; if (x.renderOrder === -.5) x.visible = false; });
  S.bin.push({ dispose: () => { u.mend(); G.traverse((x) => { x.geometry?.dispose(); x.material?.userData?.u?.uAO?.value.dispose(); x.material?.userData?.first?.dispose(); x.material?.dispose?.(); }); } });
  const lamp = (c, k, p, to, shadow) => { const l = new THREE.SpotLight(c, k, 40, .75, .7, 1.7); l.position.set(...p); l.target.position.set(...to); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(ctx.small ? 1024 : 2048, ctx.small ? 1024 : 2048); l.shadow.bias = -.0015; l.shadow.camera.near = .5; } S.scene.add(l, l.target); return l; };
  const inner = new THREE.PointLight('#cfe0ff', 0, 14, 1.8); S.scene.add(inner); S.scene.add(new THREE.HemisphereLight('#9fb4d6', '#4a4038', .30)); return { S, G, lamp, inner, f: { scene: S.scene, cam: S.cam, trash: S.bin, t: 0 } }; }
const facts = (id, w) => ({ seed: id, name: w.name, text: describe(w), tags: workTags(w), work: w });
// a work as it lies on the deck: its lowest point is on the deck
const seat = (w, k) => { let y = Infinity; const R = radii(w, k); for (const b of w.blocks) y = Math.min(y, extent(put(b, w, R[b.j]), [0, 1, 0])[0]); return -y; };

const stand = (seed, o, view) => family(seed, 'artifact', async (ctx, id) => {
  const w = work(id, o), { S, lamp, inner, f } = await room(ctx, view), m = shape(S, w), L = w.len, h = seat(w, 1), h0 = seat(w, 0), c = orbit(S), low = w.size === 'crate' ? .42 : .25, C = V(view.x || 0, DECK + low + h, view.z || 0); m.x.position.copy(C); m.sky(world(S, FAR, { dense: 1 })); inner.position.copy(C);
  lamp('#ffe9cc', 60 + 11 * L, [C.x + 2.6, 5.0, C.z + 5.2], [C.x, C.y, C.z], true); lamp('#a9c4ff', 90, [C.x - 7, 3.2, C.z - 5.5], [C.x, C.y, C.z]);
  // two beams hold it off the deck
  const steel = new THREE.MeshStandardMaterial({ color: '#7d6a35', roughness: .7, metalness: .4 }); S.own(steel); for (const e of [-.24, .24]) S.mesh(new THREE.BoxGeometry(.18, low, L * .5), steel, V(C.x + e * L, DECK + low / 2, C.z));
  const crew = await people(f, 'uic', 'suit', 3), r = rnd(+id), at = view.men(L, r); f.trash.push(steel);
  const g = film(S, c, 40, 18, (t) => { f.t = t; const k = w.state === 'dead' ? 0 : pulse(t, 6, 14, 28, 36); m.x.position.y = C.y - h + mix(h0, h, k); m.open(k).glow(k * .8, mix(w.X[0], w.X.at(-1), (t % 7) / 7)); inner.intensity = k * L * 1.6; crew.begin(); at.forEach(([x, z, back], i) => { const X = C.x + x, Z = C.z + z, away = k * (back || 0); crew.put(X + Math.sign(x) * away, DECK, Z + Math.sign(z) * away, Math.atan2(-(C.z - Z), C.x - X), { dirt: i * .2 }); }); crew.end(); const [ya, pi, zo, up] = view.cam; c.set(V(C.x, DECK + (up ?? 1.3), C.z), ya + t * .003, pi, zo); });
  return { film: g, info: facts(id, w) }; });

// in your own gloves
const inHand = (seed) => family(seed, 'artifact', async (ctx, id) => {
  const w = work(id, { size: 'hand', state: 'awake', len: .21, mass: id === seed ? 'block' : undefined }), { S, lamp, inner } = await room(ctx, { fov: 42 }), m = shape(S, w), c = head(S, { wide: .5, tall: .4 }), hands = await ownArms('uic', { r: { p: [.105, -.03, .0], d: [-.35, .12, -.92], n: [-1, .15, .05], grip: .42 }, l: { p: [-.105, -.03, .0], d: [.35, .12, -.92], n: [1, .15, .05], grip: .42 } }); S.bin.push(hands); hands.position.set(0, -.045, -.46); S.cam.add(hands);
  const E = V(-3, DECK + 1.72, 1.5); m.sky(world(S, FAR, { dense: 1 })); S.scene.remove(m.x); S.cam.add(m.x); m.x.position.set(0, -.03, -.47); S.scene.add(S.cam); S.scene.remove(inner); S.cam.add(inner); inner.position.set(0, -.08, -.40); inner.distance = 2; lamp('#ffe9cc', 60, [E.x + 2.2, 2.6, E.z - 1.0], [E.x + .3, E.y - .2, E.z - .5], true); lamp('#a9c4ff', 26, [E.x - 3, 1.4, E.z - 2.5], [E.x, E.y - .2, E.z - .4]);
  const g = film(S, c, 36, 17, (t) => { const k = pulse(t, 5, 13, 25, 33); m.open(k).glow(k * .9, mix(w.X[0], w.X.at(-1), (t % 7) / 7)); inner.intensity = k * .05; m.x.rotation.set(.35 + .05 * Math.sin(t * .4), 1.0 + .35 * Math.sin(t * .23), .1 * Math.sin(t * .31)); c.set(E, -.35 + .01 * Math.sin(t * .5), -.30 + .008 * Math.sin(t * .7)); });
  return { film: g, info: facts(id, w) }; });

export const relics = { id: 'relics', group: 'world', name: 'Artifacts of the Demiurges', brief: 'What a ship can take home. A small work does the same as a large one: something goes in, and something else comes out.', dirs: { c: 'In the hand', l: 'On the deck', a: 'Fills the room' },
  versions: {
    c1: ['In your hands', 'It has no weight for a moment when it opens. Then it has all of it again.', inHand('3')],
    l1: ['Do not stand in front', 'Three metres long. The team learned in one day which side is the front.', stand('24', { size: 'crate', state: 'awake', mass: 'wedge', len: 3.4 }, { cam: [.62, .10, 7.2, 1.25], men: (L) => [[-2.6, 1.6, .6], [2.9, 1.3, .8], [-1.2, -2.7, .3]] })],
    a1: ['The whole hold', 'They took it in through the wall. It is not known how it will leave.', stand('31', { size: 'hangar', state: 'half', len: 13 }, { fov: 52, x: 0, cam: [1.10, .07, 14.6, 2.4], men: () => [[-3.0, 5.0, 0], [4.6, 3.9, 0], [8.2, -2.2, .4]] })],
  } };

// ---------- the crew member
const aboard = (name, view) => async (ctx) => { const { S, lamp, f } = await room(ctx, { fov: 34 }), c = orbit(S), k = await people(f, 'dem', name, 1), crew = await people(f, 'uic', 'suit', 2), X = view.x ?? 0, Z = view.z ?? 0; lamp('#ffe9cc', 150, [X + 3.4, 4.6, Z + 4.4], [X, DECK + 1.2, Z], true); lamp('#a9c4ff', 90, [X - 4.5, 3.6, Z - 4], [X, DECK + 1.3, Z]);
  const V0 = .8 / 1.15; return film(S, c, 30, view.still ?? 10, (t) => { f.t = t; const go = view.walk ? clamp(t / 1.5) * (1 - clamp((t - 18) / 1.5)) : 0, d = view.walk ? Math.min(t, 18.8) * V0 : 0; k.begin(); const Q = k.fig.clips, W = (d / 1.24) % 1, still = Q.stand[1](0, k.S); k.put(X - (view.walk || 0) + d, DECK, Z, view.yaw ?? 0, { pose: go > 0 ? blend(still, Q.walk[1](W, k.S), go) : still }); k.end(); crew.begin(); view.men.forEach(([x, z]) => crew.put(X + x, DECK, Z + z, Math.atan2(z, -x), {})); crew.end(); const [ya, pi, zo, up] = view.cam; c.set(V(X + (view.look ?? 0), DECK + up, Z), ya + t * .004, pi, zo); }); };
export const keeper = { id: 'keeper', group: 'world', name: 'The Keeper', brief: 'A mind that the Demiurges made. It was asleep in a ruin, and it comes only at the end of a long quest. It chooses a station and works there. It does not speak, and nobody knows what it was made for.', dirs: { c: 'Keeper', l: 'Porter', a: 'Warden' },
  versions: {
    c1: ['It came aboard', 'Three blocks round the opening in its head. You see the wall behind it.', aboard('keeper', { men: [[-1.6, -1.5], [2.3, -1.9]], yaw: -1.15, cam: [.10, .0, 4.3, 1.2] })],
    l1: ['The Porter', 'Broad, with four blocks in the head. It carries what four people cannot, and it puts it down where it wants.', aboard('porter', { men: [[2.0, -1.2], [-2.4, -2.0]], yaw: 0, walk: 6.9, still: 9.9, cam: [.75, .02, 4.6, 1.2] })],
    a1: ['The Warden', 'Tall, with a slot in the head. It stands at the reactor since we took it in.', aboard('warden', { men: [[-1.9, .5], [1.9, -1.7]], yaw: -1.4, cam: [-.12, -.02, 4.5, 1.24] })],
  } };
