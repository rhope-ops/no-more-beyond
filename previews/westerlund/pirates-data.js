// Numbers and words for pirates.js. Data only. Every number is a sample, if the line does not say who decided it.
// Decided by the Administrator: no faction yet; mostly deserters; a handful of ships at most (2026-12-23). Any faction's ship can turn up stolen, with a repaint and added guns (2026-12-21).
// THE SWITCH for a firm pirate faction. null: every group stands alone. Later: { f: 'fre', name: 'The Name' }. Then groups join three times as easily, leave the loads of f alone, and each stolen ship carries f and the name (pirateThings). Leaders, a home and a law of their own come with that order: LAW in law-data.js takes one more line, and guilt works on names as it does today
export const FIRM = null;
export const MOST = 5;                                   // ships in one group, the ships of the player counted

// ---- mutiny (answers 13 and 15 of the interview: only at very low mood, and only with an officer who supports it; some stay loyal)
export const LOW = .5, RATE = .025;                     // mood is 0 (content) to 1 (as low as it goes). RATE: chance for each day at 1. Sample: .02 gave 680 days with pirates in 5 years when the fleets of all had food again, .025 gives 770
export const BIG = [1, .5, .12, 0];                      // by size: many people do not agree easily. A Sovereign never
// how easily a crew of this faction goes. mma: only a mind that fled its conversion (forced). Robots do not mutiny, so few people of the Federation can hold a ship. ASI, Xenoforms: never
export const RISE = { exu: 1, gfd: 1.1, jsn: .7, nmb: .8, spc: .8, uic: .7, cng: .15, mma: .8, asi: 0, xft: 0 };
export const CREW = { exu: 'person', gfd: 'person', jsn: 'cyborg', nmb: 'xeno', spc: 'person', uic: 'person', cng: 'body', mma: 'tissue' }; // who leads a ship that left this faction
// a stand-in until the crew session gives the mood. Each input 0 to 1: pay that is owed, food that is missing, lost fights, days from home
export const moodOf = ({ pay = 0, food = 0, lost = 0, away = 0 }) => Math.min(1, pay * .7 + food * .7 + lost * .75 + away * .15);

// ---- captains. The words are those of traits.js of the crew session, so a captain who was a person of a crew keeps them; a word that is not here changes nothing. Each trait has a good and a bad side. dare: how much of its own strength it risks. greed: what it asks and keeps. quarrel: times. home: wish to go back. harsh: people get hurt
export const TRAITS = {
  careful: { dare: -.2, says: 'Counts the guns twice, and misses good days' }, bold: { dare: .25, says: 'Goes first, also when nobody should' },
  greedy: { greed: .5, quarrel: 1.8, says: 'Finds the money, and keeps too much of it' }, honest: { greed: -.3, quarrel: .5, says: 'Equal shares, small demands' },
  cold: { harsh: 1, quarrel: 1.3, says: 'Is obeyed at once, and hated' }, kind: { harsh: -1, home: .3, says: 'No people are taken, no boats are shot at' },
  steady: { wait: 1, says: 'Can lie in the dark for weeks' }, homesick: { home: 1, says: 'Still writes letters home' },
  proud: { quarrel: 1.5, home: -1, says: 'Never bows, never goes back' }, stubborn: { grudge: 1, home: -.5, says: 'Knows who did not pay, and looks for their ships' },
};

// ---- the life of a group
export const FOOD = { start: 35, full: 80, low: 22, hopeless: 30 }; // days of supplies: at the start, after shopping, when it begins to worry; days without any until it gives up
export const SUPPLY = [160, 420, 1100, 3000];             // cr for a day and a ship, by size
export const HOPS = 3;                                    // days for one hop with worn engines (a fleet needs 2)
export const FIND = .4, AMBUSH = .2;                      // chance for each day to meet a load at a place that has some; more from a hiding place
export const ASK = .25;                                   // share of the worth of a load that it demands first
export const BOLDNESS = .9;                               // it attacks only when guard < own strength x BOLDNESS x (1 + dare)
export const SPARE = .2;                                  // share that attacks without a demand
export const ROOM = [15000, 45000, 120000, 0];            // cr of goods that fit into a stolen ship, by size
export const LIE = [4, 11];                               // days in hiding after a deed
export const MEND = { cr: 4000, less: .12, floor: .15 };  // cr for a repair without a yard; damage that it takes away; damage that only a yard can repair
export const AGE = { each: .0022, floor: .4, scrap: .62 }; // no yard takes them, so a stolen ship gets old: damage for each day, what a repair cannot reach any more after a year (it grows with the time), and the damage at which it is sold for its metal
export const GUN = 16000, PAINT = 1500;                   // cr
export const QUARREL = .0035, MERGE = .12;                // for each day; QUARREL for each ship above the first
export const PAYS = { exu: .7, gfd: .55, jsn: .8, nmb: .95, spc: .9, uic: 1, cng: .8, mma: .2, asi: .3 }; // how readily a hauler of this faction pays. Nobody bargains with the Reach
export const SORE = 45;                                   // days for which a place where it was hunted is avoided
export const RUN = .62;                                   // chance to get away from a fleet that found it
export const PURSE = 26000;                              // cr for each ship that a group keeps. What is above it goes to the crew in port, and is gone the next day
export const FENCE = { spc: .5, asi: .55, nmb: .35, none: .45, free: .42 }; // share of the worth that a buyer pays who does not ask. free: the free ports buy from everybody, and pay less than the Spacers Guild. The owner of the goods never buys. A proposal; the economy session has the last word
