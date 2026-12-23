// Extrasolar Union, all new versions of set P in one place: the roles with the fighter, and the small craft
import { models as roles } from './new-exu-roles.js';
import { craft } from './new-exu-craft.js';
import { mine } from './new-exu-mine.js';
export { pal, look, langs } from './new-exu-roles.js';
import { fits as gunFits } from './gun-fit.js';
export const models = { P: { ...roles.P, ...craft, ...mine } };
gunFits('exu', models);
