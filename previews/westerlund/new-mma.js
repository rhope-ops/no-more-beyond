// Perdition's Reach, new bodies, in the form of a fleet file. Set P waits for a Yes. ship2 is the approved prototype "Second Wind" (reach.js) made ready for the fleet: half the triangles, moving parts, a cargo door and real muzzles.
import { pal, look } from './fleet-mma.js';
import { holds } from './yard.js';
import { bodiesA, farA } from './reach-a.js';
export { pal, look };
export const langs = { P: ['Living Hull', 'The pilot is the ship. Bone bands over living tissue, thick bone over the core, the reactor and the drive.'] };
export const models = { P: { ...bodiesA } }, far = { P: farA };
holds(models, { Pship1: [17, 10.3, 1, 2.8, 0, 3], Pship2: [66, 26.3, 1, 5.6, 0, 4], Pship3: [161, 60.5, 1, 8.4, 0, 8] });
