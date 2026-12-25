// Three ruins of the Demiurges on the page. All of them still do what they were made for, and nobody can say how.
import { HEROES } from './ruins-demis.js';
import { first, free, view } from './show-stored.js';

export const ruins = {
  id: 'ruins', group: 'world', name: 'Ruins that work', brief: 'Three places that the Demiurges left. Each one still does its work. The people show the size. Drag to look round.', free, first: (id) => first(`ring/${{ c1: 'well', l1: 'sea', a1: 'bridge' }[id]}`), dirs: { c: 'Light', l: 'Water', a: 'Stone' },
  versions: {
    c1: ['Presumed Observatory', 'A shaft with a sky at the bottom. Its stars stand where they stood a million years ago.', view('ring/well', HEROES.well)],
    l1: ['Presumed Reservoir', 'Rain falls up from the floor into a sea under the roof. No instrument finds a force.', view('ring/sea', HEROES.sea)],
    a1: ['Presumed Crossing', 'Each stone comes up one step before the foot. Behind the last step they fall again.', view('ring/bridge', HEROES.bridge)],
  },
};
