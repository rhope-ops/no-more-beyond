// The shelf "Our own new ships" of the shipyard (docs/reviews/2026-12-28-own-ships/GAPS.md). NOTHING here is a ship of the game yet: it waits for the Yes of the Maintainer, beside Antigravity's proposals.
// models.A: [name, what it is, builder]. from: whose colors, skin and paint a model takes. unit: metres for one unit of the model, 1 if not given
import { uic, uic2 } from './own-uic.js';
import { jsn, jsn2 } from './own-jsn.js';
import { exu } from './own-exu.js';
import { mma } from './own-mma.js';
import { spc } from './own-spc.js';
import { nmb, cng } from './own-nmb.js';
import { gfd } from './own-gfd.js';
import { mothers } from './mother-mma.js';
import { refined1 } from './refined.js';
import { refined2 } from './refined2.js';
import { rng } from './kit.js';
import { roles } from './roles-exu.js';
const [name31, role31, build31] = roles.role2; // Monitor 31, approved on 2026-12-22 and lost in the archive. It comes back as it was, so it also gets the numbers it was built with
export const models = { A: { o1: mothers.mother1, ...uic, ...jsn, ...exu, ...mma, ...spc, ...uic2, ...jsn2, ...nmb, ...cng, ...gfd, o21: [name31, role31, (k) => { k.r = rng(102); build31(k); }], ...refined1, ...refined2 } };
const of = (fleet, a, b, set = 'P') => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => ['o' + (a + i), { fleet, set }]));
export const from = { o1: { fleet: 'mma', set: 'P' }, o2: { fleet: 'uic', set: 'A' }, o3: { fleet: 'jsn', set: 'P' }, ...of('exu', 4, 7), ...of('mma', 8, 10), ...of('spc', 11, 12), ...of('uic', 13, 14, 'A'), ...of('jsn', 15, 15), ...of('nmb', 16, 16), ...of('cng', 17, 17, 'A'), ...of('gfd', 18, 20, 'B'), o21: { fleet: 'exu', set: 'R', key: 'role2' } /* with the paint and the number that it had */,
  ...Object.fromEntries([['mma', 'P', 1, 14], ['uic', 'A', 2, 12], ['jsn', 'P', 3, 10], ['exu', 'P', 4, 5], ['cng', 'O', 8, 15], ['asi', 'R', 6], ['spc', 'P', 9], ['nmb', 'P', 11], ['gfd', 'B', 13]].flatMap(([fleet, set, ...n]) => n.map((i) => [`r${i}`, { fleet, set }]))) }; // r: Antigravity's proposals, refined
export const unit = { o1: 10, r1: 10 };
export const langs = {}, pal = {}, look = {}; // each model brings its own by from
