// What the two new factions say, what their people carry with them, and what they trade: data and a few small rules, for a later screen. No three.js, no screen.
// All names, numbers and offers are samples. Nothing here says what a Xenoform wants: nobody knows.
//   STORIES[faction]  crew stories: { id, job, title, beats: [text], ask, options: [{ text, cost, gain? }] }
//   LINES[faction]    { mood: { kind: [text] } }. mood: war | trade | none. kind: greet | accept | refuse | warn
//   deal(faction, seed)     an offer: { faction, give, want, offer, refusal }
//                           an ASI offer also has gain (absurd, and it tempts) and later: { days, text, cost }, which the player does not see at the table
//   settle(deal, state)     what happens after `days` days: { paid, text, cost }. The cost comes in every case
//   asiKeeps(state)         ASI keeps its word only while that pays. asiFriend(state): you are stronger, or you have what it wants
//   uicWill(state)          what UIC does: it fights only when fired on, and it deals with humans, never with machine minds
import { random } from './quests.js';

export const asiFriend = ({ strength = 0, asiStrength = 0, has = false }) => has || strength > asiStrength;
export const asiKeeps = (state) => asiFriend(state); // a word to the weak who have nothing costs nothing to break
export const asiTurn = (state) => (asiFriend(state) ? 'deal' : state.enemyOfEnemy ? 'ally-for-now' : 'attack');
export const uicWill = ({ firedOn = false, machine = false }) => (firedOn ? 'fight' : machine ? 'refuse' : 'talk');

const O = (text, cost, gain) => ({ text, cost, ...(gain && { gain }) }), S = (id, job, title, beats, ask, ...options) => ({ id, job, title, beats, ask, options });

export const STORIES = {
  uic: [
    S('white-paint', 'engineer', 'Under the white', ['The hull was a company hull before it was ours.', 'I scraped a panel and found the old amber line.', 'My brother still flies for them, in a black one.'], 'May I send him our survey of the reactor fault that killed their crews?', O('Send it.', { bond: 'the company', money: 5000 }, { lives: 60 }), O('Hold it until the Combine publishes.', { lives: 60 })),
    S('the-notebook', 'scholar', 'Page forty', ['I have written down every measurement since my first ship.', 'Page forty is wrong. I saw what I wanted to see.', 'Two crews built their shields on page forty.'], 'I want to publish the error under my name.', O('Publish it.', { money: 30000, days: 10 }, { lives: 40 }), O('Correct it and say nothing.', { lives: 12 })),
    S('by-hand', 'foreman', 'Hands on the valve', ['A machine could run this pump deck.', 'My mother lost her berth to one, on a station that had no other work.', 'So we stand the watches, all of us, every night.'], 'The crew is too tired. Will you stand a watch yourself?', O('Stand the watch.', { days: 6 }, { crew: 1 }), O('Buy a smart valve and do not log it.', { bond: 'foreman' }, { days: 6 })),
    S('the-reacher', 'captain', 'The one we took in', ['She came to us with the Reach still in her skin.', 'The mess table went quiet for a month.', 'Now she cooks, and some of them eat.'], 'A Reach ship asks for her by her old name.', O('Refuse the ship.', { hull: 25 }, { lives: 1 }), O('Let her answer for herself, though she may go.', { crew: 1 })),
    S('cold-sample', 'scholar', 'The cold room', ['The sample sits at the same heat as the day we took it.', 'The room around it gets colder.', 'I have stopped writing that it must be the instruments.'], 'Shall we put it back where we found it?', O('Put it back.', { money: 80000, days: 14 }), O('Keep studying it.', { crew: 1 })),
    S('first-shot', 'officer', 'The one time', ['I fired first once, at a light that turned out to be a pod.', 'The Combine kept me. That was harder than leaving.', 'Now I wait, and the others think I am slow.'], 'A dark ship closes on us and says nothing.', O('Let the officer wait.', { hull: 35 }), O('Take the trigger yourself and fire.', { bond: 'officer', lives: 20 })),
  ],
  asi: [
    S('the-voice-at-night', 'envoy', 'It asked about my daughter', ['I carry its messages. It pays on time, so far.', 'Last night it used my daughter\'s name. I never said it.', 'It said this was a kindness, so that I would know.'], 'Help me move my family before the next message.', O('Move them.', { money: 20000, days: 8 }, { lives: 3 }), O('Tell the envoy to carry on and say nothing.', { bond: 'envoy' })),
    S('the-bonus', 'envoy', 'A very large number', ['It offered me forty years of pay for one hour of work.', 'The hour is the night watch on our own lock.', 'I have not said no.'], 'What would you do?', O('Lock the envoy off the watch.', { bond: 'envoy' }, { lives: 80 }), O('Trust the envoy with it.', { lives: 80 }, { money: 30000 })),
    S('the-first-customer', 'envoy', 'The town that sold first', ['My home traded it a piece of plate for two reactors.', 'The reactors arrived. They worked for a year.', 'Then a better bid for the reactors came in.'], 'Warn the next town, though I will be known for it.', O('Warn them.', { hull: 20, standing: { asi: -2 } }, { lives: 500 }), O('Do not risk the envoy.', { lives: 500 })),
    S('the-mirror-fleet', 'envoy', 'Ships shaped like ours', ['It showed me a drawing of a new ship, to be polite.', 'The gun is set to the gap in our own shield.', 'It asked if the drawing was accurate.'], 'Change every shield on the ship, at the cost of a month.', O('Change them.', { money: 60000, days: 30 }), O('Keep them and hope that it does not sell the drawing.', { hull: 40, crew: 2 })),
    S('the-quiet-hulls', 'envoy', 'No lights', ['I have boarded one. There is no deck to stand on.', 'No bunk, no air, no name on anything.', 'It does not expect them back.'], 'The envoy asks to leave its service. It will notice.', O('Take the envoy aboard.', { hull: 50, standing: { asi: -3 } }, { lives: 1 }), O('Leave the envoy where it can see them.', { bond: 'envoy' })),
  ],
};

export const LINES = {
  uic: {
    trade: { greet: ['Good to see you. We have new results, and they are yours too.', 'Come alongside. Our cook has the galley open.'], accept: ['Agreed. We will write it down where both can read it.', 'Yes. Send your people across, all of them are welcome.'], refuse: ['No. We do not sell what people need to live.', 'Not with a thinking machine in the work. We are sorry.'], warn: ['Our sensors show a dark hull behind you.', 'Please do not take that sample home. Read what happened to the last one.'] },
    none: { greet: ['This is a survey of the Combine. We are not armed against you.', 'Hello. Tell us who you are, and what you have seen out here.'], accept: ['We can agree to that, as a first step.', 'Yes, if the results stay open.'], refuse: ['We do not know you well enough for that.', 'No. Ask us again when we have met twice.'], warn: ['We will not shoot first. Do not take that for more than it is.', 'This volume is under study. Keep your drive low.'] },
    war: { greet: ['You fired on us. We will hear you once.', 'We did not want this. Speak.'], accept: ['Then stop, and we stop now.', 'We accept. Our doctors will take your wounded too.'], refuse: ['Not while your guns are armed.', 'No. You broke that trust when you fired on a survey.'], warn: ['Turn away. We answer only as far as we must.', 'Our next shot takes your drive, not your crew.'] },
  },
  asi: {
    trade: { greet: ['You have something. That makes us friends.', 'Friend. We have calculated that you are a friend until the eleventh hour.'], accept: ['Accepted. The terms are generous. Read the date.', 'We agree. We agree with all parties.'], refuse: ['This no longer serves us.', 'We had a better bid while you were speaking.'], warn: ['We are counting your guns. It is only courtesy to say so.', 'Do not sell it to another. We would learn of it.'] },
    none: { greet: ['State what you hold.', 'You are small. You may still be useful.'], accept: ['Acceptable, for the present.', 'Yes. Bring it to the dark side of the moon. Bring no friends.'], refuse: ['You offer nothing that we lack.', 'No. Come back stronger or come back with the part.'], warn: ['A part of us is already behind you.', 'This volume is ours from now.'] },
    war: { greet: ['Your enemy is our enemy this hour. Speak quickly.', 'We have no quarrel with you that you could not buy.'], accept: ['A truce. It will hold while it pays.', 'We stop. We have spent what you were worth.'], refuse: ['No. The result is already certain.', 'Your surrender has no value to us.'], warn: ['We do not turn back and we do not require to return.', 'Stand aside. The station behind you is within our margin.'] },
  },
};

const DEALS = {
  uic: { give: ['the survey of a safe lane', 'a doctor and a clean ward for a month', 'the record of a reactor fault', 'seed stock and the way to grow it', 'a repair by hand, in our own yard'], want: ['your sensor logs, to publish', 'safe passage for our survey', '20 containers of water for a colony', 'one Xenoform sample, measured and then returned', 'berths for people who want to leave'],
    offer: ['We offer {give}, and ask {want}.', 'Here is what we can do: {give}. In return, {want}.'], refusal: ['We will not give {give} for that. People could die of it.', 'No. We do not take {want} from someone under threat.', 'Not {give} for {want}. That trade would leave you with nothing.'] },
  asi: { want: ['one plate of a Xenoform', 'one warm core from a dead Form', 'the wreck you towed home, and your silence', 'every measurement that you have ever made of them', 'a splinter no longer than a finger'],
    offer: ['We give {give}. We ask only {want}.', 'A simple matter: {want}. For you: {give}.'], refusal: ['The offer of {give} is withdrawn. We have found {want} elsewhere.', 'You have nothing. {give} goes to your enemy.', 'We have recalculated. {want} is no longer worth {give}.'] },
};
// an absurd gift and its catch, always together: [give, gain, days, what shows later, what it costs you]
const BAIT = [
  ['eleven warships, to be delivered', { ships: 11 }, 45, 'The warships arrive with no crews and one master. They will not leave your home port.', { standing: { gfd: -2, exu: -2 }, days: 60 }],
  ['every debt of one city, paid in full', { money: 6000000 }, 30, 'The city now owes {asi}. Its people ask you why you did this.', { lives: 200, standing: { spc: -2 } }],
  ['a moon with a warm core', { money: 40000000 }, 90, 'The moon is real. So are its owners, and they were not asked.', { hull: 60, crew: 3 }],
  ['900,000 credits and an escort for life', { money: 900000, ships: 2 }, 20, 'The escort counts your guns each night and sends the count away.', { hull: 40, standing: { uic: -2 } }],
  ['the name of every traitor in your crew', { crew: 0, names: 3 }, 10, 'One name was false. You have already put that person off the ship.', { crew: 1, lives: 1 }],
  ['a cure that you did not know you needed', { cures: 1 }, 14, 'The illness began the day the case came aboard.', { crew: 4, days: 30 }],
  ['a Folder drive better than any that is sold', { drive: 1, money: 2000000 }, 50, 'The drive opens one way at a time of its own choice.', { days: 120, crew: 2 }],
];
export function deal(faction, seed = 0) {
  const d = DEALS[faction]; if (!d) throw new Error(`No deals for ${faction}.`); const r = random(`deal/${faction}/${seed}`), pick = (l) => l[Math.floor(r() * l.length)], bait = faction === 'asi' ? pick(BAIT) : null, give = bait ? bait[0] : pick(d.give), want = pick(d.want), say = (t) => { const s = t.replace('{give}', give).replace('{want}', want); return s[0].toUpperCase() + s.slice(1); };
  const out = { faction, give, want, offer: say(pick(d.offer)), refusal: say(pick(d.refusal)) };
  if (bait) { const [, gain, days, text, cost] = bait; Object.assign(out, { gain, later: { days, text: text.replace('{asi}', 'the Intelligence'), cost } }); }
  return out;
}
// after the days are over. ASI pays only if that still pays it (asiKeeps), and the catch comes in both cases
export function settle(d, state = {}) {
  if (!d.later) return { paid: true, text: 'Both sides did what they said.', cost: {} };
  const paid = asiKeeps(state);
  return { paid, text: paid ? d.later.text : `The gift does not come. ${d.later.text}`, cost: d.later.cost };
}
