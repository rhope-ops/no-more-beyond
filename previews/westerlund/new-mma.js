// Perdition's Reach, new bodies, in the form of a fleet file. The prototype that the owner approved is models.N.ship2. The colours and the look are those of fleet-mma.js
import { pal, look } from './fleet-mma.js';
import { reach } from './reach.js';
export { pal, look };
export const langs = { N: ['Living Hull', 'The pilot is the ship. Bone bands over living tissue, thick bone over the core, the reactor and the drive.'] };
export const models = { N: { ship2: reach(0), ship7: reach(1) } };
models.P = models.N; // the page shows set P under New designs
