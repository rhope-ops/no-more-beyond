// Extrasolar Union, all new versions of set P in one place: the roles with the fighter, the small craft, and the ships of the line
import { models as roles } from './new-exu-roles.js';
import { craft } from './new-exu-craft.js';
import { mine } from './new-exu-mine.js';
import { line } from './new-exu-line.js';
export { pal, look, langs } from './new-exu-roles.js';
import { fits as gunFits } from './gun-fit.js';
import { lean } from './lean.js';
export const models = { P: { ...roles.P, ...craft, ...mine, ...line } };
gunFits('exu', models);
// the length of each model in metres: details too small to see at that size cost no triangles (lean.js)
lean(models, { Prole1: 160, Prole3: 196, Prole4: 584, Prole5: 572, Prole6: 582, Prole7: 1488, Prole8: 1508, Prole9: 581, Prole10: 3406, Prole11: 26, Prole13: 4, Pfighter1: 18, Pcraft1: 18, Pcraft3: 15, Pcraft4: 31, Pcraft2: 166, Pship1: 209, Pship3: 1519, Pship4: 3345, Pship2: 602, Pcarrier1: 628, Pship5: 3287 });
