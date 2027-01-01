// UIC, the roles: the white hulls of roles-nmb.js with other names and other work (fleet-uic.js). What was a drone is a probe that a person steers from far away.
import { roles as old } from './roles-nmb.js';
import { again } from './fleet-uic.js';
import { fieldSeason } from './carrier-uic.js';
export const roles = again(old, {
  role1: ['Control Group', 'Gunboat: it stands beside the experiment and makes sure that nothing disturbs it'],
  role2: ['Counterexample', 'Gunship: six guns behind one white wall. For those who say that peaceful people cannot shoot'],
  role3: ['Null Result', 'Lance frigate: two thin hulls round one gun. The best day is a day when it finds nothing to do'],
  role4: ['Safety Margin', 'Missile ship: 432 small cells that stop what flies at a laboratory ship. It never fires first'],
  role5: ['Working Theory', 'Cruiser: one tested part, made again and again. Laboratories in the middle, guns at the ends'],
  role6: ['Free of Charge', 'Freighter: 48 containers of medicine, tools and data for whoever needs them'],
  role7: ['Field Season', 'Probe carrier: streamlined twin-corridor flight decks, catapult tunnels and 28 remote probes steered from aboard', fieldSeason],
  role8: ['Proof by Force', 'Siege ship: three hulls round one beam. It opens dead rock for science, and a fortress only in need'],
  role9: ['Open Case', 'Recovery ship: it brings home a wreck, the people first, and finds out what happened'],
  role10: ['Full Disclosure', 'Sovereign: two prows and four long guns. The plans of the ship are in the public archive'],
  role11: ['Nine Questions', 'Remote probes: nine, each steered by a person on the mother ship. The small guns are for defense'],
  role12: ['Hands On', 'Sampling suit: 2.2 metres, one hand laser, eleven hours of air, and a bag for stones'],
  role13: ['Open Question', 'Probe: a sealed capsule for one trip. It sends all that it sees to everyone who listens'],
});
