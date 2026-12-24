// Three ships of the Demiurges as real models (fleet-dem.js), at rest over a living world. A ship of the Extrasolar Union shows how large they are.
import { V, orbit, planet } from './show-sky-kit.js';
import { DARK, film, set } from './show-sky-gate-kit.js';
import { LIFE } from './ring-demis.js';
import { first, free, view } from './show-stored.js';

// the same kind of world as Hearth, painted one time on a ball
const LIVING = `${LIFE}vec4 at(vec3 d){vec3 x=d+vec3(.55,.30,.92);float px=.0012,h=land(x,px),lat=abs(d.y)*.62;vec3 c=mix(cover(x,h,sq(lat)*1.4-.1,px,1.),deep(min(h,0.)),smoothstep(.0,-.004,h));float k=cl(sky0(d*1.55+1.7,px*1.55)-.30)*smoothstep(.56,.44,T(d*1.1+.35).r+.25*(T(d*4.1).g-.5));c=mix(c,vec3(.80),k*.96);return vec4(c,.4+max(h,0.)*.5*(1.-k));}`;
const rest = (key, o) => async (ctx) => {
  const sun = V(...o.sun).normalize(), S = set(ctx, DARK('vec3(.030,.030,.038)', '.0035,.0045,.0075'), { fov: 34, near: 2, sun, lum: 5, sunC: '#fff1dc', r: o.size }), c = orbit(S);
  planet(S, { at: V(...o.world), R: 5.6e4, sun, lum: .85, size: 2048, map: LIVING, bump: .008, atm: .55, air: '#6aa0ee', turn: o.face });
  // the light that comes back from the world, and a little from the far side
  S.sun(V(...o.world), '#6f8fc4', 1.5); S.sun(V(.7, .35, .3), '#8c7f9c', .9);
  const d = await S.ship('dem', 'A', key), s = await S.ship('exu', 'P', 'role5', V(...o.ship), V(...o.way)); d.g.rotation.set(...o.turn); const at = V(...o.ship), go = V(1, 0, 0).applyQuaternion(s.g.quaternion);
  return film(S, c, 60, 10, (t) => { d.step?.(t); s.g.position.copy(at).addScaledVector(go, (t - 10) * 14); s.burn(.5, t); s.step?.(t); c.set(V(0, 0, 0), .02 * (t - 10) / 10, .01 * (t - 10) / 10, o.r); }); };
export const HEROES = {
  bud: rest('ship1', { turn: [.2, .55, .12], sun: [-.62, .55, .56], r: 2300, size: 700, ship: [-720, -480, 0], way: [.9, .16, -.3], world: [5.2e4, -4.6e4, -6.4e4], face: [.3, 2.1, .2] }),
  iris: rest('ship2', { turn: [.1, 1.05, .15], sun: [-.55, .45, .62], r: 4300, size: 1500, ship: [-1250, -900, 300], way: [.9, .2, -.3], world: [-5.2e4, -4.9e4, -6.2e4], face: [.2, 4.0, .1] }),
  knot: rest('ship3', { turn: [.35, .75, .12], sun: [.80, .45, .40], r: 2500, size: 900, ship: [420, -560, -300], way: [.9, .16, -.3], world: [-3.8e4, -5.6e4, -5.6e4], face: [.3, 2.5, .1] }),
};
export const sleepers = {
  id: 'sleepers', group: 'world', name: 'Sleeping ships', brief: 'Three ships of the Demiurges. Nobody has seen them move. Drag to look at them from another side.', free, first: (id) => first(`ring/${{ c1: 'bud', l1: 'iris', a1: 'knot' }[id]}`), dirs: { c: 'Closed', l: 'Open', a: 'Without an end' },
  versions: {
    c1: ['Unopened', 'A closed bud, more than one kilometre long. Each leaf lies on the next, and none is missing.', view('ring/bud', HEROES.bud)],
    l1: ['Slow Noon', 'An iris more than two kilometres wide. The inner rings turn, so slowly that no crew has seen it.', view('ring/iris', HEROES.iris)],
    a1: ['Without End', 'One band, closed on itself, and a needle that it never touches. The band has no first plate.', view('ring/knot', HEROES.knot)],
  },
};
