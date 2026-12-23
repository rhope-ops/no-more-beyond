// Ultramarine Interstellar Combine: scientists, all kinds of humans, no robots and no AI. A clean white suit made to look and to touch: a large clear helmet, fine gloves, sample cases on the belt, ultramarine on the seams.
import { pressure, tool, torch, HUMAN, S, hoop } from './body-suit.js';
const PAL = { suit: '#d6d8d6', suit2: '#33437c', white: '#e2e4e2', hull: '#dcdfdd', hull2: '#2b3a74', visor: '#3a5566', glove: '#c8cbc9', grip: '#3a4046', boot: '#aeb2b1', sole: '#2a2c30', strap: '#8d9292', lit: '#8fd0ff', red: '#33437c' };
const suit = () => pressure(PAL, { look: { grime: .3, dust: '#77736b', tint: [.12, .17, .42] }, gain: .8, puff: { trunk: .016, arm: .011, leg: .013 }, pads: 0, helmet: { wide: 1.62, low: -.66, high: .95, shade: 0 },
  paint: (p, n, T, t, a) => ((T.name === 'arm' || T.name === 'leg') && Math.abs(Math.sin(a)) > .985 ? 'suit2' : 'suit'),
  more: (mk) => mk.on('hip', (k) => { for (const s of [-1, 1]) { k.box(-.02, .915, s * .215, .12, .1, .05, 'hull', S.shell, { bevel: .01 }); if (k.lv > 1) continue; k.box(-.02, .945, s * .217, .124, .012, .054, 'hull2', S.shell, { bevel: .003 }); if (!k.lv) for (const x of [-.055, -.02, .015]) k.at(x, .97, s * .218, (q) => q.cyl(-.004, .034, .0125, .0125, 0, 0, x < 0 ? 'visor' : 'steel', x < 0 ? S.glass : S.metal), 0, 0, Math.PI / 2); } }, 'nmf') });
export const bodies = { suit, torch: () => tool(HUMAN, PAL, torch) };
