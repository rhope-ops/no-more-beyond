// What a built ship feels like: how it moves, how long it can fight, and how its people live. Pure: no drawing, no library. sample: a number for the preview, free to change. law: known physics
// ship(q): q = { mass t, thrust MN, lift t, mw, heat, shed, hold MJ, crew, beds, wheel (beds with weight), large, free (empty core sections), berths, wheels, greens }
export const LOOP = 7.5e-4;                    // MJ/K for each tonne of ship: heat capacity of the coolant (sample, from FIT in parts.js: 3 MJ/K for 4,000 t)
export const RISE = 900 * .25;                 // K from the working temperature to HOT in battle.js: .85 to 1.1 of a radiator of 900 K
export const CARRY = 1.5;                      // sample: a ship may have 1.5 times the lift of its Folder engines. The hops get shorter as the mass grows, and after that no field closes
export const FIELD = .5;                       // sample: MW for each section, for artificial gravity. Only a frame over 400 m has it
export const ROOM = { section: 80, berths: 60, wheel: 900, least: 25, good: 150 }; // m3 of air that people can use (sample). least: law of practice, the smallest room for long trips that NASA accepts. good: about what each person has on the space station
export const SWAY = .15;                       // sample: morale moves the skill of the pilot by this much, up or down
const clamp = (x) => Math.max(0, Math.min(1, x));
export function ship(q) {
  const push = q.mass ? q.thrust * 1000 / q.mass : 0, over = q.heat - q.shed, hot = over > 0 ? q.mass * LOOP * RISE / over : Infinity; // law: a = F / m, and heat = capacity x rise
  const room = q.crew ? (q.free * ROOM.section + q.berths * ROOM.berths + q.wheels * ROOM.wheel) / q.crew : 0, weight = q.large ? 1 : q.crew ? clamp(q.wheel / q.crew) : 0, green = q.crew ? clamp(q.greens * 8 / q.crew) : 0, own = q.crew ? clamp((q.beds - q.crew) / q.crew) : 0;
  const morale = q.crew ? .4 * clamp((room - ROOM.least) / (ROOM.good - ROOM.least)) + .3 * weight + .2 * green + .1 * own : .5; // a crew of machines only has no morale
  return { push, hot, dark: q.mw ? q.hold / q.mw : 0, room, weight, green, morale, skill: (morale - .5) * 2 * SWAY, carry: q.lift * CARRY };
}
export const word = (m) => (m < .25 ? 'bad' : m < .45 ? 'poor' : m < .65 ? 'fair' : m < .85 ? 'good' : 'very good');
