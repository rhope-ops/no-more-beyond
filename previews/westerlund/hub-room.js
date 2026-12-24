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
import { hangar } from './hub-room-bay.js';
export const DESIGNS = { berths, drive, bridge, reactor, missiles, railgun, laser, hold0, hold1, hold2, sickbay, farm, laboratory, electronics, smelter, forge, folder, sensors, hangar, shield, flak, rockets, battery };
// the check number also holds the sky of the room and the version of the light tool: raise LIGHT when hub-bake-work.mjs gives other light
const LIGHT = 3, mark = (d, g) => { g.key = `${g.key}-${LIGHT}-${(d.sky || []).map((v) => Math.round(v * 1e4)).join('.')}`; return g; };
export const shapeOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7, d.dense); for (const b of d.build) b(f); return mark(d, f.done()); };
// the same in steps, for the page: each call makes one part, the last one gives the shape
export const stepsOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7, d.dense); return [...d.build.map((b) => () => { b(f); }), () => mark(d, f.done())]; };
