// The shelf "Our own new ships" of the shipyard (docs/reviews/2026-12-28-own-ships/GAPS.md). NOTHING here is a ship of the game yet: it waits for the Yes of the Maintainer, beside Antigravity's proposals (fleet-agf.js).
// models.A: [name, what it is, builder]. from: whose colors, skin and paint a model takes. unit: metres for one unit of the model, 1 if not given
import { uic, uic2 } from './own-uic.js';
import { jsn, jsn2 } from './own-jsn.js';
import { exu } from './own-exu.js';
import { mma } from './own-mma.js';
import { spc } from './own-spc.js';
import { mothers } from './mother-mma.js';
export const models = { A: { o1: mothers.mother1, ...uic, ...jsn, ...exu, ...mma, ...spc, ...uic2, ...jsn2 } };
const of = (fleet, a, b, set = 'P') => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => ['o' + (a + i), { fleet, set }]));
export const from = { o1: { fleet: 'mma', set: 'P' }, o2: { fleet: 'uic', set: 'A' }, o3: { fleet: 'jsn', set: 'P' }, ...of('exu', 4, 7), ...of('mma', 8, 10), ...of('spc', 11, 12), ...of('uic', 13, 14, 'A'), ...of('jsn', 15, 15) };
export const unit = { o1: 10 };
export const langs = {}, pal = {}, look = {}; // each model brings its own by from
