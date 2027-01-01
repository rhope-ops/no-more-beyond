// Ultramarine Interstellar Combine (UIC): a corporation that wants the secrets of the Xenoforms and gives away all that it learns. Research first, no fight without a reason, people of every kind on board, no robots and no AI.
// The ships are the white hulls of fleet-nmb.js and roles-nmb.js, dressed again: ultramarine for saffron and violet, other names, other work. The geometry stays in those files, so a change there is a change here.
import { langs as was, models as old, pal as base, look as shine } from './fleet-nmb.js';
import './arms-nmb.js';
import { lean } from './lean.js';
export const pal = { ...base, whiteCans: 1, trim: '#2a45b4', nev: '#6f8dff', c3: '#2f4cae', fold: '#8fb0ff', beacon: '#dfe6ff', bay: '#eaf0ff', window: '#fff0d8', engine: '#c4d6ff' }; // arms: 'nmb' stays: they buy the same guns and the same radiators
const { sheen, ...plain } = shine; export const look = { ...plain, iri: '#1f3570', plume: '#b4caff' }; // white: the pearl belongs to No More Beyond
// new names and new text on an old model. The builder keeps its place in the list, so guns, holds and seeds stay
export const again = (set, names) => Object.fromEntries(Object.entries(names).map(([key, [name, role, fn]]) => [key, [name, role, fn || set[key][2], ...set[key].slice(3)]]));
export const langs = {
  A: ['White Laboratory', 'White ceramic, clean and closed, with sample vaults inside. The doors of the archive are open to everybody.'],
  B: ['Field Expedition', 'A black spine, white pods and a small crew. It goes to a strange place, measures it, and tells everyone what it found.'],
};
export const models = {
  A: again(old.A, {
    ship1: ['First Principles', 'Patrol ship: nine people who watch over a survey. Two guns, and orders to use them last'],
    ship2: ['Shared Findings', 'Research cruiser: forty people, two laboratories, four long guns that point away until somebody attacks'],
    ship3: ['Open Archive', 'Sample carrier: twelve sealed vaults. What is learned from them goes to every world, free'],
    ship4: ['Last Resort', 'Sovereign: a great beam that has two hundred keepers. They would rather talk'],
    craft1: ['Guest Lecture', 'Crew shuttle: fourteen seats, for guests of every kind of human'],
    craft2: ['Core Sample', 'Sampling ship: it takes a little ore, and a full record of the place'],
    craft3: ['Steady Hand', 'Tug: one pilot. Four small packs stop the turn of a rock, so it comes to the laboratory without a scratch'],
    station1: ['Reading Room', 'Outpost: thirty people, two berths, and a library that anybody may copy'],
    station2: ['The Institute', 'Base: laboratories, a hospital and a school. Ships of every flag are welcome'],
    mod: ['UIC modules', 'What each part of a ship does. The weapons are bought, and the plans of all the rest are free'],
    station3: ['The Commons', 'City: scholars from every world, and no locked shelves'],
  }),
  B: again(old.B, {
    ship1: ['Advance Notice', 'Scout: a crew of six goes first, and says that the others are coming'],
    ship2: ['Preprint', 'Courier: sixteen containers of samples and results. The news arrives before the proof'],
    // its containers are open to the sky: crews and cranes of every port can take them
    ship3: ['Long Study', 'Expedition ship: twelve containers of instruments, food for three years, eight guns for defense', (k) => { k.airy = true; old.B.ship3[2](k); }],
    ship4: ['Unless Provoked', 'Sovereign: one gun, 540 metres long. It has a rule, and the rule is its name'],
    craft1: ['Visiting Scholar', 'Crew shuttle: the seats are at one end and the engine is at the other'],
    craft2: ['Small Samples', 'Sampling ship: geologists at one end, and shut white works with a door in the nose at the other'],
    craft3: ['Lab Assistant', 'Tug: one pilot. Four packs calm the rock, one line pulls it, and a note says where it came from'],
    station1: ['Field Station', 'Outpost: far from all worlds, near the questions'],
    station2: ['Shared Results', 'Base: samples go in, knowledge goes out, and nobody pays for it'],
    mod: ['UIC modules', 'What each part of a ship does. The weapons are bought, and the plans of all the rest are free'],
    station3: ['Far Campus', 'City: a university with a hull. Half of its people were born on other worlds'],
  }),
};
// the look with real decks and containers has its yes for the six stations; the same stations of No More Beyond keep the old look until their new forms come (fleet-nmb.js)
for (const set of ['A', 'B']) for (const key of ['station1', 'station2', 'station3']) { const m = models[set][key], fn = m[2]; m[2] = (k) => { k.draft = true; fn(k); }; }
import { uicFlex } from './flex-uic.js';
models.A.flex1 = ['Open Question', 'Modular cruiser: a clean laboratory spine with swappable mission and instrument bays', uicFlex];
// the length of each model in metres: details too small to see at that size cost no triangles (lean.js)
lean(models, { Acraft1: 16, Acraft2: 171, Acraft3: 15, Aflex1: 493, Bcraft1: 21, Bcraft2: 177, Bcraft3: 14 }); // the other ships come from fleet-nmb.js and have it already
