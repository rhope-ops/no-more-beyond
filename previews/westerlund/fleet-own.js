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
import { fighter } from './turn-uic.js';
import { guard } from './turn-guard.js';
import { jammer } from './turn-jsn.js';
import { welcome } from './turn-exu.js';
import { gunship } from './turn-gun.js';
import { boarder } from './turn-gfd.js';
import { taker, eater, feeder } from './turn-mma.js';
import { thief } from './turn-spc.js';
import { silent, helike } from './turn-jsn2.js';
import { courier, bonded } from './turn-nmb.js';
import { rng } from './kit.js';
import { roles } from './roles-exu.js';
const [name31, role31, build31] = roles.role2; // Monitor 31, approved on 2026-12-22 and lost in the archive. It comes back as it was, so it also gets the numbers it was built with
const still = (make) => (k) => { k.still = true; make(k); }; // the same hull without side engines: it works, it does not dodge
// ships that are drawn again: round their side engines, or without them. Each one keeps its key, so a mark on the old ship stays on the new one
const again = { o2: ['Standard Deviation', 'Fighter: one pilot behind two tall shields. It stands in the way of a shot that was meant for you, and it stuns more than it kills. Its side engines turn behind the shields', fighter()], o3: ['Pasithee', 'Jammer: a closed black shard. At work it slides open, and you lose your eyes, your lock and your missiles', jammer()], o4: ['Warm Welcome', 'Anchor ship: four anchors through your plate, then the ramp goes down and the marines walk over. Its side engines turn inside the hull', welcome()], o8: ['Laying On', 'The hand: eight arms and a mouth. It holds on to your ship, and it eats a way in to you. It breathes through throats, not through steel', taker()], o16: ['Signed For', 'Courier: one box and three engines. Do not ask what is in the box. It is on the invoice', courier()], o18: ['Long Live', 'Assault ship: ten rams along its shoulders. They leave in the same second, and they do not come back for anybody', boarder()],
  r2: ['Peer Guard', 'Antigravity’s UIC fighter, drawn again: two shields run forward on rails and close in front of the nose, so one ship can cover a friend', guard()], r4: ['Monitor 44', 'Antigravity’s Union gunship, drawn again under its own number, because Monitor 31 is yours. The ship is built round one long gun', gunship()], r11: ['Bonded Courier', 'Antigravity’s courier, drawn again: the band in the middle is a sealed vault, and an engine turns on each side of it', bonded()],
  o9: ['Daily Bread', 'The belly: its ribs are the jaw. It closes round a ship and breaks its back. It breathes through throats, not through steel', eater()], o10: ['Grace Before', 'Feeder: a skin full of food, tied off with ribs. A mother eats, and this one brings it', feeder()], o11: ['Just Borrowing', 'Thief: two cutting arms, a tail of cables and three stolen engines. It takes one module and it is gone', thief()],
  r10: ['Silent Watch', 'Antigravity’s Navy tender, drawn again: no windows, because light gives a hidden ship away. The belly opens to drop the load, and she turns with small nozzles in her skin', silent()], o15: ['Helike', 'Supply tender: two black blades with the load between them. Nobody sees it come, and that includes the ship it feeds', helike()],
  r12: [...refined1.r12.slice(0, 2), still(refined1.r12[2])], r13: [...refined2.r13.slice(0, 2), still(refined2.r13[2])], o14: [...uic2.o14.slice(0, 2), still(uic2.o14[2])], o19: [...gfd.o19.slice(0, 2), still(gfd.o19[2])] };
export const models = { A: { o1: mothers.mother1, ...uic, ...jsn, ...exu, ...mma, ...spc, ...uic2, ...jsn2, ...nmb, ...cng, ...gfd, o21: [name31, role31, (k) => { k.r = rng(102); build31(k); }], ...refined1, ...refined2, ...again } };
const of = (fleet, a, b, set = 'P') => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => ['o' + (a + i), { fleet, set }]));
export const from = { o1: { fleet: 'mma', set: 'P' }, o2: { fleet: 'uic', set: 'A' }, o3: { fleet: 'jsn', set: 'P', bare: true } /* bare: the signs of the Navy would lie across the cuts where it opens */, ...of('exu', 4, 7), ...of('mma', 8, 10), ...of('spc', 11, 12), ...of('uic', 13, 14, 'A'), o15: { fleet: 'jsn', set: 'P', bare: true }, ...of('nmb', 16, 16), ...of('cng', 17, 17, 'A'), ...of('gfd', 18, 20, 'B'), o21: { fleet: 'exu', set: 'R', key: 'role2' } /* with the paint and the number that it had */,
  ...Object.fromEntries([['mma', 'P', 1, 14], ['uic', 'A', 2, 12], ['jsn', 'P', 3, 10], ['exu', 'P', 4, 5], ['cng', 'O', 8, 15], ['asi', 'R', 6], ['spc', 'P', 9], ['nmb', 'P', 11], ['gfd', 'B', 13]].flatMap(([fleet, set, ...n]) => n.map((i) => [`r${i}`, { fleet, set, ...(i === 10 && { bare: true }) }]))) }; // r: Antigravity's proposals, refined
export const unit = { o1: 10, r1: 10 };
export const langs = {}, pal = {}, look = {}; // each model brings its own by from
