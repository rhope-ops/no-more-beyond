// Three ruins of the Demiurges on the page. All of them still do what they were made for, and nobody can say how.
import { HEROES } from './ruins-demis.js';
import { first, free, view } from './show-stored.js';

export const ruins = {
  id: 'ruins', group: 'world', name: 'Ruins that work', brief: 'Three places that the Demiurges left. Each one still does its work. The people show the size. Drag to look round.', free, first: (id) => first(`ring/${{ c1: 'well', l1: 'sea', a1: 'bridge' }[id]}`), dirs: { c: 'Light', l: 'Water', a: 'Stone' },
  versions: {
    c1: ['The well', 'You look down a shaft and see a sky. Its stars stand where they stood a million years ago.', view('ring/well', HEROES.well)],
    l1: ['The hanging sea', 'Rain falls up from the floor into a sea over your head. No instrument finds a force.', view('ring/sea', HEROES.sea)],
    a1: ['The bridge', 'It is only there where somebody walks. Each stone comes up one step before the foot.', view('ring/bridge', HEROES.bridge)],
  },
};
