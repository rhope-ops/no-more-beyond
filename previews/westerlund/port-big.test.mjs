// Tests of the living port: the checks that look, on the biggest port. Run: node --test previews/westerlund/port-big.test.mjs (no library, no browser). All parts: node --test previews/westerlund/port*.test.mjs
import test from 'node:test';
import { shared } from './port-spec.mjs';
import { LOOK } from './port-look.mjs';

const failed = shared(LOOK, 2, [3]); for (const name in LOOK) test(name, () => { if (failed()[name]) throw failed()[name]; });
