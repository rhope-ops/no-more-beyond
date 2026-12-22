// The world part of the show room: skies, planets, Precursor Gates, mining, the campaign. Each element has its own file.
import { sky } from './show-sky-skies.js';
import { planets } from './show-sky-planets.js';
import { gates } from './show-sky-gates.js';
import { mining } from './show-sky-mining.js';
import { campaign } from './show-world-campaign.js';
export const ELEMENTS = [sky, planets, gates, mining, campaign];
