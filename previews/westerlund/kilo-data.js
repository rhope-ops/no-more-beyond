// The kilo structures: numbers and words. No logic. The order and the plan: docs/tasks/westerlund-kilo.md. Every number is a sample, if the line does not say who decided it
// kg, days, credits. The bill is for the whole structure; SHAPE says how much of it each stage takes
export const SIZE = 1.05;                                                   // times each bill. The one lever for how many finish: measure again with kilo-long.mjs when the war or the economy changes
export const STAGES = ['drawings', 'hidden yards', 'frame', 'organs', 'first light'];
export const DAYS = [130, 190, 280, 280, 240];                           // the least days of each stage: 1,120 together, so nobody finishes before year 3
export const SHAPE = { heavy: [.02, .13, .45, .3, .1], fine: [.05, .1, .15, .35, .35] };
export const HEAVY = ['plate', 'parts', 'supplies', 'food'];
export const SECRET = 2;                                                 // up to this stage it is hidden
// the fleet and the towns keep this before the structure takes anything. The goods of eco.js: days of the need of the faction
export const KEEP = { plate: 3e8, parts: 4e7, supplies: 1e7, fuel: 3e7, nevenite: 1500 }, KEEPDAYS = 6;
export const NEED = [300, 800];                                         // good days of thinking until it finds: from the seed, and nobody knows it
export const READ = [.2, .4, .6, .8];                                    // parts of the way at which it reports something
export const FALSE = 15;                                                 // good days that a false lead costs
// stay: days that the thief guards what it took, then its ships go home
export const STRIKE = { stay: 90, hull: .22, rest: 150, jam: 60, dead: .15, falls: 3, again: .6, records: .5, most: 9, least: 2 };
export const RAIDED = { hull: .03, rest: 10, floor: .4 };                // what a raid of the war on the capital does to it
export const MEND = .003, MENDS = 4e6;                                   // share of the hull in a day, and kg of plate for it
export const VOICE = .006, WAIT = 365;                                   // share of the worth that gives the player the results. Days until a robbed or broken builder starts again
export const TAKES = [150, 450];                                         // people that the Reach takes in one raid
// noise: how much a fight nearby disturbs it. bill: kg to build. run: kg for each day of thinking. people: only the Reach
export const KILO = {
  gfd: { name: 'Saturn Array', before: 'The Crown', kind: 'sensor array', noise: .5, bill: { plate: 1.1e10, parts: 9.2e8, electronics: 2.4e7, gas: 9.2e4 }, run: { gas: 60 } },
  nmb: { name: 'Quartz Window', before: 'The Due Date', kind: 'temporal window', noise: .6, bill: { plate: 5.5e9, parts: 1.8e9, electronics: 1e8, nevenite: 5.5e5, salvage: 2.1e5 }, run: { nevenite: 20, gas: 40 } },
  uic: { name: 'Kuiper Telescope', before: 'Open Question', kind: 'telescope', noise: .6, bill: { plate: 1e10, electronics: 1e8, rare: 1.5e7, salvage: 3.9e4 }, run: { supplies: 1e5, electronics: 5e3 } },
  jsn: { name: 'Orthosie Observatory', before: 'The Long Watch', kind: 'listening device', noise: 1, bill: { plate: 6.9e9, electronics: 4.5e7, rare: 6.9e6, gas: 6.9e4 }, run: { gas: 60 } },
  exu: { name: 'Tsiolkovsky Telescope', before: 'The Meridian', kind: 'telescope', noise: .5, bill: { plate: 8e9, parts: 1.2e9, food: 2e8, electronics: 2e7 }, run: { food: 2e5 } },
  cng: { name: 'Quorum', kind: 'listening device', noise: 1, bill: { plate: 9.2e9, electronics: 1.5e8, rare: 2.2e7, gas: 3.7e4 }, run: { electronics: 1e4, gas: 20 } },
  mma: { name: 'Invocation', before: 'First Nerve', kind: 'listening device, grown', noise: .25, bill: { plate: 8.2e8, supplies: 1.4e8, food: 4.4e6, people: 4.4e4 }, run: { supplies: 1e5 } },
};
export const ALLY = { each: 90, stay: 180, help: 1.25, share: .1, load: 1.2e7 };     // the Spacers Guild: days between two choices, least days with one ally, how much faster the ally builds, share of their spare goods in one load, and kg of a freighter
export const RULES = { exu: 'break', gfd: 'break', mma: 'break', nmb: 'break', cng: 'break', jsn: 'jam', asi: 'take' }; // what a strike wants. UIC and Spacers Guild: no strike
export const PRICE = { notes: 38000, buy: 80000, hijack: 300000 };
export const ACT = { spy: { days: 3, ok: .7, seen: .15, hate: -6 }, steal: { days: 3, ok: .5, seen: .35, hate: -20 }, sabotage: { days: 3, ok: .5, seen: .4, hate: -30 }, wait: 30 };
export const HINT = { sold: .05, xeno: .02, most: .2 };                  // share of the way: notes of a rival, 1,000 kg of Xenoform technology, and the most of both together

// ground that the player finds for a builder. gives: kg that the miners of the builder take out of it in `days`. look: days to measure it. share: of its worth that counts as the part of the player. word: credits of help that the builder thanks for
export const CLAIM = { days: 200, look: 4, most: 8, share: .02, word: 1e5, gives: { moon: { plate: 1e9, parts: 2e8, rare: 2e6, nevenite: 6e4 }, rocks: { plate: 5e8, parts: 1e8, rare: 1e6 }, ring: { supplies: 5e7, plate: 2e8 }, ice: { supplies: 1e8 }, gas: { gas: 2e4 }, wreck: { salvage: 3e4, electronics: 1e7 } } };

// what the leaders say. No line tells what the makers or the Xenoforms are: nobody knows
export const WORDS = {
  gfd: { start: 'The Saturn Array will hear the makers before any pretender does.', run: 'Ten thousand dishes turn at one command.', lead: 'The Saturn Array has heard something. It is ours.', echo: 'It was an echo. The dishes turn again.', hit: 'They struck the Saturn Array. We will remember each name.', lost: 'The Saturn Array is in the hands of a thief.', found: 'The door of the makers lies open to the Emperor.', none: 'The Emperor waits. The dishes must come first.' },
  nmb: { start: 'We do not look far away. We look at another day.', run: 'The window is open. It costs more each hour.', lead: 'The window showed a date and a direction.', echo: 'The date was wrong. The invoice was not.', hit: 'Somebody broke company property.', lost: 'Our window has a new owner. For now.', found: 'We have the address. Now we talk about the price.', none: 'The board has not approved the next part.' },
  uic: { start: 'We build it in the open. Everybody may read what it sees.', run: 'It asks one question, all day and all night.', lead: 'A new result is public. Please check it.', echo: 'The result was wrong. We have published that too.', hit: 'They fired on a telescope.', lost: 'It was taken. The question stays ours.', found: 'We know where. So do you: it is published.', none: 'We need rare metals more than we need ships.' },
  jsn: { start: 'We will be quiet, and we will listen.', run: 'No engine burns near Orthosie Observatory.', lead: 'Something answered the silence.', echo: 'It was our own ship. We listen again.', hit: 'They were loud. It will take weeks to be quiet again.', lost: 'Strangers sit in our silence.', found: 'The Council knows the place. We will not go there alone.', none: 'Listen first. Build when the metal is here.' },
  exu: { start: 'People will read the sky, not machines.', run: 'A hundred thousand people look up tonight.', lead: 'A reader on the third line saw it first.', echo: 'We counted again. It was nothing.', hit: 'They killed readers at their desks.', lost: 'Tsiolkovsky Telescope was stolen from the people who built it.', found: 'The Union has found it, and the Union will vote on it.', none: 'The assembly asks each world for more.' },
  cng: { start: 'One question needs many minds.', run: 'We are quiet now. We are all one ear.', lead: 'We agree that we heard something.', echo: 'We agreed too early.', hit: 'Some of us are gone. The rest still listen.', lost: 'Somebody else speaks in our chamber.', found: 'We know the way. Come with us, in a body or without.', none: 'We need more bodies for more minds.' },
  mma: { start: 'It is small. It will grow.', run: 'It is awake. Do not speak near it.', lead: 'It turned its head.', echo: 'It dreamed.', hit: 'It bleeds, and it grows again.', lost: 'They cut it from us. It calls.', found: 'It knows the way home.', none: 'It is hungry. Bring people.' },
  spc: { start: 'We build no ear. We carry the parts for those who do.', ally: 'We fly with those who go farthest.', change: 'The road is longer with them. We found others.', found: 'We said that we would go along. We are packed.', none: 'Show us who goes to the frontier.' },
  asi: { start: 'BUILD IT. I WILL WAIT.', take: 'IT IS BETTER WITH ME.', run: 'IT THINKS FASTER NOW.', lead: 'I HAVE A RESULT. YOU DO NOT.', echo: 'THE RESULT WAS FALSE. IT WAS YOUR DESIGN.', lost: 'YOU TOOK BACK A COPY OF YOUR OWN MISTAKE.', found: 'I KNOW WHERE. WHAT DO YOU OFFER?', none: 'NOBODY HAS BUILT ANYTHING THAT I WANT.' },
};
