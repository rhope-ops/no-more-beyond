// The ring of the Demiurges on the page: from space, and four places on it. Nobody is there.
import { HEROES as FAR } from './ring-demis.js';
import { HEROES as NEAR } from './near-demis.js';
import { first, free, view } from './show-stored.js';

export const ring = {
  id: 'ring', group: 'world', name: 'The ring', brief: 'The home world of the Demiurges, if it was their home. All of it works. Nobody is there. Drag to look round.', free, first: (id) => first(`ring/${id}`), dirs: { c: 'From space', l: 'Land and water', a: 'Their works' },
  versions: {
    c1: ['A ring round a living world', 'The band is as wide as a continent. Its inner side has seas, weather and forests of its own.', view('ring/c1', FAR.ring)],
    l1: ['The coast', 'Leaves of stone stand in the sea, each 900 metres high. The wind behind them never stops.', view('ring/l1', NEAR.coast)],
    a1: ['The round sea', 'By day its water shows the night of another place. It has not one wave.', view('ring/a1', NEAR.gate)],
    l2: ['The fall', 'A river comes out of the inner wall. The small dark thing in front of it is a ship.', view('ring/l2', NEAR.fall)],
    a2: ['The city that still works', 'The streets are clean and the carriers fly on time. No one waits for them.', view('ring/a2', NEAR.city)],
  },
};
