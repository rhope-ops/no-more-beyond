// Ships that are drawn round their side engines (docs/plans/2026-12-28-westerlund-side-engines.md). Test ships: only the picture frame of the new ships loads them. They stand on no shelf and carry no mark.
// n2 to n13: the ship at rest. t2 to t13: the same ship with its side engines turned, so that a picture can show both. The Navy ship opens: t3 is open, u3 is open and both engines push to one side
import { jammer } from './turn-jsn.js';
import { welcome } from './turn-exu.js';
import { fighter } from './turn-uic.js';
import { gunship } from './turn-gun.js';
import { guard } from './turn-guard.js';
import { boarder } from './turn-gfd.js';
import { taker, eater, feeder } from './turn-mma.js';
import { thief } from './turn-spc.js';
import { courier, bonded } from './turn-nmb.js';
const S = { 2: ['Standard Deviation', 'shield fighter', fighter, { fleet: 'uic', set: 'A' }], 3: ['Pasithee', 'jammer', jammer, { fleet: 'jsn', set: 'P' }], 4: ['Warm Welcome', 'boarding ship', welcome, { fleet: 'exu', set: 'P' }],
  5: ['Monitor 44', 'gunship', gunship, { fleet: 'exu', set: 'P' }], 6: ['Peer Guard', 'guard fighter', guard, { fleet: 'uic', set: 'A' }], 7: ['Long Live', 'assault ship', boarder, { fleet: 'gfd', set: 'A' }],
  8: ['Laying On', 'boarding ship', taker, { fleet: 'mma', set: 'P' }], 9: ['Daily Bread', 'raider', eater, { fleet: 'mma', set: 'P' }], 10: ['Grace Before', 'feeder', feeder, { fleet: 'mma', set: 'P' }],
  11: ['Just Borrowing', 'thief', thief, { fleet: 'spc', set: 'P' }], 12: ['Signed For', 'courier', courier, { fleet: 'nmb', set: 'P' }], 13: ['Bonded Courier', 'courier', bonded, { fleet: 'nmb', set: 'P' }] };
const OLD = { 5: 'r4', 6: 'r2', 7: 'o18', 12: 'o16', 13: 'r11' };
export const models = { A: {} }, from = {};
for (const [i, [name, role, make, f]] of Object.entries(S)) for (const [c, pose] of [['n', 0], ['t', 1], ...(i === '3' ? [['u', 2]] : [])]) { models.A[c + i] = [`${name}, new${pose ? i === '3' ? pose > 1 ? ', open, all engines turned' : ', open' : ', engines turned' : ''}`, role, make(pose)]; from[c + i] = { ...f, key: OLD[i] ?? `o${i}`, bare: i === '3', seed: i === '4' ? 7 : 1 }; } // key: the same paint as the old one. bare: no paint, because the Navy signs lie across the cut
