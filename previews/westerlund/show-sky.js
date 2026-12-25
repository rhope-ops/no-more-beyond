// The world part of the show room: skies, planets, generated places, Precursor Gates, mining, the campaign. Each element has its own file.
import { sky } from './show-sky-skies.js';
import { planets } from './show-sky-planets.js';
import { capital } from './show-sky-capital.js';
import { wild } from './show-sky-wild.js';
import { gates } from './show-sky-gates.js';
import { ring } from './show-ring.js';
import { sleepers } from './show-demi-ships.js';
import { ruins } from './show-demi-ruins.js';
import { nmbRing } from './show-nmb-ring.js';
import { nmbOutpost, nmbMiddle, nmbColony } from './show-nmb-outpost.js';
import { demComet } from './show-dem-comet.js';
import { mining } from './show-sky-mining.js';
import { dig } from './show-sky-dig.js';
import { campaign } from './show-world-campaign.js';
import { build } from './show-world-build.js';
export const ELEMENTS = [sky, planets, capital, wild, ring, sleepers, ruins, demComet, nmbRing, nmbOutpost, nmbMiddle, nmbColony, gates, mining, dig, build, campaign];
