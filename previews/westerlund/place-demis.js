// What every place of the Demiurges needs from a film: an eye that turns, a ship that passes, and a slow picture (demi-field.js) that finishes by itself.
import { V, head } from './show-sky-kit.js';

// the eye stands still and turns only a little: the place is worked out again for each turn
export const gaze = (S, wide, tall) => head(S, { wide, tall });
// a ship goes straight on. At second 10 it is where the picture wants it
export const sail = (s, speed) => { const p = s.g.position.clone(), d = V(1, 0, 0).applyQuaternion(s.g.quaternion).multiplyScalar(speed); return (t) => s.g.position.copy(p).addScaledVector(d, t - 10); };
// what the show room needs to know of a slow picture: no rehearsal of the whole film, only the programs
// While the film is on pause the room takes a step only when something has changed, so an unfinished picture asks for the next one
export const still = async (q, view) => { const step = view.step; await q.compiled; return Object.assign(view, { field: q, warm: (draw) => draw(), step: (t, dt) => { step(t, dt); if (!q.done && view.changed) setTimeout(view.changed); } }); };
