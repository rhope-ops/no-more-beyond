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
// a bridge in the style of one faction (docs/tasks/westerlund-hub-styles.md): loaded only when somebody asks for it. await styleOf('nmb') -> the name of its design, 'style-nmb', or null
export const STYLE = { nmb: () => import('./hub-style-nmb.js'), spc: () => import('./hub-style-spc.js'), mma: () => import('./hub-style-mma.js'), uic: () => import('./hub-style-uic.js'), asi: () => import('./hub-style-asi.js'), jsn: () => import('./hub-style-jsn.js'), gfd: () => import('./hub-style-gfd.js'), exu: () => import('./hub-style-exu.js'), cng: () => import('./hub-style-cng.js'), xeno: () => import('./hub-style-xeno.js') }, STYLES = {};
export const styleOf = async (id) => { if (!Object.hasOwn(STYLE, id || '')) return null; const n = `style-${id}`; STYLES[n] ??= (await STYLE[id]()).room; return n; }, designOf = (n) => DESIGNS[n] || STYLES[n];
export const DESIGNS = { berths, drive, bridge, reactor, missiles, railgun, laser, hold0, hold1, hold2, sickbay, farm, laboratory, electronics, smelter, forge, folder, sensors, hangar, shield, flak, rockets, battery, icer, coldstore, wheel, tanks, outcab, relay, lance, pulse, watcher, sandroom, decoys };
// the check number also holds the sky of the room and the version of the light tool: raise LIGHT when hub-bake-work.mjs gives other light
const LIGHT = 3, mark = (d, g) => { g.key = `${g.key}-${LIGHT}-${(d.sky || []).map((v) => Math.round(v * 1e4)).join('.')}`; return g; };
// a build function can be a generator: each yield ends one step, so that no step is long
export const fill = (d) => { const f = new Form(d.seed || 7, d.dense); for (const b of d.build) { const g = b(f); if (g?.next) while (!g.next().done); } return f; };
export const shapeOf = (name) => mark(designOf(name), fill(designOf(name)).done());
// the same in steps, for the page: call the first one again as long as it gives true; the last one gives the shape
export const stepsOf = (name) => { const d = designOf(name), f = new Form(d.seed || 7, d.dense); return [...d.build.map((b) => { let g; return () => { if (g) return !g.next().done; g = b(f); return g?.next ? !g.next().done : false; }; }), () => mark(d, f.done())]; };
