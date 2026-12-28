// The light and the camera of the pier of Market Street, and the holes in your ship: the same for the drawing tool (guild-scenes.js) and for the ships that move live over the stored picture (guild-live.js)
import { THREE, addLights } from './stage.js'; import { WIDE } from './guild-hurt.js'; import { BERTH, EYE, OFF, pier } from './guild-ways.js'; import { PLACES } from './guild-data.js';
export const SUN = [-.42, .60, .58], KEY = 4.6, FILL = .9, SOOT = .55, LENS = 28 /* the camera of a repair */, PIER = { eye: EYE, look: pier(.62, 150, 60), fov: 40, near: 8, far: 3e5 };
export const tint = (L) => { L.fill.color.set('#7f9cc0'); L.fill.groundColor.set('#4a3828'); };
// the three lamps of a scene as space() of show-charts-kit.js sets them, for a scene that is made without it
export function sky(scene) { const L = addLights(scene, 16); L.sun.castShadow = false; L.sun.position.set(...SUN).normalize().multiplyScalar(1000); L.sun.intensity = KEY; L.fill.intensity = L.back.intensity = FILL; tint(L); return L; }
// warm on the deck, colder on the hulls. n: the berths that get their lamps
export const lamps = (scene, list = [1, 2, 3, 4]) => list.flatMap((n) => [[pier(BERTH[n] + .02, 175, 95), '#ffc98c', 7000, 420], [pier(BERTH[n] - .03, OFF + 130, 60), '#a8cdf2', 4200, 380]].map(([p, c, power, far]) => { const l = new THREE.PointLight(c, power, far, 1.6); l.position.set(...p); scene.add(l); return l; }));
// two more over the slip of the yard
export const slip = (scene) => [['#ffe6c4', 9000, pier(.90, OFF + 120, 90)], ['#bfe0ff', 5000, pier(.81, OFF + 110, 20)]].map(([c, power, p]) => { const l = new THREE.PointLight(c, power, 300, 1.6); l.position.set(...p); scene.add(l); return l; });
// what is broken: for each place of guild-data.js the balls of its hole. mods: the modules of the model. to(p): from the ship into the world, eye: of two that are the same, the one nearest to it breaks
export function holes(own, to, eye) {
  const rest = {}, at = {}, dist = (p) => Math.hypot(...p.map((x, i) => x - eye[i])); for (const m of own.u.mods || []) (rest[m.name] ??= []).push(m.p.toArray());
  const out = {}; for (const q of PLACES) { const l = rest[q.pin]; if (!l) continue; const near = [...l].sort((a, b) => dist(to(a)) - dist(to(b)))[0]; at[q.id] = near; if (q.hurt) out[q.id] = own.balls(near, (WIDE[q.id] || 4.5) + 9 * q.hurt, PLACES.indexOf(q) + 3); } return { balls: out, at };
}
