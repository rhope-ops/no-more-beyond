// Ships that are drawn round their side engines (docs/plans/2026-12-28-westerlund-side-engines.md). Test ships: only the picture frame of the new ships loads them. They stand on no shelf and carry no mark.
// n2 to n22: the ship at rest. t2 to t16: the same ship with its side engines turned, so that a picture can show both. The Navy ship opens: t3 is open, u3 is open and both engines push to one side
import { jammer } from './turn-jsn.js';
import { welcome } from './turn-exu.js';
import { fighter } from './turn-uic.js';
import { gunship } from './turn-gun.js';
import { guard } from './turn-guard.js';
import { boarder } from './turn-gfd.js';
import { taker, eater, feeder, nurse } from './turn-mma.js';
import { silent, helike, blind } from './turn-jsn2.js';
import { monitor44 } from './turn-gun2.js';
import { watchA, watchB } from './turn-jsn3.js';
import { refined1 as refined } from './refined.js';
import { refined2 } from './refined2.js';
import { uic2 as uic } from './own-uic.js';
import { gfd } from './own-gfd.js';
const still = (make) => () => (k) => { k.still = true; make(k); }; // the ship that we have, without its side engines
import { thief } from './turn-spc.js';
import { courier, bonded } from './turn-nmb.js';
const S = { 2: ['Standard Deviation', 'shield fighter', fighter, { fleet: 'uic', set: 'A' }], 3: ['Pasithee', 'jammer', jammer, { fleet: 'jsn', set: 'P' }], 4: ['Warm Welcome', 'boarding ship', welcome, { fleet: 'exu', set: 'P' }],
  5: ['Monitor 44', 'gunship', gunship, { fleet: 'exu', set: 'P' }], 6: ['Peer Guard', 'guard fighter', guard, { fleet: 'uic', set: 'A' }], 7: ['Long Live', 'assault ship', boarder, { fleet: 'gfd', set: 'A' }],
  8: ['Laying On', 'boarding ship', taker, { fleet: 'mma', set: 'P' }], 9: ['Daily Bread', 'raider', eater, { fleet: 'mma', set: 'P' }], 10: ['Grace Before', 'feeder', feeder, { fleet: 'mma', set: 'P' }],
  11: ['Just Borrowing', 'thief', thief, { fleet: 'spc', set: 'P' }], 12: ['Signed For', 'courier', courier, { fleet: 'nmb', set: 'P' }], 13: ['Bonded Courier', 'courier', bonded, { fleet: 'nmb', set: 'P' }],
  14: ['Silent Watch', 'tender', silent, { fleet: 'jsn', set: 'P' }], 15: ['Helike', 'tender', helike, { fleet: 'jsn', set: 'P' }], 16: ['Blind Eye', 'jammer', blind, { fleet: 'jsn', set: 'P' }],
  17: ['Sample Return', 'tender', still(refined.r12[2]), { fleet: 'uic', set: 'A' }], 18: ['Sample Size', 'tender', still(uic.o14[2]), { fleet: 'uic', set: 'A' }], 19: ['Silver Service', 'tender', still(gfd.o19[2]), { fleet: 'gfd', set: 'A' }], 20: ['Privy Purse', 'treasure ship', still(refined2.r13[2]), { fleet: 'gfd', set: 'A' }], 21: ['Paydirt', 'miner', still(refined2.r9[2]), { fleet: 'spc', set: 'P' }], 22: ['Wet Nurse', 'feeder', nurse(refined.r14[2]), { fleet: 'mma', set: 'P' }],
  23: ['Silent Watch A', 'tender', watchA, { fleet: 'jsn', set: 'P' }], 24: ['Silent Watch B', 'tender', watchB, { fleet: 'jsn', set: 'P' }],
  25: ['Monitor 44', 'gunship', monitor44, { fleet: 'exu', set: 'P' }] }; // 23 and 24: the tender again, as closed slabs. 14 to 16 are refused ("they look ASI")
const OLD = { 5: 'r4', 6: 'r2', 7: 'o18', 12: 'o16', 13: 'r11', 14: 'r10', 15: 'o15', 16: 'r3', 17: 'r12', 18: 'o14', 19: 'o19', 20: 'r13', 21: 'r9', 22: 'r14', 23: 'r10', 24: 'r10', 25: 'r4' };
export const models = { A: {} }, from = {};
for (const [i, [name, role, make, f]] of Object.entries(S)) for (const [c, pose] of [['n', 0], ...(+i > 16 && +i < 23 ? [] : [['t', 1]]), ...(i === '3' ? [['u', 2]] : [])]) { models.A[c + i] = [`${name}, new${pose ? i === '3' ? pose > 1 ? ', open, all engines turned' : ', open' : +i > 13 ? ', at work' : ', engines turned' : ''}`, role, make(pose)]; from[c + i] = { ...f, key: OLD[i] ?? `o${i}`, bare: i === '3' || (i > 13 && i < 17) || i > 22, seed: i === '4' ? 7 : 1 }; } // key: the same paint as the old one. bare: no paint, because the Navy signs lie across the cut
