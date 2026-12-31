// Second versions of ships whose modules did not work in the hull (docs/reviews/2026-12-29-module-places). The ship of today is built first, then only what is written here changes. Test ships: only the picture tools load this file. They stand on no shelf, no fight knows them, and the ship of today stays until the Administrator says yes
import * as own from './fleet-own.js'; import * as turn from './turn-fleet.js'; import { fleet } from './game-models.js';
// the plate across the bow gets an opening in front of each long gun, as wide as its rails. The shells of the hull above and below stay whole
const open = (k) => { for (const w of [...k.mouths]) { const m = k.mods[w.mod]; if (!/^Spine/.test(m?.name || '') && !/^spine|^beam/.test(w.kind || '')) continue; const R = w.r * 3.1, at = w.p, m4 = k.m.clone().identity().makeTranslation(-at.x, -at.y, -at.z); for (const p of k.all) if (!p.engines?.length) k.carve(p, m4, [w.r * .5, -R * 1.25, -R * 1.6], [R * 14, R * 1.25, R * 1.6]); } };
// one more mount on the skin at [x, y, z], which looks along the normal [ny, nz]; two: also on the other side
const on = (k, how, [x, y, z], [ny, nz], s, two = true) => { for (const e of two ? [1, -1] : [1]) k.at(x, y, z * e, (q) => q[how](0, 0, 0, s), Math.atan2(nz * e, ny)); };
const guard = (...a) => (k) => on(k, 'guard', ...a), eye = (...a) => (k) => on(k, 'sensor', ...a);
// id: [what changed, how]
export const FIX = {
  'exu-P-ship1': ['The bow plate has an opening for the long gun.', open], 'exu-P-ship2': ['The bow plate has an opening for the long gun.', open], 'exu-P-ship3': ['The bow plates have openings for the two long guns.', open], 'exu-P-ship4': ['The bow plate has an opening for the long gun.', open], 'own-A-o5': ['The bow plate has an opening for the long gun.', open],
  'spc-R-role7': ['Two point defence guns under the frame: the belly was blind.', guard([-413.7, -104.1, 22.1], [-.97, .23], 9)], 'spc-R-role8': ['Two point defence guns under the frame: the belly was blind.', guard([333.4, -153.9, 25.2], [-.97, .23], 9)],
  'own-A-r5': ['Two point defence guns on the belly: it was blind.', guard([-233.7, -26, 8.2], [-1, 0], 3.8)], 'exu-P-role5': ['Two point defence guns on the belly: it was blind.', guard([-120.9, -25.1, 9.7], [-1, 0], 3.6)],
  'uic-R-role7': ['Two point defence guns on the belly: it was blind.', guard([-123.4, -70.3, 17], [-1, 0], 5)], 'uic-A-ship3': ['One point defence gun on the belly: it was blind.', guard([-139.3, -30, 0], [-1, 0], 4, false)],
  'mma-P-role2': ['Two point defence guns on the belly: it was blind.', guard([-114, -17.1, 5], [-.96, .29], 2.4)], 'mma-P-role6': ['Two point defence guns on the belly: it was blind.', guard([-199.5, -26.7, 5.2], [-.95, .3], 2.6)],
  'nmb-P-ship2': ['A sensor on each side. The old one sits in the slot of the keel gun and sees 4% of the sky.', eye([9.7, -10.9, 29.7], [.27, .96], 5.6)], 'nmb-P-ship3': ['A sensor on each side. The old one sees 19% of the sky.', eye([-632.9, -142.1, 245.7], [-.5, .86], 16)], 'nmb-P-ship4': ['A sensor on each side. The old one sees 14% of the sky.', eye([139.2, -67.8, 120], [-.5, .86], 12)],
  'gfd-B-carrier1': ['A sensor on each wing tip. The old one sits in the slot between the wings.', eye([-576.8, 14.2, 640], [0, 1], 18)], 'spc-P-role8': ['A sensor on each side of the frame. The old dish hides between the cabins.', eye([423.3, -35.4, 67.9], [.59, .81], 16)],
};
export const models = { A: {} }, from = {};
for (const [id, [why, how]] of Object.entries(FIX)) { const [f, set, ...z] = id.split('-'), key = z.join('-'), m = f === 'own' ? own : f === 'turn' ? turn : await fleet(f, set), L = m.models[set][key]; models.A[id] = [`${L[0]}, repaired`, why, (k) => { L[2](k); how(k); }]; from[id] = m.from?.[key] ?? { fleet: f, set, key }; }
