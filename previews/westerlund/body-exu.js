// Extrasolar Union: baseline humans, no robots and no AI. A pressure suit from the navy yards of the inner planets: soft limbs with rings at the joints, a hard chest and back, everything can be repaired with gloves on.
import { pressure, tool, rifle, torch, patch, S, HUMAN, hel, HC } from './body-suit.js';
import { mix } from './body-move.js';
// the marine: the same suit in dark cloth with thicker plates. The face opening is a narrow band; a sloped plate covers the jaw
const MARINE = { suit: '#3a3f45', suit2: '#2c3035', white: '#57616a', hull: '#5b656e', hull2: '#2f363c', glove: '#2a2c2f', boot: '#26282a', strap: '#23251f', visor: '#8a5a24' };
const marine = () => pressure(MARINE, { look: { grime: .5, tint: [.16, .34, .6] }, helmet: { wide: .98, low: -.16, high: .34 }, more: (mk) => mk.on('head', (k) => { const q = k.lv > 1 ? 4 : k.lv ? 2 : 1; patch(k, (u, v) => { const a = mix(-1.25, 1.25, u), e = mix(-.72, -.2, v), r = .018 + .016 * (1 - Math.abs(2 * u - 1)) * Math.sin(Math.PI * Math.min(1, v * 1.15)); return hel(a, e, 1, r); }, Math.round(20 / q), Math.round(6 / q), 'hull', S.shell, HC); }) });
export const bodies = { suit: () => pressure(), marine, rifle: () => tool(HUMAN, MARINE, rifle), torch: () => tool(HUMAN, {}, torch) };
