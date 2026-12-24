// The rooms of the ship hub, by name: each has its own plan, light and place for the eye (hub-room-*.js). Plain numbers, no three.js. The light is calculated before (hub-bake.mjs); hub-room-draw.js draws them.
import { Form } from './hub-room-kit.js';
import { berths } from './hub-room-berths.js';
import { drive } from './hub-room-drive.js';
import { bridge } from './hub-room-bridge.js';
import { reactor } from './hub-room-reactor.js';
import { missiles, railgun, laser } from './hub-room-arms.js';
import { hold0, hold1, hold2 } from './hub-room-hold.js';
export const DESIGNS = { berths, drive, bridge, reactor, missiles, railgun, laser, hold0, hold1, hold2 };
export const shapeOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7, d.dense); for (const b of d.build) b(f); return f.done(); };
// the same in steps, for the page: each call makes one part, the last one gives the shape
export const stepsOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7, d.dense); return [...d.build.map((b) => () => { b(f); }), () => f.done()]; };
