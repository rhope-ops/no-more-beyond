// UIC: the colonies have the white balls of colony-nmb.js for now. A form of their own is still to be designed.
import { white as old } from './colony-nmb.js';
import { again } from './fleet-uic.js';
export const colonies = again(old, {
  colony1: ['Alma Mater', 'A ball of 20 km on a black spine. Seven million people live, teach and study here'],
  colony2: ['Five Gardens', 'Five balls, each with the weather of another world. A million people see which plants grow where'],
  colony3: ['Work in Progress', 'The ball is half tiled. 300,000 people build it, and the plans are free for the next town'],
});
