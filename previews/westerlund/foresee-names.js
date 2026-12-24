// The names of the powers inside a sentence. Small, so that the page can read it without the world
import { NAMES } from './intel-data.js';
const ART = new Set(['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic', 'asi']); // these names need "the"
export const named = (f) => (f === 'pir' ? 'the pirates' : f === 'free' ? 'the free port' : `${ART.has(f) ? 'the ' : ''}${NAMES[f] || f}`);
