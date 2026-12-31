// The nine flexible cruisers, one for each faction: proposals of 2026-12-29 for the Administrator's look (flex-kit.js has his words and the reasons). They wait for his Yes: only the picture tools load this file
import { rng } from './kit.js';
import { exuFlex } from './flex-exu.js';
import { spcFlex } from './flex-spc.js';
import { jsnFlex } from './flex-jsn.js';
import { nmbFlex } from './flex-nmb.js';
import { uicFlex } from './flex-uic.js';
import { gfdFlex } from './flex-gfd.js';
import { mmaFlex } from './flex-mma.js';
import { cngFlex } from './flex-cng.js';
import { asiFlex } from './flex-asi.js';
// faction: [name, what it is, model, the ship whose colors it takes, its standard cruiser]
export const FLEX = {
  exu: ['Bread and Iron', 'Flexible cruiser: the bow and the drives of Standing Order, and eight wells of one size between them', exuFlex, 'P', 'ship2'],
  spc: ['Mend and Carry', 'Flexible cruiser: nine cradles on one frame. Every module came from somewhere else, and still looks like it', spcFlex, 'P', 'role5'],
  jsn: ['Thebe', 'Flexible cruiser: a monolith with whole slabs for modules. They slide out to the side, and only thin slits show where', jsnFlex, 'A', 'ship2'],
  nmb: ['Subject to Change', 'Flexible cruiser: one strong keel, and four places for a sealed vault set flush in its sides', nmbFlex, 'P', 'ship4'],
  uic: ['Open Question', 'Flexible cruiser: twenty berths between white rings for cabins of one size, as on a space station', uicFlex, 'A', 'ship3'],
  gfd: ['By Appointment', 'Flexible cruiser: a blade cut into slices. Five full sections of hull sit on a gilded backbone, and each can be another', gfdFlex, 'A', 'ship2'],
  mma: ['Many Members', 'Flexible cruiser: eight sockets of one size in living bone. Organs grow to order, and one socket still waits', mmaFlex, 'P', 'role5'],
  cng: ['Matters Arising', 'Flexible cruiser: a closed star with eight keystones of one size in its front. The minds change a stone when they change their opinion', cngFlex, 'A', 'ship2'],
  asi: ['Without Replacement', 'Flexible cruiser: a black spar with eight seats for splinters. The roots are the same, the bodies never are', asiFlex, 'A', 'ship2'],
};
export const models = { A: {} }, from = {}, unit = { uic: 1.22 }; // unit: metres for one unit of the drawing
for (const [f, [name, info, how, set, old]] of Object.entries(FLEX)) { models.A[f] = [name, info, (k) => { k.r = rng(41); how(k); }]; from[f] = { fleet: f, set, key: old }; }
