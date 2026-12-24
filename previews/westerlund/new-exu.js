// Extrasolar Union, all new versions of set P in one place: the roles with the fighter, the small craft, and the ships of the line
import { waits } from './draft.js';
import { fitOut } from './fit-out.js';
import { models as roles } from './new-exu-roles.js';
import { craft } from './new-exu-craft.js';
import { mine } from './new-exu-mine.js';
import { line } from './new-exu-line.js';
export { pal, look, langs } from './new-exu-roles.js';
import { fits as gunFits } from './gun-fit.js';
import { lean } from './lean.js';
export const models = { P: { ...roles.P, ...craft, ...mine, ...line } };
fitOut(models, { Pfighter1: { n: 22, s: .17 }, Pcraft1: { n: 14, s: .2, seed: 12 }, Prole1: { n: 85, s: 1.12 }, Prole3: { n: 95, s: 1.38 }, Prole4: { n: 130, s: 2.12 }, Prole5: { n: 155, s: 2.38 }, Prole6: { n: 110, s: 2.12 }, Prole7: { n: 180, s: 3.25 }, Prole8: { n: 180, s: 3.25 }, Prole9: { n: 120, s: 1.88 }, Prole10: { n: 240, s: 4.25 } });
gunFits('exu', models);
waits(models, ['Prole9']);
// the length of each model in metres: details too small to see at that size cost no triangles (lean.js)
lean(models, { Prole1: 160, Prole3: 196, Prole4: 584, Prole5: 572, Prole6: 582, Prole7: 1488, Prole8: 1508, Prole9: 581, Prole10: 3406, Prole11: 26, Prole13: 4, Pfighter1: 18, Pcraft1: 18, Pcraft3: 15, Pcraft4: 31, Pcraft2: 166, Pship1: 209, Pship3: 1519, Pship4: 3345, Pship2: 602, Pcarrier1: 628, Pship5: 3287 });
