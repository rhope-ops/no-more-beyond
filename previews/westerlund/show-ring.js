// The ring of the Demiurges on the page: from space, and four places on it. Nobody is there.
import { HEROES as FAR } from './ring-demis.js';
import { HEROES as NEAR } from './near-demis.js';

export const ring = {
  id: 'ring', group: 'world', name: 'The ring', brief: 'The home world of the Demiurges, if it was their home. All of it works. Nobody is there. The picture gets sharp in some seconds; drag to look round.', dirs: { c: 'From space', l: 'Land and water', a: 'Their works' },
  versions: {
    c1: ['A ring round a living world', 'The band is as wide as a continent. Its inner side has seas, weather and forests of its own.', FAR.ring],
    l1: ['The coast', 'Leaves of stone stand in the sea, each 900 metres high. The wind behind them never stops.', NEAR.coast],
    a1: ['The round sea', 'By day its water shows the night of another place. It has not one wave.', NEAR.gate],
    l2: ['The fall', 'A river comes out of the inner wall. The small dark thing in front of it is a ship.', NEAR.fall],
    a2: ['The city that still works', 'The streets are clean and the carriers fly on time. No one waits for them.', NEAR.city],
  },
};
