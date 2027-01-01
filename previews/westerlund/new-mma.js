// Perdition's Reach, new bodies, in the form of a fleet file. Set P waits for a Yes. ship2 is the approved prototype "Second Wind" (reach.js) made ready for the fleet: half the triangles, moving parts, a cargo door and real muzzles.
import { pal, look } from './fleet-mma.js';
import { fits as gunFits } from './gun-fit.js';
import { lean } from './lean.js';
import { holds } from './yard.js';
import { bodiesA, farA } from './reach-a.js';
import { bodiesB, farB } from './reach-b.js';
import { craftC, farC } from './reach-c.js';
import { alone } from './reach-kit.js';
import { rolesA, farR } from './reach-r.js';
import { rolesS, farS } from './reach-s.js';
import { stationsP } from './station-mma.js';
import { mmaFlex } from './flex-mma.js';
const next = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => ['ship' + (+k.slice(4) + 4), v])); // the second family stands behind the first: ship5 to ship8 are B ship1 to ship4
export { pal, look };
export const langs = { P: ['Living Hull', 'The pilot is the ship. Bone bands over living tissue, thick bone over the core, the reactor and the drive.'] };
export const models = { P: { ...bodiesA, ...next(bodiesB), ...craftC, ...rolesA, ...rolesS, ...stationsP, flex1: ['Many Members', 'Modular cruiser: a living body with swappable mission sockets along its flank', mmaFlex] } }, far = { P: { ...farA, ...next(farB), ...farC, ...farR, ...farS } };
holds(models, { Pship1: [17, 10.3, 1, 2.8, 0, 3], Pship2: [66, 26.3, 1, 5.6, 0, 4], Pship3: [161, 60.5, 1, 8.4, 0, 8], Pship5: [18, 11.4, 1, 2.8, 0, 3], Pship6: [104, 41, 1, 5.6, 0, 4], Pship7: [222, 100, 1, 8.4, 0, 8] });
gunFits('mma', models);
// the length of each model in metres: details too small to see at that size cost no triangles (lean.js)
lean(models, { Pship1: 161, Pship2: 432, Pship3: 1379, Pship4: 2822, Pship5: 178, Pship6: 538, Pship7: 1414, Pship8: 2938, Pfighter1: 21, Pcarrier1: 1024, Pflex1: 625, Ptaker1: 43, Prole1: 130, Prole2: 303, Prole3: 423, Prole4: 491, Prole6: 483, Prole5: 647, Prole8: 1362, Prole10: 3008, Prole9: 463, Prole11: 65, Prole13: 6, Pcraft1: 22, Pcraft2: 191, Pcraft3: 18, Pstation1: 983, Pstation2: 2674, Pstation3: 7074 });
for (const m of Object.values(models.P)) m[2] = alone(m[2]);
