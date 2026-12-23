// The talks: for each people its subjects, its voice, and what stands under its instrument. Data only. Every number here is a sample.
// Lines: { far, some, near, almost, yes, much, no, shut, bye }. A line is said by them, so it has no quotation marks and no number in it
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
  passage: { name: 'Passage', kind: 'pass', get: 'One passage through their gate' },
  // no session has a rule for this one yet: opinion and offer decide, as in ask(), and only what you give moves
  ransom: { name: 'Ransom', kind: 'plain', cost: 34, get: 'They let two of your people go' },
  radio: { name: 'On the radio', kind: 'radio' },
  bid: { name: 'Xenoform parts', kind: 'bid' },
  still: { name: 'What it costs', kind: 'still' },
};
// what each family of the Spacers Guild looks after at the table (leaders-data.js, families). Every other good: the haulers
export const CARE = { food: 'Adeyemi', supplies: 'Adeyemi', ice: 'Adeyemi', gas: 'Adeyemi', salvage: 'Varga', electronics: 'Varga', rare: 'Varga', plate: 'Castellane', parts: 'Castellane' };
export const GRUDGE = .15; // a family that hates you wants up to this much more than the price, one that loves you takes that much less. What is more than the price is a gift
export const HOUSE = ['cng', 'exu', 'jsn', 'uic']; // who decides by a vote (rule most or weight in leaders-data.js) votes in a talk too, also on a leave that one leader could give. In leaders-talk.js one leader is enough: an open choice
const say = (far, some, near, almost, yes, much, no, bye) => ({ far, some, near, almost, yes, much, no, bye });
export const PEOPLE = {
  xft: { name: 'The Form at Vane', short: 'Xenoforms', place: 'No station. No light. It was here before you came.', subjects: ['still'], give: 'You give', get: 'You get', agree: 'Give it', leave: 'Go away slowly',
    voice: { ...say('It looks at you.', 'It turned one leaf.', 'It does not turn away.', 'It waits. A little more.', 'It agrees.', 'It takes all of it. You gave too much.', 'It pulls back.', 'It does not move. You are smaller now.'), done: 'It is done. The thread is gone.' } },
  cng: { name: 'The Congress', short: 'Congress', place: 'The House divides. You speak through a borrowed body.', subjects: ['modules', 'goods', 'frames', 'protection', 'peace', 'passage', 'ransom'], give: 'You put to the House', get: 'The motion', agree: 'Call the vote', leave: 'Withdraw the motion',
    voice: { ...say('We have heard you. We are not moved.', 'We are listening.', 'It is not carried yet.', 'It is nearly carried.', 'The ayes will have it.', 'You offer more than the House asked for.', 'The House does not hear this motion.', 'The motion is withdrawn. The House thanks you for your time.'), done: 'It is carried. It is written down, and we do not forget.' } },
  spc: { name: 'The four families', short: 'Spacers', place: 'Everything lies on one deck, where all can see it.', subjects: ['goods', 'modules', 'frames', 'protection', 'peace', 'work', 'passage', 'ransom'], give: 'From your hold', get: 'From theirs', agree: 'Shake hands', leave: 'Pack up',
    voice: { ...say('You came a long way to show us an empty deck.', 'That is a start.', 'Put a little more down, and we can talk.', 'Nearly. Look at who is not nodding yet.', 'Good. That is fair for both of us.', 'That is too kind. We will remember it.', 'We do not trade with you today.', 'No harm done. The door stays open.'), done: 'Done. Load it before you change your mind.' } },
  exu: { name: 'The Assembly', short: 'Union', place: 'A writ goes round. Whoever agrees puts a name under it.', subjects: ['protection', 'goods', 'modules', 'frames', 'peace', 'pardon', 'work', 'passage', 'ransom'], give: 'You undertake', get: 'The writ says', agree: 'Seal the writ', leave: 'Take the writ back',
    voice: { ...say('It is in order. Nobody signs it.', 'Somebody has read it.', 'It goes round.', 'It wants a little more.', 'Enough of them have signed. It waits for the seal.', 'Nobody asked you for so much. It stands in the writ now.', 'The Assembly does not receive you.', 'The writ is burned. That is also the law.'), done: 'Sealed, and read out in every port of the Union.' } },
  jsn: { name: 'Under their guns', short: 'Navy', place: 'Seven admirals hold seven guns. One officer speaks with you.', subjects: ['protection', 'goods', 'modules', 'peace', 'pardon', 'work', 'passage', 'ransom'], give: 'You bring', get: 'You ask for', agree: 'Open the lock', leave: 'Turn away slowly',
    voice: { ...say('Hold your distance. Speak.', 'We are listening. We still aim.', 'Come nearer. Slowly.', 'Hold there. We are deciding.', 'You may come on board. Not all of us agree.', 'That is generous. We will write down who you are.', 'Turn round. This is the only warning.', 'Safe flight. We watch you leave.'), done: 'Agreed. You are under our guns now, and not in front of them.' } },
  nmb: { name: 'The account', short: 'No More Beyond', place: 'The clock runs, and you pay for it.', subjects: ['modules', 'goods', 'frames', 'loan', 'vote', 'protection', 'work', 'ransom'], give: 'Your column', get: 'Their column', agree: 'Sign', leave: 'Close the book',
    voice: { ...say('There is nothing in your column.', 'That is a number. It is not our number.', 'We see an offer. We do not see a reason.', 'The difference is small. So is our patience.', 'The account is balanced.', 'You pay above the market. We do not correct customers.', 'This account is closed.', 'The time is on your bill.'), done: 'Signed. A pleasure. It is always a pleasure.' } },
  uic: { name: 'The open line', short: 'Combine', place: 'Five fellows listen, and so does everybody else.', subjects: ['modules', 'goods', 'frames', 'protection', 'peace', 'work', 'passage', 'ransom'], give: 'You put in', get: 'You ask for', agree: 'Publish it', leave: 'End the call',
    voice: { ...say('We hear you. We do not follow you yet.', 'Go on. We are listening.', 'It becomes clearer.', 'Nearly the same thought. Say the last part again.', 'Enough of us think the same.', 'You do not have to give so much. Keep some for the next one.', 'We do not wish to speak with you. Everybody can hear why.', 'Thank you for the call. The record is public.'), done: 'It is published. Now nobody can take it back, not even we.' } },
  mma: { name: 'The Reach has come', short: 'The Reach', place: 'You did not call it. It holds your ship, and it is warm.', subjects: ['ransom', 'pardon', 'work'], give: 'You feed it', get: 'It lets go of', agree: 'Let it in', leave: 'Cut it off',
    voice: { ...say('We are not hungry for that.', 'It moved.', 'More. Closer.', 'We can taste you.', 'You are nearly one of us.', 'You bleed so easily.', 'It does not come. It does not want you yet.', 'It heals faster than you do.'), done: 'It lets go. Something of it stays on your hull.' } },
  asi: { name: 'It calls you', short: 'ASI', place: 'It knows what lies in your hold. It has already decided.', subjects: ['bid', 'goods', 'work'], give: 'It wants', get: 'It offers', agree: 'Take it', leave: 'Cut the line', silent: 'Say nothing',
    voice: { ...say('THE OBJECT. THEN WE SPEAK.', 'WE SEE IT.', 'THE OFFER IS CORRECT.', 'THE OFFER IS HIGHER. YOU DID NOTHING.', 'THE OFFER IS VERY HIGH. THIS IS NOT KINDNESS.', 'EVERYTHING THAT YOU OWN IS WORTH LESS THAN THIS.', 'YOU HAVE NOTHING.', 'IT IS CHEAPER TO TAKE IT.'), done: 'IT IS OURS. YOU ARE NOT INTERESTING NOW.' } },
  // what they say comes from pirates-talk.js. Here only the end stands, when nothing else is said
  pir: { name: 'A voice without a name', short: 'Pirates', place: 'It is close, and it has no lights on.', subjects: ['radio'], give: 'You answer', get: 'They want', agree: 'Say it',
    voice: { ...say('', '', '', '', '', 'Only noise. Nobody calls you.', 'You turn the radio off.'), done: 'The voice is gone.' } },
  gfd: { name: 'Audience before the throne', short: 'Federation', place: 'You go forward. Nobody told you to stop.', subjects: ['protection', 'goods', 'modules', 'pardon', 'work', 'loan', 'passage', 'ransom'], give: 'You lay down', get: 'You ask for', agree: 'Kneel and ask', leave: 'Go back',
    voice: { ...say('Who let this one in?', 'You may stand there. Not nearer.', 'You may come nearer.', 'The Emperor has seen you. Say it well.', 'It pleases us.', 'You are generous. It has been seen.', 'You are not received.', 'Walk backwards until the doors close.'), done: 'It is granted. Do not make us regret it.' } },
};
// the Intelligence buys Xenoform parts, and nobody understands its price. first: cr for one part, up: what silence adds, most: how often you can stay silent at most before it stops to want them (the seed decides, 2 to most)
export const BID = { first: 90000, up: .5, most: 5 };
// the Form: what it can take and give. pull: middle of what one thing is worth to it. The seed moves each by up to 60 %, and turns one of them into something that it hates. what: what really happens in the world; null: no system can do it yet
export const STILL = {
  give: [['days', 'Eleven days', 3, { days: 11 }], ['credits', '4,000 credits', .4, { credits: 4000 }], ['name', 'The name of your ship', 4, null], ['seen', 'What you saw at Vane', 5, null], ['cook', 'Your cook, for one night', 6, null], ['fuel', 'A little of your nevenite', 2, { nevenite: 20 }]],
  want: [['nevenite', 'Nevenite, 50 kg', 7, { nevenite: 50 }], ['path', 'A path that no gate has', 12, null], ['forget', 'It forgets you', 9, null]], tell: 'What it takes, you do not have any more.',
};
