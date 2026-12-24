// The rooms of the ship hub, by name: each has its own plan, light and place for the eye (hub-room-*.js). Plain numbers, no three.js. The light is calculated before (hub-bake.mjs); hub-room-draw.js draws them.
import { Form } from './hub-room-kit.js';
import { berths } from './hub-room-berths.js';
import { drive } from './hub-room-drive.js';
import { bridge } from './hub-room-bridge.js';
export const DESIGNS = { berths, drive, bridge };
export const shapeOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7); for (const b of d.build) b(f); return f.done(); };
// the same in steps, for the page: each call makes one part, the last one gives the shape
export const stepsOf = (name) => { const d = DESIGNS[name], f = new Form(d.seed || 7); return [...d.build.map((b) => () => { b(f); }), () => f.done()]; };
