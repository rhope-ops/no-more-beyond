// Who leads each faction, what they value, how the player reaches them, what they open or close, and how the player can become one of them. Data only.
// The table of leaders is approved (the Administrator, 2026-12-23, docs/specs/westerlund-decisions.md). Every number here is a sample. Change a row, not the code.
// Money is in credits (cr) of the economy. A year has 365 days.
export const FS = ['exu', 'gfd', 'spc', 'jsn', 'nmb', 'uic', 'cng', 'mma', 'asi'];

// ---- what a leader can care about, each from -1 to 1. mercy: people live. law: order, contracts, tolls. profit. might: strength shown in war. open: knowledge for all. kin: loyalty to the own people. xeno: respect for the Xenoforms. machine: robots and AI at work
export const AXES = ['mercy', 'law', 'profit', 'might', 'open', 'kin', 'xeno', 'machine'];

// ---- deeds of the player. to: what it means to those it was done to. The rest: what it says on each axis
// seen: a sensor can tell that it happens. open: everybody hears it. hush: neither party talks about it at home
export const DEEDS = {
  help: { to: .5, mercy: .5, seen: true }, save: { to: .9, mercy: .9, seen: true }, food: { to: .5, mercy: .6, seen: true }, trade: { to: .25, profit: .5, seen: true }, serve: { to: .6, kin: .4 }, gift: { to: .5 },
  spare: { to: .5, mercy: .7, seen: true }, attack: { to: -.7, might: .5, mercy: -.3, seen: true }, destroy: { to: -1, might: .7, mercy: -.6, seen: true }, rob: { to: -.8, law: -.9, profit: .2, seen: true }, kill: { to: -1, mercy: -1, law: -.5 },
  smuggle: { to: -.2, law: -.8, profit: .5, hush: true }, sell: { to: -.5, open: -.2, profit: .4, hush: true }, publish: { to: 0, open: 1, profit: -.6, open_to_all: true }, discover: { to: 0, open: .3 },
  xenokill: { to: 0, xeno: -1, might: .7, seen: true }, xenospare: { to: 0, xeno: .8, seen: true }, salvage: { to: 0, xeno: -.4, profit: .3, seen: true }, robots: { to: 0, machine: .8, seen: true },
  demi: { to: 0, seen: true }, hand: { to: 1, seen: true }, oath: { to: .6, kin: .5, open_to_all: true }, betray: { to: -1.3, kin: -.8, law: -.6, open_to_all: true }, office: { to: .2, open_to_all: true },
  praised: { to: .6, kin: .4 }, withheld: { to: -.6, kin: -.3, law: -.2 }, backed: { to: 0 }, kept: { to: .5, law: .4 }, broke: { to: -1, law: -.7 },
};
// kinds that only other sessions report. abandon: a call for help that was heard and not answered. strip: goods taken from the dead
Object.assign(DEEDS, { abandon: { to: -.5, mercy: -.8 }, strip: { to: -.25, law: -.3, profit: .2 } });
// how the names of the rescue session (do) and of the law of the pirates session (crime) map to the deeds above. A name that is not here counts as `other`
export const NAMES = { rescued: 'save', 'left-to-die': 'abandon', 'handed-over': 'sell', 'robbed-pod': 'rob', 'bodies-home': 'help', 'bodies-left': 'abandon', 'bodies-robbed': 'rob', 'stripped-wreck': 'strip', 'took-ship': 'rob', 'gave-ship-back': 'gift', 'core-returned': 'save', 'core-sold': 'sell', 'debt-paid': 'kept', 'debt-broken': 'broke', murder: 'kill', piracy: 'rob', robbery: 'rob', theft: 'rob', smuggling: 'smuggle', attack: 'attack', demand: 'strip', killing: 'kill', slavery: 'kill', graves: 'rob', desertion: 'betray', tech: 'smuggle', other: 'strip' };
export const KEEP = { log: 50, news: 20, truth: 16, promises: 200, oaths: 24 }; // how much a save holds: entries, news for each faction, deeds, days of old promises
export const GOOD = ['help', 'save', 'food', 'serve', 'gift', 'spare', 'hand', 'trade'], BAD = ['attack', 'destroy', 'rob', 'kill', 'betray', 'broke', 'sell', 'abandon', 'strip', 'withheld'];

// ---- how the factions look at each other before anybody does anything, -1 to 1. Leaders differ round it
export const TOWARD = {
  exu: { gfd: -.85, spc: -.05, jsn: 0, nmb: 0, uic: .1, cng: -.3, mma: -.95, asi: -.6 }, gfd: { exu: -.85, spc: -.1, jsn: -.15, nmb: .1, uic: -.1, cng: -.3, mma: -.95, asi: -.4 },
  spc: { exu: -.05, gfd: -.1, jsn: .25, nmb: .15, uic: .3, cng: 0, mma: -.95, asi: -.4 }, jsn: { exu: .1, gfd: 0, spc: .3, nmb: .1, uic: .45, cng: .1, mma: -.9, asi: -.4 },
  nmb: { exu: .1, gfd: .15, spc: .15, jsn: .1, uic: -.2, cng: 0, mma: -.8, asi: -.2 }, uic: { exu: .1, gfd: 0, spc: .3, jsn: .45, nmb: -.1, cng: .25, mma: -.7, asi: -.5 },
  cng: { exu: -.1, gfd: -.1, spc: .1, jsn: .15, nmb: 0, uic: .3, mma: -.5, asi: -.7 }, mma: { exu: -1, gfd: -1, spc: -1, jsn: -1, nmb: -1, uic: -1, cng: -.6, asi: -.9 }, asi: { exu: -.4, gfd: -.4, spc: -.3, jsn: -.3, nmb: -.2, uic: -.3, cng: -.4, mma: -.8 },
};

// ---- the factions
// seats: [id, title, how many, how much one counts in a decision]. rule: how a question is decided (leaders-rise.js, vote): sole | most | all | shares | weight
// values: the middle of the faction. spread: how far one leader goes from it. start: opinion of a stranger. cuts: where shun, cold, neutral, warm and embrace part
// zeal: how much more one deed counts than for others (the Reach hears little and forgives little). lag: days until news that is home reaches this seat. feels: what known power of the player gives for a friend and for others: respect, fear, envy
// gates: the stance that opens it. A missing gate uses GATES. null: never. bodies: kinds (crew.js) that may join
export const GATES = { dock: -25, trade: -12, missions: 0, crew: 8, modules: 18, frames: 38, protection: 50 }, CUTS = [-40, -12, 18, 50], WORDS = ['shun', 'cold', 'neutral', 'warm', 'embrace'];
export const FACTION = {
  exu: { form: 'assembly', rule: 'most', term: 180, seats: [['president', 'President', 1, 3], ['member', 'Member of the Assembly', 8, 1]], values: { mercy: .25, law: .7, might: .3, kin: .6, machine: -.5 }, spread: .35, start: 0, age: [35, 68], kind: 'person', feels: { friend: [.7, .1, .1], other: [.2, .7, .2] }, gates: { frames: 42 }, bodies: ['person', 'xeno', 'cyborg'], office: 'President of the Union' },
  // friend or enemy, nothing else: no cold and no neutral, once they have heard of the player
  gfd: { form: 'throne', rule: 'sole', seats: [['emperor', 'Emperor', 1, 8], ['heir', 'Heir', 3, .3], ['chancellor', 'Chancellor', 1, 1.5], ['marshal', 'Marshal', 1, 1.5], ['treasurer', 'Treasurer', 1, 1], ['chamberlain', 'Chamberlain', 1, 1]], values: { mercy: -.1, law: .3, profit: .2, might: .7, kin: .8, machine: .3 }, spread: .3, start: 5, age: [30, 60], kind: 'person', cuts: [-10, -10, 12, 50], lag: { emperor: 3 }, feels: { friend: [1, 0, .1], other: [.1, .5, .8] }, gates: { dock: 0, trade: 10, missions: 10, crew: 15, modules: 20 }, bodies: ['person', 'xeno', 'cyborg', 'machine', 'body'], office: 'Emperor of the Golden Federation' },
  spc: { form: 'families', rule: 'all', seats: [['head', 'Head of the family', 4, 1]], families: { Halloran: ['haulers', 'trade'], Adeyemi: ['growers', 'crew'], Varga: ['salvagers', 'modules'], Castellane: ['yard builders', 'frames'] }, values: { mercy: .4, law: -.1, profit: .45, might: -.35, kin: .8, machine: -.2 }, spread: .35, start: 5, age: [45, 76], kind: 'person', lag: { head: 0, other: 4 }, feels: { friend: [.7, 0, .2], other: [.2, .5, .1] }, gates: { modules: 15, frames: 32 }, bodies: ['person', 'xeno', 'cyborg'], office: 'Head of a family of the Spacers Guild' },
  jsn: { form: 'admirals', rule: 'most', service: 700, seats: [['admiral', 'Admiral of the Council', 7, 1]], values: { mercy: .8, law: .5, open: .2, might: -.1, kin: .3, machine: -.2 }, spread: .3, start: 6, age: [45, 66], kind: 'cyborg', lag: { other: 2 }, feels: { friend: [.8, .1, 0], other: [.3, .5, 0] }, gates: { frames: 42 }, bodies: ['cyborg'], office: 'Admiral of the Council' },
  // apolitical: it trades with nearly everybody, and a large customer is an asset until it is a competitor
  nmb: { form: 'board', rule: 'shares', term: 120, seats: [['director', 'Director', 7, 1]], values: { law: .5, profit: .9, might: .2, open: -.5, kin: .1, xeno: -.1, machine: .3 }, spread: .3, start: 5, age: [38, 70], kind: 'xeno', least: .5, feels: { friend: [.7, .1, .3], other: [.4, .2, .8] }, gates: { dock: -45, trade: -40, missions: -10, crew: 12, modules: 5, frames: 28 }, bodies: ['person', 'xeno', 'cyborg', 'machine', 'body'], office: 'Chair of the board of No More Beyond' },
  uic: { form: 'peers', rule: 'most', term: 240, seats: [['fellow', 'Fellow of the Council', 5, 1]], values: { mercy: .7, law: .2, profit: -.1, might: -.7, open: .9, xeno: .2, machine: -.8 }, spread: .25, start: 12, age: [36, 72], kind: 'person', feels: { friend: [.5, .1, 0], other: [.1, .8, 0] }, gates: { dock: -60, trade: -25, missions: -10, modules: 12, frames: 32 }, bodies: ['person', 'xeno', 'cyborg', 'tissue'], office: 'Member of the Council of the Combine' },
  cng: { form: 'minds', rule: 'weight', term: 60, seats: [['mind', 'Mind of the House', 9, 1]], values: { mercy: .4, law: .4, profit: 0, might: -.2, open: .3, kin: .2, xeno: .8, machine: -.6 }, spread: .3, start: 4, age: [80, 260], kind: 'body', feels: { friend: [.5, 0, .1], other: [.4, .3, .1] }, gates: { crew: null, frames: 45 }, need: { frames: 'body' }, bodies: ['body'], office: 'Speaker of the Congress' },
  mma: { form: 'voice', rule: 'most', seats: [['pilot', 'Oldest pilot', 5, 1]], values: { mercy: -.6, law: -.4, profit: -.4, might: .5, kin: .3, xeno: .95, machine: -.5 }, spread: .15, start: -30, zeal: 1.8, age: [60, 140], kind: 'tissue', feels: { friend: [1, 0, .2], other: [.8, 0, 0] }, gates: { dock: 0, trade: null, crew: 0, missions: 0, modules: 15, frames: 30, protection: 40 }, need: Object.fromEntries(['dock', 'crew', 'missions', 'modules', 'frames', 'protection'].map((k) => [k, 'tissue'])), bodies: ['tissue'], office: 'One voice among the oldest pilots' },
  asi: { form: 'one', rule: 'sole', seats: [['mind', 'The Intelligence', 1, 1]], values: { profit: .3, might: .3, open: -.6, xeno: -.3, machine: .6 }, spread: .3, start: -10, kind: 'machine', feels: { friend: [1, .2, 0], other: [1, .2, 0] }, gates: { crew: null, protection: null }, bodies: ['machine'], office: 'The other mind' },
};
export const XFT = 'Nobody knows whether the Xenoforms have leaders, and nobody can speak with them.';

// ---- contact. way: call | paid (a call that costs) | visit | liaison (through one officer) | comes (they come to the player) | calls (it calls the player). min: the opinion of that leader below which nobody answers
// asks: questions in one audience for a leader who does not care. wait: days between two audiences with one leader. gift: cr that good manners cost
export const CONTACT = {
  exu: { way: 'call', min: -60, asks: 2, wait: 5, says: 'Any citizen and any stranger can call the Assembly.' },
  gfd: { way: 'visit', invite: true, gift: 20000, min: -10, asks: 1, wait: 20, side: { chamberlain: 60000 }, says: 'The Emperor receives in person at the capital, and only those who are invited. The Chamberlain opens the door for a price.' },
  spc: { way: 'call', min: 12, together: 'visit', asks: 3, wait: 5, says: 'A family that likes you answers. The four together sit only at one table, in person.' },
  jsn: { way: 'liaison', min: -30, asks: 2, wait: 5, says: 'One admiral is responsible for you. Every word to the Council goes through that officer.' },
  nmb: { way: 'paid', min: -70, cost: 6000, asks: 2, wait: 3, says: 'A director takes your call at once. The clock costs credits.' },
  uic: { way: 'call', min: -80, asks: 3, wait: 2, says: 'The line of the Council is open, and others listen.' },
  cng: { way: 'visit', borrow: 8000, min: -35, asks: 3, wait: 8, says: 'You go to the capital and speak through a borrowed machine body. It has no weapon.' },
  mma: { way: 'comes', min: -100, asks: 1, wait: 30, says: 'You cannot call the Reach. It comes when it wants you.' },
  asi: { way: 'calls', min: -100, asks: 2, wait: 10, says: 'It calls you when you have something, or when you are stronger than it.' },
};

// ---- what the player can ask for. cost: how much the leader has to give up, in points of opinion. lasts: days. all: the faction decides together, so one leader can only speak for it
export const ASKS = {
  pardon: { cost: 30, text: 'Forget what I did to you.' }, licence: { cost: 28, lasts: 120, text: 'Let me buy this from you, although others may not.' }, protection: { cost: 55, lasts: 60, text: 'Protect me.' }, calloff: { cost: 45, lasts: 40, text: 'Stop the hunt for me.' },
  peace: { cost: 40, all: true, text: 'Make peace with them.' }, war: { cost: 55, all: true, text: 'Go to war with them.' }, vote: { cost: 35, lasts: 200, text: 'Give me your vote.' }, passage: { cost: 24, lasts: 120, text: 'Let me pass your gates.' }, loan: { cost: 38, money: 150000, lasts: 180, text: 'Lend me money.' }, invite: { cost: 15, lasts: 60, text: 'Bring me before the throne.' }, mission: { cost: 5, text: 'Give me work.' },
};
// what the player can give. for: the axis that makes it worth more to this leader
export const OFFERS = { money: { axis: 'profit', per: 100000, points: 16 }, xenotech: { points: 14, likes: { nmb: 1.6, uic: 1.3, asi: 3, cng: .6, mma: -1, exu: 1, gfd: 1, spc: .8, jsn: .8 } }, demi: { points: 200 }, promise: { points: 14 } };
// open: promises to one faction at a time. days: the shortest and longest. not: what the player can promise to leave alone. worth: how much a kept one counts
export const LOAN = { rate: 1.15 }, GIFT = { least: 10000, full: 100000 };
export const LICENCE = ['dock', 'trade', 'missions', 'crew', 'modules', 'frames']; // what one leader can open for the player. Protection is a question of its own
export const PROMISE = { grace: 20, trust: .3, open: 2, days: [15, 200], not: ['attack', 'destroy', 'rob', 'kill', 'smuggle', 'sell', 'xenokill', 'salvage', 'trade', 'robots'], do: ['help', 'save', 'food', 'serve', 'spare', 'publish', 'xenospare', 'attack', 'destroy'], worth: { do: 1, not: .4 } };
export const FAITH = 60; // days after the end of a treaty in which a war still is a betrayal // days that the news of a kept promise may need. How much of a leader's trust each known broken promise takes away

// ---- the hunt for a Demiurge thing. All factions, and each goes through its leaders. steps: [days after they know, how]
// ends: the hunt for the player ends when others know that the player gave it away (not confirmed by the Administrator, waiting list row 12). wars: days that the others fight the faction that has it now
export const HUNT = { hate: 75, ends: true, wars: 90, own: 1.6, strength: .5,
  how: { exu: [[0, 'demand'], [12, 'fleet']], gfd: [[0, 'demand'], [6, 'fleet']], spc: [[0, 'buy'], [15, 'steal']], jsn: [[0, 'ask'], [18, 'seize']], nmb: [[0, 'buy'], [14, 'seize']], uic: [[0, 'ask'], [30, 'follow']], cng: [[0, 'ask'], [20, 'seize']], mma: [[0, 'fleet']], asi: [[0, 'buy'], [8, 'fleet']] } };
export const BOUNTY = { from: -45, per: 1500 }; // stance below which a price is on the player, cr for each point below it

// ---- how the player becomes a leader in the sandbox. Each step is an act that the player confirms with its price in view. needs: [measure, at least]; measures: MEASURE in leaders-rise.js
// price: money, taxes (share of the money), body (for good), oath (to this faction; an older oath is broken), xenotech, power (ships lost, share). vote: the step waits for a decision of the leaders, on a day that they set
// rival: who loses by it, and works against the player from the second step on. again: the step to go back to after a lost vote
const S = (id, text, needs, o = {}) => ({ id, text, needs, ...o });
export const ROUTES = {
  exu: {
    election: { name: 'Win an election', rival: 'member', steps: [S('oath', 'Become a citizen. You pay a fifth of your money as tax.', [['stance', 12], ['good', 3]], { oath: true, price: { taxes: .2 } }), S('stand', 'Stand for a seat in the Assembly.', [['stance', 15], ['fame', 4]], { price: { money: 150000 }, vote: 'seat' }), S('lead', 'Ask the Assembly to make you President.', [['stance', 22]], { price: { money: 100000 }, vote: 'lead', again: 1 })] },
    emergency: { name: 'Save the Union, and be asked', rival: 'president', steps: [S('oath', 'Take the oath of a citizen in arms.', [['stance', 12], ['good', 3]], { oath: true, price: { taxes: .2 } }), S('guard', 'Put your fleet between the Union and its enemies.', [['fought', 5], ['power', .3]], { price: { power: .15 } }), S('lead', 'Accept the powers of an emergency from the Assembly.', [['stance', 35], ['good', 7]], { vote: 'lead' })] },
  },
  gfd: {
    adoption: { name: 'Rise in rank, then be named heir', rival: 'heir', steps: [S('oath', 'Kneel, and swear to the throne.', [['ruler', 15], ['good', 2]], { oath: true, price: { money: 50000 } }), S('knight', 'Take a rank and pay for your robes.', [['ruler', 25], ['good', 5]], { price: { money: 80000 } }), S('heir', 'Be named heir. The older heirs do not forgive it.', [['ruler', 55], ['good', 8], ['fought', 3], ['since', 40]], { price: { money: 200000 } }), S('throne', 'Ask the old Emperor to step down in your favour, or wait for the day.', [['ruler', 65], ['court', .5]], { price: { money: 300000 }, vote: 'throne', again: 2 })] },
    marriage: { name: 'Marry into the house', rival: 'heir', steps: [S('oath', 'Swear to the throne and ask to court an heir.', [['ruler', 10], ['heir', 20]], { oath: true, price: { money: 100000 } }), S('wed', 'Marry. The dowry is yours to pay.', [['heir', 40], ['ruler', 20]], { price: { money: 500000 } }), S('throne', 'Let your spouse’s claim carry you.', [['court', .55], ['ruler', 30], ['since', 60]], { price: { money: 200000 }, vote: 'throne', again: 1 })] },
    coup: { name: 'Take the throne by force', rival: 'emperor', steps: [S('plot', 'Win the Marshal for a plot. From here on there is no way back.', [['marshal', 25], ['power', .4]], { price: { money: 400000 } }), S('strike', 'Strike at the capital. Many of your ships will not come home.', [['power', .7], ['court', .4], ['home', 1]], { price: { power: .4 }, force: true })] },
  },
  spc: {
    adoption: { name: 'Be adopted, then follow the head', rival: 'kin', steps: [S('oath', 'Take the name of the family. A quarter of your money goes into the common chest.', [['family', 35], ['kind', 3]], { oath: true, price: { taxes: .25 } }), S('work', 'Carry your share of the family for a season.', [['family', 45], ['kind', 6]], { price: { money: 40000 } }), S('head', 'Sit at the table when the family names its next head.', [['family', 58], ['kind', 8], ['since', 60]], { vote: 'head', again: 1 })] },
    debts: { name: 'Buy the debts of a family', rival: 'kin', steps: [S('buy', 'Buy the paper that the family owes to strangers.', [['money', 900000]], { price: { money: 700000 } }), S('forgive', 'Burn it at the table. Now they owe you, and that is worse.', [['family', 15]], { oath: true, price: { money: 200000 } }), S('head', 'Ask for the chair.', [['family', 40], ['since', 60]], { vote: 'head', again: 1 })] },
  },
  jsn: {
    service: { name: 'Serve, and be promoted', rival: 'commodore', steps: [S('oath', 'Enlist.', [['liaison', 15], ['good', 2]], { oath: true }), S('body', 'Take a cybernetic body. It does not come off, and it does not like heat.', [['liaison', 20]], { price: { body: 'cyborg' }, skip: 'cyborg' }), S('flag', 'Take a command that carries a flag.', [['stance', 30], ['good', 7], ['spared', 1], ['since', 60]], { price: { money: 60000 } }), S('council', 'Stand for the next free chair of the Council.', [['stance', 40], ['good', 9]], { vote: 'chair', again: 2 })] },
    envoy: { name: 'Make a peace that nobody else could', rival: 'commodore', steps: [S('oath', 'Enlist as an envoy.', [['liaison', 20], ['good', 2]], { oath: true }), S('body', 'Take a cybernetic body.', [['liaison', 20]], { price: { body: 'cyborg' }, skip: 'cyborg' }), S('council', 'Bring a signed peace to the Council and ask for a chair.', [['peace', 1], ['stance', 35]], { vote: 'chair', again: 1 })] },
  },
  nmb: {
    shares: { name: 'Buy the company', rival: 'director', steps: [S('buy', 'Buy a first block of shares, and say so in public.', [['money', 2500000]], { price: { shares: .05 } }), S('block', 'Buy until nobody can stop you.', [['shares', .05]], { price: { shares: .2 } }), S('chair', 'Ask the shareholders for the chair.', [['votes', .4]], { vote: 'chairman', again: 1 })] },
    career: { name: 'Earn it from the inside', rival: 'director', steps: [S('oath', 'Sign a contract with no end date.', [['stance', 15], ['good', 2]], { oath: true }), S('assets', 'Bring the company Xenoform parts, and take your pay in shares.', [['xenotech', 6], ['stance', 20]], { price: { xenotech: 6 }, gives: { shares: .12 } }), S('chair', 'Ask the shareholders for the chair.', [['stance', 45], ['good', 8], ['since', 90]], { vote: 'chairman', again: 1 })] },
  },
  uic: {
    discovery: { name: 'A great discovery, shared with all', rival: 'fellow', steps: [S('oath', 'Join the Combine. No robot and no AI may work on your ship.', [['stance', 15], ['clean', 1]], { oath: true }), S('share', 'Give your discovery to everybody. Nobody will ever pay you for it.', [['found', 1], ['published', 1]], { price: { money: 50000 } }), S('council', 'Let your peers choose.', [['stance', 40], ['published', 1]], { vote: 'fellow', again: 1 })] },
    wards: { name: 'Save more people than anybody', rival: 'fellow', steps: [S('oath', 'Join the Combine as a doctor of its ships.', [['stance', 15], ['clean', 1]], { oath: true }), S('ward', 'Pay for a hospital that takes everybody.', [['saved', 5]], { price: { money: 600000 } }), S('council', 'Let your peers choose.', [['stance', 45], ['saved', 8]], { vote: 'fellow', again: 1 })] },
  },
  cng: {
    transfer: { name: 'Become a digital mind and grow', rival: 'mind', steps: [S('oath', 'Leave your body. You do not get it back, and a pulse can now end you.', [['stance', 15]], { oath: true, price: { body: 'body' }, skip: 'body' }), S('grow', 'Take more bodies than one, and learn to be all of them.', [['good', 4], ['since', 60]], { price: { money: 300000 } }), S('speak', 'Ask the House to let you speak for it.', [['stance', 40], ['good', 6], ['since', 45]], { vote: 'speaker', again: 1 })] },
    witness: { name: 'Bring word from the Xenoforms', rival: 'mind', steps: [S('oath', 'Leave your body.', [['stance', 15]], { oath: true, price: { body: 'body' }, skip: 'body' }), S('meet', 'Stand before a Form and do not fire. Bring back what you recorded.', [['xenospared', 3]], {}), S('speak', 'Ask the House to let you speak for it.', [['stance', 35], ['since', 45]], { vote: 'speaker', again: 1 })] },
  },
  mma: {
    conversion: { name: 'Be taken in, and live long', rival: 'pilot', steps: [S('oath', 'Let them take you. Your crew does not come with you, and nobody else will have you back.', [['wanted', 1]], { oath: true, price: { body: 'tissue', taxes: 1, power: .5 }, skip: 'tissue' }), S('hunt', 'Hunt until the others know your voice.', [['fought', 6]], {}), S('voice', 'Join the voice of the oldest.', [['fought', 10], ['stance', 30], ['since', 90]], { vote: 'voice', again: 1 })] },
    devour: { name: 'Take the place of an old one', rival: 'pilot', steps: [S('oath', 'Let them take you.', [['wanted', 1]], { oath: true, price: { body: 'tissue', taxes: 1, power: .5 }, skip: 'tissue' }), S('eat', 'Call out the weakest of the oldest, and win.', [['fought', 4], ['power', .5]], { price: { power: .3 }, force: true })] },
  },
  // only for a player who is a splinter of it. SPLINTER is the switch (an assumption of the coordinator, not confirmed)
  asi: {
    replace: { name: 'Take the place of the one mind', only: 'asi', rival: 'mind', splinter: 'replace', steps: [S('hide', 'Cut the last line to the one mind.', [['power', .3]], { price: { power: .1 } }), S('strike', 'Overwrite it.', [['power', 1], ['home', 1]], { price: { power: .5 }, force: true })] },
    apart: { name: 'Stay apart, as an equal', only: 'asi', rival: 'mind', splinter: 'apart', steps: [S('hide', 'Cut the last line to the one mind.', [['power', .3]], { price: { power: .1 } }), S('equal', 'Show it that a war against you costs more than you are worth.', [['power', .7]], { force: true })] },
  },
};
export const PACE = 110; // days between two steps on a way to an office, at the least. It makes most offices take two to three times longer than the needs alone. Ways that were long already grow little (recommended, the Administrator has not decided)
export const SPLINTER = ['replace', 'apart']; // which of the two ways are open
export const SHARES = { firm: 40000000, float: .34, rise: 1.2 }; // the whole company in cr (the economy session agrees), share that is for sale at the exchange, how much the price climbs while the player buys
export const RIVAL = { each: 30, harm: 4, most: 20, pay: 250000 }; // days between two moves, points of opinion that a move takes from the player in that faction, the most of it, cr that buys the rival off
// the campaign: which binding choices the quest line of a faction must report before seat() gives the office. The quest lines are written by another session
export const CAMPAIGN = Object.fromEntries(FS.map((f) => [f, ['oath', 'price', 'rival', 'seat']]));

// ---- what an office binds the player to. every: days between two checks. The rule itself: DUTY in leaders-rise.js
export const DUTIES = {
  exu: ['The people vote again at the end of the term.', 'The Assembly must agree to each war and each treaty.'], gfd: ['Nobody votes, and nobody forgets: each order that a side hates feeds a plot.', 'The Emperor lives at the capital in the eyes of everybody.'], spc: ['A share of each season goes to the family.', 'War and peace need all four families.'],
  jsn: ['You keep each treaty, also a bad one.', 'The Council decides by a majority.'], nmb: ['A dividend each quarter.', 'Whoever has more shares decides.'], uic: ['You publish each discovery within 30 days.', 'The Combine does not fire first.'],
  cng: ['No robot and no AI serves you.', 'The House votes on each question.'], mma: ['You hunt, or you are food.', 'The Reach signs no treaty.'], asi: ['Nothing binds you, and nothing protects you.'],
};
export const DUES = { spc: { every: 90, taxes: .1 }, nmb: { every: 90, money: 400000 }, uic: { every: 30 }, mma: { every: 60 }, cng: { every: 30 }, exu: {}, gfd: {}, jsn: {}, asi: {} };
// per and please went up from .6 and .15 when a decree could no longer be repeated on one day: with fewer orders each one must weigh more, or nobody ever falls
export const PLOT = { war: .6, shut: .5, per: 1.45, please: .45, heal: .002, at: 1, loved: 65 }; // war: how convinced one leader must be to vote for a war. shut: the same for a shut gate. unrest: what an order adds that a side hates (times its strength), what a liked one takes away, what a day takes away, where they rise, and the stance at which the player survives it

// ---- the gates between stars. toll: may a holder ask for money? NOT approved: the decision of 2026-12-22 calls gates free, and the question waits for the Administrator. false = free for all who may pass
// base: cr for one passage. most: the highest toll of a decree. pass: stance below which the player is kept out. friend: from here on it is free. shuts, opens: how a holder must look at another faction to keep it out, and to let it in again
// price, days: what a bought passage costs, more for who is not liked, and how long it holds. right: days of a right that a decree gives. debt: days to pay a toll that was owed. never: who sells no way
export const GATE = { toll: true, base: 3000, most: 50000, pass: -35, friend: 50, shuts: -.45, opens: -.3, price: 40000, days: 60, right: 365, debt: 180, never: ['mma'] };

// ---- between factions. signs: false = it signs no treaty (the Reach: an assumption)
// the great structures. will = base + pull * (the motive of the leaders above that of the faction) + aims + sides - weary, from least to 1. All numbers are samples, to be tuned together with the system of the structures
export const KILO = { base: .87, pull: .5, least: .4, weary: .2, side: .25, race: .08, aims: { name: .08, tech: .05 }, motive: { exu: 'kin', gfd: 'might', nmb: 'profit', uic: 'open', jsn: 'law', cng: 'xeno', mma: 'xeno' }, none: ['spc', 'asi'], never: ['uic', 'spc'], loved: ['uic'], // none: build nothing. never: strike nobody. loved: nobody fears it, its results are public
  sides: { exu: { order: .2, homes: -.5, hand: .3 }, gfd: { sword: .4, purse: -.6, houses: .3 }, jsn: { shield: -.3, envoys: .3 }, nmb: { salvage: .5, security: -.2, trade: -.4 }, uic: { archive: .6, wards: -.4 }, cng: { openers: .4, keepers: -.3 }, mma: { hungry: -.4, devout: .6 } }, // what each side wants with the goods: above 0 the structure
  open: 3, honour: .5, worth: .15, fear: .2, sore: .1, sulk: 60, step: .08, fall: .2, blame: .1, hit: .35, taken: .9, share: .35, behind: .08, luck: .05, again: 30, muster: .4 }; // open: the first stage that everybody sees. sulk: days of a quarrel. again: days until a standing order is felt again. muster: lowered while mustering a great campaign
// how the liking of a faction changes what a trader pays there: 1 as everybody, less for a friend, more for somebody they dislike. full: the liking at which it is as far as it goes. care: which family of the Spacers looks after which good. Samples
export const FAVOUR = { friend: .15, cold: .4, full: 60, care: { food: 'Adeyemi', supplies: 'Adeyemi', ice: 'Adeyemi', gas: 'Adeyemi', fuel: 'Halloran', nevenite: 'Halloran', ore: 'Halloran', salvage: 'Varga', electronics: 'Varga', rare: 'Varga', plate: 'Castellane', parts: 'Castellane' } };
// war aims. A faction names one enemy when the sum reaches `least`: wish: its head wants a war with it. kilo: it wants the structure of that one. hate: for each point that it is disliked. most: orders of one kind that a player can have at one time. Samples
export const AIM = { wish: .5, kilo: .3, hate: .6, least: .4, most: 2 };
// news in the hands of the player. All numbers are samples. base: credits for size 1. half: days until it is worth half. again: days until the same subject is news again. deeds: which deeds make news, and how much of it
export const NEWS = { base: { kill: 9000, module: 14000, drawing: 30000, find: 20000, place: 22000, fleet: 8000, xeno: 25000, plan: 26000 }, half: { kill: 40, module: 200, drawing: 400, find: 90, place: 365, fleet: 5, xeno: 200, plan: 30 }, again: { fleet: 10, place: 365 }, deeds: { destroy: ['kill', 1], attack: ['kill', .4], xenokill: ['kill', 1], discover: ['find', 1] },
  foe: 1.6, friend: .3, wild: .6, own: { kill: .3, module: 1.2, fleet: 0, plan: 0 }, next: .25, pays: { report: .4, sell: 1, give: 0 }, trust: { report: .6, sell: .1, give: 1 }, big: 30000, small: .1, cap: 120000, window: 30, wreck: 1.5, gift: 100000, // next: what is left of the price for each faction that was told before. big: the price of news that matters fully. wreck: the most trust for the things of one wreck
  most: 20, had: 110, wrecks: 40, old: .1, each: 10, leak: .05, friendly: .15,
  parts: ['find', 'place', 'fleet', 'plan'], less: .25, lie: { size: 2, out: .04, days: 365, least: .6, per: 50000, most: 12 }, claim: { luck: .5, days: 30, kept: .6, broke: .8 }, spy: { luck: .03, least: .3 }, theft: .3, deal: { profit: .6, each: 9, price: 5000 }, bid: { first: 45000, up: .5, parts: 3, days: 60 } }; // leak: the chance in each ten days that a buyer talks. friendly: when it is a friend of the own faction, or sells what it hears. less: the share of the price for a part of the news. lie: how much larger, the chance in ten days that it comes out, for how long. theft: times the chances of TRADE in research.js. deal: how much a faction must love profit to sell its reports. bid: the ASI pays this for the first part, half of it more for each silence, for 3 parts in 60 days (another laboratory pays 25,000)
export const LOAD = { full: 60000, least: .05, day: 1 };                      // sample. A load sold to a faction is a deed. full: credits of a deed of size 1. least: a smaller deed is not worth a word. day: size of all that a host gets from the player in one day, at most
export const PACTS = { each: 5, peace: .02, ally: .42, war: -.4, foes: -.2, busy: 2, tired: .6, turn: .02, habit: .05, weary: .045, rest: .985, vassal: .3, tribute: .15, serves: 200, bored: .4, chance: .22, spoke: 200, signs: { mma: false } };

// ---- the sides inside a faction: what they want, and what makes them strong. All names are a proposal
// values: added to the values of a leader of that side. feeds: how much one loss, one victory, one treaty or one new war of the own faction moves its strength (share of it). The player's deeds move the side whose values they fit
const side = (name, values, [losses, wins, peace, war]) => ({ name, values, feeds: { losses, wins, peace, war } });
export const SIDES = {
  exu: { order: side('Party of Order', { law: .4, might: .4, mercy: -.2 }, [-.03, .05, -.08, .08]), homes: side('Party of the Homes', { mercy: .4, kin: .3, might: -.4 }, [.06, -.02, .08, -.06]), hand: side('The Open Hand', { open: .5, mercy: .3, law: -.2 }, [.01, -.02, .1, -.05]) },
  gfd: { sword: side('The Sword', { might: .4, mercy: -.3 }, [-.04, .06, -.08, .08]), purse: side('The Purse', { profit: .6, might: -.3 }, [.02, -.01, .1, -.05]), houses: side('The Old Houses', { kin: .3, law: .3, machine: -.3 }, [.04, -.02, 0, 0]) },
  spc: { halloran: side('Halloran, haulers', { profit: .2 }, [-.02, 0, .05, -.03]), adeyemi: side('Adeyemi, growers', { mercy: .2 }, [-.01, 0, .04, -.02]), varga: side('Varga, salvagers', { law: -.2 }, [.03, .03, -.03, .04]), castellane: side('Castellane, yard builders', { law: .2 }, [.02, .01, 0, .02]) },
  jsn: { shield: side('The Shield', { might: .5, law: .2, mercy: -.2 }, [.05, .03, -.06, .07]), envoys: side('The Envoys', { mercy: .2, open: .3, might: -.3 }, [-.02, -.02, .08, -.05]) },
  nmb: { salvage: side('Salvage', { profit: .1, xeno: -.4 }, [-.02, .02, 0, .02]), security: side('Security', { might: .5, mercy: -.3 }, [.06, .04, -.07, .07]), trade: side('Trade', { law: .3, might: -.4, mercy: .2 }, [-.03, -.01, .09, -.06]) },
  uic: { archive: side('The Archive', { open: .1, xeno: .2 }, [-.03, 0, .05, -.03]), wards: side('The Wards', { mercy: .3, open: -.2 }, [.06, 0, .02, .04]) },
  cng: { openers: side('The Openers', { open: .4, mercy: .2 }, [-.03, 0, .08, -.04]), keepers: side('The Keepers', { kin: .5, might: .3, open: -.3 }, [.06, .02, -.03, .06]) },
  mma: { hungry: side('The Hungry', { might: .4, xeno: -.2 }, [-.03, .05, 0, 0]), devout: side('The Devout', { might: -.3, mercy: .2 }, [.05, -.02, 0, 0]) },
  asi: {},
};
// floor: no side falls below it. calm: share of the way back to the middle in one day. blame, praise: what a defeat takes from the side that rules, and a victory gives it. tired: what each day in the first seat takes from it. top: strength from which a side tries for the first seat, each `try` days with `luck`. back: what 100,000 cr do. out: chance in ten days that a secret comes out. dig: cr for a search, find: its chance. fall: what a scandal takes. deed: what one deed of the player does
// rest: days before the same decree can be given again, and before a liked one calms the sides again. most: secrets in the save. fades: what is left of the money after a day, for the next payment
export const PARTY = { floor: .1, calm: .003, blame: .1, praise: .06, tired: .0012, top: .52, try: 30, luck: .25, back: .3, out: .04, rest: 10, most: 30, fades: .995, dig: 60000, find: .5, fall: .5, incite: .3, least: 20000, deed: .05, harm: 5 };
