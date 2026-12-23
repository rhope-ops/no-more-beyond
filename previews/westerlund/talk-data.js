// The talks: for each people its subjects, its voice, and what stands under its instrument. Data only. Every number here is a sample.
// Lines: { far, near, almost, yes, much, no, shut, bye }. A line is said by them, so it has no quotation marks and no number in it
export const SUBJECT = {
  goods: { name: 'Goods', kind: 'goods' },
  trade: { name: 'Leave to trade', kind: 'ask', what: 'licence', gate: 'trade', get: 'Leave to trade here, 120 days' },
  modules: { name: 'Leave to buy modules', kind: 'ask', what: 'licence', gate: 'modules', get: 'Leave to buy modules, 120 days' },
  frames: { name: 'Leave to buy hulls', kind: 'ask', what: 'licence', gate: 'frames', get: 'Leave to buy hulls, 120 days' },
  protection: { name: 'Protection', kind: 'ask', what: 'protection', all: true, get: 'Their fleet protects you, 60 days' },
  pardon: { name: 'Pardon', kind: 'ask', what: 'pardon', get: 'They forget what you did' },
  peace: { name: 'Peace', kind: 'ask', what: 'peace', all: true, get: 'They speak for peace with your side' },
  loan: { name: 'Loan', kind: 'ask', what: 'loan', get: 'A loan of 150,000 credits, 180 days' },
  work: { name: 'Work', kind: 'ask', what: 'mission', get: 'Work from the top' },
  vote: { name: 'A vote', kind: 'ask', what: 'vote', get: 'One vote for you, 200 days' },
  // no session has a rule for these two yet: opinion and offer decide, as in ask(), and only the credits move
  passage: { name: 'Passage', kind: 'plain', cost: 22, get: 'One passage through their gate' },
  ransom: { name: 'Ransom', kind: 'plain', cost: 34, get: 'They let two of your people go' },
  still: { name: 'What it costs', kind: 'still' },
};
// what each family of the Spacers Guild looks after at the table (leaders-data.js, families). Every other good: the haulers
export const CARE = { food: 'Adeyemi', supplies: 'Adeyemi', ice: 'Adeyemi', gas: 'Adeyemi', salvage: 'Varga', electronics: 'Varga', rare: 'Varga', plate: 'Castellane', parts: 'Castellane' };
export const GRUDGE = .15; // a family that hates you wants up to this much more than the price, one that loves you takes that much less. What is more than the price is a gift
export const HOUSE = ['cng']; // the whole House votes, also on a leave that one mind could give (DUTIES in leaders-data.js: "The House votes on each question"). In leaders-talk.js one mind is enough: an open choice
const say = (far, near, almost, yes, much, no, bye) => ({ far, near, almost, yes, much, no, bye });
export const PEOPLE = {
  xft: { name: 'The Form at Vane', short: 'Xenoforms', place: 'No station. No light. It was here before you came.', subjects: ['still'], give: 'You give', get: 'You get', agree: 'Let go', leave: 'Go away slowly',
    voice: { ...say('It looks at you.', 'It does not turn away.', 'It waits. A little more.', 'It agrees.', 'It takes all of it. You gave too much.', 'It pulls back.', 'It does not move. You are smaller now.'), done: 'It is done. The thread is gone.' } },
  cng: { name: 'The Congress', place: 'The House divides. You speak through a borrowed body.', subjects: ['modules', 'goods', 'frames', 'protection', 'peace', 'passage', 'ransom'], give: 'You put to the House', get: 'The motion', agree: 'Call the vote', leave: 'Withdraw the motion',
    voice: { ...say('We have heard you. We are not moved.', 'Some of us will walk with you.', 'One more of us, and it is carried.', 'The ayes have it.', 'You offer more than the House asked for.', 'The House does not hear this motion.', 'The motion is withdrawn. The House thanks you for your time.'), done: 'It is carried. It is written down, and we do not forget.' } },
  spc: { name: 'The four families', short: 'Spacers Guild', place: 'Everything lies on one deck, where all can see it.', subjects: ['goods', 'modules', 'frames', 'protection', 'peace', 'work', 'passage', 'ransom'], give: 'From your hold', get: 'From theirs', agree: 'Shake hands', leave: 'Pack up',
    voice: { ...say('You came a long way to show us an empty deck.', 'Put a little more down, and we can talk.', 'Nearly. Look at who is not nodding yet.', 'Good. That is fair for both of us.', 'That is too kind. We will remember it.', 'We do not trade with you today.', 'No harm done. The door stays open.'), done: 'Done. Load it before you change your mind.' } },
  gfd: { name: 'Audience before the throne', short: 'Golden Federation', place: 'You go forward. Nobody told you to stop.', subjects: ['protection', 'goods', 'modules', 'pardon', 'work', 'loan', 'passage', 'ransom'], give: 'You lay down', get: 'You ask for', agree: 'Kneel and ask', leave: 'Go back',
    voice: { ...say('Who let this one in?', 'You may come nearer.', 'The Emperor has seen you. Say it well.', 'It pleases us.', 'You are generous. It has been seen.', 'You are not received.', 'Walk backwards until the doors close.'), done: 'It is granted. Do not make us regret it.' } },
};
// the Form: what it can take and give. pull: middle of what one thing is worth to it. The seed moves each by up to 60 %, and turns one of them into something that it hates. what: what really happens in the world; null: no system can do it yet
export const STILL = {
  give: [['days', 'Eleven days', 3, { days: 11 }], ['credits', '4,000 credits', .4, { credits: 4000 }], ['name', 'The name of your ship', 4, null], ['seen', 'What you saw at Vane', 5, null], ['cook', 'Your cook, for one night', 6, null], ['fuel', 'A little of your nevenite', 2, { nevenite: 20 }]],
  want: [['nevenite', 'Nevenite, 80 kg', 7, { nevenite: 80 }], ['path', 'A path that no gate has', 12, null], ['forget', 'It forgets you', 9, null]], tell: 'What it takes, you do not have any more.',
};
