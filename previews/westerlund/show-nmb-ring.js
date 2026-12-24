// Three stations of No More Beyond as a small ringworld, on the page (World tab). Each film has three places of the eye: the whole station, the inside from the axis, and near from a small ship.
// The shapes: works-nmb-ring.js. The light, the land and the air: nmb-ring-land.js. A choice of the Maintainer: nothing here is in the live stations.
import { THREE, V, stage, clamp, mix } from './show-sky-kit.js';
import { DARK, world, open } from './show-sky-gate-kit.js';
import { stationSlow, R, NAMES, HEART, CROWN, SHORE } from './works-nmb-ring.js';
import { paint, chart, freeCharts } from './nmb-ring-land.js';

const TURN = Math.PI * 2 / 240, SHOT = 14, rest = () => new Promise((r) => setTimeout(r)); // one turn in 4 minutes; seconds of each place of the eye
const C = (x, k) => { const c = new THREE.Color(x); return V(c.r, c.g, c.b).multiplyScalar(k); };
// the places of the eye: pos, look at, roll, field of view, near, light of the picture. The eye moves from the first to the second place
const LOOK = {
  a: { core: V(0, 0, 0), ball: 230, star: V(-.86, .52, .20), coreC: C('#fff0de', 1.55), starC: C('#dfe9ff', 1.9), hot: C('#ffdcae', 14), spin: .3, world: 'orb(c,d,vec3(.25,-.36,-.90),.30,vec3(-.86,.52,.20),vec3(.010,.015,.026),vec3(.026,.026,.034),vec3(.10,.22,.42),7.);',
    shots: [{ p: [V(9500, 24500, 42500), V(7500, 24500, 43000)], at: V(0, 1500, 0), fov: 29.5, near: 1000, roll: -.07, ship: [V(-3800, 4200, 18200), V(-.95, .08, -.25)] },
      { p: [V(5600, 3300, 6200), V(5200, 3300, 6500)], at: V(-9000, 300, 1200), fov: 60, near: 60, ship: [V(-4300, 700, 6300), V(-.6, 0, -.8)] },
      { p: [V(600, -400, 13150), V(300, -350, 13150)], at: V(600 - 5050, -400 + 5200, 13150 - 6200), fov: 85, near: 12, up: V(0, 0, -1), ship: [V(-8725, 300, 9770), V(-.75, .1, -.66)] }] },
  b: { core: V(0, CROWN.sun, 0), ball: 260, star: V(-.84, .34, .42), coreC: C('#ffeed8', 1.75), starC: C('#dfe9ff', 1.8), hot: C('#ffdcae', 14), spin: .55,
    shots: [{ p: [V(12000, 24000, 45000), V(10000, 24000, 45500)], at: V(0, 4900, 0), fov: 34, near: 1000, roll: .05, ship: [V(5600, 4600, 18600), V(-.95, .05, -.25)] },
      { p: [V(6000, 11000, 2000), V(5700, 10900, 2100)], at: V(-10000, 5000, -3400), fov: 74, near: 60, ship: [V(-1800, 6600, 1200), V(-.8, -.1, -.6)] },
      { p: [V(600, -1200, 13150), V(300, -1150, 13150)], at: V(600 - 5000, -1200 + 6000, 13150 - 5000), fov: 80, near: 12, up: V(0, 0, -1), ship: [V(-8725, 300, 9770), V(-.75, .1, -.66)] }] },
  c: { core: V(0, SHORE.sun, 0), ball: 260, star: V(-.74, -.50, .45), coreC: C('#ffeed8', 1.65), starC: C('#dfe9ff', 1.8), hot: C('#ffdcae', 14), spin: .1,
    shots: [{ p: [V(9500, -26000, 43000), V(7500, -26000, 43500)], at: V(0, 700, 0), fov: 30, near: 1000, up: V(0, -1, 0), roll: .06, ship: [V(-1500, -4600, 18600), V(-.95, -.05, -.25)] },
      { p: [V(2600, -3000, -1800), V(2300, -3000, -1600)], at: V(-7600, 2000, 11700), fov: 60, near: 60, up: V(0, -1, 0), roll: .12, ship: [V(-5200, -1300, 5200), V(-.9, .05, .2)] },
      { p: [V(1200, -900, 13500), V(900, -900, 13500)], at: V(-7000, 1200, 9500), fov: 66, near: 8, up: V(0, 0, -1), ship: [V(-7400, -900, 10700), V(-.7, 0, -.5)] }] },
};

const make = (v) => async (ctx) => {
  const L = LOOK[v], small = ctx.small, S = stage(ctx, { fov: 40, near: 60 }), T = await stationSlow(v, small, rest); const map = await chart(ctx, v, small); if (ctx.closed) throw Error('closed');
  const w = world(S, DARK('vec3(.050,.026,.040)', '.0022,.0028,.0050'), { sun: L.star, boost: 3, body: L.world }), P = paint({ v, map, cube: w.cube, star: L.star, starC: L.starC, core: L.core, coreC: L.coreC, hot: L.hot, night: L.night, exp: 1 }); S.bin.push({ dispose: P.free }, T.ring, T.land, T.sky, T.base, T.still); S.scene.environment = w.env; const sun = S.sun(L.star, '#e6eeff', 4.2); sun.castShadow = false;
  open(S, w, null, P.sky); const ring = new THREE.Group(), body = new THREE.Group(), fix = new THREE.Group(); S.scene.add(ring, body, fix); const mesh = (g, m, to, order = 0) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; to.add(x); return x; };
  mesh(T.land, P.M.land, ring); mesh(T.ring, P.M.hull, body); mesh(T.still, P.M.hull, fix); mesh(T.sky, P.M.down, ring, 3); mesh(T.base, P.M.up, ring, 5);
  const ball = mesh(S.own(new THREE.SphereGeometry(L.ball, 32, 20)), P.M.ball, S.scene), halo = mesh(S.own(new THREE.PlaneGeometry(24000, 24000)), P.M.halo, S.scene, 4); ball.position.copy(L.core); halo.position.copy(L.core);
  const lead = await S.ship('nmb', 'P', 'role10', V(), V(1, 0, 0)); // 2020 m long: the measure of the picture
  const drag = { yaw: 0, pit: 0, z: 1 }, dir = V(), at = V(), q = new THREE.Quaternion(), side = V();
  const step = (t) => { const i = Math.min(L.shots.length - 1, Math.floor(t / SHOT)), s = L.shots[i], u = clamp((t - i * SHOT) / SHOT), spin = L.spin + t * TURN; ring.rotation.y = body.rotation.y = spin; P.u.uSpin.value = spin; P.u.uDrift.value = t * 2e-5; P.shade(ctx.R, v === 'a' ? [fix] : [body], spin);
    const c = S.cam; c.position.lerpVectors(s.p[0], s.p[1], u); c.up.copy(s.up || V(0, 1, 0)).normalize(); at.copy(s.at); c.lookAt(at); if (s.roll) c.rotateZ(s.roll); side.set(1, 0, 0).applyQuaternion(c.quaternion); c.quaternion.premultiply(q.setFromAxisAngle(side, drag.pit)).premultiply(q.setFromAxisAngle(c.up, drag.yaw)); if (c.fov !== s.fov * drag.z || c.near !== s.near) { c.fov = s.fov * drag.z; c.near = s.near; c.updateProjectionMatrix(); } halo.scale.setScalar(clamp(c.position.distanceTo(L.core) / 16000, .25, 1)); P.u.uPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / Math.max(400, S.view || 1000); c.updateMatrixWorld();
    const [p, d] = s.ship; dir.copy(d).normalize(); lead.g.position.copy(p).addScaledVector(dir, u * 700 - 350); lead.g.quaternion.setFromUnitVectors(V(1, 0, 0), dir); lead.burn(.5, t); lead.step?.(t); };
  return { scene: S.scene, cam: S.cam, loop: SHOT * L.shots.length, still: SHOT * .5, warm: (draw) => draw(), step, drag: (x, y) => { drag.yaw += x * 1.2; drag.pit = clamp(drag.pit + y * .8, -1, 1); }, zoom: (k) => { drag.z = clamp(drag.z * k, .3, 1.4); }, dispose: S.free };
};

export const nmbRing = {
  id: 'nmb-ring', group: 'world', name: 'Ring stations', brief: 'No More Beyond: a station 28 km across with a world on its inside. The ship in front is 2 km long. Drag to look round.', free: freeCharts, dirs: { a: 'The Keep on the axis', c: 'The crown', l: 'The shore' },
  versions: {
    a1: [NAMES.a, 'One tower of 18 km goes through the middle and touches nothing. The sun hangs in its heart, and its three blades make the night.', make('a')],
    c1: [NAMES.b, 'Five Keeps grow from the land and lean together. Their points hold the sun.', make('b')],
    l1: [NAMES.c, 'A sea on the inside of the ring, and one cliff of decks along the whole rim, 4 km high.', make('c')],
  },
};
