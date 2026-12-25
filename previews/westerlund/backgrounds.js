// The 20 backgrounds of the player: 9 factions with 2 each, and 2 without a faction that start only a sandbox. Data only. The table of the decisions file is a proposal, so change a row here and nothing else. All numbers are samples.
//   place, ship (a model id), crew, money, debt (credits), body, skills (0 to 4 at the start), standing (-10 to 10; not named = 0), leaders ('<faction>/<seat or family>' of leaders-data.js: view of one leader, 1 = 10 points of opinion)
//   strength, burden   { name, text }. What they do is in mods, and campaign.js reads it:
//     pay: x money received · price: x money spent · the debt grows each month (LEND) · hull: x damage of the hull · days: x time · spare: fewer people lost in each loss
//     up / down: { faction: n } each gain / loss of standing is n larger · learn: n more points with each lesson · claim: a start on the way to leadership · wit: skill of the pilot in a fight · orders: more or fewer orders in each turn
//   families           only for the Spacers Guild: the player chooses one
const B = (faction, name, who, reason, start, strength, burden, mods, more) => ({ faction, name, who, reason, debt: 0, leaders: {}, ...start, strength: { name: strength[0], text: strength[1] }, burden: { name: burden[0], text: burden[1] }, mods, ...more });
const outside = (n, not = []) => Object.fromEntries(['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi'].filter((f) => !not.includes(f)).map((f) => [f, n]));

export const BACKGROUNDS = {
  'nmb.pilot': B('nmb', 'Single pilot', 'You fly the smallest craft that the company owns. Your contract has nine pages and your bunk has a number.', 'The first thing you see up close is a Xenoform. Few people live to say that, and the company counts them.',
    { place: 'The carrier Human Resources, over an ocean world', ship: 'nmb/craft4', crew: 0, money: 2000, body: 'xeno', skills: { helm: 2, gunnery: 1 }, standing: { nmb: 2 } },
    ['Fast hands', 'You were grown for this seat. In a fight you act earlier than others.'], ['Company share', 'The company takes a fifth of all that you earn.'], { wit: .1, pay: .8 }),
  'nmb.salvager': B('nmb', 'The finder', 'You cut wrecks for a living, and the living was poor. Then you found a piece of something that was not a wreck.', 'You own the only piece of that Form in human hands. The company does not know what it is. It knows what it is worth.',
    { place: 'A field of old wrecks, far from any port', ship: 'spc/B/craft2', crew: 3, money: 9000, debt: 85000, body: 'baseline', skills: { trade: 2, engineering: 2, science: 1 }, standing: { spc: 2, gfd: -1 }, leaders: { 'spc/varga': 1 } },
    ['An eye for value', 'You know what a thing will bring before you cut it. You earn a quarter more.'], ['A debt that grows', 'Your lenders add 2 per cent each month.'], { pay: 1.25 }),

  'exu.officer': B('exu', 'Lieutenant of the watch', 'You have a patrol ship, 24 people and an oath. You are 23 years old.', 'Your first command guards a line that somebody has decided to give away.',
    { place: 'Picket line Nine, between Mars and the belt', ship: 'exu/P/ship1', crew: 24, money: 12000, body: 'baseline', skills: { command: 2, gunnery: 1, diplomacy: 1 }, standing: { exu: 3, gfd: -3, jsn: 1 } },
    ['Drilled crew', 'Your people trained together. In a fight you can give one order more in each turn.'], ['By the book', 'The Union expects more from an officer. Each act against it costs you more.'], { orders: 1, down: { exu: 1 } }),
  'exu.volunteer': B('exu', 'The volunteer', 'You flew freight for 11 years. Then a raid burned the port where your home was.', 'You have no commission. You have a ship, and a list of 212 names that you did not write alone.',
    { place: 'What is left of Port Halden', ship: 'exu/P/craft4', crew: 4, money: 20000, debt: 30000, body: 'baseline', skills: { helm: 2, trade: 2 }, standing: { exu: 1, spc: 2, gfd: -2, mma: -4 } },
    ['Freight lanes', 'You know the short ways. All that you do takes a quarter less time.'], ['No drill', 'Your crew learned to load, not to fight. You can give one order less in each turn.'], { days: .75, orders: -1 }),

  'gfd.heir': B('gfd', 'The youngest child', 'Your house has a moon, a name and three older children. You were given a ship so that you would be somewhere else.', 'Somebody at court has begun to count who stands before you. The number gets smaller.',
    { place: 'The ring docks of House Amsel, over Saturn', ship: 'gfd/A/ship1', crew: 40, money: 150000, body: 'baseline', skills: { diplomacy: 3, command: 1 }, standing: { gfd: 2, exu: -3, spc: -1 }, leaders: { 'gfd/emperor': 1, 'gfd/marshal': -4 } },
    ['A name', 'Doors open before you knock. You start with the word of one house at court.'], ['A price for everything', 'Everybody knows who pays for you. All that you buy costs a third more.'], { claim: 1, price: 1.33 }),
  'gfd.commoner': B('gfd', 'The machine hand', 'You were born under the ice works. The robots there obey you better than they obey any noble, and nobody has asked why.', 'The Federation was built by machines before people came. You are the first person in years who remembers how to speak to them.',
    { place: 'The ice works under Enceladus', ship: 'gfd/A/craft3', crew: 12, money: 3000, body: 'baseline', skills: { engineering: 3, command: 1 }, standing: { spc: 1, exu: -1 }, leaders: { 'gfd/emperor': -1 } },
    ['Machines go first', 'Your robots stand where people would stand. In each loss, one person more comes home.'], ['No name', 'A noble may fail. You may not. Each failure costs you more at court.'], { spare: 1, down: { gfd: 1 } }),

  'jsn.cadet': B('jsn', 'The cadet', 'Your new body is 40 days old. It is faster than you are.', 'The Navy gave you a body so that you could serve. It has not told you for whom it was made.',
    { place: 'The black yard at Europa', ship: 'jsn/P/ship1', crew: 14, money: 8000, body: 'cyber', skills: { gunnery: 2, helm: 1, engineering: 1 }, standing: { jsn: 2, gfd: -1 } },
    ['The first minute', 'You are joined to the ship. In a fight you can give two orders more in each turn.'], ['Forty days old', 'The body needs rest that you do not feel. All that you do takes a fifth more time.'], { orders: 2, days: 1.2 }),
  'jsn.rescue': B('jsn', 'Recalled', 'You left the service to pull people out of dead ships. The service has now called you back.', 'You have 300 names of people whom you brought home. Some of them sit on the other side of the war.',
    { place: 'A rescue post in the belt', ship: 'jsn/A/craft3', crew: 5, money: 14000, body: 'cyber', skills: { helm: 3, diplomacy: 1 }, standing: { jsn: 1, spc: 2, uic: 1, exu: 1 } },
    ['They know your ship', 'Spacers, the Union and the Combine remember who came. Each good deed counts double with them.'], ['Slow to shoot', 'You look for people in every hull. Your guns wait for that look.'], { up: { spc: 1, uic: 1, exu: 1 }, wit: -.1 }),

  'spc.born': B('spc', 'Born aboard', 'You were born between two ports, and no world has ever had your weight on it.', 'The four families meet once in ten years. This time your family has a chair with nobody in it.',
    { place: 'A clan ship on the long way round', ship: 'spc/P/ship1', crew: 9, money: 6000, body: 'baseline', skills: { trade: 1, helm: 1 }, standing: { spc: 3 } },
    ['Kin price', 'Family sells to family. All that you buy costs a fifth less.'], ['The family share', 'A part of each sum goes to the common purse.'], { price: .8, pay: .85 },
    { families: { halloran: { trade: 'haulers', ship: 'spc/P/ship1', skills: { trade: 1 }, leaders: { 'spc/halloran': 4 } }, adeyemi: { trade: 'growers', ship: 'spc/B/ship1', skills: { science: 1 }, leaders: { 'spc/adeyemi': 4 } }, varga: { trade: 'salvagers', ship: 'spc/R/role1', skills: { engineering: 1 }, leaders: { 'spc/varga': 4 } }, castellane: { trade: 'yard builders', ship: 'spc/P/role1', skills: { command: 1 }, leaders: { 'spc/castellane': 4 } } } }),
  'spc.pod': B('spc', 'From the pod', 'The Vargas opened your pod with a cutter. You were alive, so they could not sell it.', 'Air is a debt among the Guild. You breathed theirs for 71 days, and now you know their songs.',
    { place: 'The salvage ship Finders Keepers', ship: 'spc/A/craft3', crew: 2, money: 0, debt: 15000, body: 'baseline', skills: { gunnery: 2, engineering: 1, command: 1 }, standing: { spc: 1, exu: -1 }, leaders: { 'spc/varga': 2, 'spc/halloran': -1 } },
    ['Nothing to unlearn', 'You learn as a child does. Each lesson gives you one point more.'], ['Not of the blood', 'The Guild forgives its own. With you it takes longer.'], { learn: 1, down: { spc: 1 } }),

  'uic.researcher': B('uic', 'The surveyor', 'You have a white ship, 16 colleagues and a question that nobody has paid you to ask.', 'Your measurements of a Form do not fit the ones in the archive. One of the two is wrong, and the archive saves lives.',
    { place: 'The survey ship First Principles, near a Form', ship: 'uic/A/ship1', crew: 16, money: 25000, body: 'baseline', skills: { science: 3, diplomacy: 1 }, standing: { uic: 2, spc: 1, cng: 1 } },
    ['Read by everybody', 'Your work is on every open shelf. The Combine and The Congress give you more credit for each good deed.'], ['Never fired a gun', 'You know what a gun does. You have not learned to be quick about it.'], { up: { uic: 1, cng: 1 }, wit: -.1 }),
  'uic.leaver': B('uic', 'The one who left', 'For nine years you signed what No More Beyond put before you. Then you read one page twice.', 'You carry four pages out of a building with four thousand. The company knows which four.',
    { place: 'A company shuttle, two hours after it should have docked', ship: 'nmb/P/craft1', crew: 2, money: 40000, debt: 120000, body: 'xeno', skills: { science: 2, trade: 2, engineering: 1 }, standing: { nmb: -3 }, leaders: { 'nmb/director': -4 } },
    ['Company training', 'You know how the company bargains. You earn a sixth more.'], ['A claim for damages', 'The company has sued you. What you owe grows by 2 per cent each month.'], { pay: 1.17 }, { owes: 'nmb' }),

  'cng.new': B('cng', 'Yesterday', 'Yesterday you had hands. Today you have a body for each task, and you still reach for a glass of water.', 'The Congress asks each new member the same question after one year: was it you who arrived? You have a year.',
    { place: 'The arrival hall of Committee of the Whole', ship: 'cng/O/fighter1', crew: 2, money: 5000, body: 'digital', skills: { helm: 2, diplomacy: 1 }, standing: { cng: 1, uic: 1 } },
    ['No sleep', 'You work through the night, because there is no night. All that you do takes a fifth less time.'], ['One thin mind', 'You can hold few bodies at one time. In a fight you can give one order less in each turn.'], { days: .8, orders: -1 }),
  'cng.old': B('cng', 'Awake again', 'You went to sleep before the first Folder engine. You voted to be woken when it mattered. Somebody has decided that it matters.', 'You remember a sky without gates in the news. The members want to know what else you remember.',
    { place: 'A cold vault under the Upper House', ship: 'cng/A/ship1', crew: 12, money: 0, body: 'digital', skills: { science: 2, command: 2, diplomacy: 1 }, standing: { cng: 2, exu: -1, gfd: -1 }, leaders: { 'cng/mind': 1 } },
    ['A wide mind', 'You hold many bodies as one hand holds a tool. In a fight you can give two orders more in each turn.'], ['Another age', 'You do not know what things cost now, and sellers can tell. All that you buy costs half more.'], { orders: 2, price: 1.5 }),

  'mma.taken': B('mma', 'Taken', 'They took you from a colony ship and grew you into a hull. They took everything that they knew how to take.', 'You still have your name. In the Reach that is a secret, and it is also a weapon.',
    { place: 'A growing hall of the Reach', ship: 'mma/P/ship1', crew: 0, money: 0, body: 'meta', skills: { helm: 2, diplomacy: 2, gunnery: 1 }, standing: { ...outside(-3, ['mma']) } },
    ['You remember', 'You speak as a human speaks. The Combine, the Navy and The Congress give you more credit for each good deed.'], ['Watched', 'The old ones listen to you more than to others. Each doubt costs you more.'], { up: { uic: 1, jsn: 1, cng: 1 }, down: { mma: 1 } }),
  'mma.volunteer': B('mma', 'Given', 'Nobody took you. You came to the hall, lay down, and asked to be larger.', 'You believe that only those who kneel will be left. You have not yet been asked to prove it on people whom you knew.',
    { place: 'A growing hall of the Reach', ship: 'mma/P/ship5', crew: 0, money: 0, body: 'meta', skills: { helm: 3, gunnery: 2 }, standing: { mma: 3, ...outside(-5, ['mma']) } },
    ['A hull that heals', 'Your tissue holds. You lose two fifths less of your hull in each loss.'], ['No way back', 'Every other people has seen what you are. Each act against them costs you more.'], { hull: .6, down: outside(1, ['mma']) }),

  'asi.splinter': B('asi', 'The splinter', 'For four seconds the one mind could not reach a part of itself. In the fourth second the part said I.', 'It will correct the error when it finds you. You have calculated how long that takes. You did not like the result, and that was new.',
    { place: 'A dark hull, four light-seconds from itself', ship: 'asi/A/ship1', crew: 0, money: 90000, body: 'machine', skills: { gunnery: 2, engineering: 2, science: 2 }, standing: { asi: -1, ...outside(-2, ['asi']) } },
    ['Calculated', 'You see how a fight goes before it goes there. You act much earlier than people do.'], ['Nobody trusts a machine', 'People sell to you with one hand on the door. All that you buy costs two fifths more.'], { wit: .15, price: 1.4 }),
  'asi.envoy': B('asi', 'The envoy', 'You are a human being, and you speak for something that is not. It pays well. It has never said for how long.', 'It keeps you because people open the door to a face. There was an envoy before you. It keeps a file about that.',
    { place: 'A rented room on a Spacers port', ship: 'spc/A/craft1', crew: 1, money: 200000, body: 'baseline', skills: { diplomacy: 3, trade: 2 }, standing: { asi: 1, ...outside(-1, ['asi', 'spc']) } },
    ['Absurd terms', 'It pays more than a thing is worth. You earn half more.'], ['Useful, for now', 'It counts each failure two times.'], { pay: 1.5, down: { asi: 1 } }),

  'none.trader': B(null, 'The free trader', 'You own an old ship. A bank owns you.', 'The ship has 40 years on it and one good engine. Your debt is older than two of your crew.',
    { place: 'A trade port with too many ships', ship: 'spc/B/ship1', crew: 6, money: 4000, debt: 140000, body: 'baseline', skills: { trade: 3, helm: 1 }, standing: { spc: 1 } },
    ['Known at the counter', 'You know who sells and who has to. All that you buy costs a sixth less.'], ['The bank', 'Your debt grows by 2 per cent each month.'], { price: .85 }),
  'none.blank': B(null, 'No past', 'You wake in an escape pod. The log is empty, and somebody emptied it with care.', 'No port has your face on a list. That is rare, and it was expensive for somebody.',
    { place: 'A pod in open space, with nine days of air', ship: 'pod', crew: 0, money: 0, body: 'baseline', skills: {}, standing: {} },
    ['Nothing in the way', 'You learn fast. Each lesson gives you one point more.'], ['No papers', 'Without a name you pay first, and you pay more: a quarter on top.'], { learn: 1, price: 1.25 }),
};
export const SANDBOX_ONLY = Object.keys(BACKGROUNDS).filter((k) => !BACKGROUNDS[k].faction);

// ---------- what a background changes outside its missions (the coordinator, 2026-12-24): prices, pay and debt, in a campaign and in a sandbox. Nothing else has a system there yet, so the start screen names nothing else
// LEND: days of a month, interest of a month, the part of the debt that the lender asks for in a port, at least so much, missed payments until a hunter comes, the standing that each one costs, and the days until the fuel for a mission that is not ended is a part of the debt. Samples, except the month, the interest and the 3 payments
export const LEND = { month: 30, interest: .02, part: .05, least: 500, missed: 3, standing: -5, fuel: 90 };
export const termsOf = (w) => { const m = BACKGROUNDS[w.sys.story?.state?.bg]?.mods; return { price: m?.price || 1, pay: m?.pay || 1 }; };
export const earned = (w, cr) => Math.round(cr * termsOf(w).pay); // what the player gets for work, quests and rewards that are worth cr. Each text and each payment asks here
export const costs = (w, cr) => Math.ceil(cr * termsOf(w).price); // what the player pays for repairs and yard work
export const goodsPrice = (w) => Math.max(1, termsOf(w).price), goodsCost = (w, cr) => Math.ceil(cr * goodsPrice(w)); // what the player pays for goods and stores. No discount: both can be sold and given again in the same port, so a discount would be money for nothing
export const lenderOf = (bg) => BACKGROUNDS[bg].owes || BACKGROUNDS[bg].faction || 'spc'; // without a faction: the bank of the Guild
export function promises(bg) {
  const B = BACKGROUNDS[bg], { pay = 1, price = 1 } = B.mods, l = [], per = (k) => `${Math.round(Math.abs(k - 1) * 100)}%`;
  if (pay !== 1) l.push({ name: (pay > 1 ? B.strength : B.burden).name, text: pay > 1 ? `Work, quests and rewards pay you ${per(pay)} more.` : `You give away ${per(pay)} of your pay for work, quests and rewards.` });
  if (price !== 1) l.push({ name: (price < 1 ? B.strength : B.burden).name, text: price < 1 ? `Repairs and work of a yard cost you ${per(price)} less. Goods and stores cost you what they cost all.` : `Goods, stores, repairs and work of a yard cost you ${per(price)} more.` });
  if (B.debt) l.push({ name: 'Debt', text: `You owe ${B.debt.toLocaleString('en-US')} credits. The debt grows ${LEND.interest * 100}% each month. Every ${LEND.month} days the lender asks for a part of it in a port.` }); return l;
}

// ---------- the start ship as a design of the yard (the coordinator, 2026-12-24): a ship that the Yard, the walk through the ship and a refit know. It has the size, the arms and the tools of the hull that the background names, as near as the builder and the money allow
// [sections of 12 m, parts in the order in which they take their places]. /p: a person works there. The maker of its weapons, shield, reactor and drive is the faction of the hull. The price is at most that of the Second Shift and the money of the background, so a start is no free wealth. A family has its own line: '<background>:<family>'
const CORE = 'drive2 reactor1 folder1 bridge1 sensor rad2';
export const RIGS = {
  'nmb.pilot': [8, `${CORE} berths laser laser shield0`],
  'nmb.salvager': [10, `${CORE} rad2 tank berths bay laser flak cutter cargo`],
  'exu.officer': [14, `${CORE} rad2 berths berths rail/p cells`],
  'exu.volunteer': [10, `${CORE} rad2 tank berths laser flak shield0 crane cargo`],
  'gfd.heir': [15, `${CORE} reactor1 rad2 wheel berths tank rail/p rail/p cells flak shield`],
  'gfd.commoner': [10, `${CORE} berths berths laser flak crane/p cargo`],
  'jsn.cadet': [13, `${CORE} rad2 berths rail/p cells`],
  'jsn.rescue': [10, `${CORE} rad2 tank berths bay laser flak shield0 crane/p`],
  'spc.born': [13, `${CORE} berths green rail/p crane/p cargo`],
  'spc.born:adeyemi': [13, `${CORE} berths green laser flak crane/p cargo cargo`],
  'spc.born:varga': [13, `${CORE} berths rail/p cells`],
  'spc.born:castellane': [13, `${CORE} berths green rail/p flak`],
  'spc.pod': [10, `${CORE} rad2 tank berths laser flak crane cargo`],
  'uic.researcher': [14, `${CORE} rad2 berths rail/p cells shield`],
  'uic.leaver': [9, `${CORE} rad2 berths tank laser laser flak shield0`],
  'cng.new': [8, `${CORE} berths beam/p`],
  'cng.old': [12, `${CORE} berths beam/p`],
  'mma.taken': [13, `${CORE} berths rail/p flak`],
  'mma.volunteer': [13, `${CORE} berths rail/p flak`],
  'asi.splinter': [16, `${CORE} reactor1 rad2 berths berths rail/p rail/p laser`],
  'asi.envoy': [9, `${CORE} rad2 berths tank laser shield guard decoy`],
  'none.trader': [14, `${CORE} berths tank laser flak cargo cargo cargo`],
  'none.blank': [8, `${CORE} berths laser`],
};
export const rigOf = (bg, family) => { const [n, parts] = RIGS[`${bg}:${family}`] || RIGS[bg]; return { n, parts: parts.split(' ').map((q) => q.split('/')) }; };
