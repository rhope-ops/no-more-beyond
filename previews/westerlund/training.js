// The first campaign of NMB as data that a later screen can play: seven missions that teach, the fight that asks for all of it, and what the fight earns. No three.js, no screen.
// All names and numbers are samples. The pilot is "you". skill: what the fight needs later. twist: what goes wrong.
//   PLAY[id] = { craft, actors: { name: { is: search (tags.js), side: 'own' | 'foe' | 'none', count } }, steps: [{ do, at, say, until: [[measure, op, value]] }], fail: [{ when: [measure, op, value], say, back }] }
//   The screen gives one sample each moment: { measure: value }, or { 'measure:actor': value } for one actor. A step ends when all of its `until` are true.
export const MEASURES = { distance: 'metres to the actor', speed: 'metres a second, relative to the actor', docked: '1 when the clamp holds you', scanned: '1 when the scan of the actor is complete', tonnes: 'tonnes of the load taken', hit: 'the kind of module that you destroyed', shield: 'per cent of the shield of the actor', off: 'seconds that its shield is still off', stopped: 'missiles stopped', boost: 'seconds between your overcharge and the hit', hull: 'per cent of your hull', towed: '1 when the load is where it must be', alive: 'people who live', time: 'seconds since the step began' };
export const VERBS = ['fly', 'dock', 'scan', 'mine', 'disable', 'board', 'tow', 'guard'];
const OPS = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '=': (a, b) => a === b };
export const holds = ([m, op, v], sample, at) => { const x = sample[`${m}:${at}`] ?? sample[m]; return x !== undefined && OPS[op](x, v); };

// ---------- the campaign: seven missions that teach, and the fight that asks for all of it. All names and numbers are samples. The pilot is "you".
// skill: what the fight needs later. twist: what goes wrong
export const MISSIONS = [
  { id: 'clamp', title: 'First day', teaches: ['fly', 'dock'], place: 'The carrier Human Resources, over an ocean world', goal: 'Leave the bay. Fly round the carrier. Your small shield stops the first hits. When it is full, it is off for 8 seconds. Come back into the clamp at less than 1 metre a second.', twist: 'The clamp of your bay does not close. Dock in the bay below, by hand, while the carrier turns.' },
  { id: 'rock', title: 'Paid by the tonne', teaches: ['scan', 'mine'], place: 'A slow field of ice and iron, two hours from the carrier', goal: 'Fly to the field. Scan the rocks and find the one with nevenite. Cut it with the mining laser until nothing is left. Dock with the load.', twist: 'The last part of the rock holds an old suit with a live beacon. Cut round it.' },
  { id: 'one', title: 'Only the engine', teaches: ['target one module'], place: 'The same field, on the far side', goal: 'A stolen hauler runs with the ore. Scan it to see its modules. Put your shots into the drive, and into nothing else.', twist: 'It hides behind the rocks that you left. The rocks that you cut are not there any more.' },
  { id: 'window', title: 'Eight seconds', teaches: ['break a shield', 'use the time when it is off'], place: 'The lane between two moons', goal: 'A raider has a shield. Fill it with fire until it fails. It is off for 8 seconds. Hit its shield emitter in that time.', twist: 'There are two raiders. One covers the other, so you must choose which shield fails first.' },
  { id: 'hold', title: 'Not today', teaches: ['active defence: overcharge the shield, fire flak'], place: 'A relay station with 60 people in it', goal: 'Missiles come in groups. Fire flak at the groups. Overcharge your shield for the one that gets through: 1 second, and then it is off for 8.', twist: 'The last missile is not for you. Put your own craft in its way.' },
  { id: 'intact', title: 'Do not scratch it', teaches: ['disable a ship', 'take it with its hull intact'], place: 'A quiet orbit round a dead world', goal: 'The company wants a courier whole. Its flak and missiles are real: overcharge once to get close. Fill its shield. In the off time, hit the drive and then the bridge power. Dock, and take it.', twist: 'Its crew starts to vent the air. Dock in 60 seconds, or you take an empty ship.' },
  { id: 'tow', title: 'Bring it home', teaches: ['tow'], place: 'From the dead world to the carrier', goal: 'Tow the courier to the carrier. Its mass is 20 times yours: pull early, brake early.', twist: 'A patrol finds you. You cannot turn fast with a line. Use flak and your shield, and do not let go.' },
  { id: 'fight', title: 'Lance and Missiles', teaches: [], place: 'The carrier group, over the ocean world', goal: 'One Xenoform, 1,500 metres long. You cannot kill it. Keep people alive, and open one chance for the fleet.', twist: 'It does not fight you. Nobody knows why it came. The carrier is in its way.',
    // each moment asks for one skill. It is measured, not scripted: both ways go on to the next moment
    moments: [
      { uses: 'clamp', skill: 'fly', moment: 'The bay breaks while you launch. Plates of the carrier fall with you.', test: ['hull', '>=', 100], well: 'You fly out between the plates. Your craft is whole.', badly: 'A plate hits you. One of your two missile rails is gone.' },
      { uses: 'rock', skill: 'scan', moment: 'The fleet fires at a hull that shows nothing. Scan it while it turns.', test: ['scanned', '=', 1], well: 'You find the dark place under the plates. The fleet gets the mark.', badly: 'The fleet fires blind. Its first shots do nothing.' },
      { uses: 'hold', skill: 'active defence', moment: 'It throws its light at your group. You see it 2 seconds before it lands.', test: ['boost', '<=', 0.5], well: 'You overcharge in the right second. The two craft behind you live. The one in front of you does not.', badly: 'Too early or too late: your shield is off, and you lose all three.' },
      { uses: 'rock', skill: 'mine', moment: 'The picket Due Diligence broke. A beam holds its crew section, and the wreck falls.', test: ['alive', '>=', 9], well: 'You cut the beam with the mining laser. Nine people drift free.', badly: 'You cut too deep, or too late. Five of nine live.' },
      { uses: 'window', skill: 'use the off window', moment: 'The fleet fills the shield of the Xenoform. For 8 seconds the plates stand open.', test: ['distance', '<=', 200], well: 'You are already close when they open.', badly: 'You arrive when they close. The fleet must pay for a second window.' },
      { uses: 'one', skill: 'target one module', moment: 'The dark place is 12 metres wide. You have one clear shot.', test: ['hit', '=', 'dark place'], well: 'One slug, one hit. It lets go of the carrier.', badly: 'You hit the plates. It still leaves, but it takes the cruiser with it.' },
      { uses: 'intact', skill: 'take a ship intact', moment: 'A cruiser without a crew drifts to the carrier with its drive on.', test: ['hit', '=', 'drive'], well: 'You stop the drive with one hit and take the ship. It fights again next year.', badly: 'You must break it. Its parts hit the carrier.' },
      { uses: 'tow', skill: 'tow', moment: 'The crew section of the picket falls to the planet.', test: ['towed', '>=', 1], well: 'You put a line on it and pull until your tanks are dry.', badly: 'The line breaks once. A tug must help, and it costs time.' },
      { uses: 'clamp', skill: 'dock', moment: 'No clamp, no lamps, no fuel. You bring nine people to an open bay by hand.', test: ['speed', '<', 1], well: 'You touch at less than 1 metre a second. Nobody says a word.', badly: 'You hit the deck hard. Everybody lives, and the craft does not.' } ] },
];
// What the fight earns. score: moments done well, of 9. Everybody is promoted. Who did badly pays for it
// Nobody fits a Xenoform part to a ship. A piece that somebody tows home goes to the laboratory of the faction, and research on it opens new modules or makes known ones better
export const OUTCOMES = [
  { id: 'best', from: 7, title: 'Excellent', ship: 'You choose: start1, start2 or start3. It is new.', ships: ['start1', 'start2', 'start3'], crew: 6, module: 'One module is free. You choose it. It is from the NMB list.', debt: 0, research: 'You also tow home a piece of plate that the Xenoform lost. NMB studies it. Later, new modules and better ones open on your list.' },
  { id: 'fair', from: 4, title: 'Good enough', ship: 'You get start1. One armour point is damaged.', ships: ['start1'], crew: 5, module: 'You pay for the first module.', debt: 12000, research: 'A tug brings the piece home. The research starts, but it is slow.' },
  { id: 'poor', from: 0, title: 'Promoted', ship: 'You get start2, 30 years old. Two of its places do not work until you repair them.', ships: ['start2'], crew: 4, module: 'You pay for the first module.', debt: 60000, research: 'The piece burns up over the planet. There is nothing to study.' },
];

const A = (is, side = 'own', count = 1) => ({ is, side, count }), step = (verb, at, say, ...until) => ({ do: verb, at, say, until }), fail = (m, op, v, say, back = 0) => ({ when: [m, op, v], say, back });
const carrier = A('model:nmb/P/carrier1');
export const PLAY = {
  clamp: { craft: 'craft4', actors: { carrier },
    steps: [step('fly', 'carrier', 'Release the clamp and leave the bay.', ['distance', '>', 100]), step('fly', 'carrier', 'Fly round the carrier. Your small shield stops the first hits. When it is full, it is off for 8 seconds.', ['distance', '<', 60]), step('dock', 'carrier', 'The clamp of your bay does not close. Go to the bay below.', ['distance', '<', 10]), step('dock', 'carrier', 'Dock by hand at less than 1 metre a second.', ['speed', '<', 1], ['docked', '=', 1])],
    fail: [fail('hull', '<=', 0, 'You hit the carrier. Start again from the bay.')] },
  rock: { craft: 'craft4', actors: { carrier, rock: A('kind:place matter:metal|ice|rock', 'none'), suit: A('model:nmb/S/rig1', 'none') },
    steps: [step('fly', 'rock', 'Fly to the field.', ['distance', '<', 500]), step('scan', 'rock', 'Find the rock with nevenite.', ['scanned', '=', 1]), step('mine', 'rock', 'Cut the rock until nothing is left.', ['tonnes', '>=', 40]), step('mine', 'suit', 'An old suit with a live beacon is in the last part. Cut round it.', ['tonnes', '>=', 48]), step('dock', 'carrier', 'Dock with the load.', ['docked', '=', 1])],
    fail: [fail('hit', '=', 'suit', 'The beacon stopped. Cut the last part again.', 3), fail('hull', '<=', 0, 'Your craft is lost. Start again.')] },
  one: { craft: 'craft4', actors: { hauler: A('model:spc/A/ship2', 'foe') },
    steps: [step('fly', 'hauler', 'A stolen hauler runs with the ore. Catch it.', ['distance', '<', 2000]), step('scan', 'hauler', 'Scan it to see its modules. It hides behind the rocks that you left.', ['scanned', '=', 1]), step('disable', 'hauler', 'Put your shots into the drive, and into nothing else.', ['hit', '=', 'drive'])],
    fail: [fail('hit', '=', 'bridge', 'You hit its crew. The company wanted the ship and the people.'), fail('hit', '=', 'cargo', 'The ore is lost. Aim at the drive.')] },
  window: { craft: 'craft5', actors: { raider: A('model:mma/P/fighter1', 'foe', 2) },
    steps: [step('disable', 'raider', 'Two raiders. One covers the other. Fill one shield until it fails.', ['shield', '<=', 0]), step('disable', 'raider', 'It is off for 8 seconds. Hit the shield emitter now.', ['hit', '=', 'shield'], ['off', '>', 0]), step('disable', 'raider', 'Stop the second raider.', ['hit', '=', 'drive'])],
    fail: [fail('off', '<', 0, 'The shield came back. Fill it again.'), fail('hull', '<=', 0, 'Your craft is lost. Start again.')] },
  hold: { craft: 'craft5', actors: { relay: A('model:nmb/P/station1') },
    steps: [step('guard', 'relay', 'Fire flak at the missile groups. 60 people are in the station.', ['stopped', '>=', 12]), step('guard', 'relay', 'One gets through. Overcharge your shield 1 second before it lands.', ['boost', '<=', 1]), step('fly', 'relay', 'The last missile is not for you. Put your own craft in its way.', ['distance', '<', 50], ['stopped', '>=', 13])],
    fail: [fail('hit', '=', 'station', 'The relay is hit. Start again.'), fail('hull', '<=', 0, 'Your craft is lost. Start again.')] },
  intact: { craft: 'craft6', actors: { courier: A('model:exu/P/craft1', 'foe') },
    steps: [step('fly', 'courier', 'Overcharge once and get close.', ['distance', '<', 800]), step('disable', 'courier', 'Fill its shield.', ['shield', '<=', 0]), step('disable', 'courier', 'Hit the drive.', ['hit', '=', 'drive']), step('disable', 'courier', 'Hit the bridge power.', ['hit', '=', 'bridge power']), step('board', 'courier', 'Its crew starts to vent the air. Dock in 60 seconds.', ['docked', '=', 1], ['time', '<=', 60])],
    fail: [fail('hit', '=', 'reactor', 'The courier is gone. The company wanted it whole.'), fail('time', '>', 60, 'The ship is empty of air. Try again from the drive.', 2)] },
  tow: { craft: 'craft6', actors: { courier: A('model:exu/P/craft1', 'none'), carrier, patrol: A('model:mma/P/fighter1', 'foe', 3) },
    steps: [step('tow', 'courier', 'Put a line on the courier. Its mass is 20 times yours.', ['towed', '=', 0], ['distance', '<', 100]), step('guard', 'courier', 'A patrol finds you. Use flak and your shield, and do not let go.', ['stopped', '>=', 6]), step('tow', 'carrier', 'Brake early. Bring it to the carrier.', ['towed', '=', 1], ['speed', '<', 2])],
    fail: [fail('hit', '=', 'courier', 'The courier is broken. Start again.'), fail('hull', '<=', 0, 'Your craft is lost. Start again.')] },
  fight: { craft: 'craft6', actors: { carrier, form: A('faction:xft size:capital', 'foe'), picket: A('model:nmb/P/role3'), cruiser: A('model:nmb/P/role5'), tug: A('model:nmb/P/craft3') },
    steps: [], fail: [] }, // the moments of MISSIONS are its steps. No moment is tried again
};

// ---------- the player of the data
export const start = (id) => ({ id, step: 0, done: false, said: PLAY[id].steps[0]?.say || '' });
export function tick(run, sample) {
  const p = PLAY[run.id], s = p.steps[run.step]; if (run.done || !s) return run;
  const bad = p.fail.find((f) => f.back <= run.step && holds(f.when, sample, s.at)); if (bad) return { ...run, step: bad.back, said: bad.say };
  if (!s.until.every((u) => holds(u, sample, s.at))) return run;
  const next = run.step + 1; return { ...run, step: next, done: next === p.steps.length, said: p.steps[next]?.say || '' };
}
// the fight: one sample for each moment. Everybody is promoted; the number of moments done well decides what it costs
export const moments = () => MISSIONS.find((m) => m.id === 'fight').moments;
export const judge = (i, sample) => holds(moments()[i].test, sample);
export const outcome = (results) => { const score = results.filter(Boolean).length; return { score, ...OUTCOMES.find((o) => score >= o.from) }; };
