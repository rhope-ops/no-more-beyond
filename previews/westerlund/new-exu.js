// Extrasolar Union, all new versions of set P in one place: the roles with the fighter, and the small craft
import { models as roles } from './new-exu-roles.js';
import { craft } from './new-exu-craft.js';
export { pal, look, langs } from './new-exu-roles.js';
export const models = { P: { ...roles.P, ...craft } };
