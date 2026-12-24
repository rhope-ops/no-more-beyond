// The rooms of the ship hub, by name: each has its own plan, light and place for the eye (hub-room-*.js). Plain numbers, no three.js. The light is calculated before (hub-bake.mjs); hub-room-draw.js draws them.
import { Form } from './hub-room-kit.js';
import { berths } from './hub-room-berths.js';
import { drive } from './hub-room-drive.js';
import { bridge } from './hub-room-bridge.js';
import { reactor } from './hub-room-reactor.js';
import { missiles, railgun, laser } from './hub-room-arms.js';
import { hold0, hold1, hold2 } from './hub-room-hold.js';
import { sickbay, farm, laboratory } from './hub-room-life.js';
import { electronics, smelter, forge } from './hub-room-make.js';
import { folder, sensors, shield } from './hub-room-field.js';
import { flak, rockets } from './hub-room-shot.js';
import { battery } from './hub-room-store.js';
import { icer, coldstore } from './hub-room-ice.js';
import { wheel } from './hub-room-wheel.js';
import { tanks, outcab, relay } from './hub-room-out.js';
import { lance, pulse, watcher, sandroom, decoys } from './hub-room-mounts.js';
import { hangar } from './hub-room-bay.js';
export const DESIGNS = { berths, drive, bridge, reactor, missiles, railgun, laser, hold0, hold1, hold2, sickbay, farm, laboratory, electronics, smelter, forge, folder, sensors, hangar, shield, flak, rockets, battery, icer, coldstore, wheel, tanks, outcab, relay, lance, pulse, watcher, sandroom, decoys };
// where those stand who wait or talk: the middle of a pair, half a metre to each side along x. In sight, not before the eye, not in the way of the work (hub-people.js, Staff.spot)
const WAIT = { lance: [[-.25, 0], [1.1, -.3], [-1.6, 0]], pulse: [[.2, -.05], [-1.15, -.05]], watcher: [[-.95, -.25], [-2.9, -.05]], sandroom: [[-.65, -.15], [-.2, -.95], [.7, -.25]], decoys: [[.05, -.2], [1.25, -.6], [-1.3, -.2]], tanks: [[.85, -.38], [-2.6, -.38]], outcab: [[-.35, -.2]], relay: [[-.55, -.05], [-1, -.85], [.8, .05]], berths: [[-1.8, .15], [-.45, -.75], [0, -1.55]], drive: [[-1.1, -.5], [-2.6, -.5]], bridge: [[-.65, -.3], [-1.4, -1.4], [1.75, -1.4]], reactor: [[1.3, -1.6], [2.2, -.1], [.1, -.1]], missiles: [[.35, -.5], [2.15, -2], [1.85, -.5]], railgun: [[.55, .1], [.1, -.7], [1.9, 0]], laser: [[.6, -.1], [-1.05, -.2], [-1.65, -1]], hold0: [[2.75, -3.7], [2.75, -2.8], [2.75, .9]], hold1: [[2.75, -3.7], [2.75, -2.8], [2.75, .9]], hold2: [[2.75, -3.7], [2.75, -2.8], [2.75, -1.9]], sickbay: [[1.05, -1.6], [-1.35, .2], [-2.7, .2]], farm: [[.35, -1.55], [.5, -.65], [-4, -.65]], laboratory: [[.15, 0], [1.05, -2.1], [1.65, 0]], electronics: [[.45, -.1], [.3, -1], [-.9, .1]], smelter: [[.8, .08], [2.15, -.12], [-1.15, .08]], forge: [[.55, -.1], [2.05, 0], [1.15, -1.8]], folder: [[.5, -1.45], [-.55, -.85], [-1, -.05]], sensors: [[-.9, -.7], [-2.2, -.7]], hangar: [[3.6, -1.35], [1.95, -.95], [1.65, -.05]], shield: [[-.95, -.45], [-.95, .45], [-1.4, -1.25]], flak: [[-.7, -.36], [-1.9, .04], [-1.9, -.86]], rockets: [[.05, -.65], [-1, -.05], [.05, -1.55]], battery: [[.3, -.3], [1.65, -.2], [-3, .2]], icer: [[.3, -.12], [.45, -1.02], [-1.05, .08]], coldstore: [[.05, -.1], [.05, -1], [-1.9, .2]], wheel: [[-.2, -.2], [-1.4, .2], [-1.55, -2.9]] };
for (const [n, w] of Object.entries(WAIT)) DESIGNS[n].wait = w;
// the check number also holds the sky of the room and the version of the light tool: raise LIGHT when hub-bake-work.mjs gives other light
const LIGHT = 3, mark = (d, g) => { g.key = `${g.key}-${LIGHT}-${(d.sky || []).map((v) => Math.round(v * 1e4)).join('.')}`; return g; };
export const shapeOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7, d.dense); for (const b of d.build) b(f); return mark(d, f.done()); };
// the same in steps, for the page: each call makes one part, the last one gives the shape
export const stepsOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7, d.dense); return [...d.build.map((b) => () => { b(f); }), () => mark(d, f.done())]; };
